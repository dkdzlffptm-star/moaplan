/**
 * v23.25 로컬(데모 빌드) 검증 — 1~5순위 화면 계약을 390×844 로 직접 확인한다.
 *
 *   npm run build:demo && npm run verify:v2325
 * 산출물: qa-results/v2325/*.png · v2325-local.json
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2325');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  const text = String(e);
  if (/IntersectionObserver/.test(text)) return; // 구글맵 SDK 알려진 예외(앱 코드 아님)
  errors.push(text.slice(0, 200));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(250);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(700);
  const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
  if (await browse.count()) {
    await browse.first().click();
    await wait(2600);
  }
  // 1) 첫 진입에 닉네임 시트 없음
  record('1 첫 진입: 닉네임 시트 없이 홈', (await page.getByTestId('nickname-name').count()) === 0);
  const navLabels = await page.locator('nav[aria-label] button').allInnerTexts();
  record('2 하단 탭 3개(둘러보기 없음)', navLabels.length === 3 && !navLabels.some((t) => /둘러보기/.test(t)), navLabels.join(' / '));
  await shot('01-home');

  // 2) 오사카 여행 일정
  await page.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(800);
  await shot('02-timeline-travel');
  const tabs = await page.locator('[data-testid^="plan-subtab-"]').allInnerTexts();
  record('3 일정 내부 탭 3개(포토북 없음)', tabs.length === 3 && !tabs.some((t) => /포토북/.test(t)), tabs.join(' / '));
  record('4 기본 보기: 휴지통·핸들 숨김', (await page.getByTestId('timeline-item-delete').count()) === 0 && (await page.locator('.drag-handle').count()) === 0);
  const budgetChip = await page.getByTestId('budget-chip').innerText().catch(() => '');
  const estimate = await page.getByTestId('timeline-estimate').innerText().catch(() => '');
  /* v23.44 ③ — 총 예산·기록된 지출은 이제 접힌 상세다(기본은 칩 한 줄). 꺾쇠를 눌러 펼친 뒤 확인한다. */
  await page.getByTestId('timeline-budget-toggle').click().catch(() => undefined);
  await page.waitForTimeout(400);
  const budgetTotal = await page.getByTestId('timeline-budget-total').innerText().catch(() => '');
  record(
    '5 예산 표기: 칩(남음/초과) + 펼친 상세(총 예산·기록된 지출) + 예상 지출',
    /(남음|초과)/.test(budgetChip) && /총 예산/.test(budgetTotal) && /기록된 지출/.test(budgetTotal) && /예상 지출/.test(estimate),
    `칩 ${budgetChip} · ${estimate} · ${budgetTotal}`,
  );
  await page.getByTestId('timeline-budget-toggle').click().catch(() => undefined);
  await page.waitForTimeout(300);
  const day3 = await page.locator('[data-day="3"]').first().innerText().catch(() => '');
  const day3Box = await page.locator('[data-day="3"]').first().boundingBox().catch(() => null);
  const day3Visible = await page.locator('[data-day="3"]').first().isVisible().catch(() => false);
  record(
    '6 Day 3 탭 잘리지 않음',
    day3Visible && /Day 3/.test(day3) && Boolean(day3Box && day3Box.x + day3Box.width <= 388 && day3Box.width >= 40),
    `${day3.replace(/\n/g, ' ')} · x=${Math.round(day3Box?.x ?? 0)} w=${Math.round(day3Box?.width ?? 0)}`,
  );
  const routeLabels = await page.getByTestId('route-go').first().innerText().catch(() => '');
  record('7 구간 길찾기 라벨 중복 없음', !/길\s*찾기/.test(routeLabels), `구간 링크 텍스트 '${routeLabels.trim()}'`);
  await shot('03-timeline-diet');

  // 3) 편집 모드
  await page.getByTestId('timeline-edit-toggle').click();
  await wait(400);
  record(
    '8 편집 모드: 휴지통·핸들 노출',
    (await page.getByTestId('timeline-item-delete').count()) > 0 && (await page.locator('.drag-handle').count()) > 0,
    `삭제 ${await page.getByTestId('timeline-item-delete').count()} · 핸들 ${await page.locator('.drag-handle').count()}`,
  );
  await shot('04-timeline-edit');
  await page.getByTestId('timeline-edit-toggle').click();
  await wait(300);

  // 4) 협업 첫 동작 → 닉네임 한 칸
  await page.getByTestId('item-edit').first().click();
  await wait(800);
  const nickOpen = await page.getByTestId('nickname-name').count();
  record('9 첫 편집에 닉네임 1칸 시트', nickOpen === 1);
  const handleInput = await page.getByTestId('profile-handle').count();
  const shareHandle = await page.getByTestId('share-handle').count();
  record('10 @아이디 입력칸 없음', handleInput === 0 && shareHandle === 0);
  await shot('05-nickname-one-field');
  await page.getByTestId('nickname-name').fill('검증이');
  await page.getByTestId('nickname-save').click();
  await wait(1200);
  await page.reload({ waitUntil: 'networkidle' });
  await wait(1200);
  const meName = await page.getByTestId('me-handle').count().catch(() => 0);
  record('11 닉네임 저장 후 재진입 시 다시 묻지 않음', (await page.getByTestId('nickname-name').count()) === 0, `me-handle=${meName}`);

  // 5) 장소 검색 — 전체 높이·상단 고정
  await page.getByTestId('timeline-add-place').first().click();
  await wait(900);
  const sheetBox = await page.getByRole('dialog').last().boundingBox();
  const searchBox = await page.getByRole('dialog').last().locator('input.input').first().boundingBox();
  record(
    '12 장소 검색: 시트가 화면을 채우고 검색창이 위',
    Boolean(sheetBox && searchBox && sheetBox.height > 700 && searchBox.y - sheetBox.y < 220),
    `시트 ${Math.round(sheetBox?.height ?? 0)}px · 검색창 y+${Math.round((searchBox?.y ?? 0) - (sheetBox?.y ?? 0))}`,
  );
  await page.getByRole('dialog').last().locator('input.input').first().fill('우메다');
  await wait(2600);
  await shot('06-place-search');
  const firstResultTop = await page.getByTestId('place-recommended-result').first().boundingBox().catch(() => null);
  record('13 검색 결과가 검색창 바로 아래', Boolean(firstResultTop && firstResultTop.y < 520), `첫 결과 y=${Math.round(firstResultTop?.y ?? 0)}`);
  await page.keyboard.press('Escape');
  await wait(500);

  // 6) 준비물 분기 — 여행
  await page.getByTestId('plan-subtab-checklist').click();
  await wait(800);
  const travelBody = await page.locator('body').innerText();
  const travelPlaceholder = await page.locator('input[placeholder*="여권"]').count();
  record('14 여행 준비물: 해외여행 기본팩·여권 예시', /해외여행 기본팩/.test(travelBody) && travelPlaceholder > 0, `placeholder ${travelPlaceholder}`);
  await shot('07-checklist-travel');

  // 7) 일상 일정 준비물
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(900);
  await page.getByRole('button', { name: /성수동/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 10000 });
  await wait(700);
  await page.getByTestId('plan-subtab-checklist').click();
  await wait(700);
  const dailyBody = await page.locator('body').innerText();
  const dailyPlaceholder = await page.locator('input[placeholder*="우산"]').count();
  record(
    '15 일상 준비물: 여권·해외팩·여행 예보 문구 없음',
    dailyPlaceholder > 0 &&
      !/여권/.test(dailyBody) &&
      !/해외여행 기본팩/.test(dailyBody) &&
      !/여행 기간 예보/.test(dailyBody),
    `placeholder ${dailyPlaceholder} · 여권 ${/여권/.test(dailyBody)} · 해외팩 ${/해외여행 기본팩/.test(dailyBody)}`,
  );
  await shot('08-checklist-daily');

  // 8) 팀 패스
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await wait(900);
  await page.getByText('모아플랜 팀 패스', { exact: false }).first().click();
  await wait(700);
  const passBody = await page.locator('body').innerText();
  record(
    '16 팀 패스 3,900원·일정 1건·10명·무료 한도',
    /팀 패스/.test(passBody) && /3,900원/.test(passBody) && /일정 1건/.test(passBody) && /10명/.test(passBody) && /계정당 2회/.test(passBody) && /일정당 3장/.test(passBody) && /베타에서는 무료 한도를 기기 기준으로/.test(passBody) && !/4,900/.test(passBody),
  );
  await shot('09-team-pass');

  // 9) AI 무료 한도 표시
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(800);
  await page.getByText('AI 10초 코스').first().click();
  await wait(900);
  record('17 AI 무료 한도 안내(2회)', (await page.getByTestId('ai-free-limit').count()) === 1, await page.getByTestId('ai-free-limit').innerText().catch(() => ''));
  record('18 콘솔 오류 없음', errors.length === 0, errors.join(' | ').slice(0, 200));
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 300));
} finally {
  const passed = results.filter((r) => r.ok).length;
  writeFileSync(path.join(OUT, 'v2325-local.json'), JSON.stringify({ ranAt: new Date().toISOString(), passed, failed: results.length - passed, results }, null, 2));
  console.log(`\n==== ${passed}/${results.length} 통과 ====`);
  await browser.close();
  if (server) await server.httpServer.close();
  if (passed !== results.length) process.exit(1);
}
