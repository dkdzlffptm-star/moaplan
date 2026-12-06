/** 배포된 v23.4에서 이번에 고친 결함 1·3을 실서버 게스트로 재확인하고 계정을 지운다. */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const results = [];
const rec = (id, ok, note = '') => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${id} — ${note}`); };
const pageErrors = [];

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const t = await ctx.newPage();
t.on('pageerror', (e) => pageErrors.push(String(e.message).slice(0, 200)));
try {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2600);
  const login = t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first();
  if (await login.count()) await login.click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && (await count(t, 'home-new-plan')) === 0) await wait(t, 800);
  for (let i = 0; i < 4; i += 1) {
    if (await count(t, 'profile-save')) { await t.getByTestId('profile-save').click().catch(() => undefined); await wait(t, 1200); continue; }
    if (await count(t, 'tour-overlay')) { await t.getByTestId('tour-skip-x').click().catch(() => undefined); await wait(t, 400); continue; }
    break;
  }
  // 결함 3 — 날짜 없이 저장 거부
  await t.getByTestId('home-new-plan').click().catch(() => undefined);
  await wait(t, 1000);
  await t.getByTestId('newplan-manual').click().catch(() => undefined);
  await wait(t, 600);
  await t.locator('#plan-start').fill('').catch(() => undefined);
  await t.locator('#plan-end').fill('').catch(() => undefined);
  await t.getByTestId('newplan-submit').click().catch(() => undefined);
  await wait(t, 900);
  rec('NEW-15-live', (await count(t, 'newplan-submit')) > 0 && !/#\/plan\//.test(t.url()) && /시작일과 종료일|골라/.test(await body(t)), '날짜 없이 저장 차단');
  // 일정 만들기
  await t.locator('#plan-start').fill('2026-12-08').catch(() => undefined);
  await t.locator('#plan-end').fill('2026-12-08').catch(() => undefined);
  await t.getByTestId('newplan-submit').click().catch(() => undefined);
  const pd = Date.now() + 45000;
  while (Date.now() < pd && !/#\/plan\//.test(t.url())) await wait(t, 700);
  await wait(t, 2200);
  rec('PLAN-live', /#\/plan\//.test(t.url()), t.url());
  // 결함 1 — 주소 없이 직접 장소 저장 후 타임라인 정상
  if (await count(t, 'timeline-add-place')) await t.getByTestId('timeline-add-place').click().catch(() => undefined);
  else if (await count(t, 'map-add-place-empty')) await t.getByTestId('map-add-place-empty').click().catch(() => undefined);
  else {
    const add = t.getByText('장소 추가', { exact: false }).first();
    if (await add.count()) await add.click().catch(() => undefined);
  }
  await wait(t, 1200);
  if (await count(t, 'place-save') === 0 && await count(t, 'place-time-toggle') === 0) {
    // 검색 탭이 먼저 열리면 '내 장소 직접 입력'으로 들어간다
    const m0 = t.getByText('내 장소 직접 입력', { exact: false }).first();
    if (await m0.count()) await m0.click().catch(() => undefined);
    await wait(t, 700);
  }
  const manual = t.getByText('내 장소 직접 입력', { exact: false }).first();
  if (await manual.count()) await manual.click().catch(() => undefined);
  await wait(t, 700);
  const name = t.locator('#place-title').first();
  let saved = false;
  if (await name.count()) {
    await name.fill('주소 없는 라이브 장소');
    await wait(t, 300);
    const saveBtn = t.getByTestId('place-save');
    if (await saveBtn.count()) await saveBtn.click().catch(() => undefined);
    await wait(t, 2600);
    saved = true;
  }
  const items = await t.locator('[data-item-id]').count();
  rec('PLACE-08-live', saved && items >= 1 && pageErrors.filter((e) => /trim|undefined/.test(e)).length === 0, `저장시도=${saved} · 장소 ${items}건 · 오류 ${pageErrors.length} · ${(await body(t)).slice(0, 80)}`);
  rec('TL-01-live', (await body(t)).includes('주소 없는 라이브 장소'), '타임라인에 표시');
} finally {
  const del = await (async () => {
    try {
      const env = Object.fromEntries(readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n').filter((l) => l.includes('=') && !l.trim().startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
      const token = await t.evaluate(() => {
        for (const k of Object.keys(localStorage)) {
          if (!k.includes('auth-token')) continue;
          try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); const s = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token; if (s) return s; } catch { /* ignore */ }
        }
        return null;
      });
      if (!token) return 'no-token';
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
      return res.status;
    } catch { return 'error'; }
  })();
  rec('CLEANUP', del === 204 || del === 'no-token', String(del));
  await browser.close();
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} 통과`);
}
