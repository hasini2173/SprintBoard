const express = require("express");
const notificationController = require("../controllers/notificationController");

const router = express.Router();

router.get("/", notificationController.getNotifications);
router.patch("/read-all", notificationController.markAllAsRead);
router.delete("/", notificationController.clearNotifications);
router.patch("/:id/read", notificationController.markAsRead);

module.exports = router;
