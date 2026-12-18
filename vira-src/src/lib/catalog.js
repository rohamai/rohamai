export const AUTHOR = 'رهام مفاخری';

export const COUPONS_KEY = 'vira_coupons_v1';
export const BLOG_KEY = 'vira_blog_v1';
export const COURSES_KEY = 'vira_courses_v1';
export const ENROLL_KEY = 'vira_enrolled_courses_v1';

export function routeAfterLogin(role) {
  return role === 'admin' ? '#/app/admin' : '#/app';
}

export function normalizeCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function readingMinutes(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180) || 1);
}

export function postText(post) {
  const parts = [post?.excerpt || ''];
  for (const section of post?.sections || []) {
    parts.push(section.heading || '', ...(section.paragraphs || []));
  }
  return parts.join(' ');
}

function storage() {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function readRaw(key) {
  const box = storage();
  if (!box) return undefined;
  const raw = box.getItem(key);
  if (raw == null) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRaw(key, rows) {
  const box = storage();
  if (box) box.setItem(key, JSON.stringify(rows));
  return rows;
}

export function quoteCoupon(code, { coupons = [], scope = 'subs', price = 0 } = {}) {
  const normalized = normalizeCode(code);
  if (!normalized) return { ok: false, reason: 'کد را بنویس.' };
  const coupon = coupons.find((item) => normalizeCode(item.code) === normalized);
  if (!coupon) return { ok: false, reason: 'این کد وجود ندارد.' };
  if (!coupon.active) return { ok: false, reason: 'این کد غیرفعال است.' };
  const couponScope = coupon.scope || 'both';
  if (couponScope !== 'both' && couponScope !== scope) {
    return { ok: false, reason: scope === 'subs' ? 'این کد برای اشتراک‌ها نیست.' : 'این کد برای دوره‌ها نیست.' };
  }
  const limit = coupon.maxUses == null || coupon.maxUses === '' ? null : Number(coupon.maxUses);
  if (limit != null && Number(coupon.usedCount || 0) >= limit) {
    return { ok: false, reason: 'سقف استفادهٔ این کد پر شده.' };
  }
  const base = Math.max(0, Math.round(Number(price) || 0));
  let discount = 0;
  if (coupon.kind === 'fixed') discount = Math.min(base, Math.max(0, Math.round(Number(coupon.amount) || 0)));
  else discount = Math.round((base * Math.min(100, Math.max(0, Number(coupon.amount) || 0))) / 100);
  const amountAfter = Math.max(0, base - discount);
  return { ok: true, coupon, amountBefore: base, discount, amountAfter, free: amountAfter === 0 };
}

export function validateCouponDraft(draft) {
  const code = normalizeCode(draft.code);
  if (!/^[A-Z0-9-]{2,24}$/.test(code)) return { ok: false, reason: 'کد را با حروف انگلیسی و عدد بنویس.' };
  const kind = draft.kind === 'fixed' ? 'fixed' : 'percent';
  const amount = Number(draft.amount);
  if (kind === 'percent' && (!Number.isFinite(amount) || amount < 1 || amount > 100)) {
    return { ok: false, reason: 'درصد باید بین ۱ تا ۱۰۰ باشد.' };
  }
  if (kind === 'fixed' && (!Number.isFinite(amount) || amount < 1)) {
    return { ok: false, reason: 'مبلغ تخفیف را به تومان بنویس.' };
  }
  let maxUses = null;
  if (String(draft.maxUses ?? '').trim() !== '') {
    maxUses = Number(draft.maxUses);
    if (!Number.isInteger(maxUses) || maxUses < 1) return { ok: false, reason: 'سقف استفاده باید عدد درست باشد، یا خالی بماند.' };
  }
  const scope = ['subs', 'courses', 'both'].includes(draft.scope) ? draft.scope : 'both';
  return { ok: true, coupon: { code, kind, amount, maxUses, scope, active: draft.active !== false, usedCount: 0 } };
}

export function makeFreeCourseCoupon(existing = []) {
  const taken = new Set(existing.map((item) => normalizeCode(item.code)));
  let code = 'VIRA100';
  let n = 2;
  while (taken.has(code)) {
    code = `VIRA100${n}`;
    n += 1;
  }
  return { code, kind: 'percent', amount: 100, maxUses: null, scope: 'courses', active: true, usedCount: 0 };
}

export function loadCoupons() { return readRaw(COUPONS_KEY) || []; }
export function saveCoupons(rows) { return writeRaw(COUPONS_KEY, rows); }

export function createCoupon(draft) {
  const checked = validateCouponDraft(draft);
  if (!checked.ok) return checked;
  const rows = loadCoupons();
  if (rows.some((item) => normalizeCode(item.code) === checked.coupon.code)) {
    return { ok: false, reason: 'این کد قبلاً ساخته شده.' };
  }
  const row = { ...checked.coupon, id: crypto.randomUUID(), createdAt: Date.now() };
  rows.unshift(row);
  saveCoupons(rows);
  return { ok: true, coupon: row };
}

export function setCouponActive(id, active) {
  const rows = loadCoupons().map((item) => (item.id === id ? { ...item, active: Boolean(active) } : item));
  saveCoupons(rows);
}

export function deleteCoupon(id) {
  saveCoupons(loadCoupons().filter((item) => item.id !== id));
}

export function consumeCoupon(id) {
  const rows = loadCoupons();
  const coupon = rows.find((item) => item.id === id);
  if (!coupon) return { ok: false, reason: 'این کد وجود ندارد.' };
  const limit = coupon.maxUses == null ? null : Number(coupon.maxUses);
  if (limit != null && Number(coupon.usedCount || 0) >= limit) return { ok: false, reason: 'سقف استفادهٔ این کد پر شده.' };
  coupon.usedCount = Number(coupon.usedCount || 0) + 1;
  saveCoupons(rows);
  return { ok: true, coupon };
}

function article(id, title, category, publishedAt, sections) {
  const post = { id, title, category, publishedAt, author: AUTHOR, sections };
  post.excerpt = sections[0]?.paragraphs?.[0]?.slice(0, 180) || title;
  post.minutes = readingMinutes(postText(post));
  return post;
}

export function seedBlog() {
  return [
    article('signals-2025', 'سه عددی که در اینسایت باید ببینید', 'رشد', Date.UTC(2026, 0, 24), [
      {
        heading: 'زمان تماشا، لایک به‌ازای بازدید، ارسال به‌ازای بازدید',
        paragraphs: [
          'آدم موسری، رئیس اینستاگرام، در ژانویهٔ ۲۰۲۵ گفت سه سیگنالی که برای رتبه‌بندی بیشتر از بقیه وزن دارند زمان تماشا، لایک و ارسال‌اند. در اینسایت باید میانگین زمان تماشا، لایک به‌ازای بازدید (likes per reach) و ارسال به‌ازای بازدید (sends per reach) را ببینید، نه فقط عدد فالوور.',
          'لایک برای مخاطبی که از قبل شما را دنبال می‌کند کمی مهم‌تر است. ارسال برای کسی که هنوز دنبال‌تان نمی‌کند کمی مهم‌تر است، چون ریلز را برای دوستش می‌فرستد و اینستاگرام همان را نشانهٔ مناسب‌بودن برای پیشنهاد به غریبه‌ها می‌گیرد. ارسال در دایرکت همان sends است، نه یک معیار مخفی جدا.',
        ],
      },
      {
        heading: 'این سه عدد را چطور برای پیج فروشگاهی بخوانید',
        paragraphs: [
          'هر هفته سه ریلز آخر را کنار هم بگذارید. اگر زمان تماشا پایین است، قلاب یا سرعت وسط ویدیو مشکل دارد. اگر لایک به‌ازای بازدید بین دنبال‌کننده‌ها خوب است ولی ارسال کم است، محتوا برای خودی‌ها آشناست و دلیلی برای فرستادن به یک غیر دنبال‌کننده ندارد.',
          'عدد را با ریلز خودتان مقایسه کنید، نه با پیج یک برند دیگر. اینستاگرام جدول واحدی منتشر نکرده که بگوید «از این درصد به بعد ویروسی می‌شوید». کار عملی این است که ریلزی را تکرار کنید که ارسال به‌ازای بازدیدش از میانهٔ ریلزهای خودتان بالاتر بوده.',
        ],
      },
      {
        heading: 'چه چیزی را عمداً تعقیب نکنید',
        paragraphs: [
          'خریدن بازدید یا لایک، لایک‌به‌ازای‌بازدید را خراب می‌کند چون به آدم‌هایی نشان داده می‌شود که برایتان ارسال نمی‌کنند. واترمارک یک اپ دیگر و کپشن کپی‌شده هم کمکی به تماشا نمی‌کند.',
          'استوری را با زمان تماشای ریلز نسنجید. موسری در مارس ۲۰۲۵ گفت برای استوری، تماشا سیگنال اصلی نیست؛ مهم این است که آدم استوری را باز کند، بپسندد یا جواب بدهد.',
        ],
      },
    ]),
    article('hook-3s', 'قلاب سه ثانیهٔ اول ریلز', 'ریلز', Date.UTC(2026, 2, 18), [
      {
        heading: 'چرا سه ثانیه در رتبه‌بندی ریلز آمده',
        paragraphs: [
          'برگهٔ رسمی رتبه‌بندی Reels Chaining متا، که نوامبر ۲۰۲۵ به‌روز شده، یکی از پیش‌بینی‌های سیستم را این می‌داند: چقدر احتمال دارد کسی کمتر از سه ثانیه ریلز را ببیند. سیگنال‌های همین پیش‌بینی شامل تعداد تماشای حداقل سه ثانیه و تعداد رد کردن ریلز است. قلاب شما باید همان سه ثانیه را از دست ندهد.',
          'این فقط نیمی از ماجراست. موسری همچنان میانگین زمان تماشا را یکی از سه معیار اصلی می‌داند، و همان سیستم پیش‌بینی می‌کند آیا بیننده از ۹۵ درصد کسانی که ریلزی با همین طول دیده‌اند بیشتر می‌ماند یا نه. قلاب در را باز می‌کند؛ بقیهٔ ثانیه‌ها باید همان آدم را نگه دارند.',
        ],
      },
      {
        heading: 'یک فرمول قابل بازنویسی',
        paragraphs: [
          'جملهٔ اول را این‌طور بسازید: مخاطب مشخص، یک تنش، یک قول کوتاه. مثال فروشگاهی: «اگر پیج کفش می‌فروشد و ریلز را با لوگو شروع می‌کنید، سه ثانیهٔ اول را باخته‌اید.» لوگو، سلام، و «امروز می‌خواهیم» را خط بزنید.',
          'چهار شکل که برای پیج کالا جواب می‌دهد: خلاف عادت («این کپشن را پاک کنید»)، عدد ملموس از کار خودتان نه از اینترنت («از ۱۲ سفارش این هفته، ۹ تا همین سوال را پرسیدند»)، نشان دادن نتیجه قبل از فرآیند، و سوالی که فقط مشتری شما می‌فهمد نه همهٔ اینستاگرام.',
        ],
      },
      {
        heading: 'بعد از قلاب چه بماند',
        paragraphs: [
          'ثانیهٔ ۴ تا ۱۲ یک مدرک است: دست، کالا، صفحهٔ دایرکت، یا یک جملهٔ کپشن. اگر مدرک ندارید، ادعا را از قلاب بردارید. سیستم میزان رد کردن را می‌بیند؛ ادعای گنده بدون تصویر، رد می‌شود.',
          'زیرنویس را از کلمهٔ اول بگذارید، چون خیلی‌ها بی‌صدا می‌بینند و سه ثانیهٔ بی‌متن برایشان خالی است. آخر ریلز یک دلیل برای ارسال بدهید: «این را برای کسی بفرست که هنوز قیمت را در کپشن قایم می‌کند.»',
        ],
      },
    ]),
    article('weekly-calendar', 'تقویم یک هفته برای پیج فروشگاهی', 'تقویم', Date.UTC(2026, 4, 6), [
      {
        heading: 'هفته را از سیگنال بچینید، نه از عادت پست هر روز',
        paragraphs: [
          'برای پیجی که کالا می‌فروشد، سه خروجی در هفته کافی است اگر هر کدام یک کار مشخص داشته باشد: یک ریلز که ارزش ارسال به غیر دنبال‌کننده را دارد، یک پست یا کاروسل برای دنبال‌کننده‌هایی که باید بپسندند و بمانند، و استوری‌هایی که جواب می‌گیرند نه اینکه فقط دیده شوند.',
          'کاروسل را برای «نرخ ذخیره» به عنوان سیگنال رسمی اول طراحی نکنید. در توضیح ۲۰۲۵، ارسال کنار زمان تماشا و لایک نشسته است. کاروسلی که آدم برای همکارش می‌فرستد همان ارسال است: اسلاید اول مسئله، اسلایدهای وسط قدم‌های کوتاه، اسلاید آخر جمله‌ای که بدون توضیح اضافه قابل فوروارد باشد.',
        ],
      },
      {
        heading: 'یک چیدمان شش‌روزه',
        paragraphs: [
          'شنبه: ریلز قلاب‌دار دربارهٔ یک اعتراض واقعی مشتری. یکشنبه: استوری نظرسنجی با دو گزینهٔ مشخص، نه «سلام خوبی؟». دوشنبه: کاروسل سه اسلایدی از یک قانون کپشن. سه‌شنبه: جواب همان نظرسنجی در استوری، با اسم نبردن از مشتری. چهارشنبه: ریلز دوم، کوتاه‌تر، که فقط یک اشتباه را نشان می‌دهد. پنجشنبه: جمع‌بندی دایرکت‌های تکراری در یک پست، بدون آمار ساختگی.',
          'اگر آن هفته موجودی یا قانون ارسال عوض شده، به‌جای ریلز دوم همان را در حافظهٔ پیج بنویسید. ویرا اگر قانون ارسال را نداشته باشد قیمت حمل را اختراع نمی‌کند؛ تقویم هم نباید قولی بدهد که در دایرکت نتوانید تکرار کنید.',
        ],
      },
      {
        heading: 'بازبینی جمعه در ده دقیقه',
        paragraphs: [
          'فقط سه خانه را پر کنید: میانگین زمان تماشای دو ریلز، لایک به‌ازای بازدید، ارسال به‌ازای بازدید. هر کدام از میانهٔ چهار هفتهٔ قبل پایین‌تر بود، هفتهٔ بعد همان قالب را عوض کنید نه کل پیج را.',
          'یک ایده را که ارسال بهتری داشته، هفتهٔ بعد با کالای دیگر بازنویسی کنید. رشد منظم یعنی تکرار یک ساختار، نه تقویم شلوغ‌تر.',
        ],
      },
    ]),
    article('dm-sale', 'از بازدید ریلز تا فروش در دایرکت', 'فروش', Date.UTC(2026, 7, 12), [
      {
        heading: 'بازدید خودش فروش نیست',
        paragraphs: [
          'ریلز اگر ارسال شود به دست کسی می‌رسد که شما را دنبال نمی‌کند. آن آدم اغلب به‌جای کامنت، دایرکت می‌دهد: «قیمت؟» یا «موجوده؟». کار ادمین از همین‌جا شروع می‌شود، نه از ساختن یک ریلز دیگر.',
          'موسری گفته ارسال برای رسیدن به غیر دنبال‌کننده مهم‌تر از لایک است. پس ریلزی که فقط لایک دنبال‌کننده‌ها را می‌گیرد ممکن است دایرکت تازه‌ای نیاورد. اگر هدف فروش است، در ریلز یک دلیل برای فرستادن به دوست بگذارید و در کپشن بگویید سوال را دایرکت بپرسند.',
        ],
      },
      {
        heading: 'سه جواب که اختراع نمی‌کنند',
        paragraphs: [
          'جملهٔ اول: سوال را تکرار کنید تا معلوم شود خوانده‌اید. «دربارهٔ موجودی کفش سفید پرسیدید.» بعد یک سوال، نه کاتالوگ. «سایز چند را می‌خواهید؟»',
          'قیمت را فقط اگر در حافظهٔ پیج ثبت شده بگویید. هزینهٔ ارسال را فقط اگر قانون ارسال را نوشته‌اید نقل کنید. اگر ننوشته‌اید، بنویسید «قانون ارسال را هنوز این‌جا ندارم؛ شهر را بگویید تا همان را چک کنم.» عدد نسازید.',
          'اگر کالا نیست: «این مدل تمام شده. دو مدل نزدیک در حافظه دارم؛ عکس‌شان را بفرستم؟» اگر حافظه خالی است، همان را بگویید و وعدهٔ دروغین ندهید.',
        ],
      },
      {
        heading: 'کی مکالمه را ببندید',
        paragraphs: [
          'بعد از سایز، قیمت ثبت‌شده، و شهر، یک جملهٔ جمع: «اگر همین را می‌خواهید، شمارهٔ کارت همان است که در هایلایت سفارش گذاشته‌ایم.» اگر هایلایت ندارید، نگویید دارید.',
          'پیگیری را یک بار بکنید، روز بعد، با همان موضوع: «سایز ۳۸ را نگه نداشتم؛ اگر هنوز می‌خواهید بگویید.» جملهٔ دوم اگر جواب نداشت، تمام است. اصرار، هم دایرکت را سنگین می‌کند هم به ریلز بعدی ربطی ندارد.',
        ],
      },
    ]),
  ];
}

function lesson(title, minutes, paragraphs) {
  return { title, minutes, paragraphs };
}

export function seedCourses() {
  return [
    {
      id: 'course-shop-admin',
      title: 'دوره جامع ادمینی و رشد پیج فروشگاهی',
      level: 'پیشرفته',
      price: 890000,
      summary: 'از خواندن اینسایت تا قلاب، تقویم هفته و بستن دایرکت، بدون عدد ساختگی.',
      lessons: [
        lesson('اینسایت را مثل ادمین بخوانید', 16, [
          'هر ریلز سه عدد دارد که موسری در ۲۰۲۵ برجسته کرد: میانگین زمان تماشا، لایک به‌ازای بازدید، ارسال به‌ازای بازدید. فالوور جدید نتیجه است، نه اهرم.',
          'برای پیج فروشگاهی، ارسال مهم است چون خریدار اغلب از طریق یک دوست می‌رسد. اگر ارسال پایین و لایک بالا است، محتوا فقط برای دنبال‌کننده‌های فعلی آشناست.',
          'یک جدول چهارهفته‌ای بسازید. قالب برنده را با کالای بعدی تکرار کنید. قالب بازنده را با عوض‌کردن جملهٔ اول امتحان کنید، نه با پست بیشتر.',
        ]),
        lesson('قلاب و نگه داشتن تماشا', 18, [
          'سیستم ریلز متا پیش‌بینی می‌کند بیننده کمتر از سه ثانیه بماند یا نه. جملهٔ اول باید مخاطب، تنش و قول را با هم بیاورد.',
          'بعد از قلاب یک مدرک تصویری لازم است. بدون مدرک، رد کردن بالا می‌رود و زمان تماشای میانگین هم می‌افتد.',
          'زیرنویس از کلمهٔ اول. خیلی از تماشاها بی‌صدا هستند و سه ثانیهٔ خالی برایشان هیچ است.',
        ]),
        lesson('تقویم هفته بدون شلوغی', 14, [
          'یک ریلز برای ارسال، یک کاروسل برای دنبال‌کننده‌ها، استوری برای جواب. استوری را با زمان تماشا قضاوت نکنید؛ جواب و باز شدن مهم است.',
          'کاروسل را طوری ببندید که اسلاید آخر به‌تنهایی قابل فرستادن باشد. این همان sends است، نه یک نرخ ذخیرهٔ جادویی.',
          'اگر قانون ارسال یا موجودی عوض شده، همان هفته در حافظه بنویسید تا دایرکت با ریلز یکی بماند.',
        ]),
        lesson('دایرکت را بدون اختراع قیمت ببندید', 20, [
          'سوال را در جملهٔ اول تکرار کنید، بعد فقط یک سوال بپرسید. کاتالوگ نفرستید.',
          'قیمت و ارسال را از حافظه بخوانید. اگر قانون ارسال نیست، بگویید نیست و شهر را بپرسید.',
          'پیگیری یک‌باره است. جواب نیامد، مکالمه را رها کنید و ریلز بعدی را از سوال تکراری همان هفته بسازید.',
        ]),
      ],
    },
    {
      id: 'course-reels-mini',
      title: 'مینی‌دوره رایگان سناریونویسی ریلز',
      level: 'مقدماتی',
      price: 0,
      summary: 'یک ساختار سی‌ثانیه‌ای و چهار قلاب که برای کالای خودتان بازنویسی می‌شوند.',
      lessons: [
        lesson('ساختار سی ثانیه', 8, [
          '۰ تا ۳ ثانیه: مخاطب و تنش. ۳ تا ۱۲: مدرک. ۱۲ تا ۲۴: یک قدم عملی. ۲۴ تا ۳۰: دلیل ارسال.',
          'اگر کالا را ثانیهٔ بیست نشان می‌دهید، سه ثانیهٔ اول را با لوگو پر نکنید. سیستم رد کردن زودهنگام را جدا پیش‌بینی می‌کند.',
        ]),
        lesson('چهار قلاب برای بازنویسی', 10, [
          'خلاف عادت، عدد از کار خودتان، نتیجه قبل از فرآیند، سوال مخصوص مشتری شما. هر کدام را با نام کالا عوض کنید، نه با شعار کلی.',
          'قولی ندهید که در دایرکت نتوانید تکرار کنید. قلاب دروغ، هم تماشا را خراب می‌کند هم سفارش را.',
        ]),
        lesson('کپشن بعد از ریلز', 7, [
          'کپشن را با همان تنش شروع کنید، چون بعضی‌ها صدا را قطع می‌کنند و متن را می‌خوانند.',
          'یک خط آخر برای اقدام: سوال را دایرکت بفرستند. لینک و قیمت را اگر در حافظه هست بیاورید، وگرنه نگویید.',
        ]),
      ],
    },
    {
      id: 'course-dm-close',
      title: 'دوره بستن فروش از روی ریلز',
      level: 'متوسط',
      price: 490000,
      summary: 'مسیر از یک ارسال تا جواب دایرکت، بدون فشار و بدون قیمت ساختگی.',
      lessons: [
        lesson('از ارسال تا دایرکت', 12, [
          'ارسال، ریلز را به غیر دنبال‌کننده می‌رساند. آن‌جا معمولاً به‌جای کامنت، دایرکت باز می‌شود.',
          'در ریلز بگویید چه سوالی را دایرکت بپرسند تا جعبهٔ ورودی شلوغ و بی‌موضوع نشود.',
        ]),
        lesson('جملهٔ اول جواب', 11, [
          'اسم کالا یا سایز را از پیام خودشان بردارید و در جواب بیاورید. این نشان می‌دهد قالب آمادهٔ بی‌ربط نفرستاده‌اید.',
          'یک سوال بعدی. اگر دو سوال بپرسید، جواب اغلب هیچ‌کدام نیست.',
        ]),
        lesson('پیگیری بدون فشار', 9, [
          'فردای بی‌جواب، یک پیام با همان موضوع. نه تخفیف ساختگی، نه عجلهٔ دروغین.',
          'اگر هنوز قانون ارسال ندارید، پیگیری جای خوبی برای پرسیدن شهر است، نه برای اعلام یک عدد.',
        ]),
      ],
    },
  ];
}

export function loadBlog() {
  const rows = readRaw(BLOG_KEY);
  if (!rows) return writeRaw(BLOG_KEY, seedBlog());
  return rows;
}
export function saveBlog(rows) { return writeRaw(BLOG_KEY, rows); }

export function loadCourses() {
  const rows = readRaw(COURSES_KEY);
  if (!rows) return writeRaw(COURSES_KEY, seedCourses());
  return rows;
}
export function saveCourses(rows) { return writeRaw(COURSES_KEY, rows); }

export function loadEnrollments() { return readRaw(ENROLL_KEY) || []; }
export function saveEnrollments(rows) { return writeRaw(ENROLL_KEY, rows); }

export function isEnrolled(courseId, rows = loadEnrollments()) {
  return rows.some((row) => row.courseId === courseId);
}

export function enrollCourse(courseId, extra = {}) {
  const rows = loadEnrollments().filter((row) => row.courseId !== courseId);
  rows.unshift({ courseId, at: Date.now(), ...extra });
  saveEnrollments(rows);
  return rows[0];
}

export function courseMinutes(course) {
  return (course?.lessons || []).reduce((sum, lesson) => sum + Number(lesson.minutes || 0), 0);
}

export function scopeLabel(scope) {
  if (scope === 'subs') return 'اشتراک‌ها';
  if (scope === 'courses') return 'دوره‌ها';
  return 'اشتراک‌ها و دوره‌ها';
}
