
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Code2,
  Lightbulb,
  Rocket,
  ArrowUpRight,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface SiteSettings {
  aboutTitle?: string;
  aboutDescription?: string;
  aboutHighlights?: string[];
}

interface SettingsResponse {
  success: boolean;
  settings: SiteSettings;
}

const defaultHighlights = [
  "Clean Development",
  "Creative Thinking",
  "Continuous Growth",
];

const highlightDescriptions = [
  "Building scalable applications with modern technologies.",
  "Turning complex ideas into simple digital experiences.",
  "Always exploring, learning and improving my craft.",
];

const highlightIcons = [Code2, Lightbulb, Rocket];

export default function About() {
  const [settings, setSettings] = useState<SiteSettings>({});

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await apiRequest<SettingsResponse>("/settings", {
          method: "GET",
        });

        if (active && response.success) {
          setSettings(response.settings || {});
        }
      } catch (error) {
        console.error("Unable to load about settings:", error);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const aboutTitle =
    settings.aboutTitle?.trim() || "More Than Just Code.";

  const aboutDescription =
    settings.aboutDescription?.trim() ||
    "I'm a developer passionate about creating meaningful digital experiences. I enjoy working across the full stack, exploring modern technologies and transforming ideas into practical, well-crafted applications.";

  const highlights =
    settings.aboutHighlights && settings.aboutHighlights.length > 0
      ? settings.aboutHighlights.filter((item) => item.trim() !== "")
      : defaultHighlights;

  const titleWords = aboutTitle.trim().split(/\s+/);
  const lastTitleWord = titleWords.pop() || "";
  const remainingTitle = titleWords.join(" ");

  return (
    <section id="about" className="relative overflow-hidden py-32">
      <div className="container-main">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            01 — ABOUT ME
          </span>

          <div className="mt-7 grid gap-12 lg:grid-cols-2 lg:items-end">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {remainingTitle && (
                <>
                  {remainingTitle}{" "}
                </>
              )}

              <span className="gradient-text">{lastTitleWord}</span>
            </h2>

            <p className="max-w-xl text-base leading-8 text-[#9693a5] sm:text-lg">
              {aboutDescription}
            </p>
          </div>
        </motion.div>

        <div className="mt-20 grid gap-5 md:grid-cols-3">
          {highlights.map((item, index) => {
            const Icon = highlightIcons[index % highlightIcons.length];

            const description =
              highlightDescriptions[index] ||
              "A key part of my approach to building meaningful digital experiences.";

            return (
              <motion.div
                key={`${item}-${index}`}
                initial={{ opacity: 0, y: 35 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.12 }}
                className="group rounded-2xl border border-white/[0.07] bg-[#11111a] p-8 transition-all duration-300 hover:-translate-y-2 hover:border-purple-400/30 hover:bg-[#151520]"
              >
                <div className="mb-9 flex h-12 w-12 items-center justify-center rounded-xl border border-purple-400/20 bg-purple-500/10 text-[#b9a0ff]">
                  <Icon size={23} />
                </div>

                <h3 className="text-xl font-medium text-white">
                  {item}
                </h3>

                <p className="mt-4 text-sm leading-7 text-[#9693a5]">
                  {description}
                </p>

                <ArrowUpRight
                  size={19}
                  className="mt-8 text-[#8b5cf6] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
                />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
