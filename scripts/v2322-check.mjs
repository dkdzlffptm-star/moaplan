/**
 * v23.22 (0.8.22) 로컬 UI 검증 — 이번 회차에 고친 UX를 **390×844 데모 빌드**에서 실제로 눌러 본다.
 *
 *   npm run build:demo
 *   node scripts/v2322-check.mjs
 *
 * 대상
 *  ① AI 10초 코스 — Day 지정·기존 항목 유지·n/N 진행률·취소·행위 항목 좌표 없음
 *  ② 장소 추가 — 검색 결과가 입력창 바로 아래, 부가 카드는 아래로, 옛 결과 즉시 비움
 *  ③ 장소 수정 — 좌표 표시 + 지도에서 다시 고르기 / 이름으로 찾기
 *  + 환율 반올림, 초대 링크 재발급 경고, 터치 타깃, '일괄' 용어, 지도 밖 문구
 *
 * 결과: qa-results/v2322-local.json · 스크린샷 qa-results/v2322/
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.V2322_PORT ?? 4302);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2322');
mkdirSync(OUT_DIR, { recursive: true });
const OUT = path.join(ROOT, 'qa-results', 'v2322-local.json');
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}

const results = [];
function rec(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1),
  );
}

const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOpts);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const count = (id) => page.getByTestId(id).count();
const txt = async (id) => (await page.getByTestId(id).count()) ? (await page.getByTestId(id).first().innerText()).replace(/\n/g, ' ').trim() : '';
const shot = (name, full = false) => page.screenshot({ path: path.join(OUT_DIR, name), fullPage: full });
const searchInput = () => page.locator('input.input.pl-10').first();
const box = async (id) => {
  if (!(await count(id))) return null;
  return page.getByTestId(id).first().boundingBox();
};

async function openOsaka() {
  await page.addInitScript(() => {
    localStorage.setItem('moaplan:tour:optout', '1');
  });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  if (await page.getByText(/데모 모드/).count()) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
  }
  await page.getByText('오사카 2박 3일 먹방 & 감성 여행').first().waitFor({ timeout: 25000 });
  await page.getByText('오사카 2박 3일 먹방 & 감성 여행').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await wait(1200);
  if (await page.getByTestId('tour-skip-x').count()) await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
  if (await page.getByTestId('tour-skip').count()) await page.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
  await wait(600);
}
async function goDay(d) {
  await page.getByRole('button', { name: new RegExp(`^Day ${d}`) }).first().click().catch(async () => {
    await page.getByText(`Day ${d}`, { exact: false }).first().click();
  });
  await wait(900);
}

try {
  await openOsaka();

  // ── ② 장소 추가 — 검색 결과가 입력창 바로 아래
  await goDay(2);
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await searchInput().waitFor({ timeout: 10000 });
  await searchInput().fill('이치란');
  await page.getByTestId('place-remote-result').first().waitFor({ timeout: 25000 });
  await wait(1200);
  const yInput = (await searchInput().boundingBox())?.y ?? 0;
  const yResult = (await page.getByTestId('place-remote-result').first().boundingBox())?.y ?? 9999;
  const yLink = (await box('place-link-open'))?.y ?? 9999;
  const resultCount = await count('place-remote-result');
  const recommendedCount = await count('place-recommended-result');
  const firstNames = await page.getByTestId('place-remote-result').evaluateAll((els) => els.slice(0, 6).map((el) => el.getAttribute('data-name') || ''));
  rec('②-1 검색 결과가 입력창 바로 아래(링크 카드보다 위)', yResult > yInput && yResult < yLink, `입력 ${Math.round(yInput)} · 결과 ${Math.round(yResult)} · 링크카드 ${Math.round(yLink)}`);
  rec(
    '②-2 결과가 입력창 아래에 바로 보인다(데모는 번역 서버가 없어 건수가 적음)',
    resultCount + recommendedCount >= 1,
    `지도 ${resultCount}건 · 추천 ${recommendedCount}건 · ${firstNames.join(' / ').slice(0, 100)}`,
  );
  rec('②-3 첫 결과가 390×844 화면 안', yResult > 0 && yResult < 844, `y=${Math.round(yResult)}`);
  await shot('v2322_01_search_results_top.png');

  // 새 검색어 — 이전 결과가 즉시 사라지고 '찾는 중'이 보인다
  await searchInput().fill('도톤보리');
  await wait(120);
  const staleAfterType = await count('place-remote-result');
  const searchingShown = (await count('place-searching')) > 0;
  rec('②-4 새 검색어를 치면 옛 결과를 즉시 비운다', staleAfterType === 0, `남은 결과 ${staleAfterType}건 · 찾는중 표시 ${searchingShown}`);
  await wait(4500);
  const yInputNow = (await searchInput().boundingBox())?.y ?? 0;
  const yResult2 = (await page.getByTestId('place-remote-result').first().boundingBox())?.y ?? 9999;
  rec('②-5 새 결과도 입력창 아래에', yResult2 > yInputNow && yResult2 < 844, `입력 ${Math.round(yInputNow)} · 결과 ${Math.round(yResult2)}`);

  // 오사카 일정에서 다른 도시·국내 결과 섞임 억제
  await searchInput().fill('라멘');
  await wait(6000);
  const ramenNames = await page.getByTestId('place-remote-result').evaluateAll((els) => els.map((el) => el.getAttribute('data-name') || ''));
  const localNames = await page.getByTestId('place-recommended-result').evaluateAll((els) => els.map((el) => el.getAttribute('data-name') || ''));
  const allNames = [...ramenNames, ...localNames];
  rec('②-6 오사카 검색에 부천·한국 결과가 섞이지 않는다', !allNames.some((name) => /부천|서울|성수|강남/.test(name)), `${allNames.length}건 · ${allNames.slice(0, 5).join(' / ')}`);
  await shot('v2322_02_search_ramen.png');

  // 해외 결과 카테고리 — 이치란은 '식당'
  await searchInput().fill('이치란');
  await page.getByTestId('place-remote-result').first().waitFor({ timeout: 25000 });
  await wait(800);
  const pickedRow = page.getByTestId('place-remote-result').first();
  const pickedName = (await pickedRow.getAttribute('data-name')) || '';
  const pickedCatAttr = (await pickedRow.getAttribute('data-category')) || '';
  await pickedRow.click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  const selectedCat = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const hit = buttons.find((b) => /식당|카페|숙소|명소|이동|기타/.test(b.textContent || '') && b.className.includes('bg-ink'));
    return hit ? (hit.textContent || '').trim() : '';
  });
  const catOk = /식당|카페|숙소|명소|이동|기타/.test(selectedCat) && selectedCat !== '📸 명소';
  rec('②-7 해외 결과도 이름·태그로 카테고리 분류(전부 명소가 아님)', catOk, `${pickedName} → 결과분류 ${pickedCatAttr || '없음'} · 선택된 카테고리 ${selectedCat || '없음'}`);
  await shot('v2322_03_remote_category.png');

  // ── ③ 장소 수정 — 좌표 패널
  const coordsBefore = await txt('place-coords');
  rec('③-1 수정 시트에 현재 좌표 표시', /지도 위치/.test(coordsBefore), coordsBefore);
  await page.getByTestId('place-coord-map-open').click();
  await page.getByTestId('place-coord-map').waitFor({ timeout: 8000 });
  await wait(1500);
  const mapBox = await page.locator('[data-testid="place-coord-map"] .leaflet-container').first().boundingBox().catch(() => null);
  let coordsAfterMap = coordsBefore;
  if (mapBox) {
    await page.mouse.click(mapBox.x + mapBox.width * 0.62, mapBox.y + mapBox.height * 0.35);
    await wait(700);
    const applyBox = await box('place-coord-apply');
    rec('③-2 지도에서 찍은 위치를 지정할 수 있다', Boolean(applyBox), `지도 ${Math.round(mapBox.width)}×${Math.round(mapBox.height)}`);
    if (applyBox) {
      await page.getByTestId('place-coord-apply').click();
      await wait(1200);
      coordsAfterMap = await txt('place-coords');
      rec('③-3 좌표가 실제로 바뀐다(삭제 후 재추가 없이)', coordsAfterMap !== coordsBefore && /\d+\.\d+/.test(coordsAfterMap), `${coordsBefore} → ${coordsAfterMap}`);
    }
  } else {
    rec('③-2 지도에서 찍은 위치를 지정할 수 있다', false, '지도 캔버스를 찾지 못함');
  }
  await shot('v2322_04_coord_panel.png');
  if (await count('place-coord-refetch')) {
    const refetchBox = await box('place-coord-refetch');
    rec('③-4 이름·주소로 다시 찾기 버튼이 있다', Boolean(refetchBox) && refetchBox.width >= 80, `${Math.round(refetchBox?.width ?? 0)}×${Math.round(refetchBox?.height ?? 0)}`);
  }
  // 시간 미정 토글 크기
  const toggleBox = await box('place-time-toggle');
  rec('③-5 시간 미정 토글이 32px 이상', Boolean(toggleBox) && toggleBox.height >= 32, `${Math.round(toggleBox?.width ?? 0)}×${Math.round(toggleBox?.height ?? 0)}`);

  // 시트 닫기(저장 안 함)
  await page.keyboard.press('Escape');
  await wait(400);
  if (await page.getByTestId('place-discard').count()) await page.getByTestId('place-discard').click().catch(() => undefined);
  await wait(800);

  // ── ① AI 10초 코스 — Day 지정·기존 유지·진행률·취소
  const beforeCounts = await page.getByTestId('item-edit').count();
  await page.getByTestId('plan-tools').click();
  await page.getByTestId('more-ai-fill').click();
  await page.getByTestId('ai-apply').count(); // 시트 열림 확인용
  await page.locator('textarea').first().fill('오사카 둘째 날 먹방 코스');
  await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).click();
  await page.getByTestId('ai-day-target').waitFor({ timeout: 25000 });
  await wait(600);
  const dayTargetText = await txt('ai-day-target');
  const existingNote = await txt('ai-existing-note');
  rec('①-1 요청의 Day를 읽어 담을 Day를 정한다', /Day 2/.test(dayTargetText) && /2일차/.test(dayTargetText), dayTargetText.replace(/\s+/g, ' ').slice(0, 90));
  rec('①-2 기존 항목을 지우지 않고 더한다고 미리 알린다', /이미/.test(existingNote), existingNote.slice(0, 90));
  const unpinnable = await txt('ai-unpinnable-note');
  const previewTitles = await page.getByTestId('ai-item-row').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ')));
  rec(
    '①-3 행위·일반명사 항목은 핀 없이 담는다고 미리 알린다',
    Boolean(unpinnable) || !/이동|체크인|짐 보관|식사|산책/.test(previewTitles.join(' ')),
    unpinnable ? unpinnable.slice(0, 100) : `이번 코스에 행위 항목 없음(${previewTitles.length}개) · 단위검증 AI-3이 대체`,
  );
  await shot('v2322_05_ai_preview.png');

  await page.getByTestId('ai-apply').click();
  let progressSeen = false;
  let progressText = '';
  try {
    await page.getByTestId('ai-locating').waitFor({ timeout: 4000 });
    progressSeen = true;
    progressText = await txt('ai-locating');
  } catch {
    progressSeen = false;
  }
  rec('①-4 반영 중 n/N 진행률과 취소가 보인다', progressSeen && /\d+\/\d+/.test(progressText) && (await count('ai-locate-cancel')) > 0, progressText.slice(0, 80));
  if (progressSeen) await shot('v2322_06_ai_progress.png');
  if (await count('ai-locate-cancel')) {
    await page.getByTestId('ai-locate-cancel').click();
    await wait(1500);
  }
  const applyLabelAfterCancel = await txt('ai-apply');
  rec('①-5 취소하면 미리보기로 돌아오고 담지 않는다', /그대로 반영/.test(applyLabelAfterCancel) && (await count('ai-locating')) === 0, applyLabelAfterCancel);
  await shot('v2322_07_ai_canceled.png');
  // 다시 누르면 좌표 없이 바로 담긴다
  await page.getByTestId('ai-apply').click();
  await wait(3000);
  const afterCounts = await page.getByTestId('item-edit').count();
  rec('①-6 두 번째 반영은 기존 항목을 남기고 새 항목만 더한다', afterCounts >= beforeCounts && afterCounts > beforeCounts, `전 ${beforeCounts} → 후 ${afterCounts}`);
  await shot('v2322_08_ai_applied.png', true);

  // ── 환율 반올림 — 긴 소수 환율을 심어 둔 지출
  await page.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const state = JSON.parse(raw);
    const plan = (state.plans ?? []).find((p) => p.destination === '오사카') ?? (state.plans ?? [])[0];
    const members = (state.members ?? []).filter((m) => m.plan_id === plan.id);
    state.expenses = [
      ...(state.expenses ?? []),
      {
        id: 'exp_v2322_fx',
        plan_id: plan.id,
        payer_id: members[0]?.id ?? 'me',
        title: '이치란 라멘 (환율 16자리)',
        amount: 98626,
        participant_ids: members.map((m) => m.id),
        category: 'food',
        split_mode: 'equal',
        original_amount: 12000,
        original_currency: 'JPY',
        applied_rate: 8.218817805246893,
        created_at: new Date().toISOString(),
      },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await wait(1500);
  await page.getByTestId('plan-subtab-split').click();
  await wait(1800);
  const fxRows = await page.getByTestId('expense-fx').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ').trim()));
  const fxLine = fxRows.find((row) => row.includes('8.')) ?? fxRows[0] ?? '';
  rec('환율 소수점 반올림(8.2188… → 8.22)', /8\.22원/.test(fxLine) && !/\d\.\d{5,}/.test(fxLine), fxLine);
  await shot('v2322_09_fx_round.png');

  // ── 초대 링크 다시 만들기 경고
  await page.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
  await wait(600);
  await page.getByTestId('plan-share').click();
  await page.getByTestId('share-rotate-link').waitFor({ timeout: 8000 });
  await page.getByTestId('share-rotate-link').click();
  await wait(400);
  const confirmText = await txt('share-rotate-confirm');
  rec('초대 링크 다시 만들기 전에 경고', Boolean(confirmText) && /바로|막혀|열리지/.test(confirmText), confirmText.slice(0, 90));
  await shot('v2322_10_rotate_confirm.png');
  await page.getByTestId('share-rotate-cancel').click();
  await wait(400);
  rec('경고에서 그만두면 링크를 건드리지 않는다', (await count('share-rotate-confirm')) === 0 && (await count('share-rotate-link')) === 1, '취소 후 원래 버튼 복귀');
  await page.keyboard.press('Escape');
  await wait(600);

  // ── 용어·문구
  const bodyText = await page.locator('body').innerText();
  rec("'일괄' 대신 '순서·편집' 용어", !/일괄/.test(bodyText) && /순서·편집/.test(bodyText), `일괄 ${(bodyText.match(/일괄/g) ?? []).length}회 · 순서·편집 ${(bodyText.match(/순서·편집/g) ?? []).length}회`);
  rec("'은(는)' 조사 미처리 문구 없음", !/은\(는\)/.test(bodyText), /은\(는\)/.test(bodyText) ? '발견' : '없음');

  // ── 시간 미정 항목을 하나 넣어 배지 크기를 잰다
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await searchInput().waitFor({ timeout: 10000 });
  await page.getByText('내 장소 직접 입력', { exact: false }).first().click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  await page.locator('#place-title').fill('시간 미정 검사');
  if ((await count('place-time-toggle')) && !(await count('place-time-unset'))) {
    await page.getByTestId('place-time-toggle').click();
    await wait(300);
  }
  await page.getByTestId('place-save').click();
  await wait(1800);

  // ── 터치 타깃 — 시간 배지·보관함 체크/삭제
  const timeBadge = await box('item-time-missing');
  rec(
    '시간 배지(미정) 터치 타깃 30px 이상',
    timeBadge ? timeBadge.height >= 30 : true,
    timeBadge ? `${Math.round(timeBadge.width)}×${Math.round(timeBadge.height)}` : '해당 Day에 미정 항목 없음(검사 생략)',
  );
  // 보관함 카드 하나를 심어 터치 타깃을 실제로 잰다.
  await page.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const state = JSON.parse(raw);
    const boardId = state.boards?.[0]?.id ?? 'board_v2322';
    if (!state.boards?.length) state.boards = [{ id: boardId, name: '내 보관함', owner_id: 'u_demo_moa', created_at: new Date().toISOString() }];
    state.stashes = [
      ...(state.stashes ?? []),
      { id: 'stash_v2322', board_id: boardId, name: '이치란 라멘', region: '오사카', category: 'food', source: '장소 검색', memo: '터치 타깃 검사용', cost: 0, lat: 34.6687, lng: 135.5013, likes: 0, added_by: '나' },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(1600);
  await page.getByRole('button', { name: '보관함' }).first().click().catch(() => undefined);
  await wait(2600);
  const sel = await box('stash-select');
  const del = await box('stash-delete');
  rec(
    '보관함 선택·삭제 터치 타깃 32px 이상',
    (!sel || sel.width >= 32) && (!del || del.width >= 32),
    `선택 ${sel ? `${Math.round(sel.width)}×${Math.round(sel.height)}` : '없음'} · 삭제 ${del ? `${Math.round(del.width)}×${Math.round(del.height)}` : '없음'}`,
  );
  await shot('v2322_11_stash_touch.png');
} catch (error) {
  rec('스크립트 실행', false, error instanceof Error ? error.message : String(error));
  await shot('v2322_99_error.png').catch(() => undefined);
} finally {
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== ${results.length - failed}/${results.length} 통과 ====`);
if (failed > 0) process.exitCode = 1;
