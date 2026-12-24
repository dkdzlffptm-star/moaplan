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
const rcard = p.getByRole('button', { name: /성수동/ }).first();
await rcard.click().catch(() => {});
await p.waitForTimeout(2600);
console.log('hash', await p.evaluate(() => location.hash));
console.log('subtab-timeline', await p.getByTestId('plan-subtab-timeline').count(), 'subtab-map', await p.getByTestId('plan-subtab-map').count());
await p.getByTestId('plan-subtab-map').first().click().catch(() => {});
await p.waitForTimeout(1500);
console.log('on map: note?', await p.evaluate(() => Boolean(document.querySelector('[data-testid="live-status-note"]'))), 'timelineTab?', await p.getByTestId('plan-subtab-timeline').count());
const tl = p.getByTestId('plan-subtab-timeline').first();
console.log('tl visible', await tl.isVisible().catch(() => 'err'));
await tl.click({ timeout: 4000 }).catch((e) => console.log('tlclick err', e.message.slice(0, 120)));
await p.waitForTimeout(1200);
console.log('after tl: note?', await p.evaluate(() => Boolean(document.querySelector('[data-testid="live-status-note"]'))), 'bar?', await p.evaluate(() => Boolean(document.querySelector('[aria-label="약속 라이브"]'))), 'bodyHas', await p.evaluate(() => document.body.innerText.includes('자동으로 보내지 않아요')));
await p.screenshot({ path: 'qa-results/v23118-probe/notebar.png' });
await browser.close();
