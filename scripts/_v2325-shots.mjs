/** v23.25 라이브 대표 화면 4장(390×844) — 게스트 1명, 끝나면 삭제. */
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'https://dkdzlffptm-star.github.io/moaplan/';
const OUT = path.join(ROOT, 'qa-results', 'v2325', 'shots');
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
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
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
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await wait(800);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(3200);
  token = await tokenOf();
  await shot('v2325_01_home');

  // AI 코스로 실제 일정 만들기
  await page.getByText('AI 10초 코스').first().click();
  await wait(900);
  await page.getByPlaceholder(/오사카|예\)/).first().fill('오사카 2박 3일 먹방 여행').catch(async () => {
    await page.locator('textarea, input').first().fill('오사카 2박 3일 먹방 여행');
  });
  await page.getByTestId('ai-run').click();
  await page.getByTestId('ai-apply').waitFor({ timeout: 90000 });
  await wait(600);
  await shot('v2325_00_ai_preview');
  await page.getByTestId('ai-apply').click();
  await page.waitForURL(/#\/plan\//, { timeout: 60000 });
  // 위치를 찾는 동안 시트가 떠 있다 — 사라질 때까지 기다린다(최대 40초).
  await page.getByText(/위치 찾는 중|담는 중/).first().waitFor({ state: 'hidden', timeout: 40000 }).catch(() => undefined);
  await wait(2500);
  await page.getByTestId('timeline-edit-toggle').first().waitFor({ timeout: 30000 });
  await wait(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  const d3 = await page.locator('[data-day="3"]').first().boundingBox().catch(() => null);
  console.log('day3 box', d3 ? { x: Math.round(d3.x), w: Math.round(d3.width), right: Math.round(d3.x + d3.width) } : null);
  await shot('v2325_02_timeline');

  // 편집 모드
  await page.getByTestId('timeline-edit-toggle').click();
  await wait(500);
  await shot('v2325_02b_timeline_edit');
  await page.getByTestId('timeline-edit-toggle').click();
  await wait(300);

  // 장소 검색 (게스트라 처음엔 닉네임 한 칸이 먼저 뜬다 → '그대로' 후 검색)
  await page.getByTestId('timeline-add-place').first().click();
  await wait(900);
  if (await page.getByTestId('nickname-later').count()) {
    await page.getByTestId('nickname-later').click();
    await wait(1200);
  }
  const dialog = page.getByRole('dialog').filter({ hasText: '장소 추가' }).last();
  await dialog.locator('input.input').first().fill('우메다');
  await wait(2800);
  await shot('v2325_03_place_search');
  const planUrl = page.url();
  await page.reload({ waitUntil: 'networkidle' });
  await wait(2500);

  // 준비물
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 12000 });
  await wait(900);
  await shot('v2325_03b_checklist');
  await page.getByTestId('plan-subtab-timeline').click();
  await wait(500);

  // 팀 패스
  await page.goto(`${BASE}#/me`, { waitUntil: 'networkidle' });
  await wait(1200);
  await page.getByText('모아플랜 팀 패스', { exact: false }).first().click();
  await wait(800);
  await shot('v2325_04_team_pass');
} catch (error) {
  console.log('error', String(error).slice(0, 300));
} finally {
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
