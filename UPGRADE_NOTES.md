# Upgrade notes — what changed, what is still open

## Run it
```bash
npm install
cp .env.example .env.local     # add RESEND_API_KEY to enable the contact form
npm run typecheck              # FIRST thing to run — see "Not verified" below
npm run dev
```
No new npm dependencies were added.

## What changed (file by file)
| File | Change |
|---|---|
| `components/cinematic/animation/choreo.ts` | NEW. Central choreography: 5 project timelines, 6 skill-category timelines, word/mask reveals. All run inside `gsap.context`. |
| `components/cinematic/animation/loaded.ts` | NEW. `whenLoaded()` hand-off between loader and hero. |
| `components/cinematic/Loader.tsx` | NEW. Real progress (fonts + window load + eager images), 6.5 s hard cap, skipped for reduced motion and repeat visits (sessionStorage). |
| `components/cinematic/HeroCharacter.tsx` | NEW. Original 2.5D SVG traveller: idle, scroll-synced walk, silhouette + mist dissolve. |
| `components/cinematic/Transitions.tsx` | NEW. Light-streak cut between scenes, only when scrolling fast. |
| `components/cinematic/ContactForm.tsx`, `lib/contact.ts`, `app/api/contact/route.ts` | NEW. Validated form, honeypot, rate limit, Resend delivery. |
| `scenes/Awakening.tsx` | Curtain moved into Loader; hero waits for it; character added; hero shows first intro sentence only. |
| `scenes/Journey.tsx` | Now "ABOUT ME": profile visual, word-reveal intro, 3 highlights, timeline with per-part reveals. |
| `scenes/Storm.tsx` | Skills grouped by real category, each with own accent + intro animation. |
| `scenes/Creations.tsx` | Each project plays its own choreography + exit; themed fallback art when no image/video. |
| `scenes/Escape.tsx` | "EXPERIENCE & ACHIEVEMENTS": per-part reveals, panels introduced as they enter frame, timeline line. |
| `scenes/FinalHorizon.tsx` | New headline + message, copy-email, socials, form, pointer light/depth. Credits kept. |
| `types.ts`, `data/portfolio.ts`, `world.ts`, `SplitText.tsx`, `CinematicProvider.tsx`, `ChapterNav.tsx`, `styles/cinematic.css` | Small additive changes (optional `theme` / `avatar`, `world.loaded/fast`, cleanup support, renamed chapters, CSS appended as "UPGRADE v2"). |

## Honest status — NOT verified
Built in a sandbox with no network and no browser. Verified: syntax (esbuild) on every file, type-check of
my code against stubbed React/GSAP types, unit tests of form validation, and the API route with mocked fetch.
**Never run:** `next build`, the real GSAP/Lenis behaviour, visual layout, the 2.5D character's look, performance.
Expect to tune: character size/position, animation timings, and possibly small type errors against real GSAP types.

## Deliberate deviations from the brief
- **No true 3D (Three.js / R3F / GLB).** No licensed model was available and nothing could be tested offline,
  so the hero uses a layered 2.5D SVG character instead of a placeholder. A GLB can replace `HeroCharacter` later.
- **No Tailwind / Framer Motion** added; the existing CSS + GSAP covers it.
- **No statistics counters** (no verified numbers exist in your data).
- **No project screenshots invented.** Projects without `image`/`video` get abstract themed artwork (`theme` in data).
- **Contact backend did not exist** in the ZIP; a new `/api/contact` route was added. It needs `RESEND_API_KEY`
  (or point `NEXT_PUBLIC_CONTACT_ENDPOINT` at your own API).
- Loader still plays a ~1.3 s opening sequence in parallel with loading, so it can't finish faster than that on first visit.
- Rate limiting is per server instance (best effort); use Upstash/Redis for strict limits.
