
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";
import { useRouter } from "next/navigation";

interface Skill {
  _id: string;
  name: string;
  category: string;
  icon: string;
  proficiency: number;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

interface SkillsResponse {
  success: boolean;
  skills: Skill[];
  message?: string;
}

interface SkillForm {
  name: string;
  category: string;
  icon: string;
  proficiency: number;
  order: number;
  featured: boolean;
  status: "draft" | "published";
}

const emptyForm: SkillForm = {
  name: "",
  category: "",
  icon: "",
  proficiency: 80,
  order: 0,
  featured: false,
  status: "draft",
};

export default function AdminSkillsPage() {
  const router = useRouter();

  const [skills, setSkills] = useState<Skill[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [form, setForm] = useState<SkillForm>(emptyForm);

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<SkillsResponse>("/skills/admin", {
        auth: true,
      });

      setSkills(response.skills || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load skills.";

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
    loadSkills();
  }, [loadSkills]);

  const filteredSkills = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return skills;

    return skills.filter((skill) =>
      [skill.name, skill.category, skill.status]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [skills, search]);

  const publishedCount = skills.filter(
    (skill) => skill.status === "published"
  ).length;

  const draftCount = skills.filter(
    (skill) => skill.status === "draft"
  ).length;

  const openCreateForm = () => {
    setEditingSkill(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const openEditForm = (skill: Skill) => {
    setEditingSkill(skill);
    setForm({
      name: skill.name,
      category: skill.category,
      icon: skill.icon || "",
      proficiency: skill.proficiency,
      order: skill.order,
      featured: skill.featured,
      status: skill.status,
    });
    setError("");
    setSuccess("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingSkill(null);
    setForm(emptyForm);
  };

  const updateField = (
    field: keyof SkillForm,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim() || !form.category.trim()) {
      setError("Skill name and category are required.");
      return;
    }

    if (form.proficiency < 0 || form.proficiency > 100) {
      setError("Proficiency must be between 0 and 100.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        icon: form.icon.trim(),
        proficiency: Number(form.proficiency),
        order: Number(form.order) || 0,
        featured: form.featured,
        status: form.status,
      };

      if (editingSkill) {
        const response = await apiRequest<{ success: boolean; skill: Skill }>(
          `/skills/${editingSkill._id}`,
          {
            method: "PUT",
            auth: true,
            body: JSON.stringify(payload),
          }
        );

        setSkills((previous) =>
          previous.map((skill) =>
            skill._id === editingSkill._id ? response.skill : skill
          )
        );

        setSuccess("Skill updated successfully.");
      } else {
        const response = await apiRequest<{ success: boolean; skill: Skill }>(
          "/skills",
          {
            method: "POST",
            auth: true,
            body: JSON.stringify(payload),
          }
        );

        setSkills((previous) => [response.skill, ...previous]);
        setSuccess("Skill created successfully.");
      }

      setFormOpen(false);
      setEditingSkill(null);
      setForm(emptyForm);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save skill."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (skill: Skill) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${skill.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(skill._id);
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/skills/${skill._id}`, {
        method: "DELETE",
        auth: true,
      });

      setSkills((previous) =>
        previous.filter((item) => item._id !== skill._id)
      );

      setSuccess("Skill deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete skill."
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
                CONTENT MANAGEMENT
              </p>
              <h1 className="mt-3 text-3xl font-semibold">Skills</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage your technical and creative skills.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Skill
            </button>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total Skills", value: skills.length },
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
                onClick={loadSkills}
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
                    {editingSkill ? "Edit Skill" : "Add New Skill"}
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Configure the skill information and visibility.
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

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="skillName" className={labelClass}>
                      Skill Name *
                    </label>
                    <input
                      id="skillName"
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="e.g. React.js"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="category" className={labelClass}>
                      Category *
                    </label>
                    <input
                      id="category"
                      value={form.category}
                      onChange={(e) =>
                        updateField("category", e.target.value)
                      }
                      placeholder="e.g. Frontend"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="icon" className={labelClass}>
                      Icon Name or URL
                    </label>
                    <input
                      id="icon"
                      value={form.icon}
                      onChange={(e) => updateField("icon", e.target.value)}
                      placeholder="e.g. react or icon URL"
                      className={inputClass}
                    />
                    <p className="mt-2 text-xs text-neutral-500">
                      Optional. Use an icon identifier or image URL.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="proficiency" className={labelClass}>
                      Proficiency: {form.proficiency}%
                    </label>
                    <input
                      id="proficiency"
                      type="range"
                      min="0"
                      max="100"
                      value={form.proficiency}
                      onChange={(e) =>
                        updateField("proficiency", Number(e.target.value))
                      }
                      className="mt-3 w-full accent-white"
                    />
                    <div className="mt-1 flex justify-between text-xs text-neutral-500">
                      <span>0%</span>
                      <span>100%</span>
                    </div>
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
                </div>

                <label className="flex items-center gap-3 text-sm text-neutral-300">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) =>
                      updateField("featured", e.target.checked)
                    }
                    className="h-4 w-4 accent-white"
                  />
                  Mark as featured skill
                </label>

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
                      : editingSkill
                        ? "Update Skill"
                        : "Create Skill"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">All Skills</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search skills..."
                className={`${inputClass} sm:w-72`}
              />
            </div>

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING SKILLS...
                </p>
              </div>
            ) : filteredSkills.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search ? "No matching skills found." : "No skills added yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first skill to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredSkills.map((skill) => (
                  <article
                    key={skill._id}
                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-sm font-semibold text-neutral-300">
                      {skill.icon?.startsWith("http") ? (
                        <img
                          src={skill.icon}
                          alt=""
                          className="h-7 w-7 object-contain"
                        />
                      ) : (
                        skill.icon || skill.name.slice(0, 2).toUpperCase()
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-medium">{skill.name}</h3>
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {skill.category}
                        </span>
                        {skill.featured && (
                          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                            Featured
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-white"
                            style={{
                              width: `${skill.proficiency}%`,
                            }}
                          />
                        </div>
                        <span className="w-10 text-right text-xs text-neutral-400">
                          {skill.proficiency}%
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {skill.status}
                        </span>
                        <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-neutral-500">
                          Order: {skill.order}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(skill)}
                        className="rounded-lg border border-white/15 px-4 py-2 text-xs transition hover:bg-white/10"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(skill)}
                        disabled={deletingId === skill._id}
                        className="rounded-lg border border-red-500/20 px-4 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {deletingId === skill._id ? "Deleting..." : "Delete"}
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
