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
const cards = p.getByTestId('plan-card');
for (let i = 0; i < await cards.count(); i += 1) {
  const t = await cards.nth(i).innerText();
  if (/오사카/.test(t)) { await cards.nth(i).click(); await p.waitForTimeout(2600); break; }
}
const before = await p.evaluate(() => ({
  pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed'),
  liveBar: Boolean(document.querySelector('[data-testid="live-bar"]')),
  liveWrap: document.querySelector('[data-testid="plan-live-wrap"]')?.getAttribute('data-on') ?? null,
  body: document.body.innerText.slice(0, 0),
}));
await p.getByTestId('plan-live-toggle').click();
await p.waitForTimeout(900);
const after = await p.evaluate(() => ({
  pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed'),
  liveBar: Boolean(document.querySelector('[data-testid="live-bar"]')),
  liveWrap: document.querySelector('[data-testid="plan-live-wrap"]')?.getAttribute('data-on') ?? null,
  toast: [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent).join(' | ').slice(0, 120),
}));
console.log(JSON.stringify({ before, after }, null, 2));
// 마이 버전
await p.goto('http://127.0.0.1:4173/#/me', { waitUntil: 'networkidle' });
await p.waitForTimeout(1800);
const me1 = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400));
const adv = p.getByTestId('me-advanced-toggle');
console.log('adv count', await adv.count());
if (await adv.count()) { await adv.click(); await p.waitForTimeout(800); }
const me2 = await p.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 700), hasVer: /0\.8\.5\d/.test(document.body.innerText) }));
console.log('ME1:', me1);
console.log('ME2:', JSON.stringify(me2));
await browser.close();
