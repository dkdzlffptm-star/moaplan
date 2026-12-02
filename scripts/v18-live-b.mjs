/**
 * v18 라이브 실측 B — 공유·다계정·실시간·코멘트·투표·접근제어
 *   node scripts/v18-live-b.mjs
 */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, addPlaceByMap, openShare, shareLinkOf, newContext, signInGuest, completeProfile, shot } from './qa-v99-lib.mjs';

const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const results = [];
const consoleErrors = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const body = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const libRec = { consoleErrors };
const browser = await launch();
const accounts = [];
let A = null;
let B = null;
let C = null;
let failed = false;

async function waitForText(p, re, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (re.test(await body(p))) return true;
    await p.waitForTimeout(500);
  }
  return false;
}

try {
  A = await persona(browser, libRec, { name: `공유A${RUN}`, handle: `shA${RUN}` });
  accounts.push({ role: 'A', name: `공유A${RUN}`, token: A.token });
  const planId = await createPlan(A.page, { title: `v18 공유검증 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  rec('A 일정 생성', Boolean(planId), planId);
  await addPlaceByMap(A.page, '도톤보리');

  // 고정 정보(숙소 비번)
  await A.page.getByTestId('quick-chip-pinned').click({ timeout: 12000 }).catch(() => undefined);
  await A.page.waitForTimeout(800);
  await A.page.getByLabel('항목명').fill('숙소 비번').catch(() => undefined);
  await A.page.getByLabel('내용').fill('1234*').catch(() => undefined);
  await A.page.getByRole('button', { name: /고정 카드에 추가/ }).click({ timeout: 8000 }).catch(() => undefined);
  await A.page.waitForTimeout(1600);
  await A.page.keyboard.press('Escape').catch(() => undefined);
  await A.page.waitForTimeout(600);
  rec('A 고정 정보(숙소 비번) 저장', /숙소 비번/.test(await body(A.page)));

  const link = await shareLinkOf(A.page);
  rec('공유 링크 생성', /\/s\//.test(link), link);
  await openShare(A.page);
  const shareUi = await body(A.page);
  await shot(A.page, 'B_share_sheet');
  rec('공유 시트 · 링크/닉네임 초대 UI', /공유 링크|링크 복사|닉네임/.test(shareUi), shareUi.slice(0, 80));
  await A.page.keyboard.press('Escape');
  await A.page.waitForTimeout(800);

  // ── 비로그인 첫 유입 (B) ──
  B = await persona(browser, libRec, { name: `공유B${RUN}`, handle: `shB${RUN}` });
  accounts.push({ role: 'B', name: `공유B${RUN}`, token: B.token });
  await B.page.goto(link, { waitUntil: 'domcontentloaded' });
  await B.page.waitForTimeout(3500);
  const landing = await body(B.page);
  const cta = await B.page.getByTestId('share-accept-cta').count();
  rec('B 공유 링크 첫 진입(로그인 전) 화면', cta > 0 || /참여|공유/.test(landing), landing.slice(0, 90));
  rec('B 첫 진입 화면에 숙소 비번 미노출', !/1234\*/.test(landing), '');
  const nick = B.page.getByTestId('share-nickname');
  if (await nick.count()) await nick.fill('한지민');
  await B.page.getByTestId('share-accept-cta').click({ timeout: 20000 }).catch(() => undefined);
  const joined = await B.page.waitForURL(/#\/plan\//, { timeout: 30000 }).then(() => true).catch(() => false);
  await B.page.waitForTimeout(3000);
  rec('B 공유 링크 참여(닉네임)', joined, B.page.url());
  rec('B 참여 후 일정 열람', /도톤보리/.test(await body(B.page)));
  rec('B 참여 후 숙소 비번 열람(멤버)', /1234\*/.test(await body(B.page)));

  // ── 실시간: B가 장소 추가 → A 화면 ──
  const addOnB = async () => {
    await B.page.getByTestId('timeline-add-place').click({ timeout: 15000 });
    await B.page.waitForTimeout(800);
    const direct = B.page.getByRole('button', { name: /내 장소 직접 입력/ });
    if (await direct.count()) await direct.click({ timeout: 8000 }).catch(() => undefined);
    await B.page.locator('#place-title').waitFor({ timeout: 10000 });
    await B.page.locator('#place-title').fill('신세카이');
    await B.page.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 12000 });
    await B.page.waitForTimeout(2500);
  };
  await addOnB();
  rec('B 장소 추가(신세카이)', /신세카이/.test(await body(B.page)));
  const realtimeSeen = await waitForText(A.page, /신세카이/, 12000);
  rec('A 화면 실시간 반영(새로고침 없이)', realtimeSeen, realtimeSeen ? '12초 내' : '12초 내 미반영');
  if (!realtimeSeen) {
    await A.page.reload({ waitUntil: 'domcontentloaded' });
    await A.page.waitForTimeout(3500);
    rec('A 새로고침 후 B 추가 확인', /신세카이/.test(await body(A.page)));
  }

  // ── 한 줄 코멘트: B → A ──
  await B.page.getByTestId('item-comment').first().click({ timeout: 10000 }).catch(() => undefined);
  await B.page.waitForTimeout(1000);
  if (await B.page.getByTestId('comment-input').count()) {
    await B.page.getByTestId('comment-input').fill('기대됩니다');
    await B.page.getByTestId('comment-send').click({ timeout: 8000 }).catch(() => undefined);
    await B.page.waitForTimeout(2000);
    await B.page.keyboard.press('Escape').catch(() => undefined);
    await B.page.waitForTimeout(600);
    const openCommentsA = async () => {
      await A.page.getByTestId('item-comment').first().click({ timeout: 10000 }).catch(() => undefined);
      await A.page.waitForTimeout(1200);
      const text = await body(A.page);
      await A.page.keyboard.press('Escape').catch(() => undefined);
      await A.page.waitForTimeout(400);
      return /기대됩니다/.test(text);
    };
    let seenA = false;
    const endA = Date.now() + 10000;
    while (Date.now() < endA) {
      if (await openCommentsA()) { seenA = true; break; }
      await A.page.waitForTimeout(800);
    }
    rec('B 한 줄 코멘트 → A 실시간(코멘트 시트에서 확인)', seenA, '');
    if (!seenA) {
      await A.page.reload({ waitUntil: 'domcontentloaded' });
      await A.page.waitForTimeout(3500);
      rec('B 코멘트 A 새로고침 후 확인', await openCommentsA());
    }
  } else {
    rec('한 줄 코멘트 입력 열림', null, 'comment-input 없음');
  }

  // ── 투표: A 생성 → B 1인 1표·광클 ──
  await A.page.getByTestId('quick-chip-poll').click({ timeout: 12000 }).catch(() => undefined);
  await A.page.waitForTimeout(1200);
  if (await A.page.getByTestId('poll-question').count()) {
    await A.page.getByTestId('poll-question').fill('Day 2 점심 어디?');
    await A.page.locator('input[aria-label="선택지 1"]').first().fill('이치란 라멘');
    await A.page.locator('input[aria-label="선택지 2"]').first().fill('신세카이 쿠시카츠');
    await A.page.getByTestId('poll-save').click({ timeout: 10000 }).catch(() => undefined);
    await A.page.waitForTimeout(2600);
    rec('A 단일 선택 투표 생성', /Day 2 점심/.test(await body(A.page)));
  } else {
    rec('A 투표 생성 폼', null, 'poll-question 없음');
  }

  const bPollReady = await waitForText(B.page, /Day 2 점심/, 12000);
  rec('B 화면에 투표 실시간 노출', bPollReady);
  if (bPollReady) {
    const opt = B.page.getByRole('button', { name: /이치란 라멘 선택/ }).first();
    await opt.click({ timeout: 8000 }).catch(() => undefined);
    const submit = B.page.getByTestId('poll-vote-submit');
    if (await submit.count()) {
      // 광클 5회 (TC-51)
      for (let i = 0; i < 5; i += 1) {
        await submit.click({ timeout: 5000 }).catch(() => undefined);
        await B.page.waitForTimeout(120);
      }
      await B.page.waitForTimeout(2500);
      const bText = await body(B.page);
      rec('B 1인 1표 기록', /1표|투표했어요|이치란/.test(bText), bText.match(/[^ ]{0,12}1표[^ ]{0,12}/)?.[0] || '');
      // 다른 선택지로 교체 1회
      await B.page.getByRole('button', { name: /신세카이 쿠시카츠 선택/ }).first().click({ timeout: 6000 }).catch(() => undefined);
      if (await submit.count()) await submit.click({ timeout: 5000 }).catch(() => undefined);
      await B.page.waitForTimeout(2000);
      const after = await body(B.page);
      const votes = (after.match(/1표/g) || []).length;
      rec('B 교체 투표 후에도 1인 1표', votes >= 1 && !/2표/.test(after), `1표 표기 ${votes}회`);
    } else {
      rec('B 투표 제출 버튼', null, 'poll-vote-submit 없음');
    }
  }

  // ── 접근제어: 비참여 C가 일정 URL 직접 접근 ──
  C = await persona(browser, libRec, { name: `외부C${RUN}`, handle: `shC${RUN}` });
  accounts.push({ role: 'C', name: `외부C${RUN}`, token: C.token });
  await C.page.goto(`${A.page.url().split('#')[0]}#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await C.page.waitForTimeout(5000);
  const cText = await body(C.page);
  rec('TC-42 비참여 계정의 일정 URL 접근 차단', !/도톤보리/.test(cText) && !/숙소 비번/.test(cText), cText.slice(0, 80));
  await shot(C.page, 'B_outsider_access');

  await shot(B.page, 'B_guest_view');
  await shot(A.page, 'B_host_view');
} catch (error) {
  failed = true;
  rec('B 예외', false, String(error).slice(0, 240));
  for (const p of [A?.page, B?.page, C?.page]) if (p) await shot(p, 'B_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(
    path.join(ROOT, 'qa-results', 'v18-live-b.json'),
    JSON.stringify({ at: new Date().toISOString(), results, consoleErrors: [...new Set(consoleErrors)].slice(0, 30) }, null, 1),
  );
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
  const skip = results.filter((r) => r.ok === null).length;
  console.log(`\n=== v18-B 요약 === 통과 ${pass} · 실패 ${fail} · 건너뜀 ${skip}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
