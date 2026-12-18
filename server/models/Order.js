const mongoose = require("mongoose");

const historySchema = new mongoose.Schema(
  {
    from: { type: String, default: null },
    to: { type: String, required: true },
    at: { type: Date, default: Date.now },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorName: { type: String, default: "System" },
    source: {
      type: String,
      enum: ["admin", "rider", "system"],
      default: "system",
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      unique: true,
      sparse: true,
    },

    store: {
      type: String,
      required: true,
      index: true,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
    },

    customerLocation: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        "placed",
        "accepted",
        "rider_assigned",
        "picked_up",
        "delivered",
        "cancelled",
      ],
      default: "placed",
      index: true,
    },

    rider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    acceptedAt: Date,
    deliveredAt: Date,

    statusHistory: {
      type: [historySchema],
      default: [],
    },
  },
  { timestamps: true }
);

orderSchema.index({ rider: 1, status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ customerName: 1 });

module.exports = mongoose.model("Order", orderSchema);
