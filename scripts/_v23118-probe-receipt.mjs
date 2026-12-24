import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1800); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2400); }
for (let i = 0; i < 25; i += 1) { const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]')); if (ready) break; await p.waitForTimeout(600); }
await p.waitForTimeout(2900);
for (let i = 0; i < 12; i += 1) { if ((await p.getByRole('button', { name: /성수동|오사카|제주/ }).count()) > 0) break; await p.waitForTimeout(700); }
let rcard = p.getByRole('button', { name: /성수동/ }).first();
console.log('rcard', await rcard.count());
if (await rcard.count()) { await rcard.click().catch(() => {}); await p.waitForTimeout(2600); }
console.log('hash', await p.evaluate(() => location.hash));
const rPlanId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
console.log('planId', rPlanId);
await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '3'); } catch {} }, rPlanId);
await p.reload({ waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(2200);
console.log('after reload hash', await p.evaluate(() => location.hash));
const rSplit = p.getByTestId('plan-subtab-split');
console.log('split', await rSplit.count());
if (await rSplit.count()) { await rSplit.click().catch(() => {}); await p.waitForTimeout(1500); }
const rCta = p.getByTestId('receipt-scan-cta').first();
console.log('cta', await rCta.count(), (await rCta.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 60));
if (await rCta.count()) { await rCta.scrollIntoViewIfNeeded().catch(() => {}); await rCta.click().catch((e) => console.log('clickerr', e.message.slice(0, 100))); await p.waitForTimeout(1300); }
console.log('dialog', await p.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 300)));
console.log('limit', await p.evaluate(() => Boolean(document.querySelector('[data-testid="receipt-limit-reached"]'))));
console.log('ls', await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('receipt')).map((k) => k + '=' + localStorage.getItem(k))));
await p.screenshot({ path: 'qa-results/v23118-probe/receipt.png' });
await browser.close();
