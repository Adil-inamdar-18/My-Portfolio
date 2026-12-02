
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

interface CompanyLogo {
  url: string;
  publicId: string;
}

interface Experience {
  _id: string;
  company: string;
  position: string;
  employmentType: string;
  location: string;
  description: string;
  responsibilities: string[];
  technologies: string[];
  companyLogo?: CompanyLogo;
  startDate: string;
  endDate: string | null;
  currentlyWorking: boolean;
  order: number;
  status: "draft" | "published";
}

interface ExperienceResponse {
  success: boolean;
  experiences: Experience[];
  message?: string;
}

interface UploadResponse {
  success: boolean;
  image: CompanyLogo;
  message?: string;
}

interface ExperienceForm {
  company: string;
  position: string;
  employmentType: string;
  location: string;
  description: string;
  responsibilities: string;
  technologies: string;
  startDate: string;
  endDate: string;
  currentlyWorking: boolean;
  order: number;
  status: "draft" | "published";
}

const emptyForm: ExperienceForm = {
  company: "",
  position: "",
  employmentType: "Full-time",
  location: "",
  description: "",
  responsibilities: "",
  technologies: "",
  startDate: "",
  endDate: "",
  currentlyWorking: false,
  order: 0,
  status: "draft",
};

export default function AdminExperiencePage() {
  const router = useRouter();

  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingExperience, setEditingExperience] =
    useState<Experience | null>(null);
  const [form, setForm] = useState<ExperienceForm>(emptyForm);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const loadExperiences = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<ExperienceResponse>(
        "/resume/experience/admin",
        { auth: true }
      );

      setExperiences(response.experiences || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load experience.";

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
    loadExperiences();
  }, [loadExperiences]);

  const filteredExperiences = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return experiences;

    return experiences.filter((item) =>
      [item.company, item.position, item.location, item.employmentType]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [experiences, search]);

  const publishedCount = experiences.filter(
    (item) => item.status === "published"
  ).length;

  const draftCount = experiences.filter(
    (item) => item.status === "draft"
  ).length;

  const updateField = (
    field: keyof ExperienceForm,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openCreateForm = () => {
    setEditingExperience(null);
    setForm(emptyForm);
    setLogoFile(null);
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const openEditForm = (item: Experience) => {
    setEditingExperience(item);
    setLogoFile(null);

    setForm({
      company: item.company,
      position: item.position,
      employmentType: item.employmentType || "Full-time",
      location: item.location || "",
      description: item.description || "",
      responsibilities: (item.responsibilities || []).join("\n"),
      technologies: (item.technologies || []).join(", "),
      startDate: item.startDate ? item.startDate.slice(0, 10) : "",
      endDate: item.endDate ? item.endDate.slice(0, 10) : "",
      currentlyWorking: item.currentlyWorking,
      order: item.order || 0,
      status: item.status,
    });

    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;

    setFormOpen(false);
    setEditingExperience(null);
    setForm(emptyForm);
    setLogoFile(null);
  };

  const handleLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG, WEBP and AVIF logos are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Company logo must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setLogoFile(file);
  };

  const uploadLogo = async (file: File): Promise<CompanyLogo> => {
    const body = new FormData();
    body.append("image", file);

    const response = await apiRequest<UploadResponse>("/upload/image", {
      method: "POST",
      body,
      auth: true,
    });

    if (!response.image?.url || !response.image?.publicId) {
      throw new Error(response.message || "Company logo upload failed.");
    }

    return response.image;
  };

  const deleteUploadedLogo = async (logo: CompanyLogo) => {
    await Promise.allSettled([
      apiRequest("/upload/image", {
        method: "DELETE",
        body: JSON.stringify({ publicId: logo.publicId }),
        auth: true,
      }),
    ]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.company.trim() ||
      !form.position.trim() ||
      !form.startDate
    ) {
      setError("Company, position and start date are required.");
      return;
    }

    if (
      !form.currentlyWorking &&
      form.endDate &&
      form.endDate < form.startDate
    ) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    setSaving(true);

    let uploadedLogo: CompanyLogo | null = null;

    try {
      let companyLogo = editingExperience?.companyLogo || {
        url: "",
        publicId: "",
      };

      if (logoFile) {
        uploadedLogo = await uploadLogo(logoFile);
        companyLogo = uploadedLogo;
      }

      const payload = {
        company: form.company.trim(),
        position: form.position.trim(),
        employmentType: form.employmentType,
        location: form.location.trim(),
        description: form.description.trim(),
        responsibilities: form.responsibilities
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
        technologies: form.technologies
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        companyLogo,
        startDate: form.startDate,
        endDate: form.currentlyWorking || !form.endDate ? null : form.endDate,
        currentlyWorking: form.currentlyWorking,
        order: Number(form.order) || 0,
        status: form.status,
      };

      if (editingExperience) {
        const response = await apiRequest<{
          success: boolean;
          experience: Experience;
        }>(`/resume/experience/${editingExperience._id}`, {
          method: "PUT",
          auth: true,
          body: JSON.stringify(payload),
        });

        setExperiences((previous) =>
          previous.map((item) =>
            item._id === editingExperience._id
              ? response.experience
              : item
          )
        );

        if (
          uploadedLogo &&
          editingExperience.companyLogo?.publicId
        ) {
          await deleteUploadedLogo(editingExperience.companyLogo);
        }

        setSuccess("Experience updated successfully.");
      } else {
        const response = await apiRequest<{
          success: boolean;
          experience: Experience;
        }>("/resume/experience", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });

        setExperiences((previous) => [
          response.experience,
          ...previous,
        ]);

        setSuccess("Experience added successfully.");
      }

      setFormOpen(false);
      setEditingExperience(null);
      setForm(emptyForm);
      setLogoFile(null);
    } catch (err) {
      if (uploadedLogo) {
        await deleteUploadedLogo(uploadedLogo);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save experience."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Experience) => {
    const confirmed = window.confirm(
      `Delete experience at "${item.company}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item._id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/resume/experience/${item._id}`, {
        method: "DELETE",
        auth: true,
      });

      setExperiences((previous) =>
        previous.filter((experience) => experience._id !== item._id)
      );

      setSuccess("Experience deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete experience."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-white/40";

  const labelClass = "mb-2 block text-sm text-neutral-300";

  const formatDate = (date: string) => {
    if (!date) return "";

    return new Date(date).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });
  };

  return (
    <main className="min-h-screen bg-[#080808] text-white lg:flex">
      <AdminSidebar />

      <section className="min-w-0 flex-1 px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-7xl">
          <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/10 pb-8">
            <div>
              <p className="text-xs tracking-[0.3em] text-neutral-500">
                RESUME MANAGEMENT
              </p>
              <h1 className="mt-3 text-3xl font-semibold">Experience</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage your professional work history.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Experience
            </button>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total Experience", value: experiences.length },
              { label: "Published", value: publishedCount },
              { label: "Drafts", value: draftCount },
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
                onClick={loadExperiences}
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
                    {editingExperience ? "Edit Experience" : "Add Experience"}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Enter your professional experience details.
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
                    <label htmlFor="company" className={labelClass}>
                      Company *
                    </label>
                    <input
                      id="company"
                      value={form.company}
                      onChange={(e) => updateField("company", e.target.value)}
                      placeholder="Company name"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="position" className={labelClass}>
                      Job Position *
                    </label>
                    <input
                      id="position"
                      value={form.position}
                      onChange={(e) => updateField("position", e.target.value)}
                      placeholder="e.g. MERN Stack Developer"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="employmentType" className={labelClass}>
                      Employment Type
                    </label>
                    <select
                      id="employmentType"
                      value={form.employmentType}
                      onChange={(e) =>
                        updateField("employmentType", e.target.value)
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#151515] px-4 py-3 text-sm outline-none focus:border-white/40"
                    >
                      <option>Full-time</option>
                      <option>Part-time</option>
                      <option>Internship</option>
                      <option>Freelance</option>
                      <option>Contract</option>
                      <option>Self-employed</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="location" className={labelClass}>
                      Location
                    </label>
                    <input
                      id="location"
                      value={form.location}
                      onChange={(e) => updateField("location", e.target.value)}
                      placeholder="City, Country / Remote"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="startDate" className={labelClass}>
                      Start Date *
                    </label>
                    <input
                      id="startDate"
                      type="date"
                      value={form.startDate}
                      onChange={(e) => updateField("startDate", e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="endDate" className={labelClass}>
                      End Date
                    </label>
                    <input
                      id="endDate"
                      type="date"
                      value={form.endDate}
                      disabled={form.currentlyWorking}
                      onChange={(e) => updateField("endDate", e.target.value)}
                      className={`${inputClass} disabled:opacity-40`}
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

                <label className="flex items-center gap-3 text-sm text-neutral-300">
                  <input
                    type="checkbox"
                    checked={form.currentlyWorking}
                    onChange={(e) => {
                      updateField("currentlyWorking", e.target.checked);
                      if (e.target.checked) updateField("endDate", "");
                    }}
                    className="h-4 w-4 accent-white"
                  />
                  I currently work here
                </label>

                <div>
                  <label htmlFor="description" className={labelClass}>
                    Description
                  </label>
                  <textarea
                    id="description"
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      updateField("description", e.target.value)
                    }
                    placeholder="Describe your role and achievements..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="responsibilities" className={labelClass}>
                    Responsibilities
                  </label>
                  <textarea
                    id="responsibilities"
                    rows={4}
                    value={form.responsibilities}
                    onChange={(e) =>
                      updateField("responsibilities", e.target.value)
                    }
                    placeholder={"One responsibility per line"}
                    className={inputClass}
                  />
                  <p className="mt-2 text-xs text-neutral-500">
                    Enter each responsibility on a new line.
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
                    placeholder="React, Node.js, MongoDB"
                    className={inputClass}
                  />
                  <p className="mt-2 text-xs text-neutral-500">
                    Separate technologies with commas.
                  </p>
                </div>

                <div>
                  <label htmlFor="companyLogo" className={labelClass}>
                    Company Logo
                  </label>

                  {editingExperience?.companyLogo?.url && (
                    <img
                      src={editingExperience.companyLogo.url}
                      alt="Current company logo"
                      className="mb-3 h-16 w-16 rounded-lg border border-white/10 bg-white/5 object-contain p-2"
                    />
                  )}

                  <input
                    id="companyLogo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleLogoChange}
                    className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-neutral-400 file:mr-4 file:rounded-md file:border-0 file:bg-white file:px-4 file:py-2 file:text-xs file:font-semibold file:text-black"
                  />

                  {logoFile && (
                    <p className="mt-2 text-xs text-neutral-400">
                      Selected: {logoFile.name}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-neutral-500">
                    Optional. JPG, PNG, WEBP or AVIF. Maximum 5 MB.
                  </p>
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
                      : editingExperience
                        ? "Update Experience"
                        : "Save Experience"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">Work History</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search experience..."
                className={`${inputClass} sm:w-72`}
              />
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING EXPERIENCE...
                </p>
              </div>
            ) : filteredExperiences.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search
                    ? "No matching experience found."
                    : "No experience added yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first work experience to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredExperiences.map((item) => (
                  <article
                    key={item._id}
                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 sm:flex-row sm:items-start"
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5">
                      {item.companyLogo?.url ? (
                        <img
                          src={item.companyLogo.url}
                          alt={`${item.company} logo`}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-lg font-semibold text-neutral-400">
                          {item.company.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium">{item.position}</h3>
                      <p className="mt-1 text-sm text-neutral-300">
                        {item.company}
                      </p>
                      <p className="mt-2 text-xs text-neutral-500">
                        {formatDate(item.startDate)} —{" "}
                        {item.currentlyWorking
                          ? "Present"
                          : item.endDate
                            ? formatDate(item.endDate)
                            : "Not specified"}
                        {" · "}
                        {item.employmentType}
                        {item.location ? ` · ${item.location}` : ""}
                      </p>

                      {item.description && (
                        <p className="mt-3 line-clamp-2 text-sm text-neutral-400">
                          {item.description}
                        </p>
                      )}

                      {item.technologies?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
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

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {item.status}
                        </span>
                        {item.currentlyWorking && (
                          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                            Current
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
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
