/**
 * v23.17 라이브 대표 스크린샷(390×844) — 설정의 버전 표기, 홈, 일정 화면.
 * 게스트 1개 생성 → 화면 캡처 → delete_my_account 204 로 정리한다.
 *   node scripts/v2317-shots.mjs
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SHOT = path.join(ROOT, 'qa-results');
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();

function readEnv(file) {
  try {
    return Object.fromEntries(
      readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch { return {}; }
}
const ENV = readEnv(path.join(ROOT, '.env'));

async function accessToken(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token;
        if (t) return t;
      } catch { /* ignore */ }
    }
    return null;
  });
}

const out = [];
const rec = (name, ok, detail = '') => {
  out.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch { /* ignore */ }
});
const page = await context.newPage();
page.on('dialog', (d) => d.accept().catch(() => undefined));
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3000);
  await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
  for (let i = 0; i < 4; i += 1) {
    if (await count(page, 'profile-save')) { await page.getByTestId('profile-save').click({ timeout: 4000 }).catch(() => undefined); await wait(page, 800); continue; }
    if (await page.getByTestId('tour-skip').count()) { await page.getByTestId('tour-skip').first().click({ force: true, timeout: 3000 }).catch(() => undefined); await wait(page, 500); continue; }
    break;
  }
  await wait(page, 1200);
  await page.screenshot({ path: path.join(SHOT, 'v2317_01_home_live_390x844.png') });
  rec('홈 화면 캡처', true);

  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2200);
  // 버전 줄은 '고급'을 펼쳐야 보인다.
  await page.getByText('고급', { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(page, 900);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await wait(page, 900);
  await page.screenshot({ path: path.join(SHOT, 'v2317_02_settings_version_390x844.png') });
  const versionText = await page.getByText(/0\.8\.\d+ \(v23\.\d+\)/).first().textContent().catch(() => '');
  rec('설정 버전 표기', /0\.8\.17/.test(versionText ?? ''), versionText ?? '');

  // 일정 화면 — 첫 일정 열기
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2000);
  const card = page.getByTestId('plan-card').first();
  if (await card.count()) {
    await card.click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 2500);
    await page.screenshot({ path: path.join(SHOT, 'v2317_03_plan_live_390x844.png') });
    rec('일정 화면 캡처', true, page.url());
  } else {
    rec('일정 화면 캡처', false, 'plan-card 없음');
  }

  const token = await accessToken(page);
  const res = await fetch(`${ENV.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: ENV.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  rec('게스트 삭제(204)', res.status === 204, String(res.status));
} finally {
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
writeFileSync(path.join(SHOT, 'v2317-shots.json'), JSON.stringify({ total: out.length, passed: out.filter((r) => r.ok).length, results: out }, null, 1));
console.log(`\n${out.filter((r) => r.ok).length}/${out.length} 통과`);
