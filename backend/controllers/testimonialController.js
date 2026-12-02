
import Testimonial from "../models/Testimonial.js";

// CREATE TESTIMONIAL
export const createTestimonial = async (req, res) => {
  try {
    const { authorName, quote } = req.body;

    if (!authorName || !quote) {
      return res.status(400).json({
        success: false,
        message: "Author name and quote are required.",
      });
    }

    const allowedFields = [
      "authorName",
      "authorRole",
      "company",
      "quote",
      "avatar",
      "rating",
      "order",
      "featured",
      "status",
    ];

    const testimonialData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        testimonialData[field] = req.body[field];
      }
    });

    const testimonial = await Testimonial.create(testimonialData);

    res.status(201).json({
      success: true,
      message: "Testimonial created successfully.",
      testimonial,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET TESTIMONIALS
export const getTestimonials = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const testimonials = await Testimonial.find(filter).sort({
      order: 1,
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: testimonials.length,
      testimonials,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET SINGLE TESTIMONIAL
export const getTestimonialById = async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);

    if (
      !testimonial ||
      (!req.admin && testimonial.status !== "published")
    ) {
      return res.status(404).json({
        success: false,
        message: "Testimonial not found.",
      });
    }

    res.status(200).json({
      success: true,
      testimonial,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE TESTIMONIAL
export const updateTestimonial = async (req, res) => {
  try {
    const allowedFields = [
      "authorName",
      "authorRole",
      "company",
      "quote",
      "avatar",
      "rating",
      "order",
      "featured",
      "status",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const testimonial = await Testimonial.findByIdAndUpdate(
      req.params.id,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!testimonial) {
      return res.status(404).json({
        success: false,
        message: "Testimonial not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Testimonial updated successfully.",
      testimonial,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE TESTIMONIAL
export const deleteTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);

    if (!testimonial) {
      return res.status(404).json({
        success: false,
        message: "Testimonial not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Testimonial deleted successfully.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
