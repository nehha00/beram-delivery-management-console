const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidCoordinate } = require("../utils/haversine");
const { ACTIVE_STATUSES } = require("../services/orderRules");
const orderService = require("../services/orderService");

function availabilityOf(rider) {
  if (!rider.isAvailable) return "unavailable";
  if ((rider.activeOrderCount || 0) > 0) return "busy";
  return "available";
}

function hasLocation(rider) {
  return isValidCoordinate(rider.location?.lat, rider.location?.lng);
}

async function completedMap(riderIds) {
  if (!riderIds.length) return new Map();

  const rows = await Order.aggregate([
    { $match: { rider: { $in: riderIds }, status: "delivered" } },
    { $group: { _id: "$rider", count: { $sum: 1 } } },
  ]);

  return new Map(rows.map((row) => [String(row._id), row.count]));
}

async function activeOrdersByRiderMap(riderIds) {
  if (!riderIds.length) return new Map();

  const orders = await Order.find({
    rider: { $in: riderIds },
    status: { $in: ACTIVE_STATUSES },
  })
    .select("orderNumber store customerName customerLocation amount status acceptedAt createdAt rider")
    .sort({ acceptedAt: 1, createdAt: 1 });

  const enriched = await orderService.attachStores(orders);
  const map = new Map();
  for (const order of enriched) {
    const key = String(order.rider);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(order);
  }
  return map;
}

function presentRider(rider, completedDeliveries, activeOrdersList = []) {
  const json = typeof rider.toJSON === "function" ? rider.toJSON() : { ...rider };
  return {
    ...json,
    availability: availabilityOf(rider),
    hasLocation: hasLocation(rider),
    completedDeliveries,
    activeOrders: rider.activeOrderCount || 0,
    activeOrdersList,
  };
}

function parseOptionalLocation(location) {
  if (location === undefined) return undefined;
  if (location === null) return null;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!isValidCoordinate(lat, lng)) {
    throw new AppError(
      "Location must include a latitude between -90 and 90 and a longitude between -180 and 180",
      400
    );
  }
  return { lat, lng };
}

const list = asyncHandler(async (req, res) => {
  const riders = await User.find({ role: "rider" }).sort({ name: 1 });
  const ids = riders.map((rider) => rider._id);
  const [counts, activeMap] = await Promise.all([
    completedMap(ids),
    activeOrdersByRiderMap(ids),
  ]);

  let data = riders.map((rider) =>
    presentRider(
      rider,
      counts.get(String(rider._id)) || 0,
      activeMap.get(String(rider._id)) || []
    )
  );

  const filter = req.query.availability;
  if (filter) {
    data = data.filter((rider) => rider.availability === filter);
  }

  const search = String(req.query.search || "").trim().toLowerCase();
  if (search) {
    data = data.filter(
      (r) =>
        r.name?.toLowerCase().includes(search) ||
        r.email?.toLowerCase().includes(search) ||
        r.phone?.toLowerCase().includes(search)
    );
  }

  res.json({ data });
});

const me = asyncHandler(async (req, res) => {
  const rider = await User.findOne({ _id: req.user.id, role: "rider" });
  if (!rider) throw new AppError("Rider not found", 404);

  const [completed, orders] = await Promise.all([
    Order.countDocuments({ rider: rider._id, status: "delivered" }),
    orderService.listMyOrders(rider._id),
  ]);

  const activeList = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));

  res.json({
    data: {
      ...presentRider(rider, completed, activeList),
      orders,
    },
  });
});

const getOne = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("Rider not found", 404);
  }

  const rider = await User.findOne({ _id: req.params.id, role: "rider" });
  if (!rider) throw new AppError("Rider not found", 404);

  const [completed, orders] = await Promise.all([
    Order.countDocuments({ rider: rider._id, status: "delivered" }),
    Order.find({ rider: rider._id }).sort({ createdAt: -1 }).limit(50),
  ]);

  const enriched = await orderService.attachStores(orders);
  const activeList = enriched.filter((o) => ACTIVE_STATUSES.includes(o.status));

  res.json({
    data: {
      ...presentRider(rider, completed, activeList),
      orders: enriched,
    },
  });
});

const create = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const phone = String(req.body.phone || "").trim();
  const isAvailable =
    req.body.isAvailable === undefined ? true : Boolean(req.body.isAvailable);

  if (!name || name.length < 2) {
    throw new AppError("Rider name is required", 400);
  }
  if (!email || !email.includes("@")) {
    throw new AppError("A valid email address is required", 400);
  }
  if (password.length < 6) {
    throw new AppError("Password must be at least 6 characters", 400);
  }

  const exists = await User.findOne({ email });
  if (exists) {
    throw new AppError("An account with this email already exists", 409);
  }

  const location = parseOptionalLocation(req.body.location);
  const hashedPassword = await bcrypt.hash(password, 10);

  const rider = await User.create({
    name,
    email,
    password: hashedPassword,
    role: "rider",
    phone,
    location: location || { lat: 21.1458, lng: 79.0882 },
    isAvailable,
    activeOrderCount: 0,
  });

  res.status(201).json({
    message: "Rider created successfully",
    data: presentRider(rider, 0, []),
  });
});

const update = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("Rider not found", 404);
  }

  const rider = await User.findOne({ _id: req.params.id, role: "rider" });
  if (!rider) throw new AppError("Rider not found", 404);

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length < 2) throw new AppError("Rider name is required", 400);
    rider.name = name;
  }

  if (req.body.phone !== undefined) {
    rider.phone = String(req.body.phone).trim();
  }

  if (req.body.isAvailable !== undefined) {
    rider.isAvailable = Boolean(req.body.isAvailable);
  }

  if (req.body.location !== undefined) {
    const location = parseOptionalLocation(req.body.location);
    rider.location = location;
  }

  await rider.save();

  const [completed, activeMap] = await Promise.all([
    Order.countDocuments({ rider: rider._id, status: "delivered" }),
    activeOrdersByRiderMap([rider._id]),
  ]);

  res.json({
    message: "Rider updated successfully",
    data: presentRider(rider, completed, activeMap.get(String(rider._id)) || []),
  });
});

const toggleAvailability = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("Rider not found", 404);
  }

  const rider = await User.findOne({ _id: req.params.id, role: "rider" });
  if (!rider) throw new AppError("Rider not found", 404);

  rider.isAvailable =
    req.body.isAvailable === undefined ? !rider.isAvailable : Boolean(req.body.isAvailable);
  await rider.save();

  const [completed, activeMap] = await Promise.all([
    Order.countDocuments({ rider: rider._id, status: "delivered" }),
    activeOrdersByRiderMap([rider._id]),
  ]);

  res.json({
    message: `Rider marked ${rider.isAvailable ? "available" : "unavailable"}`,
    data: presentRider(rider, completed, activeMap.get(String(rider._id)) || []),
  });
});

const toggleMyAvailability = asyncHandler(async (req, res) => {
  const rider = await User.findOne({ _id: req.user.id, role: "rider" });
  if (!rider) throw new AppError("Rider not found", 404);

  rider.isAvailable =
    req.body.isAvailable === undefined ? !rider.isAvailable : Boolean(req.body.isAvailable);
  await rider.save();

  const [completed, activeMap] = await Promise.all([
    Order.countDocuments({ rider: rider._id, status: "delivered" }),
    activeOrdersByRiderMap([rider._id]),
  ]);

  res.json({
    message: `You are now ${rider.isAvailable ? "available for orders" : "offline"}`,
    data: presentRider(rider, completed, activeMap.get(String(rider._id)) || []),
  });
});

module.exports = {
  list,
  me,
  getOne,
  create,
  update,
  toggleAvailability,
  toggleMyAvailability,
  presentRider,
  completedMap,
  activeOrdersByRiderMap,
};
