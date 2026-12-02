
import cloudinary from "../config/cloudinary.js";
import { Readable } from "node:stream";

const uploadToCloudinary = (fileBuffer, folder = "beyond-the-frame") => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
        });
      }
    );

    Readable.from(fileBuffer).pipe(uploadStream);
  });
};

export default uploadToCloudinary;
