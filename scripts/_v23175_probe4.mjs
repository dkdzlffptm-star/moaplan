/** v23.191 probe 4 — 슬림 띠 폭 분해 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 4.2, weather_code: 51, is_day: 0 }, daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] } }) })).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  await newBtn.click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
  await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
  await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
  await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); } }
  await p.waitForTimeout(600);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  for (const w of [390, 360, 320]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    const T = await p.evaluate(() => {
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const wOf = (el) => el ? Math.round(el.getBoundingClientRect().width * 10) / 10 : null;
      const kids = row ? [...row.children].map((c) => ({ tid: c.getAttribute('data-testid') ?? c.tagName, w: wOf(c), sw: c.scrollWidth, cw: c.clientWidth })) : [];
      /* force show weather text */
      const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
      let before = null; let after = null;
      if (txt) {
        before = { cls: txt.className, w: wOf(txt), sw: txt.scrollWidth, cw: txt.clientWidth };
        txt.classList.remove('hidden');
        txt.style.display = 'inline';
        after = { w: wOf(txt), sw: txt.scrollWidth, cw: txt.clientWidth };
      }
      const now = document.querySelector('[data-testid="travelbar-weather-now"]');
      const nowW = wOf(now);
      if (now) now.style.display = 'none';
      const afterNoNow = { rowSW: row?.scrollWidth, rowCW: row?.clientWidth, txt: txt ? { w: wOf(txt), sw: txt.scrollWidth, cw: txt.clientWidth } : null };
      return { rowW: wOf(row), rowSW: row?.scrollWidth, rowCW: row?.clientWidth, kids, before, after, nowW, afterNoNow,
        emoji: document.querySelector('[data-testid="travelbar-weather-emoji"]')?.getAttribute('data-night'),
        textContent: txt?.textContent, emojiTxt: document.querySelector('[data-testid="travelbar-weather-emoji"]')?.textContent };
    });
    console.log('W' + w, JSON.stringify(T));
  }
} finally {
  await browser.close();
  await server.close().catch(() => undefined);
}
