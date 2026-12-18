const mongoose = require("mongoose");
const Store = require("../models/Store");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidCoordinate } = require("../utils/haversine");
const { ACTIVE_ORDER_STATUSES } = require("../services/orderService");

async function storeStatsMap() {
  const rows = await Order.aggregate([
    {
      $group: {
        _id: "$store",
        totalOrders: { $sum: 1 },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] },
        },
        activeOrders: {
          $sum: { $cond: [{ $in: ["$status", ACTIVE_ORDER_STATUSES] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
        },
        revenue: {
          $sum: { $cond: [{ $eq: ["$status", "delivered"] }, "$amount", 0] },
        },
      },
    },
  ]);

  return new Map(rows.map((r) => [r._id, r]));
}

function presentStore(store, stats) {
  const json = typeof store.toJSON === "function" ? store.toJSON() : { ...store };
  return {
    ...json,
    totalOrders: stats?.totalOrders || 0,
    deliveredOrders: stats?.deliveredOrders || 0,
    activeOrders: stats?.activeOrders || 0,
    cancelledOrders: stats?.cancelledOrders || 0,
    revenue: Math.round(stats?.revenue || 0),
  };
}

function readLocation(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!isValidCoordinate(lat, lng)) {
    throw new AppError(
      "Store location must include a latitude between -90 and 90 and a longitude between -180 and 180",
      400
    );
  }
  return { lat, lng };
}

const list = asyncHandler(async (req, res) => {
  const [stores, statsMap] = await Promise.all([
    Store.find().sort({ name: 1 }),
    storeStatsMap(),
  ]);

  const data = stores.map((store) => presentStore(store, statsMap.get(store.name)));
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const address = String(req.body.address || "").trim();
  const isActive = req.body.isActive === undefined ? true : Boolean(req.body.isActive);

  if (!name || name.length < 2) {
    throw new AppError("Store name is required", 400);
  }
  if (!address || address.length < 4) {
    throw new AppError("Store address is required", 400);
  }

  const existing = await Store.findOne({ name });
  if (existing) {
    throw new AppError("A store with this name already exists", 409);
  }

  const location = readLocation(req.body.location);
  const store = await Store.create({ name, address, location, isActive });

  res.status(201).json({
    message: "Store created successfully",
    data: presentStore(store, null),
  });
});

const update = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("Store not found", 404);
  }

  const store = await Store.findById(req.params.id);
  if (!store) throw new AppError("Store not found", 404);

  const oldName = store.name;

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length < 2) throw new AppError("Store name is required", 400);
    if (name !== oldName) {
      const clash = await Store.findOne({ name });
      if (clash) throw new AppError("A store with this name already exists", 409);
      store.name = name;
    }
  }

  if (req.body.address !== undefined) {
    const address = String(req.body.address).trim();
    if (!address || address.length < 4) throw new AppError("Store address is required", 400);
    store.address = address;
  }

  if (req.body.location !== undefined) {
    store.location = readLocation(req.body.location);
  }

  if (req.body.isActive !== undefined) {
    store.isActive = Boolean(req.body.isActive);
  }

  await store.save();

  if (store.name !== oldName) {
    await Order.updateMany({ store: oldName }, { $set: { store: store.name } });
  }

  const statsMap = await storeStatsMap();
  res.json({
    message: "Store updated successfully",
    data: presentStore(store, statsMap.get(store.name)),
  });
});

module.exports = { list, create, update };
