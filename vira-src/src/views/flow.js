import { el } from '../ui/dom.js';
import { toast } from '../ui/toast.js';
import { field, input, num, pageHead } from '../ui/widgets.js';
import { state } from '../app/state.js';
import { FLOW_SOURCES, conversionRows, loadFlow, saveFlow, visibleSteps } from '../lib/flow.js';

export function showFlow(ctx) {
  let flow = loadFlow(state.ownerId);
  const board = el('div', { class: 'flow-board' });
  const summary = el('p', { class: 'hint' });

  function persist(message) {
    flow = saveFlow(state.ownerId, flow);
    paint();
    if (message) toast(message);
  }

  function paint() {
    const rows = conversionRows(visibleSteps(flow));
    summary.textContent = rows.length
      ? `از ${num(rows[0].count)} نفر در ورودی، ${num(rows.at(-1).count)} نفر به آخر مسیر رسیده‌اند.`
      : 'برای این ورودی هنوز گامی نداری.';
    board.replaceChildren(...rows.map((step, index) => {
      const title = input({ value: step.title });
      const count = input({ value: String(step.count), inputmode: 'numeric' });
      const source = el('select', { class: 'input' }, ...FLOW_SOURCES.map((name) => {
        const option = el('option', { value: name }, name);
        if (name === step.source) option.selected = true;
        return option;
      }));
      const card = el('article', { class: 'panel flow-step' },
        el('p', { class: 'kicker' }, `گام ${num(index + 1)}`),
        field('عنوان', title),
        field('ورودی', source),
        field('تعداد', count),
        el('p', { class: 'flow-rate' }, index === 0 ? 'شروع مسیر' : `تبدیل ${num(step.rate)}٪ · ریزش ${num(step.drop)}٪`),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn', onClick: () => {
            const all = flow.steps;
            const at = all.findIndex((item) => item.id === step.id);
            if (at <= 0) return;
            const swap = all[at - 1];
            all[at - 1] = all[at];
            all[at] = swap;
            persist('ترتیب ذخیره شد');
          } }, 'بالا'),
          el('button', { type: 'button', class: 'btn', onClick: () => {
            const all = flow.steps;
            const at = all.findIndex((item) => item.id === step.id);
            if (at < 0 || at >= all.length - 1) return;
            const swap = all[at + 1];
            all[at + 1] = all[at];
            all[at] = swap;
            persist('ترتیب ذخیره شد');
          } }, 'پایین'),
          el('button', { type: 'button', class: 'btn', onClick: () => {
            const item = flow.steps.find((row) => row.id === step.id);
            if (!item) return;
            item.title = title.value;
            item.source = source.value;
            item.count = Math.max(0, Number(String(count.value).replace(/[^\d]/g, '')) || 0);
            persist('مسیر ذخیره شد');
          } }, 'ذخیره'),
          el('button', { type: 'button', class: 'btn btn-ghost', onClick: () => {
            flow.steps = flow.steps.filter((row) => row.id !== step.id);
            persist('گام حذف شد');
          } }, 'حذف'),
        ),
      );
      return card;
    }));
  }

  const filters = el('div', { class: 'row', role: 'group', 'aria-label': 'ورودی' }, ...FLOW_SOURCES.map((name) => el('button', {
    type: 'button',
    class: 'btn',
    'aria-pressed': flow.source === name ? 'true' : 'false',
    onClick: (event) => {
      flow.source = name;
      event.currentTarget.parentElement.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', button === event.currentTarget ? 'true' : 'false');
      });
      saveFlow(state.ownerId, flow);
      paint();
    },
  }, name)));

  paint();
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('مسیر کاربر', 'از پیج اینستاگرام تا فعال‌سازی اشتراک. عددها را خودت وارد می‌کنی؛ چیزی ساخته نمی‌شود.'),
    filters,
    summary,
    board,
    el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
      flow.steps.push({
        id: crypto.randomUUID(),
        title: 'گام تازه',
        source: flow.source,
        count: 0,
      });
      persist('گام اضافه شد');
    } }, 'افزودن گام'),
  ), 'مسیر کاربر', 'flow');
}
