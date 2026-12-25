/**
 * v23.126 배지 줄 실측 프로브 — 390/360 에서 배지 4개의 폭·줄 수·행 폭을 잰다(데모·OSM).
 *   node scripts/_v23122-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.waitForTimeout(1200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(700);
    const toggle = p.getByTestId('map-meta-toggle').first();
    if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    const M = await p.evaluate(() => {
      const row = document.querySelector('[data-testid="map-badges"]');
      if (!row) return null;
      const rr = row.getBoundingClientRect();
      const cs = getComputedStyle(row);
      const badges = [...row.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect(); const c = getComputedStyle(b);
        return { text: (b.innerText ?? '').trim(), w: +r.width.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1), top: Math.round(r.top), padL: c.paddingLeft, fs: c.fontSize, track: c.letterSpacing, sw: b.scrollWidth, cw: b.clientWidth };
      });
      const note = document.querySelector('[data-testid="map-note"]');
      const card = note?.parentElement;
      return {
        vw: window.innerWidth, rowW: +rr.width.toFixed(1), rowL: +rr.left.toFixed(1), rowR: +rr.right.toFixed(1), gap: cs.columnGap, rowGap: cs.rowGap,
        notePad: note ? getComputedStyle(note).paddingLeft : null, noteW: note ? +note.getBoundingClientRect().width.toFixed(1) : null,
        cardW: card ? +card.getBoundingClientRect().width.toFixed(1) : null,
        sum: +badges.reduce((a, b) => a + b.w, 0).toFixed(1), badges, rows: [...new Set(badges.map((b) => b.top))].length,
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      };
    });
    console.log(`== ${w}px`, JSON.stringify(M, null, 1));
  }
  await ctx.close();
} catch (e) {
  console.log('ERR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
