/** 대표 화면 캡처 — 새 일정 전 세계 검색 결과(사전에 없는 도시 '아스완') */
import { chromium } from 'playwright';

const BASE = 'https://dkdzlffptm-star.github.io/moaplan/';
const stamp = Date.now().toString().slice(-6);
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => localStorage.setItem('moaplan:tour:optout', '1'));
const page = await ctx.newPage();
await page.goto(`${BASE}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click().catch(() => {});
await page.waitForTimeout(6500);
if (await page.getByTestId('profile-name').count()) {
  await page.getByTestId('profile-name').fill(`화면${stamp}`);
  await page.getByTestId('profile-handle').fill(`sc${stamp}`);
  await page.waitForTimeout(1500);
  await page.getByTestId('profile-save').click().catch(() => {});
  await page.waitForTimeout(4500);
}
await page.goto(`${BASE}#/home`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
await page.getByTestId('home-new-plan').click();
await page.waitForTimeout(900);
await page.getByTestId('newplan-manual').click();
await page.waitForTimeout(800);
await page.getByTestId('newplan-dest-scope-overseas').click();
await page.waitForTimeout(400);
await page.getByTestId('newplan-dest-input').fill('아스완');
const deadline = Date.now() + 40000;
let text = '';
while (Date.now() < deadline) {
  text = (await page.locator('[data-testid="newplan-dest-suggest"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  if (/전 세계/.test(text) && /아스완/.test(text)) break;
  await page.waitForTimeout(800);
}
console.log('results:', text.slice(0, 300));
await page.screenshot({ path: 'v225_09_world_search_ui.png' });
// 고른 뒤 요약도 한 장
const globals = page.locator('[data-testid^="newplan-dest-global-"]');
if (await globals.count()) {
  await globals.first().click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'v225_10_egypt_aswan_selected.png' });
  console.log('summary:', (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' '));
}
await page.screenshot({ path: 'v225_11_full.png', fullPage: false });
await browser.close();
