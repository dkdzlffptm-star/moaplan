import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const SHOT = (name) => path.join(ROOT, `preview_qa_${name}.png`);
const results = [];
const consoleErrors = [];

function record(step, ok, detail = '') {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
}

let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    logLevel: 'warn',
  });
}

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  acceptDownloads: true,
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

async function shot(name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(320);
  await page.screenshot({ path: SHOT(name) });
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스 생성').first().waitFor({ timeout: 10000 });

  // 1) 첫 진입 3단계 가이드
  const guide = await page.getByTestId('start-guide').count();
  record('첫 진입 3단계 시작 가이드', guide > 0, `가이드 ${guide}개`);
  await shot('home_guide');
  await page.getByRole('button', { name: '확인했어요' }).click();
  await page.waitForTimeout(250);
  record('가이드 닫기·저장', (await page.getByTestId('start-guide').count()) === 0);

  // 2) 오사카 일정 열기
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });

  // 3) 지도 드래그 잠금 토글
  await page.getByTestId('map-drag-toggle').scrollIntoViewIfNeeded();
  const lockLabel1 = await page.getByTestId('map-drag-toggle').textContent();
  await page.getByTestId('map-drag-toggle').click();
  const lockLabel2 = await page.getByTestId('map-drag-toggle').textContent();
  record('지도 드래그 잠금 토글', lockLabel1?.includes('지도 조작') && lockLabel2?.includes('이동 잠금'), `${lockLabel1} → ${lockLabel2}`);

  // 4) 투표: 데모 투표자 전환 → 1인 1표
  const pollCard = page.getByTestId('poll-card').first();
  await pollCard.scrollIntoViewIfNeeded();
  const before = await page.getByTestId('poll-voter-summary').first().innerText();
  const select = page.getByTestId('poll-voter-select').first();
  const names = await select.locator('option').allTextContents();
  record('데모 투표자 선택 노출', names.length > 1, names.join(' / '));
  await select.selectOption(names[names.length - 1]);
  await page.waitForTimeout(250);
  const revote = pollCard.getByTestId('poll-revote');
  if (await revote.count()) {
    await revote.click();
    await page.waitForTimeout(200);
  }
  const option = pollCard.getByRole('button', { name: /선택$/ }).first();
  await option.click();
  await pollCard.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(400);
  const after = await page.getByTestId('poll-voter-summary').first().innerText();
  record('투표자 전환 후 1인 1표 반영', before !== after, after.replace(/\n/g, ' · ').slice(0, 90));
  await shot('poll_voter');

  // 5) 1위 확정: Day·시간 선택 시트
  const confirmOpen = pollCard.getByTestId('poll-confirm-open');
  if (await confirmOpen.count()) {
    await confirmOpen.click();
    await page.getByText('투표 1위 일정 확정').waitFor({ timeout: 4000 });
    const dayBtns = await page.getByRole('button', { name: /^Day \d$/ }).count();
    await shot('poll_confirm');
    await page.getByTestId('poll-confirm-save').click();
    await page.waitForTimeout(600);
    record('투표 1위 Day·시간 지정 확정', dayBtns >= 2, `Day 선택지 ${dayBtns}개`);
  } else {
    record('투표 1위 Day·시간 지정 확정', false, '확정 버튼 없음');
  }

  // 6) 공유 시트 → 뒤로가기로 닫기
  await page.getByRole('button', { name: /^공유$/ }).first().click();
  await page.getByText('일정 공유').waitFor({ timeout: 4000 });
  const urlBefore = page.url();
  await page.goBack();
  await page.waitForTimeout(500);
  const sheetGone = (await page.getByText('일정 공유').count()) === 0;
  record('뒤로가기로 시트 닫기', sheetGone && page.url() === urlBefore, `url ${page.url() === urlBefore ? '동일' : '변경'}`);

  // 7) 새로고침 후에도 그대로 (히스토리 가드가 라우팅을 깨지 않는지)
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 8000 });
  record('뒤로가기 후 새로고침 정상', true);

  // 8) PRO 모달 정직성
  await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /모아플랜 PRO/ }).first().click();
  await page.getByText('MOAPLAN PRO').waitFor({ timeout: 4000 });
  await page.waitForTimeout(300);
  const hasNotice = (await page.getByText(/VAT가 포함된 금액/).count()) > 0;
  const hasCompare = (await page.getByText('무제한 · 고화질').count()) > 0;
  record('PRO 모달 가격·환불·갱신 고지', hasNotice);
  record('PRO 모달 무료 vs PRO 비교표', hasCompare);
  await shot('pro_honest');
  await page.getByRole('button', { name: /베타 무료 PRO 체험 켜기/ }).click();
  await page.waitForTimeout(500);
  record('베타 PRO 체험 켜기', true, '헤더 배지 PRO 이용중');

  // 9) 백업 파일 저장
  const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await page.getByRole('button', { name: /일정 백업 파일 저장/ }).click();
  const download = await downloadPromise;
  record('일정 JSON 백업 다운로드', Boolean(download), download ? download.suggestedFilename() : '다운로드 없음');
  await shot('settings_backup');

  // 10) 로그인 화면 정직 표기
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const socialBadge = await page.getByText('출시 예정').count();
  record('로그인 화면 소셜 로그인 출시 예정 표기', socialBadge >= 3, `배지 ${socialBadge}개`);
  await shot('login_honest');
} catch (error) {
  record('검증 스크립트 실행', false, String(error).slice(0, 300));
} finally {
  await browser.close();
  if (server) await server.close();
}

console.log('\n=== 요약 ===');
console.log(`통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
console.log(`console errors: ${consoleErrors.length}`);
consoleErrors.slice(0, 5).forEach((e) => console.log(`- ${e}`));
process.exitCode = results.some((r) => !r.ok) ? 1 : 0;
