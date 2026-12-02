
import uploadToCloudinary from "../utils/cloudinaryUpload.js";
import deleteFromCloudinary from "../utils/cloudinaryDelete.js";

export const uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image to upload.",
      });
    }

    const result = await uploadToCloudinary(
      req.file.buffer,
      "beyond-the-frame"
    );

    return res.status(201).json({
      success: true,
      message: "Image uploaded successfully.",
      image: result,
    });
  } catch (error) {
    console.error("Image Upload Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Image upload failed.",
    });
  }
};


export const deleteImage = async (req, res) => {
  try {
    const { publicId } = req.body;

    if (!publicId || typeof publicId !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid image public ID is required.",
      });
    }

    const result = await deleteFromCloudinary(publicId);

    res.status(200).json({
      success: true,
      message: "Image deleted successfully.",
      result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
