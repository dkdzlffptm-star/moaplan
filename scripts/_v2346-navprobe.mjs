/** v23.46 — 하단 탭으로 화면을 옮길 때 스크롤이 남는지(사용자 실제 경로) 확인. */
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

const planBtn = page.getByRole('button', { name: /오사카|제주|일정/ }).first();
await planBtn.click().catch(() => {});
await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1800);
// 타임라인을 내려 본 뒤 정산 탭 → 하단 탭으로 마이(사용자가 실제로 하는 경로)
await page.evaluate(() => window.scrollTo(0, 1200));
await page.waitForTimeout(600);
const y1 = await page.evaluate(() => Math.round(window.scrollY));
const splitBtn = page.getByRole('button', { name: /N빵|정산/ }).last();
await splitBtn.click().catch(() => {});
await page.waitForTimeout(1500);
const y2 = await page.evaluate(() => Math.round(window.scrollY));
// 하단 탭 '마이'
const meBtn = page.getByRole('button', { name: /^마이$/ });
console.log('meBtn count', await meBtn.count());
const hasNav = await meBtn.count();
if (hasNav) await meBtn.last().click().catch((e) => console.log('click err', String(e).slice(0, 120)));
console.log('url right after click', page.url());
for (const ms of [0, 200, 600, 1200]) {
  if (ms) await page.waitForTimeout(ms);
  console.log(`마이 탭 후 t+${ms} scrollY`, await page.evaluate(() => Math.round(window.scrollY)), 'url', page.url().slice(-14));
}
console.log({ y1, y2, hasNav });
if (tk) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  console.log('delete guest', res.status);
}
await browser.close();
