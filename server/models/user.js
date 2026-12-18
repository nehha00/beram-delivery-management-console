const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["admin", "rider"],
      required: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    location: {
      lat: Number,
      lng: Number,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    // Kept in sync with active deliveries so two requests cannot
    // assign a third order to the same rider.
    activeOrderCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isAvailable: 1 });

function hideSecrets(_doc, ret) {
  delete ret.password;
  return ret;
}

userSchema.set("toJSON", { transform: hideSecrets });
userSchema.set("toObject", { transform: hideSecrets });

module.exports = mongoose.model("User", userSchema);
