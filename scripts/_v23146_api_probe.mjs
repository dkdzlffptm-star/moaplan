/**
 * v23.146 외부 API 상태 프로브 — 라이브(Vercel)에서 구글맵 데모 키·Open-Meteo 상태를 확인한다.
 *   node scripts/_v23146_api_probe.mjs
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
  p.on('console', (m) => { const t = m.text(); if (/limit reached|Maps Demo|google|QuotaService/i.test(t)) consoleMsgs.push(t.slice(0, 140)); });
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(2900);
  out.home = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 140));
  // 예시 일정(성수동) 열기
  const opened = await p.evaluate(() => {
    const el = [...document.querySelectorAll('button, a')].find((b) => /성수동/.test(b.innerText ?? ''));
    if (el) { el.click(); return true; }
    return false;
  });
  await p.waitForTimeout(2500);
  out.opened = opened;
  out.planHeader = await p.evaluate(() => document.querySelector('header h1')?.textContent ?? null);
  out.weather = await p.evaluate(() => {
    const el = document.querySelector('[data-testid*="weather"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120) : null;
  });
  // 지도 탭 열기
  const mapBtn = p.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) => /^지도$/.test((b.innerText ?? '').trim()) || (b.getAttribute('aria-label') ?? '').includes('지도'));
    if (el) { el.click(); return el.getAttribute('data-testid') ?? (el.innerText ?? '').trim(); }
    return null;
  });
  out.mapBtn = await mapBtn;
  await p.waitForTimeout(5000);
  out.map = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope]');
    return {
      active: scope?.getAttribute('data-map-active') ?? document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      scope: Boolean(scope),
      googleCanvas: Boolean(document.querySelector('.gm-style')),
      leaflet: Boolean(document.querySelector('.leaflet-container')),
      text: (scope?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160),
    };
  });
  out.console = consoleMsgs.slice(0, 6);
  await ctx.close();
} catch (e) {
  out.error = String(e?.message ?? e).slice(0, 300);
} finally {
  await browser.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
