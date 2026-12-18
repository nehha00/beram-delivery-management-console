const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const trackingController = require("../controllers/trackingController");

const router = express.Router();

router.get("/", protect, authorize("admin"), trackingController.snapshot);

module.exports = router;
