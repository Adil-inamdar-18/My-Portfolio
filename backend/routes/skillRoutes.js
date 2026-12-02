import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createSkill,
  getSkills,
  updateSkill,
  deleteSkill,
} from "../controllers/skillController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// Public: published skills
router.get("/", getSkills);

// Admin: all skills including drafts
router.get("/admin", protect, getSkills);

// Admin: create skill
router.post("/", protect, createSkill);

router.put("/:id", protect, validateObjectId(), updateSkill);
router.delete("/:id", protect, validateObjectId(), deleteSkill);

export default router;
