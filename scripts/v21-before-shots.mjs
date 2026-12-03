/**
 * v21(0.6.0) 2차 업그레이드 '전' 화면 캡처 — 라이브 390×844
 *
 * 제미나이 전체 여정 감사에 넘길 스크린샷 10종:
 *  홈 / 새 일정 만들기 / 빈 일정 / 장소 추가 시트 / 준비물 / N빵 정산 / 포토북 /
 *  공동보관함 / 코스 퍼가기 / 마이(설정)
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v21-before-shots.mjs
 */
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
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan:tour:v20', 'done');
  } catch {
    /* ignore */
  }
});
const out = [];
const shot = async (name) => {
  const file = path.join(ROOT, `${PREFIX}_${name}.png`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  out.push(file);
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
  await page.waitForTimeout(2500);
  await shot('01_home');

  // 새 일정 만들기 시트
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await shot('02_newplan_pick');
  await page.getByText('직접 만들기').first().click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  await shot('03_newplan_form');
  await page.locator('#plan-title').fill('감사용 빈 일정').catch(() => undefined);
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '일정 만들기' }).last().click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(3200);
  await shot('04_empty_plan');

  // 장소 추가 시트
  await page.getByTestId('timeline-add-place').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('05_place_sheet');
  await page.locator('input[placeholder*="장소명"]').first().fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(9000);
  await shot('06_place_search');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 준비물 · 정산 · 포토북 (빈 일정)
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  await shot('07_checklist_empty');
  await page.getByTestId('plan-subtab-split').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('08_split_empty');
  await page.getByTestId('plan-subtab-photobook').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('09_photobook_empty');

  // 공동보관함
  await page.getByRole('button', { name: /뒤로/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  const nav = page.locator('nav').filter({ hasText: /보관함|홈|설정/ }).first();
  await nav.getByText(/보관함/).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2400);
  await shot('10_stash');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /뒤로/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1600);

  // 코스 퍼가기 (둘러보기)
  await nav.getByText(/둘러보기|탐색/).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2600);
  await shot('11_explore');
  await page.getByRole('button', { name: /뒤로/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1500);

  // 마이(설정)
  await page.getByRole('button', { name: /설정/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot('12_settings');
} catch (error) {
  console.log('ERR', error instanceof Error ? error.message.split('\n')[0] : error);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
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
  console.log(`\n${out.length}장 캡처 · 콘솔에러 ${errors.length}`);
  if (errors.length) console.log([...new Set(errors)].slice(0, 4).join('\n'));
}
