const Order = require("../models/Order");
const Store = require("../models/Store");
const User = require("../models/user");
const { moveTowards, isValidCoordinate } = require("../utils/haversine");
const { historyEntry } = require("./orderRules");
const { releaseSlot } = require("./riderLoad");

const ARRIVAL_KM = 0.08;

const simulationState = {
  running: false,
  startedAt: null,
  lastTickAt: null,
  ticks: 0,
  totalMoved: 0,
  totalTransitioned: 0,
  lastMoved: 0,
  lastTransitioned: 0,
  speedKmh: () => Number(process.env.RIDER_SPEED_KMH) || 55,
  intervalMs: () => Number(process.env.MOVEMENT_INTERVAL_MS) || 3000,
};

function getSimulationStatus() {
  return {
    running: simulationState.running,
    startedAt: simulationState.startedAt,
    lastTickAt: simulationState.lastTickAt,
    ticks: simulationState.ticks,
    totalMoved: simulationState.totalMoved,
    totalTransitioned: simulationState.totalTransitioned,
    lastMoved: simulationState.lastMoved,
    lastTransitioned: simulationState.lastTransitioned,
    speedKmh: simulationState.speedKmh(),
    intervalMs: simulationState.intervalMs(),
    arrivalKm: ARRIVAL_KM,
  };
}

function markSimulationRunning() {
  simulationState.running = true;
  if (!simulationState.startedAt) {
    simulationState.startedAt = new Date().toISOString();
  }
}

function stepDistanceKm() {
  const speed = Number(process.env.RIDER_SPEED_KMH) || 55;
  const intervalMs = Number(process.env.MOVEMENT_INTERVAL_MS) || 3000;
  return speed * (intervalMs / 3600000);
}

function choosePrimary(orders) {
  const byTime = (left, right) =>
    new Date(left.acceptedAt || left.createdAt) - new Date(right.acceptedAt || right.createdAt);

  const pickedUp = orders.filter((order) => order.status === "picked_up").sort(byTime);
  if (pickedUp.length) return pickedUp[0];

  const assigned = orders.filter((order) => order.status === "rider_assigned").sort(byTime);
  return assigned[0] || null;
}

async function stepMovement() {
  const orders = await Order.find({
    status: { $in: ["rider_assigned", "picked_up"] },
    rider: { $ne: null },
  }).select("status rider store customerLocation acceptedAt createdAt orderNumber");

  if (!orders.length) return { moved: 0, transitioned: 0 };

  const storeNames = [...new Set(orders.map((order) => order.store))];
  const stores = await Store.find({ name: { $in: storeNames } });
  const storeByName = new Map(stores.map((store) => [store.name, store]));

  const byRider = new Map();
  for (const order of orders) {
    const key = String(order.rider);
    if (!byRider.has(key)) byRider.set(key, []);
    byRider.get(key).push(order);
  }

  let moved = 0;
  let transitioned = 0;
  const stepKm = Math.max(stepDistanceKm(), ARRIVAL_KM);

  for (const [riderId, riderOrders] of byRider) {
    const rider = await User.findById(riderId).select("location name");
    if (!rider || !isValidCoordinate(rider.location?.lat, rider.location?.lng)) continue;

    const current = choosePrimary(riderOrders);
    if (!current) continue;

    const store = storeByName.get(current.store);
    const target =
      current.status === "rider_assigned"
        ? store?.location
        : current.customerLocation;

    if (!target || !isValidCoordinate(target.lat, target.lng)) continue;

    const nextPoint = moveTowards(rider.location, target, stepKm);
    await User.updateOne(
      { _id: riderId },
      { $set: { location: { lat: nextPoint.lat, lng: nextPoint.lng } } }
    );
    moved += 1;

    const arrived = nextPoint.arrived || nextPoint.distance <= ARRIVAL_KM;
    if (!arrived) continue;

    if (current.status === "rider_assigned") {
      const updated = await Order.findOneAndUpdate(
        { _id: current._id, status: "rider_assigned" },
        {
          $set: { status: "picked_up" },
          $push: {
            statusHistory: historyEntry({
              from: "rider_assigned",
              to: "picked_up",
              actorName: "Movement simulation",
              source: "system",
            }),
          },
        }
      );
      if (updated) {
        transitioned += 1;
        console.log(`${current.orderNumber || current._id} picked up at store`);
      }
      continue;
    }

    if (current.status === "picked_up") {
      const updated = await Order.findOneAndUpdate(
        { _id: current._id, status: "picked_up" },
        {
          $set: { status: "delivered", deliveredAt: new Date() },
          $push: {
            statusHistory: historyEntry({
              from: "picked_up",
              to: "delivered",
              actorName: "Movement simulation",
              source: "system",
            }),
          },
        }
      );
      if (updated) {
        await releaseSlot(riderId);
        transitioned += 1;
        console.log(`${current.orderNumber || current._id} delivered`);
      }
    }
  }

  simulationState.lastTickAt = new Date().toISOString();
  simulationState.ticks += 1;
  simulationState.lastMoved = moved;
  simulationState.lastTransitioned = transitioned;
  simulationState.totalMoved += moved;
  simulationState.totalTransitioned += transitioned;

  return { moved, transitioned };
}

module.exports = {
  stepMovement,
  ARRIVAL_KM,
  getSimulationStatus,
  markSimulationRunning,
};
