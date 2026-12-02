"use client";

import { useEffect, useState } from "react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface SocialLink {
  platform: string;
  url: string;
}

interface SiteSettings {
  siteName?: string;
  footerText?: string;
  copyrightText?: string;
  socialLinks?: SocialLink[];
}

interface SettingsResponse {
  success: boolean;
  settings: SiteSettings;
}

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

const footerLinks = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Journey", href: "#journey" },
  { label: "Skills", href: "#skills" },
  { label: "Projects", href: "#projects" },
  { label: "Contact", href: "#contact" },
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

export default function Footer() {
  const [siteName, setSiteName] = useState("BEYOND THE FRAME");

  const [footerText, setFooterText] = useState(
    "Building digital experiences beyond the ordinary. Always learning, always creating.",
  );

  const [copyrightText, setCopyrightText] = useState("");

  const [socialLinks, setSocialLinks] =
    useState<SocialLink[]>(fallbackSocialLinks);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await apiRequest<SettingsResponse>("/settings", {
          method: "GET",
        });

        if (!active) return;

        const settings = response.settings;

        if (settings.siteName?.trim()) {
          setSiteName(settings.siteName.trim());
        }

        if (settings.footerText?.trim()) {
          setFooterText(settings.footerText.trim());
        }

        if (settings.copyrightText?.trim()) {
          setCopyrightText(settings.copyrightText.trim());
        }

        if (settings.socialLinks?.length) {
          setSocialLinks(settings.socialLinks);
        }
      } catch (error) {
        console.error("Unable to load footer settings:", error);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const currentYear = new Date().getFullYear();

  const displayCopyright =
    copyrightText || `© ${currentYear} ${siteName}. All rights reserved.`;

  return (
    <footer className="border-t border-white/[0.07] bg-[#08080d]">
      <div className="container-main py-12">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-center">
          <div>
            <a
              href="#home"
              className="text-xl font-bold tracking-[0.12em] text-white"
            >
              {siteName}
              <span className="text-[#9b78f8]">.</span>
            </a>

            <p className="mt-4 max-w-sm text-sm leading-7 text-[#777486]">
              {footerText}
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-4">
            {footerLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm text-[#9693a5] transition-colors hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-6 border-t border-white/[0.07] pt-7 sm:flex-row sm:items-center">
          <p className="text-xs text-[#777486]">{displayCopyright}</p>

          <div className="flex items-center gap-5">
            {socialLinks.map((social, index) => {
              const Icon = getSocialIcon(social.platform);

              return (
                <a
                  key={`${social.platform}-${index}`}
                  href={social.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.platform}
                  className="text-[#9693a5] transition-colors hover:text-white"
                >
                  <Icon />
                </a>
              );
            })}

            <a
              href="#home"
              aria-label="Back to top"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white transition-all hover:border-purple-400/40 hover:bg-purple-500/10"
            >
              <ArrowUp size={17} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
