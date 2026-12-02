
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";

interface ServiceImage {
  url: string;
  publicId: string;
}

interface Service {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  icon: string;
  features: string[];
  technologies: string[];
  coverImage?: ServiceImage;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

interface ServiceResponse {
  success: boolean;
  services?: Service[];
  service?: Service;
  message?: string;
}

interface UploadResponse {
  success: boolean;
  image: ServiceImage;
  message?: string;
}

interface ServiceForm {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  icon: string;
  features: string;
  technologies: string;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

const emptyForm: ServiceForm = {
  title: "",
  slug: "",
  shortDescription: "",
  description: "",
  icon: "",
  features: "",
  technologies: "",
  order: 0,
  featured: false,
  status: "draft",
};

export default function AdminServicesPage() {
  const router = useRouter();

  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyForm);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<ServiceResponse>("/services/admin", {
        auth: true,
      });

      setServices(response.services || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load services.";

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
  }, [router]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const filteredServices = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return services;

    return services.filter((item) =>
      [item.title, item.slug, item.shortDescription]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [services, search]);

  const publishedCount = services.filter(
    (item) => item.status === "published"
  ).length;

  const draftCount = services.filter(
    (item) => item.status === "draft"
  ).length;

  const featuredCount = services.filter((item) => item.featured).length;

  const updateField = (
    field: keyof ServiceForm,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const createSlug = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const openCreateForm = () => {
    setEditingService(null);
    setForm(emptyForm);
    setCoverFile(null);
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const openEditForm = (item: Service) => {
    setEditingService(item);
    setCoverFile(null);

    setForm({
      title: item.title,
      slug: item.slug,
      shortDescription: item.shortDescription,
      description: item.description || "",
      icon: item.icon || "",
      features: (item.features || []).join("\n"),
      technologies: (item.technologies || []).join(", "),
      order: item.order || 0,
      featured: item.featured,
      status: item.status,
    });

    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;

    setFormOpen(false);
    setEditingService(null);
    setForm(emptyForm);
    setCoverFile(null);
  };

  const handleTitleChange = (value: string) => {
    setForm((previous) => ({
      ...previous,
      title: value,
      slug:
        !editingService || previous.slug === createSlug(editingService.title)
          ? createSlug(value)
          : previous.slug,
    }));
  };

  const handleCoverChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG, WEBP and AVIF images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Cover image must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setCoverFile(file);
  };

  const uploadCover = async (file: File): Promise<ServiceImage> => {
    const body = new FormData();
    body.append("image", file);

    const response = await apiRequest<UploadResponse>("/upload/image", {
      method: "POST",
      body,
      auth: true,
    });

    if (!response.image?.url || !response.image?.publicId) {
      throw new Error(response.message || "Cover image upload failed.");
    }

    return response.image;
  };

  const deleteUploadedCover = async (image: ServiceImage) => {
    await Promise.allSettled([
      apiRequest("/upload/image", {
        method: "DELETE",
        body: JSON.stringify({ publicId: image.publicId }),
        auth: true,
      }),
    ]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.title.trim() ||
      !form.slug.trim() ||
      !form.shortDescription.trim()
    ) {
      setError("Title, slug and short description are required.");
      return;
    }

    const normalizedSlug = createSlug(form.slug);

    if (!normalizedSlug) {
      setError("Please enter a valid service slug.");
      return;
    }

    setSaving(true);

    let uploadedCover: ServiceImage | null = null;

    try {
      let coverImage = editingService?.coverImage || {
        url: "",
        publicId: "",
      };

      if (coverFile) {
        uploadedCover = await uploadCover(coverFile);
        coverImage = uploadedCover;
      }

      const payload = {
        title: form.title.trim(),
        slug: normalizedSlug,
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        icon: form.icon.trim(),
        features: form.features
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
        technologies: form.technologies
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        coverImage,
        order: Number(form.order) || 0,
        featured: form.featured,
        status: form.status,
      };

      if (editingService) {
        const response = await apiRequest<ServiceResponse>(
          `/services/${editingService._id}`,
          {
            method: "PUT",
            auth: true,
            body: JSON.stringify(payload),
          }
        );

        if (!response.service) {
          throw new Error("Updated service was not returned by the server.");
        }

        setServices((previous) =>
          previous.map((item) =>
            item._id === editingService._id ? response.service! : item
          )
        );

        if (uploadedCover && editingService.coverImage?.publicId) {
          await deleteUploadedCover(editingService.coverImage);
        }

        setSuccess("Service updated successfully.");
      } else {
        const response = await apiRequest<ServiceResponse>("/services", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });

        if (!response.service) {
          throw new Error("Created service was not returned by the server.");
        }

        setServices((previous) => [response.service!, ...previous]);
        setSuccess("Service created successfully.");
      }

      setFormOpen(false);
      setEditingService(null);
      setForm(emptyForm);
      setCoverFile(null);
    } catch (err) {
      if (uploadedCover) {
        await deleteUploadedCover(uploadedCover);
      }

      setError(
        err instanceof Error ? err.message : "Unable to save service."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Service) => {
    const confirmed = window.confirm(
      `Delete "${item.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item._id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/services/${item._id}`, {
        method: "DELETE",
        auth: true,
      });

      setServices((previous) =>
        previous.filter((service) => service._id !== item._id)
      );

      setSuccess("Service deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete service."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-white/40";

  const labelClass = "mb-2 block text-sm text-neutral-300";

  return (
    <main className="min-h-screen bg-[#080808] text-white lg:flex">
      <AdminSidebar />

      <section className="min-w-0 flex-1 px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-7xl">
          <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/10 pb-8">
            <div>
              <p className="text-xs tracking-[0.3em] text-neutral-500">
                WEBSITE CONTENT
              </p>
              <h1 className="mt-3 text-3xl font-semibold">Services</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage the services displayed on your portfolio.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Service
            </button>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total Services", value: services.length },
              { label: "Published", value: publishedCount },
              { label: "Drafts", value: draftCount },
              { label: "Featured", value: featuredCount },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-6"
              >
                <p className="text-sm text-neutral-400">{item.label}</p>
                <p className="mt-3 text-3xl font-semibold">{item.value}</p>
              </div>
            ))}
          </div>

          {success && (
            <div className="mt-6 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400">
              {success}
            </div>
          )}

          {error && !formOpen && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
            >
              {error}
              <button
                type="button"
                onClick={loadServices}
                className="ml-3 underline"
              >
                Retry
              </button>
            </div>
          )}

          {formOpen && (
            <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">
                    {editingService ? "Edit Service" : "Add Service"}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Configure service details and display settings.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-300 hover:bg-white/10 disabled:opacity-50"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="title" className={labelClass}>
                      Service Title *
                    </label>
                    <input
                      id="title"
                      value={form.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="e.g. Web Development"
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
                      value={form.slug}
                      onChange={(e) => updateField("slug", e.target.value)}
                      placeholder="web-development"
                      required
                      className={inputClass}
                    />
                    <p className="mt-2 text-xs text-neutral-500">
                      Automatically generated from the title. You can edit it.
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="shortDescription" className={labelClass}>
                      Short Description *
                    </label>
                    <textarea
                      id="shortDescription"
                      rows={2}
                      value={form.shortDescription}
                      onChange={(e) =>
                        updateField("shortDescription", e.target.value)
                      }
                      placeholder="A short introduction to this service..."
                      required
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="description" className={labelClass}>
                      Full Description
                    </label>
                    <textarea
                      id="description"
                      rows={5}
                      value={form.description}
                      onChange={(e) =>
                        updateField("description", e.target.value)
                      }
                      placeholder="Explain the service in detail..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="icon" className={labelClass}>
                      Icon
                    </label>
                    <input
                      id="icon"
                      value={form.icon}
                      onChange={(e) => updateField("icon", e.target.value)}
                      placeholder="e.g. Code, Globe, Monitor"
                      className={inputClass}
                    />
                    <p className="mt-2 text-xs text-neutral-500">
                      Enter an icon name or an icon URL.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="order" className={labelClass}>
                      Display Order
                    </label>
                    <input
                      id="order"
                      type="number"
                      value={form.order}
                      onChange={(e) =>
                        updateField("order", Number(e.target.value))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="features" className={labelClass}>
                    Service Features
                  </label>
                  <textarea
                    id="features"
                    rows={4}
                    value={form.features}
                    onChange={(e) => updateField("features", e.target.value)}
                    placeholder={"One feature per line"}
                    className={inputClass}
                  />
                  <p className="mt-2 text-xs text-neutral-500">
                    Enter each feature on a new line.
                  </p>
                </div>

                <div>
                  <label htmlFor="technologies" className={labelClass}>
                    Technologies
                  </label>
                  <input
                    id="technologies"
                    value={form.technologies}
                    onChange={(e) =>
                      updateField("technologies", e.target.value)
                    }
                    placeholder="React, Next.js, Node.js"
                    className={inputClass}
                  />
                  <p className="mt-2 text-xs text-neutral-500">
                    Separate technologies with commas.
                  </p>
                </div>

                <div>
                  <label htmlFor="coverImage" className={labelClass}>
                    Cover Image
                  </label>

                  {editingService?.coverImage?.url && (
                    <img
                      src={editingService.coverImage.url}
                      alt="Current service cover"
                      className="mb-3 h-28 w-44 rounded-lg border border-white/10 bg-white/5 object-cover"
                    />
                  )}

                  <input
                    id="coverImage"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleCoverChange}
                    className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                  />

                  {coverFile && (
                    <p className="mt-2 text-xs text-neutral-400">
                      Selected: {coverFile.name}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-neutral-500">
                    Optional. JPG, PNG, WEBP or AVIF. Maximum 5 MB.
                  </p>
                </div>

                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-3 text-sm text-neutral-300">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) =>
                        updateField("featured", e.target.checked)
                      }
                      className="h-4 w-4 accent-white"
                    />
                    Featured Service
                  </label>
                </div>

                <div>
                  <label htmlFor="status" className={labelClass}>
                    Publication Status
                  </label>
                  <select
                    id="status"
                    value={form.status}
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

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className="rounded-lg border border-white/15 px-5 py-3 text-sm transition hover:bg-white/10 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingService
                        ? "Update Service"
                        : "Save Service"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">All Services</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search services..."
                className={`${inputClass} sm:w-72`}
              />
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING SERVICES...
                </p>
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search
                    ? "No matching services found."
                    : "No services added yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first service to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 xl:grid-cols-2">
                {filteredServices.map((item) => (
                  <article
                    key={item._id}
                    className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]"
                  >
                    {item.coverImage?.url && (
                      <img
                        src={item.coverImage.url}
                        alt={`${item.title} cover`}
                        className="h-40 w-full object-cover"
                      />
                    )}

                    <div className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h3 className="font-medium">{item.title}</h3>
                          <p className="mt-1 text-xs text-neutral-500">
                            /{item.slug}
                          </p>
                        </div>

                        {item.featured && (
                          <span className="shrink-0 rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                            Featured
                          </span>
                        )}
                      </div>

                      <p className="mt-3 line-clamp-2 text-sm text-neutral-400">
                        {item.shortDescription}
                      </p>

                      {item.technologies?.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {item.technologies.map((technology) => (
                            <span
                              key={technology}
                              className="rounded-full bg-white/5 px-3 py-1 text-xs text-neutral-400"
                            >
                              {technology}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {item.status}
                        </span>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            className="rounded-lg border border-white/15 px-4 py-2 text-xs transition hover:bg-white/10"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={deletingId === item._id}
                            className="rounded-lg border border-red-500/20 px-4 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                          >
                            {deletingId === item._id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
