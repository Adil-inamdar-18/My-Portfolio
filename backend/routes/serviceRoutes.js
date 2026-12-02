import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  createService,
  getServices,
  getServiceById,
  updateService,
  deleteService,
} from "../controllers/serviceController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// PUBLIC ROUTES
router.get("/", getServices);
router.get("/admin", protect, getServices);
router.get("/admin/:id", protect, validateObjectId(), getServiceById);
router.get("/:id", validateObjectId(), getServiceById);

router.put("/:id", protect, validateObjectId(), updateService);
router.delete("/:id", protect, validateObjectId(), deleteService);

// PROTECTED ADMIN ROUTES
router.post("/", protect, createService);

export default router;
