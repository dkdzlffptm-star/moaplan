/**
 * v23.148 외부 API 상태 프로브 — 라이브(Vercel)에서 구글맵 데모 키·Open-Meteo 상태를 확인한다.
 *   node scripts/_v23147_api_probe.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = { at: new Date().toISOString(), base: BASE };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({
        'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1',
        'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
      })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  const consoleMsgs = [];
  const apiCalls = [];
  p.on('console', (m) => { const t = m.text(); if (/limit reached|Maps Demo|google|QuotaService|open-meteo|weather/i.test(t)) consoleMsgs.push(t.slice(0, 160)); });
  p.on('response', (r) => { const u = r.url(); if (/open-meteo|maps\.googleapis|maps\.gstatic/i.test(u)) apiCalls.push({ url: u.slice(0, 120), status: r.status() }); });
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  out.enterCount = await enter.count();
  if (out.enterCount) { await enter.click().catch(() => undefined); }
  await p.waitForTimeout(8000);
  /* 게스트 진입(서버 익명 계정 생성 2~4초) 대기 */
  for (let i = 0; i < 30; i += 1) {
    const ok = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ok) break;
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); }
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(1500);
  out.home = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160));
  out.version = await p.evaluate(() => document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? null);
  // 예시 일정(성수동) 열기
  const opened = await p.evaluate(() => {
    const el = [...document.querySelectorAll('button, a')].find((b) => /성수동/.test(b.innerText ?? ''));
    if (el) { el.click(); return true; }
    return false;
  });
  await p.waitForTimeout(3000);
  out.opened = opened;
  out.planHeader = await p.evaluate(() => document.querySelector('h1')?.textContent ?? null);
  out.weather = await p.evaluate(() => {
    const el = document.querySelector('[data-testid*="weather"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').slice(0, 140) : null;
  });
  // 지도 탭 열기
  out.mapBtn = await p.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) => /^지도$/.test((b.innerText ?? '').trim()) || (b.getAttribute('aria-label') ?? '').includes('지도'));
    if (el) { el.click(); return el.getAttribute('data-testid') ?? (el.innerText ?? '').trim(); }
    return null;
  });
  await p.waitForTimeout(6000);
  out.map = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope]');
    return {
      active: scope?.getAttribute('data-map-active') ?? document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      scope: Boolean(scope),
      googleCanvas: Boolean(document.querySelector('.gm-style')),
      leaflet: Boolean(document.querySelector('.leaflet-container')),
      text: (scope?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 180),
    };
  });
  out.apiCalls = apiCalls.slice(0, 8);
  out.console = consoleMsgs.slice(0, 8);
  await ctx.close();
} catch (e) {
  out.error = String(e?.message ?? e).slice(0, 300);
} finally {
  await browser.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
