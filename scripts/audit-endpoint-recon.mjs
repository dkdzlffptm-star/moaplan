/**
 * 실작동 끝단 점검 — 1단계 정찰(recon). 라이브에 게스트로 들어가 화면 구조·문구·testid 를 훑는다.
 *   node scripts/audit-endpoint-recon.mjs
 */
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const out = (n) => path.join(ROOT, 'qa-results', n);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  geolocation: { latitude: 37.5665, longitude: 126.978 },
  permissions: ['geolocation', 'clipboard-read', 'clipboard-write'],
  acceptDownloads: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
  } catch {}
});
const page = await ctx.newPage();
const logs = [];
ctx.on('page', (p) => {
  p.on('pageerror', (e) => logs.push('pageerror: ' + String(e).slice(0, 300)));
  p.on('console', (m) => {
    if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 300));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) logs.push(`http ${r.status()} ${r.url().slice(0, 160)}`);
  });
});
const body = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\n{2,}/g, '\n');
const dump = async (name) => {
  await page.screenshot({ path: out(`audit_recon_${name}.png`), timeout: 20000 }).catch(() => {});
  writeFileSync(out(`audit_recon_${name}.txt`), await body());
  console.log(`--- ${name} @ ${page.url()}`);
};

await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 }).catch((e) => console.log('login btn', e.message));
await page.waitForTimeout(4000);
for (let i = 0; i < 6; i += 1) {
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`감사${Date.now().toString().slice(-4)}`);
    await page.getByTestId('profile-handle').fill(`aud${Date.now().toString().slice(-6)}`);
    await page.waitForTimeout(1200);
    await page.getByTestId('profile-save').click().catch(() => {});
    await page.waitForTimeout(2500);
    break;
  }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(1000);
}
await page.waitForTimeout(1500);
await dump('02_home');

// 첫 일정 열기
const planCard = page.locator('[data-testid="home-plan-card"], a[href*="#/p/"]').first();
console.log('PLAN CARDS', await page.locator('a[href*="#/p/"]').count());
if (await planCard.count()) {
  await planCard.click().catch((e) => console.log('plan', e.message));
  await page.waitForTimeout(3000);
  await dump('04_plan');
  // 도구 탭들
  for (const t of ['지도', '준비물', '정산', '포토북', '더보기', '도구']) {
    const btn = page.getByRole('button', { name: new RegExp(t) }).first();
    if (await btn.count()) {
      await btn.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1200);
      await dump(`05_tool_${t}`);
    }
  }
}
writeFileSync(out('audit_recon_logs.json'), JSON.stringify(logs, null, 1));
await browser.close();
console.log('LOGS', JSON.stringify(logs.slice(0, 40), null, 1));
