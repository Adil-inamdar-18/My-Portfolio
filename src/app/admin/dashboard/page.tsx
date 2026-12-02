"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";
import { apiRequest } from "@/lib/api";
import AdminSidebar from "@/components/admin/AdminSidebar";
import {
  FolderKanban,
  Code2,
  BriefcaseBusiness,
  GraduationCap,
  Mail,
  MailOpen,
  RefreshCw,
  ExternalLink,
  Clock3,
  MessageSquare,
  ArrowUpRight,
  LayoutDashboard,
} from "lucide-react";

interface Admin {
  _id: string;
  name: string;
  email: string;
  role: string;
}

interface Project {
  _id: string;
  title: string;
  status: string;
  createdAt: string;
}

interface Skill {
  _id: string;
  name: string;
  status: string;
}

interface Experience {
  _id: string;
  company: string;
  position: string;
}

interface Education {
  _id: string;
  institution: string;
  degree: string;
}

interface ContactMessage {
  _id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status: "unread" | "read" | "replied";
  createdAt: string;
}

interface DashboardStats {
  projects: Project[];
  skills: Skill[];
  experiences: Experience[];
  educations: Education[];
  messages: ContactMessage[];
}

const quickLinks = [
  {
    title: "Manage Projects",
    description: "Add, edit and organize portfolio projects.",
    href: "/admin/projects",
    icon: FolderKanban,
  },
  {
    title: "Manage Skills",
    description: "Update your technical skills and proficiency.",
    href: "/admin/skills",
    icon: Code2,
  },
  {
    title: "Experience",
    description: "Manage your professional journey.",
    href: "/admin/experience",
    icon: BriefcaseBusiness,
  },
  {
    title: "Education",
    description: "Manage your academic background.",
    href: "/admin/education",
    icon: GraduationCap,
  },
  {
    title: "Messages",
    description: "Read and respond to visitor messages.",
    href: "/admin/messages",
    icon: MessageSquare,
  },
  {
    title: "Site Settings",
    description: "Customize your portfolio website.",
    href: "/admin/settings",
    icon: LayoutDashboard,
  },
];

function formatDate(date: string) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  href,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ElementType;
  href: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.push(href)}
      className="group rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-left transition hover:border-white/25 hover:bg-white/[0.06]"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-400">{title}</span>

        <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3 text-neutral-300 transition group-hover:bg-white/10">
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-6 text-3xl font-semibold tracking-tight">{value}</p>

      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-neutral-500">{subtitle}</span>
        <ArrowUpRight
          size={16}
          className="text-neutral-600 transition group-hover:text-white"
        />
      </div>
    </button>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();

  const [admin, setAdmin] = useState<Admin | null>(null);
  const [stats, setStats] = useState<DashboardStats>({
    projects: [],
    skills: [],
    experiences: [],
    educations: [],
    messages: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dataError, setDataError] = useState("");

  const loadDashboard = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setDataError("");

      try {
        const profile = await getAdminProfile();
        setAdmin(profile.admin);

        const results = await Promise.allSettled([
          apiRequest<{ projects: Project[] }>("/projects/admin", {
            auth: true,
          }),
          apiRequest<{ skills: Skill[] }>("/skills/admin", {
            auth: true,
          }),
          apiRequest<{ experiences: Experience[] }>(
            "/resume/experience/admin",
            { auth: true },
          ),
          apiRequest<{ educations: Education[] }>("/resume/education/admin", {
            auth: true,
          }),
          apiRequest<{ messages: ContactMessage[] }>("/contact/admin", {
            auth: true,
          }),
        ]);

        const [
          projectsResult,
          skillsResult,
          experienceResult,
          educationResult,
          messagesResult,
        ] = results;

        setStats({
          projects:
            projectsResult.status === "fulfilled"
              ? projectsResult.value.projects || []
              : [],
          skills:
            skillsResult.status === "fulfilled"
              ? skillsResult.value.skills || []
              : [],
          experiences:
            experienceResult.status === "fulfilled"
              ? experienceResult.value.experiences || []
              : [],
          educations:
            educationResult.status === "fulfilled"
              ? educationResult.value.educations || []
              : [],
          messages:
            messagesResult.status === "fulfilled"
              ? messagesResult.value.messages || []
              : [],
        });

        if (results.some((result) => result.status === "rejected")) {
          setDataError(
            "Some dashboard information could not be loaded. Please refresh.",
          );
        }
      } catch {
        logoutAdmin();
        router.replace("/admin/login");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLogout = () => {
    logoutAdmin();
    router.replace("/admin/login");
  };

  const publishedProjects = stats.projects.filter(
    (item) => item.status === "published",
  ).length;

  const publishedSkills = stats.skills.filter(
    (item) => item.status === "published",
  ).length;

  const unreadMessages = stats.messages.filter(
    (item) => item.status === "unread",
  ).length;

  const recentMessages = [...stats.messages]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 5);

  if (loading || !admin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080808] text-white">
        <div className="text-center">
          <RefreshCw
            size={25}
            className="mx-auto animate-spin text-neutral-400"
          />
          <p className="mt-5 text-xs tracking-[0.3em] text-neutral-400">
            LOADING DASHBOARD...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white lg:flex">
      <AdminSidebar />

      <div className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-7xl">
          {/* HEADER */}
          <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/10 pb-8">
            <div>
              <p className="text-xs tracking-[0.35em] text-neutral-500">
                BEYOND THE FRAME
              </p>

              <h1 className="mt-3 text-3xl font-semibold">Admin Dashboard</h1>

              <p className="mt-2 text-sm text-neutral-500">
                Manage your portfolio from one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                disabled={refreshing}
                className="flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm transition hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={refreshing ? "animate-spin" : ""}
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-white/15 px-5 py-2.5 text-sm transition hover:bg-white hover:text-black"
              >
                Logout
              </button>
            </div>
          </header>

          {/* WELCOME */}
          <section className="mt-10">
            <p className="text-sm text-neutral-400">Welcome back,</p>

            <h2 className="mt-2 text-2xl font-medium">{admin.name}</h2>

            <p className="mt-2 text-sm text-neutral-500">{admin.email}</p>
          </section>

          {dataError && (
            <div className="mt-8 rounded-xl border border-yellow-500/20 bg-yellow-500/5 px-5 py-4 text-sm text-yellow-300">
              {dataError}
            </div>
          )}

          {/* STATISTICS */}
          <section className="mt-10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">Portfolio Overview</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Live information from your database
                </p>
              </div>

              <span className="text-xs text-neutral-500">
                {refreshing ? "Updating..." : "Dashboard statistics"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="Total Projects"
                value={stats.projects.length}
                subtitle={`${publishedProjects} published`}
                icon={FolderKanban}
                href="/admin/projects"
              />

              <StatCard
                title="Total Skills"
                value={stats.skills.length}
                subtitle={`${publishedSkills} published`}
                icon={Code2}
                href="/admin/skills"
              />

              <StatCard
                title="Experience"
                value={stats.experiences.length}
                subtitle="Professional records"
                icon={BriefcaseBusiness}
                href="/admin/experience"
              />

              <StatCard
                title="Education"
                value={stats.educations.length}
                subtitle="Academic records"
                icon={GraduationCap}
                href="/admin/education"
              />

              <StatCard
                title="Total Messages"
                value={stats.messages.length}
                subtitle="All contact submissions"
                icon={Mail}
                href="/admin/messages"
              />

              <StatCard
                title="Unread Messages"
                value={unreadMessages}
                subtitle="Messages waiting for attention"
                icon={MailOpen}
                href="/admin/messages"
              />
            </div>
          </section>

          {/* QUICK LINKS */}
          <section className="mt-14">
            <div className="mb-5">
              <h2 className="text-lg font-medium">Quick Actions</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Jump directly to a management section
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {quickLinks.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => router.push(item.href)}
                    className="group rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-left transition hover:border-white/25 hover:bg-white/[0.05]"
                  >
                    <div className="flex items-center justify-between">
                      <Icon
                        size={21}
                        className="text-neutral-400 transition group-hover:text-white"
                      />

                      <ExternalLink
                        size={15}
                        className="text-neutral-600 transition group-hover:text-white"
                      />
                    </div>

                    <h3 className="mt-5 text-base font-medium">{item.title}</h3>

                    <p className="mt-2 text-xs leading-6 text-neutral-500">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* RECENT MESSAGES */}
          <section className="mt-14">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">Recent Messages</h2>

                <p className="mt-1 text-xs text-neutral-500">
                  Latest messages from your contact form
                </p>
              </div>

              <button
                type="button"
                onClick={() => router.push("/admin/messages")}
                className="flex items-center gap-2 text-xs text-neutral-400 transition hover:text-white"
              >
                View all messages
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              {recentMessages.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <Mail size={25} className="mx-auto text-neutral-600" />

                  <p className="mt-4 text-sm text-neutral-400">
                    No messages received yet.
                  </p>

                  <p className="mt-2 text-xs text-neutral-600">
                    New contact form submissions will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {recentMessages.map((message) => (
                    <button
                      key={message._id}
                      type="button"
                      onClick={() => router.push("/admin/messages")}
                      className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-5 text-left transition hover:bg-white/[0.04] sm:px-6"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-4">
                        <div className="mt-1 rounded-xl border border-white/10 bg-white/[0.05] p-3 text-neutral-400">
                          <Mail size={17} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-medium">
                              {message.name}
                            </h3>

                            {message.status === "unread" && (
                              <span className="rounded-full border border-blue-400/20 bg-blue-400/10 px-2 py-1 text-[10px] text-blue-300">
                                UNREAD
                              </span>
                            )}

                            {message.status === "replied" && (
                              <span className="rounded-full border border-green-400/20 bg-green-400/10 px-2 py-1 text-[10px] text-green-300">
                                REPLIED
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-xs text-neutral-500">
                            {message.email}
                          </p>

                          <p className="mt-2 line-clamp-1 text-sm text-neutral-400">
                            {message.subject || message.message}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
                        <Clock3 size={13} />
                        {formatDate(message.createdAt)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* FOOTER */}
          <footer className="mt-14 border-t border-white/10 py-7">
            <p className="text-center text-xs tracking-wider text-neutral-600">
              BEYOND THE FRAME · ADMIN CONTROL CENTER
            </p>
          </footer>
        </div>
      </div>
    </main>
  );
}
