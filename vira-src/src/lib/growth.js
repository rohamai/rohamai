export const GROWTH_KEY = 'vira_growth_v1';

export const GROWTH_STEPS = [
  { id: 'intro', n: '۰۱', title: 'هویت و هدف پیج', body: 'آیدی، حوزه و هدف پیج را ثبت کن.' },
  { id: 'tone', n: '۰۲', title: 'لحن و مخاطب', body: 'لحن برند و مخاطب را در حافظه بنویس.' },
  { id: 'calendar', n: '۰۳', title: 'نقشه و تقویم محتوا', body: 'هفته را با ریلز، پست و استوری بچین.' },
  { id: 'hook', n: '۰۴', title: 'قلاب و سناریو ریلز', body: 'سه ثانیهٔ اول و سناریو را در استودیو بساز.' },
  { id: 'rivals', n: '۰۵', title: 'تحلیل رقبا', body: 'لینک رقیب را بررسی کن، بدون عدد ساختگی.' },
  { id: 'run', n: '۰۶', title: 'سیستم فروش دایرکت', body: 'جواب دایرکت را از حافظهٔ پیج بساز، بدون قیمت ساختگی.' },
];

export function loadGrowth() {
  try {
    const saved = JSON.parse(localStorage.getItem(GROWTH_KEY) || '{}') || {};
    const done = Array.isArray(saved.done) ? saved.done.filter((id) => GROWTH_STEPS.some((step) => step.id === id)) : [];
    return { done, onboard: saved.onboard || null };
  } catch {
    return { done: [], onboard: null };
  }
}

export function saveGrowth(next) {
  const current = loadGrowth();
  const row = { done: next.done || current.done, onboard: next.onboard === undefined ? current.onboard : next.onboard };
  localStorage.setItem(GROWTH_KEY, JSON.stringify(row));
  return row;
}

export function markGrowth(id) {
  const current = loadGrowth();
  if (!current.done.includes(id)) current.done.push(id);
  return saveGrowth(current);
}

export function needsOnboarding() {
  return !loadGrowth().onboard;
}
