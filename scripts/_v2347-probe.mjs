import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2347', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { localStorage.setItem('moaplan.profile.skip','1'); localStorage.setItem('moaplan.guide.v1',''); localStorage.setItem('moaplan:tour:optout','1'); });
const p = await ctx.newPage();
const shot = async (n) => { await p.evaluate(() => document.fonts.ready).catch(()=>{}); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `${n}.png`) }); };

/* 로그인 화면 (게스트 진입 전) */
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.getByRole('button', { name: /로그아웃|내 정보|마이/ }).first().click().catch(()=>{});
await shot('00-login-guess');

const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await shot('01-login');
  await enter.click(); await p.waitForTimeout(1500);
}
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
await p.waitForTimeout(700);
await shot('02-home');

/* 페이월 */
await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(()=>{});
await p.waitForTimeout(1000);
await shot('03-paywall-collapsed');
const info = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const q = (s) => dlg.querySelector(s);
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
  const det = q('[data-testid="pro-compare-toggle"]');
  return {
    open: det?.hasAttribute('open') ?? null,
    summary: (q('[data-testid="pro-compare-summary"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    card: box(q('[data-testid="pro-option-team"]')),
    hint: box(q('[data-testid="pro-option-team"] p.text-brand-700')),
    baseline: box(q('[data-testid="pro-free-baseline"]')),
    cta: box(q('[data-testid="pro-trial-start"]')),
    summaryBox: box(q('[data-testid="pro-compare-summary"]')),
    money: (dlg.innerText.match(/3,900원/g) ?? []).length,
    moneyAll: ((dlg.textContent ?? '').match(/3,900원/g) ?? []).length,
  };
});
console.log('paywall collapsed', JSON.stringify(info));
await p.getByTestId('pro-compare-summary').click().catch(()=>{});
await p.waitForTimeout(500);
await shot('04-paywall-expanded');
const open2 = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const det = dlg?.querySelector('[data-testid="pro-compare-toggle"]');
  const rows = det ? [...det.querySelectorAll('div.grid-cols-\\[1\\.25fr_1fr_1fr\\]')].length : 0;
  return { open: det?.hasAttribute('open') ?? null, rows, text: (det?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120) };
});
console.log('paywall expanded', JSON.stringify(open2));
await p.keyboard.press('Escape');
await p.waitForTimeout(400);

/* 마이 배너 접힘/펼침 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1400);
const me = await p.evaluate(() => {
  const b = document.querySelector('[data-testid="guest-save-warning"]');
  const t = document.querySelector('[data-testid="guest-warning-toggle"]');
  const info = document.querySelector('main section.card');
  return {
    bannerH: b ? Math.round(b.getBoundingClientRect().height) : null,
    bannerBottom: b ? Math.round(b.getBoundingClientRect().bottom) : null,
    toggleH: t ? Math.round(t.getBoundingClientRect().height) : null,
    infoTop: info ? Math.round(info.getBoundingClientRect().top) : null,
    bodyShown: Boolean(document.querySelector('[data-testid="guest-warning-body"]')),
  };
});
console.log('me collapsed', JSON.stringify(me));
await shot('05-me-collapsed');
await p.getByTestId('guest-warning-toggle').click().catch(()=>{});
await p.waitForTimeout(400);
const me2 = await p.evaluate(() => ({
  bannerH: Math.round(document.querySelector('[data-testid="guest-save-warning"]').getBoundingClientRect().height),
  bodyShown: Boolean(document.querySelector('[data-testid="guest-warning-body"]')),
  demoNote: (document.querySelector('[data-testid="guest-link-demo-note"]')?.textContent ?? '').trim(),
}));
console.log('me expanded', JSON.stringify(me2));
await shot('06-me-expanded');

/* 지도 스위치 선택 상태 */
await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(900);
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click().catch(()=>{});
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(()=>{});
await p.waitForTimeout(900);
for (let i = 0; i < 8; i += 1) {
  if (await p.getByTestId('map-provider-switch').count()) break;
  const open = p.getByRole('button', { name: /지도 열기/ });
  if (await open.count()) { await open.first().click().catch(()=>{}); await p.waitForTimeout(1200); }
  await p.evaluate(() => window.scrollBy(0, 420));
  await p.waitForTimeout(500);
}
if (await p.getByTestId('map-provider-switch').count()) {
  await p.getByTestId('map-provider-switch').scrollIntoViewIfNeeded().catch(()=>{});
  await p.waitForTimeout(600);
}
const sw = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="map-provider-switch"]');
  if (!el) return null;
  const btns = [...el.querySelectorAll('button')].map((b) => {
    const cs = getComputedStyle(b);
    return { label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed'), bg: cs.backgroundColor, color: cs.color, ring: cs.boxShadow !== 'none' };
  });
  const r = el.getBoundingClientRect();
  return { btns, h: Math.round(r.height), w: Math.round(r.width), bg: getComputedStyle(el).backgroundColor };
});
console.log('switch', JSON.stringify(sw));
await shot('07-map-switch');
await browser.close();
await server?.close();
