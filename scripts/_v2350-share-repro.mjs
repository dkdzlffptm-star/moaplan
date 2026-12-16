/** v23.50 — 초대 E2E ④ 실패 지점 재현: 새 게스트로 새 일정 → 공유 버튼 → 무엇이 열리는지. */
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
  localStorage.removeItem('moaplan.guestSaveNudge.v1');
});
const p = await ctx.newPage();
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
await p.getByTestId('home-new-plan').waitFor({ timeout: 20000 });
await p.getByTestId('home-new-plan').first().click();
await p.waitForTimeout(1400);
const iso = new Date().toISOString().slice(0, 10);
if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('재현 확인');
if (await p.locator('#plan-start').count()) await p.locator('#plan-start').fill(iso);
if (await p.locator('#plan-end').count()) await p.locator('#plan-end').fill(iso);
await p.getByTestId('newplan-submit').click().catch(() => undefined);
await p.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
await p.waitForTimeout(1500);
const before = await p.evaluate(() => localStorage.getItem('moaplan.guestSaveNudge.v1'));
await p.getByTestId('plan-share').click().catch((e) => console.log('share click error', e.message));
await p.waitForTimeout(2000);
const info = await p.evaluate(() => ({
  nudge: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
  nudgeReason: document.querySelector('[data-testid="guest-save-sheet"]')?.getAttribute('data-nudge') ?? '',
  handleInvite: Boolean(document.querySelector('[data-testid="share-handle-invite"]')),
  storeReopen: Boolean(document.querySelector('[data-testid="share-store-reopen"]')),
  dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('data-testid') || d.className.slice(0, 30)),
  flagBefore: null,
}));
info.flagBefore = before;
info.flagAfter = await p.evaluate(() => localStorage.getItem('moaplan.guestSaveNudge.v1'));
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: 'qa-results/_v2350_share_repro.png' });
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
