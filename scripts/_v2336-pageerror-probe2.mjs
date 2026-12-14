/**
 * 구글맵 폴백 예외가 '언제' 나는지 + preventDefault 가 먹는지 확인
 * 시나리오: 일정 열기 → 준비물 탭 → 일정 탭 → 공유 시트 → 닫기
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function run(label, initExtra) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  if (initExtra) await ctx.addInitScript(initExtra);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`${new Date().toISOString().slice(11, 19)} ${String(e).slice(0, 80)}`));
  const mark = (s) => errs.push(`-- ${s} (${errs.length})`);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 10; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2500); }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500);
  await mark('plan open');
  await page.getByRole('button', { name: /준비물/ }).last().click();
  await page.waitForTimeout(1800);
  await mark('checklist');
  await page.getByRole('button', { name: /^일정/ }).last().click().catch(() => undefined);
  await page.waitForTimeout(1800);
  await mark('back to timeline');
  await page.getByTestId('plan-share').first().click().catch(() => undefined);
  await page.waitForTimeout(1500);
  await mark('share open');
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click().catch(() => undefined);
  await page.waitForTimeout(1500);
  await mark('share close');
  console.log(`[${label}]`, errs.join(' | '));
  await ctx.close();
}

await run('A 기본');
await run('B 외부 unhandledrejection preventDefault', () => {
  window.addEventListener('unhandledrejection', (e) => { e.preventDefault(); }, true);
  window.addEventListener('error', (e) => { e.preventDefault(); }, true);
});
await browser.close();
if (server) await server.close();
