# رهام AI

Static Persian site for GitHub Pages: `index.html`, `assets/demo.mp4` (shared lesson sample), and `assets/product-tour.mp4` (kept for the sign-in still). Styles and script live in `index.html`. Headings use Mikhak and body/UI text uses Estedad; both OFL-1.1 variable WOFF2 files are bundled in `assets/fonts/` for offline PWA use. The landing hero shows a local studio product photo (`assets/hero-studio.webp`) in a navy `#0c1424` card, with a sliding selector for product photography, captions, and shop systems. Sign-in and sign-up share one `#0c1424` card with a sliding switch.

Roham AI is the Persian workspace and academy for online shops and page admins: captions, Reels, DMs, product photography, and shop systems. Progress, XP, streaks, daily missions, and badges stay in `localStorage`.

`manifest.webmanifest`, `sw.js`, and the prism icons make the site installable. Paths are relative so GitHub Pages can serve them from `/rohamai/`. Product-photo prompt images live in `assets/explore/`, text-prompt category covers live in `assets/prompts/`, and blog covers live in `assets/blog/`; all are cached with the app shell.

Sections change with the URL hash (`#home`, `#chat`, `#image`, `#code`, `#assistant`, `#blogs`, `#plans`, `#admin`). That does not reload the page. The canvas stays a calm `#050914` field with a faint line motif.

On a phone, a floating pill dock sits above the bottom edge for خانه، دوره‌ها، گفتگو، پرامپت‌ها، and پروفایل. Laptop navigation stays in the header and the side column. On a laptop, a small button at the top of that side column collapses it to a slim icon rail; the choice is kept in `localStorage`.

The landing header is open on a laptop: خانه، دوره‌ها، ۳ قدم، قیمت‌ها، پرسش‌ها، and وبلاگ sit in a horizontal bar, with the theme button and هدیه‌ی ما به شما. On a phone that bar collapses to the three-line menu, which opens the same landing sheet.

## Preview

Open the commit on htmlpreview (no merge):

`https://htmlpreview.github.io/?https://github.com/rohamai/rohamai/blob/<commit>/index.html`

Or raw.githack, then choose **Open the page**:

`https://rawcdn.githack.com/rohamai/rohamai/<commit>/index.html`

The file also opens on its own if you download it. Password checks use Web Crypto on HTTPS and a built-in SHA-256 when that API is unavailable.

After merge to `main`, GitHub Pages serves https://rohamai.github.io/rohamai/.

## Admin

- Email: `admin@rohamai.ir`
- The password is not in this repository.
- Login hashes the typed password with SHA-256 and compares it to `7d270829027c27ebd3e6ae1e81e8ffc37d13fd5ac31466612522159db01cda51`.

The dashboard lists name, email, phone, plan, and signup date, with search, a total count, delete, and logout.

## Accounts

Accounts live in `localStorage` under `roham_users`. Passwords are stored only as SHA-256 hex. The block marked as the data layer inside `index.html` is what a later Firebase or Supabase backend should replace.

The admin list only shows people who registered in this same browser, until a backend is added.

فهرست کاربران در پنل مدیریت فقط کسانی را نشان می‌دهد که در همین مرورگر ثبت‌نام کرده‌اند، تا وقتی یک بک‌اند (مثل Firebase یا Supabase) اضافه شود.
