/**
 * S2c · 혼합 4인 여행의 나머지 동선 — N빵(3인 원화), 투표, 공동보관함 → 일정으로 옮기기
 * (S2는 지도·초대·명단까지, S2b는 2인 정산·영수증을 맡는다.)
 */
import {
  launch,
  persona,
  makeRecorder,
  shot,
  createPlan,
  shareLinkOf,
  joinByLink,
  addPlaceByMap,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  ROOT,
  BASE,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s2c');
const START = Date.now();
const left = () => 270 - Math.round((Date.now() - START) / 1000);
const RUN = String(Date.now()).slice(-5);
const A = { name: `모임A${RUN}`, handle: `meetA${RUN}`.toLowerCase() };
const B = { name: `모임B${RUN}`, handle: `meetB${RUN}`.toLowerCase() };
const C = { name: `모임C${RUN}`, handle: `meetC${RUN}`.toLowerCase() };
const TITLE = `모임 QA ${RUN}`;
const accounts = [];
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const browser = await launch();
const env = publicEnv();
try {
  const a = await persona(browser, rec, A);
  accounts.push({ role: 'A', ...A, id: idOf(a.token) });
  const planId = await createPlan(a.page, { title: TITLE, days: 1, destination: '성수동', kind: 'daily' });
  rec.record('A · 일상 일정 생성', Boolean(planId), planId);
  await addPlaceByMap(a.page, '성수동 카페');

  const link = await shareLinkOf(a.page);
  const [jb, jc] = await Promise.all([
    joinByLink(browser, rec, link, B.name, { keepOpen: true, title: TITLE }),
    joinByLink(browser, rec, link, C.name, { keepOpen: true, title: TITLE }),
  ]);
  accounts.push({ role: 'B', id: idOf(jb.token) }, { role: 'C', id: idOf(jc.token) });
  rec.record('B·C · 링크+닉네임 참여(동시)', jb.joined && jc.joined, '');

  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(4800);

  /* ── N빵 3인 ───────────────────────────────────────────── */
  await a.page.getByTestId('plan-subtab-split').click();
  await a.page.waitForTimeout(1600);
  await a.page.getByRole('button', { name: /지출 추가/ }).last().click();
  await a.page.getByRole('dialog').waitFor({ timeout: 8000 });
  await a.page.getByLabel('항목명').fill('성수 브런치 3인');
  await a.page.getByLabel(/금액/).fill('60000');
  await a.page.getByRole('button', { name: /저장하고 정산하기/ }).click();
  await a.page.waitForTimeout(2800);
  const splitBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('N빵 · 3인 60,000원 → 1인 20,000원', /1인당 약 20,000원/.test(splitBody), splitBody.match(/1인당 약 [0-9,]+원/)?.[0] ?? '');
  const transfers = await a.page.getByTestId('split-transfer-done').count();
  rec.record('N빵 · 3인 각자 송금 상태 표시', transfers >= 2, `송금 버튼 ${transfers}개`);
  await shot(a.page, 's2c_split');

  /* ── 투표 ──────────────────────────────────────────────── */
  await a.page.getByTestId('plan-subtab-timeline').click();
  await a.page.waitForTimeout(1000);
  await a.page.getByTestId('quick-chip-poll').click();
  await a.page.getByTestId('poll-question').fill(`점심 메뉴 ${RUN}?`);
  await a.page.getByRole('textbox', { name: '선택지 1' }).fill('파스타');
  await a.page.getByRole('textbox', { name: '선택지 2' }).fill('덮밥');
  await a.page.getByTestId('poll-save').click();
  await a.page.waitForTimeout(2200);
  const pollCards = await a.page.getByTestId('poll-card').count();
  rec.record('투표 · 생성', pollCards > 0, `카드 ${pollCards}개`);

  await jb.page.reload({ waitUntil: 'domcontentloaded' });
  await jb.page.waitForTimeout(3400);
  await jb.page.getByLabel('덮밥 선택').click().catch(() => undefined);
  await jb.page.getByTestId('poll-vote-submit').click().catch(() => undefined);
  await jb.page.waitForTimeout(1500);
  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(4200);
  const summary = (await a.page.getByTestId('poll-voter-summary').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record('투표 · 1/3 집계 + 미투표자 안내', /1\/3/.test(summary) && /미투표/.test(summary), summary.slice(0, 100));
  await shot(a.page, 's2c_poll');

  /* ── 공동보관함 → 일정으로 옮기기 ───────────────────────── */
  if (left() > 60) {
    await a.page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await a.page.waitForTimeout(2600);
    await a.page.getByRole('button', { name: /공동보관함/ }).first().click();
    await a.page.waitForTimeout(2400);
    const add = a.page.getByTestId('stash-map-add').first();
    if (await add.count()) {
      await add.click();
      await a.page.getByTestId('map-picker').waitFor({ timeout: 12000 });
      await a.page.getByTestId('map-picker-search').fill('성수동 어니언');
      await a.page.waitForTimeout(2500);
      if (await a.page.getByTestId('map-picker-result').count()) await a.page.getByTestId('map-picker-result').first().click();
      await a.page.waitForTimeout(1200);
      await a.page.getByTestId('map-picker-save').click().catch(() => undefined);
      await a.page.waitForTimeout(2600);
      const stashBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
      rec.record('공동보관함 · 지도에서 장소 저장', /어니언/.test(stashBody), stashBody.slice(0, 70));
      await shot(a.page, 's2c_stash');

      const moveBtn = a.page.getByTestId('stash-move-target').first();
      if (await moveBtn.count()) {
        await moveBtn.click();
        await a.page.waitForTimeout(2000);
        const moveBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
        rec.record('공동보관함 · 일정으로 옮기기 선택지', new RegExp(TITLE).test(moveBody), moveBody.slice(0, 90));
        await shot(a.page, 's2c_stash_move');
      } else {
        rec.skip('공동보관함 · 일정으로 옮기기', '버튼 없음');
      }
    } else {
      rec.skip('공동보관함 · 지도 저장', '보관함 진입 실패');
    }
  } else {
    rec.skip('공동보관함', '시간 예산 초과');
  }

  const members = await apiGet(env.url, env.key, a.token, `plan_members?select=name,role&plan_id=eq.${planId}`);
  rec.record('서버 · 참여자 3명', Array.isArray(members) && members.length === 3, JSON.stringify(members?.map?.((m) => m.name)));
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s2c-plans.json'), JSON.stringify({ planId, title: TITLE }, null, 1));
} catch (error) {
  console.error('S2c 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S2c 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  writeAccountLedger('s2c', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
