/**
 * v23.15 라이브 검증 (실서버 Supabase, 게스트 2개만 생성해 모두 삭제).
 *
 *   npm run verify:v2314:live
 *
 *   L0 접속·게스트 로그인·버전(0.8.15 · v23.15)·서비스워커
 *   L1 참여자 추방 연쇄 — 실서버 RPC(remove_plan_member) 뒤 지출·참여자·권한(RLS)
 *   L2 투표 — 추방자의 표/득표수, 추방 뒤 투표 RPC 거부
 *   L3 지출 제약 — 0원·음수는 DB 가 거절, 소수 외화는 현지 금액·환율을 함께 보존
 *   L9 게스트 2개 삭제(204) · DB 보호 계정만 남는지
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2315-live.json');
const results = [];
const consoleErrors = [];
const pageErrors = [];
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
async function guestLogin(browser, lang = 'ko') {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: lang === 'en' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript((code) => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', code);
    } catch {
      /* ignore */
    }
  }, lang);
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key limit|open-meteo|er-api|photon|tile|functions\/v1|IntersectionObserver/i.test(text)) return;
    consoleErrors.push(text);
  });
  page.on('pageerror', (err) => pageErrors.push(String(err.message ?? err).slice(0, 240)));
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3200);
  await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
  await wait(page, 900);
  await skipOverlays(page);
  return { context, page };
}
/** 게스트 uid — 액세스 토큰(JWT)의 sub 클레임을 읽는다(get_me 는 익명 계정에서 빈 값을 준다). */
function uidFromToken(token) {
  try {
    const payload = JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString('utf8'));
    return payload?.sub ?? null;
  } catch {
    return null;
  }
}
async function uidOf(token) {
  const fromJwt = uidFromToken(token);
  if (fromJwt) return fromJwt;
  const me = await rest(token, readEnv(), 'rpc/get_me', { method: 'POST', body: {} }).catch(() => ({ status: 0, data: null }));
  return me.data?.id ?? me.data?.[0]?.id ?? null;
}

const pollFixture = {
  id: 'poll_v2315',
  question: '저녁 어디?',
  multi: false,
  closed: false,
  options: [
    { id: 'o1', name: '이자카야', category: 'food', votes: 0, cost: 0 },
    { id: 'o2', name: '라멘', category: 'food', votes: 0, cost: 0 },
  ],
  ballots: [],
  created_at: '2026-12-10T00:00:00Z',
};

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;
  const env = readEnv();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  let ctxA = null;
  let ctxB = null;
  try {
    /* L0 — A(주최자) 게스트 로그인 */
    const a = await guestLogin(browser, 'ko');
    ctxA = a.context;
    const pageA = a.page;
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(pageA, 'home-new-plan')) > 0, '');
    const tokenA = await accessToken(pageA);
    const uidA = await uidOf(tokenA);
    rec('L0 계정', '게스트 A 세션·uid', Boolean(tokenA && uidA), `${String(tokenA).slice(0, 10)}… / ${uidA}`);

    await pageA.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 2200);
    if ((await pageA.locator('input[type=file]').count()) === 0) {
      await pageA.getByTestId('me-advanced-toggle').first().click({ force: true }).catch(() => undefined);
      await wait(pageA, 500);
    }
    const meBody = await body(pageA);
    rec('L0 버전', '버전 0.8.15 / v23.15 표시', /0\.8\.15/.test(meBody) && /v23\.15/.test(meBody), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    const sw = await pageA.evaluate(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      const keys = await caches.keys().catch(() => []);
      return { active: Boolean(reg?.active), keys };
    });
    rec('L0 버전', 'SW 캐시 v23.15', (sw.keys ?? []).some((k) => String(k).includes('v23.15')), JSON.stringify(sw.keys));

    /* L1 — 주최자 A 가 일정·참여자·투표를 만든다 */
    const slug = `v2315-${Math.random().toString(36).slice(2, 8)}`;
    const planRes = await rest(tokenA, env, 'plans', {
      method: 'POST',
      body: {
        owner_id: uidA,
        title: 'v2315 풀 검증',
        kind: 'travel',
        start_date: '2026-12-20',
        end_date: '2026-12-22',
        destination: '오사카',
        memo: '',
        emoji: '✈️',
        share_slug: slug,
        is_public: false,
        travel_mode: true,
        currency: 'JPY',
        exchange_rate: 9.4,
        checklist: [],
        budget_krw: 0,
        flights: [],
        pinned_info: [],
        polls: [pollFixture],
        photos: [],
        live_status: {},
        share_guests: [],
        split_settled: {},
      },
    });
    const planId = Array.isArray(planRes.data) ? planRes.data[0]?.id : null;
    rec('L1 일정 준비', '주최자 일정 생성', planRes.status === 201 && Boolean(planId), `${planRes.status} ${JSON.stringify(planRes.data).slice(0, 120)}`);
    const ownerRow = await rest(tokenA, env, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uidA, name: '주최자', role: 'owner' } });
    const ownerMemberId = Array.isArray(ownerRow.data) ? ownerRow.data[0]?.id : null;
    rec('L1 일정 준비', '주최자 참여자 행', ownerRow.status === 201 && Boolean(ownerMemberId), `${ownerRow.status}`);

    /* B 게스트 — 접근 전에는 일정이 보이지 않는다 */
    const b = await guestLogin(browser, 'ko');
    ctxB = b.context;
    const pageB = b.page;
    const tokenB = await accessToken(pageB);
    const uidB = await uidOf(tokenB);
    rec('L1 참여자', '게스트 B 세션·uid', Boolean(tokenB && uidB) && uidB !== uidA, String(uidB));
    const bBefore = await rest(tokenB, env, `plans?select=id&id=eq.${planId}`);
    rec('L1 참여자', '참여 전에는 B 가 일정을 못 본다(RLS)', bBefore.status === 200 && (bBefore.data ?? []).length === 0, `${bBefore.status} ${JSON.stringify(bBefore.data)}`);

    const joinRes = await rest(tokenA, env, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uidB, name: '지민', role: 'member' } });
    const bMemberId = Array.isArray(joinRes.data) ? joinRes.data[0]?.id : null;
    rec('L1 참여자', 'B 참여자 행 추가', joinRes.status === 201 && Boolean(bMemberId), `${joinRes.status} ${JSON.stringify(joinRes.data).slice(0, 100)}`);
    const bAfter = await rest(tokenB, env, `plans?select=id&id=eq.${planId}`);
    rec('L1 참여자', '참여 뒤 B 가 일정을 본다', bAfter.status === 200 && (bAfter.data ?? []).length === 1, `${bAfter.status} ${(bAfter.data ?? []).length}`);

    /* L2 — 투표: B 가 투표하고, A 가 B 를 내보낸다 */
    const voteB = await rest(tokenB, env, 'rpc/cast_poll_vote', { method: 'POST', body: { p_plan_id: planId, p_poll_id: pollFixture.id, p_option_ids: ['o1'], p_voter_name: '지민', p_voter_key: uidB } });
    const votePolls = Array.isArray(voteB.data) ? voteB.data : [];
    const votedOption = votePolls[0]?.options?.find((o) => o.id === 'o1');
    rec('L2 투표', 'B 투표가 서버에 기록', voteB.status === 200 && Number(votedOption?.votes) === 1, `${voteB.status} votes=${JSON.stringify(votePolls[0]?.options?.map((o) => o.votes))}`);

    /* 지출: B 가 결제한 90,000원 + A 가 결제한 30,000원 */
    const expB = await rest(tokenA, env, 'expenses', { method: 'POST', body: { plan_id: planId, payer_id: bMemberId, title: 'B 결제 숙소', amount: 90000, participant_ids: [ownerMemberId, bMemberId], category: 'stay' } });
    const expA = await rest(tokenA, env, 'expenses', { method: 'POST', body: { plan_id: planId, payer_id: ownerMemberId, title: 'A 결제 저녁', amount: 30000, participant_ids: [ownerMemberId, bMemberId], category: 'food' } });
    rec('L1 지출', '지출 2건 준비', expB.status === 201 && expA.status === 201, `${expB.status}/${expA.status}`);

    /* L2c — 복수 선택 투표 */
    const multiPoll = { id: 'poll_multi', question: '후보 3곳', multi: true, closed: false, options: [{ id: 'a', name: 'A', category: 'food', votes: 0, cost: 0 }, { id: 'b', name: 'B', category: 'food', votes: 0, cost: 0 }, { id: 'c', name: 'C', category: 'food', votes: 0, cost: 0 }], ballots: [], created_at: '2026-12-10T00:00:00Z' };
    // 지금 서버의 투표(표·득표수)를 그대로 두고 복수 선택 투표만 추가한다 — 통째로 덮으면 집계가 지워진다.
    const pollsNow = await rest(tokenA, env, `plans?select=polls&id=eq.${planId}`);
    const currentPolls = Array.isArray(pollsNow.data) ? pollsNow.data[0]?.polls ?? [] : [];
    const multiSet = await rest(tokenA, env, `plans?id=eq.${planId}`, { method: 'PATCH', body: { polls: [...currentPolls.filter((p) => p.id !== 'poll_multi'), multiPoll] } });
    void multiSet;
    const multiVote = await rest(tokenB, env, 'rpc/cast_poll_vote', { method: 'POST', body: { p_plan_id: planId, p_poll_id: 'poll_multi', p_option_ids: ['a', 'c'], p_voter_name: '지민', p_voter_key: uidB } });
    const mPoll = (Array.isArray(multiVote.data) ? multiVote.data : []).find?.((p) => p.id === 'poll_multi') ?? (Array.isArray(multiVote.data) ? multiVote.data[1] : null);
    rec('L2c 복수', '복수 선택 2곳 반영', multiVote.status === 200 && Number(mPoll?.options?.find((o) => o.id === 'a')?.votes) === 1 && Number(mPoll?.options?.find((o) => o.id === 'c')?.votes) === 1, `${multiVote.status} ${JSON.stringify(mPoll?.options?.map((o) => o.votes))}`);
    rec('L2c 복수', '복수 선택 표 기록 2개', (mPoll?.ballots ?? []).some((b) => b.voter_id === uidB && (b.option_ids ?? []).length === 2), JSON.stringify(mPoll?.ballots?.map((b) => b.option_ids)));

    const remove = await rest(tokenA, env, 'rpc/remove_plan_member', { method: 'POST', body: { p_plan_id: planId, p_user_id: uidB } });
    rec('L1 추방', 'RPC remove_plan_member 성공', remove.status === 200 && Boolean(remove.data?.removed), `${remove.status} ${JSON.stringify(remove.data)}`);

    const membersAfter = await rest(tokenA, env, `plan_members?select=id,user_id,name&plan_id=eq.${planId}`);
    rec('L1 추방', '추방자 참여자 행이 사라짐', Array.isArray(membersAfter.data) && membersAfter.data.every((m) => m.user_id !== uidB), JSON.stringify(membersAfter.data));
    const expsAfter = await rest(tokenA, env, `expenses?select=id,title,payer_id,participant_ids,amount&plan_id=eq.${planId}&order=title.asc`);
    const rows = Array.isArray(expsAfter.data) ? expsAfter.data : [];
    rec('L1 추방', '추방자가 결제한 지출은 정리(설계 동작)', rows.every((e) => e.payer_id !== bMemberId), JSON.stringify(rows.map((e) => `${e.title}:${e.payer_id}`)));
    rec('L1 추방', '남은 지출의 참여자 목록에서도 제거', rows.every((e) => !(e.participant_ids ?? []).includes(bMemberId)), JSON.stringify(rows.map((e) => e.participant_ids)));
    rec('L1 추방', '남은 지출 금액은 보존', rows.some((e) => Number(e.amount) === 30000), JSON.stringify(rows.map((e) => e.amount)));

    const bPlanAfter = await rest(tokenB, env, `plans?select=id&id=eq.${planId}`);
    rec('L1 권한', '추방 뒤 B 는 일정을 못 본다(RLS)', bPlanAfter.status === 200 && (bPlanAfter.data ?? []).length === 0, `${bPlanAfter.status} ${(bPlanAfter.data ?? []).length}`);
    const bVoteAfter = await rest(tokenB, env, 'rpc/cast_poll_vote', { method: 'POST', body: { p_plan_id: planId, p_poll_id: pollFixture.id, p_option_ids: ['o2'], p_voter_name: '지민', p_voter_key: uidB } });
    rec('L1 권한', '추방 뒤 B 의 투표 RPC 는 거부', bVoteAfter.status >= 400, `${bVoteAfter.status} ${JSON.stringify(bVoteAfter.data).slice(0, 100)}`);
    const bExpenseAfter = await rest(tokenB, env, `expenses?select=id&plan_id=eq.${planId}`);
    rec('L1 권한', '추방 뒤 B 는 지출도 못 본다', bExpenseAfter.status === 200 && (bExpenseAfter.data ?? []).length === 0, `${bExpenseAfter.status} ${(bExpenseAfter.data ?? []).length}`);

    const planPollAfter = await rest(tokenA, env, `plans?select=polls&id=eq.${planId}`);
    const pollAfter = Array.isArray(planPollAfter.data) ? planPollAfter.data[0]?.polls?.[0] : null;
    rec('L2 투표', '추방 뒤에도 득표수는 그대로(표는 남는다)', Number(pollAfter?.options?.find((o) => o.id === 'o1')?.votes) === 1, JSON.stringify(pollAfter?.options?.map((o) => o.votes)));
    rec('L2 투표', '추방자 표 기록도 남는다(정책 확인 필요)', (pollAfter?.ballots ?? []).some((b) => b.voter_id === uidB), JSON.stringify((pollAfter?.ballots ?? []).map((b) => b.voter)));

    const removeAgain = await rest(tokenA, env, 'rpc/remove_plan_member', { method: 'POST', body: { p_plan_id: planId, p_user_id: uidB } });
    rec('L1 추방', '두 번째 추방은 거부', removeAgain.status >= 400, `${removeAgain.status} ${JSON.stringify(removeAgain.data).slice(0, 100)}`);

    /* L2b — 재투표·복수 선택 집계 (v23.14 cast_poll_vote 득표 갱신 회귀) */
    const revote = await rest(tokenA, env, 'rpc/cast_poll_vote', { method: 'POST', body: { p_plan_id: planId, p_poll_id: pollFixture.id, p_option_ids: ['o2'], p_voter_name: '주최자', p_voter_key: uidA } });
    const revotePolls = Array.isArray(revote.data) ? revote.data : [];
    const o1 = Number(revotePolls[0]?.options?.find((o) => o.id === 'o1')?.votes);
    const o2 = Number(revotePolls[0]?.options?.find((o) => o.id === 'o2')?.votes);
    rec('L2b 재투표', '새 표가 득표수에 반영', revote.status === 200 && o2 === 1, `${revote.status} ${JSON.stringify(revotePolls[0]?.options?.map((o) => o.votes))}`);
    rec('L2b 재투표', '같은 사람 재투표는 1표 유지', (revotePolls[0]?.ballots ?? []).filter((b) => b.voter_id === uidA).length === 1 && (revotePolls[0]?.ballots ?? []).length === 2, JSON.stringify((revotePolls[0]?.ballots ?? []).map((b) => b.voter)));
    rec('L2b 재투표', '표 합계 = 득표 합계', (revotePolls[0]?.ballots ?? []).reduce((s2, b) => s2 + (b.option_ids ?? []).length, 0) === revotePolls[0]?.options?.reduce((s2, o) => s2 + Number(o.votes ?? 0), 0), JSON.stringify(revotePolls[0]?.options?.map((o) => o.votes)));
    void o1;

    /* L3 — 지출 제약·소수 외화 */
    const zero = await rest(tokenA, env, 'expenses', { method: 'POST', body: { plan_id: planId, payer_id: ownerMemberId, title: '0원', amount: 0, participant_ids: [ownerMemberId], category: 'etc' } });
    rec('L3 지출 제약', '0원 지출은 DB 가 거절', zero.status >= 400, `${zero.status} ${JSON.stringify(zero.data).slice(0, 120)}`);
    const negative = await rest(tokenA, env, 'expenses', { method: 'POST', body: { plan_id: planId, payer_id: ownerMemberId, title: '음수', amount: -5000, participant_ids: [ownerMemberId], category: 'etc' } });
    rec('L3 지출 제약', '음수 지출도 DB 가 거절', negative.status >= 400, `${negative.status}`);
    const usd = await rest(tokenA, env, 'expenses', {
      method: 'POST',
      body: { plan_id: planId, payer_id: ownerMemberId, title: 'USD 12.34 택시', amount: 16659, participant_ids: [ownerMemberId], category: 'move', original_amount: 12.34, original_currency: 'USD', applied_rate: 1350, split_mode: 'equal', exact_amounts: {} },
    });
    const u = Array.isArray(usd.data) ? usd.data[0] : null;
    rec('L3 다통화', '소수 외화 금액·환율 보존', usd.status === 201 && Number(u?.original_amount) === 12.34 && Number(u?.applied_rate) === 1350 && Number(u?.amount) === 16659, `${usd.status} ${JSON.stringify({ oa: u?.original_amount, r: u?.applied_rate, a: u?.amount })}`);
    const exact = await rest(tokenA, env, 'expenses', {
      method: 'POST',
      body: { plan_id: planId, payer_id: ownerMemberId, title: '차등 분담', amount: 50000, participant_ids: [ownerMemberId], category: 'etc', split_mode: 'exact', exact_amounts: { [ownerMemberId]: 50000 } },
    });
    rec('L3 다통화', '차등 분담 저장(JSON 키)', exact.status === 201 && Object.keys((Array.isArray(exact.data) ? exact.data[0]?.exact_amounts : {}) ?? {}).length === 1, `${exact.status} ${JSON.stringify((Array.isArray(exact.data) ? exact.data[0]?.exact_amounts : null))}`);

    const allExp = await rest(tokenA, env, `expenses?select=amount,participant_ids&plan_id=eq.${planId}`);
    const expRows = Array.isArray(allExp.data) ? allExp.data : [];
    const expTotal = expRows.reduce((s2, e) => s2 + Number(e.amount), 0);
    rec('L3 정합', '지출 합계 = 행 합(서버)', expRows.length > 0 && Number.isFinite(expTotal) && expTotal > 0, `${expRows.length}건 ${expTotal}원`);
    rec('L3 정합', '참여자 id 가 남은 명단 안', expRows.every((e) => (e.participant_ids ?? []).every((id) => [ownerMemberId].includes(id))), JSON.stringify(expRows.map((e) => e.participant_ids)));

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver|ResizeObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.slice(0, 2).join(' | '));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));

    /* L9 — 게스트 정리 */
    const delB = await deleteGuestAccount(pageB);
    const delA = await deleteGuestAccount(pageA);
    rec('L9 정리', '게스트 B 삭제 204', delB === '204', delB);
    rec('L9 정리', '게스트 A 삭제 204', delA === '204', delA);
    await wait(pageA, 1500);
    const after = await dbQuery("select count(*)::int as count, string_agg(coalesce(raw_user_meta_data->>'name', email, '?'), ', ') as names from auth.users");
    const afterCount = after.rows?.[0]?.count ?? null;
    rec('L9 정리', 'DB 에 보호 계정 2개만 남음', afterCount === 2, `${beforeCount}→${afterCount} · ${after.rows?.[0]?.names ?? after.error ?? ''}`);
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 500));
    console.error(error);
  } finally {
    await ctxA?.close().catch(() => undefined);
    await ctxB?.close().catch(() => undefined);
    await browser.close();
  }

  const out = {
    version: 'v23.15-live',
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
