const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("../models/user");
const Store = require("../models/Store");
const Order = require("../models/Order");
const Counter = require("../models/Counter");
const { reconcileRiderLoads } = require("../services/riderLoad");

const STORES = [
  {
    name: "Sitabuldi Bazaar Mart",
    address: "Sitabuldi Main Road, Nagpur, Maharashtra",
    location: { lat: 21.1498, lng: 79.0806 },
  },
  {
    name: "Dharampeth Grocers",
    address: "West High Court Road, Dharampeth, Nagpur",
    location: { lat: 21.1402, lng: 79.0589 },
  },
  {
    name: "Sadar Provisions",
    address: "Mount Road, Sadar Bazar, Nagpur",
    location: { lat: 21.1612, lng: 79.0788 },
  },
  {
    name: "Civil Lines Fresh",
    address: "Temple Road, Civil Lines, Nagpur",
    location: { lat: 21.1565, lng: 79.0882 },
  },
  {
    name: "Wardha Road Daily",
    address: "Central Plaza, Wardha Road, Nagpur",
    location: { lat: 21.1165, lng: 79.0855 },
  },
];

const RIDERS = [
  { name: "Rohan Deshmukh", phone: "9876501001", location: { lat: 21.162, lng: 79.08 }, isAvailable: true },
  { name: "Priya Meshram", phone: "9876501002", location: { lat: 21.128, lng: 79.07 }, isAvailable: true },
  { name: "Imran Sheikh", phone: "9876501003", location: { lat: 21.17, lng: 79.09 }, isAvailable: true },
  { name: "Sneha Patil", phone: "9876501004", location: { lat: 21.135, lng: 79.1 }, isAvailable: true },
  { name: "Vikram Joshi", phone: "9876501005", location: { lat: 21.15, lng: 79.06 }, isAvailable: true },
  { name: "Neha Gupta", phone: "9876501006", location: { lat: 21.146, lng: 79.083 }, isAvailable: true },
  { name: "Arjun Rao", phone: "9876501007", location: { lat: 21.172, lng: 79.105 }, isAvailable: true },
  { name: "Kavita Singh", phone: "9876501008", location: { lat: 21.124, lng: 79.049 }, isAvailable: true },
  { name: "Sameer Khan", phone: "9876501009", location: { lat: 21.158, lng: 79.112 }, isAvailable: true },
  { name: "Pooja Verma", phone: "9876501010", location: { lat: 21.148, lng: 79.091 }, isAvailable: false },
];

const CUSTOMERS = [
  "Aarav Sharma",
  "Ananya Iyer",
  "Kabir Khan",
  "Meera Joshi",
  "Rahul Nair",
  "Ishita Bose",
  "Dev Patel",
  "Sara Kulkarni",
  "Aditya Jain",
  "Pooja Reddy",
  "Nikhil Choudhary",
  "Diya Kapoor",
  "Vivaan Malhotra",
  "Anjali Deshpande",
  "Harsh Gupta",
  "Riya Banerjee",
  "Manav Tiwari",
  "Saanvi Kulkarni",
  "Arnav Mishra",
  "Kiara Shah",
];

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000);
}

function history(steps, actorName) {
  return steps.map(([from, to, at]) => ({
    from,
    to,
    at,
    actor: null,
    actorName,
    source: to === "cancelled" && from === "placed" && actorName === "Auto-cancel" ? "system" : "admin",
  }));
}

function buildOrder({ index, store, status, rider, createdAt }) {
  const customer = CUSTOMERS[index % CUSTOMERS.length];
  const base = store.location;
  const latOffset = ((index % 7) - 3) * 0.0045;
  const lngOffset = ((index % 5) - 2) * 0.0052;
  const customerLocation = {
    lat: Number((base.lat + latOffset + 0.006).toFixed(6)),
    lng: Number((base.lng + lngOffset + 0.006).toFixed(6)),
  };

  const acceptedAt = ["accepted", "rider_assigned", "picked_up", "delivered"].includes(status)
    ? new Date(createdAt.getTime() + 90 * 1000)
    : undefined;
  const deliveredAt =
    status === "delivered" ? new Date(createdAt.getTime() + 34 * 60 * 1000) : undefined;

  const steps = [[null, "placed", createdAt]];
  if (acceptedAt) steps.push(["placed", "accepted", acceptedAt]);
  if (["rider_assigned", "picked_up", "delivered"].includes(status)) {
    steps.push(["accepted", "rider_assigned", new Date(acceptedAt.getTime() + 1000)]);
  }
  if (["picked_up", "delivered"].includes(status)) {
    steps.push(["rider_assigned", "picked_up", new Date(acceptedAt.getTime() + 12 * 60 * 1000)]);
  }
  if (status === "delivered") {
    steps.push(["picked_up", "delivered", deliveredAt]);
  }
  if (status === "cancelled") {
    steps.push(["placed", "cancelled", new Date(createdAt.getTime() + 2.1 * 60 * 1000)]);
  }

  return {
    orderNumber: `BRM-${1000 + index}`,
    store: store.name,
    customerName: `${customer}`,
    customerLocation,
    amount: 145 + ((index * 37) % 855),
    status,
    rider: rider ? rider._id : null,
    acceptedAt,
    deliveredAt,
    createdAt,
    updatedAt: deliveredAt || acceptedAt || createdAt,
    statusHistory: history(
      steps,
      status === "cancelled" ? "Auto-cancel" : "BeRAM Admin"
    ),
  };
}

function statusPlan() {
  const plan = [
    ...Array(15).fill("placed"),
    ...Array(8).fill("accepted"),
    ...Array(6).fill("rider_assigned"),
    ...Array(4).fill("picked_up"),
    ...Array(25).fill("cancelled"),
    ...Array(142).fill("delivered"),
  ];

  if (plan.length !== 200) {
    throw new Error(`Expected 200 orders, got ${plan.length}`);
  }

  return plan;
}

async function seedDatabase() {
  const reset = process.argv.includes("--reset");

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const riderPassword = await bcrypt.hash("Rider@123", 10);

  await User.findOneAndUpdate(
    { email: "admin@beram.com" },
    {
      $set: {
        name: "BeRAM Admin",
        email: "admin@beram.com",
        password: adminPassword,
        role: "admin",
        phone: "9876500000",
        isAvailable: true,
      },
      $setOnInsert: {
        activeOrderCount: 0,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  const riders = [];
  for (let i = 0; i < RIDERS.length; i += 1) {
    const demo = RIDERS[i];
    const rider = await User.findOneAndUpdate(
      { email: `rider${i + 1}@beram.com` },
      reset
        ? {
            $set: {
              name: demo.name,
              email: `rider${i + 1}@beram.com`,
              password: riderPassword,
              role: "rider",
              phone: demo.phone,
              location: demo.location,
              isAvailable: demo.isAvailable,
              activeOrderCount: 0,
            },
          }
        : {
            $set: {
              password: riderPassword,
              role: "rider",
            },
            $setOnInsert: {
              name: demo.name,
              email: `rider${i + 1}@beram.com`,
              phone: demo.phone,
              location: demo.location,
              isAvailable: demo.isAvailable,
              activeOrderCount: 0,
            },
          },
      { upsert: true, returnDocument: "after" }
    );
    riders.push(rider);
  }

  // Upsert stores safely without deleting existing stores unless --reset
  const stores = [];
  for (const storeDef of STORES) {
    const store = await Store.findOneAndUpdate(
      { name: storeDef.name },
      reset
        ? { $set: { ...storeDef, isActive: true } }
        : { $setOnInsert: { ...storeDef, isActive: true } },
      { upsert: true, returnDocument: "after" }
    );
    stores.push(store);
  }

  const activeByRider = new Map();
  const availableRiders = riders.filter((rider) => rider.isAvailable);

  function nextActiveRider() {
    for (const rider of availableRiders) {
      const count = activeByRider.get(String(rider._id)) || 0;
      if (count < 2) {
        activeByRider.set(String(rider._id), count + 1);
        return rider;
      }
    }
    throw new Error("Seed tried to give a rider more than 2 active orders");
  }

  if (reset) {
    console.log("Resetting demo orders (--reset flag specified)...");
    await Order.deleteMany({ orderNumber: /^BRM-1(0\d\d|1\d\d|200)$/ });
  } else {
    console.log("Ensuring 200 demo orders exist (idempotent upsert, preserving existing data)...");
  }

  const plan = statusPlan();
  const orders = plan.map((status, offset) => {
    const index = offset + 1;
    const store = stores[offset % stores.length];
    // Spread delivered & cancelled orders across the past 7 days for rich dashboard trend charts
    let createdAt = hoursAgo(2 + ((offset * 17) % 156));

    if (status === "placed") createdAt = new Date();
    if (status === "accepted") createdAt = minutesAgo(12 + (offset % 10));
    if (status === "rider_assigned" || status === "picked_up") createdAt = minutesAgo(8 + (offset % 9));

    const rider = ["rider_assigned", "picked_up", "delivered"].includes(status)
      ? status === "delivered"
        ? riders[offset % riders.length]
        : nextActiveRider()
      : null;

    return buildOrder({ index, store, status, rider, createdAt });
  });

  if (reset) {
    await Order.insertMany(orders);
  } else {
    const ops = orders.map((order) => ({
      updateOne: {
        filter: { orderNumber: order.orderNumber },
        update: { $setOnInsert: order },
        upsert: true,
        timestamps: false,
      },
    }));
    await Order.bulkWrite(ops, { ordered: false });
  }

  // Ensure counter seq is at least the max BRM number present
  const existingOrders = await Order.find({ orderNumber: /^BRM-\d+$/ }).select("orderNumber");
  let maxSeq = 200;
  for (const o of existingOrders) {
    const num = Number(String(o.orderNumber).replace("BRM-", ""));
    if (Number.isFinite(num)) maxSeq = Math.max(maxSeq, num - 1000);
  }
  await Counter.findOneAndUpdate(
    { _id: "order" },
    { $max: { seq: maxSeq } },
    { upsert: true }
  );

  await reconcileRiderLoads();

  const demoOverloaded = await Order.aggregate([
    {
      $match: {
        orderNumber: /^BRM-/,
        status: { $in: ["rider_assigned", "picked_up"] },
        rider: { $ne: null },
      },
    },
    { $group: { _id: "$rider", count: { $sum: 1 } } },
    { $match: { count: { $gt: 2 } } },
  ]);

  if (demoOverloaded.length) {
    throw new Error("Seed produced a rider with more than 2 active demo orders");
  }

  const allOverloaded = await Order.aggregate([
    { $match: { status: { $in: ["rider_assigned", "picked_up"] }, rider: { $ne: null } } },
    { $group: { _id: "$rider", count: { $sum: 1 } } },
    { $match: { count: { $gt: 2 } } },
  ]);

  if (allOverloaded.length) {
    console.warn(
      `Warning: ${allOverloaded.length} rider(s) exceed 2 active orders due to pre-existing legacy records. Run with --reset (or remove legacy records) to keep only the clean 200 demo orders.`
    );
  }

  console.log("Seed completed successfully");
  console.log(`Stores: ${await Store.countDocuments()}`);
  console.log(`Riders: ${await User.countDocuments({ role: "rider" })}`);
  console.log(`Orders: ${await Order.countDocuments()}`);
  console.log("Admin: admin@beram.com / Admin@123");
  console.log("Rider: rider6@beram.com / Rider@123");
  console.log("Unavailable rider: rider10@beram.com / Rider@123");
}

seedDatabase()
  .catch((error) => {
    console.error("Seed error:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
