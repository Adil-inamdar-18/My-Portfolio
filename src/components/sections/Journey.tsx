"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { GraduationCap, BriefcaseBusiness, CalendarDays } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface Education {
  _id: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  location?: string;
  description?: string;
  grade?: string;
  startDate: string;
  endDate?: string | null;
  currentlyStudying?: boolean;
  status: string;
  order?: number;
}

interface Experience {
  _id: string;
  company: string;
  position: string;
  employmentType?: string;
  location?: string;
  description?: string;
  technologies?: string[];
  startDate: string;
  endDate?: string | null;
  currentlyWorking?: boolean;
  status: string;
  order?: number;
}

interface EducationResponse {
  success: boolean;
  educations: Education[];
}

interface ExperienceResponse {
  success: boolean;
  experiences: Experience[];
}

interface JourneyItem {
  id: string;
  type: string;
  title: string;
  organization: string;
  description: string;
  year: string;
  dateValue: number;
  icon: typeof GraduationCap;
}

const fallbackJourney: JourneyItem[] = [
  {
    id: "education-1",
    year: "2022 — 2025",
    type: "EDUCATION",
    title: "Bachelor of Computer Applications",
    organization: "Sandip University",
    description:
      "Built a foundation in programming, databases, web development and computer science.",
    dateValue: new Date("2022-01-01").getTime(),
    icon: GraduationCap,
  },
  {
    id: "education-2",
    year: "2025 — 2027",
    type: "EDUCATION",
    title: "Master of Computer Applications",
    organization: "MCA — Ongoing",
    description:
      "Expanding my knowledge of software engineering, application development and modern technologies.",
    dateValue: new Date("2025-01-01").getTime(),
    icon: GraduationCap,
  },
  {
    id: "education-3",
    year: "2026",
    type: "PROFESSIONAL LEARNING",
    title: "MERN Stack Development",
    organization: "Codempower",
    description:
      "Developing practical skills with MongoDB, Express.js, React and Node.js through hands-on projects.",
    dateValue: new Date("2026-01-01").getTime(),
    icon: GraduationCap,
  },
  {
    id: "experience-1",
    year: "2026",
    type: "EXPERIENCE",
    title: "Web Development Internship",
    organization: "Professional Experience",
    description:
      "Gaining practical experience in development workflows, collaboration and building web applications.",
    dateValue: new Date("2026-01-01").getTime(),
    icon: BriefcaseBusiness,
  },
];

function formatDate(date?: string | null) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function formatDateRange(
  startDate: string,
  endDate?: string | null,
  ongoing?: boolean,
) {
  const start = formatDate(startDate);
  const end = ongoing ? "Present" : formatDate(endDate);

  if (!start) return end || "";

  return `${start} — ${end || "Present"}`;
}

function getSortDate(date: string) {
  const value = new Date(date).getTime();
  return Number.isNaN(value) ? 0 : value;
}

export default function Journey() {
  const [journey, setJourney] = useState<JourneyItem[]>(fallbackJourney);

  useEffect(() => {
    let active = true;

    const loadJourney = async () => {
      try {
        const [educationResponse, experienceResponse] =
          await Promise.allSettled([
            apiRequest<EducationResponse>("/resume/education", {
              method: "GET",
            }),
            apiRequest<ExperienceResponse>("/resume/experience", {
              method: "GET",
            }),
          ]);

        if (!active) return;

        const educationItems =
          educationResponse.status === "fulfilled"
            ? (educationResponse.value.educations || []).map((item) => ({
                id: item._id,
                type: "EDUCATION",
                title: item.degree,
                organization: item.institution,
                description:
                  [
                    item.fieldOfStudy,
                    item.description,
                    item.grade ? `Grade: ${item.grade}` : "",
                    item.location,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Academic journey and learning.",
                year: formatDateRange(
                  item.startDate,
                  item.endDate,
                  item.currentlyStudying,
                ),
                dateValue: getSortDate(item.startDate),
                icon: GraduationCap,
              }))
            : [];

        const experienceItems =
          experienceResponse.status === "fulfilled"
            ? (experienceResponse.value.experiences || []).map((item) => ({
                id: item._id,
                type: item.employmentType
                  ? item.employmentType.toUpperCase()
                  : "EXPERIENCE",
                title: item.position,
                organization: item.company,
                description:
                  [
                    item.description,
                    item.location,
                    item.technologies?.length
                      ? `Technologies: ${item.technologies.join(", ")}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Professional experience.",
                year: formatDateRange(
                  item.startDate,
                  item.endDate,
                  item.currentlyWorking,
                ),
                dateValue: getSortDate(item.startDate),
                icon: BriefcaseBusiness,
              }))
            : [];

        const dynamicJourney = [...educationItems, ...experienceItems].sort(
          (a, b) => a.dateValue - b.dateValue,
        );

        if (dynamicJourney.length > 0) {
          setJourney(dynamicJourney);
        }
      } catch (error) {
        console.error("Unable to load journey:", error);
      }
    };

    loadJourney();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="journey" className="relative py-32">
      <div className="container-main">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            02 — MY JOURNEY
          </span>

          <div className="mt-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              The Path
              <br />
              <span className="gradient-text">So Far.</span>
            </h2>

            <p className="max-w-md text-sm leading-7 text-[#9693a5] sm:text-base">
              Every step, every project and every challenge has shaped the
              developer I am becoming.
            </p>
          </div>
        </motion.div>

        <div className="relative mt-20">
          <div className="absolute bottom-8 left-[23px] top-8 w-px bg-gradient-to-b from-purple-500/70 via-purple-500/20 to-transparent md:left-1/2" />

          <div className="space-y-8">
            {journey.map((item, index) => {
              const Icon = item.icon;
              const isRight = index % 2 !== 0;

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="relative grid gap-6 pl-16 md:grid-cols-2 md:gap-16 md:pl-0"
                >
                  <div
                    className={`absolute left-[12px] top-8 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-purple-400/50 bg-[#08080d] text-[#b9a0ff] md:left-1/2 md:-translate-x-1/2 ${
                      isRight ? "md:top-8" : ""
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-purple-400" />
                  </div>

                  <div
                    className={`rounded-2xl border border-white/[0.07] bg-[#11111a] p-7 transition-colors duration-300 hover:border-purple-400/30 sm:p-9 ${
                      isRight ? "md:col-start-2" : "md:col-start-1"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <span className="text-xs font-medium tracking-widest text-[#a78bfa]">
                        {item.type}
                      </span>

                      <span className="flex items-center gap-1.5 text-xs text-[#777486]">
                        <CalendarDays size={13} />
                        {item.year}
                      </span>
                    </div>

                    <div className="mt-7 flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/10 text-[#b9a0ff]">
                      <Icon size={21} />
                    </div>

                    <h3 className="mt-6 text-xl font-semibold text-white sm:text-2xl">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-sm text-[#b9a0ff]">
                      {item.organization}
                    </p>

                    <p className="mt-5 text-sm leading-7 text-[#9693a5]">
                      {item.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
