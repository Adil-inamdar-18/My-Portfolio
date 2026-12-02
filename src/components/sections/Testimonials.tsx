
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Quote, Star } from "lucide-react";
import { apiRequest } from "@/lib/api";

interface Testimonial {
  _id: string;
  authorName: string;
  authorRole?: string;
  company?: string;
  quote: string;
  avatar?: {
    url?: string;
    publicId?: string;
  };
  rating?: number;
  featured?: boolean;
  order?: number;
  status: string;
}

interface TestimonialsResponse {
  success: boolean;
  testimonials: Testimonial[];
}

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadTestimonials = async () => {
      try {
        const response = await apiRequest<TestimonialsResponse>(
          "/testimonials",
          {
            method: "GET",
          },
        );

        if (!active) return;

        const publishedTestimonials = (response.testimonials || [])
          .filter((testimonial) => testimonial.status === "published")
          .sort((a, b) => {
            if (a.featured !== b.featured) {
              return Number(b.featured) - Number(a.featured);
            }

            return (a.order || 0) - (b.order || 0);
          });

        setTestimonials(publishedTestimonials);
      } catch (error) {
        console.error("Unable to load testimonials:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTestimonials();

    return () => {
      active = false;
    };
  }, []);

  if (loading || testimonials.length === 0) return null;

  return (
    <section
      id="testimonials"
      className="relative overflow-hidden py-32"
    >
      <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-purple-700/10 blur-[140px]" />

      <div className="container-main relative">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="text-xs font-medium tracking-[0.3em] text-[#a78bfa]">
            06 — KIND WORDS
          </span>

          <h2 className="mt-7 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-7xl">
            Words that
            <br />
            <span className="gradient-text">mean something.</span>
          </h2>

          <p className="mt-6 max-w-xl text-base leading-8 text-[#9693a5]">
            The best part of creating something meaningful is knowing it made
            a difference to someone.
          </p>
        </motion.div>

        <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((testimonial, index) => (
            <motion.article
              key={testimonial._id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{
                duration: 0.6,
                delay: (index % 3) * 0.1,
              }}
              className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-[#11111a] p-7 transition-all duration-500 hover:-translate-y-2 hover:border-purple-400/30 sm:p-8"
            >
              <div className="flex items-center justify-between">
                <Quote
                  size={32}
                  className="text-[#9b78f8]/60"
                />

                <div
                  className="flex items-center gap-1"
                  aria-label={`${testimonial.rating || 5} out of 5 stars`}
                >
                  {Array.from({
                    length: Math.max(
                      0,
                      Math.min(5, testimonial.rating || 5),
                    ),
                  }).map((_, starIndex) => (
                    <Star
                      key={starIndex}
                      size={15}
                      className="fill-[#a78bfa] text-[#a78bfa]"
                    />
                  ))}
                </div>
              </div>

              <p className="mt-8 flex-1 text-sm leading-8 text-[#b9b6c5] sm:text-base">
                &ldquo;{testimonial.quote}&rdquo;
              </p>

              <div className="mt-8 flex items-center gap-4 border-t border-white/[0.07] pt-6">
                {testimonial.avatar?.url ? (
                  <img
                    src={testimonial.avatar.url}
                    alt={testimonial.authorName}
                    loading="lazy"
                    className="h-12 w-12 rounded-full border border-white/10 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-purple-400/20 bg-purple-500/10 text-lg font-semibold text-[#b9a0ff]">
                    {testimonial.authorName.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">
                    {testimonial.authorName}
                  </h3>

                  {(testimonial.authorRole || testimonial.company) && (
                    <p className="mt-1 truncate text-xs text-[#777486]">
                      {[testimonial.authorRole, testimonial.company]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                {testimonial.featured && (
                  <span className="ml-auto shrink-0 rounded-full border border-purple-400/20 bg-purple-500/10 px-2.5 py-1 text-[10px] tracking-wider text-[#b9a0ff]">
                    FEATURED
                  </span>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
