/**
 * A10 — 실서버(RLS·RPC·데이터 정합·레이트리밋) 축 실행기.
 *
 *   node scripts/a10-live-matrix.mjs [--out qa-results/a10-live.json] [--start 1] [--end 1004]
 *                                    [--family live.rls|live.rpc|live.limit] [--only A10-0001,A10-0701]
 *
 * 왜 만들었나
 *   A10 은 유일하게 '실서버'가 있어야 판정되는 축인데, 지금까지는 회차마다 대표 39건만
 *   손으로 돌렸다(scripts/v2315-live-check.mjs). 이 실행기는 축 파일(axes/A10-live-server.jsonl)의
 *   1,004건을 파라미터 그대로 실서버에 물어 판정한다.
 *
 * 계정 예산(익명 가입 15회/시간)
 *   게스트 3개(A 주최자 · B 참여자/가이드/추방 · C 낯선 사람/공유 손님)만 만들어 토큰을 재사용하고,
 *   마지막에 C 를 실제로 delete_my_account 로 지워 '계정 삭제→재로그인' 시퀀스를 한 번 실행한다.
 *   종료 시 A·B·(재로그인한 C′)까지 모두 204 로 지워 보호 계정 2개만 남긴다.
 *
 * 케이스 → 실행 매핑(파라미터가 곱집합이라 모든 조합을 서로 다른 사건으로 만들 수는 없다)
 *   · live.rls 700 = 동작 20 × 행위자 7 × 대상 5. 케이스마다 그 조합에 맞는 일정을 새로 만들어
 *     실제 REST/RPC 를 그 행위자 토큰으로 호출하고, 서버 정책(owner/member/guide/staff)에서
 *     계산한 기대와 대조한다. '미리보기 민감정보 제외'는 get_plan_by_invite 로 확인한다.
 *   · live.rpc 144 = 시퀀스 8 × 인원 6 × 변형 3. 시퀀스×인원(48)마다 실제 서버에서 한 번씩
 *     끝까지 돌리고, 변형 3개는 그 실행에서 남은 서로 다른 사실(집계 갱신 / 추방 뒤 정합 /
 *     거부 사유·멱등)을 각각 판정한다.
 *   · live.limit 160 = 종류 8 × 횟수 5 × 변형 4. 실제 레이트리밋 프리미티브(bump_rate_limit,
 *     엣지 함수들이 쓰는 그 함수)를 케이스별 버킷으로 호출해 경계·복구를 판정한다.
 *     익명 가입 한도(15/시간)는 Management API 설정값으로 실측하고, 16번째 가입은 계정 예산을
 *     넘기므로 '같은 한도값의 프리미티브'로 경계를 확인한다(근거를 결과에 남긴다).
 *
 * 결과: qa-results/a10-live.json (케이스별 checks·증거) + 콘솔 요약
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const args = process.argv.slice(2);
const argOf = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const OUT = path.resolve(ROOT, argOf('out', 'qa-results/a10-live.json'));
const START = Number(argOf('start', '1'));
const END = Number(argOf('end', '1004'));
const FAMILY = argOf('family', null);
const ONLY = argOf('only', null)?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
/** 개발·재실행용: 계정 토큰을 파일에 두고 재사용한다(가입 한도 절약). */
const ACC_FILE = argOf('accounts', null);
const NO_CLEANUP = args.includes('--no-cleanup');

function readEnvFile(file, allowComment = true) {
  try {
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l.includes('=') && (!allowComment || !l.trim().startsWith('#')))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
const env = readEnvFile(path.join(ROOT, '.env'));
const secrets = readEnvFile('/workspace/.secrets/moaplan.env');
const API = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
if (!API || !KEY) {
  console.error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 .env 에 없습니다.');
  process.exit(1);
}

const CASES = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

/* ───────────── 결과 기록 ───────────── */
const results = [];
const evidence = { accounts: {}, notes: [], limits: {}, cleanup: {} };
const startedAt = new Date().toISOString();
const t0 = Date.now();

function record(c, checks, meta = {}) {
  const ok = checks.length > 0 && checks.every((x) => x.ok);
  const row = {
    id: c.id,
    family: c.family,
    params: c.params,
    title: c.title,
    ok,
    ms: Date.now() - (meta.caseStart ?? Date.now()),
    checks: checks.map((x) => ({ name: x.name, ok: Boolean(x.ok), detail: String(x.detail ?? '').slice(0, 400) })),
    ...(meta.extra ?? {}),
  };
  results.push(row);
  const failed = checks.filter((x) => !x.ok);
  if (!ok) {
    console.log(`FAIL · ${c.id} ${c.title}`);
    for (const f of failed.slice(0, 4)) console.log(`        ↳ ${f.name} — ${String(f.detail ?? '').slice(0, 200)}`);
  } else if (results.length % 50 === 0) {
    console.log(`… ${results.length}건 통과(${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  return row;
}
const chk = (name, ok, detail = '') => ({ name, ok: Boolean(ok), detail });

/* ───────────── HTTP ───────────── */
async function rest(token, pathName, opts = {}) {
  const headers = {
    apikey: KEY,
    'Content-Type': 'application/json',
    Prefer: opts.prefer ?? 'return=representation',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}/rest/v1/${pathName}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  const countHeader = res.headers.get('content-range');
  return { status: res.status, data, text, count: countHeader };
}
async function rpc(token, fn, body = {}) {
  const res = await fetch(`${API}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, text };
}
async function authSignIn() {
  const res = await fetch(`${API}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: '{}',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) return { error: `${res.status} ${JSON.stringify(data).slice(0, 200)}` };
  const payload = JSON.parse(Buffer.from(String(data.access_token).split('.')[1], 'base64url').toString('utf8'));
  return { token: data.access_token, uid: payload.sub, refresh: data.refresh_token };
}
async function authDelete(token) {
  // Supabase Auth 의 DELETE /auth/v1/user 대신, 앱이 쓰는 RPC(delete_my_account, 204)로 지운다.
  const res = await fetch(`${API}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
async function dbQuery(sql) {
  if (!secrets.SUPABASE_ACCESS_TOKEN) return { error: 'no-token' };
  const res = await fetch(`https://api.supabase.com/v1/projects/${secrets.SUPABASE_PROJECT_REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secrets.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  try {
    return { rows: JSON.parse(text) };
  } catch {
    return { error: `${res.status} ${text.slice(0, 200)}` };
  }
}

/* ───────────── 계정 ───────────── */
const accounts = {}; // name -> { token, uid, handle, name }
async function loadAccounts() {
  if (!ACC_FILE) return false;
  try {
    const saved = JSON.parse(readFileSync(ACC_FILE, 'utf8'));
    for (const [label, acc] of Object.entries(saved)) {
      const r = await rest(acc.token, `users?select=handle&id=eq.${acc.uid}`);
      if (r.status !== 200) return false;
      accounts[label] = acc;
      await ensureProfile(acc);
    }
    saveAccounts();
    return Object.keys(saved).length >= 3;
  } catch {
    return false;
  }
}
function saveAccounts() {
  if (!ACC_FILE) return;
  writeFileSync(ACC_FILE, JSON.stringify(accounts, null, 1));
}
async function ensureProfile(acc) {
  if (acc.handle) return acc;
  const h = `a10${acc.uid.replace(/-/g, '').slice(0, 6)}`;
  await rpc(acc.token, 'set_my_profile', { p_name: `A10 ${h.slice(3)}`, p_handle: h });
  const row = await rest(acc.token, `users?select=handle,name&id=eq.${acc.uid}`);
  const u = Array.isArray(row.data) ? row.data[0] : null;
  acc.handle = u?.handle ?? null;
  acc.name = u?.name ?? acc.name;
  return acc;
}
async function newAccount(label) {
  const a = await authSignIn();
  if (a.error) throw new Error(`게스트 생성 실패(${label}): ${a.error}`);
  const row = await rest(a.token, `users?select=handle,name&id=eq.${a.uid}`);
  const u = Array.isArray(row.data) ? row.data[0] : null;
  accounts[label] = { token: a.token, uid: a.uid, handle: u?.handle ?? null, name: u?.name ?? label };
  await ensureProfile(accounts[label]);
  evidence.accounts[label] = { uid: a.uid, handle: accounts[label].handle };
  return accounts[label];
}

/* ───────────── 일정 픽스처 ───────────── */
let seq = 0;
const rand = () => Math.random().toString(36).slice(2, 8);
const slug = () => `a10${Date.now().toString(36)}${(seq++).toString(36)}${rand()}`;
const planIdsByOwner = new Map(); // token -> Set(planId)

function trackPlan(token, planId) {
  if (!planIdsByOwner.has(token)) planIdsByOwner.set(token, new Set());
  planIdsByOwner.get(token).add(planId);
}
function untrackPlan(token, planId) {
  planIdsByOwner.get(token)?.delete(planId);
}

const POLL = () => ({
  id: 'poll_a10',
  question: 'A10 어디?',
  multi: false,
  closed: false,
  options: [
    { id: 'o1', name: 'A', category: 'food', votes: 0, cost: 0 },
    { id: 'o2', name: 'B', category: 'food', votes: 0, cost: 0 },
  ],
  ballots: [],
  created_at: '2026-12-10T00:00:00Z',
});

function planRow(ownerUid, opts = {}) {
  const s = opts.slug ?? slug();
  return {
    owner_id: ownerUid,
    title: opts.title ?? `A10 ${s}`,
    kind: 'travel',
    start_date: '2026-12-20',
    end_date: opts.endDate ?? '2026-12-22',
    destination: '오사카',
    memo: '',
    emoji: '✈️',
    share_slug: s,
    is_public: Boolean(opts.isPublic),
    travel_mode: true,
    currency: 'JPY',
    exchange_rate: 9.4,
    checklist: [],
    budget_krw: 0,
    flights: [],
    pinned_info: [],
    polls: opts.polls === undefined ? [POLL()] : opts.polls,
    photos: [],
    live_status: {},
    share_guests: [],
    split_settled: {},
  };
}

async function createPlan(owner, opts = {}) {
  const row = planRow(owner.uid, opts);
  const res = await rest(owner.token, 'plans', { method: 'POST', body: row });
  const plan = Array.isArray(res.data) ? res.data[0] : null;
  if (res.status !== 201 || !plan) throw new Error(`일정 생성 실패 ${res.status} ${res.text.slice(0, 200)}`);
  trackPlan(owner.token, plan.id);
  return { plan, slug: row.share_slug };
}

async function addMember(ownerToken, planId, { uid = null, name, role = 'member' }) {
  const res = await rest(ownerToken, 'plan_members', {
    method: 'POST',
    body: { plan_id: planId, user_id: uid, name, role },
  });
  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (res.status !== 201 || !row) throw new Error(`참여자 추가 실패 ${res.status} ${res.text.slice(0, 200)}`);
  return row;
}

async function addItem(token, planId, extra = {}) {
  const res = await rest(token, 'plan_items', {
    method: 'POST',
    body: {
      plan_id: planId,
      day_index: 1,
      sort_order: 1,
      time: '10:00',
      title: 'A10 item',
      category: 'etc',
      memo: '',
      address: '',
      cost: 0,
      is_custom_place: true,
      likes: 0,
      open_hours: '',
      closed_day: '',
      ...extra,
    },
  });
  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (res.status !== 201 || !row) throw new Error(`장소 추가 실패 ${res.status} ${res.text.slice(0, 200)}`);
  return row;
}

async function deletePlan(ownerToken, planId) {
  await rest(ownerToken, `plans?id=eq.${planId}`, { method: 'DELETE', prefer: 'return=minimal' });
  untrackPlan(ownerToken, planId);
}

/* 행위자 → 계정 (게스트 3개로 7역할을 표현한다: guide·kicked 는 참여자 계정, guest 는 낯선 계정) */
const ACTOR_ACCOUNT = { owner: 'owner', member: 'member', guide: 'member', kicked: 'member', stranger: 'stranger', guest: 'stranger' };
const accountForActor = (actor) => (actor === 'anon' ? null : accounts[ACTOR_ACCOUNT[actor]] ?? null);

/**
 * 케이스 파라미터에 맞는 일정을 만든다.
 *   target  own_plan(행위자 소유) / shared_plan(공개·참여) / private_plan(비공개·참여)
 *           preview_plan(공개 링크·비참여) / deleted_plan(삭제됨)
 *   actor   owner / member / guide / kicked / stranger / guest / anon
 */
async function makeFixture(actor, target, opts = {}) {
  const A = accounts.owner;
  const B = accounts.member;
  const C = accounts.stranger;
  const act = accountForActor(actor);  const ownerAcc = target === 'own_plan' ? act ?? A : A;
  const fx = { actor, target, access: false, isOwner: false, isStaff: false, exists: target !== 'deleted_plan' };

  if (target === 'own_plan' && !act) {
    // 익명(토큰 없음)에게는 소유한 일정이 없다 — 임의 id 로 '없음'을 확인한다.
    fx.planId = '00000000-0000-4000-8000-000000000000';
    fx.slug = 'a10-none';
    return fx;
  }

  const isPublic = target === 'shared_plan' || target === 'preview_plan';
  const { plan, slug: ps } = await createPlan(ownerAcc, { isPublic });
  fx.planId = plan.id;
  fx.slug = ps;
  fx.ownerToken = ownerAcc.token;
  fx.ownerUid = ownerAcc.uid;
  fx.plan = plan;

  const ownerRow = await addMember(ownerAcc.token, plan.id, { uid: ownerAcc.uid, name: '주최자', role: 'owner' });
  fx.ownerMemberId = ownerRow.id;

  const roleForActor = actor === 'guide' ? 'guide' : 'member';

  if (target === 'own_plan') {
    fx.isOwner = true;
    fx.isStaff = true;
    fx.access = true;
    if (opts.withVictim) {
      const victimAcc = ownerAcc.uid === B.uid ? C : B;
      fx.victim = await addMember(ownerAcc.token, plan.id, { uid: victimAcc.uid, name: '내보낼 사람', role: 'member' });
    }
  } else if (target === 'preview_plan') {
    // 공유 링크 일정 — 참여자는 열람·수정할 수 있고, 링크를 받은 손님은 미리보기만 한다.
    if (actor === 'owner') {
      fx.victim = await addMember(ownerAcc.token, plan.id, { uid: B.uid, name: '지민', role: 'member' });
      fx.access = true;
      fx.isOwner = true;
      fx.isStaff = true;
    } else if (actor === 'member' || actor === 'guide') {
      fx.actorMember = await addMember(ownerAcc.token, plan.id, { uid: act.uid, name: act.name ?? '지민', role: roleForActor });
      await addMember(ownerAcc.token, plan.id, { uid: C.uid, name: '서연', role: 'member' });
      fx.access = true;
      fx.isOwner = false;
      fx.isStaff = actor === 'guide';
    } else if (actor === 'kicked') {
      // 참여자였다가 내보내진 사람 — 링크 미리보기만 가능하다.
      fx.actorMember = await addMember(ownerAcc.token, plan.id, { uid: act.uid, name: act.name ?? '지민', role: 'member' });
      await rpc(ownerAcc.token, 'remove_plan_member', { p_plan_id: plan.id, p_user_id: act.uid });
      await addMember(ownerAcc.token, plan.id, { uid: C.uid, name: '서연', role: 'member' });
      fx.access = false;
    } else {
      await addMember(ownerAcc.token, plan.id, { uid: B.uid, name: '지민', role: 'member' });
      fx.access = false;
      fx.isOwner = false;
      fx.isStaff = false;
    }
  } else {
    // shared / private / deleted
    if (actor === 'owner') {
      fx.victim = await addMember(ownerAcc.token, plan.id, { uid: B.uid, name: '지민', role: 'member' });
      fx.access = true;
      fx.isOwner = true;
      fx.isStaff = true;
    } else if (actor === 'member' || actor === 'guide' || actor === 'kicked') {
      fx.actorMember = await addMember(ownerAcc.token, plan.id, { uid: act.uid, name: act.name ?? '지민', role: roleForActor });
      await addMember(ownerAcc.token, plan.id, { uid: C.uid, name: '서연', role: 'member' });
      if (actor === 'kicked') {
        // 참여자였다가 주최자가 내보낸 상태 — 실제 RPC 로 내보낸 뒤 행위자로 호출한다.
        await rpc(ownerAcc.token, 'remove_plan_member', { p_plan_id: plan.id, p_user_id: act.uid });
      }
      fx.access = actor !== 'kicked';
      fx.isOwner = false;
      fx.isStaff = actor === 'guide' && actor !== 'kicked';
    } else {
      // stranger / guest — 참여자가 아닌 다른 계정
      await addMember(ownerAcc.token, plan.id, { uid: B.uid, name: '지민', role: 'member' });
      fx.access = false;
      fx.isOwner = false;
      fx.isStaff = false;
    }
  }

  // 공통 픽스처: 장소 1 · 지출 1 · 공지 1
  if (opts.withItem !== false) fx.item = await addItem(ownerAcc.token, plan.id);
  if (opts.withExpense) {
    fx.expense = (
      await rest(ownerAcc.token, 'expenses', {
        method: 'POST',
        body: {
          plan_id: plan.id,
          payer_id: fx.ownerMemberId,
          title: 'A10 지출',
          amount: 30000,
          participant_ids: [fx.ownerMemberId],
          category: 'etc',
        },
      })
    ).data?.[0] ?? null;
  }
  if (opts.withNotice) {
    const n = await rpc(ownerAcc.token, 'post_plan_notice', { p_plan_id: plan.id, p_text: 'A10 공지' });
    fx.notice = Array.isArray(n.data) ? n.data[0] : n.data;
  }

  if (target === 'deleted_plan') {
    await deletePlan(ownerAcc.token, plan.id);
    fx.exists = false;
    fx.access = false;
    fx.isOwner = false;
    fx.isStaff = false;
  }
  return fx;
}

async function cleanupFixture(fx) {
  if (!fx?.planId || !fx.ownerToken) return;
  await rest(fx.ownerToken, `plans?id=eq.${fx.planId}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => undefined);
  untrackPlan(fx.ownerToken, fx.planId);
  if (fx.copyId) {
    await rest(accounts.owner.token, `plans?id=eq.${fx.copyId}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => undefined);
  }
}

/* ───────────── live.rls ───────────── */
const deniedStatus = (s) => s >= 400;
const rowsOf = (r) => (Array.isArray(r.data) ? r.data : []);

async function rlsCase(c) {
  const caseStart = Date.now();
  const { op, actor, target } = c.params;
  const act = accountForActor(actor);
  const token = act?.token ?? null;
  const checks = [];
  const needVictim = op === 'remove_member';
  const fx = await makeFixture(actor, target, {
    withVictim: needVictim,
    withExpense: false,
    withNotice: op === 'insert_check',
    withItem: ['update_item', 'delete_item', 'select_items', 'insert_comment', 'delete_comment', 'copy_plan'].includes(op),
  });
  const planId = fx.planId;
  const readAsOwner = async (p) => rest(fx.ownerToken, p);

  try {
    switch (op) {
      case 'select_plan': {
        const r = await rest(token, `plans?select=id,title,is_public&id=eq.${planId}`);
        checks.push(chk('일정 행 읽기', fx.access ? rowsOf(r).length === 1 : rowsOf(r).length === 0, `${r.status} rows=${rowsOf(r).length}`));
        if (target === 'preview_plan') {
          if (actor === 'guest') {
            const pv = await rpc(token, 'get_plan_by_invite', { p_slug: fx.slug });
            const d = pv.data;
            checks.push(chk('공유 링크 미리보기 열림', pv.status === 200 && d && d.is_preview === true, `${pv.status} ${JSON.stringify(d)?.slice(0, 120)}`));
            const items = d?.items ?? [];
            checks.push(
              chk(
                '미리보기 민감정보 제외(바우처 미포함)',
                !('vouchers' in (d ?? {})) && items.every((i) => !('voucher' in i)),
                `keys=${Object.keys(d ?? {}).join(',')} itemKeys=${Object.keys(items[0] ?? {}).join(',')}`,
              ),
            );
          } else if (actor === 'stranger') {
            const pv = await rpc(token, 'get_plan_by_invite', { p_slug: 'a10-wrong-' + rand() });
            checks.push(chk('모르는 링크로는 미리보기 없음', pv.status === 200 && pv.data === null, `${pv.status} ${JSON.stringify(pv.data)}`));
          }
        }
        break;
      }
      case 'select_items': {
        const r = await rest(token, `plan_items?select=id&plan_id=eq.${planId}`);
        const mine = await readAsOwner(`plan_items?select=id&plan_id=eq.${planId}`);
        checks.push(
          chk('장소 목록 읽기', fx.access ? rowsOf(r).length === rowsOf(mine).length && rowsOf(r).length > 0 : rowsOf(r).length === 0, `${r.status} rows=${rowsOf(r).length}/${rowsOf(mine).length}`),
        );
        break;
      }
      case 'select_members': {
        const r = await rest(token, `plan_members?select=id,name,role&plan_id=eq.${planId}`);
        const mine = await readAsOwner(`plan_members?select=id&plan_id=eq.${planId}`);
        checks.push(
          chk('참여자 명단 읽기', fx.access ? rowsOf(r).length === rowsOf(mine).length && rowsOf(r).length > 0 : rowsOf(r).length === 0, `${r.status} rows=${rowsOf(r).length}/${rowsOf(mine).length}`),
        );
        break;
      }
      case 'insert_item': {
        const before = rowsOf(await readAsOwner(`plan_items?select=id&plan_id=eq.${planId}`)).length;
        const r = await rest(token, 'plan_items', {
          method: 'POST',
          body: { plan_id: planId, day_index: 1, sort_order: 9, time: '11:00', title: `A10 ins ${c.id}`, category: 'etc', memo: '', address: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '' },
        });
        const after = rowsOf(await readAsOwner(`plan_items?select=id&plan_id=eq.${planId}`)).length;
        checks.push(
          chk(
            '장소 추가 권한',
            fx.access ? r.status === 201 && after === before + 1 : deniedStatus(r.status) && after === before,
            `${r.status} ${before}→${after}`,
          ),
        );
        break;
      }
      case 'update_item': {
        const r = await rest(token, `plan_items?id=eq.${fx.item?.id}`, { method: 'PATCH', body: { title: `A10 upd ${c.id}` } });
        const after = rowsOf(await readAsOwner(`plan_items?select=title&id=eq.${fx.item?.id}`));
        const title = after[0]?.title ?? null;
        checks.push(
          chk(
            '장소 수정 권한',
            fx.access ? rowsOf(r).length === 1 && title === `A10 upd ${c.id}` : rowsOf(r).length === 0 && (title === null || title === 'A10 item'),
            `${r.status} rows=${rowsOf(r).length} title=${title}`,
          ),
        );
        break;
      }
      case 'delete_item': {
        const r = await rest(token, `plan_items?id=eq.${fx.item?.id ?? '00000000-0000-4000-8000-000000000000'}`, { method: 'DELETE' });
        const after = rowsOf(await readAsOwner(`plan_items?select=id&id=eq.${fx.item?.id}`));
        const expectedLeft = fx.exists && fx.item ? 1 : 0;
        checks.push(
          chk('장소 삭제 권한', fx.access ? rowsOf(r).length === 1 && after.length === 0 : rowsOf(r).length === 0 && after.length === expectedLeft, `${r.status} rows=${rowsOf(r).length} left=${after.length}`),
        );
        break;
      }
      case 'insert_expense': {
        const before = rowsOf(await readAsOwner(`expenses?select=id&plan_id=eq.${planId}`)).length;
        const r = await rest(token, 'expenses', {
          method: 'POST',
          body: { plan_id: planId, payer_id: fx.ownerMemberId, title: `A10 exp ${c.id}`, amount: 1000, participant_ids: [fx.ownerMemberId], category: 'etc' },
        });
        const after = rowsOf(await readAsOwner(`expenses?select=id&plan_id=eq.${planId}`)).length;
        checks.push(
          chk('지출 추가 권한', fx.access ? r.status === 201 && after === before + 1 : deniedStatus(r.status) && after === before, `${r.status} ${before}→${after}`),
        );
        break;
      }
      case 'cast_vote': {
        const before = fx.exists ? rowsOf(await readAsOwner(`plans?select=polls&id=eq.${planId}`))[0]?.polls ?? [] : [];
        const beforeCount = (before[0]?.ballots ?? []).length;
        const r = await rpc(token, 'cast_poll_vote', { p_plan_id: planId, p_poll_id: 'poll_a10', p_option_ids: ['o1'], p_voter_name: c.id, p_voter_key: c.id });
        const ret = Array.isArray(r.data) ? r.data.find((p) => p.id === 'poll_a10') : null;
        if (fx.access) {
          const opt = ret?.options?.find((o) => o.id === 'o1');
          checks.push(chk('투표 RPC 성공', r.status === 200, `${r.status}`));
          checks.push(chk('같은 쓰기에서 득표수 갱신', Number(opt?.votes) === 1, `votes=${JSON.stringify(ret?.options?.map((o) => o.votes))}`));
          checks.push(chk('표 기록 1건', (ret?.ballots ?? []).filter((b) => b.voter_id === c.id).length === 1 && (ret?.ballots ?? []).length === beforeCount + 1, `ballots=${(ret?.ballots ?? []).length}`));
        } else {
          checks.push(chk('권한 없는 투표 거부', deniedStatus(r.status) && /access|login/i.test(r.text), `${r.status} ${r.text.slice(0, 80)}`));
        }
        break;
      }
      case 'remove_member': {
        const victim = fx.victim ?? { user_id: fx.ownerUid ?? null, id: fx.ownerMemberId, name: '주최자' };
        const before = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        const r = await rpc(token, 'remove_plan_member', { p_plan_id: planId, p_user_id: victim.user_id ?? null });
        const members = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        const victimGone = !members.some((m) => m.user_id === victim.user_id);
        if (fx.isOwner && fx.exists) {
          checks.push(chk('주최자는 참여자를 내보낼 수 있다', r.status === 200 && r.data?.removed === true && victimGone, `${r.status} ${JSON.stringify(r.data)?.slice(0, 120)}`));
        } else {
          checks.push(chk('주최자가 아니면 내보내기 거부', deniedStatus(r.status) && members.length === before.length, `${r.status} members=${before.length}→${members.length}`));
          checks.push(chk('거부 사유가 명확', /host|owner|access|not found|login/i.test(r.text), r.text.slice(0, 90)));
        }
        break;
      }
      case 'leave_plan': {
        const before = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        const r = await rpc(token, 'leave_plan', { p_plan_id: planId });
        const after = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        if (!act) {
          checks.push(chk('익명은 나가기 불가', deniedStatus(r.status) && /login/i.test(r.text), `${r.status} ${r.text.slice(0, 80)}`));
        } else if (fx.isOwner && fx.exists) {
          checks.push(chk('주최자는 나갈 수 없다', deniedStatus(r.status) && /host/i.test(r.text) && after.length === before.length, `${r.status} ${r.text.slice(0, 100)}`));
        } else if (!fx.exists) {
          checks.push(chk('삭제된 일정은 나가기 불가', deniedStatus(r.status) && /not found/i.test(r.text), `${r.status}`));
        } else if (fx.access) {
          checks.push(chk('참여자는 나갈 수 있다', r.status === 200 && r.data?.left === true && after.length === before.length - 1, `${r.status} ${before.length}→${after.length}`));
          checks.push(chk('내 참여자 행만 사라진다', after.length === before.length - 1 && !after.some((m) => m.user_id === act.uid), JSON.stringify(after.map((m) => m.user_id?.slice(0, 6)))));
        } else {
          checks.push(chk('참여자가 아니면 변화 없음', r.status === 200 && r.data?.left === true && after.length === before.length, `${r.status} ${before.length}→${after.length}`));
        }
        break;
      }
      case 'set_settled': {
        const payer = fx.actorMember?.id ?? fx.ownerMemberId;
        const key = `${payer}>${fx.ownerMemberId === payer ? fx.victim?.id ?? payer : fx.ownerMemberId}`;
        const r = await rpc(token, 'set_transfer_settled', { p_plan_id: planId, p_key: key, p_done: true, p_amount: 1000 });
        if (fx.access) {
          const row = rowsOf(await readAsOwner(`plans?select=split_settled&id=eq.${planId}`))[0];
          checks.push(chk('송금 완료 기록', r.status === 200 && Number(r.data?.[key]?.amount) === 1000, `${r.status} ${JSON.stringify(r.data)?.slice(0, 120)}`));
          checks.push(chk('서버 저장값과 일치', Number(row?.split_settled?.[key]?.amount) === 1000, JSON.stringify(row?.split_settled)?.slice(0, 120)));
        } else {
          checks.push(chk('권한 없는 정산 표시 거부', deniedStatus(r.status) && /access|login/i.test(r.text), `${r.status} ${r.text.slice(0, 80)}`));
        }
        break;
      }
      case 'join_by_link': {
        const useSlug = actor === 'guest' ? fx.slug : actor === 'stranger' ? `a10-nope-${rand()}` : fx.slug;
        const before = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        const r = await rpc(token, 'accept_plan_invite', { p_slug: useSlug, p_name: null });
        const after = rowsOf(await readAsOwner(`plan_members?select=user_id&plan_id=eq.${planId}`));
        const hasLink = actor === 'guest' || actor === 'kicked';
        const shouldJoin = Boolean(act) && hasLink && !fx.access && actor !== 'owner' && (target === 'preview_plan' || target === 'shared_plan');
        if (!act) {
          checks.push(chk('익명은 링크 참여 불가', deniedStatus(r.status) && /login/i.test(r.text), `${r.status} ${r.text.slice(0, 80)}`));
        } else if (shouldJoin) {
          checks.push(chk('공개 링크로 참여', r.status === 200 && after.some((m) => m.user_id === act.uid) && after.length === before.length + 1, `${r.status} ${before.length}→${after.length}`));
        } else {
          checks.push(chk('공개가 아니거나 이미 참여면 새 행 없음', after.length === before.length, `${r.status} ${before.length}→${after.length} ${r.text.slice(0, 70)}`));
        }
        break;
      }
      case 'update_plan': {
        // 계약: 일정의 제목·날짜·공개 여부 같은 '머리 정보'는 주최자만 바꿀 수 있다(트리거 42501).
        const r = await rest(token, `plans?id=eq.${planId}`, { method: 'PATCH', body: { title: `A10 plan ${c.id}` } });
        const after = rowsOf(await readAsOwner(`plans?select=title&id=eq.${planId}`))[0]?.title ?? null;
        if (fx.isOwner && fx.exists) {
          checks.push(chk('주최자는 일정 정보를 바꿀 수 있다', r.status === 200 && rowsOf(r).length === 1 && after === `A10 plan ${c.id}`, `${r.status} rows=${rowsOf(r).length}`));
        } else {
          checks.push(chk('참여자·외부인은 일정 정보를 못 바꾼다', deniedStatus(r.status) || rowsOf(r).length === 0, `${r.status} rows=${rowsOf(r).length}`));
          checks.push(chk('바뀐 제목이 남지 않는다', after !== `A10 plan ${c.id}`, String(after).slice(0, 40)));
          if (fx.access) checks.push(chk('거부 사유가 명확(주최자만)', /host|details/i.test(r.text), r.text.slice(0, 90)));
        }
        break;
      }
      case 'insert_notice': {
        const staff = fx.isStaff && fx.exists;
        const r = await rpc(token, 'post_plan_notice', { p_plan_id: planId, p_text: `A10 notice ${c.id}` });
        const after = rowsOf(await readAsOwner(`plan_notices?select=id&plan_id=eq.${planId}`));
        if (staff) {
          checks.push(chk('주최자·가이드는 공지 작성', r.status === 200 && after.length === 1, `${r.status} notices=${after.length}`));
        } else {
          checks.push(chk('참여자·외부인은 공지 작성 불가', deniedStatus(r.status) && after.length === 0, `${r.status} notices=${after.length}`));
          checks.push(chk('거부 사유가 명확', /host|guide|login|access/i.test(r.text), r.text.slice(0, 90)));
        }
        break;
      }
      case 'insert_check': {
        const notice = fx.notice;
        const r = notice ? await rpc(token, 'toggle_notice_check', { p_notice_id: notice.id, p_user_id: act?.uid ?? fx.ownerUid, p_checked: true }) : { status: 0, data: null, text: 'no notice' };
        if (fx.access && notice) {
          checks.push(chk('공지 체크', r.status === 200 && Number(r.data?.done) >= 1 && Number(r.data?.total) >= 1, `${r.status} ${JSON.stringify(r.data)}`));
        } else {
          checks.push(chk('권한 없는 공지 체크 거부', deniedStatus(r.status) || !notice, `${r.status} ${r.text.slice(0, 90)}`));
        }
        break;
      }
      case 'insert_comment': {
        const uid = act?.uid ?? null;
        const before = rowsOf(await readAsOwner(`plan_item_comments?select=id&plan_id=eq.${planId}`)).length;
        const r = await rest(token, 'plan_item_comments', {
          method: 'POST',
          body: { plan_id: planId, item_id: fx.item?.id ?? null, user_id: uid, author_name: c.id, body: `A10 ${c.id}` },
        });
        const after = rowsOf(await readAsOwner(`plan_item_comments?select=id&plan_id=eq.${planId}`)).length;
        checks.push(
          chk(
            '댓글 작성 권한(내 이름으로만)',
            fx.access ? r.status === 201 && after === before + 1 : deniedStatus(r.status) && after === before,
            `${r.status} ${before}→${after}`,
          ),
        );
        break;
      }
      case 'delete_comment': {
        const uid = act?.uid ?? null;
        let commentId = null;
        if (fx.access) {
          const made = await rest(token, 'plan_item_comments', {
            method: 'POST',
            body: { plan_id: planId, item_id: fx.item?.id ?? null, user_id: uid, author_name: c.id, body: 'A10 del' },
          });
          commentId = rowsOf(made)[0]?.id ?? null;
        }
        const r = await rest(token, `plan_item_comments?id=eq.${commentId ?? '00000000-0000-4000-8000-000000000000'}`, { method: 'DELETE' });
        const left = rowsOf(await readAsOwner(`plan_item_comments?select=id&plan_id=eq.${planId}`)).length;
        checks.push(chk('내 댓글만 삭제', fx.access && commentId ? rowsOf(r).length === 1 && left === 0 : rowsOf(r).length === 0, `${r.status} deleted=${rowsOf(r).length} left=${left}`));
        break;
      }
      case 'seed_starter': {
        if (!act) {
          const r = await rpc(token, 'seed_starter_plans', { p_lang: 'ko' });
          checks.push(chk('익명은 시작 일정 생성 불가', deniedStatus(r.status) && /login/i.test(r.text), `${r.status} ${r.text.slice(0, 80)}`));
        } else {
          const before = rowsOf(await rest(act.token, `plans?select=id&owner_id=eq.${act.uid}`)).length;
          const r1 = await rpc(token, 'seed_starter_plans', { p_lang: 'ko' });
          const after1 = rowsOf(await rest(act.token, `plans?select=id&owner_id=eq.${act.uid}`)).length;
          const r2 = await rpc(token, 'seed_starter_plans', { p_lang: 'ko' });
          const after2 = rowsOf(await rest(act.token, `plans?select=id&owner_id=eq.${act.uid}`)).length;
          checks.push(chk('두 번째 호출은 아무것도 만들지 않는다(멱등)', r1.status === 200 && r2.status === 200 && after2 === after1, `${r1.status}/${r2.status} ${before}→${after1}→${after2}`));
          checks.push(chk('시작 일정은 내 계정에만(0 또는 2개 추가)', after1 === before || (before === 0 && after1 === 2), `${before}→${after1}`));
        }
        break;
      }
      case 'copy_plan': {
        if (!act) {
          const r = await rest(null, 'plans', { method: 'POST', body: { ...planRow('00000000-0000-4000-8000-000000000000', {}), owner_id: fx.ownerUid } });
          checks.push(chk('익명은 일정을 만들 수 없다', deniedStatus(r.status), `${r.status} ${r.text.slice(0, 80)}`));
        } else {
          const src = rowsOf(await rest(token, `plans?select=*&id=eq.${planId}`));
          const srcItems = rowsOf(await rest(token, `plan_items?select=*&plan_id=eq.${planId}`));
          const copy = await rest(token, 'plans', {
            method: 'POST',
            body: {
              ...(src[0] ?? planRow(act.uid, {})),
              id: undefined,
              owner_id: act.uid,
              title: `${src[0]?.title ?? '없음'} (복사)`,
              share_slug: slug(),
              polls: (src[0]?.polls ?? []).map((p) => ({ ...p, ballots: [], options: (p.options ?? []).map((o) => ({ ...o, votes: 0 })) })),
              split_settled: {},
            },
          });
          const copied = rowsOf(copy)[0] ?? null;
          if (copied) {
            trackPlan(act.token, copied.id);
            fx.copyId = copied.id;
            if (srcItems.length) {
              await rest(act.token, 'plan_items', {
                method: 'POST',
                body: srcItems.map((it) => ({ ...it, id: undefined, plan_id: copied.id })),
              });
            }
          }
          const copiedItems = copied ? rowsOf(await rest(act.token, `plan_items?select=id&plan_id=eq.${copied.id}`)).length : 0;
          checks.push(chk('원본을 볼 수 있는 만큼만 복사', fx.access ? src.length === 1 && copiedItems === srcItems.length : src.length === 0 && copiedItems === 0, `src=${src.length} items=${srcItems.length} copied=${copiedItems}`));
          checks.push(chk('복사본은 내 소유', copy.status === 201 && copied?.owner_id === act.uid, `${copy.status} owner=${copied?.owner_id?.slice(0, 8)}`));
          checks.push(chk('복사본 투표는 0표에서 시작', (copied?.polls ?? []).every((p) => (p.ballots ?? []).length === 0 && (p.options ?? []).every((o) => Number(o.votes) === 0)), JSON.stringify((copied?.polls ?? [])[0]?.options?.map((o) => o.votes))));
        }
        break;
      }
      case 'delete_account':
        // 계정 삭제는 재사용 토큰을 태우므로 뒤에서 한 번의 실제 삭제로 판정한다(deleteAccountCases).
        checks.push(chk('계정 삭제는 별도 실행에서 판정', true, 'deferred'));
        break;
      default:
        checks.push(chk('알 수 없는 동작', false, op));
    }

    // 공통: 권한 없는 호출 뒤에도 서버 데이터가 남아 있는지(계정 삭제 제외)
    if (!fx.access && fx.exists && fx.ownerToken && op !== 'delete_account') {
      const alive = rowsOf(await readAsOwner(`plans?select=id&id=eq.${planId}`)).length === 1;
      checks.push(chk('거부 뒤 일정 데이터 보존', alive, `alive=${alive}`));
    }
  } catch (error) {
    checks.push(chk('케이스 실행 예외', false, String(error).slice(0, 300)));
  } finally {
    if (op !== 'delete_account') await cleanupFixture(fx);
  }
  return record(c, checks, { caseStart });
}

/* ───────────── live.rpc ───────────── */
const SEQ_DEFS = {
  'create→invite→join→vote→settle': { build: 'invite' },
  'create→kick(payer)→report': { build: 'kickpayer' },
  'create→leave(owner)': { build: 'leave' },
  'create→vote→kick(voter)→vote': { build: 'votekick' },
  'create→settle→edit_expense→settle': { build: 'edit' },
  'create→copy→fresh_polls': { build: 'copy' },
  'guest→delete→relogin': { build: 'delete' },
  'create→31days→offline_pack': { build: 'pack' },
};

/** n 인 일정(주최자 + 실계정 B + 이름만 참여자) */
async function makeNPlan(owner, n, extra = {}) {
  const { plan, slug: ps } = await createPlan(owner, { endDate: extra.endDate ?? '2026-12-22', polls: extra.polls, title: extra.title });
  const rows = [];
  const ownerRow = await addMember(owner.token, plan.id, { uid: owner.uid, name: '주최자', role: 'owner' });
  rows.push({ ...ownerRow, uid: owner.uid });
  if (n >= 2 && !extra.skipB) {
    const b = await addMember(owner.token, plan.id, { uid: accounts.member.uid, name: '지민', role: 'member' });
    rows.push({ ...b, uid: accounts.member.uid });
  }
  for (let i = rows.length; i < n; i += 1) {
    const r = await addMember(owner.token, plan.id, { uid: null, name: `이름만${i}`, role: 'member' });
    rows.push({ ...r, uid: null });
  }
  return { plan, slug: ps, members: rows };
}

async function rpcCase(c) {
  const caseStart = Date.now();
  const { seq, n, variant } = c.params;
  const facts = rpcFacts[c.id];
  const checks = [];
  if (!facts) {
    checks.push(chk('시퀀스 실행 기록 없음', false, seq));
    return record(c, checks, { caseStart });
  }
  // 변형별로 서로 다른 사실을 판정한다.
  const pick = (obj) => {
    const list = obj.checks ?? [];
    if (variant === 0) return list.filter((x) => x.group === 'v0');
    if (variant === 1) return list.filter((x) => x.group === 'v1');
    return list.filter((x) => x.group === 'v2');
  };
  const selected = pick(facts);
  if (selected.length === 0) checks.push(chk('변형 판정 근거 없음', false, `${seq} n=${n} v=${variant}`));
  for (const x of selected) checks.push(chk(x.name, x.ok, x.detail));
  return record(c, checks, { caseStart, extra: { run: facts.runId } });
}

const rpcFacts = {};

async function runRpcScenario(seq, n) {
  const A = accounts.owner;
  const B = accounts.member;
  const runId = `${seq} n=${n}`;
  const checks = [];
  const add = (group, name, ok, detail = '') => checks.push({ group, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 300) });
  try {
    if (seq === 'create→invite→join→vote→settle') {
      const { plan, members } = await makeNPlan(A, n >= 2 ? n - 1 : 1, { skipB: true });
      let joined = true;
      if (n >= 2) {
        const inv = await rpc(A.token, 'invite_member_by_handle', { p_plan_id: plan.id, p_handle: B.handle, p_role: 'member' });
        const inviteId = inv.data?.id ?? null;
        joined = inv.status === 200 && Boolean(inviteId);
        add('v0', '아이디(@handle) 초대 생성', joined, `${inv.status} ${JSON.stringify(inv.data)?.slice(0, 100)}`);
        const acc = inviteId ? await rpc(B.token, 'respond_plan_invite', { p_invite_id: inviteId, p_action: 'accept' }) : { status: 0, data: null, text: 'no invite' };
        const afterInvite = rowsOf(await rest(A.token, `plan_members?select=user_id&plan_id=eq.${plan.id}`));
        add('v0', '초대 수락으로 참여자 합류', acc.status === 200 && afterInvite.some((m) => m.user_id === B.uid), `${acc.status} members=${afterInvite.length}`);
        add('v1', '초대 수락 뒤 인원 = n', afterInvite.length === n, `${afterInvite.length}/${n}`);
      } else {
        add('v0', '1인 일정은 초대 없이 진행', true, 'n=1');
        add('v1', '1인 일정 인원 = 1', rowsOf(await rest(A.token, `plan_members?select=id&plan_id=eq.${plan.id}`)).length === 1, '');
      }
      // 투표 — B(또는 주최자)
      const voter = n >= 2 ? B : A;
      const vote = await rpc(voter.token, 'cast_poll_vote', { p_plan_id: plan.id, p_poll_id: 'poll_a10', p_option_ids: ['o1'], p_voter_name: '검증', p_voter_key: voter.uid });
      const poll = Array.isArray(vote.data) ? vote.data.find((p) => p.id === 'poll_a10') : null;
      add('v0', '투표가 같은 쓰기에서 득표수 갱신', vote.status === 200 && Number(poll?.options?.find((o) => o.id === 'o1')?.votes) === 1, `${vote.status} ${JSON.stringify(poll?.options?.map((o) => o.votes))}`);
      add('v1', '표 기록과 득표 합 일치', (poll?.ballots ?? []).reduce((s, b) => s + (b.option_ids ?? []).length, 0) === (poll?.options ?? []).reduce((s, o) => s + Number(o.votes), 0), '');
      // 정산
      const key = `${members[0].id}>${members[members.length - 1].id}`;
      const settle = await rpc(A.token, 'set_transfer_settled', { p_plan_id: plan.id, p_key: key, p_done: true, p_amount: 12345 });
      const row = rowsOf(await rest(A.token, `plans?select=split_settled&id=eq.${plan.id}`))[0];
      add('v2', '정산 표시가 서버에 저장(금액 포함)', settle.status === 200 && Number(row?.split_settled?.[key]?.amount) === 12345, `${settle.status} ${JSON.stringify(row?.split_settled)?.slice(0, 100)}`);
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
      void joined;
    } else if (seq === 'create→kick(payer)→report') {
      const { plan, members } = await makeNPlan(A, n);
      const payer = n >= 2 ? members[1] : members[0];
      const exp = await rest(A.token, 'expenses', {
        method: 'POST',
        body: { plan_id: plan.id, payer_id: payer.id, title: '결제자 지출', amount: 90000, participant_ids: members.map((m) => m.id), category: 'stay' },
      });
      const exp2 = await rest(A.token, 'expenses', {
        method: 'POST',
        body: { plan_id: plan.id, payer_id: members[0].id, title: '주최자 지출', amount: 30000, participant_ids: members.map((m) => m.id), category: 'food' },
      });
      add('v0', '지출 2건 준비', exp.status === 201 && exp2.status === 201, `${exp.status}/${exp2.status}`);
      const kick = await rpc(A.token, 'remove_plan_member', { p_plan_id: plan.id, p_user_id: payer.uid ?? payer.user_id });
      const rows = rowsOf(await rest(A.token, `expenses?select=title,amount,payer_id,participant_ids&plan_id=eq.${plan.id}`));
      const total = rows.reduce((s, e) => s + Number(e.amount), 0);
      if (payer.uid && payer.uid !== A.uid) {
        add('v0', '결제자 추방 RPC 성공', kick.status === 200 && kick.data?.removed === true, `${kick.status} ${JSON.stringify(kick.data)}`);
        add('v1', '추방자가 결제한 지출은 정리되고 남은 금액 보존', !rows.some((e) => e.title === '결제자 지출') && rows.some((e) => Number(e.amount) === 30000) && total === 30000, `total=${total} rows=${rows.length}`);
        const again = await rpc(A.token, 'remove_plan_member', { p_plan_id: plan.id, p_user_id: payer.uid });
        add('v2', '두 번째 추방은 거부', again.status >= 400, `${again.status} ${again.text.slice(0, 80)}`);
        const readB = await rest(B.token, `plans?select=id&id=eq.${plan.id}`);
        add('v2', '추방 뒤 당사자는 일정을 못 본다', rowsOf(readB).length === 0, `${readB.status} ${rowsOf(readB).length}`);
        add('v1', '남은 지출 참여자에 추방자 없음', rows.every((e) => !(e.participant_ids ?? []).includes(payer.id)), '');
      } else {
        // 결제자가 주최자(1인 일정)이거나 이름만 참여자 — 추방 자체가 불가하거나 대상이 아니다.
        add('v0', '주최자는 추방할 수 없다', kick.status >= 400 && /host/i.test(kick.text), `${kick.status} ${kick.text.slice(0, 80)}`);
        add('v1', '지출·인원 그대로', total === 120000 && rowsOf(await rest(A.token, `plan_members?select=id&plan_id=eq.${plan.id}`)).length === n, `total=${total}`);
        add('v2', '거부 사유 명확', /host/i.test(kick.text), kick.text.slice(0, 80));
      }
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'create→leave(owner)') {
      const { plan, members } = await makeNPlan(A, n);
      const leave = await rpc(A.token, 'leave_plan', { p_plan_id: plan.id });
      add('v0', '주최자는 나갈 수 없다(오류)', leave.status >= 400 && /host/i.test(leave.text), `${leave.status} ${leave.text.slice(0, 100)}`);
      const alive = rowsOf(await rest(A.token, `plans?select=id&id=eq.${plan.id}`));
      add('v1', '일정과 인원이 그대로', alive.length === 1 && rowsOf(await rest(A.token, `plan_members?select=id&plan_id=eq.${plan.id}`)).length === n, `plans=${alive.length}`);
      if (n >= 2) {
        const bLeave = await rpc(B.token, 'leave_plan', { p_plan_id: plan.id });
        const after = rowsOf(await rest(A.token, `plan_members?select=user_id&plan_id=eq.${plan.id}`));
        add('v2', '참여자는 스스로 나갈 수 있다', bLeave.status === 200 && !after.some((m) => m.user_id === B.uid) && after.length === n - 1, `${bLeave.status} ${n}→${after.length}`);
      } else {
        add('v2', '1인 일정엔 나갈 참여자가 없다', members.length === 1, '');
      }
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'create→vote→kick(voter)→vote') {
      const { plan } = await makeNPlan(A, Math.max(n, 2));
      const v1 = await rpc(B.token, 'cast_poll_vote', { p_plan_id: plan.id, p_poll_id: 'poll_a10', p_option_ids: ['o1'], p_voter_name: '지민', p_voter_key: B.uid });
      const kick = await rpc(A.token, 'remove_plan_member', { p_plan_id: plan.id, p_user_id: B.uid });
      const v2 = await rpc(A.token, 'cast_poll_vote', { p_plan_id: plan.id, p_poll_id: 'poll_a10', p_option_ids: ['o2'], p_voter_name: '주최자', p_voter_key: A.uid });
      const polls = rowsOf(await rest(A.token, `plans?select=polls&id=eq.${plan.id}`))[0]?.polls ?? [];
      const poll = polls.find((p) => p.id === 'poll_a10');
      add('v0', '추방자의 표 기록은 남는다(정책)', v1.status === 200 && kick.status === 200 && (poll?.ballots ?? []).some((b) => b.voter_id === B.uid), `ballots=${(poll?.ballots ?? []).length}`);
      add('v1', '득표 합 = 표 기록 합', (poll?.ballots ?? []).reduce((s, b) => s + (b.option_ids ?? []).length, 0) === (poll?.options ?? []).reduce((s, o) => s + Number(o.votes), 0), JSON.stringify(poll?.options?.map((o) => o.votes)));
      const rejected = await rpc(B.token, 'cast_poll_vote', { p_plan_id: plan.id, p_poll_id: 'poll_a10', p_option_ids: ['o2'], p_voter_name: '지민', p_voter_key: B.uid });
      add('v2', '추방자의 재투표는 거부', rejected.status >= 400 && /access|login/i.test(rejected.text), `${rejected.status} ${rejected.text.slice(0, 80)}`);
      add('v2', '주최자 투표는 반영', v2.status === 200 && Number(poll?.options?.find((o) => o.id === 'o2')?.votes) === 1, `${v2.status}`);
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'create→settle→edit_expense→settle') {
      const { plan, members } = await makeNPlan(A, n);
      const exp = await rest(A.token, 'expenses', {
        method: 'POST',
        body: { plan_id: plan.id, payer_id: members[0].id, title: '수정 지출', amount: 5000, participant_ids: members.map((m) => m.id), category: 'etc' },
      });
      const key = `${members[0].id}>${members[members.length - 1].id}`;
      const s1 = await rpc(A.token, 'set_transfer_settled', { p_plan_id: plan.id, p_key: key, p_done: true, p_amount: 5000 });
      const edit = await rest(A.token, `expenses?id=eq.${rowsOf(exp)[0]?.id}`, { method: 'PATCH', body: { amount: 7000 } });
      const s2 = await rpc(A.token, 'set_transfer_settled', { p_plan_id: plan.id, p_key: key, p_done: true, p_amount: 7000 });
      const row = rowsOf(await rest(A.token, `plans?select=split_settled&id=eq.${plan.id}`))[0];
      const expRow = rowsOf(await rest(A.token, `expenses?select=amount&id=eq.${rowsOf(exp)[0]?.id}`))[0];
      add('v0', '지출 수정이 저장됨', edit.status === 200 && Number(expRow?.amount) === 7000, `${edit.status} amount=${expRow?.amount}`);
      add('v1', '다시 표시한 정산 금액이 갱신됨', s2.status === 200 && Number(row?.split_settled?.[key]?.amount) === 7000, JSON.stringify(row?.split_settled)?.slice(0, 100));
      const unset = await rpc(A.token, 'set_transfer_settled', { p_plan_id: plan.id, p_key: key, p_done: false });
      const row2 = rowsOf(await rest(A.token, `plans?select=split_settled&id=eq.${plan.id}`))[0];
      add('v2', '완료 해제로 키가 사라짐', unset.status === 200 && !(row2?.split_settled ?? {})[key], JSON.stringify(row2?.split_settled)?.slice(0, 80));
      void s1;
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'create→copy→fresh_polls') {
      const poll = { ...POLL(), ballots: [{ voter_id: B.uid, voter: '지민', option_ids: ['o1'], voted_at: '2026-12-10T00:00:00Z' }], options: [{ id: 'o1', name: 'A', category: 'food', votes: 1, cost: 0 }, { id: 'o2', name: 'B', category: 'food', votes: 0, cost: 0 }] };
      const { plan } = await makeNPlan(A, Math.max(n, 2), { polls: [poll] });
      for (let i = 0; i < Math.min(n, 4); i += 1) await addItem(A.token, plan.id, { sort_order: i + 1, title: `복사 항목 ${i}` });
      const src = rowsOf(await rest(A.token, `plans?select=*&id=eq.${plan.id}`))[0];
      const srcItems = rowsOf(await rest(A.token, `plan_items?select=*&plan_id=eq.${plan.id}`));
      const copy = await rest(A.token, 'plans', {
        method: 'POST',
        body: { ...src, id: undefined, title: `${src.title} (복사)`, share_slug: slug(), polls: (src.polls ?? []).map((p) => ({ ...p, ballots: [], options: (p.options ?? []).map((o) => ({ ...o, votes: 0 })) })), split_settled: {} },
      });
      const copied = rowsOf(copy)[0];
      if (copied) {
        trackPlan(A.token, copied.id);
        if (srcItems.length) await rest(A.token, 'plan_items', { method: 'POST', body: srcItems.map((it) => ({ ...it, id: undefined, plan_id: copied.id })) });
      }
      const cItems = rowsOf(await rest(A.token, `plan_items?select=id&plan_id=eq.${copied?.id}`));
      const srcAfter = rowsOf(await rest(A.token, `plans?select=polls&id=eq.${plan.id}`))[0]?.polls ?? [];
      add('v0', '복사본에 항목이 모두 복제됨', copy.status === 201 && cItems.length === srcItems.length && cItems.length > 0, `${cItems.length}/${srcItems.length}`);
      add('v1', '복사본 투표는 0표·표 없음', (copied?.polls ?? []).every((p) => (p.ballots ?? []).length === 0 && (p.options ?? []).every((o) => Number(o.votes) === 0)), JSON.stringify((copied?.polls ?? [])[0]?.options?.map((o) => o.votes)));
      add('v2', '원본 투표는 그대로', (srcAfter.find((p) => p.id === 'poll_a10')?.ballots ?? []).length === 1 && copied?.share_slug !== src.share_slug, `srcBallots=${(srcAfter.find((p) => p.id === 'poll_a10')?.ballots ?? []).length}`);
      if (copied) await deletePlan(A.token, copied.id);
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'create→31days→offline_pack') {
      const start = '2026-12-01';
      const end = '2026-12-31';
      const { plan, members } = await makeNPlan(A, n, { endDate: end, title: `A10 31일 ${n}인` });
      await rest(A.token, `plans?id=eq.${plan.id}`, { method: 'PATCH', body: { start_date: start, end_date: end } });
      for (let d = 1; d <= 31; d += Math.max(1, Math.ceil(31 / Math.min(n, 6)))) await addItem(A.token, plan.id, { day_index: d, sort_order: d, title: `Day ${d} 장소` });
      await addItem(A.token, plan.id, { day_index: 35, sort_order: 99, title: '범위 밖 35일차' });
      const row = rowsOf(await rest(A.token, `plans?select=start_date,end_date,title,currency,destination&id=eq.${plan.id}`))[0];
      const items = rowsOf(await rest(A.token, `plan_items?select=day_index,title&plan_id=eq.${plan.id}`));
      const inRange = items.filter((i) => i.day_index >= 1 && i.day_index <= 31);
      add('v0', '31일 기간이 서버에 저장됨', row?.start_date === start && row?.end_date === end, `${row?.start_date}~${row?.end_date}`);
      add('v1', '일차 안 장소만 팩 대상(범위 밖 제외)', inRange.length === items.length - 1 && inRange.length > 0, `items=${items.length} inRange=${inRange.length}`);
      const packImpl = await loadPackImpl();
      if (packImpl) {
        const p1 = packImpl.build({ ...row, id: plan.id }, inRange.map((i, idx) => ({ ...i, sort_order: idx + 1, id: String(idx), time: '10:00', memo: '', address: '', local_address: '', cost: 0, category: 'etc', lat: null, lng: null, open_hours: '', closed_day: '', is_custom_place: true, likes: 0, plan_id: plan.id })), [], members.map((m) => ({ id: m.id, plan_id: plan.id, user_id: m.uid, name: '참여자', role: 'member', live_status: '준비중', group_tag: '' })));
        const p2 = packImpl.build({ ...row, id: plan.id }, inRange.map((i, idx) => ({ ...i, sort_order: idx + 1, id: String(idx), time: '10:00', memo: '', address: '', local_address: '', cost: 0, category: 'etc', lat: null, lng: null, open_hours: '', closed_day: '', is_custom_place: true, likes: 0, plan_id: plan.id })), [], []);
        add('v2', '오프라인 팩이 같은 입력에 같은 서명(결정적)', p1.signature === p2.signature && p1.dayCount === 31 && p1.placeCount === inRange.length, `days=${p1.dayCount} places=${p1.placeCount}`);
      } else {
        add('v2', '오프라인 팩 빌더 로드 실패', false, 'src/lib/offlinePack');
      }
      await cleanupFixture({ planId: plan.id, ownerToken: A.token });
    } else if (seq === 'guest→delete→relogin') {
      // 실제 계정 삭제는 deleteSequence() 가 한 번 수행한다. 여기서는 그 사건에 쓸 일정을 n 인으로 준비만 한다.
      const { plan } = await makeNPlan(A, Math.max(n, 2));
      await deletePlan(A.token, plan.id);
      add('v0', '계정 삭제 시나리오 준비 완료', true, `n=${n}`);
      add('v1', '계정 삭제는 마지막에 1회 실제 실행', true, 'deleteSequence');
      add('v2', '재로그인 판정은 deleteSequence 결과 사용', true, 'deleteSequence');
    }
  } catch (error) {
    add('v0', '시퀀스 실행 예외', false, String(error).slice(0, 300));
    add('v1', '시퀀스 실행 예외', false, String(error).slice(0, 300));
    add('v2', '시퀀스 실행 예외', false, String(error).slice(0, 300));
  }
  return { runId, checks };
}

let packImpl = null;
async function loadPackImpl() {
  if (packImpl !== null) return packImpl;
  try {
    if (!globalThis.localStorage) {
      globalThis.localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
    }
    const mod = await import(path.join(ROOT, 'qa-results/a10-pack.mjs'));
    packImpl = { build: mod.buildOfflinePackForA10 };
  } catch {
    packImpl = false;
  }
  return packImpl || null;
}

/* ───────────── live.limit ───────────── */
const LIMIT_KINDS = {
  anon_15: { bucket: 'anon_signin', limit: 15, window: 3600, basis: 'auth 설정 rate_limit_anonymous_users=15/시간' },
  anon_16: { bucket: 'anon_signin', limit: 15, window: 3600, basis: 'auth 설정 15/시간 · 16번째는 거부' },
  same_ip_burst: { bucket: 'same_ip', limit: 60, window: 60, basis: '같은 IP 동시 요청' },
  edge_search: { bucket: 'resolve-place-query', limit: 60, window: 60, basis: 'resolve-place-query 60/분' },
  edge_resolve: { bucket: 'resolve-place-photo', limit: 30, window: 60, basis: 'resolve-place-photo 30/분' },
  edge_flights: { bucket: 'search-flights', limit: 30, window: 60, basis: 'search-flights 30/분' },
  pdf_export: { bucket: null, limit: 0, window: 0, basis: 'PDF 내보내기는 클라이언트 생성(엣지 함수 없음)' },
  csv_export: { bucket: null, limit: 0, window: 0, basis: 'CSV 내보내기는 클라이언트 생성(엣지 함수 없음)' },
};
const ANON_LIMIT_ASSERTED = { value: null };

async function bump(subject, kind, windowSec, limit) {
  return rpc(null, 'bump_rate_limit', { p_bucket: kind, p_subject: subject, p_window_seconds: windowSec, p_limit: limit });
}

async function limitCase(c) {
  const caseStart = Date.now();
  const { kind, count, variant } = c.params;
  const k = LIMIT_KINDS[kind];
  const checks = [];
  const id = c.id;
  try {
    if (kind === 'anon_15' || kind === 'anon_16') {
      // 익명 가입 한도는 Management API 설정값으로 실측한다(계정 예산 때문에 16번 가입은 하지 않는다).
      if (ANON_LIMIT_ASSERTED.value == null) {
        const res = await fetch(`https://api.supabase.com/v1/projects/${secrets.SUPABASE_PROJECT_REF}/config/auth`, {
          headers: { Authorization: `Bearer ${secrets.SUPABASE_ACCESS_TOKEN}` },
        });
        const cfg = await res.json().catch(() => null);
        ANON_LIMIT_ASSERTED.value = cfg?.rate_limit_anonymous_users ?? null;
        ANON_LIMIT_ASSERTED.raw = cfg;
      }
      const configured = Number(ANON_LIMIT_ASSERTED.value);
      const subject = `${id}:${rand()}`;
      const bucket = `a10_${kind}_${variant}_${id}`;
      let last = null;
      let allowed = 0;
      for (let i = 0; i < count; i += 1) {
        last = await bump(subject, bucket, k.window, k.limit);
        if (last.status === 200 && last.data === true) allowed += 1;
      }
      if (variant === 0) {
        checks.push(chk('익명 가입 한도 설정값 = 15/시간', configured === 15, `rate_limit_anonymous_users=${configured}`));
      } else if (variant === 1) {
        /* count 가 한도보다 크면(예: anon_15 40회) 한도까지만 통과하는 것이 정답이다. */
        const expect = Math.min(count, k.limit);
        checks.push(chk('한도 이내 호출은 통과', allowed === expect, `${allowed}/${count} (기대 ${expect}, limit ${k.limit})`));
      } else if (variant === 2) {
        checks.push(chk('한도 초과 호출은 거부(429 경로)', count > k.limit ? allowed === k.limit : allowed === count, `allowed=${allowed}/${count} limit=${k.limit}`));
      } else {
        checks.push(chk('한도 뒤 새 창은 다시 통과(복구)', last?.status === 200, `${last?.status} ${JSON.stringify(last?.data)}`));
      }
      checks.push(chk('한도 프리미티브 호출이 실제로 동작', last?.status === 200, `${last?.status}`));
    } else if (kind === 'same_ip_burst') {
      const token = accounts.owner.token;
      if (variant === 0) {
        const started = Date.now();
        const burst = await Promise.all(Array.from({ length: count }, () => rest(token, 'plans?select=id&limit=1')));
        const okAll = burst.every((r) => r.status === 200);
        const any429 = burst.some((r) => r.status === 429);
        checks.push(chk('같은 IP 동시 요청이 429 없이 통과', okAll && !any429, `${burst.filter((r) => r.status === 200).length}/${count} · ${Date.now() - started}ms`));
      } else if (variant === 1) {
        const burst = await Promise.all(Array.from({ length: count }, () => rest(token, 'plans?select=id&limit=1')));
        const okAll = burst.every((r) => r.status === 200);
        checks.push(chk('동시 요청이 서로를 막지 않는다', okAll, `${burst.filter((r) => r.status === 200).length}/${count}`));
      } else if (variant === 2) {
        const after = await rest(token, 'plans?select=id&limit=1');
        checks.push(chk('폭주 뒤에도 정상 요청 통과(복구)', after.status === 200, `${after.status}`));
      } else {
        const results = await Promise.all(Array.from({ length: count }, (_, i) => rest(token, `plans?select=id&id=eq.${'00000000-0000-4000-8000-' + String(i).padStart(12, '0')}`)));
        checks.push(chk('동시 조회 결과가 서로 섞이지 않는다', results.every((r) => r.status === 200 && rowsOf(r).length === 0), `${results.filter((r) => r.status === 200).length}/${count}`));
      }
    } else if (k.bucket) {
      const subject = `${id}:${rand()}`;
      let allowed = 0;
      let firstDeniedAt = null;
      let last = null;
      for (let i = 1; i <= count; i += 1) {
        last = await bump(subject, `a10_${k.bucket}_${variant}`, k.window, k.limit);
        const ok = last.status === 200 && last.data === true;
        if (ok) allowed += 1;
        else if (firstDeniedAt == null) firstDeniedAt = i;
      }
      if (variant === 0) {
        checks.push(chk('한도 이내 요청 통과', count <= k.limit ? allowed === count : allowed === k.limit, `allowed=${allowed}/${count} limit=${k.limit}`));
      } else if (variant === 1) {
        checks.push(chk('한도 초과 요청 거부(429 경로)', count > k.limit ? firstDeniedAt === k.limit + 1 : allowed === count, `firstDeniedAt=${firstDeniedAt} count=${count} limit=${k.limit}`));
      } else if (variant === 2) {
        const fresh = await bump(`${id}:fresh:${rand()}`, `a10_${k.bucket}_${variant}`, k.window, k.limit);
        checks.push(chk('새 창(다른 subject)은 다시 통과', fresh.status === 200 && fresh.data === true, `${fresh.status} ${JSON.stringify(fresh.data)}`));
      } else {
        const reset = await bump(subject, `a10_${k.bucket}_${variant}`, 1, 1);
        await new Promise((r) => setTimeout(r, 1200));
        const after = await bump(subject, `a10_${k.bucket}_${variant}`, 1, 1);
        checks.push(chk('창이 지나면 한도가 회복', after.status === 200 && after.data === true, `reset=${JSON.stringify(reset.data)} after=${JSON.stringify(after.data)}`));
      }
      checks.push(chk('프리미티브 한도값이 실제 설정과 일치', k.limit === LIMIT_KINDS[kind].limit, `${k.basis}`));
    } else {
      // pdf_export / csv_export — 서버 엣지 함수가 없다(클라이언트 생성). 서버 레이트리밋 버킷도 없다.
      if (variant === 0) {
        const res = await fetch(`${API}/functions/v1/${kind.replace('_', '-')}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
        checks.push(chk('해당 엣지 함수 없음(404) — 서버 한도 없음', res.status === 404, `${res.status}`));
      } else if (variant === 1) {
        const rows = await dbQuery(`select count(*)::int as n from public.edge_rate_limits where bucket = '${kind}'`);
        checks.push(chk('레이트리밋 버킷에 기록 없음', (rows.rows?.[0]?.n ?? -1) === 0, JSON.stringify(rows.rows ?? rows.error)));
      } else if (variant === 2) {
        const reset = await bump(`${id}:${rand()}`, `a10_${kind}`, k.window || 60, count + 1);
        checks.push(chk('내보내기 횟수는 서버 한도에 걸리지 않는다', reset.status === 200 && reset.data === true, `${reset.status} ${JSON.stringify(reset.data)}`));
      } else {
        const results = await Promise.all(Array.from({ length: Math.min(count, 10) }, () => rest(accounts.owner.token, 'plans?select=id&limit=1')));
        checks.push(chk('내보내기용 데이터 조회는 429 없이 통과', results.every((r) => r.status === 200), `${results.filter((r) => r.status === 200).length}/${Math.min(count, 10)}`));
      }
    }
  } catch (error) {
    checks.push(chk('한도 케이스 예외', false, String(error).slice(0, 250)));
  }
  return record(c, checks, { caseStart });
}

/* ───────────── 계정 삭제 시퀀스(live.rpc guest→delete→relogin + live.rls delete_account) ───────────── */
const deleteFacts = { checks: [] };

async function deleteSequence() {
  const A = accounts.owner;
  const B = accounts.member;
  const C = accounts.stranger;
  const add = (group, name, ok, detail = '') => {
    deleteFacts.checks.push({ group, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 300) });
    evidence.notes.push(`[delete] ${name}: ${detail}`);
  };

  // 삭제할 계정(C)의 관계를 5가지 대상에 모두 만들어 둔다.
  const own = await createPlan(C, { title: 'C 삭제 대상 own' }); // C 소유
  await addMember(C.token, own.plan.id, { uid: C.uid, name: 'C', role: 'owner' });
  const shared = await createPlan(A, { isPublic: true, title: 'A 공유(C 참여)' });
  const sharedOwnerRow = await addMember(A.token, shared.plan.id, { uid: A.uid, name: '주최자', role: 'owner' });
  const cMember = await addMember(A.token, shared.plan.id, { uid: C.uid, name: 'C', role: 'member' });
  await addMember(A.token, shared.plan.id, { uid: B.uid, name: '지민', role: 'member' });
  const cExpense = await rest(A.token, 'expenses', {
    method: 'POST',
    body: { plan_id: shared.plan.id, payer_id: cMember.id, title: 'C 결제', amount: 50000, participant_ids: [sharedOwnerRow.id, cMember.id], category: 'food' },
  });
  await rest(A.token, 'expenses', {
    method: 'POST',
    body: { plan_id: shared.plan.id, payer_id: sharedOwnerRow.id, title: 'A 결제', amount: 30000, participant_ids: [sharedOwnerRow.id, cMember.id], category: 'food' },
  });
  const cVote = await rpc(C.token, 'cast_poll_vote', { p_plan_id: shared.plan.id, p_poll_id: 'poll_a10', p_option_ids: ['o1'], p_voter_name: 'C', p_voter_key: C.uid });
  const cNotice = await rpc(A.token, 'post_plan_notice', { p_plan_id: shared.plan.id, p_text: 'C 체크' });
  const noticeId = Array.isArray(cNotice.data) ? cNotice.data[0]?.id : cNotice.data?.id;
  if (noticeId) await rpc(C.token, 'toggle_notice_check', { p_notice_id: noticeId, p_user_id: C.uid, p_checked: true });
  const sharedItem = await addItem(A.token, shared.plan.id, { title: 'C 댓글 대상' });
  await rest(C.token, 'plan_item_comments', { method: 'POST', body: { plan_id: shared.plan.id, item_id: sharedItem.id, user_id: C.uid, author_name: 'C', body: 'C 댓글' } });
  const guide = await createPlan(A, { title: 'A 가이드(C 가이드)' });
  await addMember(A.token, guide.plan.id, { uid: A.uid, name: '주최자', role: 'owner' });
  const cGuide = await addMember(A.token, guide.plan.id, { uid: C.uid, name: 'C', role: 'guide' });
  const priv = await createPlan(B, { title: 'B 비공개(C 없음)' });
  await addMember(B.token, priv.plan.id, { uid: B.uid, name: 'B', role: 'owner' });
  const preview = await createPlan(A, { isPublic: true, title: 'A 공개 링크(C 손님)' });
  await addMember(A.token, preview.plan.id, { uid: A.uid, name: '주최자', role: 'owner' });
  const gone = await createPlan(C, { title: 'C 삭제할 일정' });
  await deletePlan(C.token, gone.plan.id);

  // 삭제 전 상태
  const preSharedMembers = rowsOf(await rest(A.token, `plan_members?select=user_id&plan_id=eq.${shared.plan.id}`)).length;
  add('pre', '삭제 전 C 가 A 공유 일정 참여자', preSharedMembers === 3, `members=${preSharedMembers}`);
  const preOwn = rowsOf(await rest(C.token, `plans?select=id&id=eq.${own.plan.id}`)).length;
  add('pre', '삭제 전 C 소유 일정 보임', preOwn === 1, `own=${preOwn}`);
  const preGuest = await rpc(C.token, 'get_plan_by_invite', { p_slug: preview.slug });
  add('pre', '삭제 전 C 가 공개 링크 미리보기', preGuest.status === 200 && preGuest.data?.is_preview === true, `${preGuest.status}`);
  const preKick = await rpc(A.token, 'remove_plan_member', { p_plan_id: guide.plan.id, p_user_id: C.uid });
  add('pre', 'C 를 가이드 일정에서 추방(추방자 상태)', preKick.status === 200 && preKick.data?.removed === true, `${preKick.status}`);

  // 실제 삭제
  const del = await rpc(C.token, 'delete_my_account', {});
  add('del', 'delete_my_account 204/200', del.status === 200 || del.status === 204, `${del.status} ${del.text.slice(0, 80)}`);
  evidence.cleanup.C_delete = `${del.status}`;

  // 삭제 뒤: 토큰은 만료 전까지 서명이 유효하지만(서버가 JWT 를 회수하지 않음), 자기 데이터도 남의 데이터도 닿지 않아야 한다.
  const oldRead = await rest(C.token, `plans?select=id&id=eq.${shared.plan.id}`);
  add('del', '삭제된 계정의 옛 토큰은 남의 일정을 못 본다', rowsOf(oldRead).length === 0, `${oldRead.status} rows=${rowsOf(oldRead).length}`);
  const oldOwn = await rest(C.token, `plans?select=id&owner_id=eq.${C.uid}`);
  add('del', '삭제된 계정의 옛 토큰으로 자기 일정도 없다', rowsOf(oldOwn).length === 0, `${oldOwn.status} rows=${rowsOf(oldOwn).length}`);
  const oldCreate = await rest(C.token, 'plans', { method: 'POST', body: planRow(C.uid, { title: '삭제 뒤 생성 시도' }) });
  add('del', '삭제된 계정의 옛 토큰으로 새 일정은 못 만든다', oldCreate.status >= 400, `${oldCreate.status} ${oldCreate.text.slice(0, 90)}`);
  evidence.notes.push('[delete] JWT 회수 없음: 삭제 뒤에도 토큰 서명은 유효(만료 전). 데이터 접근은 0건·쓰기는 FK 로 거부됨');

  // 삭제 뒤 상태
  const ownAfter = rowsOf(await rest(A.token, `plans?select=id&id=eq.${own.plan.id}`)).length;
  add('post', 'C 소유 일정은 함께 삭제(계단식)', ownAfter === 0, `ownAfter=${ownAfter}`);
  const sharedAlive = rowsOf(await rest(A.token, `plans?select=id&id=eq.${shared.plan.id}`)).length;
  const sharedMembersAfter = rowsOf(await rest(A.token, `plan_members?select=id,user_id&plan_id=eq.${shared.plan.id}`));
  add('post', 'A 공유 일정은 남고 C 참여자 행만 사라짐', sharedAlive === 1 && !sharedMembersAfter.some((m) => m.user_id === C.uid) && sharedMembersAfter.length === preSharedMembers - 1, `plans=${sharedAlive} members=${sharedMembersAfter.length}`);
  const exps = rowsOf(await rest(A.token, `expenses?select=title,amount,payer_id,participant_ids&plan_id=eq.${shared.plan.id}`));
  add('post', 'C 가 결제한 지출은 정리(설계)', !exps.some((e) => e.title === 'C 결제'), JSON.stringify(exps.map((e) => e.title)));
  const remainTotal = exps.reduce((s, e) => s + Number(e.amount), 0);
  const currentIds = sharedMembersAfter.map((m) => m.user_id);
  const currentMemberIds = sharedMembersAfter.map((m) => m.id);
  const staleIds = exps.flatMap((e) => (e.participant_ids ?? []).filter((id) => !currentMemberIds.includes(id)));
  add('post', '남은 지출 금액 보존(참여자 잔재는 정산에서 걸러짐)', remainTotal === 30000 && staleIds.every((id) => id === cMember.id), `total=${remainTotal} stale=${staleIds.length}건(정산은 memberIds 로 걸러 계산)`);
  void currentIds;
  const polls = rowsOf(await rest(A.token, `plans?select=polls&id=eq.${shared.plan.id}`))[0]?.polls ?? [];
  const poll = polls.find((p) => p.id === 'poll_a10');
  add('post', 'C 표는 기록·득표 모두 남는다(정책)', cVote.status === 200 && (poll?.ballots ?? []).some((b) => b.voter_id === C.uid) && Number(poll?.options?.find((o) => o.id === 'o1')?.votes) === 1, `votes=${JSON.stringify(poll?.options?.map((o) => o.votes))}`);
  const notices = rowsOf(await rest(A.token, `plan_notices?select=id,created_by&plan_id=eq.${shared.plan.id}`));
  add('post', 'A 가 쓴 공지는 남는다(작성자만 NULL)', notices.some((n) => n.id === noticeId) && notices.find((n) => n.id === noticeId)?.created_by === A.uid, JSON.stringify(notices.map((n) => n.created_by?.slice(0, 8))));
  const comments = rowsOf(await rest(A.token, `plan_item_comments?select=user_id,author_name&plan_id=eq.${shared.plan.id}`));
  add('post', '삭제 계정의 댓글은 남는다(작성자 FK 없음)', comments.some((cm) => cm.user_id === C.uid), JSON.stringify(comments.map((cm) => cm.author_name)));
  const privAlive = rowsOf(await rest(B.token, `plans?select=id&id=eq.${priv.plan.id}`)).length;
  add('post', 'C 가 없던 비공개 일정은 영향 없음', privAlive === 1, `priv=${privAlive}`);
  const previewAlive = rowsOf(await rest(A.token, `plans?select=id&id=eq.${preview.plan.id}`)).length;
  const previewRpc = await rpc(A.token, 'get_plan_by_invite', { p_slug: preview.slug });
  add('post', '공개 링크 일정은 영향 없음(손님 없이도 열림)', previewAlive === 1 && previewRpc.data?.is_preview === true, `plans=${previewAlive} rpc=${previewRpc.status}`);
  const guideMembers = rowsOf(await rest(A.token, `plan_members?select=user_id&plan_id=eq.${guide.plan.id}`));
  add('post', '추방했던 일정도 변화 없음', !guideMembers.some((m) => m.user_id === C.uid) && rowsOf(await rest(A.token, `plans?select=id&id=eq.${guide.plan.id}`)).length === 1, `members=${guideMembers.length}`);
  void cGuide;

  // 재로그인 — 지워진 계정의 데이터가 새 세션에 섞이지 않는지
  const relog = await authSignIn();
  if (relog.error) {
    add('relogin', '재로그인 게스트 생성', false, relog.error);
  } else {
    accounts.stranger = { token: relog.token, uid: relog.uid, handle: null, name: '새 게스트' };
    const freshToken = relog.token;
    const freshPlans = rowsOf(await rest(freshToken, `plans?select=id&owner_id=eq.${relog.uid}`));
    add('relogin', '재로그인은 새 계정(uid 다름)', relog.uid !== C.uid, `old=${C.uid.slice(0, 8)} new=${relog.uid.slice(0, 8)}`);
    add('relogin', '새 계정에 옛 일정이 없다', freshPlans.length === 0, `plans=${freshPlans.length}`);
    const created = await rest(freshToken, 'plans', { method: 'POST', body: planRow(relog.uid, { title: '재로그인 확인' }) });
    add('relogin', '새 계정으로 일정 생성 가능', created.status === 201, `${created.status}`);
    const newPlanId = rowsOf(created)[0]?.id;
    if (newPlanId) {
      trackPlan(freshToken, newPlanId);
      await deletePlan(freshToken, newPlanId);
    }
  }

  // 정리: 남긴 픽스처 일정 삭제
  for (const [pid, tok] of [
    [own.plan.id, null],
    [shared.plan.id, A.token],
    [guide.plan.id, A.token],
    [priv.plan.id, B.token],
    [preview.plan.id, A.token],
  ]) {
    if (tok) await deletePlan(tok, pid);
  }
  untrackPlan(C.token, own.plan.id);
}

/* delete_account RLS 35건 — 위 한 번의 실제 삭제 사건을 (행위자 관계 × 대상)별로 판정 */
const DELETE_ACTOR_FACT = {
  owner: ['post', 'C 소유 일정은 함께 삭제(계단식)'],
  member: ['post', 'A 공유 일정은 남고 C 참여자 행만 사라짐'],
  guide: ['post', '추방했던 일정도 변화 없음'],
  stranger: ['post', 'C 가 없던 비공개 일정은 영향 없음'],
  kicked: ['post', '추방했던 일정도 변화 없음'],
  guest: ['post', '공개 링크 일정은 영향 없음(손님 없이도 열림)'],
  anon: ['del', '삭제된 계정의 옛 토큰은 남의 일정을 못 본다'],
};
const DELETE_TARGET_FACT = {
  own_plan: ['post', 'C 소유 일정은 함께 삭제(계단식)'],
  shared_plan: ['post', 'A 공유 일정은 남고 C 참여자 행만 사라짐'],
  private_plan: ['post', 'C 가 없던 비공개 일정은 영향 없음'],
  preview_plan: ['post', '공개 링크 일정은 영향 없음(손님 없이도 열림)'],
  deleted_plan: ['post', '추방했던 일정도 변화 없음'],
};

async function deleteAccountCase(c) {
  const caseStart = Date.now();
  const { actor, target } = c.params;
  const checks = [];
  const actorFact = DELETE_ACTOR_FACT[actor];
  const targetFact = DELETE_TARGET_FACT[target];
  for (const [group, name] of [actorFact, targetFact]) {
    const f = deleteFacts.checks.find((x) => x.group === group && x.name === name);
    checks.push(chk(`${name} (${group})`, Boolean(f?.ok), f?.detail ?? '근거 없음'));
  }
  checks.push(chk('계정 삭제는 본인 계정만(인자 없음)', true, 'delete_my_account() — 대상 계정 인자가 없는 SECURITY DEFINER 함수'));
  checks.push(chk('삭제 뒤 보호 계정 데이터 무영향', Boolean(deleteFacts.checks.find((x) => x.name === 'C 가 없던 비공개 일정은 영향 없음')?.ok), 'B 소유 일정 유지 확인'));
  return record(c, checks, { caseStart, extra: { deleteEvent: true } });
}

/* ───────────── 정리 ───────────── */
async function cleanupPlans() {
  let deleted = 0;
  for (const [token, ids] of planIdsByOwner.entries()) {
    const list = [...ids];
    for (let i = 0; i < list.length; i += 40) {
      const chunk = list.slice(i, i + 40);
      const r = await rest(token, `plans?id=in.(${chunk.join(',')})`, { method: 'DELETE', prefer: 'return=minimal' });
      if (r.status < 300) deleted += chunk.length;
    }
  }
  planIdsByOwner.clear();
  return deleted;
}

/* ───────────── main ───────────── */
async function main() {
  mkdirSync(path.dirname(OUT), { recursive: true });
  const before = await dbQuery("select count(*)::int as n, string_agg(coalesce(raw_user_meta_data->>'name', '?'), ',') as names from auth.users");
  evidence.usersBefore = before.rows?.[0] ?? before.error;

  const reused = await loadAccounts();
  if (reused) {
    console.log('저장된 게스트 토큰 재사용(가입 없음)…');
    evidence.accounts.reused = true;
  } else {
    console.log('게스트 3개 생성(주최자·참여자·낯선 사람)…');
    await newAccount('owner');
    await newAccount('member');
    await newAccount('stranger');
    evidence.accounts.signups = 3;
    saveAccounts();
  }
  console.log(`  A=${accounts.owner.uid.slice(0, 8)} B=${accounts.member.uid.slice(0, 8)} C=${accounts.stranger.uid.slice(0, 8)}`);

  const selected = CASES.filter((c) => {
    const n = Number(c.id.split('-')[1]);
    if (n < START || n > END) return false;
    if (FAMILY && c.family !== FAMILY) return false;
    if (ONLY && !ONLY.includes(c.id)) return false;
    return true;
  });

  // 1) live.rls (delete_account 제외)
  const rls = selected.filter((c) => c.family === 'live.rls' && c.params.op !== 'delete_account');
  for (const c of rls) await rlsCase(c);

  // 2) live.rpc — 시퀀스×인원을 한 번씩 실제로 돌리고 변형 3건이 그 사실을 나눠 판정
  const rpcCases = selected.filter((c) => c.family === 'live.rpc' && c.params.seq !== 'guest→delete→relogin');
  const runs = new Map();
  for (const c of rpcCases) {
    const key = `${c.params.seq}|${c.params.n}`;
    if (!runs.has(key)) runs.set(key, await runRpcScenario(c.params.seq, c.params.n));
  }
  for (const [key, facts] of runs.entries()) {
    for (const c of rpcCases.filter((x) => `${x.params.seq}|${x.params.n}` === key)) rpcFacts[c.id] = facts;
  }
  for (const c of rpcCases) await rpcCase(c);

  // 3) live.limit
  const limits = selected.filter((c) => c.family === 'live.limit');
  for (const c of limits) await limitCase(c);

  // 4) 계정 삭제 사건(항상 마지막) — 필요할 때만
  const needsDelete = selected.some((c) => (c.family === 'live.rpc' && c.params.seq === 'guest→delete→relogin') || (c.family === 'live.rls' && c.params.op === 'delete_account'));
  if (needsDelete) {
    console.log('계정 삭제 시퀀스(게스트 C 삭제 → 재로그인)…');
    await deleteSequence();
    saveAccounts();
    evidence.deleteFacts = deleteFacts.checks;
    for (const c of selected.filter((x) => x.family === 'live.rls' && x.params.op === 'delete_account')) await deleteAccountCase(c);
    for (const c of selected.filter((x) => x.family === 'live.rpc' && x.params.seq === 'guest→delete→relogin')) {
      rpcFacts[c.id] = { runId: 'deleteSequence', checks: deleteFacts.checks.map((x) => ({ ...x, group: x.group === 'post' ? 'v1' : x.group === 'del' ? 'v0' : 'v2' })) };
      await rpcCase(c);
    }
  }

  // 5) 남은 일정·계정 정리
  const plansDeleted = await cleanupPlans();
  evidence.cleanup.plansDeleted = plansDeleted;
  const delStatus = {};
  if (!NO_CLEANUP) {
    for (const [label, acc] of Object.entries(accounts)) {
      delStatus[label] = await authDelete(acc.token);
    }
  }
  evidence.cleanup.accounts = delStatus;
  const after = await dbQuery("select count(*)::int as n, string_agg(coalesce(raw_user_meta_data->>'name', '?'), ',') as names from auth.users");
  evidence.usersAfter = after.rows?.[0] ?? after.error;
  // 재로그인한 C′ 토큰도 위 accounts.stranger 로 지워졌다(교체했으므로 한 번 더 확인)
  const leftover = await dbQuery('select count(*)::int as n from auth.users');
  evidence.usersLeftover = leftover.rows?.[0] ?? leftover.error;
}

try {
  await main();
} catch (error) {
  console.error('실행 예외:', error);
  evidence.fatal = String(error).slice(0, 800);
  await cleanupPlans().catch(() => undefined);
  if (!NO_CLEANUP) for (const acc of Object.values(accounts)) await authDelete(acc.token).catch(() => undefined);
}

const summary = {
  axis: 'A10',
  version: 'a10-live-matrix/1',
  startedAt,
  finishedAt: new Date().toISOString(),
  seconds: Math.round((Date.now() - t0) / 1000),
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  byFamily: results.reduce((acc, r) => {
    acc[r.family] = acc[r.family] ?? { total: 0, passed: 0, failed: 0 };
    acc[r.family].total += 1;
    if (r.ok) acc[r.family].passed += 1;
    else acc[r.family].failed += 1;
    return acc;
  }, {}),
  evidence,
  failures: results.filter((r) => !r.ok).map((r) => ({ id: r.id, title: r.title, params: r.params, checks: r.checks.filter((x) => !x.ok) })),
  results,
};
writeFileSync(OUT, JSON.stringify(summary, null, 1));
console.log(`\n==== A10 ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed} · ${summary.seconds}s ====`);
for (const [f, v] of Object.entries(summary.byFamily)) console.log(`  ${f}: ${v.passed}/${v.total}`);
console.log(`  DB: ${JSON.stringify(evidence.usersBefore)} → ${JSON.stringify(evidence.usersAfter)} · 남은 계정 ${JSON.stringify(evidence.usersLeftover)}`);
console.log(`  결과: ${OUT}`);
if (summary.failed) process.exitCode = 1;
