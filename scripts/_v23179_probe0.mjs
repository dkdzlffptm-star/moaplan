import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
mkdirSync('qa-results/v23179-probe', { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  const p = await ctx.newPage();
  p.on('response', (r) => { const u = r.url(); if (/auth|signup/i.test(u)) console.log('RESP', r.status(), u.slice(0, 90)); });
  await p.goto('https://moaplan-app.vercel.app/', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); }
  for (let i = 0; i < 20; i += 1) { await p.waitForTimeout(1000); const t = await p.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n/g, ' | ')); if (!/준비하고 있어요/.test(t) && !/가입 없이 바로 시작/.test(t)) { console.log('READY after', i, 's:', t); break; } if (i === 19) console.log('STUCK:', t); }
  await p.screenshot({ path: 'qa-results/v23179-probe/p0.png' });
  console.log('final:', (await p.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, ' | '));
} finally { await browser.close(); }
