/**
 * Roham AI data layer.
 *
 * This is the only module that reads or writes accounts. The UI calls these
 * functions and never touches localStorage itself, so a later backend
 * (Firebase, Supabase, or similar) can replace this file without a redesign.
 *
 * What is stored today:
 *   localStorage["roham_users"] — accounts created in THIS browser only.
 *   Each password is a SHA-256 hex digest. Plaintext passwords are not stored.
 *
 * What a backend should take over later:
 *   listUsers, registerUser, verifyPassword, setPassword, updateUser, deleteUser.
 *   The server should hash passwords with Argon2 or bcrypt. SHA-256 here only
 *   keeps the static demo from writing raw passwords to disk, and it matches
 *   the admin check below.
 *
 * The admin password is not stored. Login hashes what was typed (Web Crypto)
 * and compares it with ADMIN_PASSWORD_SHA256.
 */

export const ADMIN_EMAIL = "admin@rohamai.ir";

const ADMIN_PASSWORD_SHA256 =
  "7d270829027c27ebd3e6ae1e81e8ffc37d13fd5ac31466612522159db01cda51";

const STORAGE_KEY = "roham_users";

let cache = [];

export async function sha256Hex(value) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("NO_CRYPTO");
  }
  const bytes = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistCache() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    return true;
  } catch {
    return false;
  }
}

function publicView(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    plan: user.plan,
    createdAt: user.createdAt,
  };
}

function findInternal(email) {
  const key = String(email || "").trim().toLowerCase();
  if (!key) return null;
  return cache.find((user) => user.email.toLowerCase() === key) || null;
}

function safeEqual(a, b) {
  const left = String(a);
  const right = String(b);
  const length = Math.max(left.length, right.length);
  let diff = left.length === right.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) {
    diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export async function initStore() {
  const raw = readRaw();
  const map = new Map();

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const email = String(item.email || "").trim();
    const key = email.toLowerCase();
    if (key === ADMIN_EMAIL) continue;

    const name = String(item.name || "").trim();
    if (!email && !name) continue;

    const dedupeKey = key || `id:${item.id || name}`;
    const prev = map.get(dedupeKey);
    let passwordHash = "";
    if (typeof item.passwordHash === "string" && item.passwordHash) {
      passwordHash = item.passwordHash;
    } else if (prev?.passwordHash) {
      passwordHash = prev.passwordHash;
    }
    if (typeof item.password === "string" && item.password) {
      passwordHash = await sha256Hex(item.password);
    }

    map.set(dedupeKey, {
      id: String(item.id || prev?.id || uid()),
      name: name || prev?.name || "بدون نام",
      email: email || prev?.email || "",
      phone: String(item.phone || prev?.phone || "").trim(),
      plan: String(item.plan || prev?.plan || "رایگان"),
      createdAt: String(item.createdAt || prev?.createdAt || ""),
      passwordHash,
    });
  }

  cache = [...map.values()];
  persistCache();
}

export function listUsers() {
  return cache
    .map(publicView)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function findUser(email) {
  const user = findInternal(email);
  if (!user) return null;
  return { ...publicView(user), hasPassword: Boolean(user.passwordHash) };
}

export async function verifyPassword(email, password) {
  const user = findInternal(email);
  const hash = await sha256Hex(password);
  const expected = user?.passwordHash || ADMIN_PASSWORD_SHA256;
  return Boolean(user?.passwordHash) && safeEqual(hash, expected);
}

export async function verifyAdminPassword(password) {
  const hash = await sha256Hex(password);
  return safeEqual(hash, ADMIN_PASSWORD_SHA256);
}

export async function registerUser({ name, email, phone, password }) {
  const cleanEmail = String(email || "").trim();
  const key = cleanEmail.toLowerCase();
  if (!cleanEmail || key === ADMIN_EMAIL) return { ok: false, error: "reserved" };
  if (cache.some((user) => user.email.toLowerCase() === key)) {
    return { ok: false, error: "exists" };
  }

  const user = {
    id: uid(),
    name: String(name || "").trim(),
    email: cleanEmail,
    phone: String(phone || "").trim(),
    plan: "رایگان",
    createdAt: new Date().toISOString(),
    passwordHash: await sha256Hex(password),
  };
  cache.push(user);
  if (!persistCache()) {
    cache.pop();
    return { ok: false, error: "storage" };
  }
  return { ok: true, user: publicView(user) };
}

export async function setPassword(email, password) {
  const user = findInternal(email);
  if (!user) return false;
  const previous = user.passwordHash;
  user.passwordHash = await sha256Hex(password);
  delete user.password;
  if (!persistCache()) {
    user.passwordHash = previous;
    return false;
  }
  return true;
}

export function updateUser(email, patch) {
  const user = findInternal(email);
  if (!user) return null;
  const previous = { name: user.name, phone: user.phone };
  if (patch.name && String(patch.name).trim()) user.name = String(patch.name).trim();
  if (patch.phone && String(patch.phone).trim()) user.phone = String(patch.phone).trim();
  if (!persistCache()) {
    user.name = previous.name;
    user.phone = previous.phone;
    return null;
  }
  return publicView(user);
}

export function deleteUser(id) {
  const previous = cache;
  cache = cache.filter((user) => user.id !== id);
  if (cache.length === previous.length) return { ok: false, removed: false };
  if (!persistCache()) {
    cache = previous;
    return { ok: false, removed: false };
  }
  return { ok: true, removed: true };
}
