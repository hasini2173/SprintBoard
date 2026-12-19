const express = require("express");
const router = express.Router();
const projectController = require("../controllers/projectController");
const requireAuth = require("../middleware/requireAuth");

router.use(requireAuth);

// POST /api/projects — Create a project
router.post("/", projectController.createProject);

// GET /api/projects — Get all projects
router.get("/", projectController.getAllProjects);

// GET /api/projects/:id — Get one project
router.get("/:id", projectController.getProjectById);

// PUT /api/projects/:id — Update a project
router.put("/:id", projectController.updateProject);

// DELETE /api/projects/:id — Delete a project
router.delete("/:id", projectController.deleteProject);

module.exports = router;