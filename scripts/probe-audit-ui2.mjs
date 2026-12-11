import { openContext, makeTools, guestLogin, deleteGuest, BASE } from './audit-lib.mjs';

const { browser, ctx, page, log } = await openContext({ state: false });
const t = makeTools(page, log, 'probe2');
console.log('login', await guestLogin(page));
await page.waitForTimeout(2500);

// 1) 새 일정 → 직접 만들기
await page.getByTestId('home-new-plan').click();
await page.waitForTimeout(1200);
await t.dump('newplan_step1');
for (const id of ['newplan-quickcity-osaka', 'newplan-quickcity-search', 'newplan-manual', 'newplan-quick', 'newplan-preset-2n3d']) {
  console.log(id, await page.getByTestId(id).count());
}
await page.getByTestId('newplan-manual').click().catch((e) => console.log('manual', e.message));
await page.waitForTimeout(1500);
await t.dump('newplan_form');
console.log('flight toggle', await page.getByTestId('newplan-flight-toggle').count());

// 2) AI 모달
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.getByTestId('home-quick-ai').click().catch((e) => console.log('ai', e.message));
await page.waitForTimeout(1200);
await t.dump('ai_modal');

// 3) 코스퍼가기
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.getByRole('link', { name: /코스퍼가기/ }).first().click().catch(async () => {
  await page.getByText('코스퍼가기').last().click().catch((e) => console.log('explore', e.message));
});
await page.waitForTimeout(2500);
await t.dump('explore');
console.log('results', await page.getByTestId('explore-result').count());

// 4) 공동보관함
await page.getByText('공동보관함').last().click().catch((e) => console.log('stash', e.message));
await page.waitForTimeout(2000);
await t.dump('stash');

// 5) 마이
await page.getByText('마이').last().click().catch((e) => console.log('me', e.message));
await page.waitForTimeout(2000);
await t.dump('me');

console.log('LOG', JSON.stringify({ c: log.console.slice(0, 8), e: log.pageerror.slice(0, 8), h: log.http.slice(0, 8) }, null, 1));
console.log('delete', await deleteGuest(page));
await browser.close();
