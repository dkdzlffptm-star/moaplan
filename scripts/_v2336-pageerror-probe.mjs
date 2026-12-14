/**
 * 페이지 오류 재현/억제 실험 — 구글맵 데모 키 한도 소진 시 분리된 컨테이너 예외
 *   A) 현재 빌드 그대로: 오류 발생 여부
 *   B) window 'error' 리스너에서 preventDefault 추가: 오류가 사라지는지
 *   C) window 'unhandledrejection' 리스너가 실제로 등록됐는지 확인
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
  const logs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 90)); });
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
  await page.waitForTimeout(6000);
  const hasHandler = await page.evaluate(() => ({
    hasUnhandled: typeof window.onunhandledrejection !== 'undefined',
  }));
  console.log(`[${label}] pageerrors=${errs.length}`, errs, 'handler', JSON.stringify(hasHandler));
  await ctx.close();
}

await run('A 기본');
await run('B error preventDefault', () => {
  window.addEventListener('error', (event) => {
    const msg = String(event.message || '');
    if (/IntersectionObserver/.test(msg)) event.preventDefault();
  }, true);
});
await browser.close();
if (server) await server.close();
