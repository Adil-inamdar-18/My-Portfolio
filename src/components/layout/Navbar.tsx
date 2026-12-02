"use client";

import { useEffect, useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface SiteSettings {
  siteName?: string;
}

interface SettingsResponse {
  success: boolean;
  settings: SiteSettings;
}

const navLinks = [
  { name: "Home", href: "#home" },
  { name: "About", href: "#about" },
  { name: "Journey", href: "#journey" },
  { name: "Skills", href: "#skills" },
  { name: "Projects", href: "#projects" },
  { name: "Contact", href: "#contact" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [siteName, setSiteName] = useState("BEYOND THE FRAME");

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await apiRequest<SettingsResponse>("/settings", {
          method: "GET",
        });

        if (!active) return;

        if (response.settings?.siteName?.trim()) {
          setSiteName(response.settings.siteName.trim());
        }
      } catch (error) {
        console.error("Unable to load navbar settings:", error);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="fixed top-0 left-0 z-50 w-full border-b border-white/[0.06] bg-[#08080d]/75 backdrop-blur-xl">
      <nav className="container-main flex h-20 items-center justify-between">
        <a
          href="#home"
          className="text-xl font-bold tracking-[0.12em] text-white"
        >
          {siteName}
          <span className="text-[#9b78f8]">.</span>
        </a>

        <div className="hidden items-center gap-8 lg:flex">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              className="text-sm text-[#9693a5] transition-colors duration-300 hover:text-white"
            >
              {link.name}
            </a>
          ))}
        </div>

        <div className="hidden lg:block">
          <a
            href="#contact"
            className="group flex items-center gap-2 rounded-full border border-[#8b5cf6]/40 px-5 py-3 text-sm transition-all duration-300 hover:border-[#8b5cf6] hover:bg-[#8b5cf6]"
          >
            Let's Talk
            <ArrowUpRight
              size={16}
              className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
            />
          </a>
        </div>

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="text-white lg:hidden"
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </nav>

      {menuOpen && (
        <div className="border-t border-white/10 bg-[#0b0b13] px-6 py-6 lg:hidden">
          <div className="flex flex-col gap-5">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-base text-[#b9b6c5] transition-colors hover:text-white"
              >
                {link.name}
              </a>
            ))}

            <a
              href="#contact"
              onClick={() => setMenuOpen(false)}
              className="mt-2 flex items-center gap-2 text-[#b9a0ff]"
            >
              Let's Talk <ArrowUpRight size={17} />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
