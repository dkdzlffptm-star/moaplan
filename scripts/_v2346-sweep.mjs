/**
 * v23.46 390×844 훑어보기 — 홈·일정 상단·준비물·공유 시트·보관함·마이·탐색.
 * 화면을 눈으로 확인해 이번 회차에 고칠 1~2건을 고르기 위한 탐침이다(검사 아님).
 *
 *   npm run build:demo && node scripts/_v2346-sweep.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2346', 'sweep');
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
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(320);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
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
await p.waitForTimeout(700);
await shot('01-home');

await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click().catch(() => undefined);
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
await p.waitForTimeout(900);
await shot('02-plan-top');
await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
await p.waitForTimeout(900);
await shot('03-checklist');
await p.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
await p.waitForTimeout(700);

await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1200);
await shot('04-stash');
await p.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1400);
await shot('05-explore');
await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1300);
await shot('06-mypage');

console.log('shots →', OUT);
await ctx.close();
await browser.close();
await server?.close();
