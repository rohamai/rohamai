import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPercent, evaluateDiscount, randomDiscountCode, codeAlphabetOk } from '../src/lib/discount.js';
import { nextLock } from '../src/lib/auth-lock.js';
import { sessionStatus } from '../src/lib/session.js';
import { includesFa, normalizeFa } from '../src/lib/search.js';
import { scrubBackup, validateBackup } from '../src/lib/schema.js';
import { sha256Hex, timingSafeEqual, OWNER_SHA256 } from '../src/lib/crypto.js';
import { summarizeUser, sumSummaries } from '../src/lib/admin-stats.js';
import { gregorianToJalali } from '../src/lib/jalali.js';

test('full discount activates without a remainder', () => {
  const quote = evaluateDiscount('SELLAR-TEST', {
    now: 10,
    userId: 'u1',
    planId: 'shop',
    period: 'month',
    discounts: [{ id: 'd1', code: 'SELLAR-TEST', percent: 100, active: true, plans: ['shop'], periods: ['month'], usedCount: 0 }],
    redemptions: [],
  });
  assert.equal(quote.ok, true);
  assert.equal(quote.direct, true);
  assert.equal(quote.amountAfter, 0);
});

test('partial discount rounds to a thousand tomans', () => {
  assert.equal(applyPercent(199000, 20), 159000);
  const quote = evaluateDiscount('HALF', {
    now: 10,
    userId: 'u1',
    planId: 'shop',
    period: 'month',
    discounts: [{ id: 'd2', code: 'HALF', percent: 20, active: true, plans: ['shop'], periods: ['month'], usedCount: 0 }],
    redemptions: [],
  });
  assert.equal(quote.direct, false);
  assert.equal(quote.amountBefore, 199000);
  assert.equal(quote.amountAfter, 159000);
});

test('used, expired and foreign codes fail clearly', () => {
  const base = { id: 'd', code: 'OLD', percent: 10, active: true, plans: ['pro'], periods: ['year'], usedCount: 1, maxUses: 1, expiresAt: 5 };
  assert.match(evaluateDiscount('NOPE', { now: 1, userId: 'u', planId: 'shop', period: 'month', discounts: [], redemptions: [] }).reason, /وجود ندارد/);
  assert.match(evaluateDiscount('OLD', { now: 9, userId: 'u', planId: 'pro', period: 'year', discounts: [base], redemptions: [] }).reason, /مهلت/);
});

test('generated codes avoid lookalike characters', () => {
  const code = randomDiscountCode();
  assert.match(code, /^SELLAR-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(codeAlphabetOk(code), true);
});

test('five failures lock the gate', () => {
  let state = { fails: 0, until: 0 };
  for (let i = 0; i < 4; i += 1) state = nextLock(state, 1000, false);
  assert.equal(state.blocked, false);
  state = nextLock(state, 1000, false);
  assert.equal(state.blocked, true);
  assert.equal(nextLock(state, 1000, false).blocked, true);
  assert.equal(nextLock(state, state.until + 1, true).fails, 0);
});

test('session buckets', () => {
  const now = 1_000_000;
  assert.equal(sessionStatus({ lastSeenAt: now - 10_000, endedAt: null }, now), 'online');
  assert.equal(sessionStatus({ lastSeenAt: now - 5 * 60_000, endedAt: null }, now), 'signed-in');
  assert.equal(sessionStatus({ lastSeenAt: now, endedAt: now }, now), 'ended');
});

test('persian search folds letters and digits', () => {
  assert.equal(normalizeFa('كيک ۱۲'), normalizeFa('کیک 12'));
  assert.equal(includesFa('کیف چرم', 'كيف'), true);
});

test('backup drops api keys and rejects a bad file', () => {
  const clean = scrubBackup({ version: 1, aiKey: 'secret', settings: [{ aiKey: 'x', id: 'app' }] });
  assert.equal(clean.aiKey, undefined);
  assert.equal(clean.settings[0].aiKey, undefined);
  assert.match(validateBackup({ version: 2 }), /نسخه/);
  assert.equal(validateBackup({ version: 1, users: [] }), '');
});

test('owner digest is only the published hash', async () => {
  assert.equal(OWNER_SHA256.length, 64);
  const wrong = await sha256Hex('not-the-owner-secret');
  assert.equal(timingSafeEqual(wrong, OWNER_SHA256), false);
  assert.equal(timingSafeEqual('abcd', 'abcd'), true);
});

test('admin totals add up', () => {
  const data = {
    shops: [{ id: 's', userId: 'u' }],
    items: [{ shopId: 's', type: 'caption' }, { shopId: 's', type: 'dm' }],
    threads: [{ userId: 'u' }],
    practice: [{ userId: 'u', score: 80 }],
    sessions: [],
  };
  const row = summarizeUser({ id: 'u', createdAt: 1 }, data, 10);
  const sum = sumSummaries([row]);
  assert.equal(sum.caption, 1);
  assert.equal(sum.dm, 1);
  assert.equal(sum.threads, 1);
  assert.equal(row.avg, 80);
});

test('known jalali date', () => {
  const j = gregorianToJalali(2026, 3, 21);
  assert.deepEqual(j, { jy: 1405, jm: 1, jd: 1 });
});
