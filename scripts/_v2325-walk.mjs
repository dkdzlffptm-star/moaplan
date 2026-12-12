/**
 * v23.25 로컬 확인용 워크 — 데모 빌드(dist)를 4173 에 띄워 390×844 로 눌러 본다.
 *   npm run build:demo && node scripts/_v2325-walk.mjs
 * 산출물: qa-results/v2325/local/*.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2325', 'local');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });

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
page.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 300)));
page.on('console', (m) => {
  if (m.type() === 'error') console.log('console:', m.text().slice(0, 300));
});
const shot = async (name) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log('shot', name);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await shot('01-entry');

// 로그인 없이 둘러보기 → 홈에 시트가 뜨지 않아야 한다
const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
if (await browse.count()) {
  await browse.first().click();
  await page.waitForTimeout(2500);
}
await shot('02-home-after-browse');
console.log('nickname sheet on entry:', await page.getByTestId('nickname-name').count());

// 오사카 일정 → 타임라인
const osaka = page.getByRole('button', { name: /오사카/ }).first();
if (await osaka.count()) {
  await osaka.click();
  await page.waitForTimeout(1500);
  await shot('03-timeline-top');
  console.log('trash in default view:', await page.getByTestId('timeline-item-delete').count());
  console.log('handle in default view:', await page.locator('.drag-handle').count());
  console.log('budget total:', await page.getByTestId('timeline-budget-total').innerText().catch(() => '(none)'));
  console.log('budget chip:', await page.getByTestId('budget-chip').innerText().catch(() => '(none)'));
  await page.getByTestId('timeline-edit-toggle').click();
  await page.waitForTimeout(400);
  await shot('04-timeline-edit');
  console.log('trash in edit view:', await page.getByTestId('timeline-item-delete').count());
  await page.getByTestId('timeline-edit-toggle').click();

  // 첫 편집 시도 → 닉네임 한 칸 시트
  await page.getByTestId('item-edit').first().click();
  await page.waitForTimeout(700);
  console.log('nickname sheet after edit:', await page.getByTestId('nickname-name').count());
  console.log('place sheet behind nickname:', await page.getByText('장소 수정').count());
  await shot('05-nickname-sheet');
  await page.getByTestId('nickname-name').fill('성우');
  await page.getByTestId('nickname-save').click();
  await page.waitForTimeout(1200);
  await shot('06-after-nickname');

  // 장소 검색 — 상단 집중형 (시트 상태를 비우려고 같은 일정을 다시 연다)
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const add = page.getByTestId('timeline-add-place');
  if (await add.count()) {
    await add.first().click();
    await page.waitForTimeout(900);
    await page.getByRole('textbox').first().fill('우메다');
    await page.waitForTimeout(2600);
    await shot('07-place-search');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }

  // 준비물 탭
  await page.getByTestId('plan-subtab-checklist').click();
  await page.waitForTimeout(700);
  await shot('08-checklist-travel');
  console.log('tabs:', await page.locator('[data-testid^="plan-subtab-"]').allInnerTexts());
}

// 일상 일정 준비물
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
const daily = page.getByRole('button', { name: /성수동/ }).first();
if (await daily.count()) {
  await daily.click();
  await page.waitForTimeout(1400);
  await page.getByTestId('plan-subtab-checklist').click();
  await page.waitForTimeout(700);
  await shot('09-checklist-daily');
  const body = await page.locator('body').innerText();
  console.log('daily has 여권:', /여권/.test(body), '| 해외여행 기본팩:', /해외여행 기본팩/.test(body), '| 여행 기간 예보:', /여행 기간 예보/.test(body));
  await page.getByTestId('plan-subtab-timeline').click();
  await page.waitForTimeout(600);
  await shot('10-daily-timeline');
}

// 홈 탭 구성 + 팀 패스
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
console.log('bottom nav:', await page.locator('nav[aria-label] button').allInnerTexts());
await shot('11-home-nav');
await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await shot('12-me');
await page.getByText('모아플랜 팀 패스', { exact: false }).first().click().catch(() => undefined);
await page.waitForTimeout(700);
await shot('13-team-pass');
const passText = await page.locator('body').innerText();
console.log('pass price:', (passText.match(/3,900원[^\n]{0,50}/) ?? ['(none)'])[0]);
console.log('pass free caps:', /계정당 2회/.test(passText), /일정당 3장/.test(passText));

await browser.close();
await server.httpServer.close();
console.log('done');
