/**
 * 0단계 — 게스트 세션 만들고 storageState 저장. 이후 단계는 이 세션을 재사용한다.
 *   node scripts/audit-00-login.mjs
 */
import { openContext, guestLogin, accessToken, STATE, makeTools } from './audit-lib.mjs';

const { browser, ctx, page, log } = await openContext({ state: false });
const t = makeTools(page, log, 'audit');
const state = await guestLogin(page);
console.log('login', state);
await page.waitForTimeout(1500);
const token = await accessToken(page);
await ctx.storageState({ path: STATE });
const uid = (() => {
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString('utf8'))?.sub ?? null;
  } catch {
    return null;
  }
})();
console.log('uid', uid);
await t.dump('00_home');
import('node:fs').then((fs) => fs.writeFileSync(`${new URL('.', import.meta.url).pathname}../qa-results/audit-guest-id.json`, JSON.stringify({ uid, at: new Date().toISOString() }, null, 1)));
await browser.close();
