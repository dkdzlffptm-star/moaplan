import { openContext, makeTools, guestLogin, deleteGuest, BASE, QDIR } from './audit-lib.mjs';
import path from 'node:path';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'probe_pb');
console.log('login', await guestLogin(page));
await page.waitForTimeout(2500);
await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
await page.waitForTimeout(3000);
await page.getByRole('button', { name: /포토북/ }).first().click();
await page.waitForTimeout(2000);
await page.getByTestId('photobook-first-upload').click();
await page.waitForTimeout(1500);
await t.dump('a_after_upload_click');
console.log('file inputs', await page.locator('input[type="file"]').count());
console.log('perm', await page.getByTestId('photo-perm-continue').count());
if (await page.getByTestId('photo-perm-continue').count()) {
  await page.getByTestId('photo-perm-continue').click();
  await page.waitForTimeout(1200);
}
await t.dump('b_after_perm');
console.log('file inputs2', await page.locator('input[type="file"]').count());
const inputs = page.locator('input[type="file"]');
for (let i = 0; i < (await inputs.count()); i += 1) {
  console.log('input', i, await inputs.nth(i).getAttribute('accept'), await inputs.nth(i).getAttribute('id'));
}
await inputs.last().setInputFiles(path.join(QDIR, 'audit_photo_sample.png'));
await page.waitForTimeout(6000);
await t.dump('c_after_file');
console.log('save btn', await page.getByRole('button', { name: /공용 포토북에 올리기/ }).count());
console.log('BODY', (await t.body()).slice(-500));
console.log('delete', await deleteGuest(page));
await browser.close();
