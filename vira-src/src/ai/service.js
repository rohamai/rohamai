import { generateCaptions, generateChat, generateDm, generateStory, commentToDm, enforceCaption, humanize } from '../lib/engine.js';
import { PREFIX } from '../lib/constants.js';

const SYSTEM = 'تو نویسندهٔ فروشگاه اینستاگرام هستی. فقط از زمینهٔ داده‌شده استفاده کن. عدد، تخفیف، نظر مشتری و قانون ارسال را اختراع نکن. اگر داده نیست بگو نمی‌دانم. خروجی JSON با کلیدهای text و sources باشد. بدون ایموجی و بدون خط تیرهٔ بلند.';

export function readAiConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(`${PREFIX}ai`) || '{}');
    return {
      mode: parsed.mode || 'local',
      base: parsed.base || '',
      model: parsed.model || '',
      proxyUrl: parsed.proxyUrl || '',
    };
  } catch {
    return { mode: 'local', base: '', model: '', proxyUrl: '' };
  }
}

export function readAiKey() {
  return localStorage.getItem(`${PREFIX}ai_key`) || '';
}

export function writeAiConfig(config) {
  const { mode, base, model, proxyUrl } = config;
  localStorage.setItem(`${PREFIX}ai`, JSON.stringify({ mode, base, model, proxyUrl }));
}

export function writeAiKey(key) {
  if (!key) localStorage.removeItem(`${PREFIX}ai_key`);
  else localStorage.setItem(`${PREFIX}ai_key`, key);
}

function localResult(task, input, shop, extra) {
  if (task === 'caption') return generateCaptions(input, shop, extra.archiveHooks || []);
  if (task === 'dm') return generateDm(input, shop, extra.products || []);
  if (task === 'story') return generateStory(input, shop);
  if (task === 'comment') return commentToDm({ ...input, shop });
  if (task === 'chat') {
    return generateChat({ text: input.text, history: extra.history || [], shop, products: extra.products || [], items: extra.items || [] });
  }
  return { text: 'این کار را موتور محلی نمی‌شناسد.', sources: [], confidence: 0 };
}

function summarizeShop(shop, products) {
  return {
    name: shop?.name || '',
    handle: shop?.handle || '',
    niche: shop?.niche || '',
    tone: shop?.tone || '',
    rules: shop?.rules || {},
    products: (products || []).slice(0, 5).map((product) => ({
      name: product.name,
      price: product.price,
      benefits: product.benefits,
      stock: product.stock,
    })),
  };
}

async function callRemote(url, body, key) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const headers = { 'content-type': 'application/json' };
    if (key) headers.authorization = `Bearer ${key}`;
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) throw new Error('status');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function coerceRemote(data, task) {
  if (!data || typeof data !== 'object') throw new Error('shape');
  if (task === 'caption' && Array.isArray(data.variants)) {
    data.variants = data.variants.map((variant) => ({
      ...variant,
      caption: enforceCaption(variant.caption || variant.text || ''),
    }));
    return { ...data, usage: { provider: 'remote', task } };
  }
  if (typeof data.text === 'string') {
    return { ...data, text: humanize(data.text), usage: { provider: 'remote', task } };
  }
  throw new Error('shape');
}

export async function generate({ task, input, shop, extra = {}, settings = {} }) {
  const config = readAiConfig();
  const local = () => localResult(task, input, shop, extra);
  if (config.mode === 'local') return local();
  try {
    let payload;
    let url;
    if (config.mode === 'proxy') {
      url = config.proxyUrl || settings.proxyUrl;
      if (!url) throw new Error('no-proxy');
      payload = { task, input, shopContext: summarizeShop(shop, extra.products), tone: shop?.tone || input?.tone || '' };
    } else {
      url = `${String(config.base || '').replace(/\/$/, '')}/chat/completions`;
      const key = readAiKey();
      if (!url || !key) throw new Error('no-key');
      payload = {
        model: config.model || 'gpt-4o-mini',
        temperature: 0.4,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: JSON.stringify({ task, input, shop: summarizeShop(shop, extra.products) }) },
        ],
      };
      const data = await callRemote(url, payload, key);
      const content = data.choices?.[0]?.message?.content || '';
      const parsed = JSON.parse(content);
      return coerceRemote(parsed, task);
    }
    const data = await callRemote(url, payload, '');
    return coerceRemote(data, task);
  } catch {
    const fallback = local();
    fallback.fallback = 'ابری در دسترس نبود';
    return fallback;
  }
}
