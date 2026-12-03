import {
  ADMIN_EMAIL,
  initStore,
  listUsers,
  findUser,
  verifyPassword,
  verifyAdminPassword,
  registerUser,
  setPassword,
  updateUser,
  deleteUser,
} from "./store.js";

const PAGES = ["home", "ai", "blogs", "plans", "admin"];
const TITLES = {
  home: "داشبورد هوشمند",
  ai: "دستیار هوش مصنوعی",
  blogs: "وبلاگ‌ها",
  plans: "دوره‌ها و قیمت‌ها",
  admin: "پنل مدیریت",
};
const SESSION_KEY = "roham_session";
const fa = new Intl.NumberFormat("fa-IR");

let session = null;
let busy = false;
let activePage = null;
let chatToken = 0;
let pendingDelete = null;

const $ = (id) => document.getElementById(id);

function pageFromHash() {
  const id = (location.hash || "#home").slice(1);
  return PAGES.includes(id) ? id : "home";
}

function syncLock() {
  const navOpen = $("nav").classList.contains("is-open");
  const modalOpen = !$("modal").hidden;
  document.body.classList.toggle("lock", navOpen || modalOpen);
}

function closeNav() {
  $("nav").classList.remove("is-open");
  $("menu").setAttribute("aria-expanded", "false");
  syncLock();
}

function menu() {
  const open = $("nav").classList.toggle("is-open");
  $("menu").setAttribute("aria-expanded", open ? "true" : "false");
  syncLock();
}

function showPage(id) {
  if (!PAGES.includes(id)) id = "home";
  const changed = activePage !== null && activePage !== id;
  document.querySelectorAll(".view").forEach((section) => {
    const on = section.dataset.page === id;
    section.hidden = !on;
    section.classList.toggle("is-active", on);
  });
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const on = link.dataset.nav === id;
    link.classList.toggle("is-active", on);
    if (on) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.title = `رهام AI — ${TITLES[id]}`;
  activePage = id;
  closeNav();
  if (id === "admin") renderAdmin();
  window.scrollTo(0, 0);
  if (changed) {
    const heading = document.querySelector(`[data-page="${id}"] h1`);
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
}

function go(id) {
  if (!PAGES.includes(id)) id = "home";
  const next = `#${id}`;
  if ((location.hash || "#home") !== next) {
    history.pushState({ page: id }, "", next);
  }
  showPage(id);
}

function page(id) {
  go(id);
}

function persistSession() {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* session still lives in memory for this page */
  }
}

function asSession(user, role) {
  return {
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    plan: user.plan || "رایگان",
    role,
  };
}

function paintSession() {
  $("status").textContent = session ? session.name : "مهمان";
  $("open-login").hidden = Boolean(session);
  $("logout").hidden = !session;
  if (activePage === "admin") renderAdmin();
}

function restoreSession() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (raw && raw.email && (raw.role === "admin" || raw.role === "user")) {
      session = {
        name: String(raw.name || ""),
        email: String(raw.email),
        phone: String(raw.phone || ""),
        plan: String(raw.plan || ""),
        role: raw.role,
      };
    }
  } catch {
    session = null;
  }
  paintSession();
}

function theme() {
  document.documentElement.classList.toggle("light");
  const mode = document.documentElement.classList.contains("light") ? "light" : "dark";
  try {
    localStorage.setItem("roham_theme", mode);
  } catch {
    /* theme still applies for this visit */
  }
}

function openLogin() {
  $("error").textContent = "";
  closeNav();
  $("modal").hidden = false;
  syncLock();
  $("name").focus();
}

function closeLogin() {
  $("modal").hidden = true;
  $("password").value = "";
  syncLock();
}

function setLoginBusy(on) {
  const button = $("login-submit");
  button.disabled = on;
  button.textContent = on ? "در حال بررسی…" : "ورود / ثبت‌نام";
}

async function login() {
  if (busy) return;
  const name = $("name").value.trim();
  const email = $("email").value.trim();
  const password = $("password").value;
  const phone = $("phone").value.trim();
  const error = $("error");
  error.textContent = "";

  if (!email || !password) {
    error.textContent = "ایمیل و رمز عبور را وارد کنید.";
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    error.textContent = "ایمیل معتبر نیست.";
    return;
  }

  busy = true;
  setLoginBusy(true);
  try {
    if (email.toLowerCase() === ADMIN_EMAIL) {
      const ok = await verifyAdminPassword(password);
      if (!ok) {
        error.textContent = "ایمیل یا رمز عبور نادرست است.";
        return;
      }
      session = {
        name: name || "مدیر رهام",
        email: ADMIN_EMAIL,
        phone,
        plan: "نامحدود",
        role: "admin",
      };
      persistSession();
      paintSession();
      closeLogin();
      go("admin");
      return;
    }

    const existing = findUser(email);
    if (existing) {
      if (existing.hasPassword) {
        const ok = await verifyPassword(email, password);
        if (!ok) {
          error.textContent = "ایمیل یا رمز عبور نادرست است.";
          return;
        }
      } else if (password.length < 6) {
        error.textContent = "رمز عبور باید حداقل ۶ نویسه باشد.";
        return;
      } else {
        const saved = await setPassword(email, password);
        if (!saved) {
          error.textContent = "ذخیره رمز در این مرورگر ممکن نشد.";
          return;
        }
      }
      if (name || phone) updateUser(email, { name, phone });
      const fresh = findUser(email);
      session = asSession(fresh, "user");
      persistSession();
      paintSession();
      closeLogin();
      return;
    }

    if (!name || !phone) {
      error.textContent = "برای ساخت حساب، نام و شماره موبایل را هم وارد کنید.";
      return;
    }
    if (password.length < 6) {
      error.textContent = "رمز عبور باید حداقل ۶ نویسه باشد.";
      return;
    }
    const created = await registerUser({ name, email, phone, password });
    if (!created.ok) {
      error.textContent = created.error === "storage"
        ? "ذخیره حساب در این مرورگر ممکن نشد."
        : "این ایمیل قبلاً ثبت شده است.";
      return;
    }
    session = asSession(created.user, "user");
    persistSession();
    paintSession();
    closeLogin();
  } catch {
    error.textContent = "بررسی رمز در این مرورگر ممکن نشد. صفحه را با HTTPS باز کنید.";
  } finally {
    busy = false;
    setLoginBusy(false);
  }
}

function logout() {
  session = null;
  pendingDelete = null;
  persistSession();
  paintSession();
  if (pageFromHash() === "admin") go("home");
}

function formatDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function countLabel(shown, total, query) {
  if (!total) return "۰ کاربر";
  if (query) return `${fa.format(shown)} از ${fa.format(total)}`;
  return `${fa.format(total)} کاربر`;
}

function emptyNote(text) {
  const note = document.createElement("p");
  note.className = "panel empty";
  note.textContent = text;
  return note;
}

function confirmDelete(id, button) {
  if (pendingDelete === id) {
    const result = deleteUser(id);
    pendingDelete = null;
    if (!result.ok) {
      $("admin-error").textContent = "حذف ذخیره نشد.";
      return;
    }
    $("admin-error").textContent = "";
    paintUsers();
    return;
  }
  pendingDelete = id;
  document.querySelectorAll(".person .btn.danger").forEach((other) => {
    other.textContent = "حذف";
    other.classList.remove("is-armed");
  });
  button.textContent = "حذف شود؟";
  button.classList.add("is-armed");
}

function personCard(user) {
  const card = document.createElement("article");
  card.className = "person panel";
  const fields = [
    ["نام", user.name],
    ["ایمیل", user.email, true],
    ["شماره", user.phone, true],
    ["اشتراک", user.plan],
    ["تاریخ ثبت‌نام", formatDate(user.createdAt)],
  ];
  fields.forEach(([label, value, latin]) => {
    const row = document.createElement("p");
    row.className = "meta";
    const caption = document.createElement("span");
    caption.textContent = label;
    const strong = document.createElement("b");
    strong.textContent = value || "—";
    if (latin) strong.className = "latin";
    row.append(caption, strong);
    card.append(row);
  });
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn danger";
  button.textContent = "حذف";
  button.addEventListener("click", () => confirmDelete(user.id, button));
  card.append(button);
  return card;
}

function paintUsers() {
  const all = listUsers();
  const query = ($("user-search").value || "").trim().toLowerCase();
  const shown = all.filter((user) => {
    const blob = [user.name, user.email, user.phone, user.plan].join(" ").toLowerCase();
    return blob.includes(query);
  });
  $("user-count").textContent = countLabel(shown.length, all.length, query);
  const box = $("users");
  box.replaceChildren();
  if (!all.length) {
    box.append(emptyNote("هنوز کاربری در این مرورگر ثبت‌نام نکرده است."));
    return;
  }
  if (!shown.length) {
    box.append(emptyNote("کاربری با این عبارت پیدا نشد."));
    return;
  }
  const head = document.createElement("div");
  head.className = "person-head";
  ["نام", "ایمیل", "شماره", "اشتراک", "تاریخ ثبت‌نام", ""].forEach((label) => {
    const span = document.createElement("span");
    span.textContent = label;
    head.append(span);
  });
  box.append(head);
  shown.forEach((user) => box.append(personCard(user)));
}

function renderAdmin() {
  const isAdmin = Boolean(session && session.role === "admin");
  $("admin-locked").hidden = isAdmin;
  $("admin-app").hidden = !isAdmin;
  const account = $("account");
  account.replaceChildren();
  if (!isAdmin) {
    account.textContent = "فقط مدیر می‌تواند کاربران را ببیند.";
    return;
  }
  account.append(`${session.name} | `);
  const email = document.createElement("bdi");
  email.className = "latin";
  email.textContent = session.email;
  account.append(email);
  paintUsers();
}

function addMessage(text, who, imageUrl) {
  const message = document.createElement("div");
  message.className = `msg ${who}`;
  message.textContent = text;
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "تصویر ساخته‌شده";
    message.append(image);
  }
  const log = $("log");
  log.append(message);
  log.scrollTop = log.scrollHeight;
}

function clearChat() {
  chatToken += 1;
  $("log").replaceChildren();
  addMessage("گفت‌وگو پاک شد.", "bot");
}

function send() {
  const input = $("message");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  addMessage(text, "user");
  const token = chatToken;
  let answer = "درخواست شما دریافت شد. پاسخ آماده می‌شود.";
  let imageUrl = "";
  if (text.includes("سلام")) answer = "سلام! من دستیار رهام هستم.";
  else if (text.includes("کد")) answer = "می‌توانم در HTML، CSS و JavaScript کمکتان کنم.";
  else if (text.includes("وبلاگ")) answer = "در بخش وبلاگ مطالب آموزشی کامل قرار دارد.";
  else if (/عکس|تصویر|بساز|بکش/.test(text)) {
    answer = "تصویر آماده شد:";
    imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(text)}?width=768&height=512&nologo=true`;
  }
  setTimeout(() => {
    if (token !== chatToken) return;
    addMessage(answer, "bot", imageUrl);
  }, 500);
}

function buy() {
  if (!session) openLogin();
  else alert("درگاه پرداخت در نسخه نمایشی است.");
}

function bind() {
  $("menu").addEventListener("click", menu);
  $("theme").addEventListener("click", theme);
  $("open-login").addEventListener("click", openLogin);
  $("close-login").addEventListener("click", closeLogin);
  $("logout").addEventListener("click", logout);
  $("admin-logout").addEventListener("click", logout);
  $("admin-login").addEventListener("click", openLogin);
  $("clear-chat").addEventListener("click", clearChat);
  $("login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    login();
  });
  $("chat-form").addEventListener("submit", (event) => {
    event.preventDefault();
    send();
  });
  $("modal").addEventListener("click", (event) => {
    if (event.target === $("modal")) closeLogin();
  });
  $("user-search").addEventListener("input", () => {
    pendingDelete = null;
    paintUsers();
  });
  ["name", "email", "password", "phone"].forEach((id) => {
    $(id).addEventListener("input", () => {
      $("error").textContent = "";
    });
  });
  document.querySelectorAll("[data-chip]").forEach((button) => {
    button.addEventListener("click", () => {
      $("message").value = button.dataset.chip;
      send();
    });
  });
  document.querySelectorAll("[data-buy]").forEach((button) => {
    button.addEventListener("click", buy);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLogin();
      closeNav();
    }
  });
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    if (!PAGES.includes(id)) return;
    event.preventDefault();
    go(id);
  });
  window.addEventListener("hashchange", () => showPage(pageFromHash()));
  window.addEventListener("popstate", () => showPage(pageFromHash()));
  const desktop = window.matchMedia("(min-width: 1080px)");
  desktop.addEventListener("change", closeNav);
}

await initStore();
bind();
restoreSession();
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (!location.hash) history.replaceState({ page: "home" }, "", "#home");
showPage(pageFromHash());
window.scrollTo(0, 0);

window.login = login;
window.logout = logout;
window.page = page;
window.theme = theme;
window.buy = buy;
window.send = send;
window.clearChat = clearChat;
window.openLogin = openLogin;
window.closeLogin = closeLogin;
window.menu = menu;
