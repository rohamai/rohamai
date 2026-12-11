import { chromium } from 'playwright-core';
import fs from 'node:fs';

const out = '/tmp/sellar-shots';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function shot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  console.log('shot', name);
}

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

async function theme(page, value) {
  await page.evaluate((theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sellar_theme', theme);
  }, value);
  await page.waitForTimeout(200);
}

const desk = await browser.newContext({ viewport: desktop });
const page = await desk.newPage();
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);
await shot(page, 'desktop-light-hero');
await page.evaluate(() => document.querySelector('#pricing')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await page.waitForTimeout(400);
await shot(page, 'desktop-light-pricing');
await theme(page, 'dark');
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(200);
await shot(page, 'desktop-dark-hero');

await page.locator('#lead-value').fill('09121234567');
await page.locator('#lead-form button').click();
await page.waitForTimeout(400);
const leadNote = await page.locator('#lead-note').innerText();
console.log('lead', leadNote);

await page.goto('http://127.0.0.1:5173/#/ثبت‌نام', { waitUntil: 'networkidle' });
await page.locator('#login').fill('09121234567');
await page.locator('#password').fill('shop-pass-1');
await page.locator('#terms').check();
await page.locator('#gate button[type="submit"]').click();
await page.waitForTimeout(800);
console.log('after signup', page.url(), await page.locator('#page-title').innerText());
await shot(page, 'desktop-onboarding');
await page.getByRole('button', { name: 'بعداً در حافظه کامل می‌کنم' }).click();
await page.waitForTimeout(500);
console.log('dashboard', await page.locator('#page-title').innerText());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);
console.log('after reload', await page.locator('#page-title').innerText());
await shot(page, 'desktop-dashboard');

await page.goto('http://127.0.0.1:5173/#/app/captions', { waitUntil: 'networkidle' });
await page.locator('#cap-name').fill('فنجان سرامیک مات');
await page.locator('#cap-price').fill('340000');
await page.locator('#b1').fill('لبهٔ نازک');
await page.getByRole('button', { name: 'ساخت سه کپشن' }).first().click();
await page.waitForTimeout(700);
const captions = await page.locator('.result').count();
console.log('captions', captions);
await shot(page, 'desktop-captions');
await page.reload({ waitUntil: 'networkidle' });
await page.goto('http://127.0.0.1:5173/#/app/memory?tab=archive', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
console.log('archive has فنجان', (await page.locator('body').innerText()).includes('فنجان'));

await desk.close();

const mobile = await browser.newContext({ viewport: phone, deviceScaleFactor: 2 });
const mob = await mobile.newPage();
await mob.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await mob.waitForTimeout(300);
await shot(mob, 'mobile-light');
await theme(mob, 'dark');
await shot(mob, 'mobile-dark');
await mob.goto('http://127.0.0.1:5173/#/ورود', { waitUntil: 'networkidle' });
await mob.locator('#login').fill('09121234567');
await mob.locator('#password').fill('shop-pass-1');
await mob.locator('#gate button[type="submit"]').click();
await mob.waitForTimeout(800);
console.log('mobile app', await mob.locator('#page-title').innerText());
const tabCount = await mob.locator('.tabbar a, .tabbar button').count();
console.log('tabs', tabCount);
await shot(mob, 'mobile-app');
await mobile.close();

const videoContext = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: '/tmp/sellar-shots', size: { width: 1280, height: 720 } },
});
const reel = await videoContext.newPage();
await reel.goto('http://127.0.0.1:5173/reel.html', { waitUntil: 'networkidle' });
await reel.waitForTimeout(22000);
const video = reel.video();
await videoContext.close();
const videoPath = await video.path();
console.log('video', videoPath);
await browser.close();
