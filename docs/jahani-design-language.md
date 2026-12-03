# What jahanicoaching.ir actually looks like (studied live, 3 Dec 2026)

This is a design-language brief, not a license to copy their code, images, Dana font files, or brand. Do not download or vendor their proprietary Dana font. Use self-hosted Vazirmatn (or another freely licensed Persian family) as the primary face.

## The gap in the current Roham site
Roham currently looks like a generic "AI SaaS" page with heavy frosted-glass cards. Jahani does not. Jahani is a quiet, product-grade Persian app + landing: a real design system, huge but disciplined display type, one accent color, modest radii, short precise motion, and a sales page built around one job.

If a screenshot of Roham and a screenshot of Jahani were put side by side, typography, spacing, header, hero, cards, and buttons should feel like the same craft — only the colors, name, and subject change.

## Token system (map these roles onto Roham palettes; do not keep Jahani's blue)

Jahani dark (for structure only):
- bg #0B1220, surface #141C2C, container #1E2839, outline #283347
- text #F5F5F7, muted #98A2B3
- primary #0A84FF, on-primary #FFF
- success #7DD3A8, warning #E8C27A, error #FF453A
- glass is subtle: color-mix(bg 86%, transparent), not a blurry glassmorphism theme
- a very soft primary glow (night 12%, day 6%) only at the top of a few modules

Roham must keep the owner's palettes:
- Dark: bg #131B2B, surface #2F4A63, accent #5B91A3, text #CFEAE0
- Light: bg #D9F9DF, sky #AEE2FD, lavenders #B5BAFF / #9FA1FF, ink #131B2B
Build the same token roles (--c-bg, --c-surface, --c-surface-2, --c-border, --c-text, --c-text-2, --c-accent, --c-on-accent, --c-glass, --s-1.., --fs-*, --r-*, --fw-*, motion durations) from those hexes.

## Type
- Family: a high-quality Persian font, 400 / 500 / 700 / 800, Persian-style digits where possible
- Display (hero only): clamp(2.75rem, 1.5rem + 5.6vw, 6rem), weight 800, line-height ~1.15, text-wrap: balance
- H1: clamp(2.125rem, 1.4rem + 3.2vw, 3.75rem)
- H2: clamp(1.625rem, 1.2rem + 1.6vw, 2.5rem)
- H3: 1.375rem
- Lead: clamp(1.125rem, 1rem + 0.6vw, 1.5rem)
- Body: 1.0625rem (17px), line-height 1.75
- sm 0.9375rem, xs 0.875rem
- antialiased
- Display is large on purpose; body and UI chrome stay normal. Do not make every heading a poster, and do not shrink the hero to a timid title.

## Space, radius, components
- 4px grid: 4 8 12 16 20 24 ...
- Radii are modest: 6 / 8 / 10 / 12, a slightly larger module radius around 18. Not huge "soft UI" bubbles.
- Buttons: pill-ish but tight (radius ~8). Primary is solid accent with white/on-accent text. Large CTA height 52px, font-size body, weight 700. Press scale 0.99. One primary button per view.
- Header: slim bar, brand mark ~36px, compact nav, one pill CTA (login/signup).
- Hero: two columns on desktop — big display title, one lead, one primary button; on the other side a realistic product "film" or UI mock, not a decorative orb or generic glass blob. Stacks on mobile.
- Cards/modules sit on quiet surfaces with a thin outline and at most a faint top glow. Avoid heavy backdrop-filter frosting on every card.
- Icons: thin stroke (~1.8), 20px, consistent.

## Motion
- 150–250ms, ease cubic-bezier(0.22, 1, 0.36, 1)
- Stagger 40ms, distance 8–12px, optional 2–3px blur on enter
- Page/panel transitions short; honor prefers-reduced-motion
- Skeleton boot on first paint (header + hero placeholders), then the real page

## Landing structure (same bones as Jahani and saas-from-zero, Roham content)
1. Slim header
2. Hero in ~5 seconds: what it is, who it is for (ages 15–20), the result, one button «درس اول را رایگان ببین»
3. Three pains
4. How it works in 3 steps + a realistic product mock (course/lesson, not swimming)
5. Features as benefits
6. Pricing (free / 249,000 one course / student 199,000 mo or 1,290,000 yr)
7. FAQ
8. Final CTA
9. Footer without fake address, phone, or Enamad
No invented testimonials.

Approved hero: «هوش مصنوعی را از درس اول تا ساختن با دستیار، همین‌جا یاد بگیر.»

## App chrome
After login, the in-app UI should feel like the same system as the landing (shared tokens, type, buttons, radii, motion), with a clear side nav on desktop and a bottom nav or sheet on mobile. Every button works, including login (email or phone). No full page reloads.

## What not to do
- Do not clone Jahani's swimming copy, logo, screenshots, JS, or Dana font files
- Do not keep a generic purple/glass "AI startup" look
- Do not ignore the owner's palettes
- Do not run pentest, exploit, or offensive security skills from the zip
