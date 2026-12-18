const { cancelStaleOrders } = require("./cancellationService");
const { stepMovement, markSimulationRunning } = require("./movementService");

let started = false;
let movementBusy = false;

function startJobs() {
  if (started) return;
  started = true;
  markSimulationRunning();

  const movementMs = Number(process.env.MOVEMENT_INTERVAL_MS) || 3000;

  setInterval(() => {
    cancelStaleOrders().catch((error) => {
      console.error("Auto-cancellation error:", error.message);
    });
  }, 10000);

  setInterval(() => {
    if (movementBusy) return;
    movementBusy = true;
    stepMovement()
      .catch((error) => {
        console.error("Rider movement error:", error.message);
      })
      .finally(() => {
        movementBusy = false;
      });
  }, movementMs);
}

module.exports = { startJobs };
