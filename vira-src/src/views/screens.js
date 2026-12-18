import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast, ask } from '../ui/toast.js';
import { area, copyText, emptyState, field, input, lintRow, money, num, pageHead, select, shrinkImage } from '../ui/widgets.js';
import { state, applyDigits, toggleTheme, key } from '../app/state.js';
import * as act from '../app/actions.js';
import { readAiConfig } from '../ai/service.js';
import { GOALS, NICHES, POST_TYPES, TONES } from '../lib/constants.js';
import { formatJalali, maskLogin, parseMoney, relativeTime } from '../lib/format.js';
import { PLANS, priceOf, profileCompleteness, usageBand } from '../lib/plans.js';
import { sessionLabel, sessionStatus } from '../lib/session.js';
import { summarizeUser, sumSummaries, sessionBuckets } from '../lib/admin-stats.js';
import { lintCaption } from '../lib/engine.js';
import { includesFa } from '../lib/search.js';
import { consumeCoupon, loadCoupons, quoteCoupon, routeAfterLogin } from '../lib/catalog.js';

function focusTitle() {
  document.getElementById('page-title')?.focus();
}

function go(hash) { location.hash = hash; }

export async function showAuth(ctx, mode) {
  ctx.shell.hide();
  const root = document.querySelector('#gate');
  root.hidden = false;
  root.className = 'auth-screen';
  const signup = mode === 'signup';
  const errorBox = el('p', { class: 'err', role: 'alert' });
  const name = input({ id: 'auth-name', autocomplete: 'name' });
  const login = input({ id: 'login', autocomplete: 'username', dir: 'ltr', value: sessionStorage.getItem(key('prefill')) || '', placeholder: 'name@email.com یا ۰۹۱۲…' });
  const password = input({ id: 'password', type: 'password', autocomplete: signup ? 'new-password' : 'current-password' });
  const word = el('p', { class: 'wordmark' }, 'ویرا');
  const form = el('form', { class: 'auth-card', onSubmit: async (event) => {
    event.preventDefault();
    errorBox.textContent = '';
    const button = form.querySelector('button[type="submit"]');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'کمی صبر کن…';
    try {
      if (signup) {
        const result = await act.register({ name: name.value, login: login.value, password: password.value });
        if (result.guest) await act.transferGuest(result.user.id);
        toast('ثبت‌نام شد');
        go('#/app');
      } else {
        await act.login({ login: login.value, password: password.value });
        toast('ورود شد');
        go(routeAfterLogin(state.role));
      }
    } catch (error) {
      errorBox.textContent = error.message || 'ورود انجام نشد.';
      button.disabled = false;
      button.textContent = label;
    }
  }},
    word,
    el('div', { class: 'auth-tabs', role: 'tablist' },
      el('a', { href: '#/ورود', role: 'tab', 'aria-selected': signup ? 'false' : 'true' }, 'ورود'),
      el('a', { href: '#/ثبت‌نام', role: 'tab', 'aria-selected': signup ? 'true' : 'false' }, 'ثبت‌نام'),
    ),
    pageHead(signup ? 'ساخت حساب' : 'ورود', signup ? 'نام، شماره یا ایمیل، و یک رمز. بعد از ساخت، مستقیم وارد داشبورد می‌شوی.' : 'با همان شماره یا ایمیلی که ثبت کردی وارد شو.'),
    signup ? field('نام و نام خانوادگی', name) : null,
    field(signup ? 'ایمیل یا شماره موبایل' : 'ایمیل یا شماره', login),
    field('رمز', password, { hint: 'حداقل ۸ نویسه.' }),
    errorBox,
    el('button', { class: 'btn btn-primary', type: 'submit' }, signup ? 'ثبت‌نام' : 'ورود'),
    el('a', { class: 'btn btn-ghost', href: '#/مهمان' }, 'امتحان رایگان'),
    el('p', { class: 'signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  );
  root.replaceChildren(form);
  (signup ? name : login).focus();
}

export async function showDashboard(ctx) {
  const limits = act.currentLimits();
  const band = usageBand(state.usageCount, limits.gens);
  const complete = profileCompleteness(state.shop, state.products.length);
  const lastCaption = state.items.find((item) => item.type === 'caption');
  const days = lastCaption ? (Date.now() - lastCaption.createdAt) / 86400000 : null;
  let lead = 'اولین محصولت را اضافه کن.';
  let action = ['افزودن محصول', '#/app/memory?tab=products'];
  if (!state.products.length) {
    lead = 'اولین محصولت را اضافه کن.';
  } else if (!lastCaption) {
    lead = `برای «${state.products[0].name}» هنوز کپشنی نساختی.`;
    action = ['کپشن همین محصول', '#/app/captions'];
  } else if (days > 3) {
    lead = `۳ روز است برای «${lastCaption.meta?.product || lastCaption.title}» پست تازه‌ای نساختی.`;
    action = ['کپشن تازه', '#/app/captions'];
  } else if (state.draftDms) {
    lead = `${num(state.draftDms)} پیش‌نویس دایرکت هنوز ذخیرهٔ نهایی نشده.`;
    action = ['رفتن به دایرکت', '#/app/dm'];
  } else {
    lead = 'یک کپشن تازه از محصولی که در حافظه است بساز.';
    action = ['کپشن جدید', '#/app/captions'];
  }
  const recent = state.items.slice(0, 5);
  const root = el('div', { class: 'view-inner' },
    pageHead('امروز چه چیزی بفرستم؟', state.shop?.name || 'حافظهٔ پیج هنوز نام ندارد.'),
    band === 'full' ? el('p', { class: 'banner' }, icon('alert'), 'سقف این ماه پر شد. ساخت تازه تا ارتقای پلن یا ماه بعد می‌ایستد.') : null,
    band === 'high' || band === 'mid' ? el('p', { class: 'banner' }, icon('alert'), band === 'high' ? '۹۰ درصد سقف تولید این ماه مصرف شده.' : '۷۰ درصد سقف تولید این ماه مصرف شده.') : null,
    el('section', { class: 'hero-block' },
      el('p', { class: 'kicker' }, 'میانبر امروز'),
      el('p', { class: 'display-sm' }, lead),
      el('a', { class: 'btn btn-primary', href: action[1] }, action[0]),
    ),
    el('div', { class: 'split' },
      el('section', {},
        el('h2', {}, 'آخرین ذخیره‌ها'),
        recent.length ? el('ul', { class: 'stack' }, ...recent.map((item) => el('li', {},
          el('a', { href: item.type === 'caption' ? '#/app/captions' : item.type === 'dm' ? '#/app/dm' : item.type === 'story' ? '#/app/stories' : '#/app/memory' }, item.title || 'بدون عنوان'),
          el('span', {}, relativeTime(item.createdAt, Date.now(), state.digits)),
        ))) : emptyState('هنوز چیزی ذخیره نشده.', 'اولین محصول', () => go('#/app/memory?tab=products')),
      ),
      el('section', { class: 'panel' },
        el('h2', {}, 'وضعیت حافظه'),
        el('p', {}, `کامل بودن پروفایل: ${num(complete.percent)} درصد`),
        el('div', { class: 'usage-track' }, el('span', { class: 'usage-fill ink', style: `width:${complete.percent}%` })),
        complete.missing.length ? el('p', { class: 'hint' }, `مانده: ${complete.missing.join('، ')}`) : el('p', {}, 'پروفایل پیج کامل است.'),
        el('p', {}, `${num(state.products.length)} محصول · ${num(state.items.length)} آرشیو`),
        state.shop?.updatedAt ? el('p', { class: 'hint' }, `آخرین به‌روزرسانی ${relativeTime(state.shop.updatedAt, Date.now(), state.digits)}`) : null,
        el('a', { href: '#/app/memory' }, 'رفتن به حافظه'),
      ),
    ),
    el('div', { class: 'link-row' },
      el('a', { href: '#/app/captions' }, 'کپشن جدید'),
      el('a', { href: '#/app/dm' }, 'جواب دایرکت'),
      el('a', { href: '#/app/stories' }, 'استوری'),
      el('a', { href: '#/app/practice' }, 'تمرین'),
    ),
  );
  ctx.mount(root, 'داشبورد', 'dashboard', 'کپشن جدید', () => go('#/app/captions'));
}

export async function showOnboarding(ctx) {
  const data = { name: '', handle: '', niche: 'سایر', tone: 'صمیمی', audience: '', hours: '', product: '', price: '', benefit: '' };
  const step = el('div');
  let index = 0;
  function paint() {
    step.replaceChildren();
    if (index === 0) {
      const name = input({ id: 'on-name', value: data.name });
      const handle = input({ id: 'on-handle', value: data.handle, dir: 'ltr' });
      const niche = select({ id: 'on-niche' }, NICHES.map((item) => ({ value: item, label: item })), data.niche);
      step.append(field('نام فروشگاه', name), field('آیدی اینستاگرام', handle), field('حوزه', niche),
        el('button', { type: 'button', class: 'btn btn-primary', onClick: () => { data.name = name.value; data.handle = handle.value.replace(/^@/, ''); data.niche = niche.value; index = 1; paint(); } }, 'لحن پیج'));
    } else if (index === 1) {
      const tone = select({ id: 'on-tone' }, TONES.map((item) => ({ value: item, label: item })), data.tone);
      const audience = input({ id: 'on-audience', value: data.audience });
      const hours = input({ id: 'on-hours', value: data.hours });
      step.append(field('لحن', tone), field('مخاطب', audience), field('ساعات پاسخ', hours),
        el('button', { type: 'button', class: 'btn btn-primary', onClick: () => { data.tone = tone.value; data.audience = audience.value; data.hours = hours.value; index = 2; paint(); } }, 'اولین محصول'));
    } else {
      const product = input({ id: 'on-product', value: data.product });
      const price = input({ id: 'on-price', value: data.price, inputmode: 'numeric' });
      const benefit = input({ id: 'on-benefit', value: data.benefit });
      step.append(field('نام محصول', product), field('قیمت به تومان', price), field('یک مزیت واقعی', benefit),
        el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
          data.product = product.value.trim();
          data.price = parseMoney(price.value);
          data.benefit = benefit.value.trim();
          await act.saveShop({ name: data.name, handle: data.handle, niche: data.niche, tone: data.tone, audience: data.audience, hours: data.hours });
          if (data.product) await act.saveProduct({ name: data.product, price: data.price, benefits: data.benefit ? [data.benefit] : [], stock: '' });
          sessionStorage.setItem('sellar_caption_seed', JSON.stringify({ name: data.product, price: data.price || '', benefit: data.benefit }));
          go('#/app/captions');
        } }, 'رفتن به اولین کپشن'));
    }
  }
  paint();
  ctx.mount(el('div', { class: 'view-inner narrow' },
    pageHead('پیج را معرفی کن', 'سه قدم تا اولین کپشن. هر وقت خواستی از حافظه ادامه می‌دهی.'),
    step,
    el('button', { type: 'button', class: 'btn', onClick: () => { sessionStorage.setItem('sellar_skip_onboard', '1'); go('#/app'); } }, 'بعداً در حافظه کامل می‌کنم'),
  ), 'شروع', 'dashboard');
}

export async function showChat(ctx) {
  const threads = await act.listThreads();
  const current = location.hash.split('/').pop();
  const threadId = current && current !== 'chat' ? decodeURIComponent(current) : threads[0]?.id;
  const messages = threadId ? await act.threadMessages(threadId) : [];
  const log = el('div', { class: 'log' });
  for (const message of messages) {
    log.append(el('article', { class: `bubble ${message.role}` },
      el('p', {}, message.text),
      message.sources?.length ? el('p', { class: 'hint' }, `منبع: ${message.sources.join('، ')}`) : null,
      message.role === 'assistant' ? el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.saveMessageToArchive(message); toast('در آرشیو نشست'); } }, 'ذخیره در آرشیو') : null,
    ));
  }
  const box = area({ id: 'chat-box', rows: '3' });
  async function send(text) {
    const value = (text || box.value).trim();
    if (!value) return;
    box.value = '';
    const id = await act.sendChat(threadId && threads.some((item) => item.id === threadId) ? threadId : null, value);
    go(`#/app/chat/${id}`);
  }
  const suggestions = ['برای اولین محصول کپشن بنویس', 'به «قیمت چنده؟» جواب بده', 'قانون ارسال را بگو', 'سناریوی استوری بساز'];
  ctx.mount(el('div', { class: 'view-inner chat-layout' },
    pageHead('گفتگو با ویرا', 'حافظهٔ پیج داخل جواب می‌آید. اگر چیزی ثبت نشده باشد، همان را می‌گوید.'),
    el('div', { class: 'split' },
      el('aside', { class: 'thread-list' },
        el('button', { type: 'button', class: 'btn', onClick: () => go('#/app/chat/new') }, 'گفتگوی تازه'),
        ...threads.map((thread) => el('a', { href: `#/app/chat/${thread.id}` }, thread.title || 'گفتگو')),
        threads.length ? el('button', { type: 'button', class: 'btn', onClick: async () => {
          if (!threadId) return;
          const snapshot = await act.deleteThread(threadId);
          toast('گفتگو حذف شد', { undo: async () => {
            if (snapshot.thread) await import('../data/repo.js').then((m) => m.put('threads', snapshot.thread));
            go('#/app/chat');
          } });
          go('#/app/chat');
        } }, 'حذف این گفتگو') : null,
      ),
      el('section', {},
        messages.length ? log : emptyState('هنوز پیامی نیست. یک محصول یا سؤال مشتری بنویس.', null),
        el('div', { class: 'chips' }, ...suggestions.map((text) => el('button', { type: 'button', class: 'chip', onClick: () => send(text) }, text))),
        el('form', { class: 'composer', onSubmit: (event) => { event.preventDefault(); send(); } },
          box,
          el('button', { class: 'btn btn-primary', type: 'submit' }, 'بفرست'),
        ),
      ),
    ),
  ), 'گفتگو', 'chat');
}

export async function showCaptions(ctx) {
  const seed = JSON.parse(sessionStorage.getItem('sellar_caption_seed') || '{}');
  sessionStorage.removeItem('sellar_caption_seed');
  const name = input({ id: 'cap-name', value: seed.name || state.products[0]?.name || '' });
  const price = input({ id: 'cap-price', value: seed.price ? String(seed.price) : (state.products[0]?.price ? String(state.products[0].price) : ''), inputmode: 'numeric' });
  const b1 = input({ id: 'b1', value: seed.benefit || state.products[0]?.benefits?.[0] || '' });
  const b2 = input({ id: 'b2', value: state.products[0]?.benefits?.[1] || '' });
  const b3 = input({ id: 'b3', value: state.products[0]?.benefits?.[2] || '' });
  const tone = select({ id: 'cap-tone' }, TONES.map((item) => ({ value: item, label: item })), state.shop?.tone || 'صمیمی');
  const goal = select({ id: 'cap-goal' }, GOALS.map((item) => ({ value: item, label: item })), 'فروش');
  const type = select({ id: 'cap-type' }, POST_TYPES.map((item) => ({ value: item, label: item })), 'پست');
  const file = input({ id: 'cap-file', type: 'file', accept: 'image/*', class: 'sr-only' });
  const preview = el('div', { class: 'preview' });
  let imageRef = '';
  file.addEventListener('change', async () => {
    const blob = file.files?.[0];
    if (!blob) return;
    const small = await shrinkImage(blob);
    const saved = await act.saveBlob(small);
    imageRef = saved.id;
    preview.replaceChildren(el('img', { src: URL.createObjectURL(small), alt: 'پیش‌نمایش عکس محصول' }));
  });
  const out = el('div', { class: 'results' });
  async function run() {
    out.replaceChildren(el('p', {}, 'در حال ساخت…'));
    try {
      const made = await act.makeCaptions({
        name: name.value.trim(),
        price: parseMoney(price.value),
        benefits: [b1.value, b2.value, b3.value],
        tone: tone.value,
        goal: goal.value,
        type: type.value,
        stock: '',
      });
      if (name.value.trim()) {
        const existing = state.products.find((product) => product.name === name.value.trim());
        await act.saveProduct({
          id: existing?.id,
          name: name.value.trim(),
          price: parseMoney(price.value),
          benefits: [b1.value, b2.value, b3.value].filter(Boolean),
          stock: existing?.stock || '',
          imageRef: imageRef || existing?.imageRef || '',
        });
      }
      out.replaceChildren();
      if (made.result.fallback) out.append(el('p', { class: 'banner' }, made.result.fallback));
      made.saved.forEach((item, index) => {
        const variant = made.result.variants[index];
        const editor = area({ id: `edit-${index}` });
        editor.value = item.body;
        const lint = el('ul', { class: 'lint' });
        const paintLint = () => {
          const report = lintCaption(editor.value);
          lint.replaceChildren(
            lintRow(report.hook, 'قلاب'),
            lintRow(report.oneCta, 'یک درخواست'),
            lintRow(report.noLink, 'بدون لینک'),
            lintRow(report.hashtags, 'حداکثر ۵ هشتگ'),
          );
        };
        editor.addEventListener('input', paintLint);
        paintLint();
        out.append(el('article', { class: 'result' },
          el('h3', {}, variant.label),
          variant.warning ? el('p', { class: 'hint' }, variant.warning) : null,
          editor,
          lint,
          el('p', { class: 'hint' }, `کلمهٔ کامنت: ${variant.keyword}`),
          el('p', {}, `اولین کامنت: ${variant.firstComment}`),
          el('div', { class: 'row' },
            el('button', { type: 'button', class: 'btn', onClick: () => copyText(editor.value) }, 'کپی'),
            el('button', { type: 'button', class: 'btn', onClick: async () => { await act.updateItem(item.id, { body: editor.value, title: editor.value.split('\n')[0], status: 'draft' }); toast('پیش‌نویس به‌روز شد'); } }, 'ثبت ویرایش'),
            el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => { await act.saveItemStatus(item.id, 'saved'); toast('در حافظه ذخیره شد'); } }, 'ذخیره در حافظه'),
          ),
        ));
      });
      out.append(el('button', { type: 'button', class: 'btn', onClick: run }, 'دوباره بساز'));
    } catch (error) {
      out.replaceChildren(el('p', { class: 'err', role: 'alert' }, error.message), el('a', { href: '#/app/plans' }, 'دیدن پلن‌ها'));
    }
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('کپشن‌ساز', 'سه پیش‌نویس از روی محصول و لحن پیج. چیزی که در حافظه نیست ساخته نمی‌شود.'),
    el('div', { class: 'split' },
      el('form', { class: 'stack', onSubmit: (event) => { event.preventDefault(); run(); } },
        el('div', { class: 'field' }, el('span', {}, 'عکس محصول'), el('button', { type: 'button', class: 'btn', onClick: () => file.click() }, 'انتخاب عکس'), file, el('p', { class: 'hint' }, 'فقط روی همین دستگاه می‌ماند.')),
        preview,
        field('نام محصول', name),
        field('قیمت', price, { hint: 'ارقام فارسی یا لاتین. مثال: ۸۹۰ هزار' }),
        field('مزیت اول', b1),
        field('مزیت دوم', b2),
        field('مزیت سوم', b3),
        field('لحن', tone),
        field('هدف', goal),
        field('نوع', type),
        el('p', { class: 'hint' }, `قالب صنف ${state.shop?.niche || 'سایر'}: واژه‌ها از همین حوزه می‌آیند، نه از یک متن کلی.`),
        el('button', { class: 'btn btn-primary', type: 'submit' }, 'ساخت سه کپشن'),
      ),
      out,
    ),
  ), 'کپشن‌ساز', 'captions', 'ساخت سه کپشن', run);
}

export async function showDm(ctx) {
  const templates = ['قیمت چنده؟', 'ارسال چطوره؟', 'گرونه', 'موجودی دارید؟', 'تخفیف دارید؟', 'کی می‌رسه؟', 'اعتماد ندارم', 'سایز یا رنگ؟'];
  const message = area({ id: 'dm-text', rows: '4' });
  const customer = input({ id: 'dm-name' });
  const product = select({ id: 'dm-product' }, [{ value: '', label: 'تشخیص از متن' }, ...state.products.map((item) => ({ value: item.name, label: item.name }))], '');
  const out = el('div');
  const keyword = input({ id: 'dm-key', value: 'قیمت' });
  async function run() {
    if (!message.value.trim()) { toast('پیام مشتری را بنویس', { tone: 'err' }); return; }
    try {
      const result = await act.makeDm({ text: message.value, customer: customer.value.trim(), productName: product.value, tone: state.shop?.tone });
      out.replaceChildren();
      if (result.unknown) {
        out.append(el('p', { class: 'banner' }, icon('alert'), result.prompt), el('a', { class: 'btn', href: '#/app/memory?tab=rules' }, 'افزودن قانون'));
        return;
      }
      out.append(el('p', {}, `منبع: ${result.source} · اطمینان ${num(result.confidence)}٪ · سرنخ ${result.lead}`));
      for (const variant of result.variants) {
        out.append(el('article', { class: 'result' },
          el('h3', {}, variant.label),
          el('p', {}, variant.text),
          el('button', { type: 'button', class: 'btn', onClick: () => copyText(variant.text) }, 'کپی'),
        ));
      }
      out.append(el('h3', {}, 'پیگیری'));
      for (const follow of result.followups) out.append(el('p', {}, `+${num(follow.day)} روز: ${follow.text}`), el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => copyText(follow.text) }, 'کپی پیگیری'));
      if (result.quickReplies?.length) out.append(el('p', {}, `پاسخ سریع: ${result.quickReplies.join(' · ')}`));
      if (result.iceBreakers?.length) out.append(el('p', {}, `یخ‌شکن: ${result.iceBreakers.join(' · ')}`));
    } catch (error) {
      out.replaceChildren(el('p', { class: 'err' }, error.message));
    }
  }
  async function commentDraft() {
    const productRow = state.products.find((item) => item.name === product.value) || state.products[0];
    const draft = await act.makeCommentDm({ keyword: keyword.value, product: productRow });
    out.replaceChildren(
      el('p', {}, draft.text),
      el('p', { class: 'hint' }, draft.rule),
      draft.source ? el('p', {}, `منبع: ${draft.source}`) : null,
      el('button', { type: 'button', class: 'btn', onClick: () => copyText(draft.text) }, 'کپی پیش‌نویس'),
    );
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('پاسخ‌ساز دایرکت', 'پیش‌نویس است. چیزی ارسال نمی‌شود. اگر قانونش در حافظه نباشد، جواب ساخته نمی‌شود.'),
    el('div', { class: 'chips' }, ...templates.map((text) => el('button', { type: 'button', class: 'chip', onClick: () => { message.value = text; } }, text))),
    field('پیام مشتری', message),
    field('نام مشتری، اگر هست', customer, { hint: 'فقط یک بار در جواب می‌آید.' }),
    field('محصول', product),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: run }, 'ساخت پاسخ'),
    out,
    el('h2', {}, 'کامنت با یک کلمه'),
    field('کلمهٔ کلیدی', keyword),
    el('button', { type: 'button', class: 'btn', onClick: commentDraft }, 'پیش‌نویس دایرکت کامنت'),
  ), 'پاسخ دایرکت', 'dm', 'ساخت پاسخ', run);
}

export async function showStories(ctx) {
  const name = input({ id: 'st-name', value: state.products[0]?.name || '' });
  const price = input({ id: 'st-price', value: state.products[0]?.price ? String(state.products[0].price) : '', inputmode: 'numeric' });
  const benefit = input({ id: 'st-benefit', value: state.products[0]?.benefits?.[0] || '' });
  const goal = select({ id: 'st-goal' }, GOALS.map((item) => ({ value: item, label: item })), 'فروش');
  const out = el('div');
  async function run() {
    try {
      const result = await act.makeStory({ name: name.value.trim(), price: parseMoney(price.value), benefits: [benefit.value], goal: goal.value });
      if (result.fallback) toast(result.fallback);
      out.replaceChildren(
        ...result.frames.map((frame) => el('article', { class: 'frame' },
          el('h3', {}, `${num(frame.n)} · ${frame.role}`),
          el('p', {}, `روی تصویر: ${frame.onScreen}`),
          el('p', {}, frame.say),
          el('p', {}, `استیکر: ${frame.sticker}`),
          el('p', { class: 'hint' }, frame.safe),
        )),
        el('h3', {}, 'بعد از انتشار'),
        ...result.after.map((line) => el('p', {}, line)),
        el('button', { type: 'button', class: 'btn', onClick: () => copyText(result.frames.map((frame) => `${frame.n}. ${frame.onScreen}: ${frame.say}`).join('\n')) }, 'کپی سناریو'),
      );
    } catch (error) {
      out.replaceChildren(el('p', { class: 'err' }, error.message));
    }
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('استوری فروش', 'پنج فریم. فریم چهارم فقط استیکر درخواست است.'),
    field('محصول', name), field('قیمت', price), field('مزیت', benefit), field('هدف', goal),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: run }, 'ساخت سناریو'),
    out,
  ), 'استوری', 'stories', 'ساخت سناریو', run);
}

export async function showMemory(ctx, params) {
  const tab = params.get('tab') || 'profile';
  const tabs = [['profile', 'اطلاعات پیج'], ['rules', 'قوانین'], ['products', 'محصولات'], ['archive', 'آرشیو']];
  const body = el('div');
  if (tab === 'profile') {
    if (!state.shop) await act.ensureShop().catch(() => {});
    const shop = state.shop || {};
    const name = input({ id: 'm-name', value: shop.name || '' });
    const handle = input({ id: 'm-handle', value: shop.handle || '', dir: 'ltr' });
    const niche = select({ id: 'm-niche' }, NICHES.map((item) => ({ value: item, label: item })), shop.niche || 'سایر');
    const tone = select({ id: 'm-tone' }, TONES.map((item) => ({ value: item, label: item })), shop.tone || 'صمیمی');
    const audience = input({ id: 'm-aud', value: shop.audience || '' });
    const hours = input({ id: 'm-hours', value: shop.hours || '' });
    body.append(field('نام فروشگاه', name), field('آیدی', handle), field('حوزه', niche), field('لحن', tone), field('مخاطب', audience), field('ساعات پاسخ', hours),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        await act.saveShop({ name: name.value.trim(), handle: handle.value.trim().replace(/^@/, ''), niche: niche.value, tone: tone.value, audience: audience.value.trim(), hours: hours.value.trim() });
        toast('اطلاعات پیج ذخیره شد');
      } }, 'ذخیرهٔ اطلاعات'));
  } else if (tab === 'rules') {
    const rules = state.shop?.rules || {};
    const fields = [['shipping', 'ارسال'], ['payment', 'پرداخت'], ['returns', 'بازگشت'], ['discount', 'تخفیف'], ['warranty', 'گارانتی'], ['forbidden', 'عبارت ممنوع'], ['preferred', 'عبارت ترجیحی'], ['notes', 'یادداشت']];
    const inputs = {};
    for (const [id, label] of fields) {
      inputs[id] = area({ id: `rule-${id}` });
      inputs[id].value = rules[id] || '';
      body.append(field(label, inputs[id]));
    }
    body.append(el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const next = {};
      for (const [id] of fields) next[id] = inputs[id].value.trim();
      await act.saveShop({ rules: next });
      toast('قانون‌ها ذخیره شد');
    } }, 'ذخیرهٔ قانون‌ها'));
  } else if (tab === 'products') {
    const name = input({ id: 'p-name' });
    const price = input({ id: 'p-price', inputmode: 'numeric' });
    const benefit = input({ id: 'p-benefit' });
    const stock = input({ id: 'p-stock' });
    body.append(
      state.products.length ? el('ul', { class: 'stack' }, ...state.products.map((product) => el('li', {},
        el('strong', {}, product.name),
        el('span', {}, product.price ? money(product.price) : 'بدون قیمت'),
        el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => {
          const snapshot = await act.deleteProduct(product.id);
          toast('محصول حذف شد', { undo: () => act.saveProduct(snapshot) });
        } }, 'حذف'),
      ))) : emptyState('هنوز محصولی نیست.', null),
      el('h3', {}, 'محصول تازه'),
      field('نام', name), field('قیمت', price), field('مزیت', benefit), field('موجودی', stock),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        if (!name.value.trim()) { toast('نام محصول را بنویس', { tone: 'err' }); return; }
        await act.saveProduct({ name: name.value.trim(), price: parseMoney(price.value), benefits: benefit.value.trim() ? [benefit.value.trim()] : [], stock: stock.value.trim() });
        toast('محصول به حافظه اضافه شد');
        go('#/app/memory?tab=products');
      } }, 'افزودن محصول'),
    );
  } else {
    const q = input({ id: 'arch-q', type: 'search' });
    const kind = select({ id: 'arch-kind' }, [{ value: '', label: 'همه' }, { value: 'caption', label: 'کپشن' }, { value: 'dm', label: 'دایرکت' }, { value: 'story', label: 'استوری' }, { value: 'post', label: 'گفتگو' }], '');
    const list = el('ul', { class: 'stack' });
    function paint() {
      const rows = state.items.filter((item) => (!kind.value || item.type === kind.value) && includesFa(`${item.title} ${item.body}`, q.value));
      list.replaceChildren(...(rows.length ? rows.map((item) => el('li', {},
        el('strong', {}, item.pinned ? 'سنجاق · ' : '', item.title || 'بدون عنوان'),
        el('p', {}, item.body.slice(0, 180)),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => copyText(item.body) }, 'کپی'),
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => {
            sessionStorage.setItem('sellar_caption_seed', JSON.stringify({ name: item.meta?.product || '', benefit: '' }));
            const href = item.type === 'dm' ? '#/app/dm' : item.type === 'story' ? '#/app/stories' : '#/app/captions';
            go(href);
          } }, 'استفادهٔ مجدد'),
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.updateItem(item.id, { pinned: !item.pinned }); go('#/app/memory?tab=archive'); } }, item.pinned ? 'برداشتن سنجاق' : 'سنجاق'),
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => {
            const snapshot = await act.deleteItem(item.id);
            toast('حذف شد', { undo: () => act.restoreItem(snapshot) });
          } }, 'حذف'),
        ),
      )) : [el('li', {}, 'چیزی با این فیلتر نیست.')]));
    }
    q.addEventListener('input', paint);
    kind.addEventListener('change', paint);
    paint();
    body.append(field('جستجو', q), field('نوع', kind), list);
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('حافظه و آرشیو', 'هر خروجی اینجاست. خروجی JSON از پروفایل گرفته می‌شود.'),
    el('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(([id, label]) => el('a', { href: `#/app/memory?tab=${id}`, role: 'tab', 'aria-selected': tab === id ? 'true' : 'false' }, label))),
    body,
  ), 'حافظه', 'memory');
}

export async function showPractice(ctx) {
  const drills = act.drills();
  const rows = await act.practiceRows();
  const picked = el('div');
  function open(drill) {
    const answer = area({ id: 'pr-answer', rows: '6' });
    const result = el('div');
    picked.replaceChildren(
      el('h2', {}, drill.title),
      el('p', {}, drill.prompt),
      field('جواب تو', answer),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        try {
          const scored = await act.submitPractice(drill.id, answer.value);
          result.replaceChildren(
            el('p', { class: 'score' }, `امتیاز ${num(scored.score)} از ۱۰۰`),
            ...scored.feedback.map((line) => el('p', {}, line)),
            el('button', { type: 'button', class: 'btn', onClick: () => open(drill) }, 'دوباره'),
          );
        } catch (error) { toast(error.message, { tone: 'err' }); }
      } }, 'امتیاز بده'),
      result,
    );
  }
  const points = rows.map((row) => row.score);
  const chart = el('div', { class: 'chart' });
  if (!points.length) chart.append(el('p', {}, 'هنوز تمرینی ثبت نشده. خط پیشرفت از صفر شروع می‌شود.'));
  else {
    const w = 280; const h = 80;
    const max = 100;
    const coords = points.map((score, index) => {
      const x = points.length === 1 ? w / 2 : (index / (points.length - 1)) * w;
      const y = h - (score / max) * h;
      return `${x},${y}`;
    }).join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '80');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'نمودار امتیاز تمرین');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', coords);
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', 'currentColor');
    poly.setAttribute('stroke-width', '2');
    svg.append(poly);
    chart.append(svg);
  }
  const today = rows.filter((row) => new Date(row.createdAt).toDateString() === new Date().toDateString()).length;
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('تمرین', 'امتیاز از روی روبریک ثابت است، نه حدس.'),
    el('p', {}, `امروز ${num(today)} تمرین. رکورد کل ${num(rows.length)}.`),
    chart,
    el('div', { class: 'stack' }, ...drills.map((drill) => el('button', { type: 'button', class: 'list-btn', onClick: () => open(drill) }, drill.title))),
    picked,
  ), 'تمرین', 'practice');
}

export async function showPlans(ctx) {
  let period = 'month';
  let planId = 'shop';
  const code = input({ id: 'disc' });
  const quoteBox = el('div');
  const payBox = el('div');
  const payments = state.user ? await act.myPayments() : [];
  async function apply() {
    try {
      const local = quoteCoupon(code.value, { coupons: loadCoupons(), scope: 'subs', price: priceOf(planId, period) });
      if (local.ok || local.reason !== 'این کد وجود ندارد.') {
        if (!local.ok) { quoteBox.replaceChildren(el('p', { class: 'err' }, local.reason)); return; }
        quoteBox.replaceChildren(
          el('p', { class: 'was' }, money(local.amountBefore)),
          el('p', {}, local.free ? '۰ تومان (رایگان با کد تخفیف)' : `تخفیف ${money(local.discount)} · نهایی ${money(local.amountAfter)}`),
          el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
            const spent = consumeCoupon(local.coupon.id);
            if (!spent.ok) { toast(spent.reason, { tone: 'err' }); return; }
            await act.activatePlan(planId, period);
            toast(local.free ? 'پلن با کد رایگان فعال شد' : 'پلن با قیمت تخفیف‌خورده فعال شد');
            go('#/app');
          } }, local.free ? 'فعال‌سازی رایگان' : 'فعال‌سازی با این قیمت'),
        );
        return;
      }
      const quote = await act.quoteCode(planId, period, code.value);
      if (!quote.ok) { quoteBox.replaceChildren(el('p', { class: 'err' }, quote.reason)); return; }
      quoteBox.replaceChildren(
        el('p', {}, `قبل: ${money(quote.amountBefore)}`),
        el('p', {}, `بعد: ${money(quote.amountAfter)}`),
        quote.direct ? el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
          await act.activateFree(planId, period, code.value);
          toast('پلن فعال شد');
          go('#/app/plans');
        } }, 'فعال‌سازی') : el('p', {}, 'مبلغ به هزار تومان گرد شده. ادامه با کارت‌به‌کارت.'),
      );
    } catch (error) { quoteBox.replaceChildren(el('p', { class: 'err' }, error.message)); }
  }
  function paintPay() {
    const card = state.settings?.card || {};
    const ref = input({ id: 'pay-ref' });
    const last4 = input({ id: 'pay-last', inputmode: 'numeric', maxlength: '4' });
    const activation = input({ id: 'act-code', dir: 'ltr' });
    payBox.replaceChildren(
      el('h2', {}, 'کارت‌به‌کارت'),
      card.number ? el('p', {}, `${card.bank || ''} ${card.holder || ''} ${card.number}`) : el('p', {}, 'شمارهٔ کارت هنوز در تنظیمات مدیریت ثبت نشده. بعد از ثبت، پرداخت همین‌جا باز می‌شود.'),
      field('شمارهٔ پیگیری', ref),
      field('۴ رقم آخر کارت', last4),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        try {
          const result = await act.startPayment({ planId, period, code: code.value.trim(), ref: ref.value, last4: last4.value });
          if (result.activated) { toast('پلن فعال شد'); go('#/app'); return; }
          toast('درخواست ثبت شد. بعد از تأیید، کد فعال‌سازی را اینجا وارد کن.');
          go('#/app/plans');
        } catch (error) { toast(error.message, { tone: 'err' }); }
      } }, 'ثبت رسید'),
      el('h3', {}, 'کد فعال‌سازی'),
      field('کد', activation),
      el('button', { type: 'button', class: 'btn', onClick: async () => {
        try { await act.activateWithCode(activation.value); toast('پلن فعال شد'); go('#/app'); }
        catch (error) { toast(error.message, { tone: 'err' }); }
      } }, 'فعال کن'),
      ...payments.map((payment) => el('p', {}, `${payment.planId} · ${money(payment.amount)} · ${payment.status}`)),
    );
  }
  paintPay();
  const choices = el('div', { class: 'plan-pick' });
  for (const id of ['shop', 'pro']) {
    const plan = PLANS[id];
    choices.append(el('button', { type: 'button', class: `plan-option${id === 'shop' ? ' is-on' : ''}`, onClick: (event) => {
      planId = id;
      choices.querySelectorAll('button').forEach((button) => button.classList.remove('is-on'));
      event.currentTarget.classList.add('is-on');
    } }, `${plan.name} · ${period === 'year' ? money(plan.yearly) : money(plan.monthly)}`));
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('پلن‌ها و اشتراک', 'پرداخت کارت‌به‌کارت است. کد ۱۰۰٪ همان لحظه پلن را فعال می‌کند. سقف این نسخه روی همین مرورگر اعمال می‌شود.'),
    el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn', onClick: (event) => { period = 'month'; event.currentTarget.parentElement.querySelectorAll('button')[0].classList.add('is-on'); } }, 'ماهانه'),
      el('button', { type: 'button', class: 'btn', onClick: () => { period = 'year'; } }, 'سالانه'),
    ),
    choices,
    el('p', {}, `رایگان: ${money(0)} · فروشگاه ${money(PLANS.shop.monthly)} · حرفه‌ای ${money(PLANS.pro.monthly)}`),
    field('کد تخفیف', code),
    el('button', { type: 'button', class: 'btn', onClick: apply }, 'اعمال کد'),
    quoteBox,
    state.user ? payBox : el('a', { class: 'btn btn-primary', href: '#/ثبت‌نام' }, 'برای خرید حساب بساز'),
    el('p', { class: 'hint' }, `پلن مؤثر الان: ${act.currentPlan()} تا ${state.user?.planUntil ? formatJalali(state.user.planUntil, state.digits) : 'بدون تاریخ'}`),
  ), 'پلن‌ها', 'plans');
}

export async function showProfile(ctx) {
  const name = input({ id: 'pf-name', value: state.user?.name || '' });
  const password = input({ id: 'pf-pass', type: 'password', autocomplete: 'new-password' });
  const ai = readAiConfig();
  const mode = select({ id: 'ai-mode' }, [
    { value: 'local', label: 'موتور محلی' },
    { value: 'proxy', label: 'سرور ویرا' },
    { value: 'user', label: 'کلید خودم' },
  ], ai.mode);
  const base = input({ id: 'ai-base', value: ai.base || '', dir: 'ltr' });
  const model = input({ id: 'ai-model', value: ai.model || '', dir: 'ltr' });
  const proxy = input({ id: 'ai-proxy', value: ai.proxyUrl || '', dir: 'ltr' });
  const aiKey = input({ id: 'ai-key', type: 'password', dir: 'ltr', autocomplete: 'off' });
  const team = area({ id: 'team' });
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('پروفایل', state.user?.login ? maskLogin(state.user.login) : 'مهمان'),
    state.user ? field('نام', name) : el('a', { href: '#/ثبت‌نام' }, 'ساخت حساب'),
    state.user ? field('رمز تازه', password, { hint: 'خالی بماند اگر نمی‌خواهی عوض شود.' }) : null,
    state.user ? el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      await act.saveProfile({ name: name.value.trim(), password: password.value });
      toast('پروفایل ذخیره شد');
    } }, 'ذخیره') : null,
    el('h2', {}, 'پوسته'),
    el('button', { type: 'button', class: 'btn', onClick: () => { toggleTheme(); toast('پوسته عوض شد'); } }, 'روشن یا تیره'),
    el('button', { type: 'button', class: 'btn', onClick: () => { applyDigits(state.digits === 'fa' ? 'lat' : 'fa'); go('#/app/profile'); } }, state.digits === 'fa' ? 'ارقام لاتین' : 'ارقام فارسی'),
    el('h2', {}, 'هوش مصنوعی'),
    el('p', {}, 'هر کلیدی که در یک سایت ایستا گذاشته شود برای هر بازدیدکننده قابل‌دیدن است؛ پس کلید مالک هرگز در کد نمی‌آید. برای هوش مصنوعی واقعی یا از سرور ویرا استفاده کن یا کلید شخصی خودت را وارد کن. کلید فقط روی همین مرورگر می‌ماند و داخل خروجی پشتیبان نیست.'),
    field('حالت', mode),
    field('آدرس پایهٔ سازگار با OpenAI', base),
    field('نام مدل', model),
    field('آدرس پروکسی', proxy),
    field('کلید شخصی', aiKey),
    el('button', { type: 'button', class: 'btn', onClick: () => { act.saveAi({ mode: mode.value, base: base.value.trim(), model: model.value.trim(), proxyUrl: proxy.value.trim() }, aiKey.value); toast('تنظیم هوش مصنوعی ذخیره شد'); } }, 'ذخیرهٔ تنظیم'),
    el('button', { type: 'button', class: 'btn', onClick: () => { act.saveAi(readAiConfig(), ''); aiKey.value = ''; toast('کلید از این مرورگر پاک شد'); } }, 'حذف کلید'),
    el('h2', {}, 'داده'),
    el('button', { type: 'button', class: 'btn', onClick: async () => {
      const data = await act.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = el('a', { href: url, download: 'sellar-backup.json' }, 'دانلود');
      link.click();
      URL.revokeObjectURL(url);
    } }, 'خروجی JSON'),
    field('ورود پشتیبان', input({ id: 'import-file', type: 'file', accept: 'application/json', onChange: async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const yes = await ask({ title: 'جایگزینی داده', body: 'ورود پشتیبان، داده‌های فعلی این مرورگر را جایگزین می‌کند.', confirmLabel: 'جایگزین', typed: 'جایگزین' });
      if (!yes) return;
      const data = JSON.parse(await file.text());
      await act.importBackup(data);
      toast('پشتیبان وارد شد');
      go('#/app');
    } })),
    el('h2', {}, 'درخواست تیم'),
    el('p', {}, 'برای بیشتر از سه پیج، درخواستت روی همین دستگاه برای مدیریت می‌ماند.'),
    field('شرح', team),
    el('button', { type: 'button', class: 'btn', onClick: async () => {
      if (!team.value.trim()) return;
      await act.createLead(`team.${Date.now().toString(36)}`, 'team');
      const leads = await import('../data/repo.js');
      const all = await leads.all('leads');
      const last = all[all.length - 1];
      if (last) { last.note = team.value.trim(); last.kind = 'team'; await leads.put('leads', last); }
      toast('درخواست ثبت شد');
    } }, 'ثبت درخواست'),
    el('h2', {}, 'دربارهٔ ویرا و سازنده'),
    el('p', {}, 'ویرا را رهام مفاخری ساخته است. کپشن، جواب دایرکت و سناریوی استوری از حافظهٔ همان پیج درمی‌آید.'),
    el('p', {}, `نسخه ${num(1)}.۰.۰`),
    state.user ? el('button', { type: 'button', class: 'btn', onClick: async () => {
      const yes = await ask({ title: 'حذف حساب', body: '۳۰ ثانیه فرصت بازگردانی داری.', confirmLabel: 'حذف نهایی', typed: 'حذف' });
      if (!yes) return;
      await act.scheduleDelete();
      toast('حساب در صف حذف است', { undo: async () => { await act.undoDelete(); toast('حذف لغو شد'); }, ms: 30000 });
    } }, 'حذف حساب') : null,
    el('button', { type: 'button', class: 'btn', onClick: async () => { await act.logout(); go('#/'); } }, 'خروج از حساب'),
  ), 'پروفایل', 'profile');
}

export async function showAdmin(ctx) {
  if (state.role !== 'admin') { go('#/app'); return; }
  const data = await act.adminBundle();
  const tab = (new URLSearchParams(location.hash.split('?')[1] || '')).get('tab') || 'users';
  const tabs = [['users', 'کاربران'], ['sessions', 'نشست‌ها'], ['payments', 'پرداخت‌ها'], ['codes', 'کد تخفیف'], ['leads', 'لیدها'], ['settings', 'تنظیمات'], ['export', 'خروجی']];
  const panel = el('div');
  const summaries = data.users.map((user) => ({ user, summary: summarizeUser(user, data) }));
  const totals = sumSummaries(summaries.map((row) => row.summary));
  if (!data.users.length && tab === 'users') panel.append(emptyState('هنوز کاربری ثبت‌نام نکرده.', null));
  if (tab === 'users') {
    const search = input({ id: 'ad-q', type: 'search' });
    const table = el('div', { class: 'stack' });
    const revealed = new Set();
    function paint() {
      const q = search.value.trim();
      table.replaceChildren();
      const rows = summaries.filter(({ user }) => !q || includesFa(`${user.name} ${user.login}`, q));
      for (const { user, summary } of rows) {
        const login = revealed.has(user.id) ? (user.login || '') : maskLogin(user.login);
        table.append(el('article', { class: 'result' },
          el('h3', {}, user.name || 'بدون نام'),
          el('p', {}, login, el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => { revealed.add(user.id); paint(); } }, 'آشکار')),
          el('p', {}, `پلن ${user.plan || 'free'} · پست ${num(summary.counts.caption)} · دایرکت ${num(summary.counts.dm)} · استوری ${num(summary.counts.story)} · گفتگو ${num(summary.threads)} · تمرین ${num(summary.practice)}`),
          el('p', {}, summary.avg == null ? 'هنوز تمرینی ندارد' : `میانگین تمرین ${num(summary.avg)}`),
          el('p', {}, `نشست باز ${num(summary.open)} · آخرین فعالیت ${relativeTime(summary.last, Date.now(), state.digits)}`),
          el('div', { class: 'row' },
            el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminSetPlan(user.id, 'shop'); toast('پلن فروشگاه شد'); go('#/app/admin?tab=users'); } }, 'پلن فروشگاه'),
            el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminSetPlan(user.id, 'pro'); toast('پلن حرفه‌ای شد'); go('#/app/admin?tab=users'); } }, 'پلن حرفه‌ای'),
            el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminDisable(user.id, !user.disabled); go('#/app/admin?tab=users'); } }, user.disabled ? 'فعال‌سازی' : 'غیرفعال'),
            el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminEndSessions(user.id); toast('نشست‌ها بسته شد'); } }, 'خروج اجباری'),
            el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => {
              const snapshot = user;
              await act.adminDeleteUser(user.id);
              toast('کاربر حذف شد', { undo: async () => { const m = await import('../data/repo.js'); await m.put('users', snapshot); go('#/app/admin?tab=users'); } });
              go('#/app/admin?tab=users');
            } }, 'حذف'),
          ),
        ));
      }
      table.append(el('p', {}, `جمع کپشن ${num(totals.caption)} · دایرکت ${num(totals.dm)} · استوری ${num(totals.story)} · گفتگو ${num(totals.threads)} · تمرین ${num(totals.practice)}`));
    }
    search.addEventListener('input', paint);
    paint();
    panel.append(field('جستجو', search), table);
  }
  if (tab === 'sessions') {
    const buckets = sessionBuckets(data.sessions);
    panel.append(el('p', {}, `آنلاین ${num(buckets.online)} · واردشده ${num(buckets['signed-in'])} · خارج‌شده ${num(buckets.ended)}`));
    for (const session of data.sessions) {
      const user = data.users.find((item) => item.id === session.userId);
      const status = sessionStatus(session);
      panel.append(el('article', { class: 'result' },
        el('p', {}, `${user?.name || 'مهمان'} · ${session.device || 'دستگاه'} · ${sessionLabel(status)}`),
        el('p', { class: 'hint' }, `ورود ${relativeTime(session.createdAt, Date.now(), state.digits)} · آخرین فعالیت ${relativeTime(session.lastSeenAt, Date.now(), state.digits)}`),
        status !== 'ended' ? el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminEndSessions(session.userId); toast('بسته شد'); go('#/app/admin?tab=sessions'); } }, 'خروج اجباری') : null,
      ));
    }
    if (!data.sessions.length) panel.append(emptyState('نشستی ثبت نشده.', null));
  }
  if (tab === 'payments') {
    const pending = data.payments.filter((row) => row.status === 'pending');
    if (!pending.length) panel.append(emptyState('درخواست در انتظاری نیست.', null));
    for (const payment of data.payments) {
      const user = data.users.find((item) => item.id === payment.userId);
      panel.append(el('article', { class: 'result' },
        el('p', {}, `${user?.name || maskLogin(user?.login)} · ${payment.planId} · ${money(payment.amount)} · ${payment.status}`),
        el('p', {}, `پیگیری ${payment.ref || ''} · ۴ رقم ${payment.receiptLast4 || ''}`),
        payment.status === 'pending' ? el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
            const plain = await act.adminApprove(payment.id);
            const yes = await ask({ title: 'کد فعال‌سازی', body: `این کد را همین حالا کپی کن. دوباره نشان داده نمی‌شود: ${plain}`, confirmLabel: 'کپی شد' });
            if (yes) await copyText(plain);
            go('#/app/admin?tab=payments');
          } }, 'تأیید'),
          el('button', { type: 'button', class: 'btn', onClick: async () => { await act.adminReject(payment.id); go('#/app/admin?tab=payments'); } }, 'رد'),
        ) : null,
      ));
    }
  }
  if (tab === 'codes') {
    const percent = input({ id: 'pct', inputmode: 'numeric', value: '20' });
    const custom = input({ id: 'code-custom', dir: 'ltr' });
    const maxUses = input({ id: 'max-uses', inputmode: 'numeric' });
    const exp = input({ id: 'exp', type: 'date' });
    const note = input({ id: 'code-note' });
    const plans = { shop: true, pro: true };
    const periods = { month: true, year: true };
    panel.append(
      el('div', { class: 'row' }, ...[10, 20, 50, 100].map((value) => el('button', { type: 'button', class: 'btn', onClick: () => { percent.value = String(value); } }, `${num(value)}٪`))),
      field('درصد', percent),
      field('کد سفارشی', custom, { hint: 'خالی باشد تا خودبه‌خود ساخته شود.' }),
      field('سقف استفاده', maxUses, { hint: 'خالی یعنی بدون سقف.' }),
      field('انقضا', exp),
      field('یادداشت', note),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        const row = await act.adminSaveDiscount({
          percent: Number(percent.value),
          code: custom.value,
          plans: Object.entries(plans).filter(([, on]) => on).map(([id]) => id),
          periods: Object.entries(periods).filter(([, on]) => on).map(([id]) => id),
          maxUses: maxUses.value,
          expiresAt: exp.value,
          note: note.value,
        });
        await copyText(row.code);
        toast('کد ساخته شد');
        go('#/app/admin?tab=codes');
      } }, 'ساخت کد'),
    );
    for (const discount of data.discounts) {
      const dead = !discount.active || (discount.expiresAt && discount.expiresAt < Date.now()) || (discount.maxUses && discount.usedCount >= discount.maxUses);
      panel.append(el('article', { class: 'result' },
        el('p', {}, `${discount.code} · ${num(discount.percent)}٪ · ${dead ? 'غیرفعال' : 'فعال'} · استفاده ${num(discount.usedCount || 0)}`),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: () => copyText(discount.code) }, 'کپی'),
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => { await act.adminSetDiscountActive(discount.id, !discount.active); go('#/app/admin?tab=codes'); } }, discount.active ? 'غیرفعال' : 'فعال'),
          el('button', { type: 'button', class: 'btn btn-tiny', onClick: async () => {
            const snapshot = await act.adminDeleteDiscount(discount.id);
            toast('کد حذف شد', { undo: async () => { const m = await import('../data/repo.js'); await m.put('discounts', snapshot); } });
            go('#/app/admin?tab=codes');
          } }, 'حذف'),
        ),
      ));
    }
    if (data.redemptions.length) panel.append(el('h3', {}, 'تاریخچه'), ...data.redemptions.slice(0, 20).map((row) => el('p', {}, `${row.planId} · ${money(row.amountAfter)} · ${row.status}`)));
  }
  if (tab === 'leads') {
    if (!data.leads.length) panel.append(emptyState('هنوز لیدی ثبت نشده.', null));
    for (const lead of data.leads) panel.append(el('p', {}, `${lead.kind} · ${lead.value} · ${relativeTime(lead.createdAt, Date.now(), state.digits)} ${lead.note || ''}`));
    panel.append(el('button', { type: 'button', class: 'btn', onClick: () => {
      const header = 'kind,value,source,createdAt';
      const lines = data.leads.map((lead) => [lead.kind, lead.value, lead.source, new Date(lead.createdAt).toISOString()].map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','));
      const blob = new Blob([`\uFEFF${header}\n${lines.join('\n')}`], { type: 'text/csv' });
      const link = el('a', { href: URL.createObjectURL(blob), download: 'sellar-leads.csv' });
      link.click();
    } }, 'خروجی CSV'));
  }
  if (tab === 'settings') {
    const card = state.settings?.card || {};
    const number = input({ id: 'card-no', value: card.number || '', dir: 'ltr' });
    const holder = input({ id: 'card-holder', value: card.holder || '' });
    const bank = input({ id: 'card-bank', value: card.bank || '' });
    const endpoint = input({ id: 'leads-endpoint', value: state.settings?.leadsEndpoint || '', dir: 'ltr' });
    const proxyUrl = input({ id: 'proxy-url', value: state.settings?.proxyUrl || '', dir: 'ltr' });
    const signup = input({ id: 'signup-open', type: 'checkbox', checked: state.settings?.signupOpen !== false });
    panel.append(
      field('شماره کارت', number), field('نام صاحب حساب', holder), field('بانک', bank),
      field('آدرس دریافت لید', endpoint), field('آدرس پروکسی هوش مصنوعی', proxyUrl),
      el('label', { class: 'check' }, signup, 'ثبت‌نام باز باشد'),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
        await act.adminSaveSettings({
          card: { number: number.value.trim(), holder: holder.value.trim(), bank: bank.value.trim() },
          leadsEndpoint: endpoint.value.trim(),
          proxyUrl: proxyUrl.value.trim(),
          signupOpen: signup.checked,
        });
        toast('تنظیمات ذخیره شد');
      } }, 'ذخیرهٔ تنظیمات'),
    );
  }
  if (tab === 'export') {
    panel.append(el('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
      const backup = await act.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const link = el('a', { href: URL.createObjectURL(blob), download: 'sellar-all.json' });
      link.click();
    } }, 'دانلود همهٔ داده‌ها'));
  }
  ctx.mount(el('div', { class: 'view-inner' },
    pageHead('مدیریت', 'عددها از دادهٔ همین مرورگر جمع می‌شوند.'),
    el('div', { class: 'tabs' }, ...tabs.map(([id, label]) => el('a', { href: `#/app/admin?tab=${id}`, 'aria-selected': tab === id ? 'true' : 'false' }, label))),
    panel,
  ), 'مدیریت', 'admin');
}

export async function showMissing(ctx) {
  ctx.shell?.hide();
  const root = document.querySelector('#gate');
  root.hidden = false;
  root.replaceChildren(el('div', { class: 'auth-card' },
    pageHead('صفحه پیدا نشد', 'این مسیر در ویرا نیست.'),
    el('a', { class: 'btn btn-primary', href: '#/' }, 'بازگشت به خانه'),
    el('p', { class: 'signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  ));
}
