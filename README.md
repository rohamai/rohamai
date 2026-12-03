# رهام AI

Static Persian site for GitHub Pages. Styles, script, and Vazirmatn live in `index.html`. The landing hero is a product mockup of the assistant (chat, image, code), not a video. Course lessons play the short clips in `assets/lesson-*.mp4`. Vazirmatn is the free stand-in for Dana / IRANYekan (SIL Open Font License, `Vazirmatn-OFL.txt`).

Courses are freemium in this browser: free lessons play for a guest, some lessons unlock after sign-up, and the rest unlock on the پریمیوم or حرفه‌ای plan. Progress is stored in `localStorage` under `roham_lesson_progress`.

Sections change with the URL hash (`#home`, `#chat`, `#image`, `#code`, `#assistant`, `#blogs`, `#plans`, `#admin`). That does not reload the page, so the aura and dot-field background keep running.

## Preview

Open the commit on htmlpreview (no merge):

`https://htmlpreview.github.io/?https://github.com/rohamai/rohamai/blob/<commit>/index.html`

Or raw.githack, then choose **Open the page**:

`https://rawcdn.githack.com/rohamai/rohamai/<commit>/index.html`

The file also opens on its own if you download it. Password checks use Web Crypto on HTTPS and a built-in SHA-256 when that API is unavailable.

After merge to `main`, GitHub Pages serves https://rohamai.github.io/rohamai/.

## Admin

- Email: `hannelmafakheri@gmail.com` (compared without regard to case)
- The password is not in this repository.
- Login hashes the typed password with SHA-256 and compares it to `ed24f6c500a46f303d6579ae9dc2cbefab911657bc320d7c4c83384cff76ae1a`. An admin can override that hash in `localStorage` under `roham_admin_hash`.

The dashboard lists name, email, phone, plan, and signup date, with search, a total count, delete, and logout.

## Accounts

Accounts live in `localStorage` under `roham_users`. Passwords are stored only as SHA-256 hex. The block marked as the data layer inside `index.html` is what a later Firebase or Supabase backend should replace.

The admin list only shows people who registered in this same browser, until a backend is added.

فهرست کاربران در پنل مدیریت فقط کسانی را نشان می‌دهد که در همین مرورگر ثبت‌نام کرده‌اند، تا وقتی یک بک‌اند (مثل Firebase یا Supabase) اضافه شود.
