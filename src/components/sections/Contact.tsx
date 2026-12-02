"use client";

import { FormEvent, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Mail, Send, LoaderCircle } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface SocialLink {
  platform: string;
  url: string;
}

interface SiteSettings {
  contactEmail?: string;
  contactPhone?: string;
  location?: string;
  availabilityStatus?: string;
  socialLinks?: SocialLink[];
}

interface SettingsResponse {
  success: boolean;
  settings: SiteSettings;
}

interface ContactResponse {
  success: boolean;
  message: string;
}

const FALLBACK_EMAIL = "YOUR_EMAIL@example.com";
const FALLBACK_LOCATION = "NASHIK, INDIA";

const fallbackSocialLinks: SocialLink[] = [
  {
    platform: "GitHub",
    url: "https://github.com/Adil-Inamdar-FSD",
  },
  {
    platform: "LinkedIn",
    url: "https://linkedin.com/in/adil-inamdar",
  },
];

function GitHubIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.32-3.76-1.32-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 .72 2.63.52 3.27.4.1-.73.39-1.23.71-1.52-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.16-3-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.1-1.45 3.04-1.15 3.04-1.15.61 1.55.23 2.7.11 2.98.72.78 1.16 1.78 1.16 3 0 4.3-2.62 5.23-5.12 5.51.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52c0-.84-.69-1.52-1.55-1.52ZM7.93 18.45H4.96V9h2.97v9.45ZM6.45 7.71a1.72 1.72 0 1 1 0-3.44 1.72 1.72 0 0 1 0 3.44Zm12 10.74h-2.97v-4.6c0-1.1-.02-2.52-1.54-2.52-1.54 0-1.78 1.2-1.78 2.44v4.68H9.19V9h2.85v1.29h.04c.4-.74 1.37-1.53 2.82-1.53 3.01 0 3.57 1.98 3.57 4.56v5.13Z" />
    </svg>
  );
}

function getSocialIcon(platform: string) {
  const normalized = platform.toLowerCase();

  if (normalized.includes("github")) return GitHubIcon;
  if (normalized.includes("linkedin")) return LinkedInIcon;

  return ArrowUpRight;
}

export default function Contact() {
  const [status, setStatus] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | "">("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [contactEmail, setContactEmail] = useState(FALLBACK_EMAIL);
  const [location, setLocation] = useState(FALLBACK_LOCATION);
  const [socialLinks, setSocialLinks] =
    useState<SocialLink[]>(fallbackSocialLinks);

  useEffect(() => {
    let active = true;

    const loadContactSettings = async () => {
      try {
        const response = await apiRequest<SettingsResponse>("/settings", {
          method: "GET",
        });

        if (!active) return;

        const settings = response.settings;

        if (settings.contactEmail?.trim()) {
          setContactEmail(settings.contactEmail);
        }

        if (settings.location?.trim()) {
          setLocation(settings.location);
        }

        if (settings.socialLinks?.length) {
          setSocialLinks(settings.socialLinks);
        }
      } catch (error) {
        console.error("Unable to load contact settings:", error);
      }
    };

    loadContactSettings();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const subject = String(formData.get("subject") || "").trim();
    const message = String(formData.get("message") || "").trim();

    if (!name || !email || !message) {
      setStatusType("error");
      setStatus("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    setStatus("");
    setStatusType("");

    try {
      const response = await apiRequest<ContactResponse>("/contact", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
        }),
      });

      setStatusType("success");
      setStatus(response.message || "Your message has been sent successfully.");

      form.reset();
    } catch (error) {
      setStatusType("error");
      setStatus(
        error instanceof Error
          ? error.message
          : "Unable to send your message. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section id="contact" className="relative overflow-hidden py-32">
      <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-purple-700/10 blur-[140px]" />

      <div className="container-main relative">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            05 — GET IN TOUCH
          </span>

          <h2 className="mt-7 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-7xl">
            Have an idea?
            <br />
            <span className="gradient-text">Let's build it.</span>
          </h2>

          <p className="mt-6 max-w-xl text-base leading-8 text-[#9693a5]">
            Have a project in mind, an opportunity to discuss or simply want to
            connect? I'd love to hear from you.
          </p>
        </motion.div>

        <div className="mt-16 grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <motion.div
            initial={{ opacity: 0, x: -25 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col justify-between gap-12"
          >
            <div>
              <p className="text-sm text-[#777486]">EMAIL ME AT</p>

              <a
                href={`mailto:${contactEmail}`}
                className="mt-3 inline-flex items-center gap-2 break-all text-lg text-white transition-colors hover:text-[#b9a0ff] sm:text-xl"
              >
                {contactEmail}
                <ArrowUpRight size={18} className="shrink-0" />
              </a>

              <p className="mt-10 text-sm text-[#777486]">FIND ME ONLINE</p>

              <div className="mt-5 flex flex-wrap gap-4">
                {socialLinks.map((social, index) => {
                  const Icon = getSocialIcon(social.platform);

                  return (
                    <a
                      key={`${social.platform}-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.platform}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 text-[#b9b6c5] transition-all hover:border-purple-400/40 hover:bg-purple-500/10 hover:text-white"
                    >
                      <Icon />
                    </a>
                  );
                })}

                <a
                  href={`mailto:${contactEmail}`}
                  aria-label="Email"
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 text-[#b9b6c5] transition-all hover:border-purple-400/40 hover:bg-purple-500/10 hover:text-white"
                >
                  <Mail size={20} />
                </a>
              </div>
            </div>

            <p className="text-xs tracking-widest text-[#777486]">
              BASED IN {location.toUpperCase()}
            </p>
          </motion.div>

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="rounded-2xl border border-white/[0.07] bg-[#11111a] p-7 sm:p-9"
          >
            <div className="grid gap-6 sm:grid-cols-2">
              <label className="text-sm text-[#b9b6c5]">
                Your Name
                <input
                  name="name"
                  required
                  maxLength={100}
                  placeholder="John Doe"
                  className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-white outline-none transition-colors placeholder:text-[#625f70] focus:border-purple-400/50"
                />
              </label>

              <label className="text-sm text-[#b9b6c5]">
                Email Address
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  placeholder="john@example.com"
                  className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-white outline-none transition-colors placeholder:text-[#625f70] focus:border-purple-400/50"
                />
              </label>
            </div>

            <label className="mt-6 block text-sm text-[#b9b6c5]">
              Subject
              <input
                name="subject"
                maxLength={200}
                placeholder="Project collaboration"
                className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-white outline-none transition-colors placeholder:text-[#625f70] focus:border-purple-400/50"
              />
            </label>

            <label className="mt-6 block text-sm text-[#b9b6c5]">
              Your Message
              <textarea
                name="message"
                required
                maxLength={5000}
                rows={5}
                placeholder="Tell me about your idea..."
                className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-white outline-none transition-colors placeholder:text-[#625f70] focus:border-purple-400/50"
              />
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-[#8b5cf6] px-6 py-4 text-sm font-medium text-white transition-all hover:bg-[#7442e6] hover:shadow-[0_0_30px_rgba(139,92,246,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  Sending Message
                  <LoaderCircle size={17} className="animate-spin" />
                </>
              ) : (
                <>
                  Send Message <Send size={17} />
                </>
              )}
            </button>

            {status && (
              <p
                role="status"
                aria-live="polite"
                className={`mt-4 text-center text-xs ${
                  statusType === "success" ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {status}
              </p>
            )}
          </motion.form>
        </div>
      </div>
    </section>
  );
}
