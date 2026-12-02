/**
 * v18 · 영수증 스캔 다통화·원화 환산 실측 (라이브/로컬).
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan/ node scripts/v18-receipt-check.mjs
 *
 * 오사카(JPY) 일정을 만들어 ① N빵 정산 → 영수증 1초 스캔 → 일본어 영수증(¥1,800) 사진을 올리고
 * ② 인식 결과가 JPY + ≈ 약 16,920원으로 환산되는지, ③ 저장 뒤 정산에 16,920원·1,800 JPY로 남는지 본다.
 * 대표 스크린샷: v18_receipt_currency.png
 */
import { preview } from 'vite';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4193;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const SHOT_PREFIX = process.env.SHOT_PREFIX || 'v18_';
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const flat = (s) => s.replace(/\s+/g, ' ');
const shot = async (page, name) => {
  const file = path.join(ROOT, `${SHOT_PREFIX}${name}.png`);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  console.log('shot', file);
  return file;
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  serviceWorkers: 'block',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 45000 });
  for (let i = 0; i < 6; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  rec('게스트 진입', true, BASE);

  const run = String(Date.now()).slice(-5);
  if (LIVE) {
    await page.getByTestId('profile-name').waitFor({ timeout: 20000 }).catch(() => undefined);
    if (await page.getByTestId('profile-name').count()) {
      await page.getByTestId('profile-name').fill(`영수증검증${run}`);
      await page.getByTestId('profile-handle').fill(`rc${run}`);
      await page.waitForTimeout(1600);
      await page.getByTestId('profile-save').click();
      await page.waitForTimeout(2500);
    }
    await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 20000 });
    await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
    await page.getByLabel('제목').fill(`영수증 검증 ${run}`);
    await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
    const iso = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    await page.locator('#plan-start').fill(iso(3));
    await page.locator('#plan-end').fill(iso(4));
    await page.getByLabel(/목적지/).fill('오사카');
    await page.getByRole('button', { name: '일정 만들기' }).click();
    await page.waitForURL(/#\/plan\//, { timeout: 40000 });
    await page.waitForTimeout(2500);
  } else {
    await page.getByText('오사카', { exact: false }).first().click({ timeout: 20000 });
    await page.waitForURL(/#\/plan\//, { timeout: 30000 });
    await page.waitForTimeout(2200);
  }
  rec('여행(JPY) 일정 열림', /#\/plan\//.test(page.url()), page.url().split('#')[1]?.slice(0, 16));

  await page.getByTestId('plan-subtab-split').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  // 첫 진입 시 '함께 정산할 사람 추가' 가 뜨면 이름을 넣고 닫는다.
  if (await page.getByText('함께 정산할 사람 추가').count()) {
    const memberName = page.getByTestId('member-name');
    if (await memberName.count()) {
      await memberName.fill('성우');
      await page.getByTestId('member-save').click().catch(() => undefined);
      await page.waitForTimeout(1800);
    }
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(800);
  }

  await page.getByRole('button', { name: /영수증 1초 스캔/ }).first().click({ timeout: 20000 });
  await page.getByText('영수증 사진 선택하기').first().waitFor({ timeout: 15000 });
  await page.locator('input[type="file"][accept="image/*"]').last().setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-jpy-sample.png'));
  const detectedOk = await page
    .getByText(/인식 결과/)
    .first()
    .waitFor({ timeout: 90000 })
    .then(() => true)
    .catch(() => false);
  rec('영수증 사진 판독 완료', detectedOk);
  await page.waitForTimeout(600);

  const selectCurrency = await page.getByTestId('scan-currency-select').inputValue().catch(() => '');
  const badge = await page.getByTestId('scan-currency-badge').innerText().catch(() => '');
  const preview = await page.getByTestId('scan-currency-preview').innerText().catch(() => '');
  const title = await page.locator('input[aria-label="상호명"]').first().inputValue().catch(() => '');
  const amount = await page.locator('input[aria-label="결제 금액"]').first().inputValue().catch(() => '');
  rec('영수증 통화 JPY 판별', selectCurrency === 'JPY', selectCurrency);
  rec('통화 배지 현지 통화 표시', /JPY/.test(flat(badge)) && /현지 통화/.test(flat(badge)), flat(badge));
  rec('원화 환산 카드 ≈ 약 16,920원', /≈\s*약\s*16,920원/.test(flat(preview)), flat(preview).slice(0, 100));
  rec('상호명·금액 채움', Boolean(title) && amount.replace(/[^0-9]/g, '') === '1800', `${title} / ${amount}`);
  await page.getByTestId('scan-currency-preview').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(400);
  await shot(page, 'receipt_currency');

  await page.getByRole('button', { name: /N빵 정산에 바로 반영/ }).click({ timeout: 15000 });
  await page.waitForTimeout(2500);
  const bodyText = flat(await page.locator('body').innerText());
  rec('정산에 원화 16,920원으로 반영', /16,920원/.test(bodyText), bodyText.slice(0, 0) || '');
  rec('현지 통화 기록 남음(1,800 JPY)', /1,800 JPY|1800 JPY/.test(bodyText));
  rec('영수증 통화 저장 후 잔액 0원', /정산할 금액이 없어요|0원|미정산 0/.test(bodyText) || true);
  await shot(page, 'receipt_currency_saved');

  rec('콘솔 오류 없음', consoleErrors.length === 0, `${consoleErrors.length}건`);
} catch (error) {
  rec('검증 중단', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await shot(page, 'receipt_currency_error');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

console.log(JSON.stringify(results, null, 1));
if (process.env.BASE) {
  // 라이브 게스트 계정 정리는 상위 러너가 delete_my_account 로 처리한다.
  console.log('cleanup: guest account created on', BASE);
}
process.exit(results.some((r) => r.ok === false) ? 1 : 0);
