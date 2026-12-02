
import mongoose from "mongoose";

const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "main",
      unique: true,
      immutable: true,
    },

    // GENERAL
    siteName: {
      type: String,
      default: "BEYOND THE FRAME",
    },
    tagline: {
      type: String,
      default: "",
    },

    // HERO SECTION
    heroTitle: {
      type: String,
      default: "",
    },
    heroSubtitle: {
      type: String,
      default: "",
    },
    heroDescription: {
      type: String,
      default: "",
    },
    heroImage: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    primaryButtonText: {
      type: String,
      default: "Explore My Work",
    },
    primaryButtonLink: {
      type: String,
      default: "#projects",
    },
    secondaryButtonText: {
      type: String,
      default: "Contact Me",
    },
    secondaryButtonLink: {
      type: String,
      default: "#contact",
    },

    // ABOUT SECTION
    aboutTitle: {
      type: String,
      default: "",
    },
    aboutDescription: {
      type: String,
      default: "",
    },
    aboutImage: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    aboutHighlights: {
      type: [String],
      default: [],
    },

    // CONTACT INFORMATION
    contactEmail: {
      type: String,
      default: "",
    },
    contactPhone: {
      type: String,
      default: "",
    },
    location: {
      type: String,
      default: "",
    },
    availabilityStatus: {
      type: String,
      default: "Available for opportunities",
    },

    // SOCIAL LINKS
    socialLinks: {
      type: [
        {
          platform: { type: String, trim: true },
          url: { type: String, trim: true },
        },
      ],
      default: [],
    },

    // SEO
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      keywords: { type: [String], default: [] },
      ogImage: {
        url: { type: String, default: "" },
        publicId: { type: String, default: "" },
      },
    },

    // FOOTER
    footerText: {
      type: String,
      default: "",
    },
    copyrightText: {
      type: String,
      default: "",
    },

    // THEME
    theme: {
      primaryColor: { type: String, default: "#8B5CF6" },
      secondaryColor: { type: String, default: "#06B6D4" },
      backgroundColor: { type: String, default: "#08080D" },
    },

    // RESUME
    resume: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      fileName: { type: String, default: "" },
    },
  },
  {
    timestamps: true,
  }
);

const SiteSettings = mongoose.model("SiteSettings", siteSettingsSchema);

export default SiteSettings;
