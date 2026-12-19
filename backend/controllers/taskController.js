const Task = require("../models/Task");
const Project = require("../models/Project");
const Notification = require("../models/Notification");
const mongoose = require("mongoose");

const createTaskNotification = async (userId, task, type, message) => {
  try {
    await Notification.updateOne(
      { user: userId, task: task._id, type },
      { $setOnInsert: { message } },
      { upsert: true }
    );
    return null;
  } catch (error) {
    if (error.code === 11000) return null;
    console.error("Task saved, but its notification could not be created:", error.message);
    return "The task was saved, but its notification could not be created.";
  }
};

// Create Task
exports.createTask = async (req, res) => {
  try {
    const { title, description, status, priority, project, dueDate } = req.body || {};

    if (typeof title !== "string" || !title.trim() || !project) {
      return res.status(400).json({
        success: false,
        message: "Task title and project ID are required",
      });
    }

    if (dueDate && Number.isNaN(new Date(dueDate).getTime())) {
      return res.status(400).json({
        success: false,
        message: "A valid task due date is required",
      });
    }

    if (typeof project !== "string" || !mongoose.isValidObjectId(project)) {
      return res.status(400).json({
        success: false,
        message: "A valid project ID is required",
      });
    }

    const projectExists = await Project.findOne({
      _id: project,
      owner: req.user._id,
    });

    if (!projectExists) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const task = await Task.create({
      title: title.trim(),
      owner: req.user._id,
      description,
      status,
      priority,
      project,
      dueDate: dueDate || undefined,
    });

    const notificationWarning = await createTaskNotification(
      req.user._id,
      task,
      "new-task",
      `New task created: "${task.title}".`
    );

    return res.status(201).json({
      success: true,
      data: task,
      ...(notificationWarning ? { notificationWarning } : {}),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to create task",
      error: error.message,
    });
  }
};

// Get All Tasks
exports.getAllTasks = async (req, res) => {
  try {
    const tasks = await Task.find({ owner: req.user._id })
      .populate({
        path: "project",
        select: "name",
        match: { owner: req.user._id },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
};
// Get Task By ID
exports.getTaskById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format",
      });
    }

    const task = await Task.findOne({
      _id: req.params.id,
      owner: req.user._id,
    }).populate({
      path: "project",
      select: "name",
      match: { owner: req.user._id },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update Task
exports.updateTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format",
      });
    }

    const body = req.body || {};
    const updateData = {};
    for (const field of ["title", "description", "status", "priority", "project", "dueDate"]) {
      if (body[field] !== undefined) updateData[field] = body[field];
    }

    const taskFilter = { _id: req.params.id, owner: req.user._id };
    const previousTask = await Task.findOne(taskFilter).select("status project");
    if (!previousTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    if (updateData.title !== undefined) {
      if (typeof updateData.title !== "string" || !updateData.title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Task title is required",
        });
      }
      updateData.title = updateData.title.trim();
    }

    let targetProject = updateData.project || previousTask.project?.toString();
    if (updateData.project !== undefined) {
      if (!updateData.project) {
        return res.status(400).json({
          success: false,
          message: "Task project ID is required",
        });
      }
      if (typeof updateData.project !== "string" ||
          !mongoose.isValidObjectId(updateData.project)) {
        return res.status(400).json({
          success: false,
          message: "A valid project ID is required",
        });
      }
      targetProject = updateData.project;
    }

    if (!targetProject || !mongoose.isValidObjectId(targetProject)) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }
    const projectExists = await Project.findOne({
      _id: targetProject,
      owner: req.user._id,
    });
    if (!projectExists) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    if (updateData.dueDate !== undefined) {
      if (updateData.dueDate && Number.isNaN(new Date(updateData.dueDate).getTime())) {
        return res.status(400).json({
          success: false,
          message: "A valid task due date is required",
        });
      }
      updateData.dueDate = updateData.dueDate || null;
    }

    const task = await Task.findOneAndUpdate(
      taskFilter,
      updateData,
      { new: true, runValidators: true }
    ).populate({
      path: "project",
      select: "name",
      match: { owner: req.user._id },
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    let notificationWarning;
    if (
      previousTask &&
      previousTask.status !== "Completed" &&
      task.status === "Completed"
    ) {
      notificationWarning = await createTaskNotification(
        req.user._id,
        task,
        "task-completed",
        `Task completed: "${task.title}".`
      );
    }

    return res.status(200).json({
      success: true,
      data: task,
      ...(notificationWarning ? { notificationWarning } : {}),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete Task
exports.deleteTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format",
      });
    }

    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    await Notification.deleteMany({
      user: req.user._id,
      task: task._id,
    });

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};