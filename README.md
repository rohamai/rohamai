# رهام AI

Static Persian site for GitHub Pages. Styles, script, and Vazirmatn live in `index.html`. The landing is a sales page for an educational AI course aimed at ages 15 to 20. Dark theme uses navy `#131B2B`, `#2F4A63`, `#5B91A3`, and mint text `#CFEAE0`. Light theme uses `#D9F9DF`, `#AEE2FD`, `#B5BAFF`, and `#9FA1FF`, with navy ink for text. The choice is stored in this browser. Lesson clips are `assets/lesson-*.mp4`. Vazirmatn is the free stand-in for Dana / IRANYekan (SIL Open Font License, `Vazirmatn-OFL.txt`).

The free plan plays the first lesson of each course and caps the assistant at 10 chats and 2 images per month. «یک دوره» is 249,000 toman for lifetime access to that course. «دانش‌آموزی» is 199,000 toman per month or 1,290,000 per year, with all courses and a higher cap (100 chats and 40 images). There is no payment gateway. A plan request shows card-to-card instructions without a published card number, then an activation code. Phone signup shows a demo code on the page and does not send an SMS. Accounts stay in this browser until a server exists. Legal pages are labeled drafts.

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

The dashboard lists name, email, phone, plan, and signup date, with search, a total count, activation, an activation code, delete, and logout.

## Accounts

Accounts live in `localStorage` under `roham_users`. Passwords are stored only as SHA-256 hex. The block marked as the data layer inside `index.html` is what a later Firebase or Supabase backend should replace.

The admin list only shows people who registered in this same browser, until a backend is added.

فهرست کاربران در پنل مدیریت فقط کسانی را نشان می‌دهد که در همین مرورگر ثبت‌نام کرده‌اند، تا وقتی یک بک‌اند (مثل Firebase یا Supabase) اضافه شود.
