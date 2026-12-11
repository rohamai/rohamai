import { el } from './dom.js';
import { icon } from './icons.js';

let root;
const pending = [];

export function mountToasts(parent) {
  root = el('div', { class: 'toasts', 'aria-live': 'polite' });
  (parent || document.body).append(root);
}

function appHidden() {
  const app = document.querySelector('#app');
  return !app || app.hidden;
}

function mark(tone) {
  const svg = icon(tone === 'err' ? 'alert' : 'check');
  svg.classList.add(tone === 'err' ? 'toast-alert' : 'toast-tick');
  return el('span', { class: `toast-mark${tone === 'err' ? ' is-err' : ''}`, 'aria-hidden': 'true' }, svg);
}

function present(message, { undo, ms, tone }) {
  const life = ms ?? (undo ? 6000 : 3000);
  const item = el('div', { class: `toast toast-${tone}`, role: 'status' }, mark(tone), el('p', {}, message));
  let timer;
  let gone = false;
  const remove = () => {
    if (gone) return;
    gone = true;
    item.remove();
    clearTimeout(timer);
  };
  const close = () => {
    item.classList.add('is-out');
    const finish = () => remove();
    item.addEventListener('animationend', finish, { once: true });
    setTimeout(finish, 320);
  };
  if (undo) {
    item.append(el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => { undo(); remove(); } }, 'بازگردانی'));
  }
  while (root.children.length >= 3) root.firstElementChild.remove();
  root.append(item);
  timer = setTimeout(close, life);
}

export function toast(message, { undo, ms, tone = 'ok' } = {}) {
  if (!message) return;
  if (!root || appHidden()) {
    pending.push({ message, undo, ms, tone });
    return;
  }
  present(message, { undo, ms, tone });
}

export function flushToasts() {
  if (!root || appHidden() || !pending.length) return;
  const queued = pending.splice(0);
  for (const item of queued) present(item.message, item);
}

export function ask({ title, body, confirmLabel = 'تأیید', typed }) {
  return new Promise((resolve) => {
    const input = typed ? el('input', { class: 'input', 'aria-label': typed }) : null;
    const dialog = el('div', { class: 'scrim', role: 'presentation' },
      el('div', { class: 'modal float', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        el('h2', {}, title),
        el('p', {}, body),
        typed ? el('p', { class: 'hint' }, `برای ادامه بنویس: ${typed}`) : null,
        input,
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn', onClick: () => { dialog.remove(); resolve(false); } }, 'انصراف'),
          el('button', {
            type: 'button',
            class: 'btn btn-primary',
            onClick: () => {
              if (typed && input.value.trim() !== typed) {
                input.focus();
                return;
              }
              dialog.remove();
              resolve(true);
            },
          }, confirmLabel),
        ),
      ),
    );
    document.body.append(dialog);
    (input || dialog.querySelector('button')).focus();
  });
}
