/**
 * v9.9 라이브 프로브 — 게스트 로그인·닉네임/아이디 설정·일정 생성이 아직 동작하는지 1분 점검
 */
import { chromium } from 'playwright';
import path from 'node:path';

const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const ROOT = process.cwd();
const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;

const browser = await chromium.launch(launchOptions);
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 30000 });
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
const ok = await page.getByText('AI 10초 코스 생성', { exact: false }).first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
console.log('guest home ready:', ok);
const profile = await page.getByTestId('profile-name').waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
console.log('profile setup shown:', profile);
if (profile) {
  const suffix = String(Date.now()).slice(-6);
  await page.getByTestId('profile-name').fill(`프로브${suffix}`);
  await page.getByTestId('profile-handle').fill(`probe${suffix}`);
  await page.waitForTimeout(1200);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(2500);
  const gone = await page.getByTestId('profile-name').count();
  console.log('profile saved:', gone === 0);
}
await page.screenshot({ path: path.join(ROOT, 'qa_v99_probe_home.png') });
await page.getByRole('button', { name: /새 일정/ }).first().click();
await page.getByRole('button', { name: /직접 만들기/ }).click();
const title = `프로브 일정 ${Date.now().toString().slice(-4)}`;
await page.getByLabel('제목').fill(title);
const start = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const end = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
await page.locator('#plan-start').fill(start);
await page.locator('#plan-end').fill(end);
await page.getByLabel(/목적지/).fill('서울');
await page.getByRole('button', { name: '일정 만들기' }).click();
await page.waitForURL(/#\/plan\//, { timeout: 30000 });
await page.waitForTimeout(2200);
console.log('plan url:', page.url());
const tabs = await page.locator('[data-testid^="map-provider-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
console.log('map tabs:', tabs.join(','));
const bodyText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
console.log('body snippet:', bodyText.slice(0, 500));
await page.screenshot({ path: path.join(ROOT, 'qa_v99_probe_plan.png') });
console.log('console errors:', errors.length, errors.slice(0, 5));
const token = await page.evaluate(() => {
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (k && k.includes('auth-token')) {
      try {
        const v = JSON.parse(localStorage.getItem(k) ?? '{}');
        if (v.access_token) return v.access_token;
      } catch {}
    }
  }
  return '';
});
// 정리
const env = {};
for (const line of (await import('node:fs')).readFileSync('.env', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const planId = page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
if (planId && env.VITE_SUPABASE_URL && token) {
  await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}`, {
    method: 'DELETE',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, Prefer: 'return=minimal' },
  });
}
if (token) {
  await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  console.log('probe account deleted');
}
await browser.close();
