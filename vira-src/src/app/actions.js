import * as repo from '../data/repo.js';
import { generate, readAiConfig, writeAiConfig, writeAiKey } from '../ai/service.js';
import { guestOwner, key, saveSessionToken, sessionToken, state } from './state.js';
import { hashPassword, isOwnerEmail, ownerPasswordMatches, randomToken, sha256Hex, timingSafeEqual, verifyPassword } from '../lib/crypto.js';
import { classifyLead, dayKey, deviceLabel, monthKey, normalizeLogin, passwordIssue } from '../lib/format.js';
import { nextLock } from '../lib/auth-lock.js';
import { PLANS, effectivePlan, memoryUsage, periodEnd, resolveLimits } from '../lib/plans.js';
import { evaluateDiscount, randomActivationCode, randomDiscountCode } from '../lib/discount.js';
import { TERMS_VERSION } from '../lib/constants.js';
import { DRILLS, scorePractice } from '../lib/engine.js';

export class AppError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code || 'app';
  }
}

let heartbeat;

export async function boot() {
  await repo.init();
  state.settings = await repo.getSettings();
  state.digits = localStorage.getItem(key('digits')) === 'lat' ? 'lat' : 'fa';
  const token = sessionToken();
  if (token) {
    const session = await repo.findSessionByToken(token);
    if (session && !session.endedAt) await adopt(session);
    else saveSessionToken('');
  }
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = setInterval(() => { touch().catch(() => {}); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) touch().catch(() => {}); });
}

async function adopt(session) {
  state.session = session;
  state.role = session.role;
  state.ownerId = session.ownerId;
  if (session.userId) {
    state.user = await repo.get('users', session.userId);
    if (state.user?.disabled || state.user?.pendingDeleteUntil && state.user.pendingDeleteUntil < Date.now()) {
      if (state.user?.pendingDeleteUntil && state.user.pendingDeleteUntil < Date.now()) await repo.wipeOwner(state.user.id);
      await logout();
      return;
    }
  } else state.user = null;
  await loadShopContext();
  await touch();
}

export async function loadShopContext() {
  if (!state.ownerId) {
    state.shops = [];
    state.shop = null;
    state.products = [];
    state.items = [];
    state.usageCount = 0;
    state.memoryCount = 0;
    state.draftDms = 0;
    return;
  }
  state.shops = (await repo.all('shops')).filter((shop) => shop.userId === state.ownerId);
  const chosen = localStorage.getItem(key('shop'));
  state.shop = state.shops.find((shop) => shop.id === chosen) || state.shops[0] || null;
  if (state.shop) localStorage.setItem(key('shop'), state.shop.id);
  state.products = state.shop ? (await repo.byIndex('products', 'shopId', state.shop.id)) : [];
  state.items = state.shop ? (await repo.byIndex('items', 'shopId', state.shop.id)) : [];
  state.items.sort((a, b) => b.createdAt - a.createdAt);
  const month = monthKey();
  state.usageCount = (await repo.all('usage')).filter((row) => row.ownerId === state.ownerId && row.month === month).length;
  state.memoryCount = memoryUsage(state.shop, state.products, state.items);
  state.draftDms = state.items.filter((item) => item.type === 'dm' && item.status === 'draft').length;
  state.settings = await repo.getSettings();
}

export function currentPlan() {
  return effectivePlan(state.user);
}

export function currentLimits() {
  return resolveLimits(state.role === 'admin' ? 'pro' : currentPlan(), state.settings);
}

async function touch() {
  if (!state.session || state.session.endedAt) return;
  state.session.lastSeenAt = Date.now();
  state.session = await repo.put('sessions', state.session);
  const fresh = await repo.get('sessions', state.session.id);
  if (fresh?.endedAt) await logout();
}

function readLock() {
  try { return JSON.parse(localStorage.getItem(key('lock')) || '{}'); } catch { return {}; }
}

function writeLock(value) {
  localStorage.setItem(key('lock'), JSON.stringify(value));
}

async function openSession({ user, role, ownerId }) {
  const session = await repo.put('sessions', {
    token: randomToken(),
    userId: user?.id || null,
    ownerId,
    role,
    device: deviceLabel(navigator.userAgent),
    lastSeenAt: Date.now(),
    endedAt: null,
  });
  saveSessionToken(session.token);
  await adopt(session);
  return session;
}

function readLocalUsers() {
  try {
    const rows = JSON.parse(localStorage.getItem('sellar_users') || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeLocalUser(user) {
  const list = readLocalUsers().filter((row) => row.id !== user.id && row.login !== user.login);
  list.push({
    id: user.id,
    name: user.name || '',
    login: user.login,
    email: user.email || '',
    phone: user.phone || '',
    passHash: user.passHash || null,
    role: user.role || 'user',
    plan: user.plan || 'free',
    planUntil: user.planUntil || null,
    createdAt: user.createdAt || Date.now(),
  });
  localStorage.setItem('sellar_users', JSON.stringify(list));
}

async function findAccount(login) {
  const stored = await repo.findUserByLogin(login);
  if (stored) return stored;
  const local = readLocalUsers().find((row) => row.login === login);
  if (!local) return null;
  return repo.put('users', local);
}

export async function register({ login, password, name, accept }) {
  if (accept === false) throw new AppError('برای ساخت حساب، قوانین را بپذیر.');
  if (!String(name || '').trim()) throw new AppError('نام را بنویس.');
  if (!String(login || '').trim()) throw new AppError('شمارهٔ موبایل یا ایمیل را بنویس.');
  if (!String(password || '').trim()) throw new AppError('رمز را بنویس.');
  if (state.settings && state.settings.signupOpen === false) throw new AppError('ثبت‌نام موقتاً بسته است.');
  const issue = passwordIssue(password);
  if (issue) throw new AppError(issue);
  const normalized = normalizeLogin(login);
  if (!normalized || (!normalized.includes('@') && !/^09\d{9}$/.test(normalized))) {
    throw new AppError('شمارهٔ موبایل یا ایمیل را درست بنویس.');
  }
  if (isOwnerEmail(normalized)) throw new AppError('این نشانی رزرو شده است.');
  if (await findAccount(normalized)) throw new AppError('با این نشانی قبلاً حساب ساخته شده. از ورود استفاده کن.');
  const pass = await hashPassword(password);
  const user = await repo.put('users', {
    login: normalized,
    phone: /^09/.test(normalized) ? normalized : '',
    email: normalized.includes('@') ? normalized : '',
    name: String(name).trim(),
    passHash: pass,
    role: 'user',
    plan: 'free',
    planUntil: null,
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: Date.now(),
    disabled: false,
  });
  writeLocalUser(user);
  const guest = localStorage.getItem(key('guest'));
  await openSession({ user, role: 'user', ownerId: user.id });
  return { user, guest };
}

export async function transferGuest(toUserId) {
  const guest = localStorage.getItem(key('guest'));
  if (!guest) return;
  for (const shop of (await repo.all('shops')).filter((row) => row.userId === guest)) {
    shop.userId = toUserId;
    await repo.put('shops', shop);
  }
  for (const row of (await repo.all('threads')).filter((item) => item.userId === guest)) {
    row.userId = toUserId;
    await repo.put('threads', row);
  }
  for (const row of (await repo.all('practice')).filter((item) => item.userId === guest)) {
    row.userId = toUserId;
    await repo.put('practice', row);
  }
  for (const row of (await repo.all('usage')).filter((item) => item.ownerId === guest)) {
    row.ownerId = toUserId;
    await repo.put('usage', row);
  }
  localStorage.removeItem(key('guest'));
  await loadShopContext();
}

export async function login({ login, password }) {
  const lock = nextLock(readLock(), Date.now(), false);
  if (readLock().until && Date.now() < readLock().until) throw new AppError('ورود تا ۱۵ دقیقه قفل شد.');
  const normalized = normalizeLogin(login);
  if (!normalized || !String(password || '').trim()) throw new AppError('شماره یا ایمیل و رمز را بنویس.');
  let ok = false;
  if (isOwnerEmail(normalized)) ok = await ownerPasswordMatches(password);
  else {
    const user = await findAccount(normalized);
    ok = Boolean(user && !user.disabled && await verifyPassword(password, user.passHash));
  }
  const next = nextLock(readLock(), Date.now(), ok);
  writeLock(next);
  if (!ok) throw new AppError(next.justLocked ? 'ورود تا ۱۵ دقیقه قفل شد.' : 'اطلاعات ورود درست نیست.');
  if (isOwnerEmail(normalized)) {
    let user = await findAccount(normalized);
    if (!user) {
      user = await repo.put('users', {
        login: normalized,
        email: normalized,
        name: 'رهام مفاخری',
        role: 'admin',
        plan: 'pro',
        planUntil: periodEnd('year', Date.now() + 1000 * 60 * 60 * 24 * 365 * 8),
        termsVersion: TERMS_VERSION,
        termsAcceptedAt: Date.now(),
        disabled: false,
      });
    }
    user.role = 'admin';
    await repo.put('users', user);
    writeLocalUser(user);
    await openSession({ user, role: 'admin', ownerId: user.id });
    return;
  }
  const user = await findAccount(normalized);
  writeLocalUser(user);
  await openSession({ user, role: 'user', ownerId: user.id });
}

export async function enterGuest() {
  const ownerId = guestOwner();
  await openSession({ user: null, role: 'guest', ownerId });
}

export async function logout() {
  if (state.session) {
    state.session.endedAt = Date.now();
    await repo.put('sessions', state.session);
  }
  saveSessionToken('');
  state.session = null;
  state.user = null;
  state.role = null;
  state.ownerId = null;
  await loadShopContext();
}

export async function ensureShop(seed = {}) {
  if (state.shop) return state.shop;
  if (!state.ownerId) throw new AppError('اول وارد شو یا مهمان بمان.');
  const limits = currentLimits();
  if (state.shops.length >= limits.shops) throw new AppError('سقف تعداد پیج این پلن پر شده.');
  const shop = await repo.put('shops', {
    userId: state.ownerId,
    name: seed.name || '',
    handle: seed.handle || '',
    niche: seed.niche || 'سایر',
    tone: seed.tone || 'صمیمی',
    audience: seed.audience || '',
    hours: seed.hours || '',
    rules: { shipping: '', payment: '', returns: '', discount: '', warranty: '', forbidden: '', preferred: '', notes: '', ...(seed.rules || {}) },
    collaborators: [],
  });
  localStorage.setItem(key('shop'), shop.id);
  await loadShopContext();
  return state.shop;
}

export async function saveShop(patch) {
  const shop = await ensureShop();
  const next = { ...shop, ...patch, rules: { ...shop.rules, ...(patch.rules || {}) }, userId: state.ownerId };
  await repo.put('shops', next);
  await loadShopContext();
}

export async function selectShop(id) {
  localStorage.setItem(key('shop'), id);
  await loadShopContext();
}

export async function addShop(name) {
  const limits = currentLimits();
  if (state.shops.length >= limits.shops) throw new AppError('سقف تعداد پیج این پلن پر شده.');
  const shop = await repo.put('shops', {
    userId: state.ownerId,
    name: name || 'پیج تازه',
    handle: '',
    niche: 'سایر',
    tone: 'صمیمی',
    audience: '',
    hours: '',
    rules: { shipping: '', payment: '', returns: '', discount: '', warranty: '', forbidden: '', preferred: '', notes: '' },
    collaborators: [],
  });
  localStorage.setItem(key('shop'), shop.id);
  await loadShopContext();
}

async function assertRoom(kind, addMemory) {
  const limits = currentLimits();
  if (state.role !== 'admin' && state.usageCount >= limits.gens) {
    throw new AppError(`سقف ${limits.gens} تولید این ماه پر شده.`, 'quota');
  }
  if (state.role !== 'admin' && state.memoryCount + addMemory > limits.memory) {
    throw new AppError('حافظهٔ پیج به سقف پلن رسیده.', 'memory');
  }
  if (!state.shop) await ensureShop();
  return kind;
}

export async function makeCaptions(input) {
  await assertRoom('caption', 3);
  const result = await generate({
    task: 'caption',
    input,
    shop: state.shop,
    extra: { archiveHooks: state.items.filter((item) => item.type === 'caption').map((item) => item.meta?.hook).filter(Boolean), products: state.products },
    settings: state.settings,
  });
  const saved = [];
  for (const variant of result.variants || []) {
    saved.push(await repo.put('items', {
      shopId: state.shop.id,
      type: 'caption',
      title: variant.hook,
      body: variant.caption,
      meta: { ...variant, sources: result.sources, tone: input.tone, goal: input.goal, product: input.name },
      tags: [input.tone, input.goal].filter(Boolean),
      pinned: false,
      status: 'draft',
    }));
  }
  await repo.put('usage', { ownerId: state.ownerId, kind: 'caption', month: monthKey() });
  await loadShopContext();
  return { result, saved };
}

export async function makeDm(input) {
  await assertRoom('dm', 1);
  const result = await generate({ task: 'dm', input, shop: state.shop, extra: { products: state.products }, settings: state.settings });
  if (!result.unknown) {
    await repo.put('items', {
      shopId: state.shop.id,
      type: 'dm',
      title: input.text.slice(0, 80),
      body: result.variants?.[0]?.text || '',
      meta: result,
      tags: [result.label, result.lead].filter(Boolean),
      pinned: false,
      status: 'draft',
    });
    await repo.put('usage', { ownerId: state.ownerId, kind: 'dm', month: monthKey() });
    await loadShopContext();
  }
  return result;
}

export async function makeStory(input) {
  await assertRoom('story', 1);
  const result = await generate({ task: 'story', input, shop: state.shop, extra: { products: state.products }, settings: state.settings });
  await repo.put('items', {
    shopId: state.shop.id,
    type: 'story',
    title: input.name || 'استوری',
    body: (result.frames || []).map((frame) => `${frame.n}. ${frame.role}: ${frame.onScreen}`).join('\n'),
    meta: result,
    tags: [input.goal].filter(Boolean),
    pinned: false,
    status: 'draft',
  });
  await repo.put('usage', { ownerId: state.ownerId, kind: 'story', month: monthKey() });
  await loadShopContext();
  return result;
}

export async function makeCommentDm(input) {
  return generate({ task: 'comment', input, shop: state.shop, extra: { products: state.products }, settings: state.settings });
}

export async function saveItemStatus(id, status) {
  const item = await repo.get('items', id);
  if (!item) return;
  item.status = status;
  await repo.put('items', item);
  await loadShopContext();
}

export async function updateItem(id, patch) {
  const item = await repo.get('items', id);
  if (!item) return;
  Object.assign(item, patch);
  await repo.put('items', item);
  await loadShopContext();
}

export async function deleteItem(id) {
  const item = await repo.get('items', id);
  await repo.remove('items', id);
  await loadShopContext();
  return item;
}

export async function restoreItem(item) {
  if (!item) return;
  await repo.put('items', item);
  await loadShopContext();
}

export async function saveProduct(data) {
  if (!state.shop) await ensureShop();
  const limits = currentLimits();
  const adding = data.id ? 0 : 1;
  if (state.role !== 'admin' && state.memoryCount + adding > limits.memory) throw new AppError('حافظهٔ پیج به سقف پلن رسیده.');
  const row = await repo.put('products', { ...data, shopId: state.shop.id });
  await loadShopContext();
  return row;
}

export async function deleteProduct(id) {
  const row = await repo.get('products', id);
  if (row?.imageRef) await repo.remove('blobs', row.imageRef);
  await repo.remove('products', id);
  await loadShopContext();
  return row;
}

export async function saveBlob(blob) {
  return repo.put('blobs', { type: blob.type, data: blob });
}

export async function readBlob(id) {
  return repo.get('blobs', id);
}

export async function listThreads() {
  if (!state.ownerId) return [];
  const rows = (await repo.all('threads')).filter((row) => row.userId === state.ownerId);
  rows.sort((a, b) => b.updatedAt - a.updatedAt);
  return rows;
}

export async function threadMessages(threadId) {
  const rows = await repo.byIndex('messages', 'threadId', threadId);
  rows.sort((a, b) => a.createdAt - b.createdAt);
  return rows;
}

export async function sendChat(threadId, text) {
  if (!state.shop) await ensureShop();
  let thread = threadId ? await repo.get('threads', threadId) : null;
  if (!thread) {
    thread = await repo.put('threads', { userId: state.ownerId, shopId: state.shop.id, title: text.slice(0, 42) });
  }
  await repo.put('messages', { threadId: thread.id, role: 'user', text, sources: [] });
  const history = await threadMessages(thread.id);
  const result = await generate({
    task: 'chat',
    input: { text },
    shop: state.shop,
    extra: { history, products: state.products, items: state.items },
    settings: state.settings,
  });
  const counts = result.kind === 'caption' || result.kind === 'dm' || result.kind === 'story';
  if (counts) {
    const limits = currentLimits();
    if (state.role !== 'admin' && state.usageCount >= limits.gens) {
      await repo.put('messages', { threadId: thread.id, role: 'assistant', text: 'سقف تولید این ماه پر شده. از پلن‌ها ارتقا بده یا ماه بعد دوباره بخواه.', sources: [] });
    } else {
      await repo.put('usage', { ownerId: state.ownerId, kind: result.kind, month: monthKey() });
      await repo.put('messages', { threadId: thread.id, role: 'assistant', text: result.text, sources: result.sources || [], kind: result.kind });
    }
  } else {
    await repo.put('messages', { threadId: thread.id, role: 'assistant', text: result.text, sources: result.sources || [], kind: result.kind || 'chat' });
  }
  thread.updatedAt = Date.now();
  await repo.put('threads', thread);
  await loadShopContext();
  return thread.id;
}

export async function deleteThread(id) {
  const messages = await repo.byIndex('messages', 'threadId', id);
  for (const message of messages) await repo.remove('messages', message.id);
  const thread = await repo.get('threads', id);
  await repo.remove('threads', id);
  return { thread, messages };
}

export async function saveMessageToArchive(message) {
  if (!state.shop) await ensureShop();
  return repo.put('items', {
    shopId: state.shop.id,
    type: 'post',
    title: message.text.slice(0, 60),
    body: message.text,
    meta: { sources: message.sources || [], from: 'chat' },
    tags: ['گفتگو'],
    pinned: false,
    status: 'saved',
  });
}

export function drills() {
  return DRILLS;
}

export async function submitPractice(drillId, answer) {
  const drill = DRILLS.find((item) => item.id === drillId);
  if (!drill) throw new AppError('این تمرین پیدا نشد.');
  const limits = currentLimits();
  if (Number.isFinite(limits.practicePerDay)) {
    const today = dayKey();
    const count = (await repo.all('practice')).filter((row) => row.userId === state.ownerId && dayKey(row.createdAt) === today).length;
    if (count >= limits.practicePerDay) throw new AppError('سهمیهٔ تمرین امروز تمام شده.');
  }
  const scored = scorePractice(drill, answer);
  const row = await repo.put('practice', {
    userId: state.ownerId,
    kind: drill.kind,
    prompt: drill.prompt,
    answer,
    score: scored.score,
    feedback: scored.feedback,
    drillId,
  });
  return { ...scored, row };
}

export async function practiceRows() {
  if (!state.ownerId) return [];
  const rows = (await repo.all('practice')).filter((row) => row.userId === state.ownerId);
  rows.sort((a, b) => a.createdAt - b.createdAt);
  return rows;
}

export async function quoteCode(planId, period, code) {
  if (!state.user) throw new AppError('برای کد تخفیف باید حساب داشته باشی.');
  const discounts = await repo.all('discounts');
  const redemptions = await repo.all('redemptions');
  return evaluateDiscount(code, { discounts, redemptions, userId: state.user.id, planId, period, now: Date.now() });
}

async function consumeDiscount(quote, planId, period, status) {
  if (!quote?.discount) return null;
  quote.discount.usedCount = Number(quote.discount.usedCount || 0) + 1;
  await repo.put('discounts', quote.discount);
  return repo.put('redemptions', {
    discountId: quote.discount.id,
    userId: state.user.id,
    planId,
    period,
    amountBefore: quote.amountBefore,
    amountAfter: quote.amountAfter,
    status,
  });
}

export async function activateFree(planId, period, code) {
  const quote = code ? await quoteCode(planId, period, code) : { ok: true, amountBefore: 0, amountAfter: 0, direct: false };
  if (code && !quote.ok) throw new AppError(quote.reason);
  if (code && !quote.direct) return { quote, activated: false };
  if (!code) throw new AppError('کد ۱۰۰٪ لازم است تا پلن بدون کارت فعال شود.');
  state.user.plan = planId;
  state.user.planUntil = periodEnd(period);
  await repo.put('users', state.user);
  writeLocalUser(state.user);
  localStorage.setItem(key(`plan_${state.user.id}`), JSON.stringify({ plan: planId, planUntil: state.user.planUntil, at: Date.now() }));
  await consumeDiscount(quote, planId, period, 'activated');
  await loadShopContext();
  return { quote, activated: true };
}

export async function startPayment({ planId, period, code, ref, last4 }) {
  if (!state.user) throw new AppError('اول حساب بساز.');
  if (!ref || String(ref).trim().length < 4) throw new AppError('شمارهٔ پیگیری را بنویس.');
  const digits = String(last4 || '').replace(/\D/g, '');
  if (digits.length !== 4) throw new AppError('۴ رقم آخر کارت را بنویس.');
  const card = state.settings?.card || {};
  if (!card.number) throw new AppError('شمارهٔ کارت هنوز در تنظیمات مدیریت ثبت نشده.');
  let quote = { ok: true, amountBefore: 0, amountAfter: 0, discount: null };
  if (code) {
    quote = await quoteCode(planId, period, code);
    if (!quote.ok) throw new AppError(quote.reason);
    if (quote.direct) return activateFree(planId, period, code);
  } else {
    const { priceOf } = await import('../lib/plans.js');
    const amount = priceOf(planId, period);
    quote = { ok: true, amountBefore: amount, amountAfter: amount, discount: null, direct: false };
  }
  const redemption = quote.discount ? await consumeDiscount(quote, planId, period, 'pending') : null;
  const payment = await repo.put('payments', {
    userId: state.user.id,
    planId,
    period,
    amount: quote.amountAfter,
    discountId: quote.discount?.id || null,
    redemptionId: redemption?.id || null,
    ref: String(ref).trim(),
    receiptLast4: digits,
    status: 'pending',
  });
  return { payment, quote, card };
}

export async function activatePlan(planId, period = 'month') {
  if (!state.user) throw new AppError('اول حساب بساز.');
  if (!PLANS[planId] || planId === 'free') throw new AppError('این پلن از اینجا فعال نمی‌شود.');
  state.user.plan = planId;
  state.user.planUntil = periodEnd(period);
  await repo.put('users', state.user);
  writeLocalUser(state.user);
  localStorage.setItem(key(`plan_${state.user.id}`), JSON.stringify({ plan: planId, planUntil: state.user.planUntil, at: Date.now() }));
  await loadShopContext();
  return state.user;
}

export async function activateWithCode(plain) {
  if (!state.user) throw new AppError('اول وارد حساب شو.');
  const code = String(plain || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
  const payments = (await repo.all('payments')).filter((row) => row.userId === state.user.id && row.status === 'approved' && !row.activationUsed);
  for (const payment of payments) {
    const digest = await sha256Hex(`${code}|${payment.userId}|${payment.planId}|${payment.period}`);
    if (payment.activationCodeHash && timingSafeEqual(digest, payment.activationCodeHash)) {
      payment.activationUsed = true;
      payment.status = 'activated';
      await repo.put('payments', payment);
      state.user.plan = payment.planId;
      state.user.planUntil = periodEnd(payment.period);
      await repo.put('users', state.user);
      await loadShopContext();
      return payment;
    }
  }
  throw new AppError('کد فعال‌سازی درست نیست یا قبلاً استفاده شده.');
}

export async function createLead(value, source) {
  const lead = classifyLead(value);
  if (!lead) throw new AppError('شماره را با ۰۹ بنویس، یا آیدی پیج را با حروف انگلیسی، عدد، نقطه و زیرخط.');
  const row = await repo.put('leads', { ...lead, source, createdAt: Date.now() });
  const endpoint = state.settings?.leadsEndpoint;
  if (endpoint) {
    try {
      await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lead) });
    } catch { /* ذخیرهٔ محلی انجام شده */ }
  }
  return row;
}

export async function exportBackup() {
  return repo.exportAll();
}

export async function importBackup(data) {
  await repo.importAll(data);
  await boot();
}

export async function scheduleDelete() {
  if (!state.user) throw new AppError('حساب مهمان با پاک کردن دادهٔ مرورگر حذف می‌شود.');
  state.user.pendingDeleteUntil = Date.now() + 30000;
  await repo.put('users', state.user);
  return state.user.pendingDeleteUntil;
}

export async function undoDelete() {
  if (!state.user) return;
  state.user.pendingDeleteUntil = null;
  await repo.put('users', state.user);
}

export async function saveProfile(patch) {
  if (!state.user) throw new AppError('برای پروفایل حساب بساز.');
  if (patch.password) {
    const issue = passwordIssue(patch.password);
    if (issue) throw new AppError(issue);
    state.user.passHash = await hashPassword(patch.password);
  }
  if (patch.name != null) state.user.name = patch.name;
  await repo.put('users', state.user);
}

export function saveAi(config, keyValue) {
  writeAiConfig(config);
  if (keyValue != null) writeAiKey(keyValue);
}

export async function adminBundle() {
  if (state.role !== 'admin') throw new AppError('این بخش در دسترس تو نیست.');
  const [users, sessions, shops, products, items, threads, messages, practice, leads, discounts, redemptions, payments] = await Promise.all([
    repo.all('users'), repo.all('sessions'), repo.all('shops'), repo.all('products'), repo.all('items'),
    repo.all('threads'), repo.all('messages'), repo.all('practice'), repo.all('leads'), repo.all('discounts'),
    repo.all('redemptions'), repo.all('payments'),
  ]);
  return { users, sessions, shops, products, items, threads, messages, practice, leads, discounts, redemptions, payments, settings: state.settings };
}

export async function adminSaveDiscount(input) {
  if (state.role !== 'admin') throw new AppError('این بخش در دسترس تو نیست.');
  const percent = Number(input.percent);
  if (!percent || percent < 1 || percent > 100) throw new AppError('درصد بین ۱ و ۱۰۰ باشد.');
  const code = (input.code || randomDiscountCode()).trim().toUpperCase();
  const row = await repo.put('discounts', {
    id: input.id,
    code,
    percent,
    plans: input.plans?.length ? input.plans : ['shop', 'pro'],
    periods: input.periods?.length ? input.periods : ['month', 'year'],
    maxUses: input.maxUses ? Number(input.maxUses) : 0,
    usedCount: input.usedCount || 0,
    expiresAt: input.expiresAt ? new Date(input.expiresAt).getTime() : null,
    active: input.active !== false,
    note: input.note || '',
    createdBy: state.user?.id || 'admin',
  });
  return row;
}

export async function adminSetDiscountActive(id, active) {
  const row = await repo.get('discounts', id);
  if (!row) return;
  row.active = active;
  await repo.put('discounts', row);
}

export async function adminDeleteDiscount(id) {
  const row = await repo.get('discounts', id);
  await repo.remove('discounts', id);
  return row;
}

export async function adminApprove(id) {
  const payment = await repo.get('payments', id);
  if (!payment) throw new AppError('پرداخت پیدا نشد.');
  const plain = randomActivationCode();
  payment.activationCodeHash = await sha256Hex(`${plain}|${payment.userId}|${payment.planId}|${payment.period}`);
  payment.status = 'approved';
  await repo.put('payments', payment);
  return plain;
}

export async function adminReject(id) {
  const payment = await repo.get('payments', id);
  if (!payment) return;
  payment.status = 'rejected';
  await repo.put('payments', payment);
  if (payment.redemptionId) {
    const redemption = await repo.get('redemptions', payment.redemptionId);
    if (redemption) {
      redemption.status = 'rejected';
      await repo.put('redemptions', redemption);
    }
  }
  if (payment.discountId) {
    const discount = await repo.get('discounts', payment.discountId);
    if (discount) {
      discount.usedCount = Math.max(0, Number(discount.usedCount || 1) - 1);
      await repo.put('discounts', discount);
    }
  }
}

export async function adminSetPlan(userId, plan, until) {
  const user = await repo.get('users', userId);
  if (!user) return;
  user.plan = plan;
  user.planUntil = until || (plan === 'free' ? null : periodEnd('month'));
  await repo.put('users', user);
}

export async function adminDisable(userId, disabled) {
  const user = await repo.get('users', userId);
  if (!user) return;
  user.disabled = disabled;
  await repo.put('users', user);
  if (disabled) await adminEndSessions(userId);
}

export async function adminEndSessions(userId) {
  const sessions = await repo.byIndex('sessions', 'userId', userId);
  for (const session of sessions) {
    if (!session.endedAt) {
      session.endedAt = Date.now();
      await repo.put('sessions', session);
    }
  }
}

export async function adminDeleteUser(userId) {
  const user = await repo.get('users', userId);
  await repo.wipeOwner(userId);
  return user;
}

export async function adminSaveSettings(patch) {
  const settings = { ...(await repo.getSettings()), ...patch, id: 'app' };
  if (patch.card) settings.card = { ...(state.settings?.card || {}), ...patch.card };
  if (patch.limits) settings.limits = { ...(state.settings?.limits || {}), ...patch.limits };
  await repo.put('settings', settings);
  state.settings = settings;
}

export async function myPayments() {
  if (!state.user) return [];
  const rows = (await repo.all('payments')).filter((row) => row.userId === state.user.id);
  rows.sort((a, b) => b.createdAt - a.createdAt);
  return rows;
}

export { readAiConfig };
