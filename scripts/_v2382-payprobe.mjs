/** v23.81 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2382-probe'), { recursive: true });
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
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
  await enterGuest(p);

  /* ① 홈 — 0 상태 힌트 12px, overflow */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; };
      return { cards: [...document.querySelectorAll('[data-testid="plan-card"]')].map((el) => ({ title: el.querySelector('h3')?.innerText ?? '', h: Math.round(el.getBoundingClientRect().height), zero: [...el.querySelectorAll('[data-testid$="-zero"]')].map((z) => { const r = z.getBoundingClientRect(); const cs = getComputedStyle(z); return { text: (z.innerText ?? '').trim(), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; }) })), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`HOME${w}`, JSON.stringify(home));
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 지도 — 펼침 높이 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const closed = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { h: Math.round(r.height), top: Math.round(r.top), scrollW: document.documentElement.scrollWidth };
    });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const open = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), lines: Math.round(r.height / (parseFloat(cs.lineHeight) || 16)) }; };
      return { note: one('map-note'), line: one('map-note-default-line'), detail: one('map-note-detail'), limit: one('map-transit-limit'), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ t: Math.round(b.getBoundingClientRect().top), w: Math.round(b.getBoundingClientRect().width), text: (b.innerText || '').trim() })), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`MAP${w}`, JSON.stringify({ closed, open }));
    if (w === 390) await p.screenshot({ path: path.join(ROOT, 'qa-results/v2382-probe/map-open390.png') });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(300);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 정산 탭 — tint·basis */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const osaka = p.getByRole('button', { name: /오사카/ }).first();
  if (await osaka.count()) { await osaka.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) { await splitTab.click().catch(() => undefined); await p.waitForTimeout(1500); }
  await p.evaluate(() => document.querySelector('[data-testid="split-report-connect"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(500);
  const split = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), innerFs: el.querySelector('span') ? parseFloat(getComputedStyle(el.querySelector('span')).fontSize) : null }; };
    return { connect: one('split-report-connect'), basis: one('split-pass-basis'), compare: one('split-pass-compare'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('SPLIT390', JSON.stringify(split));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2382-probe/split390.png') });

  /* ④ 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: "networkidle" }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (const [w,h] of [[390,844],[360,800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(300);
    const pay = await p.evaluate(() => {
      const card = document.querySelector("[data-testid=pro-compare-glance]");
      const kids = card ? [...card.children].map((c) => ({ id: c.getAttribute("data-testid"), h: Math.round(c.getBoundingClientRect().height), text: (c.innerText||"").replace(/\s+/g," ").slice(0,40) })) : [];
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
      const ex = document.querySelector("[data-testid=pro-pass-example]");
      const exKids = ex ? [...ex.children].map((c) => ({ id: c.getAttribute("data-testid"), h: Math.round(c.getBoundingClientRect().height), text: (c.innerText||"").replace(/\s+/g," ").slice(0,40) })) : [];
      const foot = document.querySelector("[role=dialog] .sticky");
      return { card: one("pro-compare-glance"), kids, exKids, ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null, dlgH: Math.round(document.querySelector("[role=dialog]").getBoundingClientRect().height), scrollTop: document.querySelector("[role=dialog]").scrollTop };
    });
    console.log("PAY"+w, JSON.stringify(pay));
    if (w===390) await p.screenshot({ path: path.join(ROOT, "qa-results/v2382-probe/pay390.png") });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press("Escape").catch(() => undefined);
  await p.waitForTimeout(400);
  /* ⑤ 게스트 시트 (데모) — 높이/스크롤 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const sheet = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize) }; };
      return { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, path: one('guest-sheet-backup-path'), steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), loginNote: one('guest-sheet-login-note'), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`SHEET${w}`, JSON.stringify(sheet));
  }
  if (true) await p.screenshot({ path: path.join(ROOT, 'qa-results/v2382-probe/guest-sheet.png') });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTestId('guest-sheet-backup').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const after = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const next = document.querySelector('[data-testid="guest-sheet-next-step"]');
    return { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, next: next ? (next.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fs: next ? parseFloat(getComputedStyle(next).fontSize) : null };
  });
  console.log('SHEET_AFTER390', JSON.stringify(after));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2382-probe/guest-sheet-after.png') });

} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
