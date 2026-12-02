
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

interface ImageData {
  url: string;
  publicId: string;
}

interface Testimonial {
  _id: string;
  authorName: string;
  authorRole: string;
  company: string;
  quote: string;
  avatar?: ImageData;
  rating: number;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

interface TestimonialResponse {
  success: boolean;
  testimonials?: Testimonial[];
  testimonial?: Testimonial;
  message?: string;
}

interface UploadResponse {
  success: boolean;
  image: ImageData;
  message?: string;
}

interface TestimonialForm {
  authorName: string;
  authorRole: string;
  company: string;
  quote: string;
  rating: number;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

const emptyForm: TestimonialForm = {
  authorName: "",
  authorRole: "",
  company: "",
  quote: "",
  rating: 5,
  order: 0,
  featured: false,
  status: "draft",
};

export default function AdminTestimonialsPage() {
  const router = useRouter();

  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Testimonial | null>(null);
  const [form, setForm] = useState<TestimonialForm>(emptyForm);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const loadTestimonials = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<TestimonialResponse>(
        "/testimonials/admin",
        { auth: true }
      );

      setTestimonials(response.testimonials || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load testimonials.";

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
    loadTestimonials();
  }, [loadTestimonials]);

  const filteredTestimonials = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return testimonials;

    return testimonials.filter((item) =>
      [item.authorName, item.authorRole, item.company, item.quote]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [testimonials, search]);

  const publishedCount = testimonials.filter(
    (item) => item.status === "published"
  ).length;

  const draftCount = testimonials.filter(
    (item) => item.status === "draft"
  ).length;

  const featuredCount = testimonials.filter(
    (item) => item.featured
  ).length;

  const updateField = (
    field: keyof TestimonialForm,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openCreateForm = () => {
    setEditingItem(null);
    setForm(emptyForm);
    setAvatarFile(null);
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const openEditForm = (item: Testimonial) => {
    setEditingItem(item);
    setAvatarFile(null);

    setForm({
      authorName: item.authorName,
      authorRole: item.authorRole || "",
      company: item.company || "",
      quote: item.quote,
      rating: item.rating || 5,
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
    setEditingItem(null);
    setForm(emptyForm);
    setAvatarFile(null);
  };

  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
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
      setError("Avatar image must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setAvatarFile(file);
  };

  const uploadAvatar = async (file: File): Promise<ImageData> => {
    const body = new FormData();
    body.append("image", file);

    const response = await apiRequest<UploadResponse>("/upload/image", {
      method: "POST",
      body,
      auth: true,
    });

    if (!response.image?.url || !response.image?.publicId) {
      throw new Error(response.message || "Avatar upload failed.");
    }

    return response.image;
  };

  const deleteUploadedAvatar = async (image: ImageData) => {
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

    if (!form.authorName.trim() || !form.quote.trim()) {
      setError("Author name and testimonial quote are required.");
      return;
    }

    if (form.rating < 1 || form.rating > 5) {
      setError("Rating must be between 1 and 5.");
      return;
    }

    setSaving(true);

    let uploadedAvatar: ImageData | null = null;

    try {
      let avatar = editingItem?.avatar || {
        url: "",
        publicId: "",
      };

      if (avatarFile) {
        uploadedAvatar = await uploadAvatar(avatarFile);
        avatar = uploadedAvatar;
      }

      const payload = {
        authorName: form.authorName.trim(),
        authorRole: form.authorRole.trim(),
        company: form.company.trim(),
        quote: form.quote.trim(),
        avatar,
        rating: Number(form.rating),
        order: Number(form.order) || 0,
        featured: form.featured,
        status: form.status,
      };

      if (editingItem) {
        const response = await apiRequest<TestimonialResponse>(
          `/testimonials/${editingItem._id}`,
          {
            method: "PUT",
            auth: true,
            body: JSON.stringify(payload),
          }
        );

        if (!response.testimonial) {
          throw new Error("Updated testimonial was not returned by server.");
        }

        setTestimonials((previous) =>
          previous.map((item) =>
            item._id === editingItem._id ? response.testimonial! : item
          )
        );

        if (uploadedAvatar && editingItem.avatar?.publicId) {
          await deleteUploadedAvatar(editingItem.avatar);
        }

        setSuccess("Testimonial updated successfully.");
      } else {
        const response = await apiRequest<TestimonialResponse>(
          "/testimonials",
          {
            method: "POST",
            auth: true,
            body: JSON.stringify(payload),
          }
        );

        if (!response.testimonial) {
          throw new Error("Created testimonial was not returned by server.");
        }

        setTestimonials((previous) => [
          response.testimonial!,
          ...previous,
        ]);

        setSuccess("Testimonial created successfully.");
      }

      setFormOpen(false);
      setEditingItem(null);
      setForm(emptyForm);
      setAvatarFile(null);
    } catch (err) {
      if (uploadedAvatar) {
        await deleteUploadedAvatar(uploadedAvatar);
      }

      setError(
        err instanceof Error ? err.message : "Unable to save testimonial."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Testimonial) => {
    const confirmed = window.confirm(
      `Delete testimonial from "${item.authorName}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item._id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/testimonials/${item._id}`, {
        method: "DELETE",
        auth: true,
      });

      setTestimonials((previous) =>
        previous.filter((testimonial) => testimonial._id !== item._id)
      );

      setSuccess("Testimonial deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete testimonial."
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
              <h1 className="mt-3 text-3xl font-semibold">Testimonials</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage client feedback and recommendations.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Testimonial
            </button>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total Testimonials", value: testimonials.length },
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
                onClick={loadTestimonials}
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
                    {editingItem ? "Edit Testimonial" : "Add Testimonial"}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Add client information, feedback and rating.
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
                    <label htmlFor="authorName" className={labelClass}>
                      Client Name *
                    </label>
                    <input
                      id="authorName"
                      value={form.authorName}
                      onChange={(e) =>
                        updateField("authorName", e.target.value)
                      }
                      placeholder="e.g. John Smith"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="authorRole" className={labelClass}>
                      Client Role
                    </label>
                    <input
                      id="authorRole"
                      value={form.authorRole}
                      onChange={(e) =>
                        updateField("authorRole", e.target.value)
                      }
                      placeholder="e.g. Founder / CEO"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="company" className={labelClass}>
                      Company
                    </label>
                    <input
                      id="company"
                      value={form.company}
                      onChange={(e) => updateField("company", e.target.value)}
                      placeholder="e.g. Company Name"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="rating" className={labelClass}>
                      Rating
                    </label>
                    <select
                      id="rating"
                      value={form.rating}
                      onChange={(e) =>
                        updateField("rating", Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#151515] px-4 py-3 text-sm outline-none focus:border-white/40"
                    >
                      {[5, 4, 3, 2, 1].map((rating) => (
                        <option key={rating} value={rating}>
                          {rating} / 5
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="quote" className={labelClass}>
                      Testimonial Quote *
                    </label>
                    <textarea
                      id="quote"
                      rows={5}
                      value={form.quote}
                      onChange={(e) => updateField("quote", e.target.value)}
                      placeholder="Write the client's feedback..."
                      required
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
                      value={form.order}
                      onChange={(e) =>
                        updateField("order", Number(e.target.value))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="avatar" className={labelClass}>
                    Client Avatar
                  </label>

                  {editingItem?.avatar?.url && (
                    <img
                      src={editingItem.avatar.url}
                      alt="Current client avatar"
                      className="mb-3 h-20 w-20 rounded-full border border-white/10 object-cover"
                    />
                  )}

                  <input
                    id="avatar"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleAvatarChange}
                    className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                  />

                  {avatarFile && (
                    <p className="mt-2 text-xs text-neutral-400">
                      Selected: {avatarFile.name}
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
                    Featured Testimonial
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
                      : editingItem
                        ? "Update Testimonial"
                        : "Save Testimonial"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">All Testimonials</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search testimonials..."
                className={`${inputClass} sm:w-72`}
              />
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING TESTIMONIALS...
                </p>
              </div>
            ) : filteredTestimonials.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search
                    ? "No matching testimonials found."
                    : "No testimonials added yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first client testimonial to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 xl:grid-cols-2">
                {filteredTestimonials.map((item) => (
                  <article
                    key={item._id}
                    className="rounded-xl border border-white/10 bg-white/[0.02] p-5"
                  >
                    <div className="flex items-start gap-4">
                      {item.avatar?.url ? (
                        <img
                          src={item.avatar.url}
                          alt={item.authorName}
                          className="h-14 w-14 shrink-0 rounded-full border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-semibold text-neutral-300">
                          {item.authorName.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-medium">{item.authorName}</h3>
                            <p className="mt-1 text-xs text-neutral-500">
                              {[item.authorRole, item.company]
                                .filter(Boolean)
                                .join(" · ") || "Client"}
                            </p>
                          </div>

                          {item.featured && (
                            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                              Featured
                            </span>
                          )}
                        </div>

                        <p className="mt-3 text-sm tracking-wider text-amber-400">
                          {"★".repeat(item.rating)}
                          <span className="text-neutral-700">
                            {"★".repeat(5 - item.rating)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <blockquote className="mt-5 border-l-2 border-white/20 pl-4 text-sm leading-7 text-neutral-400">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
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
