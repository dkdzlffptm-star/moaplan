/**
 * 라이브 배포본 스모크 (v9.6) — 실제 https://dkdzlffptm-star.github.io/moaplan/ 에서
 *  - 시간 없이 장소 추가 → 맨 뒤 + 토스트 + '시간 미정' 표시
 *  - 네이버지도 단축 링크(naver.me) 붙여넣기 → Edge Function 이 장소명·좌표를 채우는지
 * 를 확인하고, 마지막에 이 검증이 만든 익명 계정을 delete_my_account 로 삭제한다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

const BASE = process.env.VERIFY_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/';
const envRaw = await readFile(path.join(process.cwd(), '.env'), 'utf8').catch(() => '');
const env = {};
for (const line of envRaw.split('\n')) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const ROOT = process.cwd();
const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(ROOT, `maplink_live_${name}.png`) });
};

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const title = await page.title();
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.getByText('AI 10초 코스 생성').first().waitFor({ timeout: 20000 });
  // 실서버는 첫 로그인 때 닉네임·@아이디 설정 시트가 먼저 뜬다.
  const profileSave = page.getByTestId('profile-save');
  if (await profileSave.count()) {
    await profileSave.click();
    await page.waitForTimeout(800);
  }
  const guide = page.getByRole('button', { name: '확인했어요' });
  if (await guide.count()) await guide.click();
  await page.waitForTimeout(400);
  record('라이브 배포본 로드·게스트 시작', true, `${title} · ${BASE}`);

  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.locator('[data-item-id]').first().waitFor({ timeout: 10000 });

  // 0) 라이브 지도: [기본 지도 | 구글맵] 전환
  await page.waitForTimeout(7000);
  await page.getByTestId('map-provider-switch').scrollIntoViewIfNeeded();
  await page.waitForTimeout(3000);
  const liveGoogle = await page.locator('.gm-style').count();
  const liveGmTiles = await page.locator('.gm-style img').count();
  await shot('google_map');
  await page.getByTestId('map-provider-basic').click();
  await page.waitForTimeout(2500);
  const liveBasicTiles = await page.locator('.leaflet-tile').count();
  await shot('basic_map');
  await page.getByTestId('map-provider-google').click();
  await page.waitForTimeout(3000);
  const liveBackGoogle = await page.locator('.gm-style').count();
  record(
    '라이브 · 기본 지도 ↔ 구글맵 전환',
    liveGoogle > 0 && liveGmTiles > 0 && liveBasicTiles > 0 && liveBackGoogle > 0,
    `google(.gm-style ${liveGoogle}, 타일 ${liveGmTiles}) · basic 타일 ${liveBasicTiles} · 복귀 ${liveBackGoogle}`,
  );

  // 1) 시간 없이 추가
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await page.getByPlaceholder(/장소명, 지역으로 검색/).fill('라이브검증시간없음');
  await page.getByText(/내 장소로 직접 입력/).first().click();
  await page.getByTestId('place-time-toggle').click();
  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await page.getByText(/맨 뒤에 추가했어요/).waitFor({ timeout: 8000 });
  await page.waitForTimeout(3500);
  const rows = page.locator('[data-item-id]');
  const count = await rows.count();
  const lastTitle = (await rows.nth(count - 1).locator('h4').first().innerText()).trim();
  const badge = await rows.nth(count - 1).getByTestId('item-time-badge').count();
  record('라이브 · 시간 미정 추가가 맨 뒤 + 배지', lastTitle === '라이브검증시간없음' && badge > 0, `마지막 "${lastTitle}"`);
  await shot('time_missing');

  // 2) 네이버지도 단축 링크 → Edge Function 파싱
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await page.getByTestId('place-link-open').click();
  await page.getByTestId('place-link-input').fill('https://naver.me/F366jmiD');
  await page.getByTestId('place-link-apply').click();
  await page.locator('#place-title').waitFor({ timeout: 20000 });
  const name = await page.locator('#place-title').inputValue();
  const addr = await page.locator('#place-address').inputValue();
  const coords = await page.getByTestId('place-coords').innerText().catch(() => '');
  record(
    '라이브 · naver.me 단축 링크 자동 채움(실서버 Edge Function)',
    /롸카두들/.test(name) && /37\.5256/.test(coords),
    `이름 "${name}" · 주소 "${addr}" · ${coords.replace(/\n/g, ' ')}`,
  );
  await shot('link_naver_live');
  await page.getByRole('button', { name: '닫기' }).last().click();
  const discard = page.getByTestId('place-discard');
  if (await discard.count()) await discard.click();
  await page.waitForTimeout(500);

  // 3) 이번 검증이 만든 장소 정리 (5초 뒤 실제 삭제)
  const created = page.locator('[data-item-id]').filter({ hasText: '라이브검증시간없음' });
  if (await created.count()) {
    await created.getByTestId('timeline-item-delete').first().click();
    await page.waitForTimeout(6000);
  }
  record('검증용 장소 정리', (await page.locator('[data-item-id]').filter({ hasText: '라이브검증시간없음' }).count()) === 0);

  // 4) 익명 테스트 계정 삭제 (일정·장소 cascade)
  const cleanup = await page.evaluate(
    async ({ url, anon }) => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
      if (!key) return 'no-session';
      const session = JSON.parse(localStorage.getItem(key) ?? '{}');
      const token = session?.access_token;
      if (!token) return 'no-token';
      const res = await fetch(`${url}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: anon,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      return String(res.status);
    },
    { url: env.VITE_SUPABASE_URL ?? '', anon: env.VITE_SUPABASE_ANON_KEY ?? '' },
  );
  record('익명 검증 계정 삭제', cleanup === '204' || cleanup === '200', `delete_my_account HTTP ${cleanup}`);

  record('라이브 콘솔 에러 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} catch (error) {
  record('라이브 스모크', false, error instanceof Error ? error.message : String(error));
  await shot('error').catch(() => undefined);
} finally {
  await browser.close();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} 통과`);
process.exit(passed === results.length ? 0 : 1);
