"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Code2,
  Monitor,
  Server,
  Database,
  Wrench,
  Palette,
  Layers,
  Smartphone,
  Cloud,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface Skill {
  _id: string;
  name: string;
  category: string;
  icon?: string;
  proficiency?: number;
  order?: number;
  featured?: boolean;
  status: string;
}

interface SkillsResponse {
  success: boolean;
  skills: Skill[];
}

interface SkillGroup {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  skills: Skill[];
}

const fallbackGroups: SkillGroup[] = [
  {
    title: "Frontend Development",
    subtitle: "Building interactive interfaces",
    icon: Monitor,
    skills: [
      { _id: "1", name: "HTML5", category: "Frontend", status: "published" },
      { _id: "2", name: "CSS3", category: "Frontend", status: "published" },
      {
        _id: "3",
        name: "JavaScript",
        category: "Frontend",
        status: "published",
      },
      { _id: "4", name: "React.js", category: "Frontend", status: "published" },
      { _id: "5", name: "Next.js", category: "Frontend", status: "published" },
      {
        _id: "6",
        name: "Tailwind CSS",
        category: "Frontend",
        status: "published",
      },
      {
        _id: "7",
        name: "Bootstrap",
        category: "Frontend",
        status: "published",
      },
    ],
  },
  {
    title: "Backend Development",
    subtitle: "Logic, APIs and server-side systems",
    icon: Server,
    skills: [
      { _id: "8", name: "Node.js", category: "Backend", status: "published" },
      {
        _id: "9",
        name: "Express.js",
        category: "Backend",
        status: "published",
      },
      {
        _id: "10",
        name: "REST APIs",
        category: "Backend",
        status: "published",
      },
      {
        _id: "11",
        name: "JWT Authentication",
        category: "Backend",
        status: "published",
      },
      { _id: "12", name: "Mongoose", category: "Backend", status: "published" },
    ],
  },
  {
    title: "Database",
    subtitle: "Managing application data",
    icon: Database,
    skills: [
      { _id: "13", name: "MongoDB", category: "Database", status: "published" },
      {
        _id: "14",
        name: "PostgreSQL",
        category: "Database",
        status: "published",
      },
      { _id: "15", name: "MySQL", category: "Database", status: "published" },
      { _id: "16", name: "SQL", category: "Database", status: "published" },
    ],
  },
  {
    title: "Programming",
    subtitle: "Core development foundations",
    icon: Code2,
    skills: [
      {
        _id: "17",
        name: "JavaScript",
        category: "Programming",
        status: "published",
      },
      {
        _id: "18",
        name: "TypeScript",
        category: "Programming",
        status: "published",
      },
      {
        _id: "19",
        name: "Object-Oriented Programming",
        category: "Programming",
        status: "published",
      },
    ],
  },
  {
    title: "Tools & Workflow",
    subtitle: "Building and shipping projects",
    icon: Wrench,
    skills: [
      { _id: "20", name: "Git", category: "Tools", status: "published" },
      { _id: "21", name: "GitHub", category: "Tools", status: "published" },
      { _id: "22", name: "Postman", category: "Tools", status: "published" },
      { _id: "23", name: "VS Code", category: "Tools", status: "published" },
      {
        _id: "24",
        name: "MongoDB Compass",
        category: "Tools",
        status: "published",
      },
      { _id: "25", name: "Vercel", category: "Tools", status: "published" },
      { _id: "26", name: "Render", category: "Tools", status: "published" },
    ],
  },
  {
    title: "Creative Tools",
    subtitle: "Visual thinking and content creation",
    icon: Palette,
    skills: [
      { _id: "27", name: "Figma", category: "Creative", status: "published" },
      { _id: "28", name: "Canva", category: "Creative", status: "published" },
      {
        _id: "29",
        name: "Photoshop",
        category: "Creative",
        status: "published",
      },
      {
        _id: "30",
        name: "After Effects",
        category: "Creative",
        status: "published",
      },
      {
        _id: "31",
        name: "DaVinci Resolve",
        category: "Creative",
        status: "published",
      },
      { _id: "32", name: "CapCut", category: "Creative", status: "published" },
    ],
  },
];

const categoryIcons: Record<string, LucideIcon> = {
  frontend: Monitor,
  "frontend development": Monitor,
  backend: Server,
  "backend development": Server,
  database: Database,
  databases: Database,
  programming: Code2,
  language: Code2,
  "programming languages": Code2,
  tools: Wrench,
  "tools & workflow": Wrench,
  workflow: Wrench,
  creative: Palette,
  design: Palette,
  "creative tools": Palette,
  mobile: Smartphone,
  "mobile development": Smartphone,
  cloud: Cloud,
  devops: Layers,
  security: ShieldCheck,
};

const categorySubtitles: Record<string, string> = {
  frontend: "Building interactive interfaces",
  "frontend development": "Building interactive interfaces",
  backend: "Logic, APIs and server-side systems",
  "backend development": "Logic, APIs and server-side systems",
  database: "Managing application data",
  databases: "Managing application data",
  programming: "Core development foundations",
  tools: "Building and shipping projects",
  "tools & workflow": "Building and shipping projects",
  creative: "Visual thinking and content creation",
  "creative tools": "Visual thinking and content creation",
  design: "Visual thinking and creative design",
  mobile: "Building experiences for mobile devices",
  cloud: "Cloud infrastructure and deployment",
  devops: "Development and deployment workflows",
  security: "Building secure digital experiences",
};

function normalizeCategory(category: string) {
  return category.trim().toLowerCase();
}

function createSkillGroups(skills: Skill[]): SkillGroup[] {
  const grouped = new Map<string, Skill[]>();

  skills.forEach((skill) => {
    const category = skill.category?.trim() || "Other";
    const existing = grouped.get(category) || [];

    existing.push(skill);
    grouped.set(category, existing);
  });

  return Array.from(grouped.entries()).map(([category, categorySkills]) => {
    const normalized = normalizeCategory(category);

    return {
      title: category,
      subtitle:
        categorySubtitles[normalized] ||
        "Technologies and tools in my development toolkit",
      icon: categoryIcons[normalized] || Layers,
      skills: categorySkills.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    };
  });
}

export default function Skills() {
  const [skillGroups, setSkillGroups] = useState<SkillGroup[]>(fallbackGroups);

  useEffect(() => {
    let active = true;

    const loadSkills = async () => {
      try {
        const response = await apiRequest<SkillsResponse>("/skills", {
          method: "GET",
        });

        if (!active) return;

        const publishedSkills = (response.skills || []).filter(
          (skill) => skill.status === "published",
        );

        if (publishedSkills.length > 0) {
          const sortedSkills = [...publishedSkills].sort(
            (a, b) => (a.order ?? 0) - (b.order ?? 0),
          );

          setSkillGroups(createSkillGroups(sortedSkills));
        }
      } catch (error) {
        console.error("Unable to load skills:", error);
      }
    };

    loadSkills();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="skills" className="relative overflow-hidden py-32">
      <div className="pointer-events-none absolute right-0 top-1/3 h-80 w-80 rounded-full bg-purple-700/[0.07] blur-[130px]" />

      <div className="container-main relative">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            03 — MY TOOLKIT
          </span>

          <div className="mt-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Skills & <span className="gradient-text">Expertise.</span>
            </h2>

            <p className="max-w-md text-sm leading-7 text-[#9693a5] sm:text-base">
              Technologies and tools I use to turn ideas into functional,
              engaging and reliable digital products.
            </p>
          </div>
        </motion.div>

        <div className="mt-16 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {skillGroups.map((group, index) => {
            const Icon = group.icon;

            return (
              <motion.div
                key={group.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.55, delay: (index % 3) * 0.1 }}
                className="group rounded-2xl border border-white/[0.07] bg-[#11111a] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-purple-400/30 hover:bg-[#151520] sm:p-8"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-purple-400/20 bg-purple-500/10 text-[#b9a0ff]">
                    <Icon size={22} />
                  </div>

                  <span className="text-xs text-[#777486]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <h3 className="mt-7 text-xl font-semibold text-white">
                  {group.title}
                </h3>

                <p className="mt-2 text-sm text-[#777486]">{group.subtitle}</p>

                <div className="mt-7 flex flex-wrap gap-2">
                  {group.skills.map((skill) => (
                    <span
                      key={skill._id}
                      title={
                        skill.proficiency !== undefined
                          ? `${skill.proficiency}% proficiency`
                          : skill.name
                      }
                      className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs text-[#c2bfce] transition-colors duration-200 hover:border-purple-400/30 hover:text-[#c4b5fd]"
                    >
                      {skill.name}
                    </span>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
