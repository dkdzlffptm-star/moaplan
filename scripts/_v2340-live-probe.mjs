/**
 * v23.40 라이브 탐침 — ① 마이페이지 게스트 배너 CTA 가 실제로 무엇을 하는가 (Vercel 라이브, 390×844).
 *   게스트 1개 생성 → 배너 CTA 클릭 → 결과(토스트/이동 URL) 기록 → delete_my_account 204.
 *
 *   node scripts/_v2340-live-probe.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { deleteBrowserGuests } from './lib/browser-guest-cleanup.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2340', 'probe-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { at: new Date().toISOString(), base: BASE };
const shots = [];
const shot = async (name, p = page) => { await p.waitForTimeout(300); const f = path.join(OUT, `${name}.png`); await p.screenshot({ path: f }); shots.push(f); };

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
out.login = await page.evaluate(() => [...document.querySelectorAll('button')]
  .filter((b) => b.dataset.providerReady !== undefined)
  .map((b) => ({ text: (b.textContent ?? '').trim(), ready: b.dataset.providerReady })));
out.version = await page.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
await shot('01-login');

/* 게스트 시작 */
const enter = page.getByRole('button', { name: /둘러보기/ }).first();
await enter.click();
await page.waitForTimeout(2600);
if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click(); await page.waitForTimeout(2800); }
out.home = await page.getByTestId('home-new-plan').count() > 0;

/* 마이페이지 배너 */
await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
out.banner = await page.evaluate(() => {
  const cta = document.querySelector('[data-testid="guest-link-google"]');
  return {
    cta: cta ? (cta.textContent ?? '').trim() : null,
    disabled: cta ? cta.disabled : null,
    h: cta ? Math.round(cta.getBoundingClientRect().height) : null,
    banner: document.querySelector('[data-testid="guest-save-warning"]')?.innerText?.replace(/\s+/g, ' ') ?? null,
  };
});
await shot('02-mypage-banner');

/* CTA 클릭 — OAuth 로 이동하는가, 토스트로 막히는가 */
const before = page.url();
const toastBefore = await page.evaluate(() => document.querySelector('[role="status"]')?.textContent?.trim() ?? null);
await page.getByTestId('guest-link-google').click({ timeout: 8000 }).catch((e) => { out.clickError = String(e).slice(0, 200); });
await page.waitForTimeout(3500);
const after = page.url();
out.afterClick = {
  before,
  after,
  moved: before !== after,
  toast: await page.evaluate(() => document.querySelector('[role="status"]')?.textContent?.trim() ?? null),
  toastBefore,
  bodyHead: (await page.evaluate(() => document.body.innerText.slice(0, 240))).replace(/\s+/g, ' '),
};
await shot('03-after-cta');
/* OAuth 로 나갔다면 돌아와서 정리 */
if (!after.includes('moaplan-app.vercel.app')) {
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(1500);
}
out.afterReturn = await page.evaluate(() => ({ body: document.body.innerText.slice(0, 200).replace(/\s+/g, ' ') }));

/* 게스트 정리 — 앱 세션 토큰으로 delete_my_account */
const envFile = Object.fromEntries(readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n').filter((l) => l.includes('=') && !l.trim().startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
out.cleanup = await deleteBrowserGuests([page], { url: envFile.VITE_SUPABASE_URL, key: envFile.VITE_SUPABASE_ANON_KEY });
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ ...out, shots }, null, 1));
console.log(JSON.stringify(out, null, 1));
await ctx.close();
await browser.close();
