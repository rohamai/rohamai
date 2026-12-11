import { formatToman } from './format.js';
import { generateCaptions } from './engine.js';

export function generateHooks({ topic, audience }) {
  const who = audience || 'مخاطب پیج';
  const subject = topic || 'این موضوع';
  const groups = [
    ['سوالی', [
      `اگر ${who} هستی، چرا هنوز ${subject} را عقب می‌اندازی؟`,
      `راستش را بگو: آخرین بار کی برای ${subject} وقت گذاشتی؟`,
    ]],
    ['جنجالی', [
      `${subject} را مثل بقیه انجام نده. همان روش، فروش را می‌خواباند.`,
      `این جمله را جدی نگیر اگر دنبال ${subject} نیستی.`,
    ]],
    ['عددی', [
      `۳ کار که ${who} برای ${subject} همین هفته می‌تواند انجام دهد.`,
      `۷ ثانیه وقت داری. یک دلیل برای ${subject}.`,
    ]],
    ['داستانی', [
      `دیروز قرار بود ${subject} را ول کنم. یک جزئیات نگذاشت.`,
      `قصه کوتاه: ${who}، یک مانع، و ${subject}.`,
    ]],
  ];
  const hooks = [];
  for (const [style, lines] of groups) {
    for (const text of lines) hooks.push({ style, text });
  }
  hooks.push({ style: 'سوالی', text: `کدام برایت سخت‌تر است: شروع ${subject} یا ادامه دادنش؟` });
  hooks.push({ style: 'عددی', text: `یک عدد، نه شعار: ${subject} را با یک معیار مشخص کن.` });
  return hooks.slice(0, 10);
}

export function generateScript({ topic, goal, duration }) {
  const seconds = Number(duration) || 20;
  const subject = topic || 'موضوع ریلز';
  const aim = goal || 'فروش';
  const shots = [
    { t: '۰–۳ ثانیه', visual: 'نمای نزدیک از نتیجه یا مشکل', say: generateHooks({ topic: subject, audience: aim })[0].text, note: 'قلاب، بدون سلام' },
    { t: '۳–۸ ثانیه', visual: 'نمایش خود کار، دست یا صفحه', say: `موضوع: ${subject}. هدف این ریلز ${aim} است.`, note: 'یک ایده' },
    { t: `۸–${Math.max(12, seconds - 5)} ثانیه`, visual: 'دو مثال کوتاه، برش روی حرکت', say: 'جزئیات را نشان بده، ادعا را زیاد نکن.', note: 'اثبات فقط اگر واقعی است' },
    { t: `ثانیهٔ آخر`, visual: 'متن درخواست، ثابت', say: aim === 'جذب فالوور' ? 'اگر این به کارت می‌آید، پیج را دنبال کن.' : 'اگر می‌خواهی همین را، کلمه را کامنت کن.', note: 'یک CTA' },
  ];
  return { seconds, goal: aim, shots };
}

export function generateSrt(text) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const blocks = [];
  const size = 6;
  for (let i = 0; i < words.length; i += size) blocks.push(words.slice(i, i + size).join(' '));
  if (!blocks.length) blocks.push('متنی برای زیرنویس نیست.');
  const stamp = (ms) => {
    const s = Math.floor(ms / 1000);
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    const milli = String(ms % 1000).padStart(3, '0');
    return `${h}:${m}:${sec},${milli}`;
  };
  return blocks.map((line, index) => {
    const start = index * 2500;
    return `${index + 1}\n${stamp(start)} --> ${stamp(start + 2200)}\n${line}`;
  }).join('\n\n');
}

export function auditPage({ url, note }) {
  const link = String(url || '').trim();
  const text = String(note || '').trim();
  let ux = 58;
  let trust = 52;
  let funnel = 48;
  let seo = 50;
  const strengths = [];
  const issues = [];
  if (/^https:\/\//i.test(link)) { trust += 12; strengths.push('نشانی با https شروع می‌شود.'); }
  else issues.push('اگر سایت است، https را در نشانی روشن کن.');
  if (/instagram\.com/i.test(link)) { seo += 8; strengths.push('لینک پیج اینستاگرام مشخص است.'); }
  else if (link) issues.push('لینک پیج یا سایت را کامل بچسبان تا مسیر ورود معلوم باشد.');
  else { ux -= 10; issues.push('بدون لینک، فقط از روی توضیح می‌شود حرف زد.'); }
  if (text.length > 80) { ux += 10; funnel += 8; strengths.push('توضیح کافی برای فهم پیشنهاد داری.'); }
  else issues.push('توضیح خیلی کوتاه است. بگو چه می‌فروشی و قدم بعدی مخاطب چیست.');
  if (/قیمت|سفارش|دایرکت|ارسال/.test(text)) { funnel += 14; strengths.push('مسیر خرید یا دایرکت در توضیح هست.'); }
  else issues.push('قیف فروش گم است: قیمت، سفارش یا دایرکت را در بایو بیاور.');
  const clamp = (n) => Math.max(20, Math.min(96, n));
  const scores = { ux: clamp(ux), trust: clamp(trust), funnel: clamp(funnel), seo: clamp(seo) };
  const total = Math.round((scores.ux + scores.trust + scores.funnel + scores.seo) / 4);
  const checklist = [
    'بایو: یک جمله پیشنهاد + یک راه تماس',
    'هایلایت ثابت برای قیمت و ارسال',
    'سه پست آخر، هر کدام یک درخواست',
    'لینک سایت یا فرم، اگر هست، در یک قدم',
  ];
  return { total, scores, strengths, issues, checklist, url: link };
}

export function analyzeCompetitors({ brand, niche, competitors }) {
  const name = brand || 'پیج تو';
  const field = niche || 'حوزهٔ پیج';
  const names = (competitors || []).map((item) => String(item || '').trim()).filter(Boolean);
  const rivals = names.length ? names : ['رقیب فرضی الف', 'رقیب فرضی ب'];
  return {
    brand: name,
    niche: field,
    position: `${name} در ${field} باید یک جملهٔ مشخص داشته باشد که ${rivals[0]} همان را تکراری نگوید.`,
    advantages: [
      'لحن و قانون فروش خودت را مکتوب داری، پس جواب‌ها یکدست می‌مانند.',
      'محتوا را از روی موضوع واقعی پیج می‌سازی، نه از متن کلی.',
    ],
    gaps: [
      `آموزش کوتاهِ تصمیم خرید در ${field} کم دیده می‌شود.`,
      'محتوای مقایسهٔ شفاف، بدون تحقیر رقیب، جای خالی است.',
      'پیگیری بعد از دایرکت معمولاً سناریو ندارد.',
    ],
    moves: [
      `یک ریلز «اشتباه رایج در ${field}» با قلاب سوالی.`,
      'هایلایت قیمت و ارسال، جدا از هایلایت معرفی.',
      `سه پست پشت‌سرهم که هر کدام یک سؤال ${rivals.length > 1 ? rivals[1] : 'مخاطب'} را جواب دهد.`,
      'یک پیشنهاد مشخص برای کسی که مردد است، نه تخفیف ساختگی.',
      'هفته‌ای یک مرور: کدام قلاب ذخیره گرفت و کدام نه.',
    ],
  };
}

function psych(n) {
  const rounded = Math.round(n / 1000) * 1000;
  return Math.max(1000, rounded - 2000);
}

export function advisePrice({ name, cost, overhead, quality, audience }) {
  const base = Number(cost) || 0;
  const extra = Number(overhead) || 0;
  const unit = base + extra;
  const q = quality || 'معمولی';
  const factor = q === 'بالا' ? 1.15 : q === 'اقتصادی' ? 0.92 : 1;
  const economy = psych(unit * 1.45 * factor);
  const suggested = psych(unit * 1.9 * factor);
  const premium = psych(unit * 2.55 * factor);
  const row = (label, price) => {
    const profit = price - unit;
    const margin = price ? Math.round((profit / price) * 100) : 0;
    return { label, price, profit, margin };
  };
  const tiers = [row('اقتصادی', economy), row('پیشنهادی', suggested), row('پرمیوم', premium)];
  return {
    name: name || 'محصول',
    audience: audience || 'خریدار آنلاین',
    unit,
    tiers,
    breakeven: unit,
    tip: `عدد را گردِ پایین نگه دار، مثل ${formatToman(suggested, 'fa')}، تا خواندنش سبک بماند.`,
    pitch: `${name || 'این محصول'} برای ${audience || 'خریدار'} با هزینهٔ تمام‌شدهٔ مشخص ساخته شده. قیمت پیشنهادی سود هر عدد را روشن می‌گوید، بدون ادعا اضافه.`,
  };
}

export function captionsFor(input) {
  return generateCaptions({
    name: input.topic || input.name || 'این پیشنهاد',
    price: input.price || null,
    benefits: [input.offer || input.benefit || input.topic || 'جزئیات را در پیج ببین'],
    tone: input.tone || 'صمیمی',
    goal: input.goal || 'فروش',
    type: 'پست',
  }, { tone: input.tone || 'صمیمی', niche: 'سایر', rules: {} });
}

export function supportReply(text) {
  const q = String(text || '');
  if (/قیمت|پلن|تخفیف/.test(q)) return 'پلن رایگان برای آزمون است. فروشگاه ۱۹۹٬۰۰۰ و حرفه‌ای ۴۹۰٬۰۰۰ تومان. کد تخفیف را در پنل کاربری وارد کن. اگر ۱۰۰٪ باشد همان لحظه فعال می‌شود.';
  if (/کپشن|قلاب|ریلز|زیرنویس/.test(q)) return 'از استودیو محتوا شروع کن. هر خروجی در حافظه می‌ماند. برای ریلز، اول قلاب ۳ ثانیه‌ای را جدا بنویس.';
  if (/رقیب|بازدید|درآمد/.test(q)) return 'در داشبورد فروش و بازدید را خودت ثبت کن تا نمودار از دادهٔ خودت باشد. تحلیل رقبا جایگاه و شکاف محتوا را می‌نویسد، آمار جعلی نمی‌سازد.';
  return 'سؤال را دقیق‌تر بگو: درآمد، محتوا، قیمت‌گذاری، یا خود ویرا. از حافظهٔ پیج چیزی نمی‌سازم که ثبت نشده باشد.';
}
