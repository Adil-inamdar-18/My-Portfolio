
import express from "express";
import protect from "../middleware/authMiddleware.js";

import {
  getPublicSettings,
  getAdminSettings,
  updateSiteSettings,
} from "../controllers/siteSettingsController.js";

const router = express.Router();

// PUBLIC ROUTE
router.get("/", getPublicSettings);

// PROTECTED ADMIN ROUTES
router.get("/admin", protect, getAdminSettings);
router.put("/admin", protect, updateSiteSettings);

export default router;
