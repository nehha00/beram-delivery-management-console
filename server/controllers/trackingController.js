const Store = require("../models/Store");
const User = require("../models/user");
const Order = require("../models/Order");
const asyncHandler = require("../utils/asyncHandler");
const orderService = require("../services/orderService");
const { getSimulationStatus } = require("../services/movementService");
const {
  presentRider,
  completedMap,
  activeOrdersByRiderMap,
} = require("./riderController");

const snapshot = asyncHandler(async (req, res) => {
  const [stores, riders, activeOrders] = await Promise.all([
    Store.find().sort({ name: 1 }),
    User.find({ role: "rider" }).sort({ name: 1 }),
    Order.find({
      status: { $in: orderService.ACTIVE_ORDER_STATUSES },
    })
      .populate("rider", "name email phone location isAvailable activeOrderCount")
      .sort({ acceptedAt: -1, createdAt: -1 }),
  ]);

  const riderIds = riders.map((r) => r._id);
  const [counts, activeMap, enrichedOrders] = await Promise.all([
    completedMap(riderIds),
    activeOrdersByRiderMap(riderIds),
    orderService.attachStores(activeOrders),
  ]);

  const riderData = riders.map((rider) =>
    presentRider(
      rider,
      counts.get(String(rider._id)) || 0,
      activeMap.get(String(rider._id)) || []
    )
  );

  res.json({
    data: {
      stores,
      riders: riderData,
      activeOrders: enrichedOrders,
      simulation: getSimulationStatus(),
      updatedAt: new Date().toISOString(),
    },
  });
});

module.exports = { snapshot };
