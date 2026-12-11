/**
 * 2단계 — 만들기 경로(새 일정·항공편 실조회·AI 코스·탐색 퍼가기) 끝단 실작동.
 *   node scripts/audit-02-create.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false });
const t = makeTools(page, log, 'audit_cr');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 240)}`);
};
const popupUrl = async (fn) => {
  const before = ctx.pages().length;
  try {
    await fn();
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (ctx.pages().length > before) {
        const p = ctx.pages()[ctx.pages().length - 1];
        await p.waitForLoadState('domcontentloaded', { timeout: 12000 }).catch(() => {});
        return { url: p.url(), page: p };
      }
      await page.waitForTimeout(250);
    }
    return { url: '', page: null, error: '새 창 없음' };
  } catch (e) {
    return { url: '', page: null, error: e.message };
  }
};

try {
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);

  // ── C1 새 일정: 오사카 직접 만들기
  await page.getByTestId('home-new-plan').click();
  await page.waitForTimeout(1200);
  await page.getByTestId('newplan-manual').click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^🇯🇵 오사카|^오사카$/ }).first().click().catch(async () => {
    await page.getByText('오사카', { exact: true }).first().click();
  });
  await page.waitForTimeout(2500);
  await t.dump('01_newplan_osaka');
  const bodyNew = await t.body();
  rec('C1', '목적지 오사카 선택 → 통화·항공편 옵션 노출', /JPY|¥|오사카/.test(bodyNew), bodyNew.split('\n').filter((l) => /JPY|¥|항공|오사카/.test(l)).slice(0, 6).join(' / '));
  // 제목
  await page.locator('#plan-title').fill('감사 오사카 2박3일');
  // 항공편 토글
  if (await page.getByTestId('newplan-flight-toggle').count()) {
    await page.getByTestId('newplan-flight-toggle').click();
    await page.waitForTimeout(800);
    await t.dump('02_newplan_flight');
    const codes = await page.getByTestId('flight-picker').count();
    rec('C2', '새 일정 항공편 입력칸(공항 검색)', codes > 0, `flight-picker=${codes}`);
    if (codes) {
      await page.getByTestId('flight-picker-origin-code').fill('ICN').catch(() => {});
      await page.getByTestId('flight-picker-dest-code').fill('NRT').catch(() => {});
      await page.waitForTimeout(400);
      const lookup = page.getByTestId('flight-picker-run').first();
      if (await lookup.count()) {
        await lookup.click();
        await page.waitForTimeout(12000);
        await t.dump('03_newplan_flight_lookup');
        const options = await page.locator('[data-testid^="flight-option-"]').count();
        const countText = await page.getByTestId('flight-picker-count').innerText().catch(() => '');
        const errText = await page.getByTestId('flight-picker-error').innerText().catch(() => '');
        rec('C3', 'ICN→NRT 실제 운항편 조회', options > 0, `옵션 ${options} · ${countText} · 오류:${errText}`);
        if (options > 0) {
          await page.locator('[data-testid^="flight-option-"]').first().click();
          await page.waitForTimeout(1500);
          const dep = await page.getByTestId('newplan-flight-dep-time').first().inputValue().catch(() => '');
          const arr = await page.getByTestId('newplan-flight-arr').first().inputValue().catch(() => '');
          rec('C3b', '운항편 선택 → 공항·시간 자동 채움', Boolean(dep), `출발 ${dep} · 도착 ${arr}`);
        }
      } else {
        rec('C3', 'ICN→NRT 조회 버튼', false, 'lookup 없음');
      }
    }
  } else {
    rec('C2', '새 일정 항공편 토글', false, '없음');
  }
  await page.getByTestId('newplan-submit').click();
  await page.waitForTimeout(5000);
  await t.dump('04_new_plan');
  const planBody = await t.body();
  rec('C4', '새 일정 생성·목적지 반영', /감사 오사카/.test(planBody) && /오사카/.test(planBody), page.url());
  const flightCards = await page.getByTestId('flight-card').count();
  rec('C5', '항공편이 일정에 카드로 반영', flightCards >= 2, `flight-card=${flightCards} · ` + planBody.split('\n').filter((l) => /ICN|NRT|공항|출발|도착/.test(l)).slice(0, 8).join(' / '));

  // 공항 카드 길찾기·지도
  if (flightCards > 0) {
    const idx = await page.getByTestId('item-directions').count();
    rec('C6', '공항 일정 카드에 지도·길찾기 버튼', idx > 0, `길찾기 ${idx}개`);
    if (idx > 0) {
      const btn = page.getByTestId('item-directions').first();
      const got = await popupUrl(() => btn.click());
      rec('C7', '공항 카드 길찾기 동작', Boolean(got.url), got.url ? decodeURIComponent(got.url).slice(0, 300) : got.error);
      if (got.page) await got.page.close().catch(() => {});
    }
  }
  const newPlanUrl = page.url();

  // ── C8 목적지 변경
  await page.getByTestId('plan-destination-open').click().catch((e) => rec('C8', '목적지 변경 열기', false, e.message));
  await page.waitForTimeout(1500);
  await t.dump('05_dest_picker');
  rec('C8', '목적지 변경 시트 열림', (await page.getByTestId('destpicker-current').count()) > 0, (await page.getByTestId('destpicker-current').innerText().catch(() => '')).slice(0, 120));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // ── C9 AI 코스 (새 일정)
  await page.getByRole('button', { name: /뒤로/ }).first().click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.getByTestId('home-quick-ai').click().catch((e) => rec('C9', 'AI 코스 열기', false, e.message));
  await page.waitForTimeout(1200);
  const ta = page.locator('textarea').first();
  await ta.fill('부산 1박2일 맛집 여행');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).first().click();
  const aiOk = await t.waitText(/AI가 만든 코스|앱 내 생성기|Gemini/, 45000);
  await t.dump('06_ai_result');
  rec('C9', 'AI 코스 생성 결과', aiOk, (await t.body()).split('\n').slice(-25).join(' / ').slice(0, 400));
  if (aiOk) {
    const rows = await page.getByTestId('ai-item-row').count();
    rec('C10', 'AI 결과 항목 선택 목록', rows > 0, `항목 ${rows}개`);
    await page.getByTestId('ai-apply').click();
    await page.waitForTimeout(5000);
    await t.dump('07_ai_plan');
    const aiBody = await t.body();
    rec('C11', 'AI 코스 일정에 반영', /부산|AI/.test(aiBody) && (await page.getByTestId('item-number').count()) > 0, `item-number=${await page.getByTestId('item-number').count()}`);

    // AI 항목: 지도 → 좌표 없음 안내?
    await page.getByTestId('item-map-open').first().click().catch(() => {});
    await page.waitForTimeout(2000);
    const mapTxt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('C12', 'AI 장소 지도 시트', mapTxt.length > 0, mapTxt.slice(0, 300));
    const noCoord = /좌표가 없/.test(await t.body());
    await t.dump('08_ai_item_map');
    rec('C13', 'AI 장소 좌표 저장 여부', !noCoord, noCoord ? '지도 시트가 "이 장소는 좌표가 없어서" 안내 = 좌표 미저장' : '좌표 있음');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    const dirBtn = page.getByTestId('item-directions').first();
    if (await dirBtn.count()) {
      const got = await popupUrl(() => dirBtn.click());
      rec('C14', 'AI 장소 길 찾기', Boolean(got.url), got.url ? decodeURIComponent(got.url).slice(0, 250) : got.error);
      if (got.page) await got.page.close().catch(() => {});
    }
    const gapKm = await page.getByTestId('route-gap-km').count();
    rec('C15', 'AI 장소 사이 거리 표시', gapKm > 0, `route-gap-km=${gapKm} (좌표 없으면 거리 없음)`);
  }

  // ── C16 탐색 퍼가기
  await page.getByRole('button', { name: /뒤로/ }).first().click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByText('코스퍼가기').last().click();
  await page.waitForTimeout(3000);
  await t.dump('09_explore');
  const firstClone = page.getByRole('button', { name: /내 일정으로 퍼가기/ }).first();
  if (await firstClone.count()) {
    await firstClone.click();
    await page.waitForTimeout(6000);
    await t.dump('10_explore_cloned');
    const cloned = await t.body();
    const items = await page.getByTestId('item-number').count();
    rec('C16', '탐색 코스 퍼가기 → 일정 생성', items > 0, `item-number=${items} · ${cloned.split('\n').slice(4, 12).join(' / ')}`);
    await page.getByTestId('item-map-open').first().click().catch(() => {});
    await page.waitForTimeout(2000);
    const mapTxt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    const noCoord = /좌표가 없/.test(mapTxt);
    rec('C17', '퍼간 코스 장소 지도', mapTxt.length > 0, `${noCoord ? '좌표 없음' : '좌표 있음'} · ${mapTxt.slice(0, 200)}`);
    await t.dump('11_cloned_item_map');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    // 준비물 탭
    await page.getByRole('button', { name: /준비물/ }).first().click().catch(() => {});
    await page.waitForTimeout(1800);
    await t.dump('12_cloned_checklist');
    rec('C18', '퍼간 코스 준비물 탭', (await t.body()).includes('준비물'), (await t.body()).split('\n').slice(-15).join(' / ').slice(0, 300));
  } else {
    rec('C16', '탐색 코스 퍼가기 버튼', false, (await t.body()).slice(-300));
  }
} catch (e) {
  rec('X', '스크립트 예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_cr_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-02-create.json', results));
console.log('delete guest', await deleteGuest(page));
await browser.close();
