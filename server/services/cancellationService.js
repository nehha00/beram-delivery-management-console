const Order = require("../models/Order");

const CANCEL_AFTER_MS = 2 * 60 * 1000;

async function cancelStaleOrders() {
  const cutoff = new Date(Date.now() - CANCEL_AFTER_MS);

  const result = await Order.updateMany(
    {
      status: "placed",
      createdAt: { $lte: cutoff },
    },
    [
      {
        $set: {
          status: "cancelled",
          statusHistory: {
            $concatArrays: [
              { $ifNull: ["$statusHistory", []] },
              [
                {
                  from: "placed",
                  to: "cancelled",
                  at: new Date(),
                  actor: null,
                  actorName: "Auto-cancel",
                  source: "system",
                },
              ],
            ],
          },
        },
      },
    ],
    { updatePipeline: true }
  );

  if (result.modifiedCount > 0) {
    console.log(`${result.modifiedCount} placed orders automatically cancelled`);
  }

  return result.modifiedCount || 0;
}

module.exports = { cancelStaleOrders, CANCEL_AFTER_MS };
