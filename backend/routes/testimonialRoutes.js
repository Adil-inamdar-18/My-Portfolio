
import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createTestimonial,
  getTestimonials,
  getTestimonialById,
  updateTestimonial,
  deleteTestimonial,
} from "../controllers/testimonialController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// PUBLIC ROUTES
router.get("/", getTestimonials);
router.get("/admin", protect, getTestimonials);
router.get("/admin/:id", protect, validateObjectId(), getTestimonialById);
router.get("/:id", validateObjectId(), getTestimonialById);

router.put("/:id", protect, validateObjectId(), updateTestimonial);
router.delete("/:id", protect, validateObjectId(), deleteTestimonial);

// PROTECTED ADMIN ROUTES
router.post("/", protect, createTestimonial);


export default router;
