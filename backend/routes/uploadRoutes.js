import express from "express";
import upload from "../middleware/uploadMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import { uploadImage, deleteImage } from "../controllers/uploadController.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many upload requests. Please try again later.",
  },
});
router.post(
  "/image",
  protect,
  uploadLimiter,
  upload.single("image"),
  uploadImage,
);

router.delete("/image", protect, uploadLimiter, deleteImage);

export default router;
