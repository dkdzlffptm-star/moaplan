import { launch, persona, createPlan, inviteByHandle, publicEnv } from './qa-v99-lib.mjs';

const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const env = publicEnv();
const a = await persona(browser, null, { name: `디버그C${RUN}`, handle: `dbgc${RUN}` });
const b = await persona(browser, null, { name: `디버그D${RUN}`, handle: `dbgd${RUN}` });
await createPlan(a.page, { title: `디버그 초대2 ${RUN}`, days: 2, destination: '서울' });
await inviteByHandle(a.page, `dbgd${RUN}`);

b.page.on('console', (m) => console.log(`[c:${m.type()}]`, m.text().slice(0, 200)));
b.page.on('response', async (r) => {
  if (r.url().includes('list_my_invites') || r.url().includes('/rest/v1/users')) {
    console.log('[res]', r.status(), r.url().slice(0, 90), (await r.text().catch(() => '')).slice(0, 160));
  }
});
await b.page.goto('https://dkdzlffptm-star.github.io/moaplan/#/', { waitUntil: 'domcontentloaded' });
await b.page.waitForTimeout(8000);
console.log('--- body ---');
console.log((await b.page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 900));
console.log('invite section:', await b.page.getByTestId('home-invites').count());
await b.page.screenshot({ path: 'qa_v99_dbg_home_invite.png', fullPage: false });
await browser.close();
