'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import gsap from 'gsap';
import SplitText from '../SplitText';
import { useCinematic, useGsapScope } from '../CinematicProvider';
import ContactForm from '../ContactForm';
import ContactLayers from '../ContactLayers';
import TechStorm from '../TechStorm';
import { buildTechCards } from '../techCards';
import { normalizeSkills, type CinematicData } from '../types';

/** SCENE 06 — THE FINAL HORIZON: night sky, contact, movie-credit sequence built only from real data. */
export default function FinalHorizon({ data }: { data: CinematicData }) {
  const root = useRef<HTMLElement>(null);
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => setYear(new Date().getFullYear()), []);

  const { tier, reduced, ready } = useCinematic();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const email = data.contact?.email;
  const phone = data.contact?.phone;
  const allSocials = data.contact?.socials ?? [];
  // LinkedIn / GitHub / YouTube are shown as the layered cards; any other link stays a chip
  const findSocial = (...hosts: string[]) => allSocials.find((s) => hosts.some((h) => s.url.includes(h)))?.url;
  const linkedinUrl = findSocial('linkedin.com');
  const githubUrl = findSocial('github.com');
  const youtubeUrl = data.contact?.youtube?.trim() || findSocial('youtube.com', 'youtu.be') || undefined;
  const layered = [linkedinUrl, githubUrl, youtubeUrl];
  const socials = allSocials.filter((s) => !layered.includes(s.url));
  const projects = (data.projects ?? []).map((p) => p.title);
  const skillList = normalizeSkills(data.skills);
  const techCards = useMemo(() => buildTechCards(skillList), [skillList.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const roles = (data.experience ?? []).map((e) => [e.title, e.org].filter(Boolean).join(' — '));

  const credits: { label: string; lines: string[] }[] = [
    { label: 'Directed by', lines: [data.name] },
    ...(data.role ? [{ label: 'Role', lines: [data.role] }] : []),
    ...(projects.length ? [{ label: 'Featuring', lines: projects }] : []),
    ...(roles.length ? [{ label: 'Experience', lines: roles }] : []),
  ];

  const copyEmail = useCallback(async () => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied('ok');
    } catch {
      // clipboard blocked (insecure context / permissions): fall back to opening the mail client
      setCopied('fail');
      window.location.href = `mailto:${email}`;
    }
    window.setTimeout(() => setCopied('idle'), 2200);
  }, [email]);

  // soft light + depth that follows the pointer over contact elements (desktop, fine pointer only)
  useEffect(() => {
    const el = root.current;
    if (!ready || reduced || tier !== 'desktop' || !el) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const spots = Array.from(el.querySelectorAll<HTMLElement>('.cin-spot'));
    const handlers = spots.map((node) => {
      const move = (e: PointerEvent) => {
        const b = node.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width;
        const y = (e.clientY - b.top) / b.height;
        node.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        node.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        node.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
        node.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`);
      };
      const leave = () => {
        node.style.setProperty('--rx', '0deg');
        node.style.setProperty('--ry', '0deg');
      };
      node.addEventListener('pointermove', move);
      node.addEventListener('pointerleave', leave);
      return () => {
        node.removeEventListener('pointermove', move);
        node.removeEventListener('pointerleave', leave);
      };
    });
    return () => handlers.forEach((d) => d());
  }, [ready, reduced, tier]);

  useGsapScope(
    root,
    ({ reduced }) => {
      if (reduced) return;

      // camera pulls back
      gsap.fromTo(
        '.cin-horizon-head',
        { scale: 1.25, opacity: 0.3 },
        {
          scale: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.cin-horizon-head', start: 'top 100%', end: 'top 40%', scrub: true },
        },
      );

      // the final scene: heading -> message -> email -> socials one by one -> form fields one by one
      gsap.fromTo(
        '.cin-horizon-sub',
        { clipPath: 'inset(0% 100% 0% 0%)', opacity: 0 },
        { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: '.cin-horizon-sub', start: 'top 88%', toggleActions: 'play none none reverse' } },
      );
      const seq = gsap.timeline({ scrollTrigger: { trigger: '.cin-contact', start: 'top 78%', toggleActions: 'play none none reverse' } });
      seq
        .from('.cin-contact .cin-label', { y: 16, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0)
        .from('.cin-email-box', { y: 40, opacity: 0, scale: 0.96, duration: 1, ease: 'power3.out', clearProps: 'transform' }, 0.15)
        .from('.cin-phone', { x: -24, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.5)
        .from('.cin-socials li', { y: 24, opacity: 0, rotationX: -50, transformOrigin: '50% 100%', duration: 0.7, ease: 'back.out(1.7)', stagger: 0.14 }, 0.65)
        .from('.cin-field', { x: 50, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.16 }, 0.4)
        .from('.cin-submit', { y: 20, opacity: 0, scale: 0.9, duration: 0.8, ease: 'back.out(2)', clearProps: 'transform' }, 1.1);

      gsap.utils.toArray<HTMLElement>('.cin-credit').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 40 },
          { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 62%', scrub: true } },
        );
      });

      gsap.fromTo(
        '.cin-finale',
        { letterSpacing: '0.9em', opacity: 0 },
        {
          letterSpacing: '0.3em',
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.cin-finale', start: 'top 95%', end: 'top 55%', scrub: true },
        },
      );
    },
    [credits.length],
  );

  return (
    <section
      id="horizon"
      data-scene="horizon"
      ref={root}
      className="cin-scene cin-horizon"
      aria-label="The Final Horizon"
    >
      <div className="cin-wrap">
        <p className="cin-label">Chapter 06 · The Final Horizon</p>
        <SplitText as="h2" text="LET'S CREATE SOMETHING EXTRAORDINARY." className="cin-big cin-horizon-head" />
        <p className="cin-horizon-sub">
          Every great journey begins with a conversation. Let&rsquo;s build something meaningful together.
        </p>
      </div>

      {data.contact && <ContactLayers linkedin={linkedinUrl} github={githubUrl} youtube={youtubeUrl} />}

      {(email || phone || socials.length > 0) && (
        <div className="cin-wrap cin-contact">
          <div className="cin-contact-info">
            <p className="cin-label">Get in touch</p>
            {email && (
              <div className="cin-email-box cin-spot">
                <a className="cin-email" href={`mailto:${email}`} aria-label={`Email ${email}`}>
                  {email}
                </a>
                <div className="cin-email-actions">
                  <button type="button" className={`cin-copy-btn${copied === 'ok' ? ' is-copied' : ''}`} onClick={copyEmail}>
                    {copied === 'ok' ? 'Copied ✓' : 'Copy email'}
                  </button>
                  <a className="cin-copy-btn is-link" href={`mailto:${email}`}>
                    Open mail ↗
                  </a>
                  <span className="cin-sr" role="status" aria-live="polite">
                    {copied === 'ok' ? 'Email address copied to clipboard' : ''}
                  </span>
                </div>
              </div>
            )}
            {phone && (
              <a className="cin-phone" href={`tel:${phone.replace(/\s+/g, '')}`}>
                {phone}
              </a>
            )}
            {socials.length > 0 && (
              <ul className="cin-socials">
                {socials.map((s) => (
                  <li key={s.url}>
                    <a className="cin-social cin-spot" href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.label} <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="cin-contact-form cin-spot">
            <ContactForm fallbackEmail={email} />
          </div>
        </div>
      )}

      <div className="cin-credits">
        {credits.map((c) => (
          <div key={c.label} className="cin-credit">
            <p className="cin-credit-label">{c.label}</p>
            {c.lines.map((l, i) => (
              <p key={`${l}-${i}`} className="cin-credit-line">
                {l}
              </p>
            ))}
          </div>
        ))}
        {techCards.length > 0 && (
          <div className="cin-credit cin-credit--tech">
            <p className="cin-credit-label">Built with</p>
            <TechStorm items={techCards} />
          </div>
        )}
        <p className="cin-finale">BEYOND REALITY</p>
        <p className="cin-copy">
          {year ? `© ${year} ` : ''}
          {data.name}
        </p>
      </div>
    </section>
  );
}