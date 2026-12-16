/** v23.51 ③ 상단 컨트롤 밀도 실측 — 390×844 데모에서 header 2번째 줄의 실제 좌표를 잰다. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2351-probe');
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
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
  } catch {}
});
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
const card = p.getByTestId('home-hero');
if (await card.count()) { await card.click(); await p.waitForTimeout(1800); }
const geo = await p.evaluate(() => {
  const row = document.querySelector('[data-plan-destination]');
  if (!row) return { error: 'no row' };
  const r = row.getBoundingClientRect();
  const kids = [...row.children].map((el) => {
    const b = el.getBoundingClientRect();
    return { tag: el.tagName, text: (el.textContent ?? '').trim().slice(0, 24), x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height), y: Math.round(b.y) };
  });
  const inner = [...row.querySelectorAll('button,label,[role=switch]')].map((el) => {
    const b = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').trim().slice(0, 16), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  });
  return { row: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, kids, inner, vw: window.innerWidth, scrollW: document.documentElement.scrollWidth };
});
console.log(JSON.stringify(geo, null, 1));
await p.screenshot({ path: path.join(OUT, 'header-390.png') });
await p.evaluate(() => window.scrollTo(0, 400));
await p.waitForTimeout(300);
await p.screenshot({ path: path.join(OUT, 'header-390-scrolled.png') });
await browser.close();
if (server) await server.close();
