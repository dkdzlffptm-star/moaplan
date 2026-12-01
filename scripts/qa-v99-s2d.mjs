/**
 * S2d · 공동보관함(던져두기) — 지도 핀으로 저장 → 일정으로 옮기기
 * 검색(지오코딩)이 막힌 환경에서 '지도 가운데 핀 + 이름 입력' 경로가 동작하는지 확인한다.
 */
import {
  launch,
  persona,
  makeRecorder,
  shot,
  createPlan,
  addPlaceByMap,
  writeAccountLedger,
  ROOT,
  BASE,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s2d');
const RUN = String(Date.now()).slice(-5);
const A = { name: `보관A${RUN}`, handle: `stashA${RUN}`.toLowerCase() };
const TITLE = `보관함 QA ${RUN}`;
const accounts = [];

const browser = await launch();
try {
  const a = await persona(browser, rec, A);
  const planId = await createPlan(a.page, { title: TITLE, days: 1, destination: '성수동', kind: 'daily' });
  rec.record('A · 일정 생성', Boolean(planId), planId);
  await addPlaceByMap(a.page, '성수동 카페');

  await a.page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(2800);
  await a.page.getByRole('button', { name: /공동보관함/ }).first().click();
  await a.page.waitForTimeout(2600);

  const add = a.page.getByTestId('stash-map-add').first();
  rec.record('공동보관함 · 화면 진입', (await add.count()) > 0, '');
  await add.click();
  await a.page.getByTestId('map-picker').waitFor({ timeout: 15000 });

  // 검색 결과 없음 상태를 한 번 확인(지오코딩 미설정 시 사용자가 보는 화면)
  await a.page.getByTestId('map-picker-search').fill('성수동 어니언');
  await a.page.waitForTimeout(3000);
  const hits = await a.page.getByTestId('map-picker-result').count();
  const pickerBody = (await a.page.getByTestId('map-picker').innerText()).replace(/\s+/g, ' ');
  rec.record('지도 검색 · 임의 장소 검색 결과', hits > 0, hits > 0 ? `결과 ${hits}건` : `결과 0건 · 안내="${pickerBody.slice(0, 80)}"`);
  await shot(a.page, 's2d_picker_empty');

  // 지도 가운데 핀으로 좌표를 잡고 이름을 직접 적어 저장
  await a.page.getByTestId('map-picker-center').click().catch(() => undefined);
  await a.page.waitForTimeout(1200);
  const nameInput = a.page.getByTestId('map-picker-name');
  const nameShown = await nameInput.count();
  if (nameShown) await nameInput.fill('어니언 성수');
  const save = a.page.getByTestId('map-picker-save');
  const saveEnabled = await save.isEnabled().catch(() => null);
  await save.click().catch(() => undefined);
  await a.page.waitForTimeout(3200);
  const after = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('공동보관함 · 지도 핀 + 이름으로 저장', nameShown > 0 && /어니언/.test(after), `이름칸=${nameShown} · 저장버튼 활성=${saveEnabled}`);
  await shot(a.page, 's2d_stash_saved');

  const move = a.page.getByTestId('stash-move-target').first();
  const hasMove = await move.count();
  if (hasMove) {
    await move.click();
    await a.page.waitForTimeout(2200);
    const moveBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('공동보관함 · 일정으로 옮기기 대상 선택', new RegExp(TITLE).test(moveBody), moveBody.slice(0, 90));
    const target = a.page.getByRole('button', { name: new RegExp(TITLE) }).first();
    if (await target.count()) {
      await target.click();
      await a.page.waitForTimeout(2600);
      const moved = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
      rec.record('공동보관함 · 일정으로 실제 이동', /옮겼|추가했|어니언/.test(moved), moved.slice(0, 90));
    }
    await shot(a.page, 's2d_stash_move');
  } else {
    rec.skip('공동보관함 · 일정으로 옮기기', '버튼 없음');
  }

  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s2d-plans.json'), JSON.stringify({ planId, title: TITLE }, null, 1));
} catch (error) {
  console.error('S2d 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S2d 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  writeAccountLedger('s2d', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
