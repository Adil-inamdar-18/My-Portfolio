/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import SplitText from '../SplitText';
import { projectChoreography } from '../animation/choreo';
import { useCinematic, useGsapScope, useVelocityFx } from '../CinematicProvider';
import type { CinematicData, ProjectItem } from '../types';

/** One full-screen project showcase: its own choreography, 3D tilt, lazy video, tech stack, links. */
function Showcase({ project, index, total }: { project: ProjectItem; index: number; total: number }) {
  const root = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { tier, reduced, ready } = useCinematic();
  useVelocityFx(root, { skew: 0.04, max: 1.5 });

  // each project plays its own choreography (index % 5) + a scrubbed exit; see animation/choreo.ts
  useGsapScope(
    root,
    ({ reduced: r, tier: t }) => {
      const el = root.current;
      if (r || !el || !media.current || !card.current) return;
      const q = <T extends HTMLElement>(sel: string) => el.querySelector<T>(sel);
      projectChoreography(
        {
          root: el,
          media: media.current,
          card: card.current,
          bg: q('.cin-project-bg'),
          num: q('.cin-project-index'),
          title: q('.cin-project-title'),
          desc: q('.cin-project-desc'),
          chips: Array.from(el.querySelectorAll<HTMLElement>('.cin-chip')),
          links: Array.from(el.querySelectorAll<HTMLElement>('.cin-btn')),
          streak: q('.cin-project-streak'),
        },
        index,
        { light: t !== 'desktop' },
      );
    },
    [index],
  );

  // smooth 3D card movement (desktop + fine pointer only)
  useEffect(() => {
    const el = card.current;
    const wrap = media.current;
    if (!ready || reduced || tier !== 'desktop' || !el || !wrap) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    gsap.set(el, { transformPerspective: 1000 });
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    const sc = gsap.quickTo(el, 'scale', { duration: 0.6, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      const b = wrap.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - 0.5;
      const y = (e.clientY - b.top) / b.height - 0.5;
      ry(x * 10);
      rx(-y * 8);
      sc(1.03);
    };
    const leave = () => {
      rx(0);
      ry(0);
      sc(1);
    };
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerleave', leave);
    return () => {
      wrap.removeEventListener('pointermove', move);
      wrap.removeEventListener('pointerleave', leave);
      gsap.set(el, { clearProps: 'transform' });
    };
  }, [ready, reduced, tier]);

  // lazy, in-view-only video preview
  useEffect(() => {
    const v = video.current;
    if (!v || !project.video) return;
    if (reduced) {
      v.controls = true;
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            if (!v.src) v.src = v.dataset.src ?? '';
            v.play().catch(() => undefined);
          } else {
            v.pause();
          }
        });
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [project.video, reduced]);

  return (
    <article
      ref={root}
      className={`cin-project ${index % 2 ? 'is-flip' : ''}`}
      data-theme={project.theme ?? 'business'}
      aria-label={project.title}
    >
      <div className="cin-project-bg" aria-hidden="true" />
      <div ref={media} className="cin-project-media">
        <div ref={card} className="cin-project-card">
          {project.video ? (
            <video
              ref={video}
              data-src={project.video}
              poster={project.image}
              muted
              loop
              playsInline
              preload="none"
              aria-label={`${project.title} preview`}
            />
          ) : project.image ? (
            <img src={project.image} alt={`${project.title} screenshot`} loading="lazy" decoding="async" />
          ) : (
            <div className={`cin-project-fallback is-${project.theme ?? 'business'}`} aria-hidden="true">
              <span className="cin-fb-a" />
              <span className="cin-fb-b" />
              <span className="cin-fb-c" />
              <b>{String(index + 1).padStart(2, '0')}</b>
            </div>
          )}
          <div className="cin-project-sheen" aria-hidden="true" />
          <div className="cin-project-streak" aria-hidden="true" />
        </div>
      </div>

      <div className="cin-project-info">
        <p className="cin-project-index">
          {String(index + 1).padStart(2, '0')} <span aria-hidden="true">/ {String(total).padStart(2, '0')}</span>
        </p>
        <h3 className="cin-project-title">{project.title}</h3>
        {project.description && <p className="cin-project-desc">{project.description}</p>}
        {project.tech && project.tech.length > 0 && (
          <ul className="cin-chips" aria-label="Technology stack">
            {project.tech.map((t) => (
              <li key={t} className="cin-chip">
                {t}
              </li>
            ))}
          </ul>
        )}
        {(project.github || project.live) && (
          <div className="cin-links">
            {project.live && (
              <a href={project.live} target="_blank" rel="noopener noreferrer" className="cin-btn">
                Live demo <span aria-hidden="true">↗</span>
              </a>
            )}
            {project.github && (
              <a href={project.github} target="_blank" rel="noopener noreferrer" className="cin-btn is-ghost">
                GitHub <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** SCENE 04 — THE CREATIONS: dark studio, full-screen showcases from `data.projects`. */
export default function Creations({ data }: { data: CinematicData }) {
  const projects = data.projects ?? [];
  return (
    <section
      id="creations"
      data-scene="creations"
      className="cin-scene cin-creations"
      aria-label="The Creations"
    >
      <div className="cin-wrap">
        <p className="cin-label">Chapter 04 · The Creations</p>
        <SplitText as="h2" text="The Creations" className="cin-big" />
      </div>
      {projects.map((p, i) => (
        <Showcase key={`${p.title}-${i}`} project={p} index={i} total={projects.length} />
      ))}
    </section>
  );
}
