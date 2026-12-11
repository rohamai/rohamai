import { priceOf } from './plans.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function roundToThousand(n) {
  return Math.round(Number(n) / 1000) * 1000;
}

export function applyPercent(amount, percent) {
  const p = Math.min(100, Math.max(0, Number(percent) || 0));
  return roundToThousand((Number(amount) * (100 - p)) / 100);
}

function chunk(length) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function randomDiscountCode() {
  return `SELLAR-${chunk(4)}-${chunk(4)}`;
}

export function randomActivationCode() {
  return chunk(12);
}

export function codeAlphabetOk(code) {
  return !/[O0I1]/i.test(String(code || ''));
}

export function evaluateDiscount(code, ctx) {
  const normalized = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return { ok: false, reason: 'کد را بنویس.' };
  const discount = (ctx.discounts || []).find((item) => String(item.code).toUpperCase() === normalized);
  if (!discount) {
    return { ok: false, reason: 'این کد وجود ندارد. فقط کدی کار می‌کند که در مدیریت ساخته شده باشد.' };
  }
  if (!discount.active) return { ok: false, reason: 'این کد غیرفعال است.' };
  if (discount.expiresAt && ctx.now > discount.expiresAt) return { ok: false, reason: 'مهلت این کد تمام شده.' };
  if (discount.maxUses && Number(discount.usedCount || 0) >= Number(discount.maxUses)) {
    return { ok: false, reason: 'ظرفیت این کد پر شده.' };
  }
  const plans = discount.plans?.length ? discount.plans : ['shop', 'pro'];
  if (!plans.includes(ctx.planId)) return { ok: false, reason: 'این کد برای این پلن نیست.' };
  const periods = discount.periods?.length ? discount.periods : ['month', 'year'];
  if (!periods.includes(ctx.period)) return { ok: false, reason: 'این کد برای این دوره نیست.' };
  const used = (ctx.redemptions || []).some(
    (row) => row.discountId === discount.id && row.userId === ctx.userId && row.status !== 'rejected',
  );
  if (used) return { ok: false, reason: 'این کد را قبلاً استفاده کرده‌ای.' };
  const amountBefore = priceOf(ctx.planId, ctx.period);
  const amountAfter = applyPercent(amountBefore, discount.percent);
  return {
    ok: true,
    discount,
    amountBefore,
    amountAfter,
    direct: Number(discount.percent) >= 100 || amountAfter === 0,
  };
}
