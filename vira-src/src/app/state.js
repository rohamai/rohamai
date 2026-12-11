import { PREFIX } from '../lib/constants.js';

export const state = {
  session: null,
  user: null,
  role: null,
  ownerId: null,
  shops: [],
  shop: null,
  settings: null,
  digits: 'fa',
  products: [],
  items: [],
  usageCount: 0,
  memoryCount: 0,
  draftDms: 0,
};

export function key(name) {
  return `${PREFIX}${name}`;
}

export function readTheme() {
  const saved = localStorage.getItem(key('theme'));
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readPalette() {
  const query = new URLSearchParams((location.hash.split('?')[1]) || '');
  const fromHash = query.get('palette');
  if (fromHash === 'bronze' || fromHash === 'blue') return fromHash;
  return localStorage.getItem(key('palette')) === 'bronze' ? 'bronze' : 'blue';
}

export function applyPalette(name) {
  const palette = name === 'bronze' ? 'bronze' : 'blue';
  document.documentElement.setAttribute('data-palette', palette);
  localStorage.setItem(key('palette'), palette);
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#121212' : '#F7F5FC');
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(key('theme'), theme);
  applyPalette(readPalette());
}

export function toggleTheme() {
  applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}

export function readDigits() {
  return localStorage.getItem(key('digits')) === 'lat' ? 'lat' : 'fa';
}

export function applyDigits(mode) {
  state.digits = mode === 'lat' ? 'lat' : 'fa';
  document.documentElement.setAttribute('data-digits', state.digits);
  localStorage.setItem(key('digits'), state.digits);
}

export function sessionToken() {
  return localStorage.getItem(key('session')) || '';
}

export function saveSessionToken(token) {
  if (token) localStorage.setItem(key('session'), token);
  else localStorage.removeItem(key('session'));
}

export function guestOwner() {
  let id = localStorage.getItem(key('guest'));
  if (!id) {
    id = `guest:${crypto.randomUUID()}`;
    localStorage.setItem(key('guest'), id);
  }
  return id;
}
