import { gregorianToJalali, jalaliMonthName } from './jalali.js';

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export function toEnDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
}

export function toFaDigits(value) {
  return String(value ?? '').replace(/\d/g, (d) => FA[Number(d)]);
}

export function tehranYmd(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [y, m, d] = fmt.format(date).split('-').map(Number);
  return { y, m, d };
}

export function monthKey(date = new Date()) {
  const { y, m } = tehranYmd(date);
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function dayKey(date = new Date()) {
  const { y, m, d } = tehranYmd(date);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatJalali(date, mode = 'fa') {
  const { y, m, d } = tehranYmd(date instanceof Date ? date : new Date(date));
  const j = gregorianToJalali(y, m, d);
  const body = `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
  return mode === 'lat' ? body : toFaDigits(body);
}

export function formatJalaliLong(date, mode = 'fa') {
  const { y, m, d } = tehranYmd(date instanceof Date ? date : new Date(date));
  const j = gregorianToJalali(y, m, d);
  const body = `${j.jd} ${jalaliMonthName(j.jm)} ${j.jy}`;
  return mode === 'lat' ? body : toFaDigits(body);
}

export function relativeTime(ts, now = Date.now(), mode = 'fa') {
  if (!ts) return '';
  const s = Math.round((now - ts) / 1000);
  const num = (n) => (mode === 'lat' ? String(n) : toFaDigits(n));
  if (s < 45) return 'همین الان';
  const m = Math.round(s / 60);
  if (m < 60) return `${num(m)} دقیقه پیش`;
  const h = Math.round(m / 60);
  if (h < 24) return `${num(h)} ساعت پیش`;
  const d = Math.round(h / 24);
  if (d < 14) return `${num(d)} روز پیش`;
  return formatJalali(ts, mode);
}

export function formatToman(n, mode = 'fa') {
  const rounded = Math.round(Number(n) || 0);
  const grouped = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  const body = mode === 'lat' ? grouped : toFaDigits(grouped);
  return `${body} تومان`;
}

export function formatNumber(n, mode = 'fa') {
  const rounded = Math.round(Number(n) || 0);
  const grouped = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return mode === 'lat' ? grouped : toFaDigits(grouped);
}

export function parseMoney(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  const en = toEnDigits(raw).replace(/٬/g, '').replace(/,/g, '');
  const match = en.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  let n = Number(match[1]);
  if (/میلیون/.test(raw)) n *= 1_000_000;
  else if (/هزار/.test(raw)) n *= 1000;
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
}

export function normalizePhone(raw) {
  let d = toEnDigits(raw).replace(/[^\d+]/g, '');
  if (d.startsWith('+98')) d = `0${d.slice(3)}`;
  else if (d.startsWith('0098')) d = `0${d.slice(4)}`;
  else if (d.startsWith('98') && d.length === 12) d = `0${d.slice(2)}`;
  else if (/^9\d{9}$/.test(d)) d = `0${d}`;
  return /^09\d{9}$/.test(d) ? d : null;
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

export function normalizeLogin(raw) {
  const t = String(raw || '').trim();
  if (!t) return '';
  if (t.includes('@')) return t.toLowerCase();
  return normalizePhone(t) || t.toLowerCase();
}

export function classifyLead(raw) {
  const original = String(raw || '').trim();
  const phone = normalizePhone(original);
  if (phone) return { kind: 'phone', value: phone };
  const handle = toEnDigits(original).trim().replace(/^@/, '').toLowerCase();
  if (/^[a-z0-9._]{1,30}$/.test(handle)) return { kind: 'instagram', value: handle };
  return null;
}

export function maskLogin(value) {
  const v = String(value || '');
  if (!v) return '';
  if (v.includes('@')) {
    const [u, d] = v.split('@');
    return `${u.slice(0, 1)}…@${(d || '').slice(0, 1)}…`;
  }
  const d = toEnDigits(v);
  if (d.length >= 8) return toFaDigits(`${d.slice(0, 4)}…${d.slice(-2)}`);
  return '…';
}

export function deviceLabel(ua = '') {
  let os = 'دستگاه';
  if (/Android/i.test(ua)) os = 'اندروید';
  else if (/iPhone|iPad/i.test(ua)) os = 'iOS';
  else if (/Mac/i.test(ua)) os = 'مک';
  else if (/Windows/i.test(ua)) os = 'ویندوز';
  else if (/Linux/i.test(ua)) os = 'لینوکس';
  let br = 'مرورگر';
  if (/Edg\//.test(ua)) br = 'اج';
  else if (/Chrome\//.test(ua)) br = 'کروم';
  else if (/Firefox\//.test(ua)) br = 'فایرفاکس';
  else if (/Safari\//.test(ua) && !/Chrome/.test(ua)) br = 'سافاری';
  return `${br} · ${os}`;
}

export function clip(text, max) {
  const chars = [...String(text || '')];
  if (chars.length <= max) return chars.join('');
  return `${chars.slice(0, Math.max(0, max - 1)).join('')}…`;
}

export function passwordIssue(password) {
  if (!password || String(password).length < 8) return 'رمز حداقل ۸ نویسه باشد.';
  return '';
}
