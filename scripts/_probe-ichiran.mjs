/**
 * '이치란 라멘' 해외 검색 결과 순서를 그대로 덤프한다(전후 비교용).
 *   node scripts/_probe-ichiran.mjs --base=https://dkdzlffptm-star.github.io/moaplan/ --out=ichiran_before.json
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4197').replace(/\/$/, '');
const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT = outArg ? outArg.slice('--out='.length) : 'ichiran_probe.json';
const stamp = Date.now().toString().slice(-6);

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4197, strictPort: true }, logLevel: 'error' });
}
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
page.on('console', (m) => {
  if (/\[overseas/.test(m.text())) console.log('DBG', m.text().slice(0, 300));
});
const out = { base: BASE, at: new Date().toISOString(), searches: {} };

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    let done = false;
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(`탐색${stamp}`);
        await page.getByTestId('profile-handle').fill(`p${stamp}`);
        await page.waitForTimeout(1500);
        await page.getByTestId('profile-save').click().catch(() => undefined);
        await page.waitForTimeout(2800);
        done = true;
        break;
      }
      if (await page.getByTestId('home-new-plan').count()) {
        done = true;
        break;
      }
      await page.waitForTimeout(1200);
    }
    if (done) break;
  }
  await page.getByTestId('home-new-plan').click({ timeout: 25000 });
  await page.waitForTimeout(900);
  await page.getByTestId('newplan-manual').click({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 15000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-dest-osaka').click({ timeout: 15000 });
  await page.waitForTimeout(900);
  await page.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await page.waitForTimeout(1500);
  await page.waitForTimeout(2500);
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(800);
  }

  for (const query of (process.env.QUERIES ? process.env.QUERIES.split(',') : ['이치란 라멘', '이치란'])) {
    await page.getByTestId('timeline-add-place').click({ timeout: 20000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    const search = page.getByPlaceholder(/장소명, 지역으로 검색/);
    await search.waitFor({ timeout: 15000 });
    await search.fill(query);
    await page.waitForTimeout(12000);
    const rows = await page.getByTestId('place-remote-result').evaluateAll((els) =>
      els.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
    out.searches[query] = rows;
    console.log(`\n== "${query}" (${rows.length})`);
    rows.slice(0, 12).forEach((row, i) => console.log(`${i + 1}. ${row.slice(0, 120)}`));
    await page.screenshot({ path: `${ROOT}/ichiran_${query.replace(/\s+/g, '_')}_${LIVE ? 'live' : 'local'}.png` }).catch(() => undefined);
    // 시트 닫기
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(700);
    if (await page.getByTestId('leave-confirm').count()) {
      await page.getByTestId('leave-confirm').click({ timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(600);
    }
    for (let i = 0; i < 3; i += 1) {
      if ((await page.getByRole('dialog').count()) === 0) break;
      await page.keyboard.press('Escape').catch(() => undefined);
      await page.waitForTimeout(500);
    }
  }
} catch (error) {
  out.error = String(error && error.message ? error.message : error);
  console.error('중단', out.error);
} finally {
  writeFileSync(`${ROOT}/${OUT}`, JSON.stringify(out, null, 1));
  await browser.close();
  if (server) server.close();
}
