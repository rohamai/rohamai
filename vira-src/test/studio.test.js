import test from 'node:test';
import assert from 'node:assert/strict';
import { advisePrice, analyzeCompetitors, auditPage, generateHooks, generateScript, generateSrt } from '../src/lib/studio.js';
import { demoMetrics, summarize } from '../src/lib/metrics.js';

test('hooks cover four styles and stay within ten', () => {
  const hooks = generateHooks({ topic: 'قیمت‌گذاری', audience: 'ادمین پیج' });
  assert.ok(hooks.length >= 8 && hooks.length <= 10);
  const styles = new Set(hooks.map((hook) => hook.style));
  for (const style of ['سوالی', 'جنجالی', 'عددی', 'داستانی']) assert.equal(styles.has(style), true);
  assert.match(hooks[0].text, /قیمت‌گذاری/);
});

test('script and srt stay structured', () => {
  const script = generateScript({ topic: 'قلاب ریلز', goal: 'آموزش', duration: 24 });
  assert.equal(script.shots.length, 4);
  assert.match(script.shots[0].t, /۰–۳/);
  const srt = generateSrt('یک دو سه چهار پنج شش هفت هشت');
  assert.match(srt, /00:00:00,000 --> 00:00:02,200/);
  assert.match(srt, /یک دو سه چهار پنج شش/);
});

test('audit and rivals return scores and five moves', () => {
  const audit = auditPage({ url: 'https://instagram.com/demo', note: 'قیمت و سفارش در بایو هست و توضیح این پیج برای فروش کیف روزمره نوشته شده تا مسیر خرید روشن باشد.' });
  assert.ok(audit.total >= 20 && audit.total <= 96);
  assert.ok(audit.scores.funnel > 48);
  assert.ok(audit.checklist.length >= 3);
  const rivals = analyzeCompetitors({ brand: 'ویرا', niche: 'آموزش پیج', competitors: ['@a', '@b'] });
  assert.equal(rivals.moves.length, 5);
  assert.match(rivals.position, /ویرا/);
});

test('pricing tiers stay above cost and use a lighter psychological number', () => {
  const advice = advisePrice({ name: 'کیف', cost: 200000, overhead: 20000, quality: 'معمولی', audience: 'خرید روزمره' });
  assert.equal(advice.unit, 220000);
  assert.equal(advice.breakeven, 220000);
  assert.deepEqual(advice.tiers.map((tier) => tier.label), ['اقتصادی', 'پیشنهادی', 'پرمیوم']);
  for (const tier of advice.tiers) {
    assert.ok(tier.price > advice.unit);
    assert.equal(tier.profit, tier.price - advice.unit);
    assert.equal(tier.margin, Math.round((tier.profit / tier.price) * 100));
  }
  assert.match(advice.tip, /تومان/);
});

test('an empty dashboard stays at zero', () => {
  const sum = summarize([]);
  assert.equal(sum.empty, true);
  assert.equal(sum.todayRevenue, 0);
  assert.equal(sum.monthSales, 0);
  assert.equal(sum.followerShare, null);
});

test('demo metrics summarize a month of revenue', () => {
  const rows = demoMetrics();
  assert.equal(rows.length, 30);
  const sum = summarize(rows);
  assert.ok(sum.monthRevenue > 0);
  assert.ok(sum.todayRevenue > 0);
  assert.ok(sum.reach > 0);
  assert.ok(sum.followerShare >= 0 && sum.followerShare <= 100);
});
