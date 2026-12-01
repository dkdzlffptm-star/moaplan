/**
 * v12 포토북 앨범 PDF/ZIP 실제 동작 확인 (PRO). 임시 게스트 1개를 만들고 끝나면 삭제한다.
 *   BASE=http://127.0.0.1:4173 node scripts/_v12-album-check.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');
const STAMP = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NAME = `v12앨범${STAMP}`;
const HANDLE = `v12alb${STAMP}`;
const OUT = path.join(ROOT, 'v12-shots');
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
  locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true,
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
  await page.waitForTimeout(2200);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2200);
  }
  await page.getByTestId('profile-name').fill(NAME);
  await page.getByTestId('profile-handle').fill(HANDLE);
  await page.waitForTimeout(1400);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4000);

  await page.getByText(/성수동 실내 데이트/).first().click();
  await page.waitForTimeout(3200);
  await page.getByTestId('plan-subtab-photobook').click();
  await page.waitForTimeout(900);

  // 사진 1장(샘플) 올리기
  await page.getByRole('button', { name: /사진 올리기|첫 사진 올리기/ }).first().click();
  await page.getByRole('button', { name: /샘플 추억 카드로 테스트/ }).click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /공용 포토북에 올리기/ }).click();
  await page.waitForTimeout(2200);
  record('샘플 사진 업로드', (await page.locator('img[alt]').count()) > 0);

  // 무료 상태에서 내보내기 → 페이월
  await page.getByRole('button', { name: /포토북 앨범 저장/ }).click();
  await page.waitForTimeout(800);
  const paywall = (await page.locator('body').innerText()).includes('MOAPLAN PRO');
  record('무료: 앨범 저장 → PRO 페이월', paywall);
  if (paywall) {
    await page.getByRole('button', { name: /베타 PRO 체험 켜기/ }).click();
    await page.waitForTimeout(900);
  }

  // PRO 상태에서 앨범 저장 → ZIP 다운로드
  await page.getByRole('button', { name: /포토북 앨범 저장/ }).click();
  await page.waitForTimeout(700);
  const zipBtn = page.getByTestId('album-export-zip');
  record('PRO: 앨범 저장 시트', (await zipBtn.count()) > 0);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    zipBtn.click(),
  ]);
  if (download) {
    const file = path.join(OUT, 'album-test.zip');
    await download.saveAs(file);
    const { statSync } = await import('node:fs');
    const size = statSync(file).size;
    record('ZIP 다운로드', size > 200, `${download.suggestedFilename()} · ${size} bytes`);
  } else {
    record('ZIP 다운로드', false, 'download 이벤트 없음');
  }

  // PDF(인쇄) 팝업
  await page.getByRole('button', { name: /포토북 앨범 저장/ }).click();
  await page.waitForTimeout(600);
  const [popup] = await Promise.all([
    context.waitForEvent('page', { timeout: 8000 }).catch(() => null),
    page.getByTestId('album-export-pdf').click(),
  ]);
  if (popup) {
    await popup.waitForTimeout(1200);
    const title = await popup.title().catch(() => '');
    const hasPhoto = await popup.locator('figure').count().catch(() => 0);
    record('PDF 앨범 인쇄 페이지', hasPhoto > 0, `${title} · figure ${hasPhoto}`);
    await popup.screenshot({ path: path.join(OUT, '10_album_print.png') }).catch(() => undefined);
    await popup.close();
  } else {
    record('PDF 앨범 인쇄 페이지', false, '팝업 없음');
  }

  console.log(`\n=== v12 앨범 점검 === 통과 ${results.filter((r) => r.ok).length} / ${results.length} · pageerror ${errors.length}`);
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
