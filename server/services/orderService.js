const mongoose = require("mongoose");
const Order = require("../models/Order");
const Store = require("../models/Store");
const User = require("../models/user");
const Counter = require("../models/Counter");
const AppError = require("../utils/AppError");
const { haversineKm, isValidCoordinate } = require("../utils/haversine");
const { ACTIVE_STATUSES, canTransition, historyEntry } = require("./orderRules");
const { claimSlot, releaseSlot } = require("./riderLoad");

const ACTIVE_ORDER_STATUSES = ["placed", "accepted", "rider_assigned", "picked_up"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readCoordinates(location, label) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);

  if (!isValidCoordinate(lat, lng)) {
    throw new AppError(
      `${label} must include a latitude between -90 and 90 and a longitude between -180 and 180`,
      400
    );
  }

  return { lat, lng };
}

async function nextOrderNumber() {
  const existing = await Counter.findById("order");

  if (!existing) {
    const numbered = await Order.find({ orderNumber: /^BRM-\d+$/ }).select("orderNumber");
    let max = 1000;
    for (const order of numbered) {
      const parsed = Number(String(order.orderNumber).replace("BRM-", ""));
      if (Number.isFinite(parsed)) max = Math.max(max, parsed);
    }
    await Counter.updateOne(
      { _id: "order" },
      { $setOnInsert: { seq: max - 1000 } },
      { upsert: true }
    );
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: "order" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  return `BRM-${1000 + counter.seq}`;
}

async function attachStores(orders) {
  const list = Array.isArray(orders) ? orders : [orders];
  const names = [...new Set(list.map((order) => order.store).filter(Boolean))];
  const stores = await Store.find({ name: { $in: names } });
  const byName = new Map(stores.map((store) => [store.name, store.toJSON()]));

  const withStores = list.map((order) => {
    const json = typeof order.toJSON === "function" ? order.toJSON() : { ...order };
    json.storeInfo = byName.get(order.store) || null;
    return json;
  });

  return Array.isArray(orders) ? withStores : withStores[0];
}

async function findStore(store) {
  if (!store || (typeof store === "string" && !store.trim())) {
    throw new AppError("Store is required", 400);
  }

  let storeDoc = null;
  if (mongoose.isValidObjectId(store)) {
    storeDoc = await Store.findById(store);
  }
  if (!storeDoc) {
    storeDoc = await Store.findOne({ name: String(store).trim() });
  }
  if (!storeDoc) {
    throw new AppError("Store not found", 404);
  }
  if (!storeDoc.isActive) {
    throw new AppError("Store is not active", 400);
  }
  return storeDoc;
}

async function createOrder(body, actor) {
  const customerName = String(body.customerName || "").trim();
  const amount = Number(body.amount);

  if (!customerName || customerName.length < 2) {
    throw new AppError("Customer name is required", 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Amount must be a number greater than 0", 400);
  }

  const customerLocation = readCoordinates(body.customerLocation, "Customer location");
  const store = await findStore(body.store);
  const now = new Date();

  const order = await Order.create({
    orderNumber: await nextOrderNumber(),
    store: store.name,
    customerName,
    customerLocation,
    amount,
    status: "placed",
    statusHistory: [
      historyEntry({
        from: null,
        to: "placed",
        actor: actor?.id || null,
        actorName: actor?.name || "Admin",
        source: "admin",
        at: now,
      }),
    ],
  });

  return attachStores(order);
}

function historyWithTime(entry) {
  return entry;
}

async function rankEligibleRiders(storeLocation) {
  const riders = await User.find({
    role: "rider",
    isAvailable: true,
    activeOrderCount: { $lt: 2 },
    "location.lat": { $type: "number" },
    "location.lng": { $type: "number" },
  }).select("name email phone location isAvailable activeOrderCount");

  const ranked = riders
    .filter((rider) => isValidCoordinate(rider.location?.lat, rider.location?.lng))
    .map((rider) => ({
      rider,
      distance: haversineKm(
        storeLocation.lat,
        storeLocation.lng,
        rider.location.lat,
        rider.location.lng
      ),
    }))
    .sort((a, b) => {
      const gap = a.distance - b.distance;
      if (Math.abs(gap) > 0.000001) return gap;
      return String(a.rider._id).localeCompare(String(b.rider._id));
    });

  return ranked;
}

async function acceptOrder(orderId, actor) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("Order not found", 404);
  }

  const existing = await Order.findById(orderId);
  if (!existing) throw new AppError("Order not found", 404);
  if (existing.status !== "placed") {
    throw new AppError("Only placed orders can be accepted", 400);
  }

  const store = await findStore(existing.store);
  const candidates = await rankEligibleRiders(store.location);

  if (candidates.length === 0) {
    throw new AppError(
      "No available rider found. The order is still placed and can be accepted when a rider is free.",
      409
    );
  }

  const accepted = await Order.findOneAndUpdate(
    { _id: orderId, status: "placed" },
    {
      $set: { status: "accepted", acceptedAt: new Date() },
      $push: {
        statusHistory: historyEntry({
          from: "placed",
          to: "accepted",
          actor: actor?.id,
          actorName: actor?.name || "Admin",
          source: "admin",
        }),
      },
    },
    { returnDocument: "after" }
  );

  if (!accepted) {
    throw new AppError("Only placed orders can be accepted", 400);
  }

  for (const candidate of candidates) {
    const claimed = await claimSlot(candidate.rider._id);
    if (!claimed) continue;

    try {
      const assigned = await Order.findOneAndUpdate(
        { _id: orderId, status: "accepted", rider: null },
        {
          $set: { status: "rider_assigned", rider: candidate.rider._id },
          $push: {
            statusHistory: historyEntry({
              from: "accepted",
              to: "rider_assigned",
              actor: actor?.id,
              actorName: actor?.name || "Admin",
              source: "admin",
            }),
          },
        },
        { returnDocument: "after" }
      ).populate("rider", "name email phone location isAvailable");

      if (!assigned) {
        await releaseSlot(candidate.rider._id);
        break;
      }

      const result = await attachStores(assigned);
      result.assignedDistanceKm = Number(candidate.distance.toFixed(2));
      return result;
    } catch (error) {
      await releaseSlot(candidate.rider._id);
      throw error;
    }
  }

  await Order.findOneAndUpdate(
    { _id: orderId, status: "accepted", rider: null },
    {
      $set: { status: "placed", acceptedAt: null },
      $push: {
        statusHistory: historyEntry({
          from: "accepted",
          to: "placed",
          actorName: "System",
          source: "system",
        }),
      },
    }
  );

  throw new AppError(
    "No available rider found. The order is still placed and can be accepted when a rider is free.",
    409
  );
}

async function cancelOrder(orderId, actor) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("Order not found", 404);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new AppError("Order not found", 404);

  if (!canTransition(order.status, "cancelled")) {
    throw new AppError("This order cannot be cancelled", 400);
  }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: order.status },
    {
      $set: { status: "cancelled" },
      $push: {
        statusHistory: historyEntry({
          from: order.status,
          to: "cancelled",
          actor: actor?.id,
          actorName: actor?.name || "Admin",
          source: "admin",
        }),
      },
    },
    { returnDocument: "after" }
  ).populate("rider", "name email phone location isAvailable");

  if (!updated) {
    throw new AppError("This order cannot be cancelled", 400);
  }

  if (order.rider && ACTIVE_STATUSES.includes(order.status)) {
    await releaseSlot(order.rider);
  }

  return attachStores(updated);
}

async function advanceOrder({ orderId, riderId, nextStatus, actorName, source }) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("Order not found", 404);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new AppError("Order not found", 404);

  if (riderId && String(order.rider) !== String(riderId)) {
    throw new AppError("You can only update your own orders", 403);
  }

  if (!canTransition(order.status, nextStatus)) {
    throw new AppError("Invalid status transition", 400);
  }

  const update = {
    $set: { status: nextStatus },
    $push: {
      statusHistory: historyEntry({
        from: order.status,
        to: nextStatus,
        actor: riderId || null,
        actorName: actorName || "Rider",
        source,
      }),
    },
  };

  if (nextStatus === "delivered") {
    update.$set.deliveredAt = new Date();
  }

  const updated = await Order.findOneAndUpdate(
    {
      _id: orderId,
      status: order.status,
      ...(riderId ? { rider: riderId } : {}),
    },
    update,
    { returnDocument: "after" }
  ).populate("rider", "name email phone location isAvailable");

  if (!updated) {
    throw new AppError("Invalid status transition", 400);
  }

  if (nextStatus === "delivered") {
    await releaseSlot(order.rider);
  }

  return attachStores(updated);
}

async function getOrderById(orderId, user) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError("Order not found", 404);
  }

  const order = await Order.findById(orderId).populate(
    "rider",
    "name email phone location isAvailable activeOrderCount"
  );

  if (!order) throw new AppError("Order not found", 404);

  if (user.role === "rider" && String(order.rider?._id || order.rider) !== String(user.id)) {
    throw new AppError("You can only view your own orders", 403);
  }

  if (!["admin", "rider"].includes(user.role)) {
    throw new AppError("You are not authorized.", 403);
  }

  return attachStores(order);
}

async function listOrders(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const filter = {};

  if (query.status) {
    if (query.status === "active") {
      filter.status = { $in: ACTIVE_ORDER_STATUSES };
    } else if (query.status === "in_transit") {
      filter.status = { $in: ACTIVE_STATUSES };
    } else {
      filter.status = query.status;
    }
  }
  if (query.store) filter.store = query.store;
  if (query.rider && mongoose.isValidObjectId(query.rider)) {
    filter.rider = query.rider;
  }

  if (query.search) {
    const search = String(query.search).trim();
    const or = [
      { customerName: new RegExp(escapeRegex(search), "i") },
      { orderNumber: new RegExp(escapeRegex(search), "i") },
      { store: new RegExp(escapeRegex(search), "i") },
    ];
    if (mongoose.isValidObjectId(search)) or.push({ _id: search });
    filter.$or = or;
  }

  let sortObj = { createdAt: -1 };
  if (query.sort === "oldest") sortObj = { createdAt: 1 };
  if (query.sort === "amount_desc") sortObj = { amount: -1, createdAt: -1 };
  if (query.sort === "amount_asc") sortObj = { amount: 1, createdAt: -1 };

  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter)
    .populate("rider", "name email phone location isAvailable activeOrderCount")
    .sort(sortObj)
    .skip((page - 1) * limit)
    .limit(limit);

  return {
    orders: await attachStores(orders),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function listMyOrders(riderId) {
  const orders = await Order.find({ rider: riderId })
    .populate("rider", "name email phone location isAvailable")
    .sort({ createdAt: -1 });

  return attachStores(orders);
}

async function getStats() {
  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    grouped,
    riderStats,
    totalStores,
    activeStores,
    totalOrders,
    revenueAgg,
    byStoreAgg,
    trendAgg,
    recentOrdersRaw,
  ] = await Promise.all([
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    User.find({ role: "rider" }).select("isAvailable activeOrderCount"),
    Store.countDocuments(),
    Store.countDocuments({ isActive: true }),
    Order.countDocuments(),
    Order.aggregate([
      { $match: { status: "delivered" } },
      { $group: { _id: null, total: { $sum: "$amount" }, avg: { $avg: "$amount" } } },
    ]),
    Order.aggregate([
      {
        $group: {
          _id: "$store",
          total: { $sum: 1 },
          delivered: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
          active: {
            $sum: {
              $cond: [{ $in: ["$status", ACTIVE_ORDER_STATUSES] }, 1, 0],
            },
          },
          revenue: {
            $sum: { $cond: [{ $eq: ["$status", "delivered"] }, "$amount", 0] },
          },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            status: "$status",
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Order.find()
      .populate("rider", "name email phone location isAvailable")
      .sort({ updatedAt: -1 })
      .limit(8),
  ]);

  const byStatus = {
    placed: 0,
    accepted: 0,
    rider_assigned: 0,
    picked_up: 0,
    delivered: 0,
    cancelled: 0,
  };

  for (const row of grouped) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  let availableRiders = 0;
  let busyRiders = 0;
  let unavailableRiders = 0;
  for (const r of riderStats) {
    if (!r.isAvailable) unavailableRiders += 1;
    else if ((r.activeOrderCount || 0) > 0) busyRiders += 1;
    else availableRiders += 1;
  }
  const activeRiders = availableRiders + busyRiders;

  const activeOrders =
    byStatus.placed + byStatus.accepted + byStatus.rider_assigned + byStatus.picked_up;
  const inTransitOrders = byStatus.rider_assigned + byStatus.picked_up;

  // Build 7-day trend array
  const dayMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    dayMap.set(key, { date: key, label, delivered: 0, active: 0, cancelled: 0, total: 0 });
  }
  for (const row of trendAgg) {
    const bucket = dayMap.get(row._id.day);
    if (!bucket) continue;
    bucket.total += row.count;
    if (row._id.status === "delivered") bucket.delivered += row.count;
    else if (row._id.status === "cancelled") bucket.cancelled += row.count;
    else bucket.active += row.count;
  }

  const totalRevenue = Math.round(revenueAgg[0]?.total || 0);
  const averageOrderValue = Math.round(revenueAgg[0]?.avg || 0);

  return {
    totalOrders,
    activeOrders,
    inTransitOrders,
    deliveredOrders: byStatus.delivered,
    cancelledOrders: byStatus.cancelled,
    totalRiders: riderStats.length,
    activeRiders,
    availableRiders,
    busyRiders,
    unavailableRiders,
    totalStores,
    activeStores,
    totalRevenue,
    averageOrderValue,
    fulfillmentRate:
      byStatus.delivered + byStatus.cancelled > 0
        ? Math.round((byStatus.delivered / (byStatus.delivered + byStatus.cancelled)) * 100)
        : 0,
    byStatus,
    byStore: byStoreAgg.map((row) => ({
      store: row._id,
      total: row.total,
      delivered: row.delivered,
      active: row.active,
      revenue: Math.round(row.revenue),
    })),
    recentTrend: Array.from(dayMap.values()),
    recentActivity: await attachStores(recentOrdersRaw),
  };
}

async function actorFromRequest(user) {
  if (!user?.id) return { id: null, name: "System" };
  const record = await User.findById(user.id).select("name role");
  return { id: user.id, name: record?.name || "User" };
}

module.exports = {
  ACTIVE_ORDER_STATUSES,
  ACTIVE_STATUSES,
  createOrder,
  acceptOrder,
  cancelOrder,
  advanceOrder,
  getOrderById,
  listOrders,
  listMyOrders,
  getStats,
  attachStores,
  actorFromRequest,
  rankEligibleRiders,
  historyWithTime,
};
