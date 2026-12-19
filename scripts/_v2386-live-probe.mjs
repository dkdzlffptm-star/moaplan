/**
 * v23.86 라이브 프로브 — 오늘(12/20) 기준 게스트 홈에서 '다가오는' 오사카 일정을 열어 지도 탭 상태 실측.
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch {} });
  const p = await ctx.newPage();
  p.on('console', (m) => { const t = m.text(); if (/Maps|google/i.test(t)) console.log('[console]', t.slice(0, 160)); });
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) { const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]')); if (ready) break; await p.waitForTimeout(600); }
  await p.waitForTimeout(2500);
  token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  for (let i = 0; i < 12; i += 1) {
    const cnt = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cnt > 0) break;
    await p.waitForTimeout(700);
  }
  if ((await p.getByRole('button', { name: /성수동|오사카|제주/ }).count()) === 0) {
    const sample = p.getByRole('button', { name: /^보기$/ }).first();
    if (await sample.count()) { await sample.click().catch(() => undefined); await p.waitForTimeout(2500); await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined); await p.waitForTimeout(1500); }
  }
  const cards = await p.evaluate(() => [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((el) => ({ t: (el.innerText ?? '').replace(/\s+/g, ' ').slice(0, 40), id: el.getAttribute('data-testid') })));
  console.log('cards', JSON.stringify(cards));
  const hero = p.getByTestId('home-hero').first();
  if (await hero.count()) { await hero.click().catch(() => undefined); await p.waitForTimeout(2600); }
  console.log('after hero hash', await p.evaluate(() => location.hash), 'mapTab', await p.getByTestId('plan-subtab-map').count());
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(3000); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').slice(0, 50), h: Math.round(r.height), top: Math.round(r.top) }; };
    return {
      hash: location.hash,
      active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      mapNote: one('map-note'), toggle: one('map-meta-toggle'), limit: one('map-transit-limit'),
      bar: one('map-controls-bar'), googleCanvas: Boolean(document.querySelector('[data-map-scope] .gm-style, [data-map-scope] [aria-label*="지도"]')),
      seg: one('route-map-seg'), fallback: Boolean(document.querySelector('[data-testid="map-fallback-block"]')),
      overlays: document.querySelectorAll('[data-map-scope] [data-testid="map-auto-notice"], [data-map-scope] [data-testid="map-drag-toggle"], [data-map-scope] [data-testid="map-immersive"], [data-map-scope] [data-testid="map-immersive-hint"], [data-map-scope] [data-testid="map-immersive-label"], [data-map-scope] [data-testid="map-route-fallback-notice"]').length,
      bodyHas: (s) => document.body.innerText.includes(s),
    };
  });
  console.log('map info', JSON.stringify(info));
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v2386-probe', 'live-map.png') });
  // meta toggle
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const m2 = await p.evaluate(() => { const el = document.querySelector('[data-testid="map-note"]'); const t = document.querySelector('[data-testid="map-meta-toggle"]'); return { noteH: Math.round(el?.getBoundingClientRect().height ?? 0), toggle: (t?.innerText ?? '').trim(), badges: document.querySelectorAll('[data-testid="map-badges"] button').length }; });
    console.log('meta open', JSON.stringify(m2));
    await p.getByTestId('map-badge-source').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const m3 = await p.evaluate(() => ({ detail: (document.querySelector('[data-testid="map-badge-detail"]')?.innerText ?? '').slice(0, 80), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0) }));
    console.log('source detail', JSON.stringify(m3));
    await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v2386-probe', 'live-map-open.png') });
  }
  // split tab
  const sp = p.getByTestId('plan-subtab-split');
  if (await sp.count()) { await sp.click().catch(() => undefined); await p.waitForTimeout(1500); }
  for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('split-report-connect').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  console.log('split-connect', await p.getByTestId('split-report-connect').count(), JSON.stringify((await p.locator('body').innerText()).match(/정산 리포트[^\n]{0,40}/g)?.slice(0, 3)));
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v2386-probe', 'live-split.png') });
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    console.log('cleanup', res ? res.status : 'error');
  }
  await browser.close().catch(() => undefined);
}
