
import SiteSettings from "../models/SiteSettings.js";

// GET PUBLIC SITE SETTINGS
export const getPublicSettings = async (req, res) => {
  try {
    const settings = await SiteSettings.findOne({ key: "main" });

    res.status(200).json({
      success: true,
      settings: settings || {},
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET ADMIN SITE SETTINGS
export const getAdminSettings = async (req, res) => {
  try {
    let settings = await SiteSettings.findOne({ key: "main" });

    if (!settings) {
      settings = await SiteSettings.create({ key: "main" });
    }

    res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE SITE SETTINGS
export const updateSiteSettings = async (req, res) => {
  try {
    const allowedFields = [
      "siteName",
      "tagline",
      "heroTitle",
      "heroSubtitle",
      "heroDescription",
      "heroImage",
      "primaryButtonText",
      "primaryButtonLink",
      "secondaryButtonText",
      "secondaryButtonLink",
      "aboutTitle",
      "aboutDescription",
      "aboutImage",
      "aboutHighlights",
      "contactEmail",
      "contactPhone",
      "location",
      "availabilityStatus",
      "socialLinks",
      "seo",
      "footerText",
      "copyrightText",
      "theme",
      "resume",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const settings = await SiteSettings.findOneAndUpdate(
      { key: "main" },
      { $set: updateData },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Website settings updated successfully.",
      settings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
