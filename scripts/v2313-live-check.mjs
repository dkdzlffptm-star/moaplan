/**
 * v23.13 라이브 검증 (실서버 Supabase, 게스트 1개만 생성해 삭제).
 *
 *   node scripts/v2313-live-check.mjs
 *
 *   L0 접속·게스트 로그인·버전(0.8.13 · v23.13)·서비스워커
 *   L1 EN 시작 일정 — 새 계정에 깔린 두 일정의 제목·장소·메모가 영문(서버 RPC p_lang)
 *   L2 정산 RPC — set_transfer_settled(p_amount) 한 번에 금액 스냅샷, 3인자 옛 호출도 동작
 *   L3 EN 코스 퍼가기 — 탐색에서 퍼온 사본의 제목·장소가 실서버에 영문으로 저장
 *   L9 게스트 계정 삭제(204) · DB 보호 계정만 남는지
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2313-live.json');
const results = [];
const consoleErrors = [];
const pageErrors = [];
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results }, null, 1),
  );
};
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();
const body = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');

function readSecrets() {
  try {
    return Object.fromEntries(
      readFileSync('/workspace/.secrets/moaplan.env', 'utf8')
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
function readEnv() {
  try {
    return Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
async function dbQuery(sql) {
  const secrets = readSecrets();
  if (!secrets.SUPABASE_ACCESS_TOKEN) return { error: 'no-token' };
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${secrets.SUPABASE_PROJECT_REF}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secrets.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    return { rows: await res.json() };
  } catch (error) {
    return { error: String(error) };
  }
}
async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const session = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (session) return session;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
async function rest(token, env, pathName, init = {}) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathName}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: init.prefer ?? 'return=representation',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}
async function deleteGuestAccount(page) {
  const env = readEnv();
  const token = await accessToken(page);
  if (!token || !env.VITE_SUPABASE_URL) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
async function skipOverlays(page) {
  for (let i = 0; i < 6; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 5000 }).catch(() => undefined);
      await wait(page, 900);
      continue;
    }
    if (await page.getByTestId('tour-overlay').count()) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 5000 }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true, timeout: 3000 }).catch(() => undefined);
      await wait(page, 500);
      continue;
    }
    const skip = page.getByRole('button', { name: /Skip|건너뛰기/ }).first();
    if (await skip.count()) {
      await skip.click({ force: true }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;
  const env = readEnv();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  let step = 'boot';
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key limit|open-meteo|er-api|photon|tile|functions\/v1/i.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err).slice(0, 240)}`));
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));

  try {
    step = 'L0';
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3400);
    const first = await body(page);
    rec('L0 접속', '라이브 접속(EN 기본)', /MoaPlan/.test(first) && /Try it without signing in|로그인 없이/.test(first), first.slice(0, 90));
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await wait(page, 900);
    await skipOverlays(page);
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) > 0, '');

    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      const keys = await caches.keys().catch(() => []);
      return { active: Boolean(reg?.active), keys };
    });
    rec('L0 버전', 'SW 캐시 v23.13', (sw.keys ?? []).some((k) => String(k).includes('v23.13')), JSON.stringify(sw.keys));

    const token = await accessToken(page);
    rec('L0 계정', '게스트 세션 토큰 확보', Boolean(token), token ? `${token.slice(0, 12)}…` : 'none');
    const me = await rest(token, env, 'rpc/get_me', { method: 'POST', body: {} }).catch(() => ({ status: 0, data: null }));
    const uid = me.data?.id ?? me.data?.[0]?.id ?? null;

    /* L1 EN 시작 일정 — 서버 RPC 가 화면 언어로 만든 두 일정 */
    step = 'L1';
    const homeBody = await body(page);
    rec('L1 시작 일정(EN)', '성수 일정이 영문 제목', /Seongsu indoor date, 5 hours/.test(homeBody), (homeBody.match(/Seongsu[^\n]{0,40}/) ?? [''])[0]);
    rec('L1 시작 일정(EN)', '오사카 일정이 영문 제목', /Osaka food trip, 2 nights 3 days/.test(homeBody), (homeBody.match(/Osaka[^\n]{0,40}/) ?? [''])[0]);
    rec('L1 시작 일정(EN)', '홈에 한국어 일정 제목이 없음', !/성수동 실내 데이트|오사카 2박 3일 먹방/.test(homeBody), hangulBits(homeBody));
    const plans = await rest(token, env, uid ? `plans?select=id,title,destination,memo,checklist&owner_id=eq.${uid}` : 'plans?select=id,title,destination,memo,checklist&limit=5');
    const planRows = Array.isArray(plans.data) ? plans.data : [];
    rec('L1 시작 일정(EN)', '서버에 일정 2개', planRows.length === 2, JSON.stringify(planRows.map((p) => p.title)));
    rec('L1 시작 일정(EN)', '서버 제목이 영문', planRows.every((p) => !HANGUL.test(p.title ?? '')), planRows.map((p) => p.title).join(' | '));
    const memoKo = planRows.filter((p) => HANGUL.test(p.memo ?? ''));
    rec('L1 시작 일정(EN)', '일정 메모도 영문', memoKo.length === 0, memoKo.map((p) => p.memo).join(' | ').slice(0, 160));
    const checksKo = planRows.flatMap((p) => (Array.isArray(p.checklist) ? p.checklist : [])).filter((c) => HANGUL.test(c.text ?? '') || HANGUL.test(c.assignee ?? ''));
    rec('L1 시작 일정(EN)', '체크리스트·담당 표기도 영문', checksKo.length === 0, JSON.stringify(checksKo).slice(0, 200));
    const items = await rest(token, env, 'plan_items?select=plan_id,title,memo,address&limit=40');
    const itemRows = Array.isArray(items.data) ? items.data : [];
    const badItems = itemRows.filter((i) => HANGUL.test(i.title ?? '') || HANGUL.test(i.memo ?? ''));
    rec('L1 시작 일정(EN)', '장소명·메모가 모두 영문', itemRows.length >= 9 && badItems.length === 0, `${itemRows.length} places · ${badItems.map((i) => `${i.title}/${i.memo}`).join(' | ').slice(0, 200)}`);
    await page.screenshot({ path: path.join(ROOT, 'v2313_live_01_home_en_seed.png') });

    /* L2 정산 RPC — 금액을 같은 쓰기에 */
    step = 'L2';
    const planId = planRows[0]?.id;
    const members = await rest(token, env, `plan_members?select=id,name&plan_id=eq.${planId}`);
    const memberId = Array.isArray(members.data) ? members.data[0]?.id : null;
    rec('L2 정산 RPC', '일정·참여자 확인', Boolean(planId && memberId), `${planId ?? '-'} / ${memberId ?? '-'}`);
    const key = `${memberId}>${memberId}`;
    const withAmount = await rest(token, env, 'rpc/set_transfer_settled', {
      method: 'POST',
      body: { p_plan_id: planId, p_key: key, p_done: true, p_amount: 12345 },
    });
    const entry = withAmount.data?.[key] ?? null;
    rec('L2 정산 RPC', 'p_amount 한 번에 저장', withAmount.status === 200 && Number(entry?.amount) === 12345, `${withAmount.status} ${JSON.stringify(entry)}`);
    rec('L2 정산 RPC', '완료 시각·사람도 함께', Boolean(entry?.done_at) && Boolean(entry?.by), JSON.stringify(entry));
    const planAfter = await rest(token, env, `plans?select=split_settled&id=eq.${planId}`);
    const settled = Array.isArray(planAfter.data) ? planAfter.data[0]?.split_settled?.[key] : null;
    rec('L2 정산 RPC', 'plans.split_settled 에도 금액', Number(settled?.amount) === 12345, JSON.stringify(settled));
    // 3인자(옛 앱) 호출 호환 — 금액 없이 완료 표시
    const legacy = await rest(token, env, 'rpc/set_transfer_settled', {
      method: 'POST',
      body: { p_plan_id: planId, p_key: key, p_done: true },
    });
    const legacyEntry = legacy.data?.[key] ?? null;
    rec('L2 정산 RPC', '옛 3인자 호출도 동작', legacy.status === 200 && Boolean(legacyEntry?.done_at), `${legacy.status} ${JSON.stringify(legacyEntry)}`);
    // 해제 후 다시 금액과 함께
    await rest(token, env, 'rpc/set_transfer_settled', { method: 'POST', body: { p_plan_id: planId, p_key: key, p_done: false } });
    const cleared = await rest(token, env, `plans?select=split_settled&id=eq.${planId}`);
    rec('L2 정산 RPC', '해제하면 줄이 사라짐', !(cleared.data?.[0]?.split_settled ?? {})[key], JSON.stringify(cleared.data?.[0]?.split_settled ?? {}));

    /* L3 EN 코스 퍼가기 — 실서버에 영문 사본이 써지는지 */
    step = 'L3';
    await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3000);
    await skipOverlays(page);
    await page.getByTestId('explore-search').fill('Busan');
    await wait(page, 800);
    const card = page.getByTestId('explore-result').first();
    await card.getByRole('button', { name: /Copy to my plans|내 일정으로 퍼가기/ }).click({ force: true }).catch(() => undefined);
    const copyDeadline = Date.now() + 15000;
    while (Date.now() < copyDeadline && !/#\/plan\//.test(page.url())) await wait(page, 400);
    await wait(page, 2500);
    await skipOverlays(page);
    const copyBody = await body(page);
    rec('L3 EN 퍼가기', '퍼간 일정 화면으로 이동', /#\/plan\//.test(page.url()), page.url());
    rec('L3 EN 퍼가기', '화면 제목이 영문 + (copy)', /Busan Haeundae & Gwangalli 2-day walkable course \(copy\)/.test(copyBody), (copyBody.match(/Busan[^\n]{0,60}/) ?? [''])[0]);
    rec('L3 EN 퍼가기', '화면 장소명이 영문', /Traditional pork soup at Haeundae/.test(copyBody) && !/돼지국밥/.test(copyBody), hangulBits(copyBody));
    const copiedId = (page.url().split('/plan/')[1] ?? '').split('?')[0];
    const copiedItems = await rest(token, env, `plan_items?select=title,memo&plan_id=eq.${copiedId}`);
    const copiedRows = Array.isArray(copiedItems.data) ? copiedItems.data : [];
    rec('L3 EN 퍼가기', '실서버 사본 장소가 영문', copiedRows.length === 4 && copiedRows.every((i) => !HANGUL.test(i.title) && !HANGUL.test(i.memo)), `${copiedRows.length} · ${copiedRows.map((i) => i.title).join(', ').slice(0, 160)}`);
    await page.screenshot({ path: path.join(ROOT, 'v2313_live_02_en_copy.png') });

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver|ResizeObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));

    /* L9 게스트 계정 정리 */
    step = 'L9';
    const del = await deleteGuestAccount(page);
    rec('L9 정리', '게스트 계정 삭제 204', del === '204', del);
    await wait(page, 1500);
    const after = await dbQuery("select count(*)::int as count, string_agg(coalesce(raw_user_meta_data->>'name', email, '?'), ', ') as names from auth.users");
    const afterCount = after.rows?.[0]?.count ?? null;
    rec('L9 정리', 'DB 에 보호 계정 2개만 남음', afterCount === 2, `${beforeCount}→${afterCount} · ${after.rows?.[0]?.names ?? after.error ?? ''}`);
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 500));
    console.error(error);
  } finally {
    await browser.close();
  }

  const out = {
    version: 'v23.13',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    results,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(`\nLIVE ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
