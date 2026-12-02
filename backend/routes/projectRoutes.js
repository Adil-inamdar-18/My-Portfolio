import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/projectController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// Public: published projects only
router.get("/", getProjects);

// Admin: all projects, including drafts
router.get("/admin", protect, getProjects);

router.get("/admin/:id", protect, validateObjectId(), getProjectById);
router.get("/:id", validateObjectId(), getProjectById);

router.put("/:id", protect, validateObjectId(), updateProject);
router.delete("/:id", protect, validateObjectId(), deleteProject);

// Admin: create project
router.post("/", protect, createProject);

export default router;
