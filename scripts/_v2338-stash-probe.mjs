/**
 * 보관함 지도 첫 페인트 미세 탐색 — 지도 카드 안에서 언제 무엇이 그려지는지.
 *   npm run build:demo && node scripts/_v2338-stash-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338', 'probe');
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { samples: [] };
const snap = async (ms) => {
  const s = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    const map = card?.querySelector('[data-map-provider], .mp-leaflet, .leaflet-container');
    const notice = card?.querySelector('[data-testid="map-offline-notice"]');
    const anyNoticeText = (card?.innerText ?? '').match(/불러오는 중|배경은 연결되면/)?.[0] ?? null;
    const pins = card?.querySelectorAll('.mp-pin').length ?? -1;
    const imgs = card?.querySelectorAll('img.leaflet-tile').length ?? -1;
    const bg = map ? getComputedStyle(map).backgroundColor : null;
    return {
      mapTag: map?.getAttribute('data-map-provider') ?? null,
      mapHtmlHead: map ? map.outerHTML.slice(0, 160) : null,
      noticeText: anyNoticeText,
      offlineNotice: Boolean(notice),
      pins,
      tiles: imgs,
      tilesAttr: map?.getAttribute('data-map-tiles') ?? null,
      bg,
      cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
    };
  });
  out.samples.push({ ms, ...s });
};
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1400); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2400); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(120);
  await snap(120);
  await page.waitForTimeout(180);
  await snap(300);
  await page.waitForTimeout(300);
  await snap(600);
  await page.waitForTimeout(600);
  await snap(1200);
  await page.waitForTimeout(1300);
  await snap(2500);
  await page.screenshot({ path: path.join(OUT, 'stash-probe.png') });
} catch (e) {
  out.fatal = String(e?.message ?? e);
} finally {
  writeFileSync(path.join(OUT, 'stash-probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  await browser.close();
  if (server) await server.close();
}
