import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { area, copyText, field, input, money, num, pageHead, select } from '../ui/widgets.js';
import { state } from '../app/state.js';
import { readAiConfig } from '../ai/service.js';
import * as act from '../app/actions.js';
import { fillSample, loadMetrics, loadPage, savePage, summarize, upsertToday } from '../lib/metrics.js';
import { advisePrice, analyzeCompetitors, auditPage, captionsFor, generateHooks, generateScript, generateSrt, supportReply } from '../lib/studio.js';
import { ensureThread, ownerInbox, pushMessage, userThreads } from '../lib/supportStore.js';
import { loadProfile, saveProfileLocal } from '../lib/profileStore.js';
import { parseMoney } from '../lib/format.js';
import { includesFa } from '../lib/search.js';
import * as repo from '../data/repo.js';
import { PLANS } from '../lib/plans.js';
import { activateWithStoredCoupon, tariffQuote } from './catalog.js';
import { loadBlog, loadCourses } from '../lib/catalog.js';
import { loadGrowth, GROWTH_STEPS } from '../lib/growth.js';
import { toggleTheme } from '../app/state.js';

const PRESETS = {
  purple: { bg: '#1E1E1E', ink: '#FFFFFF', accent: '#7C4DFF', soft: '#D1C4E9' },
  minimal: { bg: '#121212', ink: '#F5F5F5', accent: '#FFFFFF', soft: '#8A8A8A' },
  sales: { bg: '#1A1028', ink: '#FFFFFF', accent: '#BB86FC', soft: '#EDE7F6' },
  editorial: { bg: '#242424', ink: '#FFFFFF', accent: '#D1C4E9', soft: '#B3B3B3' },
};

async function archive(type, title, body, meta = {}) {
  if (!state.shop) await act.ensureShop({ name: loadProfile(state.ownerId).name || 'پیج من', niche: loadPage().niche || 'سایر' });
  const row = await repo.put('items', {
    shopId: state.shop.id,
    type,
    title,
    body,
    meta,
    tags: [type],
    pinned: false,
    status: 'saved',
  });
  await act.loadShopContext();
  return row;
}

function badge(name) {
  return el('span', { class: 'm-badge' }, icon(name));
}

function chart(rows) {
  const width = 640;
  const height = 220;
  const pad = 28;
  const vals = rows.length ? rows.map((row) => Number(row.revenue) || 0) : [12, 18, 14, 26, 20, 34, 28, 40];
  const max = Math.max(...vals, 1);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'chart-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'نمودار درآمد روزانه');
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'defs');
  const filter = document.createElementNS(ns, 'filter');
  filter.setAttribute('id', 'gold-glow');
  const blur = document.createElementNS(ns, 'feGaussianBlur');
  blur.setAttribute('stdDeviation', '3.5');
  blur.setAttribute('result', 'blur');
  filter.append(blur);
  defs.append(filter);
  svg.append(defs);
  const pts = vals.map((value, index) => {
    const x = pad + (index / Math.max(vals.length - 1, 1)) * (width - pad * 2);
    const y = height - 36 - (value / max) * (height - 78);
    return [x, y];
  });
  const line = pts.map((point, index) => `${index ? 'L' : 'M'}${point[0]},${point[1]}`).join(' ');
  const area = document.createElementNS(ns, 'path');
  area.setAttribute('d', `${line} L${pts.at(-1)[0]},${height - 28} L${pts[0][0]},${height - 28} Z`);
  area.setAttribute('class', 'chart-area');
  const stroke = document.createElementNS(ns, 'path');
  stroke.setAttribute('d', line);
  stroke.setAttribute('class', 'chart-line');
  stroke.setAttribute('filter', 'url(#gold-glow)');
  svg.append(area, stroke);
  const [x, y] = pts.at(-1);
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  dot.setAttribute('r', '5');
  dot.setAttribute('class', 'chart-dot');
  svg.append(dot);
  return svg;
}

function donut(follow) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('class', 'donut');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'فالوور در برابر غیرفالوور');
  const ring = (dash, color, offset) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '60');
    c.setAttribute('cy', '60');
    c.setAttribute('r', '42');
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke', color);
    c.setAttribute('stroke-width', '14');
    c.setAttribute('stroke-dasharray', dash);
    c.setAttribute('stroke-dashoffset', String(offset));
    c.setAttribute('transform', 'rotate(-90 60 60)');
    return c;
  };
  const circ = 2 * Math.PI * 42;
  const track = ring(`${circ} ${circ}`, 'currentColor', 0);
  track.setAttribute('class', 'donut-track');
  const value = ring(`${(follow / 100) * circ} ${circ}`, 'currentColor', 0);
  value.setAttribute('class', 'donut-value');
  svg.append(track, value);
  return svg;
}

function spark(values) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 120 36');
  svg.setAttribute('class', 'spark');
  svg.setAttribute('aria-hidden', 'true');
  const blank = !values.length || values.every((value) => !Number(value));
  const series = blank ? [8, 12, 9, 15, 12, 18, 14, 20] : values;
  const max = Math.max(...series, 1);
  const points = series.map((value, index) => {
    const x = series.length === 1 ? 8 : (index / (series.length - 1)) * 112 + 4;
    const y = 30 - (Number(value) / max) * 24;
    return `${x},${y}`;
  }).join(' ');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', points);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'currentColor');
  line.setAttribute('stroke-width', '2.4');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.append(line);
  return svg;
}

function healthRing(score) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 88 88');
  svg.setAttribute('class', 'health-ring');
  svg.setAttribute('width', '88');
  svg.setAttribute('height', '88');
  const ring = (cls, dash) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '44');
    c.setAttribute('cy', '44');
    c.setAttribute('r', '34');
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke-width', '8');
    c.setAttribute('class', cls);
    c.setAttribute('stroke-dasharray', dash);
    c.setAttribute('transform', 'rotate(-90 44 44)');
    return c;
  };
  const circ = 2 * Math.PI * 34;
  svg.append(ring('donut-track', `${circ} ${circ}`));
  svg.append(ring('donut-value', `${(score / 100) * circ} ${circ}`));
  return svg;
}

export async function showDash(ctx) {
  let page = loadPage();
  let rows = loadMetrics();
  let range = 28;
  const handle = input({ id: 'pg-handle', value: page.handle || '', dir: 'ltr', placeholder: '@myshop' });
  const niche = input({ id: 'pg-niche', value: page.niche || '', placeholder: 'مثلاً پوشاک' });
  const followers = input({ id: 'pg-followers', value: page.followers ? String(page.followers) : '', inputmode: 'numeric', placeholder: '۰' });
  const revenue = input({ id: 'm-rev', inputmode: 'numeric', placeholder: '۰' });
  const sales = input({ id: 'm-sales', inputmode: 'numeric', placeholder: '۰' });
  const reach = input({ id: 'm-reach', inputmode: 'numeric', placeholder: '۰' });
  const followShare = input({ id: 'm-follow', inputmode: 'numeric', placeholder: '۰' });
  const kpi = el('div', { class: 'kpi-grid bento-kpis' });
  const chartHost = el('div', { class: 'chart-host' });
  const scoreHost = el('div', { class: 'health-score' });
  const scoreCopy = el('p', { class: 'hint' });
  const recent = el('div', { class: 'recent-list' });
  const note = el('p', { class: 'sample-note', hidden: true });
  const profile = loadProfile(state.ownerId);
  const name = profile.name || state.user?.name || (state.role === 'guest' ? 'مهمان' : 'ادمین');

  const paint = () => {
    const sum = summarize(rows);
    const score = (!page.handle && !page.followers && sum.empty) ? 0 : Math.min(100,
      (page.handle ? 20 : 0) + (page.niche ? 15 : 0) + (page.followers ? 25 : 0) + (sum.empty ? 0 : 40));
    const slice = rows.slice(-range);
    const metric = (iconName, label, value, delta) => el('article', { class: 'kpi compact' },
      icon(iconName),
      el('p', {}, label),
      el('strong', {}, value),
      el('span', { class: 'delta' }, delta),
      spark(slice.map((row) => Number(row.revenue) || 0)),
    );
    kpi.replaceChildren(
      metric('user', 'فالوورها', page.followers ? num(page.followers) : '۰', sum.empty ? '۰٪' : '↑ ثبت‌شده'),
      metric('target', 'نرخ بازدید', `${num(sum.reach)}٪`, sum.empty ? '۰٪' : '↑ امروز'),
      metric('inbox', 'تعداد فروش', sum.empty ? '۰' : num(sum.monthSales), sum.empty ? '۰٪' : '↑ این ماه'),
      metric('card', 'درآمد (تومان)', sum.empty ? '۰' : money(sum.monthRevenue), sum.empty ? '۰٪' : '↑ این ماه'),
    );
    scoreHost.replaceChildren(healthRing(score), el('div', {}, el('p', { class: 'kicker' }, 'امتیاز سلامت پیج'), el('strong', { dir: 'ltr' }, `${num(score)} / ${num(100)}`), scoreCopy));
    scoreCopy.textContent = sum.empty ? 'هنوز آماری ثبت نکردی' : 'از دادهٔ همین پیج ساخته شده';
    chartHost.replaceChildren(chart(slice));
    if (!rows.length) chartHost.append(el('p', { class: 'hint' }, 'هنوز آماری ثبت نکردی — اطلاعات پیج و فروش امروزت را وارد کن تا نمودار ساخته شود'));
    const items = (state.items || []).slice(0, 4);
    const planned = items.length ? items.slice(0, 3).map((item) => [item.title || 'بدون عنوان', item.type || 'حافظه', 'فعال']) : [
      ['استودیو محتوا', 'کاور، کپشن و قلاب', 'آماده شروع'],
      ['قیمت‌گذاری', 'سه سطح قیمت', 'برنامه‌ریزی‌شده'],
      ['آنالیز پیج', 'سایت و رقیب', 'برنامه‌ریزی‌شده'],
    ];
    recent.replaceChildren(...planned.map(([title, sub, status]) => el('div', { class: 'plan-row' },
      el('span', { class: 'plan-thumb', 'aria-hidden': 'true' }),
      el('div', {}, el('strong', {}, title), el('p', { class: 'hint' }, sub)),
      el('span', { class: 'status-pill' }, status),
    )));
    note.hidden = !page.sampleRequested;
    note.textContent = 'داده‌های نمونه — قابل ویرایش';
  };
  const ranges = el('div', { class: 'range-pills', role: 'group', 'aria-label': 'بازهٔ نمودار' }, ...[7, 14, 28].map((days) => el('button', {
    type: 'button',
    class: 'btn btn-tiny',
    'aria-pressed': days === range ? 'true' : 'false',
    onClick: (event) => {
      range = days;
      event.currentTarget.parentElement.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', button === event.currentTarget ? 'true' : 'false'));
      paint();
    },
  }, days === 28 ? '۲۸ روز گذشته' : `${num(days)} روز`)));

  function openConnect() {
    const close = () => dialog.remove();
    const dialog = el('div', { class: 'scrim', role: 'presentation' },
      el('div', { class: 'modal float', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'اتصال پیج' },
        el('h2', {}, 'اتصال / تنظیم پیج'),
        note,
        field('آیدی پیج', handle),
        field('حوزه', niche),
        field('تعداد فالوور', followers),
        el('h3', {}, 'ثبت امروز'),
        field('درآمد تومان', revenue),
        field('تعداد فروش', sales),
        field('درصد بازدید', reach),
        field('سهم بازدید فالوور', followShare),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
            page = savePage({
              handle: handle.value.trim(),
              niche: niche.value.trim(),
              followers: Number(parseMoney(followers.value) || 0),
              sampleRequested: page.sampleRequested || false,
            });
            const share = Math.max(0, Math.min(100, Number(followShare.value) || 0));
            if (revenue.value || sales.value || reach.value || followShare.value) {
              rows = upsertToday({
                revenue: parseMoney(revenue.value) || 0,
                sales: Number(sales.value) || 0,
                reach: Number(reach.value) || 0,
                followerViews: share,
                otherViews: followShare.value === '' ? 0 : 100 - share,
              });
            }
            paint();
            toast('تنظیمات پیج ذخیره شد');
            close();
          } }, 'ذخیرهٔ پیج'),
          el('button', { type: 'button', class: 'btn', onClick: () => {
            const seeded = fillSample();
            page = seeded.page;
            rows = seeded.rows;
            handle.value = page.handle;
            niche.value = page.niche;
            followers.value = String(page.followers);
            paint();
            toast('نمونهٔ آزمایشی پر شد و قابل ویرایش است');
            close();
          } }, 'پر کردن با نمونه آزمایشی'),
          el('button', { type: 'button', class: 'btn btn-ghost', onClick: close }, 'بستن'),
        ),
      ));
    document.body.append(dialog);
  }

  paint();
  const growth = loadGrowth();
  const doneCount = growth.done.length + (page.handle && !growth.done.includes('intro') ? 1 : 0);
  const percent = Math.round((Math.min(doneCount, GROWTH_STEPS.length) / GROWTH_STEPS.length) * 100);
  const courses = loadCourses().slice(0, 3);
  const posts = loadBlog().slice(0, 3);
  const prompt = input({ name: 'prompt', placeholder: 'از کجا شروع کنیم؟', 'aria-label': 'پرسش از دستیار ویرا' });
  const root = el('div', { class: 'view-inner dash home-dash' },
    el('div', { class: 'home-greet' },
      el('div', {},
        el('h1', { id: 'page-title', tabindex: '-1' }, `سلام، ${name || 'مهمان'}`),
        el('p', { class: 'greet-sub' }, 'امروز روی چه محتوایی کار کنیم؟'),
      ),
      el('div', { class: 'home-actions' },
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'حالت نمایش', onClick: () => toggleTheme() }, icon(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon')),
        el('a', { class: 'login-pill', href: state.role === 'guest' ? '#/ورود' : '#/app/profile' }, el('span', { class: 'avatar' }, (name || 'م').slice(0, 1)), state.role === 'guest' ? 'ورود' : 'پنل'),
      ),
    ),
    el('section', { class: 'obsidian-card ai-hero' },
      el('div', { class: 'ai-top' },
        el('span', { class: 'icon-badge spark-box' }, icon('sparkles')),
        el('div', {},
          el('p', { class: 'kicker' }, 'دستیار هوشمند ویرا'),
          el('p', { class: 'ai-sub' }, 'همراه رشد پیج شما'),
        ),
        el('span', { class: 'online-pill' }, '● آنلاین'),
      ),
      el('form', { class: 'ai-prompt', onSubmit: (event) => {
        event.preventDefault();
        sessionStorage.setItem('vira_ai_prompt', prompt.value.trim());
        location.hash = '#/app/support';
      } },
        prompt,
        el('button', { class: 'ai-send', type: 'submit', 'aria-label': 'ارسال' }, icon('arrowUp')),
      ),
    ),
    el('h2', { class: 'home-label' }, 'پیج‌های من'),
    el('a', { class: 'panel page-card', href: '#/app/path' },
      el('span', { class: 'icon-badge' }, icon('image')),
      el('div', {},
        el('strong', {}, page.handle || 'پیج من'),
        el('p', { class: 'hint' }, page.handle ? 'هویت پیج ثبت شده' : 'هنوز آیدی پیج ثبت نشده'),
        el('div', { class: 'usage-track' }, el('span', { class: 'usage-fill', style: `width:${percent}%` })),
      ),
      el('span', { class: 'status-pill' }, 'در حال رشد'),
    ),
    el('h2', { class: 'home-label' }, 'ابزارهای سریع'),
    el('div', { class: 'tool-grid' },
      el('a', { class: 'panel tool-card', href: '#/app/studio?tab=script' }, el('span', { class: 'icon-badge' }, icon('film')), el('h2', {}, 'سناریوساز ریلز'), el('p', { class: 'hint' }, 'قلاب و صحنه با لحن برند')),
      el('a', { class: 'panel tool-card', href: state.role === 'admin' ? '#/app/admin' : '#/ورود' }, el('span', { class: 'icon-badge dark-box' }, icon('shield')), el('h2', {}, 'پنل مدیریت'), el('p', { class: 'hint' }, 'کد تخفیف، وبلاگ و دوره‌ها')),
      el('a', { class: 'panel tool-card', href: '#/وبلاگ' }, el('span', { class: 'icon-badge' }, icon('bookOpen')), el('h2', {}, 'وبلاگ‌ها'), el('p', { class: 'hint' }, 'یادداشت‌های رهام مفاخری')),
      el('a', { class: 'panel tool-card', href: '#/app/tariff' }, el('span', { class: 'icon-badge' }, icon('ticket')), el('h2', {}, 'کد تخفیف'), el('p', { class: 'hint' }, 'اعمال روی اشتراک و دوره')),
    ),
    el('h2', { class: 'home-label' }, 'دوره‌ها و وبلاگ'),
    el('div', { class: 'learn-home' },
      ...courses.map((course) => el('a', { class: 'panel learn-row-card', href: `#/دوره-ها/${course.id}` }, el('span', { class: 'icon-badge' }, icon('graduation')), el('div', {}, el('strong', {}, course.title), el('p', { class: 'hint' }, course.price ? 'دوره آموزشی ویرا' : 'رایگان')))),
      ...posts.map((post) => el('a', { class: 'panel learn-row-card', href: `#/وبلاگ/${post.id}` }, el('span', { class: 'icon-badge' }, icon('bookOpen')), el('div', {}, el('strong', {}, post.title), el('p', { class: 'hint' }, 'رهام مفاخری')))),
    ),
    el('p', { class: 'signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  );
  void scoreHost; void kpi; void ranges; void chartHost; void recent; void openConnect;
  ctx.mount(root, 'خانه', 'dashboard');
}

export async function showStudio(ctx, params) {
  const tab = params.get('tab') || 'cover';
  const tabs = [['cover', 'کاورساز'], ['script', 'سناریو ریلز'], ['caption', 'کپشن'], ['hook', 'قلاب'], ['srt', 'زیرنویس']];
  const body = el('div', { class: 'studio-body' });
  if (tab === 'cover') body.append(coverTool());
  if (tab === 'script') body.append(scriptTool());
  if (tab === 'caption') body.append(captionTool());
  if (tab === 'hook') body.append(hookTool());
  if (tab === 'srt') body.append(srtTool());
  ctx.mount(el('div', { class: 'view-inner studio-bento' },
    pageHead('استودیو محتوا', 'کاور، سناریو، کپشن، قلاب و زیرنویس. هر خروجی در حافظه می‌ماند.'),
    el('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(([id, label]) => el('a', { href: `#/app/studio?tab=${id}`, role: 'tab', 'aria-selected': tab === id ? 'true' : 'false' }, label))),
    body,
  ), 'استودیو محتوا', 'studio');
}

function coverTool() {
  const title = input({ id: 'cv-title', value: 'کیف چرم روزمره' });
  const subtitle = input({ id: 'cv-sub', value: 'بندش شانه را خسته نمی‌کند' });
  const preset = select({ id: 'cv-style' }, Object.keys(PRESETS).map((id) => ({ value: id, label: id === 'purple' ? 'بنفش متریال' : id === 'minimal' ? 'تیرهٔ مینیمال' : id === 'sales' ? 'فروش پرکنتراست' : 'ادیتوریال' })), 'purple');
  const ratio = select({ id: 'cv-ratio' }, [{ value: 'post', label: 'پست ۱۰۸۰×۱۳۵۰' }, { value: 'reel', label: 'ریلز ۱۰۸۰×۱۹۲۰' }], 'post');
  const file = input({ id: 'cv-file', type: 'file', accept: 'image/*' });
  const canvas = document.createElement('canvas');
  canvas.className = 'cover-preview';
  let image = null;
  file.addEventListener('change', () => {
    const blob = file.files?.[0];
    if (!blob) return;
    const img = new Image();
    img.onload = () => { image = img; draw(); };
    img.src = URL.createObjectURL(blob);
  });
  function draw() {
    const tall = ratio.value === 'reel';
    canvas.width = 1080;
    canvas.height = tall ? 1920 : 1350;
    const g = canvas.getContext('2d');
    const theme = PRESETS[preset.value] || PRESETS.purple;
    g.fillStyle = theme.bg;
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (image) g.drawImage(image, 0, 0, canvas.width, canvas.height * 0.62);
    g.fillStyle = theme.accent;
    g.beginPath();
    g.arc(160, 160, 54, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = theme.soft;
    g.font = '700 42px "Estedad Variable", Vazirmatn, sans-serif';
    g.direction = 'rtl';
    g.textAlign = 'right';
    g.fillText(subtitle.value || 'زیرعنوان', canvas.width - 80, canvas.height - 220);
    g.fillStyle = theme.ink;
    g.font = '800 78px "Estedad Variable", Vazirmatn, sans-serif';
    g.fillText(title.value || 'عنوان', canvas.width - 80, canvas.height - 120);
  }
  [title, subtitle, preset, ratio].forEach((node) => node.addEventListener('input', draw));
  preset.addEventListener('change', draw);
  ratio.addEventListener('change', draw);
  draw();
  return el('div', { class: 'split' },
    el('div', {},
      field('عنوان', title), field('زیرعنوان', subtitle), field('سبک', preset), field('اندازه', ratio),
      field('پس‌زمینه، اگر داری', el('label', { class: 'btn file-pick' }, 'انتخاب تصویر', file)),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
        draw();
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = 'vira-cover.png';
        a.click();
        archive('cover', title.value, subtitle.value, { preset: preset.value, ratio: ratio.value });
        toast('کاور دانلود شد و در حافظه ماند');
      } }, 'دانلود کاور PNG'),
    ),
    canvas,
  );
}

function scriptTool() {
  const topic = input({ id: 'sc-topic', value: 'چرا کپشن پیج فروشگاهی تکرار می‌شود' });
  const goal = select({ id: 'sc-goal' }, ['فروش', 'جذب فالوور', 'آموزش'].map((value) => ({ value, label: value })), 'فروش');
  const duration = input({ id: 'sc-dur', value: '20', inputmode: 'numeric' });
  const out = el('div');
  return el('div', {},
    field('موضوع', topic), field('هدف', goal), field('مدت ثانیه', duration),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const script = generateScript({ topic: topic.value, goal: goal.value, duration: duration.value });
      const body = script.shots.map((shot) => `${shot.t}\nتصویر: ${shot.visual}\nگفته: ${shot.say}\n${shot.note}`).join('\n\n');
      out.replaceChildren(...script.shots.map((shot) => el('article', { class: 'result' }, el('h3', {}, shot.t), el('p', {}, shot.visual), el('p', {}, shot.say), el('p', { class: 'hint' }, shot.note))));
      await archive('script', topic.value, body, script);
      toast('سناریو در حافظه نشست');
    } }, 'ساخت سناریو'),
    out,
  );
}

function captionTool() {
  const topic = input({ id: 'cp-topic', value: 'کیف چرم روزمره' });
  const offer = input({ id: 'cp-offer', value: 'بند قابل تنظیم' });
  const tone = select({ id: 'cp-tone' }, ['صمیمی', 'رسمی', 'لوکس', 'طنز'].map((value) => ({ value, label: value })), 'صمیمی');
  const cta = input({ id: 'cp-cta', value: 'کلمهٔ سفارش را کامنت کن' });
  const out = el('div');
  return el('div', {},
    field('موضوع یا پیشنهاد', topic), field('جزئیات واقعی', offer), field('لحن', tone), field('درخواست', cta),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const made = captionsFor({ topic: topic.value, offer: offer.value, tone: tone.value, goal: 'فروش' });
      out.replaceChildren();
      for (const variant of made.variants) {
        out.append(el('article', { class: 'result' },
          el('h3', {}, variant.label),
          el('p', {}, variant.caption),
          el('button', { type: 'button', class: 'btn', onClick: () => copyText(variant.caption) }, 'کپی'),
        ));
        await archive('caption', variant.hook, variant.caption, { tone: tone.value, cta: cta.value });
      }
      toast('سه کپشن در حافظه نشست');
    } }, 'سه کپشن'),
    out,
  );
}

function hookTool() {
  const topic = input({ id: 'hk-topic', value: 'قیمت محصول در استوری' });
  const audience = input({ id: 'hk-who', value: 'ادمین پیج فروشگاهی' });
  const out = el('div');
  return el('div', {},
    field('موضوع', topic), field('مخاطب', audience),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const hooks = generateHooks({ topic: topic.value, audience: audience.value });
      out.replaceChildren(...hooks.map((hook) => el('p', {}, el('strong', {}, hook.style), ` — ${hook.text}`)));
      await archive('hook', topic.value, hooks.map((hook) => `${hook.style}: ${hook.text}`).join('\n'), { hooks });
      toast('قلاب‌ها ذخیره شد');
    } }, 'ساخت قلاب'),
    out,
  );
}

function srtTool() {
  const text = area({ id: 'srt-text', rows: '6' });
  text.value = 'بند کیف را نشان بده. بعد قیمت را بگو. در آخر یک درخواست کامنت.';
  const out = el('pre', { class: 'srt' });
  return el('div', {},
    field('متن گفته‌شده', text),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const srt = generateSrt(text.value);
      out.textContent = srt;
      await archive('subtitle', 'زیرنویس', srt, {});
      toast('زیرنویس در حافظه نشست');
    } }, 'ساخت زیرنویس'),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn', onClick: () => copyText(out.textContent) }, 'کپی'),
      el('button', { type: 'button', class: 'btn', onClick: () => {
        const blob = new Blob([out.textContent || ''], { type: 'application/x-subrip' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'vira.srt';
        a.click();
      } }, 'دانلود فایل SRT'),
    ),
    out,
  );
}

export async function showAudit(ctx) {
  const url = input({ id: 'au-url', dir: 'ltr', placeholder: 'https://' });
  const note = area({ id: 'au-note', rows: '4' });
  const out = el('div');
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('تحلیل سایت و پیج', 'لینک و یک توضیح کوتاه بده. نمره از همین ورودی‌ها ساخته می‌شود، نه از آمار ساختگی.'),
    field('لینک سایت یا پیج', url),
    field('توضیح کوتاه', note),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const report = auditPage({ url: url.value, note: note.value });
      out.replaceChildren(
        el('p', { class: 'score' }, `نمرهٔ کلی ${num(report.total)}`),
        el('p', {}, `تجربه کاربری ${num(report.scores.ux)} · اعتماد ${num(report.scores.trust)} · قیف ${num(report.scores.funnel)} · سئو و بایو ${num(report.scores.seo)}`),
        el('h3', {}, 'نقاط قوت'),
        ...report.strengths.map((line) => el('p', {}, line)),
        el('h3', {}, 'ایراد فوری'),
        ...report.issues.map((line) => el('p', {}, line)),
        el('h3', {}, 'چک‌لیست'),
        ...report.checklist.map((line) => el('p', {}, line)),
      );
      await archive('audit', url.value || 'تحلیل پیج', JSON.stringify(report, null, 2), report);
      toast('تحلیل در حافظه ماند');
    } }, 'تحلیل کن'),
    out,
  ), 'تحلیل پیج', 'audit');
}

export async function showRivals(ctx) {
  const brand = input({ id: 'rv-brand', value: 'پیج خودم' });
  const niche = input({ id: 'rv-niche', value: 'پوشاک روزمره' });
  const names = input({ id: 'rv-names', value: '' });
  const out = el('div');
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('تحلیل رقبا', 'جایگاه و شکاف محتوا. عدد فالوور رقیب ساخته نمی‌شود.'),
    field('معرفی برند یا پیج', brand),
    field('حوزه', niche),
    field('رقیب‌ها، با ویرگول', names),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const report = analyzeCompetitors({ brand: brand.value, niche: niche.value, competitors: names.value.split(/[،,]/) });
      out.replaceChildren(
        el('p', {}, report.position),
        el('h3', {}, 'مزیت تو'),
        ...report.advantages.map((line) => el('p', {}, line)),
        el('h3', {}, 'شکاف محتوا'),
        ...report.gaps.map((line) => el('p', {}, line)),
        el('h3', {}, 'پنج حرکت'),
        ...report.moves.map((line) => el('p', {}, line)),
      );
      await archive('competitor', brand.value, report.moves.join('\n'), report);
      toast('تحلیل رقبا ذخیره شد');
    } }, 'بساز'),
    out,
  ), 'تحلیل رقبا', 'rivals');
}

export async function showPrice(ctx) {
  const name = input({ id: 'pr-name', value: 'کیف چرم' });
  const cost = input({ id: 'pr-cost', value: '450000', inputmode: 'numeric' });
  const overhead = input({ id: 'pr-over', value: '40000', inputmode: 'numeric' });
  const quality = select({ id: 'pr-q' }, ['اقتصادی', 'معمولی', 'بالا'].map((value) => ({ value, label: value })), 'معمولی');
  const audience = input({ id: 'pr-who', value: 'خرید روزمره' });
  const out = el('div');
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('قیمت‌گذاری هوشمند', 'سه سطح فروش آنلاین از هزینهٔ تمام‌شده. درصدها از همین عددها می‌آیند.'),
    field('نام محصول', name), field('قیمت تمام‌شده', cost), field('بسته‌بندی، ارسال، تبلیغ', overhead), field('سطح کیفیت', quality), field('مخاطب', audience),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const advice = advisePrice({ name: name.value, cost: parseMoney(cost.value), overhead: parseMoney(overhead.value), quality: quality.value, audience: audience.value });
      out.replaceChildren(
        el('p', {}, `هزینهٔ هر عدد ${money(advice.unit)}. نقطهٔ سر به سر همان است.`),
        ...advice.tiers.map((tier) => el('article', { class: 'result' },
          el('h3', {}, tier.label),
          el('p', {}, money(tier.price)),
          el('p', {}, `سود ${money(tier.profit)} · حاشیه ${num(tier.margin)}٪`),
        )),
        el('p', {}, advice.tip),
        el('p', {}, advice.pitch),
      );
      await archive('pricing', name.value, advice.tiers.map((tier) => `${tier.label} ${tier.price}`).join('\n'), advice);
      toast('قیمت‌ها در حافظه ماند');
    } }, 'محاسبه'),
    out,
  ), 'قیمت‌گذاری', 'price');
}

export async function showArchive(ctx) {
  const q = input({ id: 'mem-q', type: 'search' });
  const list = el('div', { class: 'stack' });
  const paint = () => {
    const rows = state.items.filter((item) => includesFa(`${item.title} ${item.body} ${item.type}`, q.value));
    list.replaceChildren(...(rows.length ? rows.map((item) => el('article', { class: 'result' },
      el('h3', {}, `${item.type} · ${item.title || 'بدون عنوان'}`),
      el('p', {}, String(item.body || '').slice(0, 280)),
      el('button', { type: 'button', class: 'btn', onClick: () => copyText(item.body || '') }, 'کپی'),
    )) : [el('p', {}, 'هنوز خروجی‌ای در حافظه نیست. از استودیو یک کپشن بساز.')]));
  };
  q.addEventListener('input', paint);
  paint();
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('حافظه و آرشیو', 'کپشن، قلاب، سناریو، زیرنویس، تحلیل و قیمت‌ها.'),
    field('جستجو', q),
    list,
  ), 'حافظه و آرشیو', 'memory');
}

export async function showSupport(ctx) {
  const profile = loadProfile(state.ownerId);
  const modeBox = el('div');
  let mode = 'ai';
  const box = area({ id: 'sup-box', rows: '3' });
  const log = el('div', { class: 'log' });
  function paint() {
    const thread = ensureThread(state.ownerId, profile.name || state.user?.name || 'کاربر', mode);
    log.replaceChildren(...thread.messages.map((message) => el('article', { class: `bubble ${message.from}` },
      el('p', {}, message.from === 'owner' ? 'رهام مفاخری' : message.from === 'assistant' ? 'پشتیبانی ویرا' : 'تو'),
      el('p', {}, message.text),
    )));
    if (!thread.messages.length) log.append(el('p', { class: 'hint' }, mode === 'ai' ? 'سؤال استفاده از ویرا یا رشد پیج را بنویس.' : 'پیام مستقیم برای رهام مفاخری. جوابش همین‌جا و در پنل مدیریت می‌ماند.'));
  }
  function setMode(next) {
    mode = next;
    modeBox.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', button.dataset.mode === mode ? 'true' : 'false'));
    paint();
  }
  modeBox.className = 'mode-switch';
  modeBox.append(
    el('button', { type: 'button', class: 'btn', 'data-mode': 'ai', onClick: () => setMode('ai') }, 'گفتگوی پشتیبانی هوشمند'),
    el('button', { type: 'button', class: 'btn', 'data-mode': 'owner', onClick: () => setMode('owner') }, 'پیام مستقیم به رهام مفاخری'),
  );
  setMode('ai');
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('پشتیبانی', 'دو مسیر: دستیار، یا نامه به سازنده.'),
    modeBox,
    log,
    el('form', { class: 'composer', onSubmit: (event) => {
      event.preventDefault();
      const text = box.value.trim();
      if (!text) return;
      const thread = ensureThread(state.ownerId, profile.name || 'کاربر', mode);
      pushMessage(thread.id, { from: 'user', text });
      if (mode === 'ai') pushMessage(thread.id, { from: 'assistant', text: supportReply(text) });
      box.value = '';
      paint();
      toast('پیام فرستاده شد');
    } }, box, el('button', { class: 'btn btn-primary', type: 'submit' }, 'بفرست')),
  ), 'پشتیبانی', 'support');
}

function aiFields() {
  const ai = readAiConfig();
  const mode = select({ id: 'ai-mode' }, [
    { value: 'local', label: 'موتور فارسی محلی' },
    { value: 'proxy', label: 'سرور خودت' },
    { value: 'user', label: 'کلید شخصی' },
  ], ai.mode);
  const base = input({ id: 'ai-base', value: ai.base || '', dir: 'ltr' });
  const model = input({ id: 'ai-model', value: ai.model || '', dir: 'ltr' });
  const proxy = input({ id: 'ai-proxy', value: ai.proxyUrl || '', dir: 'ltr' });
  const aiKey = input({ id: 'ai-key', type: 'password', dir: 'ltr', autocomplete: 'off' });
  return [
    el('h2', {}, 'تنظیم هوش مصنوعی'),
    el('p', { class: 'hint' }, 'پیش‌فرض موتور محلی است. کلید را خودت وارد می‌کنی و داخل کد نیست.'),
    field('حالت', mode),
    field('آدرس سازگار با OpenAI', base),
    field('نام مدل', model),
    field('آدرس پروکسی', proxy),
    field('کلید شخصی', aiKey),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn', onClick: () => { act.saveAi({ mode: mode.value, base: base.value.trim(), model: model.value.trim(), proxyUrl: proxy.value.trim() }, aiKey.value); toast('تنظیم هوش مصنوعی ذخیره شد'); } }, 'ذخیرهٔ کلید'),
      el('button', { type: 'button', class: 'btn', onClick: () => { act.saveAi(readAiConfig(), ''); aiKey.value = ''; toast('کلید از این مرورگر پاک شد'); } }, 'حذف کلید'),
    ),
  ];
}

export async function showAccount(ctx) {
  const profile = { name: state.user?.name || '', phone: state.user?.phone || '', email: state.user?.email || '', ...loadProfile(state.ownerId) };
  const name = input({ id: 'ac-name', value: profile.name || '' });
  const phone = input({ id: 'ac-phone', value: profile.phone || '', inputmode: 'numeric' });
  const email = input({ id: 'ac-email', value: profile.email || '', dir: 'ltr' });
  const handle = input({ id: 'ac-handle', value: profile.handle || loadPage().handle || '', dir: 'ltr' });
  const bio = area({ id: 'ac-bio', rows: '3' });
  bio.value = profile.bio || '';
  const file = input({ id: 'ac-avatar', type: 'file', accept: 'image/*' });
  const preview = el('img', { class: 'avatar-lg', alt: '' });
  if (profile.avatar) preview.src = profile.avatar;
  file.addEventListener('change', () => {
    const blob = file.files?.[0];
    if (!blob) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 320 / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        preview.src = canvas.toDataURL('image/jpeg', 0.72);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(blob);
  });
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('پنل کاربری', 'نام، تماس، پیج و عکس پروفایل روی همین دستگاه می‌ماند.'),
    preview,
    field('نام و نام خانوادگی', name),
    field('شماره موبایل', phone),
    field('ایمیل', email),
    field('آیدی پیج', handle),
    field('بایو', bio),
    field('عکس پروفایل', el('label', { class: 'btn file-pick' }, 'انتخاب عکس', file)),
    el('p', {}, `وضعیت اشتراک: ${act.currentPlan() === 'pro' ? 'حرفه‌ای ۴۹۰٬۰۰۰' : act.currentPlan() === 'shop' ? 'فروشگاه ۱۹۹٬۰۰۰' : 'رایگان'}`),
    ...aiFields(),
    el('a', { class: 'btn', href: '#/app/plans' }, 'پلن و کد تخفیف'),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const next = saveProfileLocal(state.ownerId, { name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim(), handle: handle.value.trim(), bio: bio.value.trim(), avatar: preview.src || '' });
      if (state.user) await act.saveProfile({ name: next.name });
      savePage({ ...loadPage(), handle: next.handle });
      toast('پروفایل ذخیره شد');
      location.hash = '#/app/profile';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } }, 'ذخیره'),
    el('button', { type: 'button', class: 'btn', onClick: async () => { await act.logout(); location.hash = '#/'; } }, 'خروج از حساب'),
    el('p', { class: 'signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  ), 'پنل کاربری', 'profile');
}

export async function showAdminDesk(ctx) {
  if (state.role !== 'admin') { location.hash = '#/app'; return; }
  const data = await act.adminBundle();
  const inbox = ownerInbox();
  const replyBoxes = new Map();
  const percent = input({ id: 'ad-pct', value: '20', inputmode: 'numeric' });
  const code = input({ id: 'ad-code', dir: 'ltr' });
  ctx.mount(el('div', { class: 'view-inner' },
    el('a', { class: 'btn', href: '#/app/admin' }, 'بازگشت به پنل مدیریت'),
    pageHead('پنل مدیریت', 'کاربران همین دستگاه، پیام‌های مستقیم، و کد تخفیف.'),
    el('h2', {}, 'کاربران'),
    data.users.length ? el('div', { class: 'stack' }, ...data.users.map((user) => el('p', {}, `${user.name || 'بدون نام'} · ${user.login || ''} · ${user.plan || 'free'} · ${user.role || 'user'}`))) : el('p', {}, 'هنوز کاربری ثبت‌نام نکرده'),
    el('h2', {}, 'صندوق پیام‌های پشتیبانی'),
    ...inbox.map((thread) => {
      const box = area({ rows: '2' });
      replyBoxes.set(thread.id, box);
      return el('article', { class: 'result' },
        el('h3', {}, thread.name),
        ...thread.messages.map((message) => el('p', {}, `${message.from === 'owner' ? 'رهام' : 'کاربر'}: ${message.text}`)),
        field('جواب', box),
        el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
          if (!box.value.trim()) return;
          pushMessage(thread.id, { from: 'owner', text: box.value.trim() });
          toast('جواب برای کاربر ذخیره شد');
          location.hash = '#/app/admin';
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } }, 'ثبت جواب'),
      );
    }),
    inbox.length ? null : el('p', {}, 'پیام مستقیمی نرسیده.'),
    el('h2', {}, 'کد تخفیف'),
    el('div', { class: 'row' }, ...[10, 20, 50, 100].map((value) => el('button', { type: 'button', class: 'btn', onClick: () => { percent.value = String(value); } }, `${num(value)}٪`))),
    field('درصد', percent),
    field('کد، اگر می‌خواهی خودت بنویسی', code),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const row = await act.adminSaveDiscount({ percent: Number(percent.value), code: code.value, plans: ['shop', 'pro'], periods: ['month', 'year'] });
      await copyText(row.code);
      toast('کد ساخته شد');
    } }, 'ساخت کد'),
    ...data.discounts.map((discount) => el('p', {}, `${discount.code} · ${num(discount.percent)}٪ · ${discount.active ? 'فعال' : 'خاموش'}`,
      el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminSetDiscountActive(discount.id, !discount.active); location.hash = '#/app/admin'; window.dispatchEvent(new HashChangeEvent('hashchange')); } }, discount.active ? 'خاموش' : 'روشن'),
      el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminDeleteDiscount(discount.id); location.hash = '#/app/admin'; window.dispatchEvent(new HashChangeEvent('hashchange')); } }, 'حذف'),
    )),
  ), 'مدیریت', 'admin');
}

export async function showTariff(ctx) {
  const code = input({ id: 'tariff-code', dir: 'ltr', placeholder: 'کد تخفیف', autocomplete: 'off' });
  const note = el('p', { class: 'hint coupon-note' });
  const board = el('div', { class: 'plan-grid' });
  let applied = '';
  function paint() {
    board.replaceChildren(...['free', 'pro', 'shop'].map((id) => {
      const plan = PLANS[id];
      const label = id === 'free' ? 'پایه' : id === 'pro' ? 'حرفه‌ای' : 'تیمی';
      const current = (state.user?.plan || 'free') === id || (state.role === 'admin' && id === 'pro');
      const quote = applied && id !== 'free' ? tariffQuote(id, applied) : null;
      const shown = quote?.ok ? quote : null;
      return el('article', { class: `panel plan-tier${current ? ' is-current' : ''}${id === 'pro' ? ' is-pro' : ''}` },
        el('p', { class: 'kicker' }, id === 'pro' ? 'پیشنهاد ویرا' : current ? 'پلن فعال' : plan.blurb),
        el('h2', {}, label),
        shown ? el('div', { class: 'price-stack' },
          el('p', { class: 'was' }, money(shown.amountBefore)),
          el('p', { class: 'plan-price' }, shown.free ? '۰ تومان (رایگان با کد تخفیف)' : money(shown.amountAfter)),
          el('p', { class: 'hint' }, shown.free ? 'با این کد چیزی پرداخت نمی‌شود.' : `تخفیف ${money(shown.discount)}`),
        ) : el('p', { class: 'plan-price' }, id === 'free' ? 'رایگان' : `${money(plan.monthly)} / ماه`),
        el('p', { class: 'hint' }, id === 'free' ? 'سالانه هم رایگان است.' : `سالانه ${money(plan.yearly)}، حدود ${money(plan.perMonthYearly)} در ماه.`),
        el('ul', { class: 'plan-list' },
          el('li', {}, `${num(plan.shops)} پیج`),
          el('li', {}, plan.gens >= 800 ? 'تولید گسترده در ماه' : `${num(plan.gens)} تولید در ماه`),
          el('li', {}, `${num(plan.memory)} مورد حافظه`),
          el('li', {}, id === 'pro' ? 'یوزر فلو پیشرفته و تحلیل رقبا' : 'مسیر کاربر و آرشیو'),
        ),
        id === 'free' ? el('p', { class: 'hint' }, 'همین حالا فعالی.') : el('button', {
          type: 'button',
          class: 'btn btn-primary',
          onClick: async () => {
            if (!state.user) { toast('برای فعال‌سازی حساب بساز', { tone: 'err' }); location.hash = '#/ثبت‌نام'; return; }
            try {
              if (applied) {
                const next = tariffQuote(id, applied);
                if (!next.ok) { toast(next.reason, { tone: 'err' }); return; }
                await activateWithStoredCoupon(id, next);
                toast(next.free ? 'پلن با کد رایگان فعال شد' : `مبلغ نهایی ${money(next.amountAfter)}`);
              } else await act.activatePlan(id, 'month');
              if (!applied) toast(id === 'pro' ? 'پرو فعال شد' : 'پلن فعال شد');
              ctx.shell.refresh();
              location.hash = '#/app/tariff';
              window.dispatchEvent(new HashChangeEvent('hashchange'));
            } catch (error) { toast(error.message, { tone: 'err' }); }
          },
        }, id === 'pro' ? 'فعال‌سازی پرو' : `فعال‌سازی ${plan.name}`),
      );
    }));
  }
  paint();
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('اشتراک‌ها', 'پایه، حرفه‌ای و تیمی. کد تخفیف همین‌جا اعمال می‌شود.'),
    el('div', { class: 'coupon-row coupon-pill-bar' },
      el('label', { class: 'coupon-label coupon-pill' }, icon('ticket'), 'کد تخفیف دارید؟', code),
      el('button', { type: 'button', class: 'btn coupon-apply', onClick: () => {
        const probe = tariffQuote('pro', code.value);
        if (!probe.ok) { applied = ''; note.textContent = probe.reason; toast(probe.reason, { tone: 'err' }); paint(); return; }
        applied = code.value.trim();
        note.textContent = probe.free ? '۰ تومان (رایگان با کد تخفیف)' : `تخفیف روی تعرفه‌ها اعمال شد`;
        toast('کد تخفیف اعمال شد');
        paint();
      } }, 'اعمال کد'),
    ),
    note,
    board,
    el('p', { class: 'hint signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  ), 'تعرفه‌ها', 'plans');
}

export async function showFaq(ctx) {
  const items = [
    ['آیا ویرا خودش دایرکت را می‌فرستد؟', 'نه. پیش‌نویس می‌سازد. ارسال با تأیید خودت است و رمز پیج گرفته نمی‌شود.'],
    ['داده کجا می‌ماند؟', 'در همین مرورگر، تا وقتی بک‌اند وصل شود. خروجی و حذف حساب در پنل کاربری است.'],
    ['رایگان واقعاً بدون کارت است؟', 'بله. یک پیج، ۱۵ تولید در ماه و ۳۰ مورد حافظه.'],
    ['پرداخت چطور است؟', 'کارت‌به‌کارت و بعد کد فعال‌سازی. کد تخفیف ۱۰۰٪ همان لحظه پلن را فعال می‌کند.'],
    ['اگر چیزی در حافظه نباشد؟', 'ویرا همان را می‌گوید و واقعیت نمی‌سازد.'],
  ];
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('سؤالات', 'جواب‌های کوتاه، داخل خود برنامه.'),
    ...items.map(([q, a]) => el('section', { class: 'panel' }, el('h2', {}, q), el('p', {}, a))),
  ), 'سؤالات', 'faq');
}

void userThreads;
