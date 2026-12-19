import { generateCaptions, generateDm, generateStory, scorePractice, DRILLS, SAMPLE_PRODUCT, SAMPLE_SHOP } from '../lib/engine.js';
import { parseMoney } from '../lib/format.js';
import { createLead, enterGuest } from '../app/actions.js';
import { key, state, toggleTheme } from '../app/state.js';
import { PLANS } from '../lib/plans.js';
import { money, num } from '../ui/widgets.js';
import { toast } from '../ui/toast.js';
import { icon, iconMarkup } from '../ui/icons.js';
import { loadBlog, loadCourses } from '../lib/catalog.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function paintThemeButtons() {
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  const label = dark ? 'حالت روشن' : 'حالت تیره';
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.title = label;
    button.setAttribute('aria-label', label);
    if (button.classList.contains('rail-theme')) {
      const pair = button.querySelector('.theme-pair');
      if (pair) pair.innerHTML = `${iconMarkup('sun')}${iconMarkup('moon')}`;
    } else {
      button.replaceChildren(icon(dark ? 'sun' : 'moon'));
    }
  });
}

function paintPlans() {
  const host = document.querySelector('#plan-cards');
  if (!host) return;
  const order = [
    { id: 'free', label: 'رایگان' },
    { id: 'pro', label: 'حرفه‌ای' },
    { id: 'shop', label: 'تیمی / تجاری' },
  ];
  host.replaceChildren(...order.map(({ id, label }) => {
    const plan = PLANS[id];
    const card = document.createElement('article');
    card.className = `panel plan-tier${id === 'pro' ? ' is-pro' : ''}`;
    const price = id === 'free' ? '۰ تومان' : money(plan.monthly);
    const year = id === 'free' ? 'همین مسیر، بدون کارت' : `سالانه ${money(plan.yearly)}`;
    const features = [
      `${num(plan.shops)} پیج`,
      plan.gens >= 800 ? 'تولید گسترده در ماه' : `${num(plan.gens)} تولید در ماه`,
      `${num(plan.memory)} مورد حافظه`,
      plan.calendar ? 'تقویم محتوا' : 'بدون تقویم',
    ];
    card.innerHTML = `<p class="kicker">${id === 'pro' ? 'پیشنهاد ویرا' : plan.blurb}</p><h3>${label}</h3><p class="plan-price">${price}</p><p class="hint">${year}</p><ul class="plan-list">${features.map((line) => `<li>${line}</li>`).join('')}</ul>`;
    const link = document.createElement('a');
    link.className = 'btn btn-primary';
    link.href = id === 'free' ? '#lead' : '#/ثبت‌نام';
    link.innerHTML = `${iconMarkup(id === 'pro' ? 'rocket' : 'spark')} ${id === 'pro' ? 'شروع با پرو' : id === 'free' ? 'شروع رایگان' : `شروع با ${label}`}`;
    card.append(link);
    return card;
  }));
}

function paintShowcase() {
  const courses = document.querySelector('#land-courses');
  const blog = document.querySelector('#land-blog');
  const posts = loadBlog();
  const count = document.querySelector('#blog-count');
  if (count) count.textContent = `${posts.length} مطلب`;
  if (courses) {
    courses.replaceChildren(...loadCourses().map((course) => {
      const row = document.createElement('a');
      row.className = 'learn-row';
      row.href = `#/دوره-ها/${course.id}`;
      row.innerHTML = `<strong>${course.title}</strong><span>${course.level} · ${course.price ? 'با کد تخفیف قابل باز شدن' : 'رایگان'}</span>`;
      return row;
    }));
  }
  if (blog) {
    blog.replaceChildren(...posts.map((post) => {
      const row = document.createElement('a');
      row.className = 'learn-row';
      row.href = `#/وبلاگ/${post.id}`;
      row.innerHTML = `<strong>${post.title}</strong><span>${post.author || 'رهام مفاخری'} · ${post.category}</span>`;
      return row;
    }));
  }
}

function paintLandingIcons() {
  document.querySelectorAll('#rail-nav a').forEach((link) => {
    const box = link.querySelector('.nav-ico');
    if (box && !box.querySelector('.icon')) box.innerHTML = iconMarkup(link.dataset.icon || 'spark');
  });
  document.querySelectorAll('[data-icon]').forEach((node) => {
    if (node.closest('#rail-nav') || node.querySelector('.icon')) return;
    node.insertAdjacentHTML('afterbegin', iconMarkup(node.dataset.icon));
  });
  document.querySelectorAll('.rail-cta, .hero-cta').forEach((node) => {
    if (!node.querySelector('.icon')) node.insertAdjacentHTML('afterbegin', iconMarkup('zap'));
  });
  document.querySelectorAll('.rail-foot .btn-glass, .hero-login, .mobile-bar .btn').forEach((node) => {
    if (!node.querySelector('.icon')) node.insertAdjacentHTML('afterbegin', iconMarkup('login'));
  });
  document.querySelectorAll('.theme-pair').forEach((node) => {
    if (!node.querySelector('.icon')) node.innerHTML = `${iconMarkup('sun')}${iconMarkup('moon')}`;
  });
  document.querySelectorAll('.dock a').forEach((link) => {
    if (link.querySelector('.icon')) return;
    const id = link.dataset.dock;
    const name = id === 'plus' ? 'plus' : id === 'path' ? 'route' : id === 'courses' ? 'graduation' : id === 'panel' ? 'user' : 'home';
    link.insertAdjacentHTML('afterbegin', iconMarkup(name));
  });
}

function validHandle(value) {
  const handle = String(value || '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._]{2,30}$/.test(handle) ? handle : '';
}

function validContact(value) {
  const text = String(value || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return text;
  const digits = text.replace(/[^\d۰-۹]/g, '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  if (/^09\d{9}$/.test(digits)) return digits;
  return '';
}

export function enhanceLanding() {
  paintThemeButtons();
  paintPlans();
  paintShowcase();
  paintLandingIcons();
  document.querySelectorAll('[data-enter]').forEach((link) => {
    if (state.role === 'user' || state.role === 'admin') link.setAttribute('href', '#/app');
  });
  const video = document.querySelector('#hero-intro');
  const fallback = document.querySelector('#hero-fallback');
  const mute = document.querySelector('#hero-mute');
  if (video && fallback) {
    const showFallback = () => { fallback.hidden = false; if (mute) mute.hidden = true; };
    const showVideo = () => { fallback.hidden = true; if (mute) mute.hidden = false; };
    video.addEventListener('loadeddata', showVideo);
    video.addEventListener('playing', () => { showVideo(); video.removeAttribute('poster'); });
    video.addEventListener('error', showFallback);
    if (video.readyState >= 2) showVideo();
    video.play().catch(() => {});
  }
  document.querySelector('#hero-play')?.addEventListener('click', () => {
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    const playBtn = document.querySelector('#hero-play');
    if (playBtn) playBtn.textContent = video.paused ? 'پخش' : 'توقف';
  });
  mute?.addEventListener('click', () => {
    if (!video) return;
    video.muted = !video.muted;
    mute.setAttribute('aria-pressed', video.muted ? 'true' : 'false');
    mute.textContent = video.muted ? 'بی‌صدا' : 'با صدا';
    mute.setAttribute('aria-label', video.muted ? 'وصل کردن صدا' : 'قطع صدا');
  });
  document.querySelector('#lead')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = document.querySelector('#lead-error');
    const handle = validHandle(document.querySelector('#lead-handle')?.value);
    const contact = validContact(document.querySelector('#lead-contact')?.value);
    if (!handle) { error.textContent = 'آیدی پیج را با حروف انگلیسی، عدد، نقطه یا زیرخط بنویسید.'; return; }
    if (!contact) { error.textContent = 'شماره را با ۰۹ بنویسید، یا یک ایمیل کامل.'; return; }
    error.textContent = '';
    let leads = [];
    try { const parsed = JSON.parse(localStorage.getItem('vira_leads_v1') || '[]'); if (Array.isArray(parsed)) leads = parsed; } catch { leads = []; }
    leads.push({ handle: `@${handle}`, contact, at: Date.now() });
    localStorage.setItem('vira_leads_v1', JSON.stringify(leads));
    let page = {};
    try { page = JSON.parse(localStorage.getItem('sellar_page') || '{}') || {}; } catch { page = {}; }
    localStorage.setItem('sellar_page', JSON.stringify({ ...page, handle: `@${handle}` }));
    sessionStorage.setItem(key('prefill'), contact);
    try { await createLead(contact.includes('@') ? handle : contact, 'landing'); } catch { /* نسخهٔ محلی کافی است */ }
    toast('مسیر پیج ثبت شد');
    await enterGuest();
    location.hash = '#/app/onboarding';
  });
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      toggleTheme();
      paintThemeButtons();
    });
  });
  const drawer = document.querySelector('#nav-drawer');
  document.querySelector('#nav-open')?.addEventListener('click', () => {
    drawer.hidden = false;
  });
  document.querySelector('#nav-close')?.addEventListener('click', () => { drawer.hidden = true; });

  const name = document.querySelector('#live-name');
  const price = document.querySelector('#live-price');
  const benefit = document.querySelector('#live-benefit');
  const tone = document.querySelector('#live-tone');
  const caption = document.querySelector('#live-caption');
  const paint = () => {
    if (!caption) return;
    const made = generateCaptions({
      name: name.value.trim() || SAMPLE_PRODUCT.name,
      price: parseMoney(price.value) || SAMPLE_PRODUCT.price,
      benefits: [benefit.value.trim() || SAMPLE_PRODUCT.benefits[0]],
      tone: tone.value,
      goal: 'فروش',
      type: 'پست',
    }, { ...SAMPLE_SHOP, tone: tone.value });
    caption.textContent = made.variants[0].caption;
  };
  document.querySelector('#live-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    paint();
  });
  [name, price, benefit, tone].forEach((node) => node?.addEventListener('change', paint));
  paint();

  document.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.demo;
      document.querySelectorAll('[data-demo]').forEach((item) => item.setAttribute('aria-pressed', item === button ? 'true' : 'false'));
      document.querySelectorAll('[data-demo-panel]').forEach((panel) => { panel.hidden = panel.dataset.demoPanel !== id; });
      if (id === 'dm' && !button.dataset.ready) {
        const dm = generateDm({ text: 'قیمت چنده؟' }, SAMPLE_SHOP, [SAMPLE_PRODUCT]);
        const node = document.querySelector('#demo-dm');
        if (node) node.textContent = `${dm.variants[0].text}\nمنبع: ${dm.source}`;
        button.dataset.ready = '1';
      }
      if (id === 'story' && !button.dataset.ready) {
        const story = generateStory(SAMPLE_PRODUCT, SAMPLE_SHOP);
        const node = document.querySelector('#demo-story');
        if (node) node.textContent = story.frames.map((frame) => `${frame.n}. ${frame.role}: ${frame.onScreen}`).join('\n');
        button.dataset.ready = '1';
      }
    });
  });

  const drill = DRILLS[0];
  document.querySelector('#practice-go')?.addEventListener('click', () => {
    const answer = document.querySelector('#practice-answer').value;
    const scored = scorePractice(drill, answer);
    const out = document.querySelector('#practice-out');
    out.replaceChildren();
    const score = document.createElement('p');
    score.textContent = `امتیاز ${scored.score} از ۱۰۰`;
    out.append(score);
    for (const line of scored.feedback) {
      const p = document.createElement('p');
      p.textContent = line;
      out.append(p);
    }
  });

  const prices = document.querySelectorAll('[data-month]');
  document.querySelectorAll('[data-period]').forEach((button) => {
    button.addEventListener('click', () => {
      const period = button.dataset.period;
      document.querySelectorAll('[data-period]').forEach((item) => item.setAttribute('aria-pressed', item === button ? 'true' : 'false'));
      prices.forEach((node) => {
        const value = period === 'year' ? node.dataset.year : node.dataset.month;
        if (!reduced) roll(node, value);
        else node.textContent = value;
      });
      document.querySelectorAll('[data-period-label]').forEach((node) => {
        node.textContent = period === 'year' ? 'در سال' : 'در ماه';
      });
    });
  });

  document.querySelectorAll('.acc-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', open ? 'false' : 'true');
      panel.classList.toggle('open', !open);
    });
  });

  document.querySelector('#lead-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.querySelector('#lead-value');
    const note = document.querySelector('#lead-note');
    note.textContent = '';
    try {
      const row = await createLead(input.value, 'landing');
      sessionStorage.setItem(key('prefill'), row.kind === 'phone' ? row.value : row.value);
      note.textContent = 'ثبت شد. می‌توانی با همین نشانی حساب بسازی.';
      const link = document.createElement('a');
      link.href = '#/ثبت‌نام';
      link.textContent = 'ساخت حساب با همین';
      note.append(' ');
      note.append(link);
      input.value = '';
    } catch (error) {
      note.textContent = error.message;
    }
  });

  const syncVideo = () => {
    const videoEl = document.querySelector('#demo-video');
    if (!videoEl) return;
    const bronze = document.documentElement.getAttribute('data-palette') === 'bronze';
    const poster = bronze ? './media/poster-bronze.jpg' : './media/poster.jpg';
    const mp4 = bronze ? './media/demo-bronze.mp4' : './media/demo.mp4';
    const webm = bronze ? './media/demo-bronze.webm' : '';
    if (videoEl.dataset.file === mp4) return;
    videoEl.dataset.file = mp4;
    videoEl.poster = poster;
    videoEl.querySelectorAll('source').forEach((source) => source.remove());
    if (webm) {
      const source = document.createElement('source');
      source.src = webm;
      source.type = 'video/webm';
      videoEl.append(source);
    }
    const source = document.createElement('source');
    source.src = mp4;
    source.type = 'video/mp4';
    videoEl.append(source);
    videoEl.load();
  };
  syncVideo();
  window.addEventListener('hashchange', syncVideo);
  const demoVideo = document.querySelector('#demo-video');
  if (demoVideo) {
    const frame = demoVideo.closest('.video-frame');
    if (!reduced) {
      const io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) demoVideo.play().catch(() => {});
          else demoVideo.pause();
        }
      }, { threshold: 0.4 });
      io.observe(demoVideo);
      frame?.classList.add('drift');
    }
  }

  if (!reduced) {
    const stage = document.querySelector('.stage');
    if (stage) stage.classList.add('play');
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('rise', 'in');
        io.unobserve(entry.target);
      }
    }, { threshold: 0.18 });
    document.querySelectorAll('[data-rise]').forEach((node, index) => {
      node.style.setProperty('--d', `${Math.min(index, 8) * 70}ms`);
      io.observe(node);
    });
  } else {
    document.querySelectorAll('[data-rise]').forEach((node) => node.classList.add('in'));
  }

  const snake = document.querySelector('#snake');
  function drawSnake() {
    if (!snake) return;
    const svg = snake.querySelector('.snake-svg');
    const nums = [...snake.querySelectorAll('.snake-num')];
    const box = snake.getBoundingClientRect();
    if (!svg || nums.length < 2 || box.width < 8 || box.height < 8) return;
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.setAttribute('width', String(box.width));
    svg.setAttribute('height', String(box.height));
    const pts = nums.map((node) => {
      const rect = node.getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top };
    });
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const mid = (a.y + b.y) / 2;
      d += ` C ${a.x} ${mid}, ${b.x} ${mid}, ${b.x} ${b.y}`;
    }
    svg.querySelectorAll('path').forEach((path) => path.setAttribute('d', d));
    scrubSnake();
  }
  function scrubSnake() {
    if (!snake) return;
    const glow = snake.querySelector('.glow');
    const nums = [...snake.querySelectorAll('.snake-num')];
    const rect = snake.getBoundingClientRect();
    if (rect.height < 8) return;
    const head = Math.max(0, Math.min(1, (window.innerHeight * 0.6 - rect.top) / rect.height)) * 100;
    if (glow) glow.style.strokeDashoffset = String(12 - head);
    nums.forEach((node, index) => node.classList.toggle('on', head >= index * 100 / (nums.length - 1)));
  }
  const spy = () => {
    const ids = ['hero', 'compare', 'path', 'preview', 'caps', 'pricing', 'faq'];
    let current = 'hero';
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node && node.getBoundingClientRect().top < 180) current = id;
    }
    document.querySelectorAll('#rail-nav a[data-section]').forEach((link) => {
      link.classList.toggle('is-active', link.dataset.section === current);
    });
    document.querySelectorAll('.path-step').forEach((step, index) => {
      const path = document.querySelector('#path');
      if (!path) return;
      const head = Math.max(0, Math.min(1, (window.innerHeight * 0.6 - path.getBoundingClientRect().top) / Math.max(path.offsetHeight, 1)));
      step.classList.toggle('on', head >= index / 3);
    });
  };
  window.addEventListener('scroll', spy, { passive: true });
  spy();
  window.addEventListener('scroll', scrubSnake, { passive: true });
  window.addEventListener('resize', drawSnake);
  if (document.fonts?.ready) document.fonts.ready.then(drawSnake);
  else drawSnake();
  requestAnimationFrame(drawSnake);
}

function roll(node, next) {
  node.textContent = next;
}

