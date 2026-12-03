# رهام AI

Persian, right-to-left site for [رهام AI](https://rohamai.github.io/rohamai/). It is a static GitHub Pages site: `index.html`, `css/styles.css`, and `js/`. No build step.

Vazirmatn (the variable font in this repo, SIL Open Font License) is the UI typeface.

## Preview without merging

Pages move with the URL hash (`#home`, `#ai`, `#blogs`, `#plans`, `#admin`). That does not reload the document, so the animated background layer stays mounted.

Open the site over **HTTPS**. Login uses Web Crypto (`crypto.subtle`), which browsers block on `file://`.

A pull request can be previewed from the branch commit, for example:

`https://rawcdn.githack.com/rohamai/rohamai/<commit>/index.html`

After merge, GitHub Pages serves the site at https://rohamai.github.io/rohamai/.

## Admin sign-in

Use the same login modal as everyone else.

- Email: `admin@rohamai.ir`
- The password is **not** in this repository.
- The typed password is hashed with SHA-256 and compared to `7d270829027c27ebd3e6ae1e81e8ffc37d13fd5ac31466612522159db01cda51`.

A matching admin login opens the dashboard in place: registered users (name, email, phone, plan, signup date), search, total count, delete, and logout.

## Data layer

`js/store.js` is the only module that stores accounts. Today it uses `localStorage` key `roham_users` in the visitor's browser. Passwords are stored only as SHA-256 hex digests.

Replace that module with Firebase, Supabase, or another backend later. Keep the same function names (`listUsers`, `registerUser`, `verifyPassword`, `setPassword`, `updateUser`, `deleteUser`) and the pages can stay as they are. A real backend should hash passwords with Argon2 or bcrypt on the server; SHA-256 here only avoids plaintext in the browser.

The admin user list only shows people who registered in this same browser, until a backend is added.

فهرست کاربران در پنل مدیریت فقط کسانی را نشان می‌دهد که در همین مرورگر ثبت‌نام کرده‌اند، تا وقتی یک بک‌اند (مثل Firebase یا Supabase) اضافه شود.

## What stayed

Dashboard, assistant, six blog posts, three plans, the feature chart, theme toggle, login / sign-up, and logout. The creator is 15 (سن سازنده: ۱۵ سال). Round-the-clock access is labeled on its own (دسترسی شبانه‌روزی: ۲۴/۷), not as the caption of that age.
