import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
});
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|체험/ }).first();
if (await enter.count()) { await enter.click(); await p.waitForTimeout(2000); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
console.log('startNew', await startNew.count());
await startNew.first().click();
await p.waitForTimeout(1600);
console.log('manual?', await p.getByTestId('newplan-manual').count());
if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click();
await p.waitForTimeout(1500);
console.log('submit?', await p.getByTestId('newplan-submit').count(), 'skipNone?', await p.getByTestId('newplan-dest-skip-none').count());
await p.screenshot({ path: 'qa-results/_v2353-probe/newplan-form.png' });
if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click();
await p.waitForTimeout(3000);
console.log('url', p.url());
console.log('add-place', await p.getByTestId('timeline-add-place').count());
console.log('nickname', await p.getByTestId('nickname-name').count());
console.log('body:', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600));
await p.screenshot({ path: 'qa-results/_v2353-probe/newplan.png' });
await browser.close();
