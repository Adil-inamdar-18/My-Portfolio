
import Service from "../models/Service.js";

// CREATE SERVICE
export const createService = async (req, res) => {
  try {
    const { title, slug, shortDescription } = req.body;

    if (!title || !slug || !shortDescription) {
      return res.status(400).json({
        success: false,
        message: "Title, slug and short description are required.",
      });
    }

    const existingService = await Service.findOne({ slug });

    if (existingService) {
      return res.status(409).json({
        success: false,
        message: "A service with this slug already exists.",
      });
    }

    const allowedFields = [
      "title",
      "slug",
      "shortDescription",
      "description",
      "icon",
      "features",
      "technologies",
      "coverImage",
      "order",
      "featured",
      "status",
    ];

    const serviceData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        serviceData[field] = req.body[field];
      }
    });

    const service = await Service.create(serviceData);

    res.status(201).json({
      success: true,
      message: "Service created successfully.",
      service,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET SERVICES
export const getServices = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const services = await Service.find(filter).sort({
      order: 1,
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: services.length,
      services,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET SINGLE SERVICE
export const getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);

    if (!service || (!req.admin && service.status !== "published")) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    res.status(200).json({
      success: true,
      service,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE SERVICE
export const updateService = async (req, res) => {
  try {
    const allowedFields = [
      "title",
      "slug",
      "shortDescription",
      "description",
      "icon",
      "features",
      "technologies",
      "coverImage",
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

    const service = await Service.findByIdAndUpdate(
      req.params.id,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Service updated successfully.",
      service,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE SERVICE
export const deleteService = async (req, res) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Service deleted successfully.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
