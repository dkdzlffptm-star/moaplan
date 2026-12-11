import { openContext, makeTools, BASE } from './audit-lib.mjs';

const { browser, ctx, page, log } = await openContext();
const t = makeTools(page, log, 'probe');
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
await t.dump('home');
const cards = page.getByTestId('plan-card');
console.log('cards', await cards.count());
for (let i = 0; i < (await cards.count()); i += 1) {
  console.log('card', i, (await cards.nth(i).innerText()).replace(/\n/g, ' | ').slice(0, 200));
}
// 오사카 일정(여행) 열기
const travel = page.getByTestId('plan-card').filter({ hasText: '오사카' }).first();
if (await travel.count()) {
  await travel.click();
  await page.waitForTimeout(3500);
  await t.dump('plan');
  console.log('--- tools');
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
  await t.dump('tools');
}
console.log('LOGS', JSON.stringify({ c: log.console.slice(0, 10), e: log.pageerror.slice(0, 10), h: log.http.slice(0, 10) }, null, 1));
await browser.close();
