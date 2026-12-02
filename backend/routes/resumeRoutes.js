import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createExperience,
  getExperiences,
  updateExperience,
  deleteExperience,
  createEducation,
  getEducations,
  updateEducation,
  deleteEducation,
} from "../controllers/resumeController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// EXPERIENCE
router.get("/experience", getExperiences);
router.get("/experience/admin", protect, getExperiences);
router.post("/experience", protect, createExperience);
router.put("/experience/:id", protect, validateObjectId(), updateExperience);
router.delete("/experience/:id", protect, validateObjectId(), deleteExperience);

// EDUCATION
router.get("/education", getEducations);
router.get("/education/admin", protect, getEducations);
router.post("/education", protect, createEducation);
router.put("/education/:id", protect, validateObjectId(), updateEducation);
router.delete("/education/:id", protect, validateObjectId(), deleteEducation);

export default router;
