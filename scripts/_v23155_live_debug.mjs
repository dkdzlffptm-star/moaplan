import { chromium } from 'playwright';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23155-live', 'debug'); mkdirSync(OUT, { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? ''); const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'https://moaplan-app.vercel.app';
const ENV = (() => { const txt = readFileSync(path.join(ROOT, '.env'), 'utf8'); const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim(); return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') }; })();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', String(e?.message ?? e).slice(0, 200)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  await p.waitForTimeout(2600);
  token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  console.log('token', Boolean(token));
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  console.log('newBtn count', await newBtn.count());
  await newBtn.click().catch((e) => console.log('click err', e.message));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(OUT, 'd1-sheet.png') });
  console.log('after open: quickcity-osaka', await p.getByTestId('newplan-quickcity-osaka').count(), 'submit', await p.getByTestId('newplan-submit').count(), 'plan-title', await p.locator('#plan-title').count());
  console.log('body has', (await p.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\s+/g, ' '));
  if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
  await p.screenshot({ path: path.join(OUT, 'd2-after-city.png') });
  console.log('after city: submit disabled?', await p.getByTestId('newplan-submit').isDisabled().catch(() => 'n/a'), 'title val', await p.locator('#plan-title').inputValue().catch(() => 'n/a'));
  if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행'); await p.waitForTimeout(200); }
  await p.getByTestId('newplan-submit').click().catch((e) => console.log('submit err', e.message));
  await p.waitForTimeout(3500);
  await p.screenshot({ path: path.join(OUT, 'd3-after-submit.png') });
  console.log('after submit: travelToggle', await p.getByTestId('plan-travel-toggle').count(), 'h1', await p.locator('header h1').innerText().catch(() => 'none'), 'url', p.url());
  console.log('body', (await p.evaluate(() => document.body.innerText)).slice(0, 240).replace(/\s+/g, ' '));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    console.log('cleanup', res ? res.status : 'err');
  }
  await browser.close().catch(() => undefined);
}
