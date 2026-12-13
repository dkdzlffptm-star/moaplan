/**
 * 모아플랜 "실제 사용자가 폰에서 눌러 보는" 전 영역 점검.
 *
 *   node scripts/audit-app.mjs                      # dist 프리뷰(실서버) 로컬
 *   node scripts/audit-app.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 각 단계는 따로 실패해도 다음 단계로 넘어가고, 실패 화면을 캡처한다.
 * 결과: audit-app-results.json · audit_*.png
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = argBase ? argBase.slice(7).replace(/\/$/, '') : 'http://127.0.0.1:4195';
const LANG = (process.argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'ko');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};

let server = null;
if (!argBase) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4195, strictPort: true }, logLevel: 'error' });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  acceptDownloads: true,
});
ctx.on('page', (p) => {
  p.on('pageerror', (e) => consoleErrors.push(String(e).slice(0, 300)));
  p.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|Maps JavaScript|RefererNotAllowed/.test(text)) {
      consoleErrors.push(text.slice(0, 300));
    }
  });
});
const page = await ctx.newPage();

const body = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (name) => {
  const file = path.join(ROOT, `audit_${name}.png`);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  shots.push(file);
  return file;
};
const has = async (re) => re.test(await body());
const visible = async (locator, timeout = 8000) =>
  locator.first().waitFor({ timeout }).then(() => true).catch(() => false);

const step = async (id, label, fn, opts = {}) => {
  const errorsBefore = consoleErrors.length;
  try {
    const detail = await fn();
    rec(id, label, true, detail ?? '');
    await recover();
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    if (opts.shotOnFail !== false) await shot(`fail_${id}`);
    rec(id, label, false, `${message} · 화면: ${(await body()).slice(0, 180)}`);
    const newErrors = consoleErrors.slice(errorsBefore);
    if (newErrors.length) rec(`${id}-console`, `${label} 콘솔 오류`, false, newErrors.join(' | '));
    await recover();
    return false;
  }
};

/** 한 단계가 실패해도 다음 단계를 점검할 수 있도록 열린 시트·모달을 닫는다. */
async function recover() {
  for (let i = 0; i < 3; i += 1) {
    const dialog = page.getByRole('dialog');
    if ((await dialog.count()) === 0) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }
}

const tap = async (locator, timeout = 12000, what = '') => {
  const el = locator.first();
  if (!(await el.waitFor({ timeout }).then(() => true).catch(() => false))) throw new Error(`보이지 않음: ${what}`);
  await el.click({ timeout });
  await page.waitForTimeout(500);
};

try {
  // ---------------------------------------------------------------- 0. 로그인
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  let signed = false;
  for (let attempt = 0; attempt < 3 && !signed; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 30000 }).catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(`점검${stamp}`);
        await page.getByTestId('profile-handle').fill(`au${stamp}${attempt}`);
        await page.waitForTimeout(1700);
        await page.getByTestId('profile-save').click();
        await page.waitForTimeout(2600);
        signed = true;
        break;
      }
      if (/다가오는 일정|AI 10초 코스/.test(await body())) {
        signed = true;
        break;
      }
      await page.waitForTimeout(1000);
    }
  }
  rec('U0', '게스트 로그인·홈 진입', signed, await body());

  // ---------------------------------------------------------------- 1. 홈
  await step('H1', '홈 — 빠른 카드·하단 4탭·새 일정 버튼', async () => {
    const quick = await page.getByTestId('home-quick-ai').count();
    const stash = await page.getByTestId('home-quick-stash').count();
    const nav = await page.locator('nav button').count();
    if (quick < 1 || stash < 1) throw new Error(`quick ${quick}/${stash}`);
    return `quick=${quick}·stash=${stash}·nav=${nav}`;
  });

  // ---------------------------------------------------------------- 2. 새 일정 빠른 시작
  await step('N1', '새 일정 — 빠른 시작 1탭 생성', async () => {
    await tap(page.getByTestId('home-new-plan'), 12000, '새 일정');
    await page.waitForTimeout(700);
    await shot('02_newplan');
    await tap(page.getByRole('button', { name: /2박 3일 여행/ }), 12000, '2박 3일 여행');
    await page.waitForTimeout(3200);
    await shot('03_plan_created');
    if (!/#\/plan\//.test(page.url())) throw new Error(`일정으로 이동 안 됨: ${page.url()}`);
    return page.url();
  });

  // 첫 사용 가이드(3단계)는 기기당 한 번 — 실제 사용자처럼 먼저 닫고 점검한다.
  const dismissTour = async () => {
    const overlay = page.getByTestId('tour-overlay');
    if (await overlay.count()) {
      await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    }
  };

  // ---------------------------------------------------------------- 3. 타임라인: 장소 추가
  let planUrl = page.url();
  await dismissTour();
  await step('T1', '장소 추가 — 검색·사진·저장', async () => {
    await tap(page.getByTestId('timeline-add-place'), 12000, '장소 추가');
    const search = page.getByPlaceholder('장소명, 지역으로 검색 (예: 성수 카페)');
    await search.waitFor({ timeout: 12000 });
    await search.fill('성수 카페');
    await page.waitForTimeout(3200);
    await shot('04_search');
    const results = page.locator('[data-testid="place-saved-select"], button:has-text("카페")');
    const n = await results.count();
    if (n === 0) throw new Error('검색 결과 없음');
    // 결과/직접입력 중 첫 항목을 고른다.
    await results.first().click({ timeout: 12000 });
    await page.waitForTimeout(1200);
    const time = page.getByTestId('place-time');
    if (await time.count()) await time.fill('11:00').catch(() => undefined);
    await page.getByRole('button', { name: /이 장소 추가/ }).first().click({ timeout: 15000 });
    await page.waitForTimeout(2600);
    await shot('05_place_added');
    if (!/11:00/.test(await body())) throw new Error('추가한 장소가 타임라인에 없음');
    return `결과 ${n}건 · 카드 추가됨`;
  });

  // ---------------------------------------------------------------- 4. 사진 크게 보기
  await step('P1', '사진 크게 보기(타임라인 카드)', async () => {
    const thumb = page.getByTestId('place-thumb-btn');
    if ((await thumb.count()) === 0) {
      rec('P1-note', '사진 썸네일 없음(사진 미수집)', null, '');
      return '썸네일 없음';
    }
    await thumb.first().click({ timeout: 10000 });
    await page.waitForTimeout(1200);
    await shot('06_photo_viewer');
    const dialog = await page.getByRole('dialog').count();
    if (dialog === 0) throw new Error('뷰어가 열리지 않음');
    await page.keyboard.press('Escape');
    return `dialog ${dialog}`;
  });

  // ---------------------------------------------------------------- 5. 아이템 액션
  await step('T2', '카드 액션 — 좋아요·코멘트·플랜B·지도', async () => {
    const like = page.getByTestId('item-like').first();
    const before = Number((await like.innerText().catch(() => '0')).replace(/\D/g, '') || 0);
    await like.click({ timeout: 10000 });
    await page.waitForTimeout(1400);
    const after = Number((await like.innerText().catch(() => '0')).replace(/\D/g, '') || 0);
    if (!(after > before)) throw new Error(`좋아요 ${before}→${after}`);

    await page.getByTestId('item-comment').first().click({ timeout: 10000 });
    await page.waitForTimeout(900);
    await page.getByTestId('comment-input').fill('점검 코멘트');
    await page.getByTestId('comment-send').click({ timeout: 8000 });
    await page.waitForTimeout(1800);
    await shot('07_comment');
    const shown = /점검 코멘트/.test(await body()) || (await page.getByTestId('comment-row').count()) > 0;
    await page.keyboard.press('Escape');
    if (!shown) throw new Error('코멘트 반영 안 됨');

    await page.getByTestId('item-more').first().click({ timeout: 10000 });
    await page.waitForTimeout(400);
    await page.getByTestId('item-plan-b').first().click({ timeout: 10000 });
    await page.waitForTimeout(1000);
    await page.getByRole('dialog').first().waitFor({ timeout: 8000 });
    await shot('08_planb');
    await page.keyboard.press('Escape');

    await page.getByTestId('item-map-open').first().click({ timeout: 10000 });
    await page.waitForTimeout(1600);
    await shot('09_item_map');
    await page.keyboard.press('Escape');
    return '좋아요·코멘트·플랜B·지도 열림';
  });

  // ---------------------------------------------------------------- 6. 기사님 화면·바우처
  await step('D1', '장소 편집 — 기사님께 보여주기 화면', async () => {
    await page.locator('h4').first().click({ timeout: 10000 });
    await page.waitForTimeout(1500);
    const driver = page.getByTestId('place-driver-view');
    if (!(await visible(driver, 10000))) throw new Error('기사님 화면 버튼 없음');
    await driver.scrollIntoViewIfNeeded().catch(() => undefined);
    await driver.click({ timeout: 10000 });
    await page.waitForTimeout(1200);
    await shot('10_driver');
    if (!(await page.getByTestId('driver-screen').count())) throw new Error('기사님 화면이 열리지 않음');
    const langs = await page.locator('[data-testid^="driver-lang-"]').count();
    await page.getByTestId('driver-lang-ja').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(700);
    await shot('10b_driver_ja');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    return `언어 ${langs}개`;
  });

  // ---------------------------------------------------------------- 7. 메모 추가
  await step('T3', '메모 추가 — 시간 미정은 그날 맨 뒤', async () => {
    await page.getByTestId('timeline-add-memo').click({ timeout: 10000 });
    await page.waitForTimeout(900);
    await page.getByLabel(/메모|내용/).last().fill(`점검메모${stamp}`).catch(async () => {
      await page.locator('textarea').first().fill(`점검메모${stamp}`);
    });
    await page.getByRole('button', { name: /메모 추가|저장|추가/ }).last().click({ timeout: 10000 });
    await page.waitForTimeout(2200);
    await shot('11_memo');
    if (!(await has(new RegExp(`점검메모${stamp}`)))) throw new Error('메모가 보이지 않음');
    return '메모 저장';
  });

  // ---------------------------------------------------------------- 8. 삭제·실행취소
  await step('T4', '항목 삭제 → 실행취소 복원', async () => {
    const before = await page.locator('[data-testid="timeline-item-delete"]').count();
    await page.getByTestId('timeline-item-delete').last().click({ timeout: 10000 });
    await page.waitForTimeout(900);
    const undo = page.getByRole('button', { name: /실행 ?취소|되돌리기|Undo/ }).last();
    const ok = await visible(undo, 6000);
    await shot('12_deleted');
    if (!ok) throw new Error('실행취소 버튼 없음');
    await undo.click({ timeout: 8000 });
    await page.waitForTimeout(1500);
    const after = await page.locator('[data-testid="timeline-item-delete"]').count();
    if (after !== before) throw new Error(`복원 실패 ${before}→${after}`);
    return `${before}개 유지`;
  });

  // ---------------------------------------------------------------- 9. 항공편
  await step('T5', '항공편 — 편명으로 공항 자동 추가', async () => {
    await page.getByTestId('plan-tools').click({ timeout: 10000 });
    await page.waitForTimeout(900);
    await page.getByTestId('quick-chip-flight').click({ timeout: 10000 });
    await page.waitForTimeout(1200);
    await shot('13_flight_sheet');
    // 빠른 편명 칩(KE723)을 누르면 출도착·터미널이 자동으로 채워진다.
    await page.getByRole('button', { name: 'KE723' }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot('13b_flight_autofill');
    const depValue = await page.locator('input').nth(3).inputValue().catch(() => '');
    const text = await body();
    const auto = /인천|ICN|나리타|NRT|간사이|KIX/.test(text) || depValue.length > 0;
    rec('T5a', '편명 칩 → 출발·도착 공항 자동 채움', auto, `${depValue} · ${text.slice(0, 120)}`);
    const saveBtn = page.getByRole('button', { name: /항공편 추가|저장|추가/ }).last();
    await saveBtn.click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(2400);
    await shot('14_flight_added');
    if (!/KE ?701|출발|도착/.test(await body())) throw new Error('항공편 카드 없음');
    return '항공편 저장';
  });

  // ---------------------------------------------------------------- 10. 투표
  await step('X1', '도구 — 투표 만들기·투표하기', async () => {
    await page.getByTestId('plan-tools').click({ timeout: 10000 });
    await page.waitForTimeout(800);
    await page.getByTestId('quick-chip-poll').click({ timeout: 10000 });
    await page.waitForTimeout(1000);
    await shot('15_poll_editor');
    const inputs = page.locator('input[type="text"], input:not([type])');
    const n = await inputs.count();
    if (n < 3) throw new Error(`입력칸 ${n}개`);
    await inputs.nth(0).fill('어디 갈까?');
    await inputs.nth(1).fill('성수 카페');
    await inputs.nth(2).fill('한강 산책');
    await page.getByRole('button', { name: /투표 만들기|만들기|저장/ }).last().click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    await shot('16_poll_created');
    const vote = page.getByRole('button', { name: /성수 카페/ }).first();
    if (!(await visible(vote, 8000))) throw new Error('투표 카드 없음');
    await vote.click({ timeout: 8000 });
    await page.waitForTimeout(1600);
    await shot('17_poll_voted');
    return '투표 생성·투표';
  });

  // ---------------------------------------------------------------- 11. 숙소 정보
  await step('X2', '도구 — 숙소 정보 저장', async () => {
    await page.getByTestId('plan-tools').click({ timeout: 10000 });
    await page.waitForTimeout(700);
    await page.getByTestId('quick-chip-pinned').click({ timeout: 10000 });
    await page.waitForTimeout(1000);
    const inputs = page.locator('input[type="text"], input:not([type])');
    await inputs.nth(0).fill('도쿄 호텔').catch(() => undefined);
    await inputs.nth(1).fill('신주쿠 1-2-3').catch(() => undefined);
    await page.getByRole('button', { name: /저장|추가/ }).last().click({ timeout: 8000 });
    await page.waitForTimeout(2000);
    await shot('18_pinned');
    if (!/도쿄 호텔/.test(await body())) throw new Error('숙소 정보 반영 안 됨');
    return '숙소 정보 저장';
  });

  // ---------------------------------------------------------------- 12. 오프라인 팩
  await step('X3', '오프라인 팩 생성·열람', async () => {
    await page.getByTestId('plan-tools').click({ timeout: 10000 });
    await page.waitForTimeout(700);
    await page.getByTestId('more-offline-pack').click({ timeout: 10000 });
    await page.waitForTimeout(1500);
    await shot('19_offline_sheet');
    const save = page.getByRole('button', { name: /저장|팩 만들기|오프라인/ }).last();
    await save.click({ timeout: 10000 });
    await page.waitForTimeout(2600);
    await shot('20_offline_saved');
    if (!/오프라인/.test(await body())) throw new Error('오프라인 안내 없음');
    return '오프라인 팩';
  });

  // ---------------------------------------------------------------- 13. 요약 PDF
  await step('X4', '요약 PDF 미리보기', async () => {
    await page.getByTestId('plan-pdf').click({ timeout: 10000 });
    await page.waitForTimeout(3000);
    await shot('21_pdf');
    if (!/PDF|요약|인쇄/.test(await body())) throw new Error('PDF 화면 없음');
    await page.keyboard.press('Escape');
    return 'PDF 시트';
  });

  // ---------------------------------------------------------------- 14. 준비물
  await step('C1', '준비물 — 묶음 추가·체크', async () => {
    await page.getByTestId('plan-subtab-checklist').click({ timeout: 10000 });
    await page.waitForTimeout(1600);
    await shot('22_checklist');
    const pack = page.locator('[data-testid^="checklist-pack-"]').first();
    const packCount = await page.locator('[data-testid^="checklist-pack-"]').count();
    if (packCount > 0) {
      await pack.click({ timeout: 8000 });
      await page.waitForTimeout(1600);
    }
    await page.locator('input[placeholder*="여권"]').first().fill(`우산${stamp}`).catch(() => undefined);
    const add = page.getByRole('button', { name: /추가/ }).first();
    await add.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot('23_checklist_added');
    const check = page.locator('button[aria-pressed], input[type="checkbox"]').first();
    await check.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    return `묶음 ${packCount}개 · 항목 추가`;
  });

  // ---------------------------------------------------------------- 15. N빵
  await step('C2', 'N빵 — 지출 추가·통화 토글·리포트', async () => {
    await page.getByTestId('plan-subtab-split').click({ timeout: 10000 });
    await page.waitForTimeout(1600);
    await shot('24_split');
    const addFirst = page.getByTestId('split-empty-add');
    if (await addFirst.count()) await addFirst.click({ timeout: 8000 });
    else await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    const title = page.getByPlaceholder(/난바 호텔|항목/).first();
    await title.fill('점심').catch(() => undefined);
    const amount = page.locator('input[placeholder="0"]').first();
    await amount.fill('32000').catch(() => undefined);
    await page.getByRole('button', { name: /저장하고 정산하기|저장/ }).last().click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    await shot('25_split_added');
    if (!/32,000|32000/.test(await body())) throw new Error('지출이 반영되지 않음');
    const report = page.getByTestId('settlement-report-card');
    if (await report.count()) await report.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    await shot('26_split_report');
    return '지출 1건 · 리포트 카드';
  });

  // ---------------------------------------------------------------- 16. 포토북
  await step('C3', '포토북 — 샘플 추억 카드', async () => {
    await page.getByTestId('plan-subtab-photobook').click({ timeout: 10000 });
    await page.waitForTimeout(1800);
    await shot('27_photobook');
    const sample = page.getByRole('button', { name: /샘플 추억 카드/ }).first();
    if (await sample.count()) {
      await sample.click({ timeout: 8000 });
      await page.waitForTimeout(2000);
      await shot('28_photobook_sample');
    }
    return '포토북 화면';
  });

  // ---------------------------------------------------------------- 17. 공유
  await step('S1', '공유 시트 — 링크·초대·권한 안내', async () => {
    await page.getByTestId('plan-share').click({ timeout: 10000 });
    await page.waitForTimeout(1800);
    await shot('29_share');
    const link = page.getByTestId('share-link-text');
    const text = (await link.innerText({ timeout: 10000 })).trim();
    if (!/\/s\/|#\/s\//.test(text)) throw new Error(`공유 링크 이상: ${text}`);
    await page.getByRole('button', { name: /이 링크 복사|복사/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.keyboard.press('Escape');
    return text;
  });

  // ---------------------------------------------------------------- 18. Day 이동
  await step('T6', 'Day 2로 항목 옮기기', async () => {
    await page.getByTestId('plan-subtab-timeline').click({ timeout: 10000 });
    await page.waitForTimeout(1200);
    await page.getByTestId('item-more').first().click({ timeout: 10000 });
    await page.waitForTimeout(700);
    const move = page.getByTestId('item-move-days');
    if (!(await visible(move, 6000))) throw new Error('Day 이동 버튼 없음(1일 일정)');
    await move.getByRole('button', { name: /Day 2/ }).first().click({ timeout: 8000 });
    await page.waitForTimeout(2000);
    await shot('30_day_move');
    return 'Day 2 이동';
  });

  // ---------------------------------------------------------------- 19. 내 정보·설정
  await step('G1', '내 정보 — 프로필·언어·오프라인 안내', async () => {
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2400);
    await shot('31_settings');
    const text = await body();
    if (!/내 정보|설정|계정/.test(text)) throw new Error('설정 화면 아님');
    await page.getByTestId('settings-lang-en').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot('32_settings_en');
    const en = await body();
    const ok = /My page|Saved on this device only|Settings/.test(en);
    await page.getByTestId('settings-lang-ko').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(800);
    if (!ok) throw new Error('영어 전환 안 됨');
    return '설정·언어 전환';
  });

  // ---------------------------------------------------------------- 19b. AI 코스 채우기
  await step('A1', 'AI 코스 채우기(빈 일정) — 서버 생성', async () => {
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    await page.getByTestId('home-new-plan').click({ timeout: 10000 });
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: /2박 3일 여행/ }).click({ timeout: 10000 });
    await page.waitForTimeout(3000);
    await dismissTour();
    await page.getByTestId('empty-ai-fill').click({ timeout: 12000 });
    await page.waitForTimeout(1200);
    const box = page.locator('textarea').first();
    await box.fill('오사카 2박 3일 먹방 여행');
    await shot('34_ai_prompt');
    await page.getByRole('button', { name: /코스 만들기|코스 생성/ }).last().click({ timeout: 10000 });
    // 서버(제미나이) 응답을 기다린다.
    let ok = false;
    for (let i = 0; i < 30; i += 1) {
      await page.waitForTimeout(2000);
      const text = await body();
      if (/AI가 만든 코스|장소를 담았어요|코스를 채웠어요|일정에 담았/.test(text)) { ok = true; break; }
      if (/실패|다시 시도|오류/.test(text) && i > 5) break;
    }
    await shot('35_ai_result');
    if (!ok) throw new Error((await body()).slice(0, 160));
    return 'AI 코스 생성';
  });

  // ---------------------------------------------------------------- 19c. 영수증 스캔
  await step('R1', '영수증 1초 스캔 — 사진 첨부', async () => {
    await page.getByTestId('plan-subtab-split').click({ timeout: 10000 });
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /영수증 1초 스캔/ }).first().click({ timeout: 10000 });
    await page.waitForTimeout(1200);
    const input = page.locator('input[type="file"]').last();
    await input.setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-sample.png'));
    let ok = false;
    for (let i = 0; i < 20; i += 1) {
      await page.waitForTimeout(2000);
      const text = await body();
      if (/금액|원|확인/.test(text) && !/영수증을 읽는 중|스캔 중/.test(text)) { ok = true; break; }
    }
    await shot('36_receipt');
    if (!ok) throw new Error((await body()).slice(0, 160));
    return '영수증 인식';
  });

  // ---------------------------------------------------------------- 19d. 오프라인 열람
  await step('O1', '오프라인 팩 — 비행기 모드로 다시 열기', async () => {
    const url = page.url().includes('#/plan/') ? page.url() : `${BASE}/#/stash`;
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    const pack = page.getByTestId('home-offline-pack').first();
    if (!(await pack.count())) return '저장된 팩 없음(홈에 표시 안 됨)';
    await ctx.setOffline(true);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3500);
    await shot('37_offline');
    const text = await body();
    await ctx.setOffline(false);
    if (!/오프라인|저장된 사본|일정/.test(text)) throw new Error(text.slice(0, 160));
    return '오프라인 열람';
  });

  // ---------------------------------------------------------------- 20. 공동보관함 저장
  await step('B1', '공동보관함 — 보드 만들고 장소 담기', async () => {
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2400);
    await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 10000 });
    await page.getByTestId('stash-board-name').fill(`점검보드${stamp}`);
    await page.getByTestId('stash-board-create').click({ timeout: 8000 });
    await page.waitForTimeout(2600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    // v21.4 — '검색해서 담기' 시트에서 이름만 적고 1탭으로 담는다.
    await page.getByTestId('stash-add-open').first().click({ timeout: 10000 });
    await page.getByTestId('stash-add-search').fill(`보관함장소${stamp}`);
    await page.getByTestId('stash-add-direct').click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    await page.getByTestId('stash-add-done').click({ timeout: 8000 });
    await page.waitForTimeout(1600);
    await shot('33_stash_saved');
    if (!(await has(new RegExp(`보관함장소${stamp}`)))) throw new Error('장소가 저장되지 않음');
    return '보드·장소 저장';
  });
} finally {
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  writeFileSync(
    path.join(ROOT, 'audit-app-results.json'),
    JSON.stringify({ at: new Date().toISOString(), base: BASE, lang: LANG, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 30), shots }, null, 1),
  );
  console.log(`\n=== 앱 전수 점검 === 통과 ${pass} · 실패 ${fail} · 콘솔오류 ${[...new Set(consoleErrors)].length}`);
  await browser.close();
  if (server) await server.close();
}
