/** v23.50 — 라이브 게스트 첫 화면이 로딩 스켈레톤으로 남는지, 빈 상태(home-empty)로 정착하는지 확인. */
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
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const ANON = (() => {
  const t = readFileSync(path.join(ROOT, '.env'), 'utf8');
  return t.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
})();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan:tour:optout', '1');
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.lang.v1', 'ko');
  localStorage.setItem('moaplan.storeNotice.v1', 'done');
});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 120)));
p.on('requestfailed', (r) => errs.push(`reqfail ${r.url().slice(0, 90)} ${r.failure()?.errorText}`));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1600);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2600);
    break;
  }
  if (await p.getByTestId('home-new-plan').count()) break;
  await p.waitForTimeout(800);
}
for (const wait of [1000, 3000, 6000]) {
  await p.waitForTimeout(wait);
  const s = await p.evaluate(() => ({
    skeleton: document.querySelectorAll('.animate-pulse').length,
    empty: Boolean(document.querySelector('[data-testid="home-empty"]')),
    stats: document.body.innerText.match(/다가오는 일정[^\n]*/)?.[0] ?? '',
    primary: Boolean(document.querySelector('[data-testid="home-start-primary"]')),
  }));
  console.log(wait, JSON.stringify(s));
}
await p.screenshot({ path: 'qa-results/_v2350_home_settled.png' });
console.log('errors', errs.slice(0, 5));
const token = await p.evaluate(() => {
  for (const key of Object.keys(localStorage)) {
    if (!key.includes('auth-token')) continue;
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? '{}');
      const t = v?.access_token ?? v?.currentSession?.access_token ?? null;
      if (t) return t;
    } catch {}
  }
  return null;
});
if (token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
  console.log('cleanup', r.status);
}
await browser.close();
