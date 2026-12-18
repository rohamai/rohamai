import { DB_NAME, DB_VERSION, GENERATOR } from '../lib/constants.js';
import { BACKUP_STORES, scrubBackup, validateBackup } from '../lib/schema.js';

const STORES = {
  users: ['login'],
  sessions: ['token', 'userId'],
  shops: ['userId'],
  products: ['shopId'],
  items: ['shopId', 'type'],
  threads: ['userId'],
  messages: ['threadId'],
  practice: ['userId'],
  leads: [],
  discounts: ['code'],
  redemptions: ['userId', 'discountId'],
  payments: ['userId', 'status'],
  usage: ['ownerId'],
  blobs: [],
  settings: [],
};

let dbPromise;
const bus = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('sellar');

export function onChange(fn) {
  if (!bus) return () => {};
  const handler = () => fn();
  bus.addEventListener('message', handler);
  return () => bus.removeEventListener('message', handler);
}

function emit() {
  bus?.postMessage({ t: Date.now() });
}

export function init() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const [name, indexes] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: 'id' });
          for (const index of indexes) store.createIndex(index, index, { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function txDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function transaction(store, mode, fn) {
  const db = await init();
  const transaction = db.transaction(store, mode);
  const result = fn(transaction.objectStore(store));
  const value = await new Promise((resolve, reject) => {
    result.onsuccess = () => resolve(result.result);
    result.onerror = () => reject(result.error);
  });
  await txDone(transaction);
  return value;
}

export async function get(store, id) {
  return transaction(store, 'readonly', (s) => s.get(id));
}

export async function all(store) {
  return transaction(store, 'readonly', (s) => s.getAll());
}

export async function byIndex(store, index, value) {
  return transaction(store, 'readonly', (s) => s.index(index).getAll(value));
}

export async function put(store, record) {
  const row = { ...record };
  if (!row.id) row.id = crypto.randomUUID();
  if (!row.createdAt) row.createdAt = Date.now();
  row.updatedAt = Date.now();
  await transaction(store, 'readwrite', (s) => s.put(row));
  mirrorPut(store, row);
  emit();
  try { await navigator.storage?.persist?.(); } catch { /* optional */ }
  return row;
}

const MIRROR = new Set(['items', 'products', 'shops', 'payments', 'users']);

function mirrorRead(store) {
  try {
    const rows = JSON.parse(localStorage.getItem(`sellar_ls_${store}`) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function mirrorWrite(store, rows) {
  try { localStorage.setItem(`sellar_ls_${store}`, JSON.stringify(rows.slice(-200))); } catch { /* quota */ }
}

function mirrorPut(store, row) {
  if (!MIRROR.has(store)) return;
  const safe = store === 'users' ? { ...row, passHash: undefined } : row;
  const next = mirrorRead(store).filter((item) => item.id !== safe.id);
  next.push(safe);
  mirrorWrite(store, next);
}

export async function remove(store, id) {
  await transaction(store, 'readwrite', (s) => s.delete(id));
  if (MIRROR.has(store)) mirrorWrite(store, mirrorRead(store).filter((item) => item.id !== id));
  emit();
}

export async function getSettings() {
  const row = await get('settings', 'app');
  return row || { id: 'app', card: { number: '', holder: '', bank: '' }, limits: {}, proxyUrl: '', signupOpen: true, leadsEndpoint: '' };
}

export async function findUserByLogin(login) {
  const rows = await byIndex('users', 'login', login);
  return rows[0] || null;
}

export async function findSessionByToken(token) {
  const rows = await byIndex('sessions', 'token', token);
  return rows[0] || null;
}

export async function exportAll() {
  const data = scrubBackup({ generator: GENERATOR, version: 1, exportedAt: Date.now() });
  for (const name of BACKUP_STORES) data[name] = await all(name);
  return scrubBackup(data);
}

export async function importAll(raw) {
  const data = scrubBackup(raw);
  const problem = validateBackup(data);
  if (problem) throw new Error(problem);
  const db = await init();
  const names = BACKUP_STORES.filter((name) => db.objectStoreNames.contains(name));
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(names, 'readwrite');
    for (const name of names) {
      const store = transaction.objectStore(name);
      store.clear();
      for (const row of data[name] || []) store.put(row);
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  emit();
}

async function drop(store, rows) {
  for (const row of rows) await remove(store, row.id);
}

export async function wipeOwner(ownerId) {
  const shops = (await all('shops')).filter((row) => row.userId === ownerId);
  const shopIds = new Set(shops.map((row) => row.id));
  const products = (await all('products')).filter((row) => shopIds.has(row.shopId));
  const threads = (await all('threads')).filter((row) => row.userId === ownerId);
  const threadIds = new Set(threads.map((row) => row.id));
  await drop('messages', (await all('messages')).filter((row) => threadIds.has(row.threadId)));
  await drop('threads', threads);
  await drop('items', (await all('items')).filter((row) => shopIds.has(row.shopId)));
  await drop('practice', (await all('practice')).filter((row) => row.userId === ownerId));
  await drop('sessions', (await all('sessions')).filter((row) => row.userId === ownerId || row.ownerId === ownerId));
  await drop('usage', (await all('usage')).filter((row) => row.ownerId === ownerId));
  await drop('redemptions', (await all('redemptions')).filter((row) => row.userId === ownerId));
  await drop('payments', (await all('payments')).filter((row) => row.userId === ownerId));
  await drop('blobs', products.filter((row) => row.imageRef).map((row) => ({ id: row.imageRef })));
  await drop('products', products);
  await drop('shops', shops);
  const user = (await all('users')).find((row) => row.id === ownerId);
  if (user) await remove('users', user.id);
}
