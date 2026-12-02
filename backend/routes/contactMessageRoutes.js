import express from "express";
import rateLimit from "express-rate-limit";
import protect from "../middleware/authMiddleware.js";

import {
  createContactMessage,
  getContactMessages,
  getContactMessageById,
  updateContactMessageStatus,
  deleteContactMessage,
} from "../controllers/contactMessageController.js";
import validateObjectId from "../middleware/validateObjectId.js";

const router = express.Router();

// Public contact form rate limiter
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many messages submitted. Please try again later.",
  },
});

// PUBLIC ROUTE
router.post("/", contactLimiter, createContactMessage);

// PROTECTED ADMIN ROUTES
router.get("/admin", protect, getContactMessages);
router.get("/admin/:id", protect, validateObjectId(), getContactMessageById);

router.patch(
  "/admin/:id/status",
  protect,
  validateObjectId(),
  updateContactMessageStatus,
);

router.delete("/admin/:id", protect, validateObjectId(), deleteContactMessage);

export default router;
