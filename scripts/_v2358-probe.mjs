/** v23.58 1차 측정 프로브 — 페이월 경계 카드 밀도/가림 · 지도 카드 하단 문구 접기 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2358-probe');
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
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
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 200)));
await enterGuest(p);

for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(900); }
  const m = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || 0;
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), lines: lh ? Math.round(r.height / lh) : null };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky');
    const fb = foot ? foot.getBoundingClientRect() : null;
    const covered = (sel) => {
      const el = document.querySelector(sel);
      if (!el || !fb) return null;
      const r = el.getBoundingClientRect();
      return r.bottom > fb.top + 1;
    };
    return {
      vh: window.innerHeight,
      dlgScroll: dlg ? dlg.scrollHeight : null,
      dialog: box('[role="dialog"]'),
      positioning: box('[data-testid="pro-positioning"]'),
      note: box('[data-testid="pro-free-note"]'),
      option: box('[data-testid="pro-option-team"]'),
      hintCovered: covered('[data-testid="pro-option-team"]'),
      glance: box('[data-testid="pro-compare-glance"]'),
      freeForever: box('[data-testid="pro-free-forever"]'),
      unlocks: box('[data-testid="pro-pass-unlocks"]'),
      baseline: box('[data-testid="pro-free-baseline"]'),
      baselineCovered: covered('[data-testid="pro-free-baseline"]'),
      cta: box('[data-testid="pro-trial-start"]'),
      footTop: fb ? Math.round(fb.top) : null,
      footH: fb ? Math.round(fb.height) : null,
      scrollW: document.documentElement.scrollWidth,
      text: (document.querySelector('[data-testid="pro-compare-glance"]')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300),
    };
  });
  console.log(`PAYWALL ${w}x${h}`, JSON.stringify(m, null, 1));
  await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
}

/* 지도 카드 하단 문구 */
await p.setViewportSize({ width: 390, height: 844 });
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
await p.waitForTimeout(2600);
for (let i = 0; i < 12; i += 1) {
  if (await p.getByTestId('map-note-default').count()) break;
  const openMap = p.getByRole('button', { name: /지도 열기/ });
  if (await openMap.count()) { await openMap.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  await p.evaluate(() => window.scrollBy(0, 400));
  await p.waitForTimeout(320);
}
await p.waitForTimeout(1200);
const readNote = () =>
  p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { h: Math.round(r.height), w: Math.round(r.width), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 160) };
    };
    return {
      note: box('[data-testid="map-note"]'),
      line: box('[data-testid="map-note-default-line"]'),
      more: box('[data-testid="map-note-more"]'),
      detail: box('[data-testid="map-note-detail"]'),
      badge: box('[data-testid="map-badges"]'),
      fallbackNotice: box('[data-testid="map-route-fallback-notice"]'),
      expand: document.querySelector('[data-testid="map-note-more"]')?.getAttribute('aria-expanded') ?? null,
    };
  });
console.log('NOTE closed', JSON.stringify(await readNote(), null, 1));
await p.screenshot({ path: path.join(OUT, 'note-closed.png') });
if (await p.getByTestId('map-note-more').count()) {
  await p.getByTestId('map-note-more').click().catch(() => undefined);
  await p.waitForTimeout(500);
  console.log('NOTE open', JSON.stringify(await readNote(), null, 1));
  await p.screenshot({ path: path.join(OUT, 'note-open.png') });
}
console.log('pageerrors', errors);
await browser.close();
if (server) await server.close();
