/**
 * v18 라이브 실측 B2 — 투표 1인1표·광클·마감, 비참여 접근제어 (TC-21/22/51/42)
 */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, addPlaceByMap, shareLinkOf, shot } from './qa-v99-lib.mjs';

const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const libRec = { consoleErrors: [] };
const body = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const browser = await launch();
const accounts = [];
let failed = false;
const A = { page: null };
const B = { page: null };
const C = { page: null };

try {
  const a = await persona(browser, libRec, { name: `투표A${RUN}`, handle: `pA${RUN}` });
  Object.assign(A, a);
  accounts.push({ name: a.name, token: a.token });
  const planId = await createPlan(A.page, { title: `v18 투표검증 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await addPlaceByMap(A.page, '도톤보리');
  const link = await shareLinkOf(A.page);
  rec('A 일정·공유 링크', Boolean(planId && link), planId);

  // 투표 생성
  await A.page.getByTestId('quick-chip-poll').click({ timeout: 12000 }).catch(() => undefined);
  await A.page.waitForTimeout(1200);
  await A.page.getByTestId('poll-question').fill('Day 2 점심 어디?');
  await A.page.locator('input[aria-label="선택지 1"]').first().fill('이치란 라멘');
  await A.page.locator('input[aria-label="선택지 2"]').first().fill('신세카이 쿠시카츠');
  await A.page.getByTestId('poll-save').click({ timeout: 10000 });
  await A.page.waitForTimeout(2800);
  rec('A 단일 선택 투표 생성', /Day 2 점심/.test(await body(A.page)));
  const plans = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}&select=polls`, {
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${A.token}` },
  }).then((r) => r.json());
  const poll = plans?.[0]?.polls?.[0];
  rec('투표 스키마(단일·선택지 2)', Boolean(poll) && poll.multi === false && poll.options.length === 2, JSON.stringify(poll).slice(0, 120));

  // B 참여
  const b = await persona(browser, libRec, { name: `투표B${RUN}`, handle: `pB${RUN}` });
  Object.assign(B, b);
  accounts.push({ name: b.name, token: b.token });
  await B.page.goto(link, { waitUntil: 'domcontentloaded' });
  await B.page.waitForTimeout(3000);
  const nick = B.page.getByTestId('share-nickname');
  if (await nick.count()) await nick.fill('한지민');
  await B.page.getByTestId('share-accept-cta').click({ timeout: 20000 }).catch(() => undefined);
  await B.page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await B.page.waitForTimeout(3500);
  rec('B 링크 참여', /#\/plan\//.test(B.page.url()) && /Day 2 점심/.test(await body(B.page)));

  // B 투표: 이치란 → 광클 5회
  await B.page.getByRole('button', { name: /이치란 라멘 선택/ }).first().click({ timeout: 10000 }).catch(() => undefined);
  const submit = B.page.getByTestId('poll-vote-submit');
  if (await submit.count()) {
    for (let i = 0; i < 5; i += 1) {
      await submit.click({ timeout: 4000 }).catch(() => undefined);
      await B.page.waitForTimeout(100);
    }
    await B.page.waitForTimeout(2800);
    const bText = await body(B.page);
    rec('TC-51 광클 5회 후 투표 상태 표시', (await B.page.getByTestId('poll-voted-state').count()) > 0, bText.match(/[^ ]{0,10}표[^ ]{0,10}/)?.[0] || '');

    // 서버에서 B의 표가 1표인지 확인
    const after = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}&select=polls`, {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${A.token}` },
    }).then((r) => r.json());
    const p2 = after?.[0]?.polls?.[0];
    const ballots = p2?.ballots ?? [];
    const mine = ballots.filter((x) => x.voter === '한지민' || x.voter === b.name);
    rec('TC-51 서버에 B 표 1개만 기록', ballots.length === 1 && mine.length === 1 && (mine[0]?.option_ids || []).length === 1, `ballots=${JSON.stringify(ballots).slice(0, 160)}`);

    // 다른 선택지로 교체 1회
    await B.page.getByRole('button', { name: /신세카이 쿠시카츠 선택/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    if (await B.page.getByTestId('poll-vote-submit').count()) await B.page.getByTestId('poll-vote-submit').click({ timeout: 5000 }).catch(() => undefined);
    await B.page.waitForTimeout(2500);
    const after2 = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}&select=polls`, {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${A.token}` },
    }).then((r) => r.json());
    const p3 = after2?.[0]?.polls?.[0];
    const total = (p3?.ballots ?? []).length;
    rec('B 교체 투표 후에도 총 1표', total === 1, `총 ${total}표 · ${JSON.stringify((p3?.ballots ?? []).map((x) => x.option_ids)).slice(0, 80)}`);

    // A가 마감
    await A.page.getByTestId('poll-toggle-closed').first().click({ timeout: 10000 }).catch(() => undefined);
    await A.page.waitForTimeout(2500);
    await B.page.reload({ waitUntil: 'domcontentloaded' });
    await B.page.waitForTimeout(3500);
    const bClosed = await body(B.page);
    const closedShown = /마감|투표가 마감/.test(bClosed);
    const beforeBallots = JSON.stringify(p3?.ballots ?? []);
    await B.page.getByRole('button', { name: /이치란 라멘 선택/ }).first().click({ timeout: 5000 }).catch(() => undefined);
    const revote = B.page.getByTestId('poll-vote-submit');
    if (await revote.count()) await revote.click({ timeout: 5000 }).catch(() => undefined);
    await B.page.waitForTimeout(2000);
    const afterClose = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}&select=polls`, {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${A.token}` },
    }).then((r) => r.json());
    const ballotsAfter = JSON.stringify(afterClose?.[0]?.polls?.[0]?.ballots ?? []);
    rec('TC-22 마감 후 B 재투표 차단(서버 표 불변)', closedShown && ballotsAfter === beforeBallots, `closed=${closedShown} unchanged=${ballotsAfter === beforeBallots}`);
    await shot(B.page, 'B2_poll_closed');
  } else {
    rec('B 투표 제출 버튼', null, 'poll-vote-submit 없음');
  }

  // C 비참여 접근
  const c = await persona(browser, libRec, { name: `외부C${RUN}`, handle: `pC${RUN}` });
  Object.assign(C, c);
  accounts.push({ name: c.name, token: c.token });
  await C.page.goto(`https://dkdzlffptm-star.github.io/moaplan/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await C.page.waitForTimeout(5000);
  const cText = await body(C.page);
  rec('TC-42 비참여 계정의 일정 접근 차단', !/도톤보리/.test(cText) && !/숙소 비번/.test(cText), cText.slice(0, 90));
  await shot(C.page, 'B2_outsider');
} catch (error) {
  failed = true;
  rec('B2 예외', false, String(error).slice(0, 240));
  if (A.page) await shot(A.page, 'B2_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', 'v18-live-b2.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
  for (const a of accounts) {
    if (!a.token) continue;
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => ({ status: 'ERR' }));
    console.log(`cleanup ${a.name}: ${res.status}`);
  }
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v18-B2 요약 === 통과 ${pass} · 실패 ${fail}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
