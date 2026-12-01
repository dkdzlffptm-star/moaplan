/**
 * v12 해외 한국어 검색 집중 점검 (로컬/라이브). 임시 게스트 1개를 만들고 끝나면 삭제한다.
 *   BASE=http://127.0.0.1:4173 node scripts/_v12-search-check.mjs
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/_v12-search-check.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');
const STAMP = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NAME = `v12검색${STAMP}`;
const HANDLE = `v12src${STAMP}`;
const OUT = path.join(ROOT, 'v12-search');
mkdirSync(OUT, { recursive: true });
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
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const token = () => page.evaluate(() => {
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (!k || !k.includes('auth-token')) continue;
    try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.access_token) return v.access_token; } catch {}
  }
  return '';
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2300);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2300);
  }
  await page.getByTestId('profile-name').fill(NAME);
  await page.getByTestId('profile-handle').fill(HANDLE);
  await page.waitForTimeout(1400);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4200);

  await page.getByText(/오사카/).first().click();
  await page.waitForTimeout(3200);

  const openPicker = async () => {
    const empty = page.getByTestId('map-add-place-empty');
    if (await empty.count()) await empty.first().click({ timeout: 10000 }).catch(() => undefined);
    else await page.getByTestId('map-add-place').first().click({ timeout: 10000 }).catch(() => undefined);
    await page.getByTestId('map-picker').waitFor({ timeout: 15000 }).catch(() => undefined);
  };

  const cases = [
    { query: '이치란 도톤보리', expect: /이치란|ichiran/i, shot: 'ichiran' },
    { query: '도쿄 시부야 스카이', expect: /시부야 스카이|shibuya sky/i, shot: 'shibuya' },
    { query: '우메다 스카이 빌딩', expect: /우메다 스카이|umeda sky/i, shot: 'umeda' },
  ];
  for (const c of cases) {
    await openPicker();
    const search = page.getByTestId('map-picker-search');
    if (!(await search.count())) { record(`검색 "${c.query}"`, false, '검색창 없음'); continue; }
    await search.fill(c.query);
    const started = Date.now();
    let texts = [];
    for (let i = 0; i < 34; i += 1) {
      await page.waitForTimeout(500);
      texts = await page.getByTestId('map-picker-result').allInnerTexts();
      if (texts.length > 0) break;
    }
    const elapsed = ((Date.now() - started) / 1000).toFixed(1);
    const first = (texts[0] ?? '').replace(/\s+/g, ' ').slice(0, 90);
    record(
      `해외 한국어 검색 "${c.query}"`,
      texts.length > 0 && c.expect.test(texts[0] ?? ''),
      `${texts.length}건 · ${elapsed}s · 1위 ${first}`,
    );
    // 참고: Photon 단독 결과의 정확도(사용자가 보는 1위와 별개)
    const photonRows = texts.filter((t) => /Photon/.test(t));
    if (photonRows.length > 0) {
      console.log(`  · Photon 1위(참고) "${c.query}" — ${photonRows[0].replace(/\s+/g, ' ').slice(0, 70)}`);
    }
    await page.screenshot({ path: path.join(OUT, `search_${c.shot}.png`) });
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(600);
  }

  console.log(`\n=== v12 검색 점검 (${BASE}) === 통과 ${results.filter((r) => r.ok).length} / ${results.length} · pageerror ${errors.length}`);
} finally {
  try {
    const access = await token();
    if (access) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup', NAME, res.status);
    }
  } catch (e) { console.log('cleanup failed', String(e)); }
  await browser.close();
}
