/** v23.28 라이브 — 외부 AI 평가용 캡처 준비 탐색(게스트 1개, 세션 저장 후 재사용). */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'eval-v2328');
mkdirSync(path.join(OUT, '_tmp'), { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const log = (...a) => console.log(...a);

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
  } catch {}
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const dumpDialog = async (tag) => {
  const info = await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    if (!d) return null;
    return {
      text: d.innerText.slice(0, 1200),
      inputs: [...d.querySelectorAll('input,textarea,select')].map((el) => ({
        tag: el.tagName,
        type: el.getAttribute('type'),
        placeholder: el.getAttribute('placeholder'),
        inputmode: el.getAttribute('inputmode'),
        testid: el.getAttribute('data-testid'),
        value: el.value,
        aria: el.getAttribute('aria-label'),
      })),
      buttons: [...d.querySelectorAll('button')].map((b) => ({
        testid: b.getAttribute('data-testid'),
        text: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40),
      })).slice(0, 40),
    };
  });
  log(`\n== ${tag} ==\n`, JSON.stringify(info, null, 1));
  return info;
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(1000);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(3200);
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await wait(1200);
  log('timeline ok');

  await page.getByTestId('plan-subtab-split').click();
  await wait(1000);
  log('split tab ok');

  // 참여자 추가
  await page.getByTestId('split-member-add').click();
  await wait(600);
  await dumpDialog('member add sheet');
  const nameInput = page.locator('[role="dialog"] input').first();
  await nameInput.fill('지민');
  await page.getByTestId('split-member-add-save').click().catch(async () => {
    await page.getByRole('button', { name: /추가|저장/ }).last().click();
  });
  await wait(1200);
  log('added member1');

  await page.getByTestId('split-member-add').click();
  await wait(500);
  await page.locator('[role="dialog"] input').first().fill('태호');
  await page.getByTestId('split-member-add-save').click().catch(async () => {
    await page.getByRole('button', { name: /추가|저장/ }).last().click();
  });
  await wait(1200);
  log('added member2');

  // 지출 추가
  await page.getByRole('button', { name: /지출 추가/ }).first().click();
  await wait(800);
  await dumpDialog('expense sheet');

  await page.screenshot({ path: path.join(OUT, '_tmp', 'explore-expense-sheet.png') });
  await context.storageState({ path: path.join(OUT, '_tmp', 'guest-state.json') });
  const state = await context.storageState();
  const auth = state.origins.flatMap((o) => o.localStorage.filter((l) => l.name.includes('auth-token'))).map((l) => l.name);
  log('auth keys', auth);
} catch (e) {
  log('ERROR', String(e).slice(0, 500));
  await page.screenshot({ path: path.join(OUT, '_tmp', 'explore-error.png') });
}
await browser.close();
