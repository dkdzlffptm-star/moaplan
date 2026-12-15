/**
 * v23.46 탐침 — 바꾸기 전/후 실측(390×844).
 * ① 페이월: 소개 문단 줄 수 · 무료 한도 줄 수 · 옵션 카드 힌트가 고정 CTA 에 가리는지(겹침 px)
 * ② 정산 탭: 타임라인을 내려 본 뒤 탭 전환 → window.scrollY 와 상단 '지출 현황' 카드 위치
 * ③ 지도: 기본 지도에서 1번 핀(.mp-pin)과 스위처 pill 의 겹침 · 핀 최소 간격
 *
 *   npm run build:demo && node scripts/_v2346-probe.mjs before
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] ?? 'before';
const OUT = path.join(ROOT, 'qa-results', 'v2346', TAG);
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
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', '');
    localStorage.setItem('moaplan:tour:optout', '1');
  } catch {
    /* ignore */
  }
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await p.waitForTimeout(1400);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => undefined);
  await p.waitForTimeout(2200);
}
await p.waitForTimeout(800);

const linesOf = `(el) => { if (!el) return null; const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5; return Math.round(el.getBoundingClientRect().height / lh); }`;
const rectOf = `(sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) }; }`;

const out = { at: new Date().toISOString(), tag: TAG };

/* ① 페이월 */
await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1000);
await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await p.waitForTimeout(1100);
out.paywall = await p.evaluate(({ linesSrc, rectSrc }) => {
  const lines = eval(linesSrc);
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const q = (sel) => dlg.querySelector(sel);
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) };
  };
  const pos = q('[data-testid="pro-positioning"]');
  const basis = q('[data-testid="pro-free-basis"]');
  const hint = q('[data-testid="pro-option-team"] p.text-brand-700') ?? q('[data-testid="pro-option-team"]');
  const ctaBox = q('[data-testid="pro-trial-start"]')?.closest('div.sticky') ?? q('[data-testid="pro-trial-start"]')?.parentElement;
  const hb = box(hint);
  const cb = box(ctaBox);
  return {
    positioning: { lines: lines(pos), text: (pos?.innerText ?? '').replace(/\n/g, ' ') },
    basis: { lines: lines(basis), text: (basis?.innerText ?? '').replace(/\n/g, ' ') },
    hint: hb,
    hintText: (hint?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    ctaBar: cb,
    overlapPx: hb && cb ? Math.max(0, hb.bottom - cb.top) : null,
    dlgScrollH: dlg.scrollHeight,
    dlgClientH: dlg.clientHeight,
  };
}, { linesSrc: linesOf, rectSrc: rectOf });
await p.screenshot({ path: path.join(OUT, '01-paywall.png') });
await p.screenshot({ path: path.join(OUT, '01b-paywall-bottom.png'), clip: { x: 0, y: 520, width: 390, height: 324 } });

/* ② 정산 탭 스크롤 */
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(500);
await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(900);
await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
await p.waitForTimeout(900);
// 타임라인을 충분히 내려 본다(정산 탭을 눌렀을 때 스크롤이 남는 상황 재현).
await p.evaluate(() => window.scrollTo(0, 1400));
await p.waitForTimeout(700);
const scrolledY = await p.evaluate(() => Math.round(window.scrollY));
await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
await p.waitForTimeout(900);
out.splitTab = await p.evaluate((rectSrc) => {
  const rect = eval(rectSrc);
  const header = document.querySelector('header');
  return {
    scrollY: Math.round(window.scrollY),
    header: rect('header'),
    budgetCard: rect('[data-testid="split-budget-edit"]'),
    bodyTopText: (document.querySelector('main')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120),
    headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
  };
}, rectOf);
out.splitTab.scrolledYBefore = scrolledY;
await p.screenshot({ path: path.join(OUT, '02-split-top.png') });

/* ③ 지도 — 기본 지도에서 핀과 스위처 겹침 */
await p.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
await p.waitForTimeout(800);
await p.evaluate(() => window.scrollTo(0, 700));
await p.waitForTimeout(500);
// 지도가 접혀 있으면 펼친다.
const collapse = p.getByRole('button', { name: /지도 열기/ });
if (await collapse.count()) {
  await collapse.first().click().catch(() => undefined);
  await p.waitForTimeout(1600);
}
const basicTab = p.getByTestId('map-provider-basic');
if (await basicTab.count()) {
  await basicTab.click().catch(() => undefined);
  await p.waitForTimeout(1800);
}
out.map = await p.evaluate(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width) };
  };
  const sw = document.querySelector('[data-testid="map-provider-switch"]') ?? document.querySelector('[data-testid="map-auto-notice"]');
  const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), ...box(el) };
  });
  let minGap = null;
  for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
    const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
    if (minGap === null || d < minGap) minGap = d;
  }
  const sb = box(sw);
  const covered = sb ? pins.filter((pin) => pin.left < sb.right && pin.right > sb.left && pin.top < sb.bottom && pin.bottom > sb.top) : [];
  return {
    switcher: sb,
    switcherText: (sw?.textContent ?? '').replace(/\s+/g, ' ').trim() || null,
    pins: pins.map((pin) => ({ text: pin.text, top: pin.top, left: pin.left, bottom: pin.bottom, right: pin.right })),
    pinCount: pins.length,
    minGap,
    coveredPins: covered.map((pin) => pin.text),
    mapH: (document.querySelector('[data-map-scope]')?.querySelector('.leaflet-container') ?? document.querySelector('.leaflet-container'))?.getBoundingClientRect().height ?? null,
  };
});
await p.screenshot({ path: path.join(OUT, '03-map.png') });

out.errors = errors;
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await ctx.close();
await browser.close();
await server?.close();
