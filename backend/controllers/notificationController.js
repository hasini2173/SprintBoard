const Notification = require("../models/Notification");
const Task = require("../models/Task");

exports.getNotifications = async (req, res) => {
  try {
    const overdueTasks = await Task.find({
      owner: req.user._id,
      status: { $ne: "Completed" },
      dueDate: { $lt: new Date() },
    }).select("_id title");

    for (const task of overdueTasks) {
      try {
        await Notification.updateOne(
          { user: req.user._id, task: task._id, type: "overdue" },
          {
            $setOnInsert: {
              message: `Task "${task.title}" is overdue.`,
            },
          },
          { upsert: true }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }

    const storedNotifications = await Notification.find({
      user: req.user._id,
      clearedAt: null,
    })
      .populate({
        path: "task",
        select: "title status dueDate",
        match: { owner: req.user._id },
      })
      .sort({ createdAt: -1 })
      .lean();
    const now = new Date();
    const notifications = storedNotifications.filter((notification) => {
      if (!notification.task) return false;
      if (notification.type !== "overdue") return true;
      return notification.task.status !== "Completed" &&
        notification.task.dueDate &&
        new Date(notification.task.dueDate) < now;
    });

    return res.status(200).json({
      success: true,
      data: notifications,
      unreadCount: notifications.filter((notification) => !notification.readAt).length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to load notifications.",
      error: error.message,
    });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, clearedAt: null },
      { readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({ success: true, data: notification });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to update this notification.",
      error: error.message,
    });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, readAt: null, clearedAt: null },
      { readAt: new Date() }
    );
    return res.status(200).json({ success: true, message: "All notifications marked as read." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to mark notifications as read.",
      error: error.message,
    });
  }
};

exports.clearNotifications = async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, clearedAt: null },
      { clearedAt: new Date() }
    );
    return res.status(200).json({ success: true, message: "Notifications cleared." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to clear notifications.",
      error: error.message,
    });
  }
};
