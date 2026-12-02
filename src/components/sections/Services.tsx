
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Code2,
  Globe,
  Layers,
  Palette,
  Database,
  Smartphone,
  Zap,
  Server,
  Shield,
  Cpu,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface Service {
  _id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description?: string;
  icon?: string;
  features?: string[];
  technologies?: string[];
  coverImage?: {
    url?: string;
    publicId?: string;
  };
  featured?: boolean;
  order?: number;
  status: string;
}

interface ServicesResponse {
  success: boolean;
  services: Service[];
}

const iconMap: Record<string, React.ElementType> = {
  code: Code2,
  code2: Code2,
  globe: Globe,
  web: Globe,
  layers: Layers,
  palette: Palette,
  design: Palette,
  database: Database,
  smartphone: Smartphone,
  mobile: Smartphone,
  zap: Zap,
  server: Server,
  shield: Shield,
  cpu: Cpu,
  sparkles: Sparkles,
};

function getServiceIcon(icon?: string) {
  if (!icon) return Layers;

  const normalized = icon.toLowerCase().trim();

  return iconMap[normalized] || Layers;
}

export default function Services() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadServices = async () => {
      try {
        const response = await apiRequest<ServicesResponse>("/services", {
          method: "GET",
        });

        if (!active) return;

        const publishedServices = (response.services || [])
          .filter((service) => service.status === "published")
          .sort((a, b) => {
            if (a.featured !== b.featured) {
              return Number(b.featured) - Number(a.featured);
            }

            return (a.order || 0) - (b.order || 0);
          });

        setServices(publishedServices);
      } catch (error) {
        console.error("Unable to load services:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadServices();

    return () => {
      active = false;
    };
  }, []);

  if (loading || services.length === 0) return null;

  return (
    <section id="services" className="relative overflow-hidden py-32">
      <div className="pointer-events-none absolute -right-40 top-20 h-96 w-96 rounded-full bg-purple-700/10 blur-[140px]" />

      <div className="container-main relative">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            04 — WHAT I DO
          </span>

          <h2 className="mt-7 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-7xl">
            Services that bring
            <br />
            <span className="gradient-text">ideas to life.</span>
          </h2>

          <p className="mt-6 max-w-xl text-base leading-8 text-[#9693a5]">
            From initial concepts to polished digital products, I focus on
            building experiences that combine creativity and technology.
          </p>
        </motion.div>

        <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((service, index) => {
            const Icon = getServiceIcon(service.icon);

            return (
              <motion.article
                key={service._id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.6,
                  delay: (index % 3) * 0.1,
                }}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11111a] p-7 transition-all duration-500 hover:-translate-y-2 hover:border-purple-400/30 sm:p-8"
              >
                {service.coverImage?.url && (
                  <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-10">
                    <img
                      src={service.coverImage.url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="relative">
                  <div className="flex items-start justify-between">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-400/20 bg-purple-500/10 text-[#b9a0ff] transition-all duration-300 group-hover:bg-purple-500 group-hover:text-white">
                      <Icon size={26} />
                    </div>

                    <span className="text-sm text-[#625f70]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <h3 className="mt-8 text-xl font-semibold text-white sm:text-2xl">
                    {service.title}
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-[#9693a5]">
                    {service.shortDescription}
                  </p>

                  {service.features && service.features.length > 0 && (
                    <ul className="mt-6 space-y-3">
                      {service.features.slice(0, 4).map((feature, featureIndex) => (
                        <li
                          key={`${feature}-${featureIndex}`}
                          className="flex items-start gap-3 text-sm text-[#b9b6c5]"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9b78f8]" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}

                  {service.technologies &&
                    service.technologies.length > 0 && (
                      <div className="mt-7 flex flex-wrap gap-2">
                        {service.technologies.slice(0, 5).map((technology) => (
                          <span
                            key={technology}
                            className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-[#9693a5]"
                          >
                            {technology}
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="mt-8 flex items-center justify-between border-t border-white/[0.07] pt-5">
                    <span className="text-xs tracking-wider text-[#777486]">
                      {service.featured ? "FEATURED SERVICE" : "EXPLORE SERVICE"}
                    </span>

                    <ArrowUpRight
                      size={19}
                      className="text-[#a78bfa] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                    />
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
