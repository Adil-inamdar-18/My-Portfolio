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

interface InstitutionLogo {
  url: string;
  publicId: string;
}

interface Education {
  _id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  location: string;
  description: string;
  grade: string;
  institutionLogo?: InstitutionLogo;
  startDate: string;
  endDate: string | null;
  currentlyStudying: boolean;
  order: number;
  status: "draft" | "published";
}

interface EducationResponse {
  success: boolean;
  count?: number;
  educations: Education[];
  message?: string;
}

interface UploadResponse {
  success: boolean;
  image: InstitutionLogo;
  message?: string;
}

interface EducationForm {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  location: string;
  description: string;
  grade: string;
  startDate: string;
  endDate: string;
  currentlyStudying: boolean;
  order: number;
  status: "draft" | "published";
}

const emptyForm: EducationForm = {
  institution: "",
  degree: "",
  fieldOfStudy: "",
  location: "",
  description: "",
  grade: "",
  startDate: "",
  endDate: "",
  currentlyStudying: false,
  order: 0,
  status: "draft",
};

export default function AdminEducationPage() {
  const router = useRouter();

  const [educations, setEducations] = useState<Education[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingEducation, setEditingEducation] = useState<Education | null>(
    null,
  );
  const [form, setForm] = useState<EducationForm>(emptyForm);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const loadEducations = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<EducationResponse>(
        "/resume/education/admin",
        { auth: true },
      );

      setEducations(response.educations || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load education.";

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
    loadEducations();
  }, [loadEducations]);

  const filteredEducations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return educations;

    return educations.filter((item) =>
      [
        item.institution,
        item.degree,
        item.fieldOfStudy,
        item.location,
        item.grade,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query)),
    );
  }, [educations, search]);

  const publishedCount = educations.filter(
    (item) => item.status === "published",
  ).length;

  const draftCount = educations.filter(
    (item) => item.status === "draft",
  ).length;

  const updateField = (
    field: keyof EducationForm,
    value: string | number | boolean,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openCreateForm = () => {
    setEditingEducation(null);
    setForm(emptyForm);
    setLogoFile(null);
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const openEditForm = (item: Education) => {
    setEditingEducation(item);
    setLogoFile(null);

    setForm({
      institution: item.institution,
      degree: item.degree,
      fieldOfStudy: item.fieldOfStudy || "",
      location: item.location || "",
      description: item.description || "",
      grade: item.grade || "",
      startDate: item.startDate ? item.startDate.slice(0, 10) : "",
      endDate: item.endDate ? item.endDate.slice(0, 10) : "",
      currentlyStudying: item.currentlyStudying,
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
    setEditingEducation(null);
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
      setError("Institution logo must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setLogoFile(file);
  };

  const uploadLogo = async (file: File): Promise<InstitutionLogo> => {
    const body = new FormData();
    body.append("image", file);

    const response = await apiRequest<UploadResponse>("/upload/image", {
      method: "POST",
      body,
      auth: true,
    });

    if (!response.image?.url || !response.image?.publicId) {
      throw new Error(response.message || "Institution logo upload failed.");
    }

    return response.image;
  };

  const deleteUploadedLogo = async (logo: InstitutionLogo) => {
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

    if (!form.institution.trim() || !form.degree.trim() || !form.startDate) {
      setError("Institution, degree and start date are required.");
      return;
    }

    if (
      !form.currentlyStudying &&
      form.endDate &&
      form.endDate < form.startDate
    ) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    setSaving(true);

    let uploadedLogo: InstitutionLogo | null = null;

    try {
      let institutionLogo = editingEducation?.institutionLogo || {
        url: "",
        publicId: "",
      };

      if (logoFile) {
        uploadedLogo = await uploadLogo(logoFile);
        institutionLogo = uploadedLogo;
      }

      const payload = {
        institution: form.institution.trim(),
        degree: form.degree.trim(),
        fieldOfStudy: form.fieldOfStudy.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        grade: form.grade.trim(),
        institutionLogo,
        startDate: form.startDate,
        endDate: form.currentlyStudying || !form.endDate ? null : form.endDate,
        currentlyStudying: form.currentlyStudying,
        order: Number(form.order) || 0,
        status: form.status,
      };

      if (editingEducation) {
        const response = await apiRequest<{
          success: boolean;
          education: Education;
        }>(`/resume/education/${editingEducation._id}`, {
          method: "PUT",
          auth: true,
          body: JSON.stringify(payload),
        });

        setEducations((previous) =>
          previous.map((item) =>
            item._id === editingEducation._id ? response.education : item,
          ),
        );

        if (uploadedLogo && editingEducation.institutionLogo?.publicId) {
          await deleteUploadedLogo(editingEducation.institutionLogo);
        }

        setSuccess("Education updated successfully.");
      } else {
        const response = await apiRequest<{
          success: boolean;
          education: Education;
        }>("/resume/education", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });

        setEducations((previous) => [response.education, ...previous]);

        setSuccess("Education added successfully.");
      }

      setFormOpen(false);
      setEditingEducation(null);
      setForm(emptyForm);
      setLogoFile(null);
    } catch (err) {
      if (uploadedLogo) {
        await deleteUploadedLogo(uploadedLogo);
      }

      setError(
        err instanceof Error ? err.message : "Unable to save education.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Education) => {
    const confirmed = window.confirm(
      `Delete education at "${item.institution}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setDeletingId(item._id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/resume/education/${item._id}`, {
        method: "DELETE",
        auth: true,
      });

      setEducations((previous) =>
        previous.filter((education) => education._id !== item._id),
      );

      setSuccess("Education deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete education.",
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
              <h1 className="mt-3 text-3xl font-semibold">Education</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage your academic qualifications and achievements.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Education
            </button>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total Records", value: educations.length },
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
                onClick={loadEducations}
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
                    {editingEducation ? "Edit Education" : "Add Education"}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Enter your academic details.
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
                    <label htmlFor="institution" className={labelClass}>
                      Institution *
                    </label>
                    <input
                      id="institution"
                      value={form.institution}
                      onChange={(e) =>
                        updateField("institution", e.target.value)
                      }
                      placeholder="University / College name"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="degree" className={labelClass}>
                      Degree / Qualification *
                    </label>
                    <input
                      id="degree"
                      value={form.degree}
                      onChange={(e) => updateField("degree", e.target.value)}
                      placeholder="e.g. Bachelor of Computer Applications"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="fieldOfStudy" className={labelClass}>
                      Field of Study
                    </label>
                    <input
                      id="fieldOfStudy"
                      value={form.fieldOfStudy}
                      onChange={(e) =>
                        updateField("fieldOfStudy", e.target.value)
                      }
                      placeholder="e.g. Computer Science"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="location" className={labelClass}>
                      Location
                    </label>
                    <input
                      id="location"
                      value={form.location}
                      onChange={(e) => updateField("location", e.target.value)}
                      placeholder="City, Country"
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
                      disabled={form.currentlyStudying}
                      onChange={(e) => updateField("endDate", e.target.value)}
                      className={`${inputClass} disabled:opacity-40`}
                    />
                  </div>

                  <div>
                    <label htmlFor="grade" className={labelClass}>
                      Grade / CGPA / Percentage
                    </label>
                    <input
                      id="grade"
                      value={form.grade}
                      onChange={(e) => updateField("grade", e.target.value)}
                      placeholder="e.g. 8.2 CGPA or 75%"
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

                <label className="flex items-center gap-3 text-sm text-neutral-300">
                  <input
                    type="checkbox"
                    checked={form.currentlyStudying}
                    onChange={(e) => {
                      updateField("currentlyStudying", e.target.checked);
                      if (e.target.checked) updateField("endDate", "");
                    }}
                    className="h-4 w-4 accent-white"
                  />
                  I am currently studying here
                </label>

                <div>
                  <label htmlFor="description" className={labelClass}>
                    Description
                  </label>
                  <textarea
                    id="description"
                    rows={4}
                    value={form.description}
                    onChange={(e) => updateField("description", e.target.value)}
                    placeholder="Additional academic details, achievements or activities..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="institutionLogo" className={labelClass}>
                    Institution Logo
                  </label>

                  {editingEducation?.institutionLogo?.url && (
                    <img
                      src={editingEducation.institutionLogo.url}
                      alt="Current institution logo"
                      className="mb-3 h-16 w-16 rounded-lg border border-white/10 bg-white/5 object-contain p-2"
                    />
                  )}

                  <input
                    id="institutionLogo"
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
                        e.target.value as "draft" | "published",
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
                      : editingEducation
                        ? "Update Education"
                        : "Save Education"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">Academic History</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search education..."
                className={`${inputClass} sm:w-72`}
              />
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING EDUCATION...
                </p>
              </div>
            ) : filteredEducations.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search
                    ? "No matching education found."
                    : "No education records added yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first academic qualification to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredEducations.map((item) => (
                  <article
                    key={item._id}
                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 sm:flex-row sm:items-start"
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5">
                      {item.institutionLogo?.url ? (
                        <img
                          src={item.institutionLogo.url}
                          alt={`${item.institution} logo`}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-lg font-semibold text-neutral-400">
                          {item.institution.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium">{item.degree}</h3>
                      <p className="mt-1 text-sm text-neutral-300">
                        {item.institution}
                      </p>

                      {item.fieldOfStudy && (
                        <p className="mt-1 text-sm text-neutral-400">
                          {item.fieldOfStudy}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-neutral-500">
                        {formatDate(item.startDate)} —{" "}
                        {item.currentlyStudying
                          ? "Present"
                          : item.endDate
                            ? formatDate(item.endDate)
                            : "Not specified"}
                        {item.location ? ` · ${item.location}` : ""}
                      </p>

                      {item.grade && (
                        <p className="mt-2 text-sm text-neutral-400">
                          Grade: {item.grade}
                        </p>
                      )}

                      {item.description && (
                        <p className="mt-3 line-clamp-2 text-sm text-neutral-400">
                          {item.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {item.status}
                        </span>

                        {item.currentlyStudying && (
                          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                            Currently Studying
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
