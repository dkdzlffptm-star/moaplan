import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v23180-probe'), { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const WC = Number(process.env.WC ?? 2);
const NIGHT = process.env.NIGHT === '1';
const meteoBody = JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: WC, is_day: NIGHT ? 0 : 1 },
  daily: { time: ['2026-12-31'], weather_code: [WC], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ } };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody })).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  await p.waitForTimeout(600);
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const dest = document.querySelector('[data-testid="travelbar-destination"]');
      const fx = document.querySelector('[data-testid="travelbar-fx"]');
      const now = document.querySelector('[data-testid="travelbar-weather-now"]');
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
      const time = document.querySelector('[data-testid="plan-local-time"]');
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width) }; };
      const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const tb = txt?.getBoundingClientRect(); const ob = out?.getBoundingClientRect(); const nb = now?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        gapFx: db && fb ? Math.round(fb.left - db.right) : null,
        gapTextFx: ob && fb ? Math.round(fb.left - ob.right) : tb && fb ? Math.round(fb.left - tb.right) : null,
        now: now ? { t: (now.innerText ?? '').trim(), d: getComputedStyle(now).display, ...R(now) } : null,
        out: out ? { t: (out.innerText ?? '').trim(), d: getComputedStyle(out).display, ...R(out) } : null,
        txt: txt ? { t: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, ...R(txt), title: txt.getAttribute('title') } : null,
        time: R(time), dest: R(dest), fx: R(fx),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log(w, JSON.stringify(F));
    await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v23180-probe', `05h-${w}-wc${WC}${NIGHT ? '-n' : ''}.png`) });
  }
} finally { await browser.close(); if (server) server.httpServer?.close?.(); }
