
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";

interface UploadedImage {
  url: string;
  publicId: string;
}

interface Project {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  category: string;
  technologies: string[];
  coverImage?: UploadedImage;
  gallery?: UploadedImage[];
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
  order?: number;
  status: "draft" | "published";
}

interface ProjectResponse {
  success: boolean;
  project: Project;
  message?: string;
}

interface UploadResponse {
  success: boolean;
  image: UploadedImage;
  message?: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 10;

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

export default function EditProjectPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const projectId = params.id;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    shortDescription: "",
    description: "",
    category: "",
    technologies: "",
    liveUrl: "",
    githubUrl: "",
    featured: false,
    order: 0,
    status: "draft" as "draft" | "published",
  });

  const [newCoverImage, setNewCoverImage] = useState<File | null>(null);
  const [newGalleryImages, setNewGalleryImages] = useState<File[]>([]);
  const [removeGalleryIds, setRemoveGalleryIds] = useState<string[]>([]);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<ProjectResponse>(
        `/projects/admin/${projectId}`,
        { auth: true }
      );

      const item = response.project;

      if (!item) {
        throw new Error("Project details could not be loaded.");
      }

      setProject(item);

      setFormData({
        title: item.title || "",
        slug: item.slug || "",
        shortDescription: item.shortDescription || "",
        description: item.description || "",
        category: item.category || "",
        technologies: Array.isArray(item.technologies)
          ? item.technologies.join(", ")
          : "",
        liveUrl: item.liveUrl || "",
        githubUrl: item.githubUrl || "",
        featured: Boolean(item.featured),
        order: item.order || 0,
        status: item.status || "draft",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load project.";

      if (
        message.toLowerCase().includes("token") ||
        message.toLowerCase().includes("unauthorized")
      ) {
        logoutAdmin();
        router.replace("/admin/login");
        return;
      }

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [projectId, router]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const updateField = (field: string, value: string | boolean | number) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const validateFile = (file: File) => {
    if (!allowedTypes.includes(file.type)) {
      return `${file.name}: Only JPG, PNG, WEBP and AVIF are allowed.`;
    }

    if (file.size > MAX_FILE_SIZE) {
      return `${file.name}: Maximum image size is 5 MB.`;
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
    setNewCoverImage(file);
  };

  const handleGalleryChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    const remainingSlots =
      MAX_GALLERY_IMAGES -
      ((project?.gallery?.length || 0) - removeGalleryIds.length);

    if (files.length > remainingSlots) {
      setError(`You can add only ${Math.max(0, remainingSlots)} more images.`);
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
    setNewGalleryImages(files);
  };

  const toggleGalleryRemoval = (publicId: string) => {
    setRemoveGalleryIds((previous) =>
      previous.includes(publicId)
        ? previous.filter((id) => id !== publicId)
        : [...previous, publicId]
    );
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
        })
      )
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!project) return;

    if (
      !formData.title.trim() ||
      !formData.slug.trim() ||
      !formData.shortDescription.trim() ||
      !formData.category.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);

    const uploadedImages: UploadedImage[] = [];

    try {
      let coverImage = project.coverImage;

      if (newCoverImage) {
        coverImage = await uploadImage(newCoverImage);
        uploadedImages.push(coverImage);
      }

      if (!coverImage?.url || !coverImage?.publicId) {
        throw new Error("A valid cover image is required.");
      }

      const uploadedGallery: UploadedImage[] = [];

      for (const file of newGalleryImages) {
        const uploaded = await uploadImage(file);
        uploadedImages.push(uploaded);
        uploadedGallery.push(uploaded);
      }

      const existingGallery = (project.gallery || []).filter(
        (image) => !removeGalleryIds.includes(image.publicId)
      );

      const finalGallery = [...existingGallery, ...uploadedGallery];

      if (finalGallery.length > MAX_GALLERY_IMAGES) {
        throw new Error(`Maximum ${MAX_GALLERY_IMAGES} gallery images allowed.`);
      }

      await apiRequest<ProjectResponse>(`/projects/${projectId}`, {
        method: "PUT",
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
          coverImage,
          gallery: finalGallery,
          liveUrl: formData.liveUrl.trim(),
          githubUrl: formData.githubUrl.trim(),
          featured: formData.featured,
          order: Number(formData.order) || 0,
          status: formData.status,
        }),
      });

      const imagesToDelete: UploadedImage[] = [];

      if (
        newCoverImage &&
        project.coverImage?.publicId &&
        project.coverImage.publicId !== coverImage.publicId
      ) {
        imagesToDelete.push(project.coverImage);
      }

      const removedImages = (project.gallery || []).filter((image) =>
        removeGalleryIds.includes(image.publicId)
      );

      imagesToDelete.push(...removedImages);

      if (imagesToDelete.length) {
        await deleteUploadedImages(imagesToDelete);
      }

      router.push("/admin/projects");
    } catch (err) {
      await deleteUploadedImages(uploadedImages);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update project. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-white/40";

  const labelClass = "mb-2 block text-sm text-neutral-300";

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080808] text-white lg:flex">
        <AdminSidebar />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm tracking-widest text-neutral-500">
            LOADING PROJECT...
          </p>
        </div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-[#080808] text-white lg:flex">
        <AdminSidebar />
        <section className="flex-1 px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold">Project Not Found</h1>
          <p className="mt-3 text-sm text-neutral-400">{error}</p>
          <Link
            href="/admin/projects"
            className="mt-6 inline-block rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black"
          >
            Back to Projects
          </Link>
        </section>
      </main>
    );
  }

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

            <h1 className="mt-5 text-3xl font-semibold">Edit Project</h1>
            <p className="mt-2 text-sm text-neutral-400">
              Update your project details, images and publishing status.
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
                  onChange={(e) => updateField("title", e.target.value)}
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
                  onChange={(e) =>
                    updateField("technologies", e.target.value)
                  }
                  placeholder="React, Next.js, Node.js"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="order" className={labelClass}>
                  Display Order
                </label>
                <input
                  id="order"
                  type="number"
                  value={formData.order}
                  onChange={(e) =>
                    updateField("order", Number(e.target.value))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-5 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-medium">Project Media</h2>

              <div>
                <label className={labelClass}>Current Cover Image</label>
                {project.coverImage?.url && (
                  <img
                    src={project.coverImage.url}
                    alt="Current project cover"
                    className="mb-4 h-48 w-full rounded-lg object-cover"
                  />
                )}

                <label htmlFor="coverImage" className={labelClass}>
                  Replace Cover Image
                </label>
                <input
                  id="coverImage"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleCoverChange}
                  className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                />

                {newCoverImage && (
                  <p className="mt-2 text-xs text-neutral-400">
                    New cover: {newCoverImage.name}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass}>Current Gallery</label>

                {project.gallery && project.gallery.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {project.gallery.map((image) => {
                      const removed = removeGalleryIds.includes(image.publicId);

                      return (
                        <div
                          key={image.publicId}
                          className={`relative overflow-hidden rounded-lg border ${
                            removed
                              ? "border-red-500/50 opacity-40"
                              : "border-white/10"
                          }`}
                        >
                          <img
                            src={image.url}
                            alt="Project gallery"
                            className="h-32 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              toggleGalleryRemoval(image.publicId)
                            }
                            className="w-full border-t border-white/10 px-2 py-2 text-xs text-red-400 hover:bg-red-500/10"
                          >
                            {removed ? "Undo Removal" : "Remove Image"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500">
                    No gallery images available.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="galleryImages" className={labelClass}>
                  Add Gallery Images
                </label>
                <input
                  id="galleryImages"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  onChange={handleGalleryChange}
                  className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                />
                <p className="mt-2 text-xs text-neutral-500">
                  Maximum {MAX_GALLERY_IMAGES} gallery images in total. Each
                  image must be under 5 MB.
                </p>
                {newGalleryImages.length > 0 && (
                  <p className="mt-2 text-xs text-neutral-400">
                    {newGalleryImages.length} new image(s) selected.
                  </p>
                )}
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
                  onChange={(e) =>
                    updateField("featured", e.target.checked)
                  }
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
                      e.target.value as "draft" | "published"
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
                {saving ? "Uploading & Saving..." : "Update Project"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
