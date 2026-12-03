/**
 * v19 사용편의성 점검용 대표 화면 캡처 (390×844, 한 손 모바일)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v19-shots.mjs
 * 라이브에서 실행하면 게스트 계정이 생기므로 끝에 delete_my_account 로 지운다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const PREFIX = process.env.PREFIX || 'v19_live';
const STAMP = Date.now().toString().slice(-6);
const only = process.argv[2] || '';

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
const shot = async (name) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(700);
  const file = path.join(ROOT, `${PREFIX}_${name}.png`);
  await page.screenshot({ path: file, timeout: 25000 });
  console.log('shot', file);
};
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2200);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`UX점검${STAMP}`);
  await page.getByTestId('profile-handle').fill(`ux${STAMP}`);
  await page.waitForTimeout(900);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(5000);
  await shot('01_home_top');
  await page.mouse.wheel(0, 900);
  await shot('02_home_list');
  await page.mouse.wheel(0, -900);

  // 해외(오사카) 일정
  await page.locator('main').getByText(/오사카/).first().click({ timeout: 20000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(4200);
  await shot('03_plan_top');
  await page.mouse.wheel(0, 1000);
  await shot('04_timeline');
  await page.mouse.wheel(0, 1600);
  await shot('05_timeline_lower');

  // 장소 카드 → 상세 시트
  const card = page.locator('[data-testid="item-more"]').first();
  if (await card.count()) {
    await card.click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot('06_item_more');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
  }

  // 장소 추가 시트
  await page.getByTestId('timeline-add-place').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  await shot('07_add_place');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 메모 추가 시트
  await page.getByTestId('timeline-add-memo').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('08_add_memo');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 준비물
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot('09_checklist');
  // N빵
  await page.getByTestId('plan-subtab-split').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot('10_split');
  await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
  await shot('11_add_expense');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  // 영수증
  await page.getByRole('button', { name: /영수증/ }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
  await shot('12_receipt');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  // 포토북
  await page.getByTestId('plan-subtab-photobook').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot('13_photobook');
  // 타임라인 복귀 → 전체표
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByTestId('plan-tab-all').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  await shot('14_overview');
  // 공유 시트
  await page.getByRole('button', { name: /공유/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot('15_share_sheet');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 홈·보관함·탐색·설정
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  for (const [route, name] of [['stash', '16_stash'], ['explore', '17_explore'], ['me', '18_settings']]) {
    await page.goto(`${BASE}/#/${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3400);
    await shot(name);
  }
  console.log('BODY', (await body()).slice(0, 200));
} catch (error) {
  console.error('FAILED', error instanceof Error ? error.message.split('\n')[0] : error);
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
        } catch { /* ignore */ }
      }
      return '';
    });
    if (token && !only) {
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
