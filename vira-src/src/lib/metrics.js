const PAGE = 'sellar_page';
const METRICS = 'sellar_metrics';

function dayStamp(offset) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - offset);
  return date.toISOString().slice(0, 10);
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function blankPage() {
  return { handle: '', niche: '', followers: 0, sampleRequested: false };
}

function legacyDemo(page, rows) {
  if (!page || page.sampleRequested) return false;
  if (page.handle !== 'sellar.demo') return false;
  return Array.isArray(rows) && rows.length > 0 && rows.every((row) => row.sample);
}

export function demoMetrics() {
  return Array.from({ length: 30 }, (_, index) => {
    const back = 29 - index;
    const revenue = 1800000 + ((index * 137000) % 900000);
    return {
      date: dayStamp(back),
      revenue,
      sales: 3 + (index % 5),
      reach: 18 + (index % 12),
      followerViews: 40 + (index % 8) * 3,
      otherViews: 60 - (index % 8) * 2,
      sample: true,
    };
  });
}

export function loadPage() {
  const page = readJson(PAGE);
  const rows = readJson(METRICS);
  if (legacyDemo(page, rows) || !page || typeof page !== 'object') return blankPage();
  return { ...blankPage(), ...page };
}

export function savePage(page) {
  const next = { ...blankPage(), ...page };
  localStorage.setItem(PAGE, JSON.stringify(next));
  return next;
}

export function loadMetrics() {
  const page = readJson(PAGE);
  const rows = readJson(METRICS);
  if (legacyDemo(page, rows) || !Array.isArray(rows)) return [];
  return rows;
}

export function saveMetrics(rows) {
  localStorage.setItem(METRICS, JSON.stringify(rows));
  return rows;
}

export function fillSample() {
  const page = savePage({
    handle: 'sellar.demo',
    niche: 'آموزش فروش پیج',
    followers: 12800,
    sampleRequested: true,
  });
  const rows = saveMetrics(demoMetrics());
  return { page, rows };
}

export function upsertToday(patch) {
  const rows = loadMetrics().map((row) => ({ ...row }));
  const today = dayStamp(0);
  let row = rows.find((item) => item.date === today);
  if (!row) {
    row = { date: today, revenue: 0, sales: 0, reach: 0, followerViews: 0, otherViews: 0, sample: false };
    rows.push(row);
  }
  Object.assign(row, patch, { sample: false, date: today });
  return saveMetrics(rows);
}

export function summarize(rows) {
  if (!rows?.length) {
    return {
      empty: true,
      todayRevenue: 0,
      monthRevenue: 0,
      monthSales: 0,
      reach: 0,
      followerShare: null,
      otherShare: null,
    };
  }
  const today = dayStamp(0);
  const month = today.slice(0, 7);
  const todayRow = rows.find((row) => row.date === today) || rows[rows.length - 1] || {};
  const monthRows = rows.filter((row) => String(row.date).startsWith(month));
  const monthRevenue = monthRows.reduce((sum, row) => sum + Number(row.revenue || 0), 0);
  const monthSales = monthRows.reduce((sum, row) => sum + Number(row.sales || 0), 0);
  const follow = Number(todayRow.followerViews || 0);
  const other = Number(todayRow.otherViews || 0);
  const ratio = follow + other ? Math.round((follow / (follow + other)) * 100) : 0;
  return {
    empty: false,
    todayRevenue: Number(todayRow.revenue || 0),
    monthRevenue,
    monthSales,
    reach: Number(todayRow.reach || 0),
    followerShare: ratio,
    otherShare: 100 - ratio,
  };
}
