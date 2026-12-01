import { launch, persona, inviteByHandle, createPlan, publicEnv, newContext, signInGuest, completeProfile } from './qa-v99-lib.mjs';

const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const env = publicEnv();
const a = await persona(browser, null, { name: `디버그A${RUN}`, handle: `dbga${RUN}` });
const b = await persona(browser, null, { name: `디버그B${RUN}`, handle: `dbgb${RUN}` });
const planId = await createPlan(a.page, { title: `디버그 초대 ${RUN}`, days: 2, destination: '서울' });
console.log('plan', planId);
const inv = await inviteByHandle(a.page, `dbgb${RUN}`);
console.log('invite', inv);

const rpc = await b.page.evaluate(async ({ url, key }) => {
  const token = Object.entries(localStorage).find(([k]) => k.includes('auth-token'))?.[1];
  const t = JSON.parse(token ?? '{}').access_token;
  const res = await fetch(`${url}/rest/v1/rpc/list_my_invites`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return { status: res.status, body: await res.text() };
}, env);
console.log('rpc', rpc);

await b.page.goto('https://dkdzlffptm-star.github.io/moaplan/#/', { waitUntil: 'domcontentloaded' });
for (let i = 0; i < 10; i += 1) {
  await b.page.waitForTimeout(1500);
  const n = await b.page.getByTestId('invite-card').count();
  const body = (await b.page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log(`t+${(i + 1) * 1.5}s cards=${n} · ${body.includes('초대') ? '초대 텍스트 있음' : '초대 텍스트 없음'}`);
  if (n) {
    console.log(body.slice(0, 300));
    break;
  }
}
await browser.close();
