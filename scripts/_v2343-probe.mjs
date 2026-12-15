/**
 * v23.43 탐침 — 홈(인사말·배너·하단 백업 줄)·페이월(헤드라인·카드·CTA·고지)·마이 배너 실측.
 *   npm run build:demo && node scripts/_v2343-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2343', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', '');
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(800);

const home = await p.evaluate(() => {
  const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), bottom: Math.round(r.bottom) }; };
  const h1 = document.querySelector('main h1');
  const lines = (el) => {
    if (!el) return null;
    const range = document.createRange();
    range.selectNodeContents(el);
    const rs = [...range.getClientRects()].filter((r) => r.height > 4);
    const tops = [...new Set(rs.map((r) => Math.round(r.top)))];
    return tops.length;
  };
  const footer = document.querySelector('[data-testid="home-store-footer"]');
  const note = document.querySelector('[data-testid="home-store-note"]');
  return {
    greeting: h1?.textContent?.trim() ?? null,
    greetingLines: lines(h1),
    greetingH: rect('main h1'),
    note: note?.textContent?.trim() ?? null,
    noteText: note ? { w: note.clientWidth, scroll: note.scrollWidth, trunc: note.scrollWidth > note.clientWidth + 1 } : null,
    guide: rect('[data-testid="start-guide"]'),
    firstCard: rect('[data-testid="home-hero"]') ?? rect('[data-testid="plan-card"]'),
    footer: footer ? { text: footer.textContent?.trim(), ...rect('[data-testid="home-store-footer"]'), tag: footer.tagName } : null,
    homeText: document.querySelector('main')?.innerText?.slice(0, 900) ?? null,
  };
});
await p.screenshot({ path: path.join(OUT, '01-home.png') });

/* 페이월 */
await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await p.waitForTimeout(900);
const pay = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const q = (sel) => dlg.querySelector(sel);
  const txt = (sel) => q(sel)?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
  const cta = q('[data-testid="pro-trial-start"]');
  const note = q('[data-testid="pro-beta-note"]');
  const option = q('[data-testid="pro-option-team"]');
  const leaves = [...dlg.querySelectorAll('*')]
    .filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? ''))
    .filter((el) => !el.closest('details:not([open])'))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < 830 && r.bottom > 0; })
    .map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '));
  const r = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
  return {
    headline: dlg.querySelector('h2')?.textContent?.trim() ?? null,
    headlineLines: (() => { const el = dlg.querySelector('h2'); if (!el) return null; const range = document.createRange(); range.selectNodeContents(el); return [...new Set([...range.getClientRects()].filter((x) => x.height > 4).map((x) => Math.round(x.top)))].length; })(),
    positioning: txt('[data-testid="pro-positioning"]'),
    card: option?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    cta: cta?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    ctaH: cta ? Math.round(cta.getBoundingClientRect().height) : null,
    note: note?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    noteTop: r(note),
    ctaTop: r(cta),
    visibleBeta: leaves.length,
    betaLines: [...new Set(leaves)],
    moneyOnScreen: (dlg.innerText.match(/3,900원|3,900/g) ?? []).length,
  };
});
await p.screenshot({ path: path.join(OUT, '02-paywall.png') });
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(500);

/* 마이 — 게스트 노란 배너 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1400);
const me = await p.evaluate(() => ({
  warn: document.querySelector('[data-testid="guest-save-warning"]')?.innerText?.trim().replace(/\s+/g, ' ') ?? null,
  version: [...document.querySelectorAll('*')].map((e) => e.textContent ?? '').find((s) => /^0\.8\.\d+ \(v23\.\d+\)$/.test(s.trim())) ?? null,
}));
await p.screenshot({ path: path.join(OUT, '03-mypage.png') });

const out = { home, pay, me, errors };
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
await server.close();
