/**
 * v9.5 화면 캡처용 (일회성): 라이브에서 새 공유 시트(이름 수동 입력 제거) + 게스트 닉네임 참여 화면을 찍는다.
 */
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const envRaw = await readFile(path.join(ROOT, '.env'), 'utf8').catch(() => '');
const env = {};
for (const line of envRaw.split('\n')) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const tokens = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const newContext = async (width = 390) =>
  browser.newContext({
    viewport: { width, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

const waitText = async (page, text, timeout = 30000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout }).catch(() => undefined);
};

const tokenOf = (page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (value.access_token) return value.access_token;
      } catch {
        /* noop */
      }
    }
    return '';
  });

const setupProfile = async (page, tag) => {
  const input = page.getByTestId('profile-name');
  const shown = await input.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (!shown) return;
  const suffix = String(Date.now()).slice(-6);
  await input.fill(`점검${tag}${suffix}`);
  await page.getByTestId('profile-handle').fill(`qa${tag.toLowerCase()}${suffix}`);
  await page.waitForTimeout(1100);
  await page.getByTestId('profile-save').click();
  await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
};

const ctxA = await newContext(390);
const pageA = await ctxA.newPage();
await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await pageA.getByRole('button', { name: /로그인 없이 둘러보기/ }).click({ timeout: 25000 });
await waitText(pageA, 'AI 10초 코스 생성');
await setupProfile(pageA, 'SHOT');
const tokenA = await tokenOf(pageA);
if (tokenA) tokens.push(tokenA);
await pageA.waitForTimeout(1500);

// 첫 샘플 일정 열기
await pageA.getByText('성수동', { exact: false }).first().click();
await pageA.waitForTimeout(2500);
await pageA.getByRole('button', { name: '공유', exact: true }).first().click();
await pageA.getByTestId('share-link-panel').waitFor({ timeout: 15000 });
await pageA.waitForTimeout(800);
await pageA.screenshot({ path: 'v95_share_sheet_390.png' });
const panel = pageA.getByTestId('share-link-panel');
await panel.scrollIntoViewIfNeeded().catch(() => undefined);
await pageA.waitForTimeout(400);
await pageA.screenshot({ path: 'v95_share_sheet_link.png' });
await panel.screenshot({ path: 'v95_share_panel.png' }).catch(() => undefined);
const link = (await pageA.getByTestId('share-link-text').innerText()).trim();
console.log('share link:', link);

// 360px 폭에서도 확인
await pageA.setViewportSize({ width: 360, height: 800 });
await pageA.waitForTimeout(800);
await pageA.screenshot({ path: 'v95_share_sheet_360.png' });
await pageA.setViewportSize({ width: 390, height: 844 });
await pageA.keyboard.press('Escape');
await pageA.waitForTimeout(500);

// 게스트: 링크로 처음 방문
const ctxB = await newContext(390);
const pageB = await ctxB.newPage();
await pageB.goto(link, { waitUntil: 'domcontentloaded' });
await waitText(pageB, '링크로 받은 일정', 25000);
await pageB.waitForTimeout(2000);
await pageB.getByTestId('share-nickname').scrollIntoViewIfNeeded().catch(() => undefined);
await pageB.screenshot({ path: 'v95_guest_join_first.png' });
await pageB.getByTestId('share-nickname').fill('여행친구');
await pageB.waitForTimeout(900);
await pageB.screenshot({ path: 'v95_guest_join_filled.png' });
await pageB.getByTestId('share-accept-cta').click();
await pageB.waitForTimeout(6000);
await pageB.screenshot({ path: 'v95_guest_joined.png' });
const tokenB = await tokenOf(pageB);
if (tokenB) tokens.push(tokenB);

// 정리: 만든 테스트 계정 삭제
for (const token of tokens) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => null);
  console.log('cleanup', res?.status);
}
await browser.close();
