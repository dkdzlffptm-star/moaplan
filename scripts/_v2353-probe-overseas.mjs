/**
 * v23.53 — 해외(오사카) 일정에서 한국어 검색이 이름 변환까지 거쳐 결과를 내는지, 얼마나 걸리는지 확인.
 *   node scripts/_v2353-probe-overseas.mjs
 */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = process.env.MOA_BASE ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
});
const p = await ctx.newPage();
const net = [];
p.on('request', (r) => { const u = r.url(); if (/resolve-place-query|photon|nominatim|dapi\.kakao/.test(u)) net.push(`${Date.now()} req ${u.slice(0, 110)}`); });
p.on('response', (r) => { const u = r.url(); if (/resolve-place-query|photon|nominatim|dapi\.kakao/.test(u)) net.push(`${Date.now()} res ${r.status()} ${u.slice(0, 110)}`); });
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
/* 로그인 화면의 게스트 CTA 는 카피가 회차마다 달라질 수 있어 글자로 찾고, 없으면 8초까지 기다린다. */
const guestCta = p.getByText(/로그인 없이 둘러보기|가입 없이 바로 시작|둘러보기/).first();
await guestCta.waitFor({ state: 'visible', timeout: 12000 }).catch(() => undefined);
if (await guestCta.count()) { await guestCta.click({ timeout: 5000 }).catch(() => undefined); await p.waitForTimeout(5000); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2000); }
console.log('url', p.url());
console.log('body head:', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200));
if (await p.getByTestId('nickname-name').count()) { await p.getByTestId('nickname-name').fill('성우'); await p.getByTestId('nickname-save').click(); await p.waitForTimeout(2200); }
const cards = p.getByTestId('plan-card');
for (let i = 0; i < await cards.count(); i += 1) {
  const t = await cards.nth(i).innerText();
  if (/오사카/.test(t)) { await cards.nth(i).click(); await p.waitForTimeout(2600); break; }
}
const add = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
await add.scrollIntoViewIfNeeded().catch(() => undefined);
await add.click({ timeout: 6000 }).catch((e) => console.log('click fail', String(e).slice(0, 80)));
await p.waitForTimeout(1500);
console.log('sheet?', await p.getByTestId('place-search-context').count(), '·', (await p.getByTestId('place-search-context').textContent().catch(() => '')).replace(/\s+/g, ' '));
const t0 = Date.now();
await p.locator('input.input').first().fill('이치란 라멘');
let first = null;
for (let i = 0; i < 50; i += 1) {
  await p.waitForTimeout(400);
  const n = await p.locator('[data-testid="place-remote-result"]').count();
  if (n > 0 && first === null) { first = Date.now() - t0; break; }
}
await p.waitForTimeout(1500);
const out = await p.evaluate(() => ({
  rows: [...document.querySelectorAll('[data-testid="place-remote-result"]')].slice(0, 6).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 40)),
  source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
}));
console.log(JSON.stringify({ first, ...out }, null, 2));
const base = net.length ? Number(net[0].split(' ')[0]) : 0;
for (const line of net.slice(0, 30)) {
  const [ts, ...rest] = line.split(' ');
  console.log(`+${Number(ts) - base}ms`, rest.join(' '));
}
await p.screenshot({ path: 'qa-results/_v2353-probe/overseas-search_390x844.png' });
/* 라이브에서 돌렸으면 게스트를 지운다. */
if (/vercel|github\.io/.test(BASE)) {
  const token = await p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try { const v = JSON.parse(localStorage.getItem(key) ?? '{}'); const t = v?.access_token ?? v?.currentSession?.access_token ?? null; if (t) return t; } catch { /* ignore */ }
    }
    return null;
  });
  const anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + '';
  if (token) {
    const env = (await import('node:fs')).readFileSync('.env', 'utf8');
    const key = env.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim();
    const res = await fetch('https://bjoecnlkgytzybbjbfaj.supabase.co/rest/v1/rpc/delete_my_account', {
      method: 'POST', headers: { apikey: key ?? '', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
    }).catch((e) => ({ status: String(e) }));
    console.log('cleanup', res.status);
  }
}
await browser.close();
