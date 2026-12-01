/**
 * v12 무료/유료 계정 분리 E2E — 무료 계정과 PRO 계정을 각각 만들어 화면 상태를 확인하고 둘 다 삭제한다.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/_v12-dual-check.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const contexts = [];

async function makeAccount(tag) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'ko-KR', timezoneId: 'Asia/Seoul',
  });
  contexts.push(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2300);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2300);
  }
  const name = `v12${tag}${STAMP}`;
  await page.getByTestId('profile-name').fill(name);
  await page.getByTestId('profile-handle').fill(`v12${tag.toLowerCase()}${STAMP}`);
  await page.waitForTimeout(1400);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4200);
  const token = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.includes('auth-token')) continue;
      try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.access_token) return v.access_token; } catch {}
    }
    return '';
  });
  return { context, page, name, token, errors };
}

const cleanup = async (acc) => {
  try {
    if (acc.token) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${acc.token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup', acc.name, res.status);
    }
  } catch (e) { console.log('cleanup failed', acc.name, String(e)); }
};

const free = await makeAccount('Free');
const pro = await makeAccount('Pro');
try {
  // ── 무료 계정 ────────────────────────────────────────────────
  await free.page.getByText(/성수동 실내 데이트/).first().click();
  await free.page.waitForTimeout(3200);
  record('FREE · 일정 진입', (await free.page.locator('body').innerText()).includes('요약 PDF'));
  await free.page.getByTestId('plan-subtab-photobook').click();
  await free.page.waitForTimeout(1000);
  const freePb = (await free.page.locator('body').innerText()).replace(/\s+/g, ' ');
  record('FREE · 포토북 무료 한도 안내', freePb.includes('무료로 일정당 30장까지'));
  record('FREE · PRO 무제한 배지 없음', !freePb.includes('PRO 무제한 · 고화질'));
  await free.page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await free.page.waitForTimeout(2300);
  record('FREE · PRO 상태 카드 없음', (await free.page.getByTestId('me-pro-status').count()) === 0);
  record('FREE · 게스트 저장 경고', (await free.page.locator('body').innerText()).includes('이 기기에만 저장'));
  await free.page.getByRole('button', { name: /PRO/ }).first().click().catch(() => undefined);
  await free.page.waitForTimeout(800);
  record('FREE · PRO 모달 체험 CTA', (await free.page.getByRole('button', { name: /베타 PRO 체험 켜기/ }).count()) > 0);
  await free.page.keyboard.press('Escape');

  // ── PRO 계정 ────────────────────────────────────────────────
  await pro.page.getByRole('button', { name: /PRO/ }).first().click();
  await pro.page.waitForTimeout(800);
  await pro.page.getByRole('button', { name: /베타 PRO 체험 켜기/ }).click();
  await pro.page.waitForTimeout(1200);
  await pro.page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await pro.page.waitForTimeout(2300);
  const proMe = (await pro.page.locator('body').innerText()).replace(/\s+/g, ' ');
  record('PRO · 마이 PRO 상태 카드', (await pro.page.getByTestId('me-pro-status').count()) > 0);
  record('PRO · 결제 없음·종료 예정 안내', proMe.includes('결제 없음') && proMe.includes('체험 종료 예정'));
  record('PRO · 체험 끄기 버튼', proMe.includes('베타 체험 끄기'));
  await pro.page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await pro.page.waitForTimeout(2500);
  const seed = pro.page.getByText(/성수동 실내 데이트/).first();
  await seed.waitFor({ timeout: 20000 }).catch(() => undefined);
  if (await seed.count()) await seed.click();
  await pro.page.waitForTimeout(3500);
  await pro.page.getByTestId('plan-subtab-photobook').click();
  await pro.page.waitForTimeout(1000);
  const proPb = (await pro.page.locator('body').innerText()).replace(/\s+/g, ' ');
  record('PRO · 포토북 무제한·고화질 배지', proPb.includes('PRO 무제한 · 고화질'));
  record('PRO · 빈 포토북 안내(무제한·고화질)', proPb.includes('PRO: 장수 제한 없이 고화질'));
} finally {
  await cleanup(free);
  await cleanup(pro);
  const errs = [...free.errors, ...pro.errors];
  console.log(`\n=== v12 무료/PRO 분리 점검 === 통과 ${results.filter((r) => r.ok).length} / ${results.length} · pageerror ${errs.length}`);
  await browser.close();
}
