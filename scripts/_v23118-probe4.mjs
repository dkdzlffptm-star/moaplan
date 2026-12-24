import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
  process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
}
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
for (const [nm, re] of [['성수동', /성수동/], ['오사카', /오사카/]]) {
  await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(900);
  await p.getByRole('button', { name: re }).first().click().catch(() => {});
  await p.waitForTimeout(2400);
  const r = await p.evaluate(() => {
    const live = document.querySelector('[aria-label="약속 라이브"]');
    const first = document.querySelector('[data-testid="item-number"]');
    const guests = document.querySelector('[data-testid="live-guests"]');
    const hint = document.querySelector('[data-testid="live-hint"]');
    return { liveH: live ? Math.round(live.getBoundingClientRect().height) : null, liveText: live ? (live.innerText ?? '').replace(/\s+/g,' ').slice(0,120) : null, firstTop: first ? Math.round(first.getBoundingClientRect().top) : null, hasGuests: Boolean(guests), hint: hint ? (hint.innerText ?? '').replace(/\s+/g,' ') : null, hintH: hint ? Math.round(hint.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  console.log(nm, JSON.stringify(r));
}
await browser.close(); await server.close().catch(() => {});
