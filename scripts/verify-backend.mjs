/**
 * 실서버(Supabase + Gemini Edge Functions) 연동 검증.
 *
 * 기본: 이 저장소의 `.env`(VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)로 빌드된 앱을
 *       로컬 preview(4188)에 띄워 게스트(익명) 로그인 → AI 코스 생성 → 저장 → 새로고침 유지
 *       → 공유 링크 열람 → 영수증 비전 인식까지 실제 서버로 확인한다.
 * 라이브: VERIFY_BASE=https://dkdzlffptm-star.github.io/moaplan VERIFY_LIVE=1 npm run verify:backend
 *
 * 사전 조건: `npm run build`(env 포함) + Supabase Edge Function 3종 배포 + GEMINI_API_KEY 시크릿.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';

const ROOT = process.cwd();
const LIVE = process.env.VERIFY_LIVE === '1';
const BASE = (process.env.VERIFY_BASE || 'http://127.0.0.1:4188').replace(/\/$/, '');
const RECEIPT = path.join(ROOT, 'scripts/fixtures/receipt-sample.png');
const SHOT = (name) => path.join(ROOT, `${LIVE ? 'live' : 'backend'}_${name}.png`);

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

let server = null;
if (!LIVE) {
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    server = await preview({
      root: ROOT,
      preview: { host: '127.0.0.1', port: Number(new URL(BASE).port || 4188), strictPort: true },
      logLevel: 'warn',
    });
  }
}

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOptions);

const newContext = () =>
  browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

const context = await newContext();
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(String(err)));

const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOT(name) });
};

try {
  // 0) 로그인 화면 (실서버 모드 안내가 떠야 한다)
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 15000 });
  const loginText = await page.locator('body').innerText();
  const soonBadges = await page.getByText('출시 예정').count();
  const googleReady = loginText.includes('Google로 계속하기');
  // v23.34: 카카오도 실제 로그인으로 열렸다 — '출시 예정'은 Apple 하나만 남는다.
  const readyButtons = await page.locator('button[data-provider-ready="true"]').count();
  record(
    '로그인 화면 · 실서버 모드 안내',
    !loginText.includes('데모 모드 ·') && googleReady && readyButtons >= 2 && soonBadges === 1,
    `Google·카카오 활성(배지 없음 ${readyButtons}개) · Apple '출시 예정' ${soonBadges}개`,
  );
  await shot('login');

  // 1) 게스트(익명) 로그인
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 20000 });
  record('게스트(익명) 로그인', true);

  // 1-1) 첫 로그인 게스트는 닉네임 설정 모달이 떠 있다 — 완료하지 않으면 뒤의 클릭이 막힌다.
  if (await page.getByTestId('profile-save').count()) {
    await page.getByTestId('profile-name').fill('백엔드검증').catch(() => undefined);
    await page.getByTestId('profile-save').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }

  // 2) 마이페이지에 Supabase 연결 표시
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  // 서비스워커가 제어권을 넘겨받으면 앱이 한 번 새로고침된다(정상 동작). 그 사이 해시 라우트가
  // 풀려 홈으로 돌아가는 경우가 있어, 마이 화면이 아니면 탭으로 한 번 더 들어간다(v23.34).
  await page.waitForTimeout(1200);
  if (!/마이페이지/.test(await page.locator('body').innerText())) {
    await page.getByRole('button', { name: '마이', exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  // v23.34: 저장 방식 표기는 '고급'(me-advanced-toggle) 안에 있다 — 펼친 뒤 읽는다.
  //  (옛 문구 'Supabase 연결됨'은 v23.2x 에서 '클라우드 동기화됨'으로 바뀌었다.)
  await page.getByTestId('me-advanced-toggle').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  const meText = await page.locator('body').innerText();
  record(
    '데이터 저장 방식 = 클라우드 동기화(Supabase)',
    /클라우드 동기화됨|Supabase 연결됨/.test(meText),
    meText.split('\n').filter((l) => l.includes('동기화') || l.includes('마이페이지')).join(' / ').slice(0, 120),
  );
  await shot('settings');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 25000 });

  // 3) AI 코스 생성 (실제 Gemini Edge Function)
  await page.getByRole('button', { name: /AI 10초 코스/ }).first().click();
  await page.getByRole('dialog').waitFor({ timeout: 8000 });
  await page.locator('textarea').first().fill('부산 1박 2일 해운대·광안리 먹방 코스');
  const started = Date.now();
  await page.getByRole('button', { name: /코스 만들기/ }).click();
  await page.getByText('AI가 만든 코스').waitFor({ timeout: 60000 });
  const aiSeconds = ((Date.now() - started) / 1000).toFixed(1);
  const badge = await page.getByText('AI가 만든 코스').first().locator('..').innerText().catch(() => '');
  // 홈 뒷배경의 첫 h3가 아니라 AI 결과 모달 안의 제목을 읽는다.
  const title = (await page.getByRole('dialog').locator('h3').first().innerText()).trim();
  record('AI 코스 생성 (Gemini)', badge.includes('Gemini'), `${aiSeconds}초 · ${title} · ${badge.replace(/\s+/g, ' ')}`);
  await shot('ai_result');

  // 4) 내 일정에 반영 → 저장 후 일정 화면으로 이동 (CTA 라벨은 '선택 N개 반영'으로 변함)
  await page.getByRole('button', { name: /반영/ }).first().click({ timeout: 30000 });
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 90000 });
  await page.getByText('Day 1').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const planUrl = page.url();
  const savedText = await page.locator('body').innerText();
  record('AI 코스를 내 보드에 저장', savedText.includes(title.slice(0, 8)), planUrl.split('#')[1] || '');
  await shot('timeline');

  // 5) 새로고침 후에도 남아 있는지 (Postgres 저장 확인)
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const afterReload = await page.locator('body').innerText();
  const dayTabs = await page.locator('text=/^Day \\d/').count();
  record('새로고침 후 유지 (서버 저장)', afterReload.includes(title.slice(0, 8)) && dayTabs >= 2, `Day 탭 ${dayTabs}개`);

  // 6) 공유 링크 확보

  await page.getByRole('button', { name: /공유/ }).first().click();
  const linkText = await page.locator('[data-testid="share-link-text"]').first().innerText({ timeout: 15000 });
  const slug = linkText.trim().split('/s/')[1]?.split(/[?#]/)[0] ?? '';
  record('공유 링크 발급', Boolean(slug), linkText.trim());
  await shot('share');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  // 7) 로그인 없는 새 브라우저에서 공유 링크 열람
  if (slug) {
    const guest = await newContext();
    const guestPage = await guest.newPage();
    await guestPage.goto(`${BASE}/#/s/${slug}`, { waitUntil: 'networkidle' });
    await guestPage.waitForTimeout(2500);
    const guestText = await guestPage.locator('body').innerText();
    record('다른 기기(비로그인) 공유 링크 열람', guestText.includes(title.slice(0, 8)), `/#/s/${slug}`);
    await guestPage.screenshot({ path: SHOT('share_guest') });
    await guest.close();
  }

  // 8) 영수증 사진 → Gemini 비전 인식
  let stage = '정산 탭 열기';
  try {
    await page.getByRole('button', { name: /^N빵 정산$/ }).last().click({ timeout: 15000 });
    await page.waitForTimeout(1200);
    // 정산 탭 첫 진입 시 '함께 정산할 사람 추가' 시트가 자동으로 뜬다 → 닫고 진행
    if (await page.getByText('함께 정산할 사람 추가').first().isVisible().catch(() => false)) {
      await page.getByRole('button', { name: '취소' }).first().click();
      await page.waitForTimeout(600);
    }
    stage = '영수증 스캔 버튼';
    const scanBtn = page.getByRole('button', { name: /영수증/ }).filter({ hasText: '스캔' }).last();
    await scanBtn.waitFor({ timeout: 20000 });
    await scanBtn.click({ timeout: 15000 });
    stage = '사진 선택';
    await page.getByText('영수증 사진 선택하기').first().waitFor({ timeout: 10000 });
    const input = page.locator('input[type="file"][accept="image/*"]').last();
    await input.setInputFiles(RECEIPT);
    stage = 'Gemini 비전 인식 결과';
    await page.getByText(/인식 결과/).first().waitFor({ timeout: 90000 });
    const amount = await page.locator('input[aria-label="결제 금액"]').first().inputValue();
    const merchant = await page.locator('input[aria-label="상호명"]').first().inputValue();
    record('영수증 사진 → Gemini 비전 인식', amount.replace(/[^0-9]/g, '') === '26500', `${merchant} / ${amount}원`);
    await shot('receipt');
  } catch (error) {
    record('영수증 사진 → Gemini 비전 인식', false, `[${stage}] ${error instanceof Error ? error.message.split('\n')[0] : error}`);
    await page.screenshot({ path: SHOT('receipt_error') }).catch(() => undefined);
  }

  record('콘솔 오류 없음', consoleErrors.length === 0, `${consoleErrors.length}건`);
} catch (error) {
  record('검증 중단', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: SHOT('error') }).catch(() => undefined);
} finally {
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} 통과`);
  await writeFile(
    path.join(ROOT, 'backend-verification.json'),
    JSON.stringify({ base: BASE, live: LIVE, passed, total: results.length, results, consoleErrors }, null, 2),
  );
  await context.close();
  await browser.close();
  if (server) await server.httpServer.close();
  if (passed !== results.length) process.exitCode = 1;
}
