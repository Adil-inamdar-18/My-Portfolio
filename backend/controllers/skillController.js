import Skill from "../models/Skill.js";

export const createSkill = async (req, res) => {
  try {
    const { name, category } = req.body;

    if (!name || !category) {
      return res.status(400).json({
        success: false,
        message: "Skill name and category are required.",
      });
    }

    const allowedFields = [
      "name",
      "category",
      "icon",
      "proficiency",
      "order",
      "featured",
      "status",
    ];

    const skillData = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        skillData[field] = req.body[field];
      }
    });

    const skill = await Skill.create(skillData);

    res.status(201).json({
      success: true,
      message: "Skill created successfully.",
      skill,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getSkills = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const skills = await Skill.find(filter).sort({
      order: 1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: skills.length,
      skills,
    });
  } catch (error) {
    console.error("Get Skills Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch skills.",
    });
  }
};

export const updateSkill = async (req, res) => {
  try {
    const skill = await Skill.findById(req.params.id);

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: "Skill not found.",
      });
    }

    const allowedFields = [
      "name",
      "category",
      "icon",
      "proficiency",
      "order",
      "featured",
      "status",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        skill[field] = req.body[field];
      }
    });

    await skill.save();

    return res.status(200).json({
      success: true,
      message: "Skill updated successfully.",
      skill,
    });
  } catch (error) {
    console.error("Update Skill Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update skill.",
    });
  }
};

export const deleteSkill = async (req, res) => {
  try {
    const skill = await Skill.findById(req.params.id);

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: "Skill not found.",
      });
    }

    await skill.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Skill deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Skill Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete skill.",
    });
  }
};
