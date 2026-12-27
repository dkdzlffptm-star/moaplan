/**
 * v23.147 라이브 보관함 빈 상태 캡처 (새 게스트 1명 · 끝나면 delete_my_account 204)
 *   node scripts/_v23147_stash_probe.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results/v23147-live/raw');
mkdirSync(OUT, { recursive: true });
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) await enter.click().catch(() => undefined);
  await p.waitForTimeout(7000);
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2500); }
  for (let i = 0; i < 20; i += 1) {
    if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')))) break;
    await p.waitForTimeout(600);
  }
  token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2500);
  const info = await p.evaluate(() => {
    const box = document.querySelector('[data-testid="stash-empty"]');
    const txt = (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 300);
    return { empty: Boolean(box), scope: box?.getAttribute('data-empty-scope') ?? null, text: box ? (box.innerText ?? '').replace(/\s+/g, ' ').trim() : null, body: txt };
  });
  console.log(JSON.stringify(info));
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, '03-stash-empty-v23147-390.png') });
  await ctx.close();
} catch (e) {
  console.log('ERR', String(e?.message ?? e).slice(0, 200));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    console.log('cleanup', res ? res.status : 'error');
  }
  await browser.close().catch(() => undefined);
}
