/** v18 프로브2 — 코멘트·투표 UI 확인 */
import { launch, persona, createPlan, addPlaceByMap, shot } from './qa-v99-lib.mjs';
const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const rec = { consoleErrors: [] };
const A = await persona(browser, rec, { name: `프로브2${RUN}`, handle: `pb2${RUN}` });
const p = A.page;
const body = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
try {
  await createPlan(p, { title: `프로브2 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await addPlaceByMap(p, '도톤보리');
  await p.getByTestId('item-comment').first().click({ timeout: 10000 });
  await p.waitForTimeout(1200);
  console.log('comment input count', await p.getByTestId('comment-input').count());
  console.log('body', (await body()).slice(0, 300));
  await p.getByTestId('comment-input').fill('기대됩니다');
  await p.getByTestId('comment-send').click();
  await p.waitForTimeout(2500);
  console.log('after send body', (await body()).slice(0, 400));
  console.log('comment rows', await p.getByTestId('comment-row').count());
  await shot(p, 'P2_comment');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
  console.log('card body has comment', /기대됩니다/.test(await body()));
  await p.getByTestId('quick-chip-poll').click({ timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const inputs = await p.locator('input[aria-label^="선택지"]').count();
  console.log('option inputs', inputs);
  console.log('poll body', (await body()).slice(0, 300));
} catch (e) {
  console.log('ERR', String(e).slice(0, 300));
} finally {
  await A.ctx.close().catch(() => {});
  await browser.close().catch(() => {});
}
