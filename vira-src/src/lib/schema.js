import { GENERATOR } from './constants.js';

export const BACKUP_STORES = [
  'users',
  'sessions',
  'shops',
  'products',
  'items',
  'threads',
  'messages',
  'practice',
  'leads',
  'discounts',
  'redemptions',
  'payments',
  'usage',
  'settings',
  'blobs',
];

export function emptyBackup(now = Date.now()) {
  const data = { generator: GENERATOR, version: 1, exportedAt: now };
  for (const name of BACKUP_STORES) data[name] = name === 'settings' ? [] : [];
  return data;
}

export function validateBackup(data) {
  if (!data || typeof data !== 'object') return 'فایل پشتیبان قابل خواندن نیست.';
  if (data.version !== 1) return 'نسخهٔ این پشتیبان با ویرا یکی نیست.';
  for (const name of BACKUP_STORES) {
    if (data[name] == null) continue;
    if (!Array.isArray(data[name])) return `بخش «${name}» در فایل نادرست است.`;
  }
  return '';
}

export function scrubBackup(data) {
  const clone = structuredClone(data);
  delete clone.aiKey;
  delete clone.apiKey;
  if (Array.isArray(clone.settings)) {
    clone.settings = clone.settings.map((row) => {
      const next = { ...row };
      delete next.aiKey;
      delete next.apiKey;
      return next;
    });
  }
  return clone;
}
