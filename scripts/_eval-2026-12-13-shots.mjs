/**
 * 2026-12-13 제3자 AI 평가용 라이브 화면 390×844 — 게스트 1명 생성, 끝나면 삭제.
 *   node scripts/_eval-2026-12-13-shots.mjs
 * 산출물: qa-results/eval-2026-12-13/*.png · shots.json
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'https://dkdzlffptm-star.github.io/moaplan/';
const OUT = path.join(ROOT, 'qa-results', 'eval-2026-12-13');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const env = Object.fromEntries(
  readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);
const summary = {};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mk = () =>
  browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  });
const context = await mk();
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
page.on('dialog', (d) => d.accept().catch(() => undefined));
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(400);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log('shot', name);
};
const tokenOf = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch {
        /* ignore */
      }
    }
    return null;
  });

let token = null;
try {
  // ① 첫 진입(로그인·둘러보기) 화면
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await wait(1200);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().waitFor({ timeout: 20000 });
  await shot('01-first-entry');
  summary.firstEntry = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(4200);
  token = await tokenOf();
  for (let i = 0; i < 8 && (await page.getByRole('button', { name: /D-\d+/ }).count()) === 0; i += 1) await wait(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('02-home');
  summary.home = {
    cards: await page.getByRole('button', { name: /D-\d+/ }).count(),
    text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 320),
  };

  // ② 여행 타임라인
  const osaka = page.getByRole('button', { name: /오사카 2박 3일/ }).first();
  if (await osaka.count()) await osaka.click();
  else await page.getByRole('button', { name: /D-\d+/ }).first().click();
  await page.waitForURL(/#\/plan\//, { timeout: 20000 });
  await wait(3600);
  await page.getByTestId('timeline-edit-toggle').first().waitFor({ timeout: 30000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('03-timeline-top');

  // ②-2 지도(이동 동선)가 보이는 위치
  const mapLabel = page.getByText(/이동 동선 지도/).first();
  if (await mapLabel.count()) {
    await mapLabel.scrollIntoViewIfNeeded().catch(() => undefined);
  } else {
    await page.evaluate(() => window.scrollBy(0, 900));
  }
  await wait(1800);
  await shot('04-timeline-map');
  summary.mapShown = await page.getByText(/이동 동선 지도/).count();

  // ③ 장소 검색 시트
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(500);
  if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').first().click();
  else await page.getByTestId('timeline-add-first').first().click();
  await wait(1400);
  if (await page.getByTestId('nickname-later').count()) {
    await page.getByTestId('nickname-later').click();
    await wait(1400);
  }
  const dialog = page.getByRole('dialog').last();
  const input = dialog.locator('input.input').first();
  await input.fill('도톤보리 타코야키');
  await wait(4200);
  await shot('05-place-search');
  summary.searchResults = await page
    .locator('[data-testid="place-remote-result"]')
    .count()
    .catch(() => 0);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(1200);
  if (await page.getByRole('dialog').count()) {
    await page.mouse.click(195, 30).catch(() => undefined);
    await wait(800);
  }

  // ④ N빵 정산 — 동행 1명 추가 + 지출 2건(원화·엔화)으로 실제 정산 화면
  await page.getByTestId('plan-subtab-split').click({ timeout: 12000 });
  await wait(1400);
  if (await page.getByTestId('split-member-add').count()) {
    await page.getByTestId('split-member-add').click();
    await wait(800);
    await page.getByTestId('split-member-name').fill('지민');
    await page.getByTestId('split-member-add-save').click();
    await wait(1400);
  }
  const addExpense = async (title, amount, jpy) => {
    const opener = page.getByTestId('split-empty-add');
    if (await opener.count()) await opener.click();
    else await page.getByRole('button').filter({ hasText: '지출 추가' }).last().click();
    await wait(1200);
    await page.locator('#exp-title').fill(title);
    if (jpy) await page.getByTestId('exp-currency-JPY').click();
    await wait(300);
    await page.getByTestId('exp-amount').fill(String(amount));
    await wait(300);
    await page.getByRole('button', { name: /저장하고 정산하기/ }).click();
    await wait(1800);
  };
  await addExpense('구로몬 시장 먹거리 투어', 22000, false);
  await addExpense('도톤보리 타코야키', 12000, true);
  await wait(800);
  await shot('06-split');
  summary.splitText = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 320);

  // ④-2 팀 패스(마이 → 모아플랜 팀 패스)
  await page.goto(`${BASE}#/me`, { waitUntil: 'networkidle' });
  await wait(1800);
  const passRow = page.getByText('모아플랜 팀 패스', { exact: false }).first();
  if (await passRow.count()) await passRow.click();
  await wait(1200);
  await shot('07-team-pass');
  summary.passText = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400);
} catch (error) {
  summary.error = String(error?.stack ?? error).slice(0, 600);
  await page.screenshot({ path: path.join(OUT, `99-error-${Date.now()}.png`) }).catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary, null, 1));
  if (token) {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    console.log('guest delete', res?.status);
  }
  await browser.close();
}
