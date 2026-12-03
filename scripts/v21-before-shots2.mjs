/** v21 감사용 추가 캡처 — 코스 퍼가기 화면, 데이터 있는 준비물/정산, 장소 저장 직후 동작 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan';
const PREFIX = process.env.SHOT_PREFIX || 'v21_before';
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
await page.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan:tour:v20', 'done');
  } catch {
    /* ignore */
  }
});
const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_${name}.png`) }).catch(() => undefined);
  console.log(`shot ${name}`);
};
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  const stamp = String(Date.now()).slice(-5);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`감사${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`au${stamp}`).catch(() => undefined);
    await page.waitForTimeout(500);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(5000);
  }
  await page.waitForTimeout(2000);

  // 코스 퍼가기
  await page.getByRole('button', { name: /코스 ?퍼가기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2800);
  await shot('11_explore');
  await page.getByRole('button', { name: /뒤로/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1600);

  // 성수동 일정 — 준비물/정산 데이터 있는 화면
  await page.locator('main').getByText(/성수동/).first().click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await shot('13_checklist_filled');
  await page.getByTestId('plan-subtab-split').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('14_split_filled');

  // 장소 추가 → 저장 직후 동작(연속 추가 전 상태)
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('timeline-add-place').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.locator('input[placeholder*="장소명"]').first().fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(9000);
  await shot('06_place_search');
  const row = page.getByTestId('place-remote-result').first();
  if (await row.count()) {
    await row.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    await shot('15_place_picked');
    const saveBtn = page.getByRole('button', { name: /이 장소 추가/ }).first();
    if (await saveBtn.count()) {
      await saveBtn.click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      const toast = await page.locator('[role="status"], .toast').first().innerText().catch(() => '');
      const open = await page.getByRole('dialog').count();
      console.log(`저장 직후: 시트열림=${open} 토스트="${toast.replace(/\s+/g, ' ').slice(0, 80)}"`);
      await shot('16_after_save');
    }
  }
} catch (error) {
  console.log('ERR', error instanceof Error ? error.message.split('\n')[0] : error);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error2.png`) }).catch(() => undefined);
} finally {
  try {
    const env = {};
    for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
    const token = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          if (v.access_token) return v.access_token;
        } catch {
          /* ignore */
        }
      }
      return '';
    });
    if (token) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log(`게스트 계정 삭제: HTTP ${res.status}`);
    }
  } catch (error) {
    console.log('게스트 삭제 실패', error instanceof Error ? error.message.split('\n')[0] : error);
  }
  await browser.close();
}
