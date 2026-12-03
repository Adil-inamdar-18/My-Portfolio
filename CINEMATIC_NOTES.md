# BEYOND REALITY — Cinematic Portfolio (drop-in package)

Yeh tumhare **existing Next.js portfolio ke andar daalne wala** package hai. Isme sirf presentation layer hai:
backend, API routes, admin dashboard — kuch bhi touch nahi hota. Data tumhara existing backend deta hai, yeh component sirf use render karta hai.

## 1. Install

Sirf do dependencies chahiye (agar pehle se hain to skip):

```bash
npm i gsap lenis
```

- `lenis` ka naya package name use kiya hai (`import Lenis from 'lenis'`). Agar tumhare project mein purana `@studio-freight/lenis` hai, to `CinematicProvider.tsx` mein import line badal do.
- Next.js 13+ (App Router) assume kiya hai. Pages Router mein bhi chalega: `CinematicPortfolio` ko normal component ki tarah import karo.
- `framer-motion` aur React Three Fiber **jaan-bujhkar use nahi kiye** (neeche "Design decisions" dekho).

## 2. Files copy karo

```
components/cinematic/   ->  <your-project>/components/cinematic/
styles/cinematic.css    ->  <your-project>/styles/cinematic.css
```

(Agar tumhare project mein `src/` folder hai to `src/components/cinematic/` mein daalo.)

## 3. Page mein lagao

`examples/page.tsx` dekho. Short version:

```tsx
// app/page.tsx  (server component)
import '@/styles/cinematic.css';
import { CinematicPortfolio, type CinematicData } from '@/components/cinematic';

export default async function Home() {
  // ⚠️ Apne existing fetch / DB calls yahin use karo (jo abhi tumhari site mein hain)
  const data: CinematicData = await getPortfolioData();
  return <CinematicPortfolio data={data} />;
}
```

`CinematicData` ka shape `components/cinematic/types.ts` mein hai. Sab fields optional hain (sirf `name` required) — jo field nahi doge woh section ya block render hi nahi hoga. **Kuch bhi invent nahi hota.**

| Scene | Data field |
|---|---|
| 01 Awakening | `name`, `role`, `intro` |
| 02 Journey | `education[]` (title, subtitle, period, description, image) |
| 03 Storm | `skills[]` (string ya `{name, category}`) |
| 04 Creations | `projects[]` (title, description, image, video, tech[], github, live) |
| 05 Escape | `experience[]`, `achievements[]` |
| 06 Final Horizon | `contact.email`, `contact.phone`, `contact.socials[]` (+ credits sab data se) |

### Backend data ko map karna
Tumhare actual field names mujhe nahi pata, isliye ek adapter likho jo tumhari API ka response `CinematicData` mein badle. Example (field names apne hisaab se badlo):

```ts
function toCinematic(api: any): CinematicData {
  return {
    name: api.profile.name,
    role: api.profile.title,
    intro: api.profile.bio,
    education: api.education.map((e: any) => ({ title: e.degree, subtitle: e.institute, period: e.years })),
    skills: api.skills.map((s: any) => ({ name: s.name, category: s.category })),
    projects: api.projects.map((p: any) => ({
      title: p.title, description: p.description, image: p.image, tech: p.techStack,
      github: p.githubUrl, live: p.liveUrl,
    })),
    experience: api.experience.map((x: any) => ({ title: x.role, org: x.company, period: x.duration, description: x.summary })),
    contact: { email: api.contact.email, socials: api.socials.map((s: any) => ({ label: s.name, url: s.url })) },
  };
}
```

## 4. Admin dashboard safe rakhne ke liye
- CSS sirf `.cin-*` classes pe hai, global elements ko style nahi karta (sirf `html.lenis` ke 4 standard rules jo Lenis maangta hai).
- `CinematicProvider` sirf is page ke andar Lenis chalata hai. Admin routes par ise render hi mat karo (alag layout rakho).

## 5. Kaise kaam karta hai
- **Ek hi "world"** (`world.ts`): scroll position → palette interpolate hota hai (sunrise → day → storm → studio → sunset → night). Sky, mountains, clouds, ocean, rain, stars, audio sab isi se chalte hain, isliye transitions kabhi "random" nahi lagte.
- Har scene apni GSAP timeline/ScrollTrigger `gsap.context` ke andar banata hai → unmount / resize / reduced-motion toggle par sab **auto cleanup**.
- **AMV effects:** Lenis velocity se skew + motion-blur (Storm skills, project cards), lightning par flash + camera shake, storm entry par impact flash, velocity zoom headings, clip-path mask reveals, speed-ramped Lenis easing.
- **Pinning:** sirf desktop par Scene 05 ka horizontal rail pin hota hai. Baaki sab normal scroll (sticky CSS) — navigation kabhi block nahi hota.
- **Audio (optional, default off):** `audioSrc="/ambient.mp3"` do to tumhara track, warna built-in synthesized drone + rain jo storm ke saath badhta hai. Beat ka pulse sun glow ko chalata hai.

## 6. Performance & responsive
| Tier | Rule | Behaviour |
|---|---|---|
| desktop | width ≥ 1100 & ≥ 5 cores & > 4GB RAM | 7 clouds, 460 rain drops, 240 stars, 3D tilt cards, pinned rail |
| tablet | < 1100px ya weak device | 5 clouds, 240 rain, vertical stack, no tilt |
| mobile | < 768px | 3 clouds, 120 rain, no grain/flares, no skew |
| reduced-motion | `prefers-reduced-motion` | no Lenis, no pin, no rain/dust/lightning (flash bhi nahi), static stars, sab content visible |

- Canvas DPR cap (1.5 desktop / 1 baaki), canvas `next/dynamic` se lazy-load, project videos sirf viewport mein aate hi load + play (`preload="none"`), lightning max ~1 flash / 3.5s (photosensitivity safe).
- Horizontal overflow `overflow-x: clip` se band.

## 7. Customise
- Colors / mood: `components/cinematic/world.ts` → `PALETTES`.
- Mountains ka shape: `SkyWorld.tsx` → `ridge(seed, ...)` ka seed badlo.
- Storm intensity: `FXCanvas.tsx` → `COUNTS` aur lightning interval.
- Real photos / video backgrounds chahiye to `SkyWorld.tsx` mein ek `<picture>` layer `.cin-sky-bg` ke upar add kar sakte ho (WebP/AVIF). Abhi sab environment procedural (SVG + CSS + canvas) hai — koi heavy asset nahi.

## 8. Design decisions (honest notes)
- **R3F / Three.js nahi:** tumhari prompt mein "where useful" tha. Sky, mountains, clouds, rain, stars sab 2D canvas + CSS + SVG se banaye taaki bundle chhota rahe aur mobile par 60fps mile. Real 3D (e.g. volumetric clouds) chahiye to `SkyWorld` ke andar ek lazy `<Canvas>` layer add ki ja sakti hai — structure uske liye ready hai.
- **Framer Motion nahi:** hover/tilt GSAP `quickTo` se ho raha hai, ek aur animation library ka bundle bachane ke liye.
- **Environment "realistic" kitna hai:** procedural art style anime-poster jaisa hai, photoreal nahi. Photoreal footage ke liye tumhe apni licensed images/videos deni hongi.

## 9. Testing status — padh lo
Is sandbox mein tumhara project, `gsap` aur `lenis` packages (network off) aur browser nahi tha, isliye:
- ✅ Saari `.ts/.tsx` files ka syntax check (esbuild) pass.
- ✅ `world.ts` / `types.ts` strict TypeScript check pass + scroll → palette logic ka unit test pass.
- ⚠️ **Browser mein visually test nahi hua**, aur full TS type-check (React/GSAP types ke saath) tumhare project mein chalana hoga: `npx tsc --noEmit`. Pehli run par chhote type errors aa sakte hain (e.g. React 18 vs 19 ref types) — error bhej do, main fix kar dunga.
- Phase-wise review ke liye: pehle sirf `Awakening` + `SkyWorld` + `FXCanvas` lagake dekho, phir baaki scenes enable karo (`CinematicPortfolio.tsx` mein comment/uncomment).
