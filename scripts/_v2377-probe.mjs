/** v23.77 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2377-probe'), { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4174';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

  const home = await p.evaluate(() => {
    const z = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), right: Math.round(el.getBoundingClientRect().right) }; };
    return { cardPollZero: z('plan-card-poll-zero'), cardPeopleZero: z('plan-card-people-zero'), heroPoll: z('hero-poll-badge'), heroPeople: z('hero-people-badge'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('HOME390', JSON.stringify(home));

  /* 지도 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
    await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
  const map = await p.evaluate(() => {
    const one = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; };
    const bar = document.querySelector('[data-testid="map-controls-bar"]');
    const box = bar?.nextElementSibling;
    const br = box?.getBoundingClientRect();
    const afterOf = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el, '::after'); return { top: cs.top, bottom: cs.bottom, left: cs.left, right: cs.right, content: cs.content }; };
    return {
      scope: one('[data-map-scope]'),
      switchRow: one('[data-testid="map-switch-row"]'),
      bar: one('[data-testid="map-controls-bar"]'),
      boxTop: br ? Math.round(br.top) : null, boxH: br ? Math.round(br.height) : null, boxClass: box?.className ?? null,
      hint: one('[data-testid="map-immersive-hint"]'),
      label: one('[data-testid="map-immersive-label"]'),
      imm: one('[data-testid="map-immersive"]'),
      lock: one('[data-testid="map-drag-toggle"]'),
      immAfter: afterOf('[data-testid="map-immersive"]'), lockAfter: afterOf('[data-testid="map-drag-toggle"]'),
      toggle: one('[data-testid="map-meta-toggle"]'),
      more: one('[data-testid="map-note-more"]'),
      limit: one('[data-testid="map-transit-limit"]'),
      note: one('[data-testid="map-note"]'),
      active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('MAP390', JSON.stringify(map, null, 1));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2377-probe/map390.png') });
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const opened = await p.evaluate(() => { const el = document.querySelector('[data-testid="map-meta-toggle"]'); return { toggle: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0) }; });
  console.log('MAP390 OPEN', JSON.stringify(opened));

  /* 마이 → 게스트 시트 → 백업 버튼 클릭 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { try { localStorage.removeItem('moaplan.backup.lastAt'); localStorage.removeItem('moaplan.backup.confirmedAt'); localStorage.removeItem('moaplan.backup.count'); } catch {} });
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return { dlg: false };
    const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step') }; };
    const stepKids = [...steps.children].filter((el) => el.getAttribute('data-step')).map((el) => { const cs = getComputedStyle(el); return { step: el.getAttribute('data-step'), active: el.getAttribute('data-active'), text: (el.innerText ?? '').trim(), bg: cs.backgroundColor, color: cs.color }; });
    const g = document.querySelector('[data-testid="guest-sheet-link-google"]');
    return { dlg: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight }, steps: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(), stepKids, next: b('guest-sheet-next-step'), backup: b('guest-sheet-backup'), google: g ? { bg: getComputedStyle(g).backgroundColor, color: getComputedStyle(g).color, outline: getComputedStyle(g).outlineWidth, outlineColor: getComputedStyle(g).outlineColor, text: (g.innerText ?? '').replace(/\s+/g, ' ').trim() } : null, count: b('guest-sheet-backup-count'), confirmed: b('guest-sheet-backup-confirmed'), last: b('guest-sheet-last-backup'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('SHEET BEFORE', JSON.stringify(await readSheet()));
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    p.getByTestId('guest-sheet-backup').click().catch((e) => console.log('CLICK ERR', String(e).slice(0, 120))),
  ]);
  await p.waitForTimeout(1500);
  console.log('DOWNLOAD', download ? download.suggestedFilename() : 'none');
  console.log('SHEET AFTER', JSON.stringify(await readSheet()));
  console.log('LS', await p.evaluate(() => ({ last: localStorage.getItem('moaplan.backup.lastAt'), conf: localStorage.getItem('moaplan.backup.confirmedAt'), count: localStorage.getItem('moaplan.backup.count') })));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2377-probe/sheet-after.png') });
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
