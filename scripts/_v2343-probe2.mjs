/**
 * v23.43 탐침 2 — 홈 하단 백업 버튼이 하단 탭에 가리지 않는가 · 페이월 스크롤 끝에서 아코디언이 가리지 않는가.
 *   npm run build:demo && node scripts/_v2343-probe2.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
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
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(700);

await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await p.waitForTimeout(600);
const foot = await p.evaluate(() => {
  const btn = document.querySelector('[data-testid="home-store-footer"]');
  const nav = document.querySelector('nav');
  if (!btn) return null;
  const b = btn.getBoundingClientRect();
  const n = nav?.getBoundingClientRect() ?? null;
  const cx = b.left + b.width / 2;
  const cy = b.top + b.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  return {
    btn: { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) },
    nav: n ? { top: Math.round(n.top) } : null,
    overlapsNav: Boolean(n && b.bottom > n.top),
    hitIsBtn: Boolean(hit && (btn === hit || btn.contains(hit))),
    hitTag: hit?.tagName ?? null,
  };
});
await p.screenshot({ path: path.join(OUT, '04-home-bottom.png') });

await p.evaluate(() => window.scrollTo(0, 0));
await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await p.waitForTimeout(900);
const pay = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  dlg.scrollTop = dlg.scrollHeight;
  return { scrollH: dlg.scrollHeight, clientH: dlg.clientHeight };
});
await p.waitForTimeout(500);
const pay2 = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const acc = dlg?.querySelector('[data-testid="pro-terms-accordion"]');
  const cta = dlg?.querySelector('[data-testid="pro-trial-start"]');
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  const a = r(acc ?? null);
  const c = r(cta ?? null);
  return { acc: a ? { top: Math.round(a.top), bottom: Math.round(a.bottom) } : null, cta: c ? { top: Math.round(c.top) } : null };
});
await p.screenshot({ path: path.join(OUT, '05-paywall-bottom.png') });
writeFileSync(path.join(OUT, 'probe2.json'), JSON.stringify({ foot, pay, pay2 }, null, 1));
console.log(JSON.stringify({ foot, pay, pay2 }, null, 1));
await browser.close();
await server.close();
