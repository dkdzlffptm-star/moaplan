import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = process.cwd();
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const e = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await e.count()) { await e.click().catch(() => undefined); await page.waitForTimeout(1400); }
  if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2400); break; }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(700);
}
await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
await page.getByText('Day 1').first().waitFor();
await page.waitForTimeout(2000);
await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
await page.waitForTimeout(2500);
const t = await page.evaluate(() => document.querySelector('[data-testid="plan-map-card"]')?.innerText ?? 'NONE');
console.log('---TEXT---');
console.log(t.replace(/\n/g, ' | ').slice(0, 900));
const labels = await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-map-segment"]')].map((e) => e.textContent));
console.log('segments', JSON.stringify(labels));
await browser.close();
await server.close();
