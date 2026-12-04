/**
 * v22.0 라이브 화면 캡처 — 제미나이 검증용.
 *   node scripts/v220-capture.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 */
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const NAME = `캡처${stamp}`;
const HANDLE = `cp${stamp}`;
const shots = [];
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
  const file = path.join(ROOT, `v220_live_${name}.png`);
  await page.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  console.log('SHOT', file);
};
const close = async () => {
  for (let i = 0; i < 4; i += 1) {
    if ((await page.getByRole('dialog').count()) === 0) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    const deadline = Date.now() + 35000;
    let done = false;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(NAME);
        await page.getByTestId('profile-handle').fill(HANDLE);
        await page.waitForTimeout(1700);
        await page.getByTestId('profile-save').click().catch(() => undefined);
        await page.waitForTimeout(3200);
        done = true;
        break;
      }
      if (await page.getByTestId('home-new-plan').count()) { done = true; break; }
      await page.waitForTimeout(1000);
    }
    if (done) break;
  }
  await page.waitForTimeout(2000);
  await shot('01_home');

  // 샘플 일정 → 카드 ⋯ 메뉴
  const hero = page.getByTestId('home-hero');
  if (await hero.count()) await hero.click({ timeout: 20000 });
  else await page.locator('main button.list-card').first().click({ timeout: 20000 });
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await page.waitForTimeout(1200);
  await page.waitForTimeout(2400);
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(600);
  }
  await shot('02_timeline');

  if ((await page.getByTestId('item-more').count()) > 0) {
    await page.getByTestId('item-more').first().click({ timeout: 10000 });
    await page.waitForTimeout(600);
    await shot('03_card_more');
    // 코멘트를 하나 남겨 배지가 보이는 상태를 만든다.
    await page.getByTestId('item-more-actions').getByTestId('item-comment').first().click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(900);
    if (await page.getByTestId('comment-input').count()) {
      await page.getByTestId('comment-input').fill('여기 꼭 가보고 싶어요!');
      await page.getByTestId('comment-send').click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(1400);
      await shot('04_comment_sheet');
    }
    await close();
    await page.waitForTimeout(700);
    await shot('05_card_comment_badge');
  }

  await page.getByTestId('plan-tools').click({ timeout: 15000 });
  await page.waitForTimeout(900);
  await shot('06_tools');
  await close();

  await page.getByTestId('plan-share').click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await shot('07_share_sheet');
  await page.getByTestId('share-scope-toggle').click({ timeout: 10000 });
  await page.waitForTimeout(700);
  await shot('08_share_scope');
  const shareSwitch = page.getByRole('switch', { name: /공유 링크 열어 두기/ });
  if (await shareSwitch.count()) {
    await shareSwitch.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1100);
    await shot('08b_share_off');
    if (await page.getByTestId('share-link-on').count()) {
      await page.getByTestId('share-link-on').click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(900);
    }
  }
  await close();

  // 빈 일정 첫 화면 (AI 10초 코스)
  await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await page.getByTestId('home-new-plan').click({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-manual').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  if (await page.locator('#plan-title').count()) await page.locator('#plan-title').fill(`빈 일정 ${stamp}`);
  await page.getByTestId('newplan-submit').click({ timeout: 12000 });
  const dl = Date.now() + 45000;
  while (Date.now() < dl && !/#\/plan\//.test(page.url())) await page.waitForTimeout(1200);
  await page.waitForTimeout(2200);
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(600);
  }
  await shot('09_empty_day');

  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  await shot('10_settings');
  await page.getByTestId('me-advanced-toggle').click({ timeout: 12000 });
  await page.waitForTimeout(700);
  await shot('11_settings_advanced');

  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await shot('12_stash');
  if (await page.getByTestId('stash-course-import').count()) {
    await page.getByTestId('stash-course-import').click({ timeout: 12000 });
    await page.waitForTimeout(1400);
    await shot('13_stash_import');
    await close();
  }

  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await shot('14_explore');
} catch (error) {
  console.log('CAPTURE ERROR', String(error).slice(0, 400));
  await shot('99_error');
} finally {
  // 계정 정리
  try {
    const env = Object.fromEntries(
      (await import('node:fs')).readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const token = await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (t) return t;
        } catch { /* ignore */ }
      }
      return null;
    });
    if (token && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup', NAME, res.status);
    }
  } catch (error) {
    console.log('cleanup failed', String(error));
  }
  await browser.close();
}
