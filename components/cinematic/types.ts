/**
 * Data contract for the cinematic portfolio.
 * Sab fields optional hain (name ke alawa) — jo data tumhara backend deta hai wahi render hota hai,
 * kuch bhi invent nahi hota. Map your API response to this shape in your page (see README).
 */
export interface TimelineItem {
  title: string;
  subtitle?: string;
  period?: string;
  description?: string;
  image?: string;
}

export type SkillInput = string | { name: string; category?: string };

export interface Skill {
  name: string;
  category?: string;
}

/** Visual identity of a project's fallback artwork (used only when no image/video is supplied). */
export type ProjectTheme = 'business' | 'dashboard' | 'ai' | 'finance';

export interface ProjectItem {
  title: string;
  /** optional art-direction hint for the fallback visual; never shown as content */
  theme?: ProjectTheme;
  description?: string;
  image?: string;
  video?: string;
  tech?: string[];
  github?: string;
  live?: string;
}

export interface ExperienceItem {
  title: string;
  org?: string;
  period?: string;
  description?: string;
}

export type AchievementInput = string | { title: string; description?: string; date?: string };

export interface SocialLink {
  label: string;
  url: string;
}

export interface CinematicData {
  name: string;
  role?: string;
  /** Short developer introduction. Sentences are revealed one by one. */
  intro?: string;
  /** optional profile photo (path under /public). Without it a monogram is shown. */
  avatar?: string;
  /** Scene 02 — education / learning journey. */
  education?: TimelineItem[];
  /** Scene 03 — technical skills. */
  skills?: SkillInput[];
  /** Scene 04 — projects (backend-managed). */
  projects?: ProjectItem[];
  /** Scene 05 — professional journey. */
  experience?: ExperienceItem[];
  achievements?: AchievementInput[];
  /** Scene 06 */
  contact?: {
    email?: string;
    phone?: string;
    socials?: SocialLink[];
    /** YouTube channel link — shows as the third layer in the "Find me online" stack ("coming soon" until set). */
    youtube?: string;
  };
}

export function normalizeSkills(input?: SkillInput[]): Skill[] {
  if (!input) return [];
  return input
    .map((s) => (typeof s === 'string' ? { name: s } : s))
    .filter((s): s is Skill => Boolean(s && s.name && s.name.trim()));
}

export interface Achievement {
  title: string;
  description?: string;
  date?: string;
}

export function normalizeAchievements(input?: AchievementInput[]): Achievement[] {
  if (!input) return [];
  return input
    .map((a) => (typeof a === 'string' ? { title: a } : a))
    .filter((a): a is Achievement => Boolean(a && a.title && a.title.trim()));
}

/** Splits a paragraph into sentences (for staggered intro reveal). */
export function sentences(text?: string): string[] {
  if (!text) return [];
  const m = text.match(/[^.!?]+[.!?]*/g);
  return (m ?? [text]).map((s) => s.trim()).filter(Boolean);
}