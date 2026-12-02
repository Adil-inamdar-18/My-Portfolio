"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { apiRequest } from "@/lib/api";

interface ProjectFormData {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  category: string;
  technologies: string;
  liveUrl: string;
  githubUrl: string;
  featured: boolean;
  status: "draft" | "published";
}

interface UploadedImage {
  url: string;
  publicId: string;
}

interface UploadResponse {
  success: boolean;
  image?: UploadedImage;
  message?: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 10;

const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export default function NewProjectPage() {
  const router = useRouter();

  const [formData, setFormData] = useState<ProjectFormData>({
    title: "",
    slug: "",
    shortDescription: "",
    description: "",
    category: "",
    technologies: "",
    liveUrl: "",
    githubUrl: "",
    featured: false,
    status: "draft",
  });

  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [galleryImages, setGalleryImages] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const updateField = (
    field: keyof ProjectFormData,
    value: string | boolean,
  ) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const generateSlug = (title: string) =>
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const handleTitleChange = (value: string) => {
    setFormData((previous) => ({
      ...previous,
      title: value,
      slug: generateSlug(value),
    }));
  };

  const validateFile = (file: File) => {
    if (!allowedTypes.includes(file.type)) {
      return `${file.name}: Only JPG, PNG, WEBP and AVIF are allowed.`;
    }

    if (file.size > MAX_FILE_SIZE) {
      return `${file.name}: Image size must not exceed 5 MB.`;
    }

    return "";
  };

  const handleCoverChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const validationError = validateFile(file);

    if (validationError) {
      setError(validationError);
      event.target.value = "";
      return;
    }

    setError("");
    setCoverImage(file);
  };

  const handleGalleryChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    if (files.length > MAX_GALLERY_IMAGES) {
      setError(`You can select up to ${MAX_GALLERY_IMAGES} gallery images.`);
      event.target.value = "";
      return;
    }

    const invalidFile = files.map(validateFile).find(Boolean);

    if (invalidFile) {
      setError(invalidFile);
      event.target.value = "";
      return;
    }

    setError("");
    setGalleryImages(files);
  };

  const uploadImage = async (file: File): Promise<UploadedImage> => {
    const body = new FormData();
    body.append("image", file);

    const response = await apiRequest<UploadResponse>("/upload/image", {
      method: "POST",
      body,
      auth: true,
    });

    if (!response.image?.url || !response.image?.publicId) {
      throw new Error(response.message || "Image upload failed.");
    }

    return response.image;
  };

  const deleteUploadedImages = async (images: UploadedImage[]) => {
    await Promise.allSettled(
      images.map((image) =>
        apiRequest("/upload/image", {
          method: "DELETE",
          body: JSON.stringify({ publicId: image.publicId }),
          auth: true,
        }),
      ),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!formData.title.trim() || !formData.slug.trim()) {
      setError("Project title and slug are required.");
      return;
    }

    if (!formData.shortDescription.trim() || !formData.category.trim()) {
      setError("Short description and category are required.");
      return;
    }

    if (!coverImage) {
      setError("Please select a cover image.");
      return;
    }

    if (galleryImages.length > MAX_GALLERY_IMAGES) {
      setError(`Maximum ${MAX_GALLERY_IMAGES} gallery images are allowed.`);
      return;
    }

    setSaving(true);

    const uploadedImages: UploadedImage[] = [];

    try {
      const uploadedCover = await uploadImage(coverImage);
      uploadedImages.push(uploadedCover);

      const uploadedGallery: UploadedImage[] = [];

      for (const file of galleryImages) {
        const uploaded = await uploadImage(file);
        uploadedImages.push(uploaded);
        uploadedGallery.push(uploaded);
      }

      await apiRequest("/projects", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          title: formData.title.trim(),
          slug: formData.slug.trim(),
          shortDescription: formData.shortDescription.trim(),
          description: formData.description.trim(),
          category: formData.category.trim(),
          technologies: formData.technologies
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          coverImage: uploadedCover,
          gallery: uploadedGallery,
          liveUrl: formData.liveUrl.trim(),
          githubUrl: formData.githubUrl.trim(),
          featured: formData.featured,
          status: formData.status,
        }),
      });

      router.push("/admin/projects");
    } catch (err) {
      await deleteUploadedImages(uploadedImages);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create project. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-white/40";

  const labelClass = "mb-2 block text-sm text-neutral-300";

  return (
    <main className="min-h-screen bg-[#080808] text-white lg:flex">
      <AdminSidebar />

      <section className="min-w-0 flex-1 px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10 border-b border-white/10 pb-8">
            <Link
              href="/admin/projects"
              className="text-sm text-neutral-400 transition hover:text-white"
            >
              ← Back to Projects
            </Link>

            <h1 className="mt-5 text-3xl font-semibold">Add New Project</h1>

            <p className="mt-2 text-sm text-neutral-400">
              Add and configure a project for your portfolio.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-5 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-medium">Basic Information</h2>

              <div>
                <label htmlFor="title" className={labelClass}>
                  Project Title *
                </label>
                <input
                  id="title"
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Enter project title"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="slug" className={labelClass}>
                  URL Slug *
                </label>
                <input
                  id="slug"
                  value={formData.slug}
                  onChange={(e) => updateField("slug", e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="shortDescription" className={labelClass}>
                  Short Description *
                </label>
                <textarea
                  id="shortDescription"
                  rows={2}
                  value={formData.shortDescription}
                  onChange={(e) =>
                    updateField("shortDescription", e.target.value)
                  }
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="description" className={labelClass}>
                  Full Description
                </label>
                <textarea
                  id="description"
                  rows={5}
                  value={formData.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="category" className={labelClass}>
                  Category *
                </label>
                <input
                  id="category"
                  value={formData.category}
                  onChange={(e) => updateField("category", e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="technologies" className={labelClass}>
                  Technologies
                </label>
                <input
                  id="technologies"
                  value={formData.technologies}
                  onChange={(e) => updateField("technologies", e.target.value)}
                  placeholder="React, Next.js, Node.js, MongoDB"
                  className={inputClass}
                />
                <p className="mt-2 text-xs text-neutral-500">
                  Separate technologies with commas.
                </p>
              </div>
            </div>

            <div className="space-y-5 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-medium">Project Media</h2>

              <div>
                <label htmlFor="coverImage" className={labelClass}>
                  Cover Image *
                </label>
                <input
                  id="coverImage"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleCoverChange}
                  required
                  className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                />
                {coverImage && (
                  <p className="mt-2 text-xs text-neutral-400">
                    Selected: {coverImage.name}
                  </p>
                )}
                <p className="mt-2 text-xs text-neutral-500">
                  JPG, PNG, WEBP or AVIF. Maximum 5 MB.
                </p>
              </div>

              <div>
                <label htmlFor="galleryImages" className={labelClass}>
                  Project Gallery
                </label>
                <input
                  id="galleryImages"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  onChange={handleGalleryChange}
                  className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                />
                {galleryImages.length > 0 && (
                  <p className="mt-2 text-xs text-neutral-400">
                    {galleryImages.length} gallery image(s) selected.
                  </p>
                )}
                <p className="mt-2 text-xs text-neutral-500">
                  Maximum {MAX_GALLERY_IMAGES} images, 5 MB each.
                </p>
              </div>
            </div>

            <div className="space-y-5 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-medium">Project Links</h2>

              <div>
                <label htmlFor="liveUrl" className={labelClass}>
                  Live Website URL
                </label>
                <input
                  id="liveUrl"
                  type="url"
                  value={formData.liveUrl}
                  onChange={(e) => updateField("liveUrl", e.target.value)}
                  placeholder="https://example.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="githubUrl" className={labelClass}>
                  GitHub Repository URL
                </label>
                <input
                  id="githubUrl"
                  type="url"
                  value={formData.githubUrl}
                  onChange={(e) => updateField("githubUrl", e.target.value)}
                  placeholder="https://github.com/username/project"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-5 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-medium">Publishing Options</h2>

              <label className="flex items-center gap-3 text-sm text-neutral-300">
                <input
                  type="checkbox"
                  checked={formData.featured}
                  onChange={(e) => updateField("featured", e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                Mark as featured project
              </label>

              <div>
                <label htmlFor="status" className={labelClass}>
                  Publication Status
                </label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) =>
                    updateField(
                      "status",
                      e.target.value as "draft" | "published",
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#151515] px-4 py-3 text-sm outline-none focus:border-white/40"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <Link
                href="/admin/projects"
                className="rounded-lg border border-white/15 px-6 py-3 text-sm transition hover:bg-white/10"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Uploading & Saving..." : "Save Project"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
