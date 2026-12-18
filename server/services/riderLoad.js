const User = require("../models/user");
const Order = require("../models/Order");
const { ACTIVE_STATUSES } = require("./orderRules");

async function reconcileRiderLoads() {
  const grouped = await Order.aggregate([
    {
      $match: {
        rider: { $ne: null },
        status: { $in: ACTIVE_STATUSES },
      },
    },
    { $group: { _id: "$rider", count: { $sum: 1 } } },
  ]);

  const counts = new Map(grouped.map((row) => [String(row._id), row.count]));
  const riders = await User.find({ role: "rider" }).select("_id activeOrderCount");

  await Promise.all(
    riders.map((rider) => {
      const count = counts.get(String(rider._id)) || 0;
      if (rider.activeOrderCount === count) return null;
      return User.updateOne({ _id: rider._id }, { $set: { activeOrderCount: count } });
    })
  );
}

async function claimSlot(riderId) {
  return User.findOneAndUpdate(
    {
      _id: riderId,
      role: "rider",
      isAvailable: true,
      activeOrderCount: { $lt: 2 },
      "location.lat": { $type: "number" },
      "location.lng": { $type: "number" },
    },
    { $inc: { activeOrderCount: 1 } },
    { returnDocument: "after" }
  );
}

async function releaseSlot(riderId) {
  if (!riderId) return;
  await User.updateOne(
    { _id: riderId, activeOrderCount: { $gt: 0 } },
    { $inc: { activeOrderCount: -1 } }
  );
}

module.exports = { reconcileRiderLoads, claimSlot, releaseSlot };
