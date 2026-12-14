/**
 * v23.40 실사용자 탐색 — 390×844 데모로 홈→일정→정산→보관함→공유→마이를 걸으며
 *   · 터치 타깃 32px 미만
 *   · 잘린 글자(스크롤 폭 초과 + nowrap/truncate)
 *   · 화면 밖으로 넘치는 요소
 *   · 첫 화면에서 타임라인이 시작하는 높이(상단 밀집)
 * 를 수집한다. 결과: qa-results/v2340/walk.json + ux/*.png
 *
 *   npm run build:demo && node scripts/_v2340-walk.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2340', 'ux');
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
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));

const SCAN = () => page.evaluate(() => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
  const small = [...document.querySelectorAll('button, a, [role="button"], input, select, textarea, label')]
    .filter((el) => vis(el))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { name: name(el), testid: el.dataset?.testid ?? null, w: Math.round(r.width), h: Math.round(r.height), tag: el.tagName };
    })
    .filter((x) => (x.h < 32 && x.w > 0) || (x.w < 32 && x.h > 0));
  const clipped = [...document.querySelectorAll('span, p, h1, h2, h3, button, div')]
    .filter((el) => vis(el) && el.children.length === 0 && (el.textContent ?? '').trim().length > 1)
    .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible')
    .map((el) => ({ name: name(el), w: el.clientWidth, sw: el.scrollWidth, cls: String(el.className).slice(0, 50) }))
    .slice(0, 12);
  const overflowX = [...document.querySelectorAll('body *')]
    .filter((el) => vis(el))
    .map((el) => { const r = el.getBoundingClientRect(); return { name: name(el), left: Math.round(r.left), right: Math.round(r.right), tag: el.tagName }; })
    .filter((x) => x.right > window.innerWidth + 2 || x.left < -2)
    .slice(0, 8);
  return { small, clipped, overflowX, scrollY: window.scrollY };
});

const steps = [];
const walk = async (label, fn) => {
  try { await fn(); } catch (e) { steps.push({ label, error: String(e).slice(0, 200) }); }
  await page.waitForTimeout(500);
  const data = await SCAN();
  steps.push({ label, ...data });
  await page.screenshot({ path: path.join(OUT, `${String(steps.length).padStart(2, '0')}-${label}.png`) });
  console.log(`${label}: small ${data.small.length} · clipped ${data.clipped.length} · overflowX ${data.overflowX.length}`);
};

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await walk('landing', async () => {});
const enter = page.getByRole('button', { name: /둘러보기/ }).first();
if (await enter.count()) { await enter.click(); await page.waitForTimeout(2200); }
if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click(); await page.waitForTimeout(2600); }
await walk('home', async () => {});
await walk('plan-top', async () => { await page.getByTestId('plan-card').first().click(); await page.waitForTimeout(2200); });
await walk('plan-scrolled', async () => { await page.mouse.wheel(0, 900); await page.waitForTimeout(700); });
const splitTab = page.getByRole('button', { name: /^N빵 정산$/ }).first();
await walk('split', async () => { if (await splitTab.count()) { await splitTab.click(); await page.waitForTimeout(1400); } });
const prepTab = page.getByRole('button', { name: /^준비물$/ }).first();
await walk('prep', async () => { if (await prepTab.count()) { await prepTab.click(); await page.waitForTimeout(1200); } });
await walk('stash', async () => { await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1800); });
await walk('mypage', async () => { await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1600); });
await walk('mypage-bottom', async () => { await page.mouse.wheel(0, 1400); await page.waitForTimeout(800); });
await walk('explore', async () => { await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1800); });
await walk('share-sheet', async () => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.getByTestId('plan-card').first().click();
  await page.waitForTimeout(1800);
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1400);
});

writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify({ at: new Date().toISOString(), errors, steps: steps.filter((s) => !s.error || s.small) }, null, 1));
console.log('\n== 요약 ==');
for (const s of steps) {
  if (s.error) { console.log(`${s.label}: ERROR ${s.error}`); continue; }
  if (s.small?.length) console.log(`${s.label} small: ${s.small.map((x) => `${x.name}(${x.w}×${x.h})`).join(' / ')}`);
  if (s.clipped?.length) console.log(`${s.label} clipped: ${s.clipped.map((x) => `${x.name}(${x.w}<${x.sw})`).join(' / ')}`);
  if (s.overflowX?.length) console.log(`${s.label} overflowX: ${s.overflowX.map((x) => `${x.name}@${x.left}~${x.right}`).join(' / ')}`);
}
console.log('errors', errors);
await browser.close();
await server?.close();
