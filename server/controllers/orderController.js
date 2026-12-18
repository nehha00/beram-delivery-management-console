const asyncHandler = require("../utils/asyncHandler");
const orderService = require("../services/orderService");

const stats = asyncHandler(async (req, res) => {
  const data = await orderService.getStats();
  res.json({ data });
});

const list = asyncHandler(async (req, res) => {
  const data = await orderService.listOrders(req.query);
  res.json({ data: data.orders, pagination: data.pagination });
});

const myOrders = asyncHandler(async (req, res) => {
  const data = await orderService.listMyOrders(req.user.id);
  res.json({ data });
});

const getOne = asyncHandler(async (req, res) => {
  const data = await orderService.getOrderById(req.params.id, req.user);
  res.json({ data });
});

const create = asyncHandler(async (req, res) => {
  const actor = await orderService.actorFromRequest(req.user);
  const data = await orderService.createOrder(req.body, actor);
  res.status(201).json({ message: "Order created successfully", data });
});

const accept = asyncHandler(async (req, res) => {
  const actor = await orderService.actorFromRequest(req.user);
  const data = await orderService.acceptOrder(req.params.id, actor);
  const riderName = data.rider?.name ? ` (${data.rider.name}` : "";
  const distText =
    data.assignedDistanceKm !== undefined ? `, ${data.assignedDistanceKm} km away)` : riderName ? ")" : "";
  res.json({
    message: `Order accepted and rider assigned${riderName}${distText}`,
    data,
  });
});

const cancel = asyncHandler(async (req, res) => {
  const actor = await orderService.actorFromRequest(req.user);
  const data = await orderService.cancelOrder(req.params.id, actor);
  res.json({ message: "Order cancelled", data });
});

const updateStatus = asyncHandler(async (req, res) => {
  const actor = await orderService.actorFromRequest(req.user);
  const data = await orderService.advanceOrder({
    orderId: req.params.id,
    riderId: req.user.id,
    nextStatus: req.body.status,
    actorName: actor.name,
    source: "rider",
  });
  res.json({ message: "Order status updated", data });
});

module.exports = {
  stats,
  list,
  myOrders,
  getOne,
  create,
  accept,
  cancel,
  updateStatus,
};
