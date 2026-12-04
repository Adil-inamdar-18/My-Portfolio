import { BRAND_ICONS } from './brandIcons';
import type { Skill } from './types';

export interface TechCard {
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
}

/** skill name (lower-case) → brand icon key. Unknown skills fall back to a glyph / monogram card. */
const BRAND_BY_NAME: Record<string, string> = {
  'javascript (es6+)': 'javascript',
  javascript: 'javascript',
  typescript: 'typescript',
  'react.js': 'react',
  react: 'react',
  'next.js': 'nextjs',
  html5: 'html5',
  css3: 'css3',
  bootstrap: 'bootstrap',
  tailwind: 'tailwind',
  'tailwind css': 'tailwind',
  gsap: 'gsap',
  'framer motion': 'framer',
  'node.js': 'nodejs',
  'express.js': 'express',
  jwt: 'jwt',
  mongodb: 'mongodb',
  mysql: 'mysql',
  postgresql: 'postgresql',
  supabase: 'supabase',
  'github actions': 'githubactions',
  vercel: 'vercel',
  render: 'render',
  netlify: 'netlify',
  git: 'git',
  postman: 'postman',
  jest: 'jest',
};

/** simple line glyphs (24×24) for skills that have no brand logo */
const GLYPHS: Record<string, string> = {
  cloud: 'M7 18a4 4 0 0 1-.7-7.94A5.6 5.6 0 0 1 17 8.7 4.65 4.65 0 0 1 17.5 18z',
  api: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14',
  shield: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  loop: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
};

const GLYPH_BY_NAME: Array<[RegExp, keyof typeof GLYPHS]> = [
  [/^aws/i, 'cloud'],
  [/rest/i, 'api'],
  [/oauth/i, 'shield'],
  [/ci\s*\/\s*cd/i, 'loop'],
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** very dark brand colours (Next.js, Vercel…) would vanish on the dark card → use warm off-white */
function readable(hex: string): string {
  const n = parseInt(hex, 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum < 0.28 ? '#f3efe6' : `#${hex}`;
}

function cleanName(name: string): string {
  return name.replace(/\s*\(.*?\)\s*/g, '').trim() || name;
}

function cardSvg(name: string): string {
  const label = cleanName(name);
  const key = BRAND_BY_NAME[name.toLowerCase().trim()];
  const brand = key ? BRAND_ICONS[key] : undefined;
  const glyph = brand ? undefined : GLYPH_BY_NAME.find(([re]) => re.test(name))?.[1];
  const color = brand ? readable(brand.hex) : '#e7c27a';

  let icon: string;
  if (brand) {
    icon = `<g transform="translate(110 78) scale(7.5)" fill="${color}"><path d="${brand.path}"/></g>`;
  } else if (glyph) {
    icon = `<g transform="translate(110 78) scale(7.5)" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPHS[glyph]}"/></g>`;
  } else {
    const mono = label
      .split(/[\s.\-/]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    icon = `<text x="200" y="215" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="110" font-weight="800" fill="${color}" text-anchor="middle">${esc(mono)}</text>`;
  }

  const size = label.length > 12 ? 32 : label.length > 9 ? 38 : 44;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">` +
    `<defs>` +
    `<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1824"/><stop offset="1" stop-color="#0b0a11"/></linearGradient>` +
    `<radialGradient id="g" cx="50%" cy="40%" r="50%"><stop offset="0" stop-color="${color}" stop-opacity="0.22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="400" height="400" fill="url(#b)"/>` +
    `<rect width="400" height="400" fill="url(#g)"/>` +
    `<rect x="1" y="1" width="398" height="398" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="2"/>` +
    icon +
    `<text x="200" y="338" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${size}" font-weight="700" fill="#f3efe6" text-anchor="middle" letter-spacing="0.5">${esc(label)}</text>` +
    `</svg>`
  );
}

/** One carousel card per skill, built only from the skills in your data. */
export function buildTechCards(skills: Skill[]): TechCard[] {
  return skills.map((s) => ({
    src: `data:image/svg+xml;utf8,${encodeURIComponent(cardSvg(s.name))}`,
    alt: s.name,
    title: cleanName(s.name),
    subtitle: s.category,
  }));
}