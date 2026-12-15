/** v23.46 — 주소로 #/me 를 열 때 스크롤이 772 로 튀는 원인 추적. */
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'https://moaplan-app.vercel.app';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON = (() => {
  try {
    const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
    return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
  } catch {
    return '';
  }
})();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan:tour:optout', '1');
  localStorage.setItem('moaplan.lang.v1', 'ko');
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.storeNotice.v1', 'done');
});
const page = await ctx.newPage();
const readToken = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch {}
    }
    return null;
  });
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => {});
    await page.waitForTimeout(1600);
  }
  if (await page.getByTestId('profile-save').count()) {
    await page.getByTestId('profile-save').click().catch(() => {});
    await page.waitForTimeout(2600);
    break;
  }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(700);
}
const tk = await readToken().catch(() => null);
await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
for (const ms of [0, 100, 400, 900, 1600, 2600]) {
  if (ms) await page.waitForTimeout(ms);
  console.log(
    `t+${ms}`,
    JSON.stringify(
      await page.evaluate(() => ({
        y: Math.round(window.scrollY),
        restore: 'scrollRestoration' in history ? history.scrollRestoration : 'n/a',
        docH: document.documentElement.scrollHeight,
        active: document.activeElement?.tagName ?? null,
        bannerTop: Math.round(document.querySelector('[data-testid="guest-save-warning"]')?.getBoundingClientRect().top ?? -1),
        headerTop: Math.round(document.querySelector('header')?.getBoundingClientRect().top ?? -1),
      })),
    ),
  );
}
// 강제로 0 으로 내려도 다시 올라가는지
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(400);
console.log('after manual scrollTo(0):', await page.evaluate(() => Math.round(window.scrollY)));
if (tk) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  console.log('delete guest', res.status);
}
await browser.close();
