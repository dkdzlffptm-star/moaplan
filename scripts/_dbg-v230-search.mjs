import { chromium } from 'playwright';
import { preview } from 'vite';
const ROOT = '/workspace/work/moaplan';
const BASE = 'http://127.0.0.1:4243';
const server = await preview({ root: ROOT, preview: { port: 4243, host: '127.0.0.1' }, logLevel: 'error' });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const t = await ctx.newPage();
const reqs = [];
t.on('response', (r) => { const u = r.url(); if (!u.includes('127.0.0.1')) reqs.push(`${r.status()} ${u.slice(0, 140)}`); });
t.on('requestfailed', (r) => { if (!r.url().includes('127.0.0.1')) reqs.push(`FAIL ${r.url().slice(0, 140)} ${r.failure()?.errorText}`); });
const wait = (ms) => t.waitForTimeout(ms);
await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await wait(2000);
await t.getByRole('button', { name: /둘러보기/ }).first().click().catch(() => {});
await wait(2000);
if (await t.getByTestId('profile-name').count()) {
  await t.getByTestId('profile-name').fill('디버그');
  await t.getByTestId('profile-handle').fill('dbg1');
  await wait(1200);
  await t.getByTestId('profile-save').click().catch(() => {});
  await wait(2500);
}
await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
await wait(2000);
if (await t.getByTestId('tour-skip-x').count()) await t.getByTestId('tour-skip-x').click().catch(() => {});
await t.getByTestId('home-new-plan').click().catch(() => {});
await wait(1000);
await t.getByTestId('newplan-quickcity-tokyo').click().catch(() => {});
await wait(900);
await t.getByTestId('newplan-submit').click().catch(() => {});
await wait(5000);
if (await t.getByTestId('tour-skip-x').count()) await t.getByTestId('tour-skip-x').click().catch(() => {});
await wait(1000);
console.log('URL', t.url());
console.log('add place?', await t.getByTestId('timeline-add-place').count());
await t.getByTestId('timeline-add-place').click().catch((e) => console.log('click err', e.message));
await wait(1500);
console.log('placeholder', await t.getByPlaceholder(/장소명, 지역으로 검색/).count());
await t.getByPlaceholder(/장소명, 지역으로 검색/).fill('시부야');
for (let i = 0; i < 12; i += 1) {
  await wait(1000);
  const n = await t.getByTestId('place-remote-result').count();
  if (n) { console.log('results after', i + 1, n); break; }
}
console.log('sheet text', (await t.getByRole('dialog').last().innerText().catch(() => 'none')).slice(0, 600));
console.log('REQ', reqs.slice(-15).join('\n'));
await t.screenshot({ path: '/workspace/work/moaplan/v230_dbg_search.png' });
await browser.close();
await server.close();
