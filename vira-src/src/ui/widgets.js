import { el } from './dom.js';
import { icon } from './icons.js';
import { toast } from './toast.js';
import { formatNumber, formatToman } from '../lib/format.js';
import { state } from '../app/state.js';

export function money(n) {
  return formatToman(n, state.digits || 'fa');
}

export function num(n) {
  return formatNumber(n, state.digits || 'fa');
}

export function field(label, control, { hint, error, id } = {}) {
  if (id && control?.id !== id) control.id = id;
  return el('div', { class: `field${error ? ' is-error' : ''}` },
    el('label', { for: control.id }, label),
    control,
    hint ? el('p', { class: 'hint' }, hint) : null,
    error ? el('p', { class: 'err', role: 'alert' }, icon('alert'), error) : null,
  );
}

export function input(attrs) {
  return el('input', { class: 'input', ...attrs });
}

export function area(attrs) {
  return el('textarea', { class: 'input area', ...attrs });
}

export function select(attrs, options, value) {
  const node = el('select', { class: 'input', ...attrs });
  for (const option of options) {
    const item = el('option', { value: option.value }, option.label);
    if (option.value === value) item.selected = true;
    node.append(item);
  }
  return node;
}

export function emptyState(text, label, onClick) {
  return el('div', { class: 'empty' },
    el('p', {}, text),
    label ? el('button', { type: 'button', class: 'btn btn-primary', onClick }, label) : null,
  );
}

export function errorState(text, onRetry) {
  return el('div', { class: 'empty' },
    el('p', {}, text),
    el('button', { type: 'button', class: 'btn', onClick: onRetry }, 'دوباره'),
  );
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  toast('کپی شد');
}

export function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 960 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('image'))), 'image/jpeg', 0.72);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error('image'));
    img.src = URL.createObjectURL(file);
  });
}

export function lintRow(ok, label) {
  return el('li', { class: ok ? 'ok' : 'bad' }, icon(ok ? 'check' : 'alert'), label);
}

export function pageHead(title, lede) {
  return el('header', { class: 'page-head' },
    el('h1', { id: 'page-title' }, title),
    lede ? el('p', { class: 'lede' }, lede) : null,
  );
}
