import { formatToman } from './format.js';
import { normalizeFa } from './search.js';

const CLICHES = ['در دنیای امروز', 'بی‌شک', 'بدون شک', 'بهترین کیفیت', 'منحصر به فرد', 'فرصتی استثنایی', 'از دست ندهید', 'همین حالا بشتابید', 'با افتخار'];
const SAFE = 'ناحیهٔ امن استوری: ۱۰۸۰ در ۱۹۲۰. حدود ۲۵۰ پیکسل بالا و پایین خالی بماند.';

const NICHE_TAGS = {
  پوشاک: ['پوشاک', 'استایل'],
  'لوازم آرایشی': ['آرایشی', 'مراقبت_پوست'],
  'کیف و کفش': ['کیف', 'کفش'],
  'خوراکی و شیرینی': ['خوراکی', 'شیرینی'],
  'لوازم خانه': ['لوازم_خانه'],
  'طلا و زیورآلات': ['زیورآلات', 'هدیه'],
  'کتاب و لوازم‌التحریر': ['کتاب', 'لوازم_تحریر'],
  سایر: ['فروشگاه_اینستاگرام'],
};

export const SAMPLE_SHOP = {
  name: 'فروشگاه نمونه',
  handle: 'sellar.sample',
  niche: 'کیف و کفش',
  tone: 'صمیمی',
  audience: 'خرید روزمره',
  hours: '۱۰ تا ۱۹',
  rules: {
    shipping: 'پست پیشتاز، سه تا پنج روز کاری، هزینه با خریدار',
    payment: 'کارت‌به‌کارت، بعد از تأیید موجودی',
    returns: 'تا ۴۸ ساعت اگر استفاده نشده باشد',
    discount: '',
    warranty: '',
    forbidden: '',
    preferred: '',
    notes: '',
  },
};

export const SAMPLE_PRODUCT = {
  name: 'کیف چرم روزمره',
  price: 890000,
  benefits: ['بندش تنظیم می‌شود و شانه را خسته نمی‌کند'],
  stock: 'موجود',
};

export function humanize(text) {
  let value = String(text || '')
    .replace(/[—–]/g, '،')
    .replace(/[\u200B\u200D\u200E\u200F\uFEFF]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/!{2,}/g, '!')
    .replace(/؟{2,}/g, '؟');
  for (const phrase of CLICHES) value = value.replaceAll(phrase, '');
  return value.replace(/[ ]{2,}/g, ' ').trim();
}

export function fitHook(text) {
  const clean = humanize(text).replace(/\s+/g, ' ').trim();
  const chars = [...clean];
  if (chars.length <= 125) return clean;
  let cut = chars.slice(0, 125).join('');
  const space = cut.lastIndexOf(' ');
  if (space > 80) cut = cut.slice(0, space);
  return cut.replace(/[،,\s]+$/g, '');
}

export function countCtas(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => /کامنت کن|ذخیره کن|دایرکت|پیام بده|بفرست/.test(line)).length;
}

export function lintCaption(text) {
  const first = (String(text || '').split('\n').find((line) => line.trim()) || '').trim();
  const length = [...first].length;
  const hook = length > 0 && length <= 125 && !/^(سلام|درود|#)/.test(first) && !/\p{Extended_Pictographic}/u.test(first);
  const hashes = String(text || '').match(/#[^\s#]+/g) || [];
  return {
    hook,
    oneCta: countCtas(text) === 1,
    noLink: !/https?:\/\/|www\.|t\.me\/|wa\.me/i.test(text),
    hashtags: hashes.length <= 5,
    hashCount: hashes.length,
    length: [...String(text || '')].length <= 2200,
  };
}

export function enforceCaption(text) {
  let value = humanize(text).replace(/https?:\/\/\S+/gi, '').replace(/www\.\S+/gi, '');
  const tags = value.match(/#[^\s#]+/g) || [];
  for (const extra of tags.slice(5)) value = value.replace(extra, '');
  const lines = value.split('\n');
  let keptCta = false;
  const next = [];
  for (const line of lines) {
    const cta = /کامنت کن|ذخیره کن|دایرکت|پیام بده|بفرست/.test(line);
    if (cta) {
      if (keptCta) continue;
      keptCta = true;
    }
    next.push(line);
  }
  value = next.join('\n');
  const parts = value.split('\n');
  const headIndex = parts.findIndex((line) => line.trim());
  if (headIndex >= 0) parts[headIndex] = fitHook(parts[headIndex]);
  return humanize(parts.join('\n'));
}

function formal(tone) {
  return tone === 'رسمی' || tone === 'لوکس';
}

function keywordFor(goal, hasOffer) {
  if (goal === 'معرفی') return 'جزئیات';
  if (goal === 'موجودی') return 'موجود';
  if (goal === 'تخفیف' && hasOffer) return 'تخفیف';
  if (goal === 'تخفیف') return 'قیمت';
  return 'سفارش';
}

function ctaLine(goal, keyword, tone, hasOffer) {
  const you = formal(tone);
  if (goal === 'معرفی') return you ? 'ذخیره کنید تا مشخصات، وقت خرید دم دست بماند.' : 'ذخیره کن تا مشخصات، وقت خرید دم دست بماند.';
  if (goal === 'موجودی') return you ? 'اگر بخواهید نگه دارم، در دایرکت بنویسید.' : 'اگر بخواهی نگه دارم، در دایرکت بنویس.';
  if (goal === 'تخفیف' && hasOffer) {
    return you ? `اگر این پیشنهاد را می‌خواهید، کلمهٔ «${keyword}» را کامنت کنید.` : `اگر این پیشنهاد را می‌خواهی، کلمهٔ «${keyword}» را کامنت کن.`;
  }
  return you
    ? `برای سفارش همین مدل، کلمهٔ «${keyword}» را کامنت کنید.`
    : `برای سفارش همین مدل، کلمهٔ «${keyword}» را کامنت کن.`;
}

function hashtags(niche, name) {
  const base = NICHE_TAGS[niche] || NICHE_TAGS['سایر'];
  const slug = String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join('_')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9_]/g, '');
  const list = [];
  if (slug) list.push(`#${slug}`);
  for (const tag of base) list.push(`#${tag}`);
  return [...new Set(list)].slice(0, 5);
}

function hooks({ name, benefit, price, tone, type }) {
  const feature = benefit || 'جزئیاتش همان است که در حافظه نوشته‌ای';
  let problem;
  let offer;
  let story;
  if (tone === 'طنز') {
    problem = `${name} برای روزی است که ${feature} و بهانه تمام شده.`;
    offer = price ? `${name}، ${price}. ${feature}.` : `${name} را با همین ویژگی ببین: ${feature}.`;
    story = `خواستیم ${name} شلوغ نباشد؛ فقط ${feature}.`;
  } else if (tone === 'رسمی') {
    problem = `اگر ${feature} معیار شماست، ${name} را با همین مشخصات ببینید.`;
    offer = price ? `${name} با قیمت ${price}. ویژگی مشخص: ${feature}.` : `${name}؛ ${feature}.`;
    story = `${name} را برای وقتی گذاشتیم که ${feature} اولویت دارد.`;
  } else if (tone === 'لوکس') {
    problem = `${name}. آرام و مشخص: ${feature}.`;
    offer = price ? `${name}. ${price}. ${feature}.` : `${name}. ${feature}.`;
    story = `انتخاب ${name} یک جمله است: ${feature}.`;
  } else {
    problem = benefit ? `${feature}؟ ${name} را برای همین گذاشتیم.` : `${name} را ببین؛ حدس نزن.`;
    offer = price ? `${name}، ${price}؛ برای وقتی که ${feature}.` : `${name} برای وقتی که ${feature}.`;
    story = `${name} را کنار گذاشتیم، چون ${feature}.`;
  }
  if (type === 'ریلز') problem = `تا آخر ببین: ${name}. ${feature}.`;
  return { problem: fitHook(problem), offer: fitHook(offer), story: fitHook(story) };
}

function paragraphs(mode, { name, benefits, price, stock, shipping, preferred, goal }) {
  const feature = benefits[0];
  const lines = [];
  if (mode === 'offer') {
    if (price) lines.push(`قیمت همین مدل ${price} است.`);
    else lines.push('قیمت را جدا ننوشتیم تا عدد ساخته نشود.');
    if (feature) lines.push(`در برابر این قیمت، ویژگی مشخص ${name}: ${feature}.`);
  } else if (mode === 'story') {
    lines.push(feature ? `تصویر را شلوغ نکردیم. ${name}، و فقط این: ${feature}.` : `${name} را ساده نشان بده.`);
    if (price) lines.push(`عدد همان است که در حافظه است: ${price}.`);
    else if (stock) lines.push(`موجودی ثبت‌شده: ${stock}.`);
  } else {
    if (feature) lines.push(`مسئله همین است: ${feature}. ${name} را برای همین گذاشتیم.`);
    else lines.push(`${name} را فقط با مشخصات ثبت‌شده معرفی کن.`);
    if (price) lines.push(`قیمتش ${price} است.`);
  }
  if (benefits[1]) lines.push(`${benefits[1].replace(/[.۔]+$/g, '')}.`);
  if (shipping && goal === 'فروش' && mode !== 'story') lines.push(`ارسال: ${shipping}.`);
  if (preferred && !/کامنت کن|ذخیره کن|دایرکت|پیام بده|بفرست/.test(preferred)) {
    lines.push(preferred.endsWith('.') ? preferred : `${preferred}.`);
  }
  if (lines.length < 2 && stock) lines.push(`موجودی: ${stock}.`);
  if (lines.length < 2) lines.push(`${name} را با همان داده‌ای که دادی منتشر کن.`);
  return lines.slice(0, 5);
}

function assemble(hook, lines, cta, tags) {
  return humanize([hook, '', ...lines.flatMap((line) => [line, '']), cta, '', tags.join(' ')].join('\n'));
}

export function generateCaptions(input = {}, shop = {}, archiveHooks = []) {
  const tone = input.tone || shop.tone || 'صمیمی';
  const goal = input.goal || 'فروش';
  const type = input.type || 'پست';
  const name = String(input.name || '').trim() || 'این محصول';
  const benefits = (input.benefits || []).map((item) => String(item || '').trim()).filter(Boolean).slice(0, 3);
  const price = input.price ? formatToman(input.price, 'fa') : '';
  const hasOffer = Boolean(String(shop.rules?.discount || '').trim());
  const keyword = keywordFor(goal, hasOffer);
  const cta = ctaLine(goal, keyword, tone, hasOffer);
  const tags = hashtags(shop.niche, input.name || '');
  const made = hooks({ name, benefit: benefits[0], price, tone, type });
  const bodyFor = (mode) => paragraphs(mode, {
    name,
    benefits,
    price,
    stock: input.stock,
    shipping: shop.rules?.shipping,
    preferred: shop.rules?.preferred,
    goal,
  });
  const forbidden = String(shop.rules?.forbidden || '')
    .split(/[\n،,]/)
    .map((item) => item.trim())
    .filter(Boolean);
  const labels = { problem: 'مشکل و راه‌حل', offer: 'پیشنهاد', story: 'داستان کوتاه' };
  const variants = ['problem', 'offer', 'story'].map((id) => {
    let caption = assemble(made[id], bodyFor(id), cta, tags);
    for (const phrase of forbidden) caption = caption.replaceAll(phrase, '');
    for (const previous of archiveHooks) {
      if (previous && caption.startsWith(previous)) caption = `${fitHook(`${name}، نگاه تازه`)}\n${caption.slice(previous.length)}`;
    }
    caption = enforceCaption(caption);
    return {
      id,
      label: labels[id],
      caption,
      hook: caption.split('\n')[0],
      cta,
      keyword,
      hashtags: tags,
      firstComment: 'لینک را اینجا بگذار. داخل کپشن لینک نماند.',
      lint: lintCaption(caption),
      warning: goal === 'تخفیف' && !hasOffer ? 'تخفیف در حافظه نیست؛ درصدی ساخته نشد.' : '',
    };
  });
  const sources = ['نام محصول'];
  if (price) sources.push('قیمت');
  if (benefits.length) sources.push('مزیت محصول');
  sources.push(`لحن ${tone}`);
  if (shop.rules?.shipping && goal === 'فروش') sources.push('قانون ارسال');
  if (shop.rules?.preferred) sources.push('عبارت ترجیحی');
  const confidence = price && benefits.length ? 84 : benefits.length || price ? 68 : 48;
  return { variants, sources, confidence, usage: { provider: 'local', task: 'caption' } };
}

function fold(text) {
  return normalizeFa(text).replace(/ي/g, 'ی');
}

function detectIntent(text) {
  const q = fold(text);
  if (/ارسال|پست|پیک/.test(q) && /گرون|گران/.test(q)) return { id: 'shipcost', label: 'هزینهٔ ارسال' };
  if (/اعتماد|کلاه|تقلب|شک دارم/.test(q)) return { id: 'trust', label: 'اعتماد' };
  if (/گرون|گران|تخفیف|ارزان/.test(q)) return { id: 'expensive', label: 'قیمت و تخفیف' };
  if (/ارسال|پست|پیک|تیپاکس/.test(q)) return { id: 'shipping', label: 'ارسال' };
  if (/کی میرس|چند روز|زمان تحویل/.test(q)) return { id: 'eta', label: 'زمان تحویل' };
  if (/بازگشت|مرجوع|پس بدم|برگرد/.test(q)) return { id: 'returns', label: 'بازگشت' };
  if (/پرداخت|واریز|کارت به کارت|درگاه/.test(q)) return { id: 'payment', label: 'پرداخت' };
  if (/موجود/.test(q)) return { id: 'stock', label: 'موجودی' };
  if (/سایز|رنگ|اندازه/.test(q)) return { id: 'variant', label: 'سایز و رنگ' };
  if (/قیمت|چنده|چقدر|چند است/.test(q)) return { id: 'price', label: 'قیمت' };
  return { id: 'other', label: 'نامشخص' };
}

function pickProduct(text, products) {
  const q = fold(text);
  const named = (products || []).find((product) => product.name && q.includes(fold(product.name)));
  if (named) return { product: named, exact: true };
  if ((products || []).length === 1) return { product: products[0], exact: false };
  return { product: null, exact: false };
}

function unknownResult(intent, missing) {
  return {
    unknown: true,
    intent: intent.id,
    label: intent.label,
    confidence: 0,
    source: '',
    lead: 'کم',
    prompt: 'این را نمی‌دانم؛ قانونش را اضافه کن',
    missing,
    variants: [],
    followups: [],
    quickReplies: [],
    iceBreakers: [],
  };
}

function youWord(tone) {
  return formal(tone) ? 'شما' : 'تو';
}

export function generateDm(input = {}, shop = {}, products = []) {
  const text = String(input.text || '').trim();
  const tone = input.tone || shop.tone || 'صمیمی';
  const you = youWord(tone);
  const intent = detectIntent(text);
  const { product, exact } = pickProduct(`${text} ${input.productName || ''}`, products);
  const price = product?.price ? formatToman(product.price, 'fa') : '';
  const benefit = product?.benefits?.[0] || '';
  const rules = shop.rules || {};
  const nameOnce = input.customer ? `${input.customer}، ` : '';

  const needsRule = {
    shipcost: ['shipping', 'قانون ارسال'],
    shipping: ['shipping', 'قانون ارسال'],
    eta: ['shipping', 'قانون ارسال'],
    trust: [rules.payment ? 'payment' : 'returns', rules.payment ? 'قانون پرداخت' : 'قانون بازگشت'],
    returns: ['returns', 'قانون بازگشت'],
    payment: ['payment', 'قانون پرداخت'],
  };

  if (needsRule[intent.id] && !String(rules[needsRule[intent.id][0]] || '').trim()) {
    return unknownResult(intent, needsRule[intent.id][0]);
  }
  if ((intent.id === 'price' || intent.id === 'stock' || intent.id === 'variant') && !product) {
    return unknownResult(intent, 'product');
  }

  let source = 'لحن پیج';
  let confidence = 64;
  let answer = '';
  let option = '';

  if (intent.id === 'price') {
    source = exact ? 'کاتالوگ محصول' : 'کاتالوگ محصول';
    confidence = exact ? 90 : 78;
    answer = `${product.name}: ${price}.`;
    option = formal(tone) ? 'رنگ یا تعداد را می‌نویسید؟' : 'رنگ یا تعداد را بگویم؟';
  } else if (intent.id === 'stock') {
    source = 'کاتالوگ محصول';
    confidence = 86;
    answer = product.stock ? `${product.name} الان ${product.stock} است.` : `${product.name} در حافظه هست، ولی وضعیت موجودی نوشته نشده.`;
    option = formal(tone) ? 'اگر بخواهید نگه دارم بگویید.' : 'اگر بخواهی نگه دارم بگو.';
    if (!product.stock) {
      return unknownResult(intent, 'stock');
    }
  } else if (intent.id === 'variant') {
    source = 'کاتالوگ محصول';
    confidence = 70;
    const known = [benefit, product.stock].filter(Boolean).join('، ');
    answer = known ? `از ${product.name} همین را در حافظه دارم: ${known}.` : `${product.name} را دارم، ولی سایز و رنگ جدا ثبت نشده.`;
    option = 'کدام را می‌خواهی، با نام خودش بنویس.';
    if (!known) return unknownResult(intent, 'variant');
  } else if (intent.id === 'shipping' || intent.id === 'eta' || intent.id === 'shipcost') {
    source = 'قانون ارسال';
    confidence = 92;
    const ack = intent.id === 'shipcost' ? (formal(tone) ? 'درست می‌گویید؛ هزینهٔ ارسال جدا دیده می‌شود. ' : 'درست می‌گویی؛ هزینهٔ ارسال جدا دیده می‌شود. ') : '';
    answer = `${ack}${rules.shipping}.`;
    option = intent.id === 'eta' ? '' : formal(tone) ? 'شهر را می‌نویسید؟' : 'شهرت را بگویم؟';
  } else if (intent.id === 'payment') {
    source = 'قانون پرداخت';
    confidence = 92;
    answer = rules.payment;
    option = '';
  } else if (intent.id === 'returns') {
    source = 'قانون بازگشت';
    confidence = 92;
    answer = rules.returns;
    option = '';
  } else if (intent.id === 'trust') {
    source = rules.payment ? 'قانون پرداخت' : 'قانون بازگشت';
    confidence = 80;
    const ack = formal(tone) ? 'این تردید به‌جاست.' : 'این تردید به‌جاست.';
    const ground = rules.payment || rules.returns;
    answer = `${ack} ${ground}. چیزی را که در حافظه نیست تأیید نمی‌کنم.`;
    option = formal(tone) ? 'سؤال بعدی را بپرسید.' : 'سؤال بعدی را بپرس.';
  } else if (intent.id === 'expensive') {
    source = rules.discount ? 'قانون تخفیف' : price ? 'کاتالوگ محصول' : 'لحن پیج';
    confidence = rules.discount ? 88 : price ? 74 : 60;
    const ack = formal(tone) ? 'درست می‌گویید؛ این عدد برای خیلی‌ها سنگین است.' : 'درست می‌گویی؛ این عدد برای خیلی‌ها سنگین است.';
    const value = price ? `${product.name} را برای «${benefit || 'همین مشخصات'}» گذاشتیم و قیمتش ${price} است.` : 'عددی که در حافظه نباشد از خودم نمی‌سازم.';
    if (rules.discount) option = `تنها تخفیف ثبت‌شده: ${rules.discount}.`;
    else option = formal(tone) ? 'اگر الان جمع نمی‌شود، نگه می‌داریم تا خودتان بگویید.' : 'اگر الان جمع نمی‌شود، نگهش می‌دارم تا خودت بگویی.';
    answer = `${ack} ${value}`;
  } else {
    return unknownResult(intent, 'rule');
  }

  const short = humanize(`${nameOnce}${answer}`);
  const extra = option || (benefit ? `ویژگی ثبت‌شده: ${benefit}.` : '');
  const full = humanize(`${nameOnce}${answer}${extra ? ` ${extra}` : ''}`);
  const leadMap = {
    price: 'زیاد',
    stock: 'زیاد',
    variant: 'زیاد',
    payment: 'متوسط',
    shipping: 'متوسط',
    eta: 'متوسط',
    shipcost: 'متوسط',
    expensive: 'متوسط',
    returns: 'متوسط',
    trust: 'کم',
  };
  const quick = [];
  if (product?.price) quick.push('قیمت همین');
  if (rules.shipping) quick.push('روش ارسال');
  if (rules.payment) quick.push('روش پرداخت');
  const ice = [
    shop.hours ? `پاسخ‌گویی ${shop.hours}` : null,
    product ? `قیمت ${product.name}` : 'قیمت را بپرسید',
    rules.shipping ? 'ارسال چگونه است؟' : null,
    rules.returns ? 'بازگشت کالا؟' : null,
  ].filter(Boolean).slice(0, 4);

  return {
    unknown: false,
    intent: intent.id,
    label: intent.label,
    confidence,
    source,
    lead: leadMap[intent.id] || 'کم',
    prompt: '',
    missing: '',
    variants: [
      { id: 'short', label: 'کوتاه', text: short },
      { id: 'full', label: 'کامل', text: full },
    ],
    followups: [
      {
        day: 4,
        text: humanize(benefit ? `یک چیز از همان مدل هنوز سر جاست: ${benefit}. اگر هنوز لازم است بگو.` : `اگر هنوز ${product?.name || 'این مورد'} را می‌خواهی، همان جواب سر جایش است.`),
      },
      { day: 10, text: 'اگر دیگر لازم نیست، این گفتگو را می‌بندم. هر وقت خواستی بنویس.' },
    ],
    quickReplies: quick.slice(0, 3),
    iceBreakers: ice,
    address: you,
  };
}

export function commentToDm({ keyword, product, shop }) {
  const word = String(keyword || 'قیمت').trim().slice(0, 24) || 'قیمت';
  const rule = 'فقط یک پیام خصوصی بعد از کامنت، و فقط در پنجرهٔ ۲۴ ساعت. ویرا خودش ارسال نمی‌کند.';
  if (!product?.price) {
    return {
      text: `دیدی «${word}» را نوشتی. قیمت را در حافظه ندارم؛ اول محصول را با قیمت واقعی ذخیره کن.`,
      keyword: word,
      rule,
      source: '',
      confidence: 36,
    };
  }
  return {
    text: `دیدی «${word}» را نوشتی. ${product.name}: ${formatToman(product.price, 'fa')}. اگر تعداد را بگویی، همان را جدا می‌نویسم.`,
    keyword: word,
    rule,
    source: 'کاتالوگ محصول',
    confidence: 82,
    shop: shop?.name || '',
  };
}

export function generateStory(input = {}, shop = {}) {
  const name = String(input.name || '').trim() || 'محصول';
  const benefit = (input.benefits || []).map((item) => String(item || '').trim()).filter(Boolean)[0] || '';
  const price = input.price ? formatToman(input.price, 'fa') : '';
  const goal = input.goal || 'فروش';
  const hasOffer = Boolean(String(shop.rules?.discount || '').trim());
  let sticker = 'نظرسنجی';
  let stickerText = 'بگیرمش؟ بله / هنوز نه';
  if (goal === 'موجودی') {
    sticker = 'سؤال';
    stickerText = 'کدام رنگ را نگه دارم؟';
  } else if (goal === 'معرفی') {
    sticker = 'سؤال';
    stickerText = 'این را برای چه روزی می‌خواهی؟';
  } else if (goal === 'تخفیف' && hasOffer) {
    sticker = 'شمارش معکوس';
    stickerText = shop.rules.discount;
  }
  const doubt = shop.rules?.returns
    ? `اگر تردید خرید است، قانون بازگشت را بگو: ${shop.rules.returns}. نظر مشتری نساز.`
    : price
      ? `قیمت را روشن بگو: ${price}. شاهدی که در حافظه نیست نشان نده.`
      : 'اثبات واقعی در حافظه نیست؛ فقط مزیت ثبت‌شده را بگو.';
  const frames = [
    { n: 1, role: 'باز کردن', onScreen: name, say: 'دست، چهره یا خود محصول را نشان بده. متن روی تصویر کوتاه بماند.', sticker: 'ندارد', safe: SAFE },
    { n: 2, role: 'محتوا', onScreen: benefit || name, say: benefit ? `یک جمله: ${benefit}.` : 'فقط ویژگی‌ای را بگو که واقعاً ثبت شده.', sticker: 'ندارد', safe: SAFE },
    { n: 3, role: 'رفع تردید', onScreen: shop.rules?.returns ? 'بازگشت' : price || 'جزئیات', say: doubt, sticker: 'ندارد', safe: SAFE },
    { n: 4, role: 'درخواست', onScreen: stickerText, say: 'این فریم فقط استیکر درخواست است.', sticker, safe: SAFE },
    {
      n: 5,
      role: 'بستن',
      onScreen: goal === 'معرفی' ? 'ذخیره کن' : 'کلمه را کامنت کن',
      say: 'یک درخواست، بعد تمام. لینک را اگر لازم است فقط با استیکر لینک بگذار، نه داخل متن شلوغ.',
      sticker: 'ندارد',
      safe: SAFE,
    },
  ];
  const sources = ['نام محصول'];
  if (benefit) sources.push('مزیت محصول');
  if (price) sources.push('قیمت');
  if (shop.rules?.returns) sources.push('قانون بازگشت');
  return {
    frames,
    after: [
      'به رأی و سؤال استیکر جواب بده.',
      'اگر کلمهٔ کلیدی کامنت شد، پیش‌نویس دایرکت را از پاسخ‌ساز بردار. ارسال خودکار نیست.',
      'متن فریم‌ها را در آرشیو نگه دار.',
    ],
    sources,
    confidence: benefit || price ? 80 : 55,
    usage: { provider: 'local', task: 'story' },
  };
}

function lastFact(history, products) {
  const blob = (history || []).map((row) => row.text).join('\n');
  return pickProduct(blob, products).product;
}

export function generateChat({ text, history = [], shop = {}, products = [], items = [] }) {
  const raw = String(text || '').trim();
  const q = fold(raw);
  const remembered = pickProduct(raw, products).product || lastFact(history, products);
  const sources = [];

  if (/رسمی تر|رسمی‌تر/.test(raw) && history.length) {
    const last = [...history].reverse().find((row) => row.role === 'assistant');
    if (last?.text) {
      const again = generateCaptions(
        { name: remembered?.name || shop.name, price: remembered?.price, benefits: remembered?.benefits || [], tone: 'رسمی', goal: 'فروش' },
        { ...shop, tone: 'رسمی' },
      );
      return {
        text: again.variants[0].caption,
        sources: ['لحن رسمی', ...again.sources],
        confidence: again.confidence,
        kind: 'caption',
      };
    }
  }

  if (/کپشن|متن پست|پست بنویس/.test(raw)) {
    if (!remembered && !(products || []).length) {
      return {
        text: 'هنوز محصولی در حافظه نیست. نام و قیمت واقعی را بنویس تا کپشن از خودش عدد نسازد.',
        sources: [],
        confidence: 30,
        kind: 'chat',
      };
    }
    const product = remembered || products[0];
    const made = generateCaptions(
      { name: product.name, price: product.price, benefits: product.benefits, tone: shop.tone, goal: 'فروش', type: 'پست' },
      shop,
      (items || []).filter((item) => item.type === 'caption').map((item) => item.meta?.hook).filter(Boolean),
    );
    sources.push(...made.sources);
    return { text: made.variants[0].caption, sources, confidence: made.confidence, kind: 'caption' };
  }

  if (/استوری/.test(raw)) {
    const product = remembered || products[0];
    if (!product) {
      return { text: 'برای استوری یک محصول در حافظه لازم است.', sources: [], confidence: 30, kind: 'chat' };
    }
    const story = generateStory(product, shop);
    const brief = story.frames.map((frame) => `${frame.n}. ${frame.role}: روی تصویر «${frame.onScreen}». ${frame.say}`).join('\n\n');
    return { text: brief, sources: story.sources, confidence: story.confidence, kind: 'story' };
  }

  if (/قانون ارسال|ارسالت|ارسال چطور|ارسال چیست/.test(raw)) {
    if (!shop.rules?.shipping) {
      return { text: 'این را نمی‌دانم؛ قانون ارسال را در حافظه اضافه کن.', sources: [], confidence: 0, kind: 'chat' };
    }
    return { text: `قانون ارسال پیج: ${shop.rules.shipping}`, sources: ['قانون ارسال'], confidence: 94, kind: 'chat' };
  }
  if (/پرداخت/.test(q) && !/کپشن/.test(q)) {
    if (!shop.rules?.payment) return { text: 'این را نمی‌دانم؛ قانون پرداخت را اضافه کن.', sources: [], confidence: 0, kind: 'chat' };
    return { text: `قانون پرداخت: ${shop.rules.payment}`, sources: ['قانون پرداخت'], confidence: 94, kind: 'chat' };
  }
  if (/چه محصول|محصولات|چه چیزهایی/.test(q)) {
    if (!products.length) return { text: 'هنوز محصولی ثبت نشده.', sources: [], confidence: 40, kind: 'chat' };
    const list = products.slice(0, 8).map((product) => `${product.name}: ${product.price ? formatToman(product.price, 'fa') : 'بدون قیمت'}`).join('\n');
    return { text: list, sources: ['کاتالوگ محصول'], confidence: 90, kind: 'chat' };
  }
  if (/آخرین (پست|کپشن)|قبلاً چه/.test(raw)) {
    const posts = (items || []).filter((item) => item.type === 'caption').slice(0, 5);
    if (!posts.length) return { text: 'هنوز کپشنی در آرشیو نیست.', sources: [], confidence: 50, kind: 'chat' };
    return {
      text: posts.map((item) => item.title || item.meta?.hook || 'کپشن').join('\n'),
      sources: ['آرشیو پیج'],
      confidence: 88,
      kind: 'chat',
    };
  }

  const dmLike = /قیمت|چنده|گرون|ارسال|موجود|اعتماد|دایرکت|مشتری/.test(q);
  if (dmLike) {
    const dm = generateDm({ text: raw, tone: shop.tone, productName: remembered?.name }, shop, products);
    if (dm.unknown) {
      return { text: `${dm.prompt}. جای خالی: ${dm.missing === 'product' ? 'محصول' : 'قانون مربوط'}.`, sources: [], confidence: 0, kind: 'dm' };
    }
    return { text: dm.variants[0].text, sources: [dm.source], confidence: dm.confidence, kind: 'dm' };
  }

  const known = [];
  if (shop.name) known.push(`پیج: ${shop.name}`);
  if (shop.tone) known.push(`لحن: ${shop.tone}`);
  if (shop.niche) known.push(`حوزه: ${shop.niche}`);
  return {
    text: known.length
      ? `این را از حافظه می‌دانم: ${known.join('، ')}. اگر کپشن، جواب دایرکت یا استوری می‌خواهی، محصول را نام ببر. چیزی را که ننوشته‌ای حدس نمی‌زنم.`
      : 'حافظهٔ پیج هنوز خالی است. نام فروشگاه، لحن و یک محصول را بنویس.',
    sources: known.length ? ['اطلاعات پیج'] : [],
    confidence: known.length ? 60 : 20,
    kind: 'chat',
  };
}

function hasCliche(text) {
  return CLICHES.some((phrase) => text.includes(phrase));
}

function mentionsFacts(text, facts) {
  const blob = fold(text);
  if (facts.name && blob.includes(fold(facts.name).slice(0, 8))) return true;
  if (facts.price && toPriceDigits(text).includes(String(facts.price))) return true;
  return (facts.benefits || []).some((benefit) => benefit && blob.includes(fold(benefit).slice(0, 10)));
}

function toPriceDigits(text) {
  return text.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\d]/g, '');
}

function toneOk(text, tone) {
  const hasYou = /(^|\s)تو(\s|$)/.test(text) || text.includes('کن.') || text.includes('بگو');
  const hasFormal = text.includes('شما') || text.includes('کنید') || text.includes('ببینید');
  if (tone === 'رسمی' || tone === 'لوکس') return hasFormal || !hasYou;
  if (tone === 'صمیمی' || tone === 'طنز') return !text.includes('شما') || hasYou;
  return true;
}

function makeFeedback(parts, rewrite) {
  const good = parts.find((part) => part.ok);
  const bad = parts.find((part) => !part.ok);
  return [
    good ? `خوب بود: ${good.note}.` : 'هنوز معیار روشنی را کامل ندارد.',
    bad ? `بهتر می‌شود اگر: ${bad.note}.` : 'معیارهای این تمرین را دارد.',
    `یک بازنویسی: ${rewrite}`,
  ];
}

function scoreHook(answer, facts) {
  const line = humanize(answer).split('\n')[0] || '';
  const length = [...line].length;
  const badStart = /^(سلام|درود|#)/.test(line);
  const parts = [
    { ok: length > 0 && length <= 125 && !badStart, points: length > 0 && length <= 125 && !badStart ? 40 : 0, note: 'قلاب مشخص و حداکثر ۱۲۵ نویسه، بدون سلام' },
    { ok: mentionsFacts(line, facts), points: mentionsFacts(line, facts) ? 30 : 0, note: 'جزئیات واقعی صورت‌مسئله' },
    { ok: !/#\S/.test(line) && !/https?:|www\./.test(line), points: !/#\S/.test(line) && !/https?:|www\./.test(line) ? 15 : 0, note: 'بدون لینک و هشتگ' },
    { ok: !hasCliche(line), points: hasCliche(line) ? 0 : 15, note: 'بدون کلیشه' },
  ];
  const rewrite = fitHook(facts.benefits?.[0] ? `${facts.benefits[0]}؟ ${facts.name} را برای همین گذاشتیم.` : `${facts.name} را با مشخصات واقعی ببین.`);
  return { score: parts.reduce((sum, part) => sum + part.points, 0), parts, feedback: makeFeedback(parts, rewrite) };
}

function scoreCaption(answer, facts) {
  const text = humanize(answer);
  const lint = lintCaption(text);
  const readable = [...text].length >= 80 && [...text].length <= 900;
  const parts = [
    { ok: lint.hook, points: lint.hook ? 20 : 0, note: 'قلاب مشخص و حداکثر ۱۲۵ نویسه' },
    { ok: mentionsFacts(text, facts), points: mentionsFacts(text, facts) ? 20 : 0, note: 'جزئیات واقعی محصول' },
    { ok: lint.oneCta, points: lint.oneCta ? 15 : 0, note: 'فقط یک درخواست' },
    { ok: toneOk(text, facts.tone || 'صمیمی'), points: toneOk(text, facts.tone || 'صمیمی') ? 15 : 0, note: 'هماهنگی با لحن' },
    { ok: lint.noLink && lint.hashtags, points: lint.noLink && lint.hashtags ? 10 : 0, note: 'بدون لینک و حداکثر ۵ هشتگ' },
    { ok: readable, points: readable ? 10 : [...text].length > 40 ? 5 : 0, note: 'طول خوانا' },
    { ok: !hasCliche(text), points: hasCliche(text) ? 0 : 10, note: 'بدون کلیشه و نشانهٔ ماشینی' },
  ];
  const made = generateCaptions(
    { name: facts.name, price: facts.price, benefits: facts.benefits, tone: facts.tone, goal: facts.goal || 'فروش' },
    { tone: facts.tone, niche: facts.niche, rules: facts.rules || {} },
  );
  return { score: parts.reduce((sum, part) => sum + part.points, 0), parts, feedback: makeFeedback(parts, made.variants[0].caption) };
}

function scoreObjection(answer, facts) {
  const text = humanize(answer);
  const ack = /حق با|درست می‌گ|درسته|به‌جا|بجاست|سنگین است|می‌فهمم|قابل فهم/.test(text);
  const hits = (facts.must || []).filter((item) => fold(text).includes(fold(item)));
  const answered = hits.length > 0;
  const specific = /\d|[۰-۹]/.test(text) || answered;
  const questions = (text.match(/؟/g) || []).length;
  const oneStep = questions <= 1 && (questions === 1 || /بگو|بنویس/.test(text));
  const harsh = /باید بخری|احمق|الزامی است بخری/.test(text);
  const parts = [
    { ok: ack, points: ack ? 25 : 0, note: 'پذیرش نکتهٔ درست مشتری' },
    { ok: answered, points: answered ? 25 : 0, note: 'جواب به همان سؤال' },
    { ok: specific, points: specific ? 20 : 0, note: 'ارزش یا عدد مشخص' },
    { ok: oneStep && !harsh, points: oneStep && !harsh ? 15 : 0, note: 'فقط یک گام بعدی' },
    { ok: !harsh && [...text].length < 600, points: !harsh && [...text].length < 600 ? 15 : 0, note: 'لحن آرام و کوتاه' },
  ];
  const shop = { tone: facts.tone || 'صمیمی', rules: facts.rules || {} };
  const dm = generateDm({ text: facts.promptLine || facts.title, tone: shop.tone }, shop, facts.product ? [facts.product] : []);
  const rewrite = dm.unknown ? 'اول قانون مربوط را در حافظه بنویس، بعد جواب بده.' : dm.variants[1]?.text || dm.variants[0]?.text;
  return { score: parts.reduce((sum, part) => sum + part.points, 0), parts, feedback: makeFeedback(parts, rewrite) };
}

export function scorePractice(drill, answer) {
  const text = String(answer || '').trim();
  if (!text) return { score: 0, parts: [], feedback: ['متنی نوشته نشده.', 'یک جواب کوتاه بنویس.', 'بازنویسی بعد از نوشتن می‌آید.'] };
  if (drill.kind === 'hook') return scoreHook(text, drill.facts);
  if (drill.kind === 'caption') return scoreCaption(text, drill.facts);
  return scoreObjection(text, drill.facts);
}

export const DRILLS = [
  {
    id: 'hook-tote',
    kind: 'hook',
    title: 'قلاب برای کیف روزمره',
    prompt: 'فقط خط اول را بنویس. محصول: کیف چرم روزمره. قیمت ۸۹۰٬۰۰۰ تومان. مزیت واقعی: بندش تنظیم می‌شود. لحن صمیمی. سلام و هشتگ نگذار.',
    facts: { name: 'کیف چرم روزمره', price: 890000, benefits: ['بندش تنظیم می‌شود'], tone: 'صمیمی' },
  },
  {
    id: 'hook-cup',
    kind: 'hook',
    title: 'قلاب برای فنجان مات',
    prompt: 'فقط خط اول. محصول: فنجان سرامیک مات. قیمت ۳۴۰٬۰۰۰ تومان. مزیت: لبهٔ نازک و دسته ندارد، روی میز جمع می‌شود. لحن لوکس.',
    facts: { name: 'فنجان سرامیک مات', price: 340000, benefits: ['لبهٔ نازک'], tone: 'لوکس' },
  },
  {
    id: 'caption-tote',
    kind: 'caption',
    title: 'کپشن کیف چرم',
    prompt: 'یک کپشن پست بنویس. کیف چرم روزمره، ۸۹۰٬۰۰۰ تومان، بند قابل تنظیم. لحن صمیمی. یک درخواست. حداکثر ۵ هشتگ. لینک نگذار.',
    facts: { name: 'کیف چرم روزمره', price: 890000, benefits: ['بند قابل تنظیم'], tone: 'صمیمی', goal: 'فروش', niche: 'کیف و کفش' },
  },
  {
    id: 'caption-cup',
    kind: 'caption',
    title: 'کپشن معرفی فنجان',
    prompt: 'کپشن معرفی، نه تخفیف. فنجان سرامیک مات، ۳۴۰٬۰۰۰ تومان. مزیت: روی میز جمع می‌شود. درصدی ننویس چون تخفیفی در حافظه نیست.',
    facts: { name: 'فنجان سرامیک مات', price: 340000, benefits: ['روی میز جمع می‌شود'], tone: 'صمیمی', goal: 'معرفی', niche: 'لوازم خانه' },
  },
  {
    id: 'dm-expensive',
    kind: 'dm',
    title: 'مشتری می‌گوید گرونه',
    prompt: 'جواب دایرکت: «گرونه!». محصول کیف چرم روزمره، ۸۹۰٬۰۰۰ تومان، بند قابل تنظیم. تخفیف ثبت نشده. دفاع نکن؛ یک گزینه بده.',
    promptLine: 'گرونه',
    facts: {
      name: 'کیف چرم روزمره',
      price: 890000,
      benefits: ['بند قابل تنظیم'],
      tone: 'صمیمی',
      must: ['۸۹۰', '890', 'بند'],
      product: { name: 'کیف چرم روزمره', price: 890000, benefits: ['بند قابل تنظیم'], stock: 'موجود' },
      rules: {},
    },
  },
  {
    id: 'dm-trust',
    kind: 'dm',
    title: 'اعتماد ندارم',
    prompt: 'جواب: «اصلاً اعتماد ندارم». پرداخت ثبت‌شده: کارت‌به‌کارت بعد از تأیید موجودی. گواهی جعلی نساز.',
    promptLine: 'اصلاً اعتماد ندارم',
    facts: {
      tone: 'صمیمی',
      must: ['کارت', 'موجودی'],
      rules: { payment: 'کارت‌به‌کارت، بعد از تأیید موجودی' },
      product: { name: 'کیف چرم روزمره', price: 890000, benefits: ['بند قابل تنظیم'] },
    },
  },
  {
    id: 'dm-ship',
    kind: 'dm',
    title: 'چرا ارسال گران است',
    prompt: 'جواب: «چرا ارسالش گرونه؟». قانون ارسال: پست پیشتاز، سه تا پنج روز کاری، هزینه با خریدار. هزینهٔ دیگری نساز.',
    promptLine: 'چرا ارسالش گرونه؟',
    facts: {
      tone: 'صمیمی',
      must: ['پیشتاز', 'خریدار'],
      rules: { shipping: 'پست پیشتاز، سه تا پنج روز کاری، هزینه با خریدار' },
      product: { name: 'کیف چرم روزمره', price: 890000, benefits: ['بند قابل تنظیم'] },
    },
  },
];
