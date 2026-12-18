import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consumeCoupon, createCoupon, loadBlog, loadCourses, makeFreeCourseCoupon, quoteCoupon,
  routeAfterLogin, saveCoupons, seedBlog, seedCourses, validateCouponDraft,
} from '../src/lib/catalog.js';
import { isOwnerEmail } from '../src/lib/crypto.js';

function memoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

test('owner sign-in opens the admin panel', () => {
  assert.equal(routeAfterLogin('admin'), '#/app/admin');
  assert.equal(routeAfterLogin('user'), '#/app');
  assert.equal(isOwnerEmail('HANNELMAFAKHERI@GMAIL.COM'), true);
  assert.equal(isOwnerEmail('hannelmafakheri@gmail.com'), true);
  assert.equal(isOwnerEmail('other@example.com'), false);
});

test('a 100 percent course code drops any paid course to zero', () => {
  const coupon = makeFreeCourseCoupon([]);
  const quote = quoteCoupon('vira100', { coupons: [{ ...coupon, id: 'c1' }], scope: 'courses', price: 890000 });
  assert.equal(quote.ok, true);
  assert.equal(quote.free, true);
  assert.equal(quote.amountAfter, 0);
  assert.equal(quote.discount, 890000);
  const partial = quoteCoupon('HALF', {
    coupons: [{ code: 'HALF', kind: 'percent', amount: 20, scope: 'both', active: true, usedCount: 0, maxUses: null }],
    scope: 'subs',
    price: 490000,
  });
  assert.equal(partial.amountBefore, 490000);
  assert.equal(partial.discount, 98000);
  assert.equal(partial.amountAfter, 392000);
});

test('usage limit, scope and inactive codes fail clearly', () => {
  const full = { code: 'ONCE', kind: 'fixed', amount: 50000, scope: 'courses', active: true, usedCount: 1, maxUses: 1 };
  assert.match(quoteCoupon('once', { coupons: [full], scope: 'courses', price: 490000 }).reason, /سقف/);
  assert.match(quoteCoupon('once', { coupons: [{ ...full, usedCount: 0, scope: 'subs' }], scope: 'courses', price: 1000 }).reason, /دوره/);
  assert.match(quoteCoupon('once', { coupons: [{ ...full, usedCount: 0, active: false }], scope: 'courses', price: 1000 }).reason, /غیرفعال/);
  assert.equal(validateCouponDraft({ code: 'VIRA20', kind: 'percent', amount: 120, scope: 'both' }).ok, false);
});

test('coupon use count is stored and starter lessons are readable', () => {
  global.localStorage = memoryStorage();
  const made = createCoupon(makeFreeCourseCoupon([]));
  assert.equal(made.ok, true);
  const spent = consumeCoupon(made.coupon.id);
  assert.equal(spent.coupon.usedCount, 1);
  const again = quoteCoupon(made.coupon.code, { coupons: JSON.parse(localStorage.getItem('vira_coupons_v1')), scope: 'courses', price: 1000 });
  assert.equal(again.ok, true);
  saveCoupons([{ ...made.coupon, usedCount: 2, maxUses: 2 }]);
  assert.match(quoteCoupon(made.coupon.code, { coupons: JSON.parse(localStorage.getItem('vira_coupons_v1')), scope: 'courses', price: 1000 }).reason, /سقف/);
  const posts = seedBlog();
  assert.ok(posts.length >= 4);
  assert.ok(posts.every((post) => post.author === 'رهام مفاخری' && post.sections.length >= 3 && post.sections.every((section) => section.paragraphs.length >= 2)));
  const courses = seedCourses();
  assert.ok(courses.length >= 2);
  assert.ok(courses.every((course) => course.lessons.length >= 3 && course.lessons.every((lesson) => lesson.paragraphs.join(' ').length > 80)));
  assert.equal(loadBlog().length, posts.length);
  assert.equal(loadCourses().some((course) => course.price === 0), true);
  delete global.localStorage;
});
