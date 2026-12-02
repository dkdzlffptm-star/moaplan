/**
 * v15 디자인 개선 전/후 대표 스크린샷 (라이브, 390x844)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan PREFIX=before node scripts/v15-shots.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const PREFIX = process.env.PREFIX || 'v15';
const STAMP = Date.now().toString().slice(-6);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const settle = async (ms = 600) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(ms);
};
async function snap(name) {
  await settle();
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_${name}.png`), timeout: 25000 });
  console.log('shot', `${PREFIX}_${name}.png`);
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`디자인${STAMP}`);
  await page.getByTestId('profile-handle').fill(`ds${STAMP}`);
  await page.waitForTimeout(1200);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4500);

  const uid = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      const raw = localStorage.getItem(key);
      try {
        const v = JSON.parse(raw ?? '{}');
        if (v?.user?.id) return v.user.id;
      } catch { /* ignore */ }
    }
    return '';
  });
  console.log('uid', uid);

  await snap('01_home_top');
  await page.mouse.wheel(0, 700);
  await snap('02_home_list');

  const planCard = page.getByTestId('home-hero').first();
  const planCardFallback = page.locator('main button', { hasText: '오사카' }).first();
  const target = (await planCard.count()) ? planCard : planCardFallback;
  if (await target.count()) {
    await target.click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
    await page.waitForTimeout(4500);
    await snap('03_plan_top');
    await page.mouse.wheel(0, 720);
    await snap('04_plan_timeline');
    await page.mouse.wheel(0, 900);
    await snap('05_plan_more');
    await page.mouse.wheel(0, -2500);
    for (const [tab, name] of [
      [/준비물/, '06_plan_checklist'],
      [/N빵|정산/, '07_plan_split'],
      [/포토북/, '08_plan_photobook'],
    ]) {
      const btn = page.getByRole('button', { name: tab }).first();
      if (await btn.count()) {
        await btn.click({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(2200);
        await snap(name);
      }
    }
  }

  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(4000);
  await snap('09_stash');
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(4000);
  await snap('10_explore');
  await page.goto(`${BASE}/#/settings`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(3500);
  await snap('11_settings');
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await snap('12_home_return');
} catch (error) {
  console.error('FAILED', error);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
} finally {
  await browser.close();
}
