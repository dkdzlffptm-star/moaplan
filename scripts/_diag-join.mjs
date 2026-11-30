import { chromium } from 'playwright';

const LINK = process.argv[2];
const NAME = process.argv[3] ?? '진단참가자';
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage'] };
const browser = await chromium.launch(launchOptions);
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e}`));
page.on('response', (r) => {
  const u = r.url();
  if (/auth\/v1|rest\/v1/.test(u) && r.status() >= 400) logs.push(`[http ${r.status()}] ${u}`);
});

await page.goto(LINK, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
console.log('URL1:', page.url());
console.log('BODY1:', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600));
await page.screenshot({ path: 'debug_join_1.png' });

const nick = page.getByTestId('share-nickname');
if (await nick.count()) {
  await nick.fill(NAME);
  await page.waitForTimeout(600);
  const handle = page.getByTestId('share-handle');
  if (await handle.count()) {
    console.log('HANDLE visible:', await handle.isVisible().catch(() => false), 'value:', await handle.inputValue().catch(() => ''));
  }
  console.log('CTA:', (await page.getByTestId('share-accept-cta').innerText().catch(() => '')).replace(/\s+/g, ' '));
  await page.getByTestId('share-accept-cta').click();
  await page.waitForTimeout(8000);
}
console.log('URL2:', page.url());
console.log('BODY2:', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600));
console.log('LOGS:', logs.slice(0, 20).join('\n'));
await page.screenshot({ path: 'debug_join_2.png' });
await browser.close();
