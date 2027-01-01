import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { copyText, field, input, money, num, pageHead, select } from '../ui/widgets.js';
import { formatJalali } from '../lib/format.js';
import { state } from '../app/state.js';
import { priceOf } from '../lib/plans.js';
import { activatePlan } from '../app/actions.js';
import {
  AUTHOR, consumeCoupon, courseMinutes, createCoupon, deleteCoupon, enrollCourse, isEnrolled,
  loadBlog, loadCoupons, loadCourses, loadEnrollments, makeFreeCourseCoupon, quoteCoupon,
  saveBlog, saveCourses, scopeLabel, setCouponActive,
} from '../lib/catalog.js';

function reload(hash) {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function leads() {
  try {
    const rows = JSON.parse(localStorage.getItem('vira_leads_v1') || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function saveLeads(rows) {
  localStorage.setItem('vira_leads_v1', JSON.stringify(rows));
}

function priceBlock(quote, plain) {
  if (!quote?.ok) return el('p', { class: 'plan-price' }, plain);
  return el('div', { class: 'price-stack' },
    el('p', { class: 'was' }, money(quote.amountBefore)),
    el('p', { class: 'plan-price' }, quote.free ? '۰ تومان (رایگان با کد تخفیف)' : money(quote.amountAfter)),
    el('p', { class: 'hint' }, quote.free ? 'با این کد چیزی پرداخت نمی‌شود.' : `تخفیف ${money(quote.discount)}`),
  );
}

function couponRow(scope, price, onQuote) {
  const box = input({ dir: 'ltr', placeholder: 'کد تخفیف', autocomplete: 'off' });
  const note = el('p', { class: 'hint coupon-note' });
  const row = el('div', { class: 'coupon-row' },
    el('label', { class: 'coupon-label coupon-pill' }, icon('ticket'), 'کد تخفیف دارید؟', box),
    el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
      const quote = quoteCoupon(box.value, { coupons: loadCoupons(), scope, price });
      if (!quote.ok) {
        note.textContent = quote.reason;
        toast(quote.reason, { tone: 'err' });
        onQuote(null);
        return;
      }
      note.textContent = quote.free ? '۰ تومان (رایگان با کد تخفیف)' : `تخفیف ${money(quote.discount)}؛ مبلغ نهایی ${money(quote.amountAfter)}`;
      toast(quote.free ? 'کد ۱۰۰٪ اعمال شد' : 'کد تخفیف اعمال شد');
      onQuote(quote);
    } }, 'اعمال'),
  );
  return { row, note, box };
}

export function showOwnerAdmin(ctx) {
  if (state.role !== 'admin') { location.hash = '#/app'; return; }
  const tab = ctx.params.get('tab') || 'coupons';
  const tabs = [
    ['coupons', 'کدهای تخفیف'],
    ['blog', 'مدیریت وبلاگ'],
    ['courses', 'مدیریت دوره‌ها'],
    ['leads', 'لیدهای ثبت‌شده'],
  ];
  const body = el('div', { class: 'admin-body' });
  if (tab === 'blog') body.append(blogAdmin());
  else if (tab === 'courses') body.append(coursesAdmin());
  else if (tab === 'leads') body.append(leadsAdmin());
  else body.append(couponAdmin());
  ctx.mount(el('div', { class: 'view-inner admin-panel' },
    pageHead('پنل مدیریت', 'کد تخفیف، وبلاگ، دوره و لیدهای همین دستگاه.'),
    el('div', { class: 'admin-jump' },
      el('a', { class: 'btn', href: '#/app' }, 'فضای کار'),
      el('a', { class: 'btn', href: '#/لندینگ' }, 'پیش‌نمایش لندینگ'),
      el('a', { class: 'btn', href: '#/app/admin?tab=legacy' }, 'کاربران و پشتیبانی'),
    ),
    el('div', { class: 'admin-tabs', role: 'tablist' }, ...tabs.map(([id, label]) => el('a', {
      class: `btn${tab === id ? ' btn-primary' : ''}`,
      href: `#/app/admin?tab=${id}`,
      role: 'tab',
      'aria-selected': tab === id ? 'true' : 'false',
    }, label))),
    body,
  ), 'پنل مدیریت', 'admin');
}

function couponAdmin() {
  const code = input({ dir: 'ltr', placeholder: 'VIRA20' });
  const kind = select({}, [{ value: 'percent', label: 'درصدی' }, { value: 'fixed', label: 'مبلغ ثابت (تومان)' }], 'percent');
  const amount = input({ inputmode: 'numeric', value: '20' });
  const maxUses = input({ inputmode: 'numeric', placeholder: 'خالی = نامحدود' });
  const scope = select({}, [
    { value: 'both', label: 'اشتراک‌ها و دوره‌ها' },
    { value: 'subs', label: 'فقط اشتراک‌ها' },
    { value: 'courses', label: 'فقط دوره‌ها' },
  ], 'both');
  const list = el('div', { class: 'stack' });
  function paint() {
    const rows = loadCoupons();
    list.replaceChildren(...(rows.length ? rows.map((coupon) => el('article', { class: 'panel coupon-card' },
      el('h3', { dir: 'ltr' }, coupon.code),
      el('p', {}, coupon.kind === 'fixed' ? money(coupon.amount) : `${num(coupon.amount)}٪`),
      el('p', { class: 'hint' }, `${scopeLabel(coupon.scope)} · ${num(coupon.usedCount || 0)} استفاده${coupon.maxUses ? ` از ${num(coupon.maxUses)}` : ' · نامحدود'} · ${coupon.active ? 'فعال' : 'غیرفعال'}`),
      el('div', { class: 'row wrap-row' },
        el('button', { type: 'button', class: 'btn', onClick: async () => { await copyText(coupon.code); } }, 'کپی کد'),
        el('button', { type: 'button', class: 'btn', onClick: () => { setCouponActive(coupon.id, !coupon.active); paint(); toast(coupon.active ? 'کد خاموش شد' : 'کد روشن شد'); } }, coupon.active ? 'غیرفعال' : 'فعال'),
        el('button', { type: 'button', class: 'btn', onClick: () => { deleteCoupon(coupon.id); paint(); toast('کد حذف شد'); } }, 'حذف'),
      ),
    )) : [el('p', {}, 'هنوز کدی نساخته‌اید.')]));
  }
  paint();
  return el('div', {},
    el('div', { class: 'panel' },
      el('h2', {}, 'کد تازه'),
      field('کد تخفیف', code),
      field('نوع تخفیف', kind),
      field('مقدار تخفیف', amount),
      field('سقف تعداد استفاده', maxUses),
      field('کاربرد', scope),
      el('div', { class: 'row wrap-row' },
        el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
          const made = createCoupon({ code: code.value, kind: kind.value, amount: amount.value, maxUses: maxUses.value, scope: scope.value });
          if (!made.ok) { toast(made.reason, { tone: 'err' }); return; }
          toast('کد ساخته شد');
          paint();
        } }, 'ساخت کد'),
        el('button', { type: 'button', class: 'btn', onClick: () => {
          const preset = makeFreeCourseCoupon(loadCoupons());
          const made = createCoupon(preset);
          if (!made.ok) { toast(made.reason, { tone: 'err' }); return; }
          toast(`کد ${preset.code} برای ۱۰۰٪ دوره‌ها ساخته شد`);
          paint();
        } }, '۱۰۰٪ رایگان برای دوره‌ها'),
      ),
    ),
    el('h2', {}, 'کدهای ساخته‌شده'),
    list,
  );
}

function blogAdmin() {
  const posts = loadBlog();
  const editing = el('div');
  function open(post) {
    const title = input({ value: post?.title || '' });
    const category = input({ value: post?.category || 'رشد' });
    const body = el('textarea', { class: 'input area', rows: '8' }, (post?.sections || []).map((section) => `## ${section.heading}\n${(section.paragraphs || []).join('\n\n')}`).join('\n\n'));
    editing.replaceChildren(el('div', { class: 'panel' },
      field('عنوان', title),
      field('دسته', category),
      field('متن، هر بخش با ##', body),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
        const sections = String(body.value || '').split(/\n(?=## )/).map((block) => {
          const lines = block.trim().split('\n');
          const heading = lines[0].replace(/^##\s*/, '').trim();
          const paragraphs = lines.slice(1).join('\n').split(/\n\n+/).map((item) => item.trim()).filter(Boolean);
          return heading ? { heading, paragraphs } : null;
        }).filter(Boolean);
        if (!title.value.trim() || !sections.length) { toast('عنوان و حداقل یک بخش لازم است.', { tone: 'err' }); return; }
        const next = loadBlog().filter((item) => item.id !== post?.id);
        const row = { id: post?.id || crypto.randomUUID(), title: title.value.trim(), category: category.value.trim() || 'عمومی', publishedAt: post?.publishedAt || Date.now(), author: AUTHOR, sections };
        row.excerpt = sections[0].paragraphs[0]?.slice(0, 180) || row.title;
        row.minutes = Math.max(1, Math.round(sections.reduce((sum, section) => sum + section.paragraphs.join(' ').split(/\s+/).length, 0) / 180));
        next.unshift(row);
        saveBlog(next);
        toast('مطلب ذخیره شد');
        reload('#/app/admin?tab=blog');
      } }, 'ذخیرهٔ مطلب'),
    ));
  }
  return el('div', {},
    el('button', { type: 'button', class: 'btn btn-primary', onClick: () => open(null) }, 'مطلب تازه'),
    editing,
    el('div', { class: 'stack' }, ...posts.map((post) => el('article', { class: 'panel' },
      el('h3', {}, post.title),
      el('p', { class: 'hint' }, post.category),
      el('div', { class: 'row wrap-row' },
        el('button', { type: 'button', class: 'btn', onClick: () => open(post) }, 'ویرایش'),
        el('button', { type: 'button', class: 'btn', onClick: () => { saveBlog(loadBlog().filter((item) => item.id !== post.id)); toast('مطلب حذف شد'); reload('#/app/admin?tab=blog'); } }, 'حذف'),
      ),
    ))),
  );
}

function coursesAdmin() {
  const courses = loadCourses();
  const editing = el('div');
  function open(course) {
    const title = input({ value: course?.title || '' });
    const level = select({}, [{ value: 'مقدماتی', label: 'مقدماتی' }, { value: 'متوسط', label: 'متوسط' }, { value: 'پیشرفته', label: 'پیشرفته' }], course?.level || 'مقدماتی');
    const price = input({ inputmode: 'numeric', value: course ? String(course.price) : '0' });
    const summary = input({ value: course?.summary || '' });
    const body = el('textarea', { class: 'input area', rows: '8' }, (course?.lessons || []).map((lesson) => `## ${lesson.title} | ${lesson.minutes}\n${(lesson.paragraphs || []).join('\n\n')}`).join('\n\n'));
    editing.replaceChildren(el('div', { class: 'panel' },
      field('عنوان دوره', title),
      field('سطح', level),
      field('قیمت تومان، صفر یعنی رایگان', price),
      field('خلاصه', summary),
      field('درس‌ها، هر درس با ## عنوان | دقیقه', body),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
        const lessons = String(body.value || '').split(/\n(?=## )/).map((block) => {
          const lines = block.trim().split('\n');
          const head = lines[0].replace(/^##\s*/, '');
          const [name, minutes] = head.split('|');
          const paragraphs = lines.slice(1).join('\n').split(/\n\n+/).map((item) => item.trim()).filter(Boolean);
          if (!name?.trim()) return null;
          return { title: name.trim(), minutes: Number(minutes) || 5, paragraphs };
        }).filter(Boolean);
        if (!title.value.trim() || !lessons.length) { toast('عنوان و حداقل یک درس لازم است.', { tone: 'err' }); return; }
        const next = loadCourses().filter((item) => item.id !== course?.id);
        next.unshift({ id: course?.id || crypto.randomUUID(), title: title.value.trim(), level: level.value, price: Math.max(0, Number(price.value) || 0), summary: summary.value.trim(), lessons });
        saveCourses(next);
        toast('دوره ذخیره شد');
        reload('#/app/admin?tab=courses');
      } }, 'ذخیرهٔ دوره'),
    ));
  }
  return el('div', {},
    el('button', { type: 'button', class: 'btn btn-primary', onClick: () => open(null) }, 'دورهٔ تازه'),
    editing,
    el('div', { class: 'stack' }, ...courses.map((course) => el('article', { class: 'panel' },
      el('h3', {}, course.title),
      el('div', { class: 'row wrap-row' },
        el('button', { type: 'button', class: 'btn', onClick: () => open(course) }, 'ویرایش'),
        el('button', { type: 'button', class: 'btn', onClick: () => { saveCourses(loadCourses().filter((item) => item.id !== course.id)); toast('دوره حذف شد'); reload('#/app/admin?tab=courses'); } }, 'حذف'),
      ),
    ))),
  );
}

function leadsAdmin() {
  const rows = leads();
  return el('div', {},
    el('div', { class: 'row wrap-row' },
      el('button', { type: 'button', class: 'btn', onClick: () => {
        const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'vira-leads.json';
        link.click();
        URL.revokeObjectURL(url);
        toast('خروجی لیدها آماده شد');
      } }, 'خروجی گرفتن'),
      el('button', { type: 'button', class: 'btn', onClick: () => { saveLeads([]); toast('لیدها پاک شد'); reload('#/app/admin?tab=leads'); } }, 'حذف همه'),
    ),
    rows.length ? el('div', { class: 'stack' }, ...rows.map((lead, index) => el('article', { class: 'panel' },
      el('h3', { dir: 'ltr' }, lead.handle || 'بدون آیدی'),
      el('p', { dir: 'ltr' }, lead.contact || ''),
      el('p', { class: 'hint' }, formatJalali(lead.at || Date.now())),
      el('button', { type: 'button', class: 'btn', onClick: () => {
        const next = leads();
        next.splice(index, 1);
        saveLeads(next);
        toast('لید حذف شد');
        reload('#/app/admin?tab=leads');
      } }, 'حذف'),
    ))) : el('p', {}, 'لیدی از لندینگ نرسیده.'),
  );
}

function articleView(post) {
  return el('article', { class: 'article-read' },
    el('p', { class: 'kicker' }, post.category),
    el('h1', { id: 'page-title' }, post.title),
    el('p', { class: 'hint' }, `${AUTHOR} · ${formatJalali(post.publishedAt)} · ${num(post.minutes)} دقیقه`),
    ...(post.sections || []).flatMap((section) => [
      el('h2', {}, section.heading),
      ...(section.paragraphs || []).map((paragraph) => el('p', {}, paragraph)),
    ]),
  );
}

function blogList(onOpen) {
  let category = 'همه';
  const host = el('div');
  const posts = loadBlog();
  const cats = ['همه', ...new Set(posts.map((post) => post.category))];
  function paint() {
    const shown = posts.filter((post) => category === 'همه' || post.category === category);
    host.replaceChildren(
      el('div', { class: 'filter-row' }, ...cats.map((item) => el('button', {
        type: 'button',
        class: `btn${item === category ? ' btn-primary' : ''}`,
        onClick: () => { category = item; paint(); },
      }, item))),
      el('div', { class: 'catalog-grid' }, ...shown.map((post) => el('article', { class: 'panel catalog-card' },
        el('p', { class: 'kicker' }, post.category),
        el('h2', {}, post.title),
        el('p', {}, post.excerpt),
        el('p', { class: 'hint' }, `${AUTHOR} · ${formatJalali(post.publishedAt)} · ${num(post.minutes)} دقیقه`),
        el('a', { class: 'btn btn-primary', href: onOpen(post.id) }, 'خواندن مطلب'),
      ))),
    );
  }
  paint();
  return host;
}

function courseCards(onOpen) {
  return el('div', { class: 'catalog-grid' }, ...loadCourses().map((course) => {
    const enrolled = isEnrolled(course.id);
    return el('article', { class: 'panel catalog-card' },
      el('p', { class: 'kicker' }, course.level),
      el('h2', {}, course.title),
      el('p', {}, course.summary),
      el('p', { class: 'hint' }, `${num(course.lessons.length)} درس · ${num(courseMinutes(course))} دقیقه`),
      el('p', { class: 'plan-price' }, course.price ? money(course.price) : 'رایگان'),
      el('a', { class: 'btn btn-primary', href: onOpen(course.id) }, enrolled || !course.price ? 'مشاهده دوره' : 'ثبت‌نام / مشاهده دوره'),
    );
  }));
}

function courseDetail(course, backHref) {
  const enrolled = isEnrolled(course.id) || !course.price;
  const host = el('div', { class: 'course-detail' });
  let quote = null;
  function lessons(open) {
    return el('div', { class: 'stack' }, ...(course.lessons || []).map((lesson, index) => el('article', { class: 'panel' },
      el('h3', {}, `${num(index + 1)}. ${lesson.title}`),
      el('p', { class: 'hint' }, `${num(lesson.minutes)} دقیقه`),
      open ? el('div', {}, ...(lesson.paragraphs || []).map((paragraph) => el('p', {}, paragraph))) : el('p', {}, 'بعد از ثبت‌نام، متن این درس همین‌جا باز می‌شود.'),
    )));
  }
  function paint() {
    const unlocked = isEnrolled(course.id) || !course.price;
    const offer = quote?.ok ? quote : null;
    host.replaceChildren(
      el('a', { class: 'btn', href: backHref }, 'بازگشت به دوره‌ها'),
      el('p', { class: 'kicker' }, course.level),
      el('h1', { id: 'page-title' }, course.title),
      el('p', {}, course.summary),
      offer ? priceBlock(offer, '') : el('p', { class: 'plan-price' }, course.price ? money(course.price) : 'رایگان'),
      unlocked ? lessons(true) : el('div', {},
        el('h2', {}, 'سرفصل‌ها'),
        lessons(false),
        (() => {
          const ui = couponRow('courses', course.price, (next) => { quote = next; paint(); });
          return el('div', { class: 'panel' },
            ui.row,
            ui.note,
            el('button', { type: 'button', class: 'btn btn-primary', onClick: () => {
              if (course.price && quote?.ok) {
                const spent = consumeCoupon(quote.coupon.id);
                if (!spent.ok) { toast(spent.reason, { tone: 'err' }); return; }
              }
              enrollCourse(course.id, { pricePaid: quote?.ok ? quote.amountAfter : course.price, code: quote?.coupon?.code || '' });
              toast(quote?.free ? 'دوره با کد تخفیف باز شد' : 'ثبت‌نام دوره انجام شد');
              paint();
            } }, quote?.free ? 'باز کردن رایگان درس‌ها' : 'ثبت‌نام و دیدن درس‌ها'),
          );
        })(),
      ),
    );
  }
  paint();
  return host;
}

export function catalogBody(kind, id, onNavigate) {
  if (kind === 'blog' && id) {
    const post = loadBlog().find((item) => item.id === id);
    if (!post) return el('p', {}, 'این مطلب پیدا نشد.');
    return el('div', {}, el('a', { class: 'btn', href: onNavigate('') }, 'بازگشت به وبلاگ'), articleView(post));
  }
  if (kind === 'courses' && id) {
    const course = loadCourses().find((item) => item.id === id);
    if (!course) return el('p', {}, 'این دوره پیدا نشد.');
    return courseDetail(course, onNavigate(''));
  }
  if (kind === 'courses') {
    return el('div', {},
      pageHead('دوره‌ها', 'درس‌های عملی ادمینی پیج. قیمت‌ها به تومان است و کد تخفیف همین‌جا کار می‌کند.'),
      courseCards((courseId) => onNavigate(courseId)),
    );
  }
  return el('div', {},
    pageHead('وبلاگ‌ها', 'یادداشت‌های عملی دربارهٔ ریلز، تقویم و دایرکت. نویسنده رهام مفاخری است.'),
    blogList((postId) => onNavigate(postId)),
  );
}

export function showCatalog(ctx, kind, id) {
  const base = kind === 'courses' ? '#/دوره-ها' : '#/وبلاگ';
  ctx.mount(el('div', { class: 'view-inner' }, catalogBody(kind, id, (next) => (next ? `${base}/${next}` : base))), kind === 'courses' ? 'دوره‌ها' : 'وبلاگ‌ها', kind === 'courses' ? 'courses' : 'blog');
}

export function showPublicCatalog(kind, id) {
  const site = document.querySelector('#site');
  const gate = document.querySelector('#gate');
  site.hidden = true;
  gate.hidden = false;
  gate.className = 'catalog-public';
  const base = kind === 'courses' ? '#/دوره-ها' : '#/وبلاگ';
  gate.replaceChildren(el('div', { class: 'wrap' },
    el('div', { class: 'catalog-bar' },
      el('a', { class: 'wordmark', href: '#/' }, 'ویرا'),
      el('span', { class: 'header-spacer' }),
      el('a', { class: 'quiet', href: '#/وبلاگ' }, 'وبلاگ'),
      el('a', { class: 'quiet', href: '#/دوره-ها' }, 'دوره‌ها'),
      el('a', { class: 'btn btn-primary', href: '#/ورود' }, 'ورود به پنل'),
    ),
    catalogBody(kind, id, (next) => (next ? `${base}/${next}` : base)),
    el('p', { class: 'signature' }, 'ساخته‌شده توسط رهام مفاخری'),
  ));
  document.title = `${kind === 'courses' ? 'دوره‌ها' : 'وبلاگ‌ها'} · ویرا`;
}

export function tariffQuote(planId, code) {
  return quoteCoupon(code, { coupons: loadCoupons(), scope: 'subs', price: priceOf(planId, 'month') });
}

export async function activateWithStoredCoupon(planId, quote) {
  if (quote?.ok) {
    const spent = consumeCoupon(quote.coupon.id);
    if (!spent.ok) throw new Error(spent.reason);
  }
  await activatePlan(planId, 'month');
}
