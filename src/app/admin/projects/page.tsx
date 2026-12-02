
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";

interface Project {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  category: string;
  coverImage?: {
    url?: string;
    publicId?: string;
  };
  featured: boolean;
  status: "draft" | "published";
  createdAt?: string;
}

interface ProjectsResponse {
  success: boolean;
  projects: Project[];
}

export default function AdminProjectsPage() {
  const router = useRouter();

  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await getAdminProfile();

      const response = await apiRequest<ProjectsResponse>(
        "/projects/admin",
        { auth: true }
      );

      setProjects(response.projects || []);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load projects.";

      if (message.toLowerCase().includes("token") ||
          message.toLowerCase().includes("unauthorized")) {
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
    loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const query = search.toLowerCase().trim();

    if (!query) return projects;

    return projects.filter((project) =>
      [
        project.title,
        project.category,
        project.slug,
        project.status,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [projects, search]);

  const publishedCount = projects.filter(
    (project) => project.status === "published"
  ).length;

  const draftCount = projects.filter(
    (project) => project.status === "draft"
  ).length;

  const handleDelete = async (project: Project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(project._id);
    setError("");

    try {
      await apiRequest(`/projects/${project._id}`, {
        method: "DELETE",
        auth: true,
      });

      setProjects((previous) =>
        previous.filter((item) => item._id !== project._id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete project."
      );
    } finally {
      setDeletingId(null);
    }
  };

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
              <h1 className="mt-3 text-3xl font-semibold">Projects</h1>
              <p className="mt-2 text-sm text-neutral-400">
                Manage your portfolio projects.
              </p>
            </div>

            <Link
              href="/admin/projects/new"
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              + Add Project
            </Link>
          </header>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total Projects", value: projects.length },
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

          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-medium">All Projects</h2>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-white/40 sm:w-72"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
              >
                {error}
                <button
                  onClick={loadProjects}
                  className="ml-3 underline"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="flex min-h-48 items-center justify-center">
                <p className="text-sm tracking-widest text-neutral-500">
                  LOADING PROJECTS...
                </p>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center text-center">
                <p className="text-neutral-300">
                  {search ? "No matching projects found." : "No projects yet."}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {search
                    ? "Try another search term."
                    : "Add your first project to get started."}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredProjects.map((project) => (
                  <article
                    key={project._id}
                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center"
                  >
                    {project.coverImage?.url ? (
                      <img
                        src={project.coverImage.url}
                        alt={project.title}
                        className="h-24 w-full rounded-lg object-cover sm:w-36"
                      />
                    ) : (
                      <div className="flex h-24 w-full items-center justify-center rounded-lg bg-white/5 text-xs text-neutral-500 sm:w-36">
                        No Image
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium">{project.title}</h3>
                      <p className="mt-1 text-sm text-neutral-400">
                        {project.category}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs text-neutral-500">
                        {project.shortDescription}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-neutral-300">
                          {project.status}
                        </span>

                        {project.featured && (
                          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                            Featured
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <Link
                        href={`/admin/projects/${project._id}/edit`}
                        className="rounded-lg border border-white/15 px-4 py-2 text-xs transition hover:bg-white/10"
                      >
                        Edit
                      </Link>

                      <button
                        onClick={() => handleDelete(project)}
                        disabled={deletingId === project._id}
                        className="rounded-lg border border-red-500/20 px-4 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {deletingId === project._id ? "Deleting..." : "Delete"}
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
