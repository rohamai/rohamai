import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { flushToasts, mountToasts, toast } from '../ui/toast.js';
import { state, toggleTheme } from './state.js';
import { effectivePlan, resolveLimits } from '../lib/plans.js';
import { loadProfile } from '../lib/profileStore.js';
import { loadPage } from '../lib/metrics.js';
import { logout, selectShop, addShop } from './actions.js';
import { includesFa } from '../lib/search.js';
import { num } from '../ui/widgets.js';

const NAV = [
  { group: '', items: [
    { id: 'dashboard', href: '#/app', label: 'داشبورد', icon: 'dashboard' },
    { id: 'path', href: '#/app/path', label: 'مسیر پیج', icon: 'route' },
    { id: 'studio', href: '#/app/studio', label: 'استودیو محتوا', icon: 'pen' },
    { id: 'rivals', href: '#/app/competitors', label: 'تحلیل رقبا', icon: 'search' },
    { id: 'courses', href: '#/دوره-ها', label: 'دوره‌ها', icon: 'book' },
    { id: 'blog', href: '#/وبلاگ', label: 'وبلاگ‌ها', icon: 'layers' },
    { id: 'plans', href: '#/app/tariff', label: 'اشتراک‌ها', icon: 'card' },
    { id: 'support', href: '#/app/support', label: 'پشتیبانی', icon: 'chat' },
    { id: 'profile', href: '#/app/profile', label: 'پروفایل', icon: 'user' },
    { id: 'flow', href: '#/app/flow', label: 'مسیر کاربر', icon: 'flow' },
    { id: 'price', href: '#/app/pricing', label: 'قیمت‌گذاری', icon: 'tag' },
    { id: 'memory', href: '#/app/memory', label: 'حافظه', icon: 'archive' },
    { id: 'admin', href: '#/app/admin', label: 'پنل مدیریت', icon: 'shield', admin: true },
  ]},
];

const TABS = [
  { id: 'dashboard', href: '#/app', label: 'خانه', icon: 'home' },
  { id: 'path', href: '#/app/path', label: 'مسیر', icon: 'route' },
  { id: 'studio', href: '#/app/studio', label: 'ساخت', icon: 'plus', plus: true },
  { id: 'courses', href: '#/دوره-ها', label: 'دوره‌ها', icon: 'book' },
  { id: 'profile', href: '#/app/profile', label: 'پنل', icon: 'user' },
];

let primaryFn = null;

export function createShell(root) {
  const usageFill = el('span', { class: 'usage-fill' });
  const usageText = el('p', { class: 'usage-copy' });
  const shopButton = el('button', { type: 'button', class: 'shop-switch' }, 'پیج');
  const title = el('p', { class: 'top-title' });
  const primary = el('button', { type: 'button', class: 'btn btn-primary', hidden: true });
  const main = el('main', { id: 'view', class: 'view', tabindex: '-1' });
  const drawer = el('div', { class: 'drawer-root', hidden: true });
  const search = el('div', { class: 'search-root', hidden: true });
  const offline = el('p', { class: 'offline', hidden: true }, 'آفلاین هستی. موتور محلی کار می‌کند و ذخیره‌ها روی همین دستگاه می‌مانند.');
  const guest = el('p', { class: 'guest-bar', hidden: true },
    'دادهٔ مهمان روی همین مرورگر می‌ماند. ',
    el('a', { href: '#/ثبت‌نام' }, 'ساخت حساب'),
  );

  const sideNav = el('div', { class: 'side-nav' });
  const sideThumb = el('span', { class: 'side-thumb' });
  const sideBar = el('div', { class: 'side-bar', hidden: true, 'aria-hidden': 'true' }, sideThumb);
  const sideScroll = el('div', { class: 'side-scroll' }, sideNav, sideBar);
  function paintThumb() {
    const extra = sideNav.scrollHeight - sideNav.clientHeight;
    sideScroll.classList.toggle('is-overflow', extra > 1);
    if (extra <= 1) {
      sideBar.hidden = true;
      return;
    }
    sideBar.hidden = false;
    const track = sideNav.clientHeight;
    const height = Math.max(28, Math.round(track * (track / sideNav.scrollHeight)));
    const top = Math.round((track - height) * (sideNav.scrollTop / extra));
    sideThumb.style.height = `${height}px`;
    sideThumb.style.transform = `translateY(${top}px)`;
  }
  sideNav.addEventListener('scroll', paintThumb, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(paintThumb).observe(sideNav);
  const tabbar = el('nav', { class: 'tabbar dock-app', 'aria-label': 'ناوبری اصلی' });
  const userRow = el('div', { class: 'user-row' });

  function paintNav(active) {
    sideNav.replaceChildren();
    for (const group of NAV) {
      const items = group.items.filter((item) => !item.admin || state.role === 'admin');
      if (!items.length) continue;
      const block = el('div', { class: 'nav-group' }, group.group ? el('p', { class: 'nav-label' }, group.group) : null);
      for (const item of items) {
        const link = el('a', { href: item.href, class: 'nav-link', title: item.label }, el('span', { class: 'nav-ico' }, icon(item.icon)), el('span', { class: 'side-label' }, item.label));
        if (item.id === active) link.setAttribute('aria-current', 'page');
        if (item.id === 'dm' && state.draftDms > 0) link.append(el('span', { class: 'count' }, num(state.draftDms)));
        block.append(link);
      }
      sideNav.append(block);
    }
    tabbar.replaceChildren();
    for (const item of TABS) {
      const link = el('a', { href: item.href, class: item.plus ? 'plus' : '', 'aria-label': item.label, title: item.label }, icon(item.icon), item.plus ? null : el('span', { class: 'tab-label' }, item.label));
      if (item.id === active || (item.plus && active === 'studio')) link.setAttribute('aria-current', 'page');
      tabbar.append(link);
    }
    requestAnimationFrame(paintThumb);
  }

  const themeBtn = el('button', { type: 'button', class: 'btn rail-theme', onClick: () => { toggleTheme(); paintTheme(); } });
  function paintTheme() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const label = 'حالت روز / شب';
    themeBtn.title = label;
    themeBtn.setAttribute('aria-label', label);
    themeBtn.replaceChildren(icon('sun'), icon('moon'), document.createTextNode('حالت نمایش'));
  }
  paintTheme();
  const topAvatar = el('a', { href: '#/app/profile', class: 'top-user' });
  function paintUser() {
    const profile = loadProfile(state.ownerId);
    const name = profile.name || state.user?.name || (state.role === 'guest' ? 'مهمان' : 'حساب من');
    const activePlan = state.role === 'admin' ? 'pro' : effectivePlan(state.user);
    const plan = state.role === 'admin' ? 'مدیر' : state.role === 'guest' ? 'آزمایش رایگان' : (activePlan === 'pro' ? 'پرو' : activePlan === 'shop' ? 'فروشگاهی' : activePlan === 'base' ? 'پایه' : 'رایگان');
    paintPlan(activePlan);
    const avatar = profile.avatar
      ? el('img', { class: 'avatar', src: profile.avatar, alt: '' })
      : el('span', { class: 'avatar' }, name.slice(0, 1) || 'س');
    userRow.replaceChildren(
      el('div', { class: 'who' }, avatar, el('div', {}, el('strong', {}, name), el('span', {}, plan))),
    );
    topAvatar.replaceChildren(profile.avatar ? el('img', { class: 'avatar', src: profile.avatar, alt: '' }) : el('span', { class: 'avatar' }, name.slice(0, 1) || 'س'), el('span', {}, name));
    shopButton.textContent = state.shop?.name || loadPage().handle || 'پیج من';
    guest.hidden = state.role !== 'guest';
    const max = state.role === 'admin' ? 800 : resolveLimits(activePlan, state.settings).gens;
    const used = state.usageCount || 0;
    usageFill.style.width = `${Math.min(100, Math.round((used / max) * 100))}%`;
    usageText.textContent = `${num(used)} از ${num(max)} تولید این ماه`;
  }

  function openDrawer() {
    const links = NAV.flatMap((group) => group.items).filter((item) => !item.admin || state.role === 'admin');
    drawer.hidden = false;
    drawer.replaceChildren(el('button', { type: 'button', class: 'scrim-btn', 'aria-label': 'بستن', onClick: closeDrawer }),
      el('div', { class: 'drawer float', role: 'dialog', 'aria-label': 'بیشتر' },
        el('div', { class: 'row' }, el('h2', {}, 'بیشتر'), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'بستن', onClick: closeDrawer }, icon('x'))),
        ...links.map((item) => el('a', { href: item.href, class: 'drawer-link', onClick: closeDrawer }, icon(item.icon), item.label)),
        el('button', { type: 'button', class: 'drawer-link', onClick: async () => { closeDrawer(); await logout(); location.hash = '#/'; } }, icon('logout', true), 'خروج از حساب'),
      ));
  }
  function closeDrawer() { drawer.hidden = true; drawer.replaceChildren(); }

  async function openSearch() {
    const box = inputBox();
    const list = el('div', { class: 'search-list' });
    const dialog = el('div', { class: 'scrim' },
      el('div', { class: 'modal float search-modal', role: 'dialog', 'aria-label': 'جستجوی حافظه' },
        el('h2', {}, 'جستجوی حافظه'),
        box,
        list,
        el('button', { type: 'button', class: 'btn', onClick: close }, 'بستن'),
      ));
    function close() { search.hidden = true; search.replaceChildren(); }
    box.addEventListener('input', async () => {
      const q = box.value.trim();
      list.replaceChildren();
      if (!q || !state.shop) return;
      const items = state.items.filter((item) => includesFa(`${item.title} ${item.body}`, q)).slice(0, 8);
      const products = state.products.filter((product) => includesFa(product.name, q)).slice(0, 5);
      for (const product of products) list.append(el('a', { href: '#/app/memory', onClick: close }, `محصول · ${product.name}`));
      for (const item of items) {
        const href = item.type === 'caption' ? '#/app/captions' : item.type === 'dm' ? '#/app/dm' : item.type === 'story' ? '#/app/stories' : '#/app/memory';
        list.append(el('a', { href, onClick: close }, `${item.type} · ${item.title || 'بدون عنوان'}`));
      }
      if (!products.length && !items.length) list.append(el('p', {}, 'چیزی در حافظه پیدا نشد.'));
    });
    search.hidden = false;
    search.replaceChildren(dialog);
    box.focus();
  }

  function inputBox() {
    return el('input', { class: 'input', type: 'search', placeholder: 'نام محصول، کپشن یا قانون', 'aria-label': 'جستجو' });
  }

  shopButton.addEventListener('click', async () => {
    const menu = el('div', { class: 'menu float', role: 'menu' });
    for (const shop of state.shops) {
      menu.append(el('button', { type: 'button', onClick: async () => { menu.remove(); await selectShop(shop.id); location.hash = '#/app'; } }, shop.name || 'بدون نام'));
    }
    menu.append(el('button', { type: 'button', onClick: async () => {
      menu.remove();
      const name = window.prompt('نام پیج تازه');
      if (!name) return;
      try { await addShop(name); location.hash = '#/app/memory'; }
      catch (error) { toast(error.message, { tone: 'err' }); }
    } }, 'پیج تازه'));
    shopButton.after(menu);
    setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 0);
  });

  primary.addEventListener('click', () => primaryFn?.());

  const logoutFoot = el('button', { type: 'button', class: 'btn', onClick: async () => { await logout(); location.hash = '#/'; } }, icon('logout', true), 'خروج از حساب');
  const planCard = el('div', { class: 'plan-card' });
  function paintPlan(planId) {
    const pro = planId === 'pro';
    const planName = pro ? 'پلن پرو' : planId === 'shop' ? 'پلن فروشگاهی' : planId === 'base' ? 'پلن پایه' : 'پلن رایگان';
    document.querySelectorAll('.side-plan').forEach((node) => { node.textContent = planName; });
    planCard.replaceChildren(
      el('p', { class: 'plan-kicker' }, pro ? 'پرو فعال' : 'هوشمندتر رشد کن'),
      el('p', { class: 'plan-perks' }, pro ? 'تولید گسترده و تحلیل رقیب روشن است.' : 'ایدهٔ محتوا، مسیر پیج و تحلیل رقیب.'),
      pro
        ? el('span', { class: 'pro-badge' }, 'پرو فعال')
        : el('a', { class: 'btn btn-primary plan-upgrade', href: '#/app/tariff' }, icon('rocket'), 'ارتقا به پرو'),
    );
  }
  const sidebar = el('aside', { class: 'sidebar rail-app' },
    el('div', { class: 'side-head' },
      el('div', {}, el('a', { class: 'side-brand wordmark', href: '#/app' }, 'ویرا'), el('span', { class: 'side-plan' }, 'ادمین هوشمند پیج اینستاگرام')),
    ),
    shopButton,
    sideScroll,
    planCard,
    el('div', { class: 'side-foot' },
      themeBtn,
      el('a', { class: 'btn', href: '#/app/tariff' }, icon('card'), 'اشتراک‌ها'),
      logoutFoot,
    ),
  );
  void userRow;
  void usageText;
  void usageFill;

  root.replaceChildren(
    offline,
    guest,
    el('div', { class: 'shell' },
      sidebar,
      el('div', { class: 'workspace' },
        el('header', { class: 'topbar util-bar' },
          el('a', { class: 'wordmark mobile-only-brand', href: '#/لندینگ' }, 'ویرا'),
          title,
          el('div', { class: 'util-actions' },
            el('button', { type: 'button', class: 'icon-btn bell', 'aria-label': 'جستجو', onClick: openSearch }, icon('search')),
            el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'حالت روز / شب', onClick: () => { toggleTheme(); paintTheme(); } }, icon(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon')),
            topAvatar,
            primary,
          ),
        ),
        main,
      ),
    ),
    tabbar,
    drawer,
    search,
  );
  mountToasts(document.body);

  window.addEventListener('online', () => { offline.hidden = true; });
  window.addEventListener('offline', () => { offline.hidden = false; });
  if (!navigator.onLine) offline.hidden = false;

  window.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape') { closeDrawer(); search.hidden = true; }
  });

  return {
    main,
    show() { root.hidden = false; document.body.classList.add('in-app'); document.body.classList.remove('on-land'); flushToasts(); },
    hide() { root.hidden = true; document.body.classList.remove('in-app'); },
    setActive(id) { paintNav(id); paintUser(); },
    setTitle(text) { title.textContent = text; },
    setPrimary(label, fn) {
      primary.hidden = !label;
      primary.textContent = label || '';
      primaryFn = fn || null;
    },
    refresh: paintUser,
  };
}
