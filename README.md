# رهام AI

Static Persian site for GitHub Pages. Styles and script live in `index.html`. Headings use Mikhak and body/UI text uses Estedad; both OFL-1.1 variable WOFF2 files are bundled in `assets/fonts/` for offline PWA use.

Roham AI is a clear two-surface workspace for online shops and page admins:

1. **Landing** — hero, three learning tracks, two plans, FAQ.
2. **App** — four labeled tabs: خانه، دوره‌ها، پرامپت‌ها، حساب من.

The default look is an ultra-minimal white canvas with a whisper-subtle 28px dot grid, a floating pill header, and a dark-mode toggle. On phones, a floating Instagram-style pill dock sits above the bottom edge. Paths are relative so GitHub Pages can serve them from `/rohamai/`. Product-photo prompt images live in `assets/explore/` and text-prompt covers live in `assets/prompts/`.

`manifest.webmanifest`, `sw.js`, and the prism icons make the site installable.

## Preview

Open the commit on htmlpreview (no merge):

`https://htmlpreview.github.io/?https://github.com/rohamai/rohamai/blob/<commit>/index.html`

Or raw.githack, then choose **Open the page**:

`https://rawcdn.githack.com/rohamai/rohamai/<commit>/index.html`

The file also opens on its own if you download it. Password checks use Web Crypto on HTTPS and a built-in SHA-256 when that API is unavailable.

After merge to `main`, GitHub Pages serves https://rohamai.github.io/rohamai/.

## Admin

Admin login uses the email and SHA-256 hash stored in `index.html`. The password itself is not in this repository.

## Accounts

Accounts live in `localStorage` under `roham_users`. Passwords are stored only as SHA-256 hex. Lesson progress is stored in `localStorage`.
