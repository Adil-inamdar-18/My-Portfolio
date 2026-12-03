# Beyond Reality — Cinematic Developer Portfolio

Complete Next.js 15 (App Router) frontend. Reality × Anime × Cinema scroll journey, 6 scenes.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Node 18.18+ chahiye.

## Content edit karna

Sirf `data/portfolio.ts` edit karo. Isme Adil Amjadkhan Inamdar ke resume ka data pre-filled hai (summary, education, skills, 2 experiences, 5 projects, certifications, contact + links). Project screenshots/videos `public/` mein rakho aur us project mein `image` / `video` path add karo.

## Backend se connect karna

`app/page.tsx` mein `portfolio` ki jagah apni API se data fetch karke same `CinematicData` shape mein pass karo (shape: `components/cinematic/types.ts`).

## Customise

Detailed notes: `CINEMATIC_NOTES.md` (palettes, particle counts, audio, performance tiers, reduced-motion).

## Upgrade v2

See `UPGRADE_NOTES.md` (what changed, contact-form setup, and what is NOT yet verified).

## Status

Is package ka syntax check aur scroll-logic test hua hai, lekin `npm install` / `next build` / browser mein run nahi hua (sandbox mein network off tha). Pehli run par `npm run typecheck` chalao aur koi error ya visual issue ho to bata do.
