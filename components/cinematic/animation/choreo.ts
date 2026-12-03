import gsap from 'gsap';

/**
 * Central choreography library.
 * Every function here is meant to be called INSIDE a gsap.context (see useGsapScope), so all
 * timelines / ScrollTriggers it creates are reverted automatically on unmount, resize-tier change
 * or reduced-motion toggle. Nothing here creates global listeners or loops.
 */

export interface RevealOpts {
  /** lighter variants: no CSS filters (blur is the expensive part on weak GPUs) */
  light?: boolean;
}

/** Reversible entrance: plays on the way down, reverses when the reader scrolls back above `start`. */
const once = (trigger: Element | string, start = 'top 80%') => ({ trigger, start, toggleActions: 'play none none reverse' });

/* ------------------------------------------------------------------ *
 * PROJECTS — five different mini-movies. Chosen by index % 5.
 * ------------------------------------------------------------------ */

export interface ProjectEls {
  root: HTMLElement;
  media: HTMLElement;
  card: HTMLElement;
  bg: HTMLElement | null;
  num: HTMLElement | null;
  title: HTMLElement | null;
  desc: HTMLElement | null;
  chips: HTMLElement[];
  links: HTMLElement[];
  streak: HTMLElement | null;
}

/** light streak sweeping across the media — used as a "cut" between scenes */
function streak(el: HTMLElement | null, dir: 1 | -1 = 1, delay = 0): gsap.core.Tween | null {
  if (!el) return null;
  return gsap.fromTo(
    el,
    { xPercent: -130 * dir, opacity: 0.9 },
    { xPercent: 130 * dir, opacity: 0, duration: 0.9, ease: 'power3.in', delay },
  );
}

function infoSequence(
  e: ProjectEls,
  tl: gsap.core.Timeline,
  o: { numFrom: gsap.TweenVars; titleFrom: gsap.TweenVars; at: number; light?: boolean },
): void {
  const { at } = o;
  if (e.num) tl.from(e.num, { ...o.numFrom, duration: 0.8, ease: 'power3.out' }, at);
  if (e.title) {
    // clip-path can't be interpolated back to "none", so masked titles use an explicit from -> to
    if (o.titleFrom.clipPath) {
      tl.fromTo(e.title, { ...o.titleFrom }, { x: 0, y: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power4.out' }, at + 0.1);
    } else {
      tl.from(e.title, { ...o.titleFrom, duration: 1, ease: 'power4.out' }, at + 0.1);
    }
  }
  if (e.desc) tl.from(e.desc, { y: 26, opacity: 0, duration: 0.9, ease: 'power3.out' }, at + 0.35);
  // technology stack: introduced one by one, each chip with its own tiny pop
  if (e.chips.length) {
    tl.from(
      e.chips,
      { scale: 0.6, y: 14, opacity: 0, duration: 0.5, ease: 'back.out(2.2)', stagger: 0.09 },
      at + 0.6,
    );
  }
  if (e.links.length) {
    tl.from(e.links, { y: 20, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.14, clearProps: 'transform' }, at + 0.9);
  }
}

const PROJECT_VARIANTS: Array<(e: ProjectEls, o: RevealOpts) => void> = [
  // 0 — CINEMATIC MASK: image opens from a thin centre slit
  (e, o) => {
    gsap.fromTo(
      e.media,
      { clipPath: 'inset(46% 0% 46% 0%)', scale: 1.1 },
      { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, ease: 'none', scrollTrigger: { trigger: e.root, start: 'top 90%', end: 'top 30%', scrub: true } },
    );
    if (e.bg) gsap.from(e.bg, { opacity: 0, scale: 1.2, duration: 1.6, ease: 'power2.out', scrollTrigger: once(e.root, 'top 85%') });
    const tl = gsap.timeline({ scrollTrigger: once(e.root, 'top 55%') });
    infoSequence(e, tl, { at: 0, numFrom: { x: -30, opacity: 0 }, titleFrom: { clipPath: 'inset(0% 100% 0% 0%)', x: -30 }, light: o.light });
    const s = streak(e.streak, 1, 0.1);
    if (s) tl.add(s, 0);
  },
  // 1 — FULL-SCREEN EXPANSION: media grows out of a small frame
  (e, o) => {
    gsap.fromTo(
      e.media,
      { scale: 0.62, borderRadius: 40, opacity: 0.2 },
      { scale: 1, borderRadius: 10, opacity: 1, ease: 'none', scrollTrigger: { trigger: e.root, start: 'top 95%', end: 'top 25%', scrub: true } },
    );
    if (e.bg) gsap.from(e.bg, { opacity: 0, yPercent: 20, duration: 1.4, ease: 'power3.out', scrollTrigger: once(e.root, 'top 85%') });
    const tl = gsap.timeline({ scrollTrigger: once(e.root, 'top 55%') });
    infoSequence(e, tl, { at: 0.1, numFrom: { y: 40, opacity: 0, scale: 1.6 }, titleFrom: { yPercent: 100, opacity: 0 }, light: o.light });
  },
  // 2 — PERSPECTIVE / 3D ROTATION
  (e, o) => {
    gsap.set(e.media, { transformPerspective: 1200, transformOrigin: '100% 50%' });
    gsap.fromTo(
      e.media,
      { rotationY: -38, xPercent: -8, opacity: 0.2 },
      { rotationY: 0, xPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: e.root, start: 'top 92%', end: 'top 30%', scrub: true } },
    );
    if (e.bg) gsap.from(e.bg, { opacity: 0, rotate: -6, scale: 1.3, duration: 1.6, ease: 'power2.out', scrollTrigger: once(e.root, 'top 85%') });
    const tl = gsap.timeline({ scrollTrigger: once(e.root, 'top 55%') });
    infoSequence(e, tl, { at: 0, numFrom: { rotationX: -90, opacity: 0, transformOrigin: '50% 100%' }, titleFrom: { rotationX: -70, opacity: 0, transformOrigin: '0% 100%' }, light: o.light });
  },
  // 3 — AMV VELOCITY ENTRANCE: fast horizontal slide, speed ramp, directional blur
  (e, o) => {
    const dir = -1;
    const blur = o.light ? {} : { filter: 'blur(14px)' };
    gsap.fromTo(
      e.media,
      { xPercent: 70 * -dir, skewX: 14 * dir, opacity: 0, ...blur },
      {
        xPercent: 0, skewX: 0, opacity: 1, filter: 'blur(0px)', duration: 1.15, ease: 'expo.out',
        scrollTrigger: once(e.root, 'top 78%'),
      },
    );
    if (e.bg) gsap.from(e.bg, { opacity: 0, xPercent: 12 * -dir, duration: 1.4, ease: 'power3.out', scrollTrigger: once(e.root, 'top 80%') });
    const tl = gsap.timeline({ scrollTrigger: once(e.root, 'top 62%') });
    infoSequence(e, tl, { at: 0.25, numFrom: { x: 60, skewX: -20, opacity: 0 }, titleFrom: { x: 90, skewX: -14, opacity: 0 }, light: o.light });
    const s = streak(e.streak, -1, 0.05);
    if (s) tl.add(s, 0);
  },
  // 4 — SPLIT-SCREEN: media is revealed from top and bottom halves, info arrives from the other side
  (e, o) => {
    gsap.fromTo(
      e.media,
      { clipPath: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)', yPercent: 6 },
      { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', yPercent: 0, ease: 'none', scrollTrigger: { trigger: e.root, start: 'top 92%', end: 'top 32%', scrub: true } },
    );
    gsap.from(e.media, { scale: 1.25, ease: 'none', scrollTrigger: { trigger: e.root, start: 'top 92%', end: 'top 20%', scrub: true } });
    if (e.bg) gsap.from(e.bg, { opacity: 0, yPercent: -15, duration: 1.4, ease: 'power3.out', scrollTrigger: once(e.root, 'top 85%') });
    const tl = gsap.timeline({ scrollTrigger: once(e.root, 'top 55%') });
    infoSequence(e, tl, { at: 0, numFrom: { y: -30, opacity: 0 }, titleFrom: { clipPath: 'inset(0% 0% 100% 0%)', y: -20 }, light: o.light });
    const s = streak(e.streak, 1, 0.2);
    if (s) tl.add(s, 0);
  },
];

export const PROJECT_VARIANT_COUNT = PROJECT_VARIANTS.length;

/** Entrance for a project + a scrubbed exit that hands the scene over to the next one. */
export function projectChoreography(e: ProjectEls, index: number, o: RevealOpts = {}): void {
  PROJECT_VARIANTS[index % PROJECT_VARIANTS.length](e, o);
  // exit transition (on the article root — different element/props from the entrance, so no conflict)
  gsap.to(e.root, {
    opacity: 0.12,
    scale: 0.96,
    yPercent: -4,
    ease: 'none',
    scrollTrigger: { trigger: e.root, start: 'bottom 55%', end: 'bottom 5%', scrub: true },
  });
}

/* ------------------------------------------------------------------ *
 * SKILL CATEGORIES — six different introductions. Chosen by index % 6.
 * ------------------------------------------------------------------ */

export interface CategoryEls {
  root: HTMLElement;
  num: HTMLElement | null;
  title: HTMLElement | null;
  items: HTMLElement[];
  list: HTMLElement | null;
}

const CAT_VARIANTS: Array<(e: CategoryEls, o: RevealOpts) => void> = [
  // 0 — horizontal cinematic track: the row glides sideways while the items snap in
  (e, o) => {
    if (e.list) gsap.fromTo(e.list, { x: '2vw' }, { x: '-2vw', ease: 'none', scrollTrigger: { trigger: e.root, start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
    gsap.from(e.items, { opacity: 0, x: 80, duration: 0.8, ease: 'power3.out', stagger: 0.09, ...(o.light ? {} : { filter: 'blur(8px)' }), scrollTrigger: once(e.root, 'top 75%') });
  },
  // 1 — burst from the centre
  (e) => {
    gsap.from(e.items, { scale: 0, opacity: 0, rotate: -8, duration: 0.7, ease: 'back.out(2)', stagger: { each: 0.06, from: 'center' }, scrollTrigger: once(e.root, 'top 75%') });
  },
  // 2 — wipe, left to right
  (e) => {
    gsap.fromTo(e.items, { clipPath: 'inset(0% 100% 0% 0%)', x: -20 }, { clipPath: 'inset(0% 0% 0% 0%)', x: 0, duration: 0.9, ease: 'power4.inOut', stagger: 0.1, scrollTrigger: once(e.root, 'top 75%') });
  },
  // 3 — card flip
  (e) => {
    gsap.set(e.items, { transformPerspective: 700 });
    gsap.from(e.items, { rotationX: -95, opacity: 0, transformOrigin: '50% 0%', duration: 0.9, ease: 'power3.out', stagger: 0.1, scrollTrigger: once(e.root, 'top 75%') });
  },
  // 4 — light-speed slide from the right
  (e, o) => {
    gsap.from(e.items, { xPercent: 120, skewX: -18, opacity: 0, duration: 0.7, ease: 'expo.out', stagger: 0.07, ...(o.light ? {} : { filter: 'blur(10px)' }), scrollTrigger: once(e.root, 'top 75%') });
  },
  // 5 — rise from below, random order, like lights switching on
  (e) => {
    gsap.from(e.items, { y: 60, opacity: 0, duration: 0.7, ease: 'power2.out', stagger: { each: 0.07, from: 'random' }, scrollTrigger: once(e.root, 'top 75%') });
  },
];

const TITLE_FROM: gsap.TweenVars[] = [
  { xPercent: -30, opacity: 0 },
  { scale: 1.6, opacity: 0 },
  { clipPath: 'inset(0% 100% 0% 0%)' },
  { rotationX: -80, opacity: 0, transformOrigin: '0% 100%' },
  { xPercent: 30, opacity: 0 },
  { yPercent: 60, opacity: 0 },
];

export function categoryChoreography(e: CategoryEls, index: number, o: RevealOpts = {}): void {
  const i = index % CAT_VARIANTS.length;
  if (e.num) gsap.from(e.num, { opacity: 0, y: 30, duration: 0.9, ease: 'power3.out', scrollTrigger: once(e.root, 'top 80%') });
  if (e.title) {
    if (TITLE_FROM[i].clipPath) {
      gsap.fromTo(e.title, { ...TITLE_FROM[i] }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power4.out', scrollTrigger: once(e.root, 'top 78%') });
    } else {
      gsap.from(e.title, { ...TITLE_FROM[i], duration: 1, ease: 'power4.out', scrollTrigger: once(e.root, 'top 78%') });
    }
  }
  CAT_VARIANTS[i](e, o);
}

/* ------------------------------------------------------------------ *
 * GENERIC REUSABLES
 * ------------------------------------------------------------------ */

/** Staggered word reveal for paragraphs (each word masked and lifted). */
export function wordReveal(words: HTMLElement[], trigger: Element, start = 'top 78%'): void {
  gsap.from(words, {
    yPercent: 110,
    opacity: 0,
    duration: 0.9,
    ease: 'power4.out',
    stagger: 0.025,
    scrollTrigger: once(trigger, start),
  });
}

/** Mask reveal for an image / visual (direction-aware). */
export function maskReveal(el: Element, from: 'left' | 'right' | 'top' | 'bottom' = 'left', trigger?: Element): void {
  const inset = {
    left: 'inset(0% 100% 0% 0%)',
    right: 'inset(0% 0% 0% 100%)',
    top: 'inset(0% 0% 100% 0%)',
    bottom: 'inset(100% 0% 0% 0%)',
  }[from];
  gsap.fromTo(el, { clipPath: inset }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: once(trigger ?? el, 'top 80%') });
}
