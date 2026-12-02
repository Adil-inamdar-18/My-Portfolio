
import Experience from "../models/Experience.js";
import Education from "../models/Education.js";

// EXPERIENCE


export const createExperience = async (req, res) => {
  try {
    const allowedFields = [
      "company",
      "position",
      "employmentType",
      "location",
      "description",
      "responsibilities",
      "technologies",
      "companyLogo",
      "startDate",
      "endDate",
      "currentlyWorking",
      "order",
      "status",
    ];

    const experienceData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        experienceData[field] = req.body[field];
      }
    });

    const experience = await Experience.create(experienceData);

    res.status(201).json({
      success: true,
      message: "Experience created successfully.",
      experience,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const getExperiences = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const experiences = await Experience.find(filter).sort({
      order: 1,
      startDate: -1,
    });

    return res.status(200).json({
      success: true,
      count: experiences.length,
      experiences,
    });
  } catch (error) {
    console.error("Get Experience Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch experiences.",
    });
  }
};

export const updateExperience = async (req, res) => {
  try {
    const experience = await Experience.findById(req.params.id);

    if (!experience) {
      return res.status(404).json({
        success: false,
        message: "Experience not found.",
      });
    }

    const allowedFields = [
      "company",
      "position",
      "employmentType",
      "location",
      "description",
      "responsibilities",
      "technologies",
      "companyLogo",
      "startDate",
      "endDate",
      "currentlyWorking",
      "order",
      "status",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        experience[field] = req.body[field];
      }
    });

    await experience.save();

    return res.status(200).json({
      success: true,
      message: "Experience updated successfully.",
      experience,
    });
  } catch (error) {
    console.error("Update Experience Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update experience.",
    });
  }
};

export const deleteExperience = async (req, res) => {
  try {
    const experience = await Experience.findById(req.params.id);

    if (!experience) {
      return res.status(404).json({
        success: false,
        message: "Experience not found.",
      });
    }

    await experience.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Experience deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Experience Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete experience.",
    });
  }
};

// EDUCATION


export const createEducation = async (req, res) => {
  try {
    const allowedFields = [
      "institution",
      "degree",
      "fieldOfStudy",
      "location",
      "description",
      "grade",
      "institutionLogo",
      "startDate",
      "endDate",
      "currentlyStudying",
      "order",
      "status",
    ];

    const educationData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        educationData[field] = req.body[field];
      }
    });

    const education = await Education.create(educationData);

    res.status(201).json({
      success: true,
      message: "Education created successfully.",
      education,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const getEducations = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const educations = await Education.find(filter).sort({
      order: 1,
      startDate: -1,
    });

    return res.status(200).json({
      success: true,
      count: educations.length,
      educations,
    });
  } catch (error) {
    console.error("Get Education Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch education records.",
    });
  }
};

export const updateEducation = async (req, res) => {
  try {
    const education = await Education.findById(req.params.id);

    if (!education) {
      return res.status(404).json({
        success: false,
        message: "Education record not found.",
      });
    }

    const allowedFields = [
      "institution",
      "degree",
      "fieldOfStudy",
      "location",
      "description",
      "grade",
      "institutionLogo",
      "startDate",
      "endDate",
      "currentlyStudying",
      "order",
      "status",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        education[field] = req.body[field];
      }
    });

    await education.save();

    return res.status(200).json({
      success: true,
      message: "Education updated successfully.",
      education,
    });
  } catch (error) {
    console.error("Update Education Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update education.",
    });
  }
};

export const deleteEducation = async (req, res) => {
  try {
    const education = await Education.findById(req.params.id);

    if (!education) {
      return res.status(404).json({
        success: false,
        message: "Education record not found.",
      });
    }

    await education.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Education deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Education Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete education.",
    });
  }
};
