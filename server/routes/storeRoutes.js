const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const storeController = require("../controllers/storeController");

const router = express.Router();

router.get("/", protect, authorize("admin", "rider"), storeController.list);
router.post("/", protect, authorize("admin"), storeController.create);
router.put("/:id", protect, authorize("admin"), storeController.update);

module.exports = router;
