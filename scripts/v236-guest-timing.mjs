/**
 * 첫 방문 둘러보gi 진입 시간 측정 — 로그인 화면 → 홈(하단 탭)까지 걸리는 시간과 단계별 네트워크.
 *   node scripts/v236-guest-timing.mjs
 */
import { chromium, devices } from 'playwright';

const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'ko-KR' });
const page = await context.newPage();
const net = [];
page.on('request', (r) => {
  const u = r.url();
  if (/supabase|auth\/v1|rest\/v1/.test(u)) net.push({ phase: 'req', t: Date.now(), method: r.method(), url: u.slice(0, 140) });
});
page.on('response', (r) => {
  const u = r.url();
  if (/supabase|auth\/v1|rest\/v1/.test(u)) net.push({ phase: 'res', t: Date.now(), status: r.status(), url: u.slice(0, 140) });
});
await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
const t0 = Date.now();
await page.getByRole('button', { name: /둘러보기/ }).first().click();
try {
  await page.getByText('내 일정', { exact: true }).first().waitFor({ timeout: 30000 });
} catch {
  console.log('홈 진입 실패(30초)');
}
const elapsed = Date.now() - t0;
console.log(`로그인 화면 → 홈: ${elapsed}ms`);
const base = net[0]?.t ?? t0;
for (const n of net) console.log(`${String(n.t - base).padStart(6)}ms ${n.phase} ${n.status ?? n.method} ${n.url}`);
await page.screenshot({ path: '/workspace/work/moaplan/v236_live_02b_home_after_guest.png' });
await browser.close();
