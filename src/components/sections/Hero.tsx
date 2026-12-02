"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { Canvas } from "@react-three/fiber";
import {
  Float,
  MeshTransmissionMaterial,
  Environment,
} from "@react-three/drei";
import { apiRequest } from "@/lib/api";

interface SocialLink {
  platform: string;
  url: string;
}

interface SiteSettings {
  heroTitle?: string;
  heroSubtitle?: string;
  heroDescription?: string;
  primaryButtonText?: string;
  primaryButtonLink?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  availabilityStatus?: string;
  location?: string;
  socialLinks?: SocialLink[];
}

interface SettingsResponse {
  success: boolean;
  settings: SiteSettings;
}

const defaultSocialLinks: SocialLink[] = [
  {
    platform: "GitHub",
    url: "https://github.com/Adil-Inamdar-FSD",
  },
  {
    platform: "LinkedIn",
    url: "https://linkedin.com/in/adil-inamdar",
  },
];

function GithubMark({ size = 21 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.53v-2.05c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15.99 1.7 2.6 1.21 3.23.93.1-.72.39-1.21.7-1.49-2.47-.28-5.07-1.24-5.07-5.5 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.95 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.67.11 2.95.72.78 1.15 1.77 1.15 2.99 0 4.27-2.6 5.22-5.08 5.5.4.35.75 1.03.75 2.08V22c0 .29.2.63.76.52A11.1 11.1 0 0 0 12 .9Z" />
    </svg>
  );
}

function LinkedinMark({ size = 21 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52c0-.84-.69-1.52-1.55-1.52ZM8.01 18.34H5.04V9.01h2.97v9.33ZM6.52 7.74a1.72 1.72 0 1 1 0-3.44 1.72 1.72 0 0 1 0 3.44Zm11.82 10.6h-2.96v-4.54c0-1.08-.02-2.47-1.5-2.47-1.5 0-1.73 1.17-1.73 2.39v4.62H9.19V9.01h2.84v1.27h.04c.4-.74 1.36-1.52 2.8-1.52 3 0 3.56 1.98 3.56 4.56v5.02Z" />
    </svg>
  );
}

function SocialIcon({ platform }: { platform: string }) {
  const normalized = platform.toLowerCase();

  if (normalized.includes("github")) {
    return <GithubMark />;
  }

  if (normalized.includes("linkedin")) {
    return <LinkedinMark />;
  }

  return <ArrowUpRight size={21} />;
}

function HeroObject() {
  return (
    <Float speed={1.5} rotationIntensity={0.5} floatIntensity={0.8}>
      <mesh rotation={[0.4, 0.2, 0]}>
        <torusKnotGeometry args={[1.15, 0.32, 180, 32]} />
        <MeshTransmissionMaterial
          color="#a78bfa"
          thickness={0.8}
          roughness={0.12}
          transmission={1}
          ior={1.5}
          chromaticAberration={0.08}
          backside
        />
      </mesh>

      <mesh scale={0.55} rotation={[0.8, 0.4, 0]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#8b5cf6"
          metalness={0.9}
          roughness={0.2}
          wireframe
        />
      </mesh>
    </Float>
  );
}

export default function Hero() {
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
        console.error("Unable to load hero settings:", error);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const heroTitle =
    settings.heroTitle?.trim() ||
    "Building Digital\nExperiences\nBeyond The Ordinary.";

  const titleLines = heroTitle.split("\n");

  const heroSubtitle = settings.heroSubtitle?.trim() || "FULL-STACK DEVELOPER";

  const heroDescription =
    settings.heroDescription?.trim() ||
    "I build modern, scalable and interactive digital experiences by combining thoughtful design with powerful technology.";

  const primaryButtonText =
    settings.primaryButtonText?.trim() || "Explore My Work";

  const primaryButtonLink = settings.primaryButtonLink?.trim() || "#projects";

  const secondaryButtonText =
    settings.secondaryButtonText?.trim() || "Discover More";

  const secondaryButtonLink = settings.secondaryButtonLink?.trim() || "#about";

  const availabilityStatus =
    settings.availabilityStatus?.trim() || "Available for opportunities";

  const location = settings.location?.trim() || "NASHIK, INDIA";

  const socialLinks =
    settings.socialLinks && settings.socialLinks.length > 0
      ? settings.socialLinks.filter((item) => item.platform && item.url)
      : defaultSocialLinks;

  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden pt-24"
    >
      <div className="pointer-events-none absolute -left-40 top-20 h-[500px] w-[500px] rounded-full bg-purple-700/10 blur-[140px]" />

      <div className="pointer-events-none absolute -right-40 bottom-0 h-[500px] w-[500px] rounded-full bg-violet-600/10 blur-[150px]" />

      <div className="container-main relative z-10 grid items-center gap-10 py-16 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 35 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="relative z-10"
        >
          <div className="mb-8 flex flex-wrap items-center gap-3">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-400" />

            <span className="text-xs tracking-[0.25em] text-[#aaa5b8]">
              {heroSubtitle}
            </span>
          </div>

          <h1 className="whitespace-pre-line text-5xl font-semibold leading-[1.12] tracking-tight sm:text-6xl lg:text-[76px]">
            {titleLines.map((line, index) => (
              <span
                key={`${line}-${index}`}
                className={
                  index === titleLines.length - 1 ? "gradient-text" : ""
                }
              >
                {line}
                {index !== titleLines.length - 1 && <br />}
              </span>
            ))}
          </h1>

          <p className="mt-8 max-w-xl text-base leading-8 text-[#9693a5] sm:text-lg">
            {heroDescription}
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href={primaryButtonLink}
              className="group flex items-center gap-3 rounded-full bg-[#8b5cf6] px-7 py-4 text-sm font-medium text-white transition-all duration-300 hover:bg-[#7442e6] hover:shadow-[0_0_35px_rgba(139,92,246,0.35)]"
            >
              {primaryButtonText}

              <ArrowUpRight
                size={18}
                className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
              />
            </a>

            <a
              href={secondaryButtonLink}
              className="rounded-full border border-white/15 px-7 py-4 text-sm text-white transition-all duration-300 hover:border-[#9b78f8] hover:bg-white/5"
            >
              {secondaryButtonText}
            </a>
          </div>

          <div className="mt-14 flex flex-wrap items-center gap-5">
            {socialLinks.map((link, index) => (
              <a
                key={`${link.platform}-${index}`}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                aria-label={link.platform}
                title={link.platform}
                className="text-[#9693a5] transition-colors hover:text-white"
              >
                <SocialIcon platform={link.platform} />
              </a>
            ))}

            <span className="h-px w-16 bg-white/15" />

            <span className="text-xs tracking-widest text-[#777486]">
              {location.toUpperCase()}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-2 text-xs text-[#9693a5]">
            <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
            {availabilityStatus}
          </div>
        </motion.div>

        <div className="relative mx-auto h-[380px] w-full max-w-[520px] sm:h-[520px]">
          <div className="absolute inset-10 rounded-full border border-purple-400/10" />

          <div className="absolute inset-20 rounded-full border border-purple-400/[0.08]" />

          <div className="absolute inset-0">
            <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={[1, 1.5]}>
              <ambientLight intensity={1.5} />

              <directionalLight position={[3, 3, 4]} intensity={3} />

              <pointLight
                position={[-3, -2, 2]}
                color="#8b5cf6"
                intensity={25}
              />

              <HeroObject />

              <Environment preset="city" />
            </Canvas>
          </div>

          <div className="pointer-events-none absolute bottom-8 right-0 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-4 backdrop-blur-xl">
            <p className="text-xs tracking-widest text-[#9693a5]">
              CREATIVE MINDSET
            </p>

            <p className="mt-1 text-sm font-medium text-white">
              Design × Development
            </p>
          </div>
        </div>
      </div>

      <a
        href="#about"
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-[10px] tracking-[0.3em] text-[#777486] md:flex"
      >
        SCROLL TO EXPLORE
        <ArrowDown size={14} className="animate-bounce" />
      </a>
    </section>
  );
}
