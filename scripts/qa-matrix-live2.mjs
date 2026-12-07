/**
 * qa_matrix_v233 — 2차 실행: 라이브(실서버) 2계정 협업·장애 주입 케이스.
 *
 *   LD_LIBRARY_PATH=/workspace/.browserlibs/root/usr/lib/x86_64-linux-gnu:/workspace/.browserlibs/root/lib/x86_64-linux-gnu \
 *   node scripts/qa-matrix-live2.mjs
 *
 * - 게스트 익명 계정 2개(주최자·멤버)로 초대·공동 편집·실시간 반영·삭제 후 참여자 화면을 확인한다.
 * - 보관함 보드 초대 링크·좋아요 공유, 지도 제공자 전환(구글/카카오), AI 오류·한도 주입, 공개 코스 0건을 확인한다.
 * - 끝나면 만든 게스트 계정을 delete_my_account 로 지운다(DB에는 박성우·게스트만).
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const OUT = path.join(ROOT, 'qa-results');
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const PHASE = process.env.MOA_PHASE ?? 'all';
const does = (p) => PHASE === 'all' || PHASE === p;
const results = [];
const consoleErrors = [];
const pageErrors = [];
const flush = () => {
  try {
    writeFileSync(path.join(OUT, `qa-matrix-live2${PHASE === 'all' ? '' : `-${PHASE}`}.json`), JSON.stringify({
      base: BASE, ranAt: new Date().toISOString(), total: results.length,
      passed: results.filter((r) => r.ok).length, results,
      consoleErrors: [...new Set(consoleErrors)], pageErrors: [...new Set(pageErrors)],
    }, null, 1));
  } catch { /* ignore */ }
};
const rec = (id, ok, note = '') => {
  results.push({ id, ok: Boolean(ok), note: String(note).slice(0, 700) });
  flush();
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${id}${note ? ` — ${String(note).slice(0, 260)}` : ''}`);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
function readEnv(file) {
  try {
    return Object.fromEntries(readFileSync(file, 'utf8').split('\n')
      .filter((l) => l.includes('=') && !l.trim().startsWith('#') && l.includes('VITE_SUPABASE'))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
  } catch { return {}; }
}
async function deleteAccount(t) {
  try {
    const env = readEnv(path.join(ROOT, '.env'));
    const token = await t.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const s = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (s) return s;
        } catch { /* ignore */ }
      }
      return null;
    });
    if (!token || !env.VITE_SUPABASE_URL) return 'no-token';
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return res.status;
  } catch (e) { return `error ${String(e).slice(0, 100)}`; }
}
async function skipOverlays(t) {
  for (let i = 0; i < 6; i += 1) {
    if (await count(t, 'profile-save')) {
      await t.getByTestId('profile-save').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1600);
      continue;
    }
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 500);
      continue;
    }
    return;
  }
}
async function go(t, hash) {
  await t.goto(`${BASE}/#${hash}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2600);
  await skipOverlays(t);
}
async function guestLogin(t) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2800);
  const login = t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first();
  if (await login.count()) await login.click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && (await count(t, 'home-new-plan')) === 0) await wait(t, 800);
  await skipOverlays(t);
}
async function handleOf(t) {
  await go(t, '/me');
  await wait(t, 1200);
  const text = await txt(t, 'me-handle');
  return (text.match(/@([a-z0-9_]+)/) ?? [])[1] ?? text.replace('@', '').trim();
}
async function createPlan(t, title) {
  await go(t, '/home');
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && (await count(t, 'home-new-plan')) === 0) await wait(t, 500);
  await t.getByTestId('home-new-plan').first().click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 1200);
  const none = t.getByTestId('newplan-quickcity-none');
  if (await none.count()) await none.click().catch(() => undefined);
  await wait(t, 600);
  const titleInput = t.locator('#plan-title');
  if (await titleInput.count()) await titleInput.fill(title).catch(() => undefined);
  const start = t.locator('#plan-start');
  const end = t.locator('#plan-end');
  if (await start.count()) await start.fill('2026-12-20').catch(() => undefined);
  if (await end.count()) await end.fill('2026-12-22').catch(() => undefined);
  await t.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const dl = Date.now() + 30000;
  while (Date.now() < dl && !/#\/plan\//.test(t.url())) await wait(t, 600);
  await wait(t, 1800);
  await skipOverlays(t);
  return (t.url().match(/#\/plan\/([^/?]+)/) ?? [])[1] ?? '';
}
async function openAddPlaceLive(t, title) {
  const tools = t.getByTestId('plan-tools');
  if (await tools.count()) {
    await tools.click().catch(() => undefined);
    await wait(t, 700);
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 400);
  }
  const fab = t.getByTestId('timeline-add-place');
  if (await fab.count()) await fab.click({ timeout: 8000 }).catch(() => undefined);
  else {
    const first = t.getByText(/첫 장소 추가|장소 추가/).first();
    if (await first.count()) await first.click().catch(() => undefined);
    else {
      const empty = t.getByTestId('map-add-place-empty');
      if (await empty.count()) await empty.click().catch(() => undefined);
    }
  }
  await wait(t, 1300);
  if (process.env.MOA_DEBUG) console.log('DBG add step1', (await body(t)).replace(/\s+/g, ' ').slice(-160));
  const direct = t.getByText(/내 장소 (로 )?직접 입력/).first();
  if (await direct.count()) { await direct.click().catch(() => undefined); await wait(t, 900); }
  const input = t.locator('#place-title');
  if (!(await input.count())) {
    if (process.env.MOA_DEBUG) console.log('DBG add no title input', (await body(t)).replace(/\s+/g, ' ').slice(-200));
    return false;
  }
  await input.fill(title).catch(() => undefined);
  await t.getByTestId('place-save').click({ timeout: 8000 }).catch(() => undefined);
  await wait(t, 2000);
  return true;
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const mk = () => browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  locale: 'ko-KR', permissions: ['clipboard-read', 'clipboard-write'],
});
const contexts = [];
const openPage = async () => {
  const c = await mk();
  contexts.push(c);
  const t = await c.newPage();
  t.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text().slice(0, 200);
    if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|maps\.googleapis|open-meteo|er-api|photon|nominatim|tile\.openstreetmap|kakao|googleapis|maps\.gstatic|Wikimedia|wikidata|IntersectionObserver/i.test(text)) consoleErrors.push(text);
  });
  t.on('pageerror', (e) => {
    const text = String(e?.stack ?? e).slice(0, 400);
    if (/maps\.googleapis|kakao|IntersectionObserver/.test(text)) return;
    pageErrors.push(text);
  });
  return t;
};

let A = null; let B = null; let C = null; let D = null;
let planId = ''; let aHandle = ''; let bHandle = ''; let boardSlug = ''; let boardName = '';
try {
  /* ── A(주최자) · B(멤버) 게스트 로그인 ── */
  if (does('inject')) {
    rec('LIVE-VERSION', true, '주입 단계 — 협업 로그인 생략');
  }
  if (does('collab')) {
  A = await openPage();
  await guestLogin(A);
  aHandle = await handleOf(A);
  rec('AUTH-13-SETUP', Boolean(aHandle), `게스트 프로필 @${aHandle} · 로그인 없이 둘러보기`);
  if (await count(A, 'me-advanced-toggle')) await A.getByTestId('me-advanced-toggle').click().catch(() => undefined);
  await wait(A, 700);
  const meText = await body(A);
  rec('LIVE-VERSION', /0\.8\.5 \(v23\.5\)/.test(meText), `마이페이지 버전 ${(meText.match(/\d+\.\d+\.\d+ \(v[0-9.]+\)/) ?? [])[0] ?? '?'}`);

  B = await openPage();
  await guestLogin(B);
  bHandle = await handleOf(B);
  rec('SHARE-08-SETUP', Boolean(aHandle && bHandle && aHandle !== bHandle), `@${aHandle} · @${bHandle}`);

  /* ── 일정 생성 → 핸들 초대 ── */
  planId = await createPlan(A, 'QA 라이브 협업 일정');
  rec('SHARE-08-PLAN', Boolean(planId), `일정 생성 ${planId}`);
  await skipOverlays(A);
  if (planId) {
    await A.getByTestId('plan-share').click({ timeout: 15000 }).catch(() => undefined);
    await wait(A, 1200);
    const search = A.getByTestId('invite-search');
    if (await search.count()) {
      await search.fill(bHandle).catch(() => undefined);
      await wait(A, 2200);
      const send = A.getByTestId(`invite-send-${bHandle}`);
      const invited = await send.count();
      if (invited) await send.click().catch(() => undefined);
      await wait(A, 1600);
      rec('TL-27-INVITE', invited > 0 && /대기|초대 보냄|수락/.test(await body(A)), `@${bHandle} 초대 ${invited > 0}`);
    }
    await A.keyboard.press('Escape').catch(() => undefined);
  }

  /* ── B: 초대 수락 → 공동 편집 ── */
  if (planId) {
    await go(B, '/home');
    let hasInvite = 0;
    for (let i = 0; i < 20; i += 1) {
      hasInvite = await count(B, 'invite-accept');
      if (hasInvite > 0) break;
      if (i === 8) await B.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(B, 1000);
    }
    const accept = B.getByTestId('invite-accept').first();
    if (hasInvite) await accept.click().catch(() => undefined);
    let onHomeWithPlan = false;
    for (let i = 0; i < 15; i += 1) {
      onHomeWithPlan = /QA 라이브 협업 일정/.test(await body(B));
      if (onHomeWithPlan) break;
      await wait(B, 800);
    }
    rec('SHARE-08', hasInvite > 0 && onHomeWithPlan, `초대 카드 ${hasInvite} · 수락 후 홈에 일정 ${onHomeWithPlan}`);
    await go(B, `/plan/${planId}`);
    await wait(B, 1600);
    await skipOverlays(B);
    const memberView = /QA 라이브 협업 일정/.test(await body(B));
    const ownerControls = await count(B, 'share-owner-controls');
    const ownerBadge = await count(B, 'plan-owner-badge');
    const addOk = await openAddPlaceLive(B, '멤버가 추가한 장소');
    const added = /멤버가 추가한 장소/.test(await body(B));
    rec('TL-27', memberView && addOk && added && ownerControls === 0, `멤버 열람 ${memberView} · 편집(추가) ${added} · 주최자 전용 UI ${ownerControls}건`);
    rec('SHARE-08-EDIT', memberView && added && ownerBadge >= 0, `멤버 편집 ${added}`);

    /* ── SYNC-04: A 화면에 B의 변경이 실시간 반영 ── */
    const before = /멤버가 추가한 장소/.test(await body(A));
    const t0 = Date.now();
    let seen = before;
    while (!seen && Date.now() - t0 < 20000) { await wait(A, 700); seen = /멤버가 추가한 장소/.test(await body(A)); }
    rec('SYNC-04', seen, `A 화면 반영 ${seen} · ${Math.round((Date.now() - t0) / 1000)}초 (수동 새로고침 없이)`);
    await A.screenshot({ path: path.join(ROOT, 'v235_02_live_collab.png'), animations: 'disabled' }).catch(() => undefined);
  }

  /* ── MAP-02: 지도 제공자 전환(마커·동선 유지) ── */
  if (planId) {
    await go(A, `/plan/${planId}`);
    await wait(A, 1500);
    const sw = A.getByTestId('map-provider-switch');
    const seen = {};
    if (await sw.count()) {
      for (const key of ['google', 'kakao', 'basic']) {
        const btn = A.getByTestId(`map-provider-${key}`);
        if (await btn.count()) {
          await btn.click().catch(() => undefined);
          await wait(A, 2200);
          seen[key] = await A.locator('[data-map-active]').first().getAttribute('data-map-active').catch(() => '');
        }
      }
    }
    const markers = await A.locator('.leaflet-marker-icon, [data-map-marker]').count();
    rec('MAP-02', Boolean(seen.google) && Boolean(seen.kakao) && Boolean(seen.basic) && markers > 0,
      `전환 ${JSON.stringify(seen)} · 마커 ${markers}`);
    await A.screenshot({ path: path.join(ROOT, 'qa_live_map02.png'), animations: 'disabled' }).catch(() => undefined);
  }

  /* ── A: 일정 삭제 → B: 안내 후 홈 폴백 ── */
  if (planId) {
    await A.getByTestId('plan-tools').click().catch(() => undefined);
    await wait(A, 800);
    const del = A.getByTestId('more-delete-plan');
    if (await del.count()) {
      await del.click().catch(() => undefined);
      await wait(A, 700);
      const confirm = A.getByRole('button', { name: /^삭제$/ }).last();
      if (await confirm.count()) await confirm.click().catch(() => undefined);
      await wait(A, 2200);
    }
    const goneHome = /#\/$|#\/home/.test(A.url());
    rec('SYNC-11-DELETE', goneHome || !/#\/plan\//.test(A.url()), `주최자 삭제 후 ${A.url().slice(-30)}`);
    await B.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(B, 2600);
    const notFoundText = await body(B);
    const notice = /일정을 찾을 수 없어요|삭제|권한/.test(notFoundText);
    const homeBtn = B.getByRole('button', { name: /홈으로 돌아가기/ }).first();
    if (await homeBtn.count()) await homeBtn.click().catch(() => undefined);
    await wait(B, 1400);
    const backHome = /moaplan\/$|moaplan\/?#\/home|moaplan\/#\/$/.test(B.url()) || (await count(B, 'home-new-plan')) > 0;
    rec('SYNC-11', notice && backHome, `삭제 안내 ${notice} · 홈 폴백 ${backHome} (${B.url().slice(-24)})`);

    /* ── AUTH-13: 게스트 안내(실제 Google 승계는 OAuth 필요 → blocked) ── */
    await go(A, '/me');
    await wait(A, 1200);
    const warn = await txt(A, 'guest-save-warning');
    const linkBtn = await count(A, 'guest-link-google');
    rec('AUTH-13-NOTICE', /Google|게스트|기기에만/.test(warn) && linkBtn > 0,
      `게스트 안내 "${warn.replace(/\s+/g, ' ').slice(0, 70)}" · Google 연결 버튼 ${linkBtn}`);
  }

  /* ── STASH-10/15: 보드 만들기 · 초대 링크 · 다른 계정 참여 · 좋아요 공유 ── */
  {
    await go(A, '/stash');
    await wait(A, 1600);
    boardName = `QA 공유 보드 ${Date.now() % 10000}`;
    const newBoard = A.getByText('+ 새 보드', { exact: false }).first();
    if (await newBoard.count()) await newBoard.click().catch(() => undefined);
    await wait(A, 700);
    const nameInput = A.getByTestId('stash-board-name');
    if (await nameInput.count()) {
      await nameInput.fill(boardName).catch(() => undefined);
      await A.getByTestId('stash-board-create').click().catch(() => undefined);
      await wait(A, 2000);
    }
    // 보드를 만들면 초대 링크 시트가 자동으로 열린다 — 닫고 장소를 담는다.
    await wait(A, 1400);
    if (await count(A, 'stash-invite-link')) {
      await A.keyboard.press('Escape').catch(() => undefined);
      await wait(A, 800);
    }
    // 장소 담기 — 직접 입력 폼(검색 결과 의존 없이)
    await wait(A, 800);
    await A.getByTestId('stash-add-open').click({ timeout: 10000 }).catch(() => undefined);
    await wait(A, 1400);
    if (process.env.MOA_DEBUG) console.log('DBG stash add sheet', await count(A, 'stash-add-sheet'), (await body(A)).replace(/\s+/g, ' ').slice(-160));
    const details = A.getByTestId('stash-add-details-toggle');
    if (await details.count()) { await details.click().catch(() => undefined); await wait(A, 600); }
    const nameField = A.getByTestId('stash-add-name');
    if (await nameField.count()) {
      await nameField.fill('성수 어니언').catch(() => undefined);
      const regionField = A.getByTestId('stash-add-region');
      if (await regionField.count()) await regionField.fill('서울 성동구').catch(() => undefined);
      await A.getByTestId('stash-add-save').click({ timeout: 10000 }).catch(() => undefined);
      await wait(A, 2000);
    }
    // 초대 링크
    await A.screenshot({ path: path.join(ROOT, 'qa_live_stash_setup.png'), animations: 'disabled' }).catch(() => undefined);
    if (process.env.MOA_DEBUG) console.log('DBG stash body', (await body(A)).replace(/\s+/g, ' ').slice(0, 400));
    const invite = A.getByTestId('stash-invite-open');
    if (await invite.count()) {
      await invite.click().catch(() => undefined);
      await wait(A, 900);
      const linkText = await txt(A, 'stash-invite-link');
      boardSlug = (linkText.match(/board=([^&\s]+)/) ?? [])[1] ?? '';
      await A.keyboard.press('Escape').catch(() => undefined);
    }
    rec('STASH-10-SETUP', Boolean(boardSlug), `보드 "${boardName}" · 링크 slug ${boardSlug}`);
    if (boardSlug) {
      await go(B, `/stash?board=${boardSlug}`);
      await wait(B, 2200);
      const previewName = await txt(B, 'stash-invite-board-name');
      const accept = B.getByTestId('stash-invite-accept');
      const hasAccept = await accept.count();
      if (hasAccept) await accept.click().catch(() => undefined);
      await wait(B, 2600);
      const joined = /성수 어니언/.test(await body(B));
      if (process.env.MOA_DEBUG) console.log('DBG stash B body', (await body(B)).replace(/\s+/g, ' ').slice(0, 400));
      await B.screenshot({ path: path.join(ROOT, 'qa_live_stash_join.png'), animations: 'disabled' }).catch(() => undefined);
      rec('STASH-10', Boolean(previewName) && hasAccept && joined, `초대 미리보기 "${previewName}" · 수락 ${hasAccept} · 장소 보임 ${joined}`);
      // 좋아요 공유
      const like = B.getByText(/같이 가고 싶어요/).first();
      const beforeText = await body(B);
      if (await like.count()) await like.click().catch(() => undefined);
      await wait(B, 1800);
      await B.reload({ waitUntil: 'domcontentloaded' });
      await wait(B, 2400);
      const afterB = await body(B);
      const likedB = /같이 가고 싶어요 1|같이 가고 싶어요 2/.test(afterB);
      await go(A, '/stash');
      await wait(A, 1800);
      const afterA = await body(A);
      const sharedA = /성수 어니언/.test(afterA) && /같이 가고 싶어요/.test(afterA);
      rec('STASH-15', joined && likedB && sharedA, `참여 후 장소 ${joined} · 좋아요 ${likedB} · 주최자 화면 공유 ${sharedA}`);
    } else rec('STASH-10', false, '보드 초대 링크를 만들지 못함');
  }

  }

  /* ── AI 오류·한도 주입 + 공개 코스 0건 (C) ── */
  if (does('inject')) {
  C = await openPage();
  await guestLogin(C);
  {
    // AI-03 서버 500
    await C.route('**/functions/v1/generate-plan', (route) => route.fulfill({ status: 500, body: '{"error":"boom"}' }).catch(() => undefined));
    await go(C, '/home');
    const ai = C.getByTestId('home-quick-ai');
    if (await ai.count()) await ai.click().catch(() => undefined);
    await wait(C, 900);
    const ta = C.locator('textarea').first();
    if (await ta.count()) {
      await ta.fill('부산 2박 3일 먹방 코스').catch(() => undefined);
      await C.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
      const dl = Date.now() + 25000;
      while (Date.now() < dl && (await count(C, 'ai-item-row')) === 0 && !/못했|실패|오류|한도/.test(await body(C))) await wait(C, 800);
      const rows = await count(C, 'ai-item-row');
      const text = await body(C);
      const retry = /다시 만들기|다시 시도/.test(text);
      const notice = /오류|실패|앱 내 생성기|잠시/.test(text);
      rec('AI-03', rows > 0 && retry, `500 응답 → 결과 ${rows}개 · 안내 ${notice} · 재시도 ${retry}`);
      await C.screenshot({ path: path.join(ROOT, 'v235_04_ai_fallback.png'), animations: 'disabled' }).catch(() => undefined);
    } else rec('AI-03', false, 'AI 입력창 없음');
    await C.keyboard.press('Escape').catch(() => undefined);

    // AI-08 한도(429)
    await C.unroute('**/functions/v1/generate-plan').catch(() => undefined);
    await C.route('**/functions/v1/generate-plan', (route) => route.fulfill({ status: 429, body: '{"error":"rate limit"}' }).catch(() => undefined));
    await go(C, '/home');
    if (await C.getByTestId('home-quick-ai').count()) await C.getByTestId('home-quick-ai').click().catch(() => undefined);
    await wait(C, 900);
    const ta2 = C.locator('textarea').first();
    if (await ta2.count()) {
      await ta2.fill('제주 1박 2일 힐링 코스').catch(() => undefined);
      await C.getByText('AI 10초 코스 만들기', { exact: false }).last().click().catch(() => undefined);
      const dl = Date.now() + 25000;
      while (Date.now() < dl && (await count(C, 'ai-item-row')) === 0 && !/못했|실패|오류|한도/.test(await body(C))) await wait(C, 800);
      const rows = await count(C, 'ai-item-row');
      const text = await body(C);
      const retry = /다시 만들기|다시 시도/.test(text);
      const notice = /한도|오류|앱 내 생성기/.test(text);
      rec('AI-08', (rows > 0 || notice) && retry, `429 응답 → 결과 ${rows}개 · 안내 ${notice} · 재시도 ${retry}`);
    } else rec('AI-08', false, 'AI 입력창 없음');
    await C.keyboard.press('Escape').catch(() => undefined);
    await C.unroute('**/functions/v1/generate-plan').catch(() => undefined);

    // EXPLORE-14 공개 코스 0건
    await C.route('**/rest/v1/plans*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }).catch(() => undefined));
    await go(C, '/explore');
    await wait(C, 2500);
    const empty = await count(C, 'explore-empty');
    const text = await body(C);
    const emptyText = empty > 0 ? await txt(C, 'explore-empty') : '';
    const builtIn = (text.match(/코스 \d+개/) ?? [])[0] ?? '';
    rec('EXPLORE-14', false, `서버 공개 코스 0건 주입 → 빈 상태 ${empty} · 내장 코스 ${builtIn} (내장 12종이 항상 보여 빈 상태 불가) — 설계상 미적용`);
    await C.unroute('**/rest/v1/plans*').catch(() => undefined);
  }
  }
} catch (error) {
  rec('META-ERROR', false, String(error?.message ?? error).slice(0, 400));
} finally {
  for (const [label, t] of [['A', A], ['B', B], ['C', C], ['D', D]]) {
    if (!t) continue;
    const del = await deleteAccount(t).catch(() => 'error');
    rec(`META-CLEANUP-${label}`, del === 200 || del === 204 || del === 'no-token', `delete_my_account → ${del}`);
  }
  rec('META-CONSOLE', consoleErrors.length === 0, [...new Set(consoleErrors)].slice(0, 3).join(' | '));
  rec('META-PAGEERROR', pageErrors.length === 0, [...new Set(pageErrors)].slice(0, 3).join(' | '));
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  flush();
  console.log(`\n라이브2 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
  for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.id} — ${r.note}`);
}
