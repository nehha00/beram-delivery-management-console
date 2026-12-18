const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const orderController = require("../controllers/orderController");

const router = express.Router();

router.get("/stats", protect, authorize("admin"), orderController.stats);
router.get("/my-orders", protect, authorize("rider"), orderController.myOrders);
router.get("/", protect, authorize("admin"), orderController.list);
router.post("/", protect, authorize("admin"), orderController.create);
router.get("/:id", protect, authorize("admin", "rider"), orderController.getOne);
router.put("/:id/accept", protect, authorize("admin"), orderController.accept);
router.put("/:id/cancel", protect, authorize("admin"), orderController.cancel);
router.put("/:id/status", protect, authorize("rider"), orderController.updateStatus);

module.exports = router;
