import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { GROWTH_STEPS, loadGrowth, markGrowth } from '../lib/growth.js';
import { loadPage } from '../lib/metrics.js';

export function showGrowth(ctx) {
  const page = loadPage();
  const growth = loadGrowth();
  const done = new Set(growth.done);
  if (page.handle) done.add('intro');
  const active = GROWTH_STEPS.find((step) => !done.has(step.id)) || GROWTH_STEPS.at(-1);
  const percent = Math.round((done.size / GROWTH_STEPS.length) * 100);
  ctx.mount(el('div', { class: 'view-inner' },
    el('section', { class: 'obsidian-card growth-head' },
      el('div', { class: 'ai-top' }, el('span', { class: 'icon-badge spark-box' }, icon('route')), el('div', {}, el('p', { class: 'kicker' }, 'مسیر'), el('h1', { id: 'page-title', tabindex: '-1' }, 'مسیر رشد پیج'))),
      el('p', {}, page.handle ? `پیج ${page.handle} · ${percent}٪ انجام شده` : 'هنوز آیدی پیج ثبت نشده. عددها صفر می‌مانند تا خودت وارد کنی.'),
      el('div', { class: 'usage-track' }, el('span', { class: 'usage-fill', style: `width:${percent}%` })),
    ),
    el('ol', { class: 'growth-list' }, ...GROWTH_STEPS.map((step) => {
      const complete = done.has(step.id);
      const current = step.id === active.id && !complete;
      return el('li', { class: `growth-item${complete ? ' is-done' : ''}${current ? ' is-active' : ''}` },
        el('span', { class: 'growth-num' }, complete ? icon('check') : step.n),
        el('div', {},
          el('h2', {}, step.title),
          el('p', { class: 'hint' }, step.body),
        ),
        complete
          ? el('span', { class: 'status-pill is-ok' }, 'انجام شد')
          : el('button', { type: 'button', class: 'btn btn-primary', onClick: () => { markGrowth(step.id); toast('این قدم ثبت شد'); location.hash = '#/app/path'; window.dispatchEvent(new HashChangeEvent('hashchange')); } }, current ? 'ادامه همین قدم' : 'ثبت انجام'),
      );
    })),
    el('section', { class: 'obsidian-card' },
      el('p', { class: 'kicker' }, icon('spark'), ' دستیار هوشمند ویرا'),
      el('h2', {}, 'قدم بعدی را با لحن پیج خودت بردار'),
      el('p', {}, 'از استودیو یک قلاب یا سناریو بساز. چیزی از آمار ساختگی ساخته نمی‌شود.'),
      el('a', { class: 'btn btn-primary', href: '#/app/studio' }, icon('pen'), 'رفتن به استودیو'),
    ),
    el('p', {}, el('a', { href: '#/app/flow' }, 'مسیر کاربر و قیف تبدیل'), ' · ', el('a', { href: '#/app/analyze' }, 'تحلیل سایت'), ' · ', el('a', { href: '#/app/pricing' }, 'قیمت‌گذاری'), ' · ', el('a', { href: '#/app/memory' }, 'حافظه')),
  ), 'مسیر پیج', 'path');
}
