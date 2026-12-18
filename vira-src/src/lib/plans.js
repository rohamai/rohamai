export const PLANS = {
  free: {
    id: 'free',
    name: 'رایگان',
    monthly: 0,
    yearly: 0,
    perMonthYearly: 0,
    shops: 1,
    gens: 15,
    memory: 30,
    practicePerDay: 3,
    calendar: false,
    collabs: 0,
    blurb: 'شروع بدون کارت',
  },
  base: {
    id: 'base',
    name: 'پایه',
    monthly: 249000,
    yearly: 2490000,
    perMonthYearly: 207000,
    shops: 1,
    gens: 80,
    memory: 150,
    practicePerDay: 20,
    calendar: true,
    collabs: 0,
    blurb: 'برای ادمینی که تازه منظم شده',
  },
  shop: {
    id: 'shop',
    name: 'فروشگاهی',
    monthly: 199000,
    yearly: 1990000,
    perMonthYearly: 166000,
    shops: 1,
    gens: 200,
    memory: 500,
    practicePerDay: Infinity,
    calendar: true,
    collabs: 0,
    popular: true,
    blurb: 'برای پیجی که هر روز می‌نویسد',
  },
  pro: {
    id: 'pro',
    name: 'پرو',
    monthly: 490000,
    yearly: 4900000,
    perMonthYearly: 408000,
    shops: 3,
    gens: 800,
    memory: 5000,
    practicePerDay: Infinity,
    calendar: true,
    collabs: 2,
    fairUse: true,
    blurb: 'سه پیج، حافظهٔ گسترده، دو همکار',
  },
};

export function resolveLimits(planId, settings) {
  const base = { ...(PLANS[planId] || PLANS.free) };
  const custom = settings?.limits?.[base.id];
  if (custom?.gens) base.gens = Number(custom.gens);
  if (custom?.memory) base.memory = Number(custom.memory);
  return base;
}

export function effectivePlan(user, now = Date.now()) {
  if (!user) return 'free';
  const plan = user.plan || 'free';
  if (user.role === 'admin') return plan === 'free' ? 'pro' : plan;
  if (plan === 'free') return 'free';
  if (user.planUntil && user.planUntil < now) return 'free';
  return plan;
}

export function priceOf(planId, period) {
  const plan = PLANS[planId];
  if (!plan || planId === 'free') return 0;
  return period === 'year' ? plan.yearly : plan.monthly;
}

export function periodEnd(period, from = Date.now()) {
  const date = new Date(from);
  if (period === 'year') date.setFullYear(date.getFullYear() + 1);
  else date.setMonth(date.getMonth() + 1);
  return date.getTime();
}

export function profileCompleteness(shop, productCount) {
  const checks = [
    ['نام فروشگاه', shop?.name],
    ['آیدی پیج', shop?.handle],
    ['حوزه', shop?.niche],
    ['لحن', shop?.tone],
    ['مخاطب', shop?.audience],
    ['ساعات پاسخ', shop?.hours],
    ['قانون ارسال', shop?.rules?.shipping],
    ['قانون پرداخت', shop?.rules?.payment],
    ['قانون بازگشت', shop?.rules?.returns],
    ['حداقل یک محصول', productCount > 0],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  const percent = Math.round(((checks.length - missing.length) / checks.length) * 100);
  return { percent, missing };
}

export function memoryUsage(shop, products, items) {
  const keys = ['shipping', 'payment', 'returns', 'discount', 'warranty', 'forbidden', 'preferred', 'notes'];
  const ruleCount = keys.filter((key) => String(shop?.rules?.[key] || '').trim()).length;
  return (products?.length || 0) + (items?.length || 0) + ruleCount;
}

export function usageBand(used, limit) {
  if (!limit) return 'ok';
  const ratio = used / limit;
  if (ratio >= 1) return 'full';
  if (ratio >= 0.9) return 'high';
  if (ratio >= 0.7) return 'mid';
  return 'ok';
}
