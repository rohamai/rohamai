function hex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  const buf = await crypto.subtle.digest('SHA-256', data);
  return hex(new Uint8Array(buf));
}

export function timingSafeEqual(a, b) {
  const aa = String(a);
  const bb = String(b);
  const len = Math.max(aa.length, bb.length);
  let out = aa.length ^ bb.length;
  for (let i = 0; i < len; i += 1) out |= (aa.charCodeAt(i) || 0) ^ (bb.charCodeAt(i) || 0);
  return out === 0;
}

export async function hashPassword(password, iterations = 20000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, 256);
  return { salt: hex(salt), hash: hex(new Uint8Array(bits)), iterations };
}

export async function verifyPassword(password, stored) {
  if (!stored?.salt || !stored?.hash || !stored?.iterations) return false;
  const salt = fromHex(stored.salt);
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: stored.iterations, hash: 'SHA-256' },
    material,
    256,
  );
  return timingSafeEqual(hex(new Uint8Array(bits)), stored.hash);
}

export function randomId() {
  return crypto.randomUUID();
}

export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return hex(bytes);
}

/** Owner gate. The password itself is never stored or written. */
export const OWNER_EMAIL = 'hannelmafakheri@gmail.com';
export const OWNER_SHA256 = 'ed24f6c500a46f303d6579ae9dc2cbefab911657bc320d7c4c83384cff76ae1a';

export function isOwnerEmail(value) {
  return String(value || '').trim().toLowerCase() === OWNER_EMAIL;
}

export async function ownerPasswordMatches(password) {
  const digest = await sha256Hex(password);
  return timingSafeEqual(digest, OWNER_SHA256);
}
