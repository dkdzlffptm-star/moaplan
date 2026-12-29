/** v23.159 보조 프로브 — 해외 2곳 이상(오사카 예시 일정) 지도 카드 하단: 동선 길찾기 진입 1개(도크 알약) · '지도 앱으로' 줄 0 · 구간 칩 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const SHOT = path.join(ROOT, 'qa-results', 'v23152-probe');
mkdirSync(SHOT, { recursive: true });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const out = {};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: /오사카 2박 3일/ }).first();
  out.cardFound = await card.count();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2500); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
  await p.waitForTimeout(600);
  out.overseasMulti = await p.evaluate(() => {
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), href: el.getAttribute('href') ?? null }; };
    const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
    return {
      cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
      stat: (document.querySelector('[data-testid="route-map-stat"]')?.innerText ?? '').trim(),
      googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
      ext: bx('[data-testid="map-external-directions"]'), extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
      appsRow: bx('[data-testid="map-directions-apps"]'), appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
      segCount: document.querySelectorAll('[data-testid="route-map-seg"]').length, segs: bx('[data-testid="route-map-segments-wrap"]'),
      note: bx('[data-testid="map-note"]'), metaHead: bx('[data-testid="map-meta-head"]'),
      scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(SHOT, 'map-overseas-multi-390.png') });
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 600);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(SHOT, '_v23152_multi_probe.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
