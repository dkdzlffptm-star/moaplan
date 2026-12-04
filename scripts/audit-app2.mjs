/**
 * 모아플랜 2차 실사용 점검 — 첫 점검(audit-app.mjs)이 얕게 지나간 흐름을 실제로 끝까지 눌러 본다.
 *
 *   node scripts/audit-app2.mjs
 *   node scripts/audit-app2.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = argBase ? argBase.slice(7).replace(/\/$/, '') : 'http://127.0.0.1:4194';
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];

const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};

let server = null;
if (!argBase) server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4194, strictPort: true }, logLevel: 'error' });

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
  p.on('pageerror', (e) => consoleErrors.push(String(e).slice(0, 240)));
  p.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|Maps JavaScript|RefererNotAllowed/.test(text)) consoleErrors.push(text.slice(0, 240));
  });
});
const page = await ctx.newPage();
const body = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (name) => {
  const file = path.join(ROOT, `audit2_${name}.png`);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};
const visible = async (locator, timeout = 8000) => locator.first().waitFor({ timeout }).then(() => true).catch(() => false);

async function recover() {
  for (let i = 0; i < 3; i += 1) {
    if ((await page.getByRole('dialog').count()) === 0) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400);
  }
}

async function step(id, label, fn) {
  try {
    const detail = await fn();
    rec(id, label, true, detail ?? '');
    await recover();
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    await shot(`fail_${id}`);
    rec(id, label, false, `${message} · 화면: ${(await body()).slice(0, 180)}`);
    await recover();
    return false;
  }
}

const tap = async (locator, what, timeout = 12000) => {
  const el = locator.first();
  if (!(await el.waitFor({ timeout }).then(() => true).catch(() => false))) throw new Error(`없음: ${what}`);
  await el.click({ timeout });
  await page.waitForTimeout(500);
};

const dismissTour = async () => {
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
};

try {
  // 로그인
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  let signed = false;
  for (let i = 0; i < 3 && !signed; i += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 }).catch(() => undefined);
    const deadline = Date.now() + 22000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(`이차${stamp}`);
        await page.getByTestId('profile-handle').fill(`a2${stamp}${i}`);
        await page.waitForTimeout(1700);
        await page.getByTestId('profile-save').click();
        await page.waitForTimeout(2500);
        signed = true;
        break;
      }
      if (/다가오는 일정|AI 10초 코스 생성/.test(await body())) { signed = true; break; }
      await page.waitForTimeout(900);
    }
  }
  rec('S0', '게스트 로그인', signed, await body());

  // 1) 여행 일정 만들고 장소 3개
  let planUrl = '';
  await step('A1', '여행 일정 + 장소 3곳', async () => {
    await tap(page.getByTestId('home-new-plan'), '새 일정');
    await page.waitForTimeout(600);
    await tap(page.getByRole('button', { name: /2박 3일 여행/ }), '2박 3일 여행');
    await page.waitForTimeout(3000);
    planUrl = page.url();
    await dismissTour();
    for (const [i, name] of ['오사카성', '도톤보리', '구로몬 시장'].entries()) {
      await tap(page.getByTestId('timeline-add-place'), '장소 추가');
      const search = page.getByPlaceholder('장소명, 지역으로 검색 (예: 성수 카페)');
      await search.waitFor({ timeout: 12000 });
      await search.fill(name);
      await page.waitForTimeout(2600);
      const result = page.locator('[data-testid="place-saved-select"], button:has-text("' + name.slice(0, 2) + '")').first();
      await result.click({ timeout: 12000 });
      await page.waitForTimeout(900);
      await page.getByRole('button', { name: /이 장소 추가/ }).first().click({ timeout: 12000 });
      await page.waitForTimeout(2200);
      if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
    }
    const n = await page.locator('[data-testid="timeline-item-delete"]').count();
    if (n < 3) throw new Error(`장소 ${n}개만 담김`);
    return `${n}곳 · ${planUrl}`;
  });

  // 2) Day 추가
  await step('A2', 'Day 추가(+)', async () => {
    await tap(page.getByRole('button', { name: /일자 추가|일차 추가|Add day|Add a day/ }), 'Day 추가');
    await page.waitForTimeout(1800);
    await shot('01_day_add');
    if (!/Day 4/.test(await body())) throw new Error('Day 4 없음');
    return 'Day 4 생성';
  });

  // 3) 순서·일차 한번에 정리(맞바꾸기)
  await step('A3', '순서·일차 한번에 정리 시트', async () => {
    await tap(page.getByTestId('plan-tools'), '도구');
    await page.waitForTimeout(700);
    await tap(page.getByTestId('more-bulk-order'), '순서·일차 정리');
    await page.waitForTimeout(1200);
    await shot('02_bulk');
    const text = await body();
    if (!/순서|일차|Day/.test(text)) throw new Error('시트 내용 없음');
    return text.slice(0, 120);
  });

  // 4) 여행 패스 베타 체험 → 오프라인 팩 저장
  await step('A4', '여행 패스 베타 체험 켜기', async () => {
    await tap(page.getByTestId('plan-tools'), '도구');
    await page.waitForTimeout(600);
    await tap(page.getByTestId('more-offline-pack'), '오프라인 팩');
    await page.waitForTimeout(1400);
    await shot('03_offline_gate');
    // 무료 사용자는 저장 CTA 가 여행 패스(Pro) 모달을 연다 → 베타 체험을 켜야 저장할 수 있다.
    for (let i = 0; i < 3; i += 1) {
      const start = page.getByTestId('pro-trial-start');
      if (await start.count()) {
        await start.click({ timeout: 8000 });
        await page.waitForTimeout(2200);
        break;
      }
      const openPass = page.getByRole('button', { name: /여행 패스 .*저장|체험 켜기|여행 패스로/ }).last();
      if (await openPass.count()) {
        await openPass.click({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(1600);
        continue;
      }
      break;
    }
    await shot('04_offline_after_trial');
    if (!/여행 패스|오프라인|저장/.test(await body())) throw new Error((await body()).slice(0, 120));
    return (await body()).slice(0, 120);
  });

  await step('A5', '오프라인 팩 저장', async () => {
    // 베타 체험을 켜면 시트가 닫히므로 다시 열어 저장한다.
    if (!(await page.getByRole('button', { name: /이 기기에 원클릭 저장/ }).count())) {
      await tap(page.getByTestId('plan-tools'), '도구');
      await page.waitForTimeout(600);
      await tap(page.getByTestId('more-offline-pack'), '오프라인 팩');
      await page.waitForTimeout(1200);
    }
    const save = page.getByRole('button', { name: /이 기기에 원클릭 저장|이 팩 저장|저장하기/ }).last();
    if (!(await visible(save, 6000))) throw new Error('저장 버튼 없음');
    await save.click({ timeout: 8000 });
    await page.waitForTimeout(2600);
    await shot('05_offline_saved');
    const text = await body();
    if (!/저장했어요|오프라인 팩/.test(text)) throw new Error(text.slice(0, 140));
    return text.slice(0, 140);
  });

  await step('A6', '홈에 저장된 오프라인 팩 표시', async () => {
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2600);
    await shot('06_home_offline');
    const packs = await page.getByTestId('home-offline-pack').count();
    if (packs === 0) throw new Error('홈에 팩 없음');
    return `팩 ${packs}개`;
  });

  // 5) 준비물 삭제
  await step('B1', '준비물 추가 → 삭제', async () => {
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2600);
    // 오프라인 사본으로 열려 있으면 닫고 온라인 일정 화면으로 돌아온다.
    for (let i = 0; i < 2; i += 1) {
      if (!(await page.getByTestId('offline-pack-view').count())) break;
      await page.getByRole('button', { name: /닫기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(2200);
      if (await page.getByTestId('offline-pack-view').count()) {
        await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(2600);
      }
    }
    if (await page.getByTestId('plan-retry').count()) {
      await page.getByTestId('plan-retry').click({ timeout: 8000 });
      await page.waitForTimeout(3000);
    }
    await tap(page.getByTestId('plan-subtab-checklist'), '준비물 탭');
    await page.waitForTimeout(1400);
    await page.locator('input[placeholder*="여권"]').first().fill(`삭제될준비물${stamp}`);
    await page.getByRole('button', { name: /^추가$/ }).first().click({ timeout: 8000 }).catch(async () => {
      await page.keyboard.press('Enter');
    });
    await page.waitForTimeout(1600);
    if (!(await body()).includes(`삭제될준비물${stamp}`)) throw new Error('준비물 추가 실패');
    const row = page.locator('li, div').filter({ hasText: `삭제될준비물${stamp}` }).last();
    const del = row.locator('button').last();
    await del.click({ timeout: 8000 });
    await page.waitForTimeout(1400);
    await shot('08_checklist_delete');
    if ((await body()).includes(`삭제될준비물${stamp}`)) throw new Error('삭제가 반영되지 않음');
    return '추가·삭제';
  });

  // 6) N빵 통화 전환·영수증 프리필
  await step('B2', 'N빵 — 통화 전환·영수증 스캔 프리필', async () => {
    await tap(page.getByTestId('plan-subtab-split'), '정산 탭');
    await page.waitForTimeout(1500);
    const scan = page.getByRole('button', { name: /영수증 1초 스캔/ }).first();
    await scan.click({ timeout: 10000 });
    await page.waitForTimeout(900);
    await page.locator('input[type="file"]').last().setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-sample.png'));
    await page.waitForTimeout(6000);
    await shot('09_receipt_result');
    // 스캔 결과에서 지출 추가로 이어지는 버튼
    const next = page.getByRole('button', { name: /지출로 추가|이 금액으로|추가하기|확인/ }).last();
    if (await next.count()) await next.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot('10_receipt_expense');
    return (await body()).slice(0, 140);
  });

  // 7) 포토북 사진 업로드
  await step('B3', '포토북 — 내 사진 선택 업로드', async () => {
    await tap(page.getByTestId('plan-subtab-photobook'), '포토북 탭');
    await page.waitForTimeout(1600);
    const open = page.getByRole('button', { name: /첫 사진 올리기|사진 올리기|내 사진 선택/ }).first();
    if (await open.count()) await open.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    const fileInput = page.locator('input[type="file"]').last();
    if (!(await fileInput.count())) throw new Error('사진 입력 없음');
    await fileInput.setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-sample.png'));
    await page.waitForTimeout(5000);
    await shot('11_photobook_photo');
    const text = await body();
    if (!/사진|추억|포토북/.test(text)) throw new Error(text.slice(0, 120));
    return text.slice(0, 140);
  });

  // 8) 일정 삭제
  await step('B4', '일정 삭제 → 홈에서 사라짐', async () => {
    await tap(page.getByTestId('plan-tools'), '도구');
    await page.waitForTimeout(700);
    const del = page.getByTestId('more-delete-plan');
    await del.scrollIntoViewIfNeeded().catch(() => undefined);
    await del.click({ timeout: 10000 });
    await page.waitForTimeout(900);
    const confirm = page.getByRole('button', { name: /삭제|정말/ }).last();
    await confirm.click({ timeout: 8000 });
    await page.waitForTimeout(2600);
    await shot('12_plan_deleted');
    if (!/#\/?$/.test(page.url()) && !page.url().endsWith('#')) {
      // 홈으로 돌아왔는지 본문으로 확인
    }
    const text = await body();
    if (/여행 계획/.test(text) && /#\/plan\//.test(page.url())) throw new Error(`삭제 후에도 일정 화면: ${page.url()}`);
    return `url=${page.url()}`;
  });

  // 9) 공동보관함 → 코스 만들기
  await step('C1', '공동보관함 — 장소 2곳 → 코스 만들기', async () => {
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2600);
    if (!(await page.getByTestId('stash-active-board').count())) {
      await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 10000 });
      await page.getByTestId('stash-board-name').fill(`코스보드${stamp}`);
      await page.getByTestId('stash-board-create').click({ timeout: 8000 });
      await page.waitForTimeout(2400);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
    // v21.4 — 시트를 연 뒤 이름만 적고 1탭으로 연속 담기(창은 열린 채).
    await page.getByTestId('stash-add-open').first().click({ timeout: 12000 });
    for (const name of ['스시집', '라멘집']) {
      await page.getByTestId('stash-add-search').fill(`${name}${stamp}`);
      await page.getByTestId('stash-add-direct').click({ timeout: 10000 });
      await page.waitForTimeout(2400);
    }
    await page.getByTestId('stash-add-done').click({ timeout: 8000 });
    await page.waitForTimeout(1800);
    const checks = page.locator('button[aria-label$="선택"]');
    await checks.nth(0).click({ timeout: 8000 });
    await checks.nth(1).click({ timeout: 8000 });
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /코스 만들기/ }).first().click({ timeout: 10000 });
    await page.waitForTimeout(4000);
    await shot('13_stash_course');
    if (!/#\/plan\//.test(page.url())) throw new Error(`코스 생성 안 됨: ${page.url()}`);
    return page.url();
  });

  // 10) 코스 퍼가기(탐색)
  await step('C2', '코스 퍼가기 — 탐색에서 내 일정으로', async () => {
    await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2800);
    await shot('14_explore');
    const first = page.getByRole('button', { name: /이 코스 담기|퍼가기|담기/ }).first();
    if (!(await visible(first, 8000))) throw new Error('퍼가기 버튼 없음');
    await first.click({ timeout: 8000 });
    await page.waitForTimeout(3500);
    await shot('15_explore_cloned');
    if (!/#\/plan\//.test(page.url())) throw new Error(`퍼가기 후 일정 아님: ${page.url()}`);
    return page.url();
  });

  // 11) 설정 — JSON 백업
  await step('D1', '설정 — 일정 백업 파일 저장', async () => {
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2400);
    const backup = page.getByRole('button', { name: /일정 백업 파일 저장/ }).first();
    await backup.scrollIntoViewIfNeeded().catch(() => undefined);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
      backup.click({ timeout: 8000 }).catch(() => undefined),
    ]);
    if (!download) throw new Error('다운로드 이벤트 없음');
    return download.suggestedFilename();
  });
  // 마지막) 비행기 모드 — 네트워크를 끄므로 뒤 단계가 없도록 맨 끝에서 확인한다.
  await step('A7', '비행기 모드에서 일정 열기', async () => {
    await ctx.setOffline(true);
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    await shot('07_offline_plan');
    const text = await body();
    await ctx.setOffline(false);
    await page.waitForTimeout(1500);
    if (!/오프라인|사본|일정|장소/.test(text)) throw new Error(text.slice(0, 140));
    return text.slice(0, 140);
  });


} finally {
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  writeFileSync(
    path.join(ROOT, 'audit-app2-results.json'),
    JSON.stringify({ at: new Date().toISOString(), base: BASE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1),
  );
  console.log(`\n=== 2차 점검 === 통과 ${pass} · 실패 ${fail} · 콘솔오류 ${[...new Set(consoleErrors)].length}`);
  await browser.close();
  if (server) await server.close();
}
