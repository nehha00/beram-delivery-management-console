const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const riderController = require("../controllers/riderController");

const router = express.Router();

router.get("/me", protect, authorize("rider"), riderController.me);
router.patch("/me/availability", protect, authorize("rider"), riderController.toggleMyAvailability);
router.get("/", protect, authorize("admin"), riderController.list);
router.post("/", protect, authorize("admin"), riderController.create);
router.get("/:id", protect, authorize("admin"), riderController.getOne);
router.put("/:id", protect, authorize("admin"), riderController.update);
router.patch("/:id/availability", protect, authorize("admin"), riderController.toggleAvailability);

module.exports = router;
