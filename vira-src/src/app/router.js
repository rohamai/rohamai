import { createShell } from './shell.js';
import { state } from './state.js';
import { boot, enterGuest, loadShopContext } from './actions.js';
import * as screens from '../views/screens.js';
import * as product from '../views/product.js';
import { enhanceLanding } from '../views/landing.js';
import { showFlow } from '../views/flow.js';
import { showCatalog, showOwnerAdmin, showPublicCatalog } from '../views/catalog.js';
import { showGrowth } from '../views/growth.js';
import { showOnboarding } from '../views/screens.js';
import { needsOnboarding } from '../lib/growth.js';

let shell;

function parse() {
  const raw = decodeURIComponent((location.hash || '#').replace(/^#/, '') || '/');
  const [pathPart, query] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return { path, params: new URLSearchParams(query || '') };
}

function mount(node, title, active, primaryLabel, primaryFn) {
  document.querySelector('#site').hidden = true;
  const gate = document.querySelector('#gate');
  gate.hidden = true;
  gate.replaceChildren();
  shell.show();
  shell.setTitle(title);
  shell.setActive(active);
  shell.setPrimary(primaryLabel, primaryFn);
  shell.main.classList.remove('view-enter');
  void shell.main.offsetWidth;
  shell.main.classList.add('view-enter');
  shell.main.replaceChildren(node);
  document.title = `${title} · ویرا`;
}

export async function render() {
  const { path, params } = parse();
  document.documentElement.setAttribute('data-palette', 'blue');
  const site = document.querySelector('#site');
  const gate = document.querySelector('#gate');
  const anchorEl = !path.startsWith('/app') && path !== '/' ? document.getElementById(path.slice(1)) : null;
  const anchor = anchorEl && site.contains(anchorEl) ? anchorEl : null;
  const ctx = { shell, mount, params, path };
  const signedIn = state.role === 'user' || state.role === 'admin';
  const landChrome = (on) => {
    document.body.classList.toggle('on-land', on);
    document.querySelector('#rail')?.toggleAttribute('hidden', !on);
    document.querySelector('#mobile-bar')?.toggleAttribute('hidden', !on);
    document.querySelector('#dock')?.toggleAttribute('hidden', !on);
  };
  if (path === '/' && signedIn) {
    await loadShopContext();
    landChrome(false);
    if (needsOnboarding()) return showOnboarding(ctx);
    return product.showDash(ctx);
  }
  if (path === '/' || path === '/لندینگ' || path === '/معرفی' || (anchor && !path.startsWith('/app'))) {
    shell.hide();
    gate.hidden = true;
    site.hidden = false;
    landChrome(true);
    document.title = 'ویرا — ادمین هوشمند پیج اینستاگرام';
    if (anchor) anchor.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return;
  }
  if (path === '/مهمان') {
    await enterGuest();
    location.hash = '#/app';
    return;
  }
  if (path === '/ورود' || path === '/ثبت‌نام') {
    site.hidden = true;
    landChrome(false);
    return screens.showAuth(ctx, path === '/ثبت‌نام' ? 'signup' : 'login');
  }
  if (path === '/قوانین' || path === '/حریم-خصوصی' || path === '/لغو-و-بازپرداخت') {
    shell.hide();
    site.hidden = true;
    gate.hidden = false;
    landChrome(false);
    const map = {
      '/قوانین': ['قوانین استفاده', 'این متن جای‌نگهدار است و باید پیش از اتکا، توسط متخصص حقوقی نوشته یا بازبینی شود. ویرا پیش‌نویس می‌سازد و پیام را ارسال نمی‌کند. دادهٔ این نسخه در همین مرورگر می‌ماند.'],
      '/حریم-خصوصی': ['حریم خصوصی', 'این متن جای‌نگهدار است. تا اتصال سرور، حافظهٔ پیج، گفتگوها و لیدها فقط در همین دستگاه ذخیره می‌شوند. کلید هوش مصنوعی داخل فایل پشتیبان نیست.'],
      '/لغو-و-بازپرداخت': ['لغو و بازپرداخت', 'سیاست بازپرداخت هنوز توسط متخصص حقوقی ثبت نشده. فعال‌سازی پلن فقط بعد از کد فعال‌سازی، یا با کد تخفیف ۱۰۰٪، انجام می‌شود.'],
    };
    const [title, body] = map[path];
    gate.replaceChildren(document.createElement('div'));
    const card = gate.firstChild;
    card.className = 'auth-card';
    const h = document.createElement('h1');
    h.id = 'page-title';
    h.tabIndex = -1;
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = body;
    const a = document.createElement('a');
    a.href = '#/';
    a.textContent = 'بازگشت';
    const s = document.createElement('p');
    s.className = 'signature';
    s.textContent = 'ساخته‌شده توسط رهام مفاخری';
    card.append(h, p, a, s);
    document.title = `${title} · ویرا`;
    h.focus();
    return;
  }
  const catalogKind = path === '/دوره-ها' || path.startsWith('/دوره-ها/') ? 'courses' : (path === '/وبلاگ' || path.startsWith('/وبلاگ/') ? 'blog' : '');
  if (catalogKind) {
    const piece = decodeURIComponent(path.split('/')[2] || '');
    if (state.session) {
      await loadShopContext();
      landChrome(false);
      return showCatalog(ctx, catalogKind, piece);
    }
    shell.hide();
    landChrome(true);
    return showPublicCatalog(catalogKind, piece);
  }
  if (!state.session) await enterGuest();
  await loadShopContext();
  landChrome(false);
  if (path === '/app/onboarding' || ((path === '/' || path === '/app') && needsOnboarding())) return showOnboarding(ctx);
  if (path === '/') return product.showDash(ctx);
  if (path === '/app') return product.showDash(ctx);
  if (path === '/app/path') return showGrowth(ctx);
  if (path === '/app/studio') return product.showStudio(ctx, params);
  if (path === '/app/flow') return showFlow(ctx);
  if (path === '/app/analyze') return product.showAudit(ctx);
  if (path === '/app/competitors') return product.showRivals(ctx);
  if (path === '/app/pricing') return product.showPrice(ctx);
  if (path === '/app/memory') return product.showArchive(ctx);
  if (path === '/app/support') return product.showSupport(ctx);
  if (path === '/app/profile') return product.showAccount(ctx);
  if (path === '/app/tariff') return product.showTariff(ctx);
  if (path === '/app/faq') return product.showFaq(ctx);
  if (path === '/app/plans') return screens.showPlans(ctx);
  if (path === '/app/admin') return params.get('tab') === 'legacy' ? product.showAdminDesk(ctx) : showOwnerAdmin(ctx);
  return screens.showMissing(ctx);
}

export async function start() {
  shell = createShell(document.querySelector('#app'));
  await boot();
  enhanceLanding();
  window.addEventListener('hashchange', () => { render().catch((error) => showFail(error)); });
  await render();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state.session) loadShopContext().catch(() => {}); });
}

function showFail(error) {
  const gate = document.querySelector('#gate');
  shell.hide();
  document.querySelector('#site').hidden = true;
  gate.hidden = false;
  gate.textContent = '';
  const box = document.createElement('div');
  box.className = 'auth-card';
  const h = document.createElement('h1');
  h.textContent = 'این صفحه باز نشد';
  const p = document.createElement('p');
  p.textContent = error?.message || 'یک بار دیگر تلاش کن.';
  const b = document.createElement('button');
  b.className = 'btn btn-primary';
  b.type = 'button';
  b.textContent = 'دوباره';
  b.addEventListener('click', () => render().catch(showFail));
  box.append(h, p, b);
  gate.append(box);
}
