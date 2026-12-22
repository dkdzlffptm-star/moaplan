/** v23.110 사전 실측 — ① 페이월 하단 노란 알약(360/390) · ②③ 지도 폴백 상자/펼침 배지 중복·이유 자리 (demo, google 차단) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
{
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', ...deps].filter((d) => existsSync(d));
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
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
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
  /* A. 페이월 하단 노란 알약 */
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxA.addInitScript(initScript);
  const pa = await ctxA.newPage();
  await enterGuest(pa);
  await pa.waitForTimeout(1200);
  await pa.getByText(/팀 패스/).first().click().catch(() => undefined);
  await pa.waitForTimeout(1300);
  await pa.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click();
  });
  await pa.waitForTimeout(400);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pa.setViewportSize({ width: w, height: h });
    await pa.waitForTimeout(450);
    await pa.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
    await pa.waitForTimeout(400);
    const out = await pa.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), lh: cs.lineHeight };
      };
      const row = one('pro-cta-note-row');
      const chip = one('pro-cta-beta-chip');
      const note = one('pro-beta-note');
      const dlg = document.querySelector('[role="dialog"]');
      const cs = dlg ? getComputedStyle(dlg) : null;
      return { row, chip, note, dlgW: dlg ? Math.round(dlg.getBoundingClientRect().width) : null, dlgPad: cs ? `${cs.paddingLeft}/${cs.paddingRight}` : null, scrollW: document.documentElement.scrollWidth,
        sameRow: chip && note ? Math.abs((chip.t + chip.b) / 2 - (note.t + note.b) / 2) <= 4 : null,
      };
    });
    console.log(`\n== paywall ${w} ==`);
    console.log(JSON.stringify(out, null, 1));
    await pa.screenshot({ path: `qa-results/_v23109_probe_paywall_${w}.png` });
  }
  await ctxA.close();

  /* B. 지도 */
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxB.addInitScript(initScript);
  await ctxB.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const pb = await ctxB.newPage();
  await enterGuest(pb);
  await pb.waitForTimeout(1500);
  await pb.getByTestId('home-hero').first().click().catch(() => undefined);
  await pb.waitForTimeout(2400);
  const mapTab = pb.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await pb.waitForTimeout(1200); }
  for (let i = 0; i < 10; i += 1) {
    if (await pb.getByTestId('map-note').count()) break;
    const ob = pb.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await pb.waitForTimeout(800); }
    await pb.evaluate(() => window.scrollBy(0, 320));
    await pb.waitForTimeout(300);
  }
  await pb.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await pb.waitForTimeout(900);
  const readMap = () => pb.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
    };
    const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width) }; });
    const block = document.querySelector('[data-testid="map-fallback-block"]');
    const notice = document.querySelector('[data-testid="map-route-fallback-notice"]');
    const toggle = document.querySelector('[data-testid="map-meta-toggle"]');
    const source = document.querySelector('[data-testid="map-source-badge"]');
    const slack = block && notice && toggle && source ? Math.round(toggle.getBoundingClientRect().left - notice.getBoundingClientRect().right) : null;
    return {
      note: one('map-note'), block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
      detail: one('map-badge-detail'), sourceCount: [...document.querySelectorAll('[data-testid="map-note"] *')].filter((el) => el.children.length === 0 && /OSM|OpenStreetMap/.test(el.textContent ?? '')).map((el) => (el.textContent ?? '').trim()),
      badges, slack, body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await pb.setViewportSize({ width: w, height: h });
    await pb.waitForTimeout(500);
    console.log(`\n== map full ${w} collapsed ==`);
    console.log(JSON.stringify(await readMap()));
    await pb.screenshot({ path: `qa-results/_v23109_probe_map_${w}.png` });
    await pb.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await pb.waitForTimeout(450);
    await pb.getByTestId('map-badge-source').click().catch(() => undefined);
    await pb.waitForTimeout(400);
    console.log(`\n== map full ${w} expanded ==`);
    console.log(JSON.stringify(await readMap()));
    await pb.screenshot({ path: `qa-results/_v23109_probe_map_open_${w}.png` });
    // close
    await pb.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await pb.waitForTimeout(350);
  }
  await ctxB.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
