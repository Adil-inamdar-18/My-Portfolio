# Fix notes (this pass)

Verified in real Chromium (SSR of the real components + real CSS, 16 viewports):
- Hero: 11/16 viewports had a collision/clipping/phantom-line problem -> 0/16.
- 24 declared margin/padding rules were silently zeroed by `.cin-root p/h1/h2/h3/ul` (specificity) -> 2 (both intentional).
- Primary `.cin-btn` contrast 1.25:1 -> 13.08:1 (`.cin-root a {color:inherit}` was winning).
- Desktop rail cards 250-422px tall -> equal 471px. Loader skipped pre-paint on repeat visits.
- Name: phantom empty line (NBSP inside a word box) fixed; last glyph no longer sheared; heading shadows no longer clipped into boxes.

NOT verifiable offline (gsap/lenis/next could not be installed): scroll animations, reverse scroll, TypeScript
type-check, `next build`. Please run `npm install && npm run build && npm run dev` and test scrolling up/down.
