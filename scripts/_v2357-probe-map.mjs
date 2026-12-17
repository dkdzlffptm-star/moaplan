/**
 * v23.57 ① 지도 전환 탭 ↔ 실제 지도 일치 실측 (데모, 390×844)
 *   1) 국내 일정(성수동) 지도 — 탭 3개(기본·구글·카카오) · 기본 지도 활성 · data-map-drawn='basic'
 *   2) '구글맵' 탭을 누른 뒤 — 구글맵 스크립트가 실패(키 리퍼러 제한)하면 실제 지도는 기본(OSM)
 *      → 탭 활성도 '기본 지도'로 돌아오고 '구글맵' 탭에는 '대체' 표시(data-map-tab-state="fallback")
 *   3) 360px 가로 넘침 0
 *
 *   npm run build:demo && node scripts/_v2357-probe-map.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2357-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = { at: new Date().toISOString() };
const readSwitch = (p) =>
  p.evaluate(() => {
    const sw = document.querySelector('[data-testid="map-provider-switch"]');
    const host = document.querySelector('[data-map-scope][data-map-active]');
    if (!sw) return null;
    const tabs = [...sw.querySelectorAll('button')].map((b) => {
      const r = b.getBoundingClientRect();
      return {
        label: (b.textContent ?? '').replace(/\s+/g, ' ').trim(),
        pressed: b.getAttribute('aria-pressed'),
        state: b.getAttribute('data-map-tab-state'),
        aria: b.getAttribute('aria-label'),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    return {
      drawn: sw.getAttribute('data-map-drawn'),
      substituted: sw.getAttribute('data-map-substituted'),
      mapActive: host?.getAttribute('data-map-active') ?? null,
      tabs,
      switchW: Math.round(sw.getBoundingClientRect().width),
      fallbackNotice: document.querySelectorAll('[data-testid="map-route-fallback-notice"]').length,
      fallbackWhy: (document.querySelector('[data-testid="map-route-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2600);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-provider-switch').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1500);
  out.initial = await readSwitch(p);
  await p.getByTestId('map-provider-switch').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, 'map-switch-basic.png') });

  /* 구글맵 탭 → 스크립트 실패 시 실제 지도는 OSM, 탭도 기본 지도 활성 + '대체' */
  if (await p.getByTestId('map-provider-google').count()) {
    await p.getByTestId('map-provider-google').click().catch(() => undefined);
    for (let i = 0; i < 24; i += 1) {
      await p.waitForTimeout(700);
      const s = await readSwitch(p);
      if (s && s.substituted === '1') break;
      if (s && s.mapActive === 'google' && s.drawn === 'google') break;
    }
    out.afterGoogleClick = await readSwitch(p);
    await p.getByTestId('map-provider-switch').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, 'map-switch-after-google.png') });
  }

  /* 360px */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(900);
  out.at360 = await readSwitch(p);
  await p.screenshot({ path: path.join(OUT, 'map-switch-360.png') });
  out.errors = errors.slice(0, 4);
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(OUT, 'map-probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const line = (s) =>
  s
    ? `drawn=${s.drawn} substituted=${s.substituted} mapActive=${s.mapActive} switchW=${s.switchW} 넘침=${s.scrollW} 폴백배지=${s.fallbackNotice}\n  ` +
      s.tabs.map((t) => `${t.label}[${t.state}/${t.pressed}]`).join(' · ')
    : '없음';
console.log('초기:', line(out.initial));
console.log('구글맵 클릭 뒤:', line(out.afterGoogleClick));
console.log('360:', line(out.at360));
if (out.initial?.tabs) console.log('탭 aria:', out.initial.tabs.map((t) => t.aria).join(' | '));
if (out.afterGoogleClick?.tabs) console.log('대체 탭 aria:', out.afterGoogleClick.tabs.map((t) => t.aria).join(' | '));
console.log('error', out.error ?? '', out.errors ?? '');
