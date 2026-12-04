/**
 * UX 후보 실측 프로브 — 스크롤 위치 유지 / 연속 추가 시간 기본값 / 시트 상태 표시
 *   node scripts/_probe-time-ux.mjs
 */
import path from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const PORT = 4197;
const BASE = `http://127.0.0.1:${PORT}`;
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const log = (...a) => console.log(...a);
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

async function addPlace(title, time) {
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.locator('input[placeholder*="장소명"]').first().fill(title);
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  await page.locator('#place-title').fill(title);
  if (time) {
    const unset = page.getByTestId('place-time-unset');
    if (await unset.count()) await unset.click({ timeout: 5000 });
    await page.locator('#place-time').fill(time);
  }
  const before = await page.locator('#place-time').inputValue().catch(() => 'n/a');
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(2000);
  return before;
}

try {
  await page.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); } catch {} });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill('프로브').catch(() => undefined);
    await page.getByTestId('profile-handle').fill('probe1').catch(() => undefined);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4000);
  }
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-preset-today').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(2500);
  if (await page.getByTestId('tour-skip-x').count()) await page.getByTestId('tour-skip-x').click().catch(() => undefined);

  // 연속 추가 켠 채로 두 곳 넣어 시간 기본값 확인
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.locator('input[placeholder*="장소명"]').first().fill('연속A');
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  await page.getByTestId('place-continue-row').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.locator('#place-time').fill('11:00');
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(1600);
  // 두 번째 폼(검색 화면으로 돌아감) → 다시 직접 입력
  await page.locator('input[placeholder*="장소명"]').first().fill('연속B');
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  const nextDefault = await page.locator('#place-time').inputValue().catch(() => 'n/a');
  const sheetText = await page.getByRole('dialog').innerText().catch(() => '');
  log('연속 추가 2번째 시간 기본값:', nextDefault, '(기대: 12:30)');
  log('시트에 "곳 담음/번째" 표시 있음?', /담음|번째/.test(sheetText), '|', sheetText.replace(/\s+/g, ' ').slice(0, 90));
  await page.screenshot({ path: path.join(ROOT, '_probe_continue.png') }).catch(() => undefined);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  if (await page.getByRole('dialog').count()) {
    await page.getByRole('button', { name: /닫기/ }).last().click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
  // 작성 중 닫기 확인창이 뜨면 버림
  if (await page.getByTestId('place-discard').count()) {
    await page.getByTestId('place-discard').click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(700);
  }
  // 연속 스위치 꺼두기
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.locator('input[placeholder*="장소명"]').first().fill('연속끄기');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  const pressed = await page.getByTestId('place-continue-row').getAttribute('aria-pressed');
  if (pressed === 'true') await page.getByTestId('place-continue-row').click({ timeout: 6000 });
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(1800);

  // 장소 6곳 더 넣어 스크롤 테스트
  for (const t of ['05:00', '06:00', '07:00', '13:00', '17:00', '19:00']) {
    await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
    await page.waitForTimeout(600);
    await page.locator('input[placeholder*="장소명"]').first().fill(`스크롤${t}`);
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
    await page.locator('#place-title').waitFor({ timeout: 6000 });
    await page.locator('#place-title').fill(`스크롤${t}`);
    const unset = page.getByTestId('place-time-unset');
    if (await unset.count()) await unset.click({ timeout: 5000 });
    await page.locator('#place-time').fill(t);
    await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
    await page.waitForTimeout(1500);
  }
  const scrollInfo = await page.evaluate(() => ({
    body: document.body.scrollHeight,
    win: window.scrollY,
    docH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    mainScroll: (() => {
      const m = document.querySelector('main');
      return m ? { top: m.scrollTop, h: m.scrollHeight, ch: m.clientHeight } : null;
    })(),
  }));
  log('스크롤 구조:', JSON.stringify(scrollInfo));

  // 맨 아래로 스크롤
  await page.evaluate(() => {
    const m = document.querySelector('main');
    if (m && m.scrollHeight > m.clientHeight) m.scrollTop = m.scrollHeight;
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(500);
  const beforeOpen = await page.evaluate(() => ({ win: window.scrollY, main: document.querySelector('main')?.scrollTop ?? null }));
  log('열기 전 스크롤:', JSON.stringify(beforeOpen));

  const lastRow = page.locator('[data-item-id]').last();
  await lastRow.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const beforeEdit = await page.evaluate(() => ({ win: window.scrollY, main: document.querySelector('main')?.scrollTop ?? null }));
  await lastRow.locator('button[aria-label$="수정"]').first().click({ timeout: 8000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(ROOT, '_probe_edit_sheet.png') }).catch(() => undefined);
  if (await page.locator('#place-memo').count()) {
    await page.locator('#place-memo').fill('스크롤 확인');
  }
  await page.getByRole('button', { name: /수정 완료/ }).click({ timeout: 8000 });
  await page.waitForTimeout(2200);
  const afterEdit = await page.evaluate(() => ({ win: window.scrollY, main: document.querySelector('main')?.scrollTop ?? null }));
  log('수정 전/후 스크롤:', JSON.stringify(beforeEdit), '→', JSON.stringify(afterEdit));

  // Day 탭 전환 후 돌아오기
  await page.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = 200; window.scrollTo(0, 300); });
  await page.waitForTimeout(300);
  const beforeTab = await page.evaluate(() => ({ win: window.scrollY, main: document.querySelector('main')?.scrollTop ?? null }));
  await page.getByTestId('plan-tab-all').click({ timeout: 8000 });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 8000 });
  await page.waitForTimeout(900);
  const afterTab = await page.evaluate(() => ({ win: window.scrollY, main: document.querySelector('main')?.scrollTop ?? null }));
  log('탭 왕복 전/후 스크롤:', JSON.stringify(beforeTab), '→', JSON.stringify(afterTab));
} catch (e) {
  log('ERR', e instanceof Error ? e.message.split('\n')[0] : e);
} finally {
  await browser.close();
  await server.httpServer.close();
}
