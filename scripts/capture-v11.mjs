/**
 * v11 대표 스크린샷 캡처(라이브). 기능 확인 + 보기 좋은 화면 3장.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/capture-v11.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = Date.now().toString().slice(-6);
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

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
let token = '';

const settle = async () => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.waitForTimeout(600);
};

async function snap(name) {
  await settle();
  await page.screenshot({ path: path.join(ROOT, name), timeout: 20000 });
  console.log('shot', name);
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + 70000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 20000 });
  await page.getByTestId('profile-name').fill(`v11캡처${STAMP}`);
  await page.getByTestId('profile-handle').fill(`shot${STAMP}`);
  await page.waitForTimeout(1600);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(3200);
  token = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (v.access_token) return v.access_token;
      } catch {
        /* ignore */
      }
    }
    return '';
  });

  const iso = (o) => new Date(Date.now() + o * 86400000).toISOString().slice(0, 10);
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 25000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click();
  await page.getByLabel('제목').fill('v11 오사카 여행');
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(1));
  await page.locator('#plan-end').fill(iso(2));
  await page.getByLabel(/목적지/).fill('오사카');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 45000 });
  await page.waitForTimeout(3200);

  // ⑤ 해외 검색: 로컬 사전에 없는 곳으로 Photon 결과를 띄운다.
  await page.getByTestId('map-add-place-empty').click();
  await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
  await page.getByTestId('map-picker-search').fill('우메다 스카이 빌딩');
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="map-picker"]');
    let node = el;
    while (node) {
      const style = window.getComputedStyle(node);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        node.scrollTop = 0;
        break;
      }
      node = node.parentElement;
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);
  const results = await page.getByTestId('map-picker-result').allInnerTexts();
  console.log('search results:', results.map((t) => t.replace(/\s+/g, ' ')).slice(0, 4));
  await snap('v11_photon_search.png');

  // 결과 선택 → 핀 + 폼 채움
  if (results.length) {
    await page.getByTestId('map-picker-result').first().click();
    await page.waitForTimeout(1500);
  }
  await snap('v11_overseas_pin.png');

  // 메모 핀 저장
  await page.getByTestId('pin-mode-memo').click();
  await page.getByTestId('memo-preset').nth(0).click();
  await page.getByTestId('map-picker-center').click();
  await page.waitForTimeout(1800);
  await page.getByTestId('map-picker-memo').fill('해 질 때 사진 남기기');
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(3000);
  await page.getByTestId('item-memo-pin').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(700);
  await snap('v11_memo_pin.png');

  // 내 장소 저장
  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker-search').fill('도톤보리');
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  if (await page.getByTestId('map-picker-result').count()) {
    await page.getByTestId('map-picker-result').first().click();
    await page.waitForTimeout(1200);
  } else {
    await page.getByTestId('map-picker-center').click();
    await page.waitForTimeout(1200);
  }
  await page.getByTestId('map-picker-name').fill('도톤보리 타코야키');
  await page.getByTestId('map-picker-save-to-mine').click();
  await page.waitForTimeout(300);
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(3000);
  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker-saved-places').waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  await snap('v11_saved_places.png');
  await page.getByRole('button', { name: '닫기' }).first().click();
  await page.waitForTimeout(1200);

  // 항공편 → 공항 자동 일정
  await page.getByTestId('quick-chip-flight').first().click();
  await page.locator('#fl-lookup').waitFor({ timeout: 20000 });
  await page.locator('#fl-lookup').fill('KE723');
  await page.getByRole('button', { name: '번호 조회' }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: '항공편 번호 카드 등록' }).click();
  await page.waitForTimeout(4500);
  const airportItem = page.locator('[data-item-id]', { hasText: '인천국제공항 출발' }).first();
  await airportItem.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(900);
  await snap('v11_flight_airports.png');

  // 지도 리사이즈 스크린샷(핸들을 잡고 키운 상태)
  const handle = page.getByTestId('route-map-resize');
  await handle.waitFor({ timeout: 20000 });
  await handle.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const box = await handle.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 140, { steps: 8 });
    await page.mouse.up();
  }
  await page.waitForTimeout(1500);
  await snap('v11_map_resize.png');
} catch (error) {
  console.log('ERROR', error instanceof Error ? error.message.split('\n')[0] : String(error));
  await snap('v11_capture_error.png');
} finally {
  if (token) {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: {
        apikey: env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    console.log('cleanup', res.status);
  }
  await ctx.close();
  await browser.close();
}
