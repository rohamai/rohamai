# رهام AI

Static Persian site for GitHub Pages: `index.html` plus `assets/roham-mascot-loop.mp4`. Styles, script, and Vazirmatn live in `index.html`. The landing hero (`#hero-visual`) and the sign-in mark play that looping mascot. If a preview host cannot load the relative video, the page falls back to a jsDelivr, githack, or GitHub raw URL for this branch. Vazirmatn is the free stand-in for Dana / IRANYekan (SIL Open Font License, `Vazirmatn-OFL.txt`).

Sections change with the URL hash (`#home`, `#chat`, `#image`, `#code`, `#assistant`, `#blogs`, `#plans`, `#admin`). That does not reload the page, so the aura and dot-field background keep running.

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
