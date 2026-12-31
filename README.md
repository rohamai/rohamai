# رهام AI

Static Persian site for GitHub Pages: `index.html`, `assets/demo.mp4` (shared lesson sample), and `assets/product-tour.mp4` (landing walkthrough). Styles, script, and Vazirmatn live in `index.html`. The landing hero plays that product tour. Sign-in uses a still of the same page. Vazirmatn is the free stand-in for Dana / IRANYekan (SIL Open Font License, `Vazirmatn-OFL.txt`).

`manifest.webmanifest`, `sw.js`, and the `ر` icons make the site installable. Paths are relative so GitHub Pages can serve them from `/rohamai/`. Explore prompt photos live in `assets/explore/` and are cached with the app shell.

Sections change with the URL hash (`#home`, `#chat`, `#image`, `#code`, `#assistant`, `#blogs`, `#plans`, `#admin`). That does not reload the page, so the aura and dot-field background keep running.

On a phone, a floating pill dock sits above the bottom edge for خانه، دوره‌ها، گفتگو، تصویر، and پروفایل. Laptop navigation stays in the header and the side column.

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
