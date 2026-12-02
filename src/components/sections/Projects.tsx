"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ExternalLink,
  Layers3,
  Image as ImageIcon,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

function GithubMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.53v-2.05c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15.99 1.7 2.6 1.21 3.23.93.1-.72.39-1.21.7-1.49-2.47-.28-5.07-1.24-5.07-5.5 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.95 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.67.11 2.95.72.78 1.15 1.77 1.15 2.99 0 4.27-2.6 5.22-5.08 5.5.4.35.75 1.03.75 2.08V22c0 .29.2.63.76.52A11.1 11.1 0 0 0 12 .9Z" />
    </svg>
  );
}

interface Project {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description?: string;
  category?: string;
  technologies?: string[];
  coverImage?: {
    url?: string;
    publicId?: string;
  };
  liveUrl?: string;
  githubUrl?: string;
  featured?: boolean;
  order?: number;
  status: string;
}

interface ProjectsResponse {
  success: boolean;
  projects: Project[];
}

const fallbackProjects: Project[] = [
  {
    _id: "fallback-1",
    title: "Employee Management System",
    slug: "employee-management-system",
    category: "FULL STACK WEB APPLICATION",
    shortDescription:
      "A MERN stack application for managing employee information and streamlining employee-related workflows.",
    technologies: ["React", "Node.js", "Express", "MongoDB"],
    liveUrl: "https://ems-frontend-8tz1.onrender.com",
    githubUrl:
      "https://github.com/Adil-Inamdar-FSD/employee-management-system-mern",
    status: "published",
  },
  {
    _id: "fallback-2",
    title: "AI Website Builder",
    slug: "ai-website-builder",
    category: "AI POWERED WEB APPLICATION",
    shortDescription:
      "An AI-assisted website creation project focused on helping users turn ideas into website experiences.",
    technologies: ["React", "JavaScript", "AI Integration", "Tailwind CSS"],
    liveUrl: "https://genweb-ai-client.onrender.com",
    status: "published",
  },
  {
    _id: "fallback-3",
    title: "QuickBite",
    slug: "quickbite",
    category: "WEB DEVELOPMENT PROJECT",
    shortDescription:
      "A food-focused application project built as part of my journey in full-stack development.",
    technologies: ["React", "Node.js", "Express", "MongoDB"],
    status: "published",
  },
];

const projectGradients = [
  "from-violet-600/30 via-purple-900/20 to-[#11111a]",
  "from-cyan-600/25 via-blue-900/20 to-[#11111a]",
  "from-orange-500/25 via-rose-900/20 to-[#11111a]",
  "from-emerald-600/25 via-teal-900/20 to-[#11111a]",
];

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>(fallbackProjects);

  useEffect(() => {
    let active = true;

    const loadProjects = async () => {
      try {
        const response = await apiRequest<ProjectsResponse>("/projects", {
          method: "GET",
        });

        if (!active) return;

        const publishedProjects = (response.projects || []).filter(
          (project) => project.status === "published",
        );

        if (publishedProjects.length > 0) {
          const sortedProjects = [...publishedProjects].sort((a, b) => {
            if (a.featured !== b.featured) {
              return Number(b.featured) - Number(a.featured);
            }

            return (a.order ?? 0) - (b.order ?? 0);
          });

          setProjects(sortedProjects);
        }
      } catch (error) {
        console.error("Unable to load projects:", error);
      }
    };

    loadProjects();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="projects" className="relative py-32">
      <div className="container-main">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            04 — SELECTED WORK
          </span>

          <div className="mt-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Things I've
              <br />
              <span className="gradient-text">Built.</span>
            </h2>

            <p className="max-w-md text-sm leading-7 text-[#9693a5] sm:text-base">
              A selection of projects where ideas meet code, experimentation and
              practical problem-solving.
            </p>
          </div>
        </motion.div>

        <div className="mt-16 grid gap-8 lg:grid-cols-2">
          {projects.map((project, index) => {
            const gradient = projectGradients[index % projectGradients.length];

            const coverImage = project.coverImage?.url;

            return (
              <motion.article
                key={project._id}
                initial={{ opacity: 0, y: 35 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.6,
                  delay: (index % 2) * 0.12,
                }}
                className="group overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11111a] transition-all duration-300 hover:border-purple-400/30"
              >
                <div
                  className={`relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br ${gradient}`}
                >
                  {coverImage ? (
                    <img
                      src={coverImage}
                      alt={`${project.title} project preview`}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <>
                      <div className="absolute inset-5 rounded-xl border border-white/10" />
                      <div className="absolute inset-10 rounded-xl border border-white/[0.06]" />

                      <div className="relative flex flex-col items-center px-5 text-center">
                        <Layers3
                          size={30}
                          className="mb-4 text-white/50 transition-transform duration-500 group-hover:-translate-y-2 group-hover:scale-110"
                        />

                        <span className="text-3xl font-bold tracking-[0.2em] text-white/90 sm:text-4xl">
                          {project.title}
                        </span>

                        <span className="mt-3 text-[10px] tracking-[0.35em] text-white/40">
                          PROJECT PREVIEW
                        </span>
                      </div>
                    </>
                  )}

                  {coverImage && (
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
                  )}

                  <span className="absolute left-7 top-7 text-xs tracking-widest text-white/70">
                    / {String(index + 1).padStart(2, "0")}
                  </span>

                  {!coverImage && (
                    <div className="absolute bottom-6 left-6 flex items-center gap-2 text-white/40">
                      <ImageIcon size={14} />
                      <span className="text-[10px] tracking-widest">
                        NO COVER IMAGE
                      </span>
                    </div>
                  )}

                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${project.title} live demo`}
                      className="absolute bottom-6 right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md transition-all hover:bg-purple-500"
                    >
                      <ArrowUpRight size={20} />
                    </a>
                  )}
                </div>

                <div className="p-7 sm:p-8">
                  <p className="text-[10px] font-medium tracking-[0.25em] text-[#a78bfa]">
                    {project.category || "WEB DEVELOPMENT PROJECT"}
                  </p>

                  <h3 className="mt-4 text-2xl font-semibold text-white">
                    {project.title}
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-[#9693a5]">
                    {project.shortDescription}
                  </p>

                  <div className="mt-6 flex flex-wrap gap-2">
                    {(project.technologies || []).map(
                      (technology, technologyIndex) => (
                        <span
                          key={`${project._id}-${technologyIndex}`}
                          className="rounded-md border border-white/[0.08] px-3 py-2 text-xs text-[#b9b6c5]"
                        >
                          {technology}
                        </span>
                      ),
                    )}
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-5 border-t border-white/[0.07] pt-6">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 text-sm text-white transition-colors hover:text-[#b9a0ff]"
                      >
                        Live Preview <ExternalLink size={15} />
                      </a>
                    )}

                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 text-sm text-[#9693a5] transition-colors hover:text-white"
                      >
                        <GithubMark /> Source Code
                      </a>
                    )}

                    {!project.liveUrl && !project.githubUrl && (
                      <span className="text-xs text-[#777486]">
                        Project details coming soon
                      </span>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
