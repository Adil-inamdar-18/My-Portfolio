import Project from "../models/Project.js";

export const createProject = async (req, res) => {
  try {
    const {
      title,
      slug,
      shortDescription,
      description,
      category,
      technologies,
      coverImage,
      gallery,
      liveUrl,
      githubUrl,
      featured,
      order,
      status,
    } = req.body;

    if (!title || !slug || !shortDescription) {
      return res.status(400).json({
        success: false,
        message: "Title, slug and short description are required.",
      });
    }

    const existingProject = await Project.findOne({ slug });

    if (existingProject) {
      return res.status(409).json({
        success: false,
        message: "A project with this slug already exists.",
      });
    }

    const project = await Project.create({
      title,
      slug,
      shortDescription,
      description,
      category,
      technologies,
      coverImage,
      gallery,
      liveUrl,
      githubUrl,
      featured,
      order,
      status,
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project,
    });
  } catch (error) {
    console.error("Create Project Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create project.",
    });
  }
};

export const getProjects = async (req, res) => {
  try {
    const filter = {};

    if (!req.admin) {
      filter.status = "published";
    }

    const projects = await Project.find(filter).sort({
      order: 1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    console.error("Get Projects Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch projects.",
    });
  }
};

export const getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (project.status !== "published" && !req.admin) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(200).json({
      success: true,
      project,
    });
  } catch (error) {
    console.error("Get Project Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch project.",
    });
  }
};

export const updateProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const updates = [
      "title",
      "slug",
      "shortDescription",
      "description",
      "category",
      "technologies",
      "coverImage",
      "gallery",
      "liveUrl",
      "githubUrl",
      "featured",
      "order",
      "status",
    ];

    updates.forEach((field) => {
      if (req.body[field] !== undefined) {
        project[field] = req.body[field];
      }
    });

    await project.save();

    return res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      project,
    });
  } catch (error) {
    console.error("Update Project Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update project.",
    });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    await project.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Project Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete project.",
    });
  }
};
