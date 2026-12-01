/**
 * 카카오맵에서도 지도 높이 드래그 후 크기 재계산·중심/줌 유지가 되는지 확인.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/qa-v11-kakao.mjs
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
const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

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

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + 70000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  await page.getByTestId('profile-name').waitFor({ timeout: 30000 });
  await page.getByTestId('profile-name').fill(`카카오리사이즈${STAMP}`);
  await page.getByTestId('profile-handle').fill(`kr${STAMP}`);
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
  await page.getByLabel('제목').fill('v11 카카오 리사이즈');
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(1));
  await page.locator('#plan-end').fill(iso(2));
  await page.getByLabel(/목적지/).fill('서울');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 45000 });
  await page.waitForTimeout(3000);

  await page.getByTestId('map-add-place-empty').click();
  await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
  await page.getByTestId('map-picker-search').fill('경복궁');
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  if (await page.getByTestId('map-picker-quick-add').count()) {
    await page.getByTestId('map-picker-quick-add').first().click();
    await page.waitForTimeout(2500);
  }
  await page.getByRole('button', { name: '닫기' }).first().click();
  await page.waitForTimeout(1500);

  const kakaoTab = page.getByTestId('map-provider-kakao');
  if (!(await kakaoTab.count())) {
    record('카카오맵 탭 노출(국내 Day)', false, '탭 없음 — 카카오 키·도메인 확인 필요');
  } else {
    await kakaoTab.click();
    await page.waitForTimeout(4000);
    const provider = await page.locator('[data-map-provider]').first().getAttribute('data-map-provider').catch(() => '');
    record('카카오맵 렌더', provider === 'kakao', provider);
    const handle = page.getByTestId('route-map-resize');
    await handle.waitFor({ timeout: 15000 });
    await handle.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    const before = await page.evaluate(() => {
      const el = document.querySelector('[data-map-provider="kakao"]');
      return {
        height: Number(document.querySelector('[data-testid="route-map-resize"]')?.getAttribute('data-map-height')),
        zoom: el?.getAttribute('data-map-zoom') ?? '',
        center: el?.getAttribute('data-map-center') ?? '',
      };
    });
    const box = await handle.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 120, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() => {
      const el = document.querySelector('[data-map-provider="kakao"]');
      return {
        height: Number(document.querySelector('[data-testid="route-map-resize"]')?.getAttribute('data-map-height')),
        zoom: el?.getAttribute('data-map-zoom') ?? '',
        center: el?.getAttribute('data-map-center') ?? '',
        tiles: (() => {
          const box = document.querySelector('[data-map-provider="kakao"]');
          if (!box) return 0;
          const imgs = box.querySelectorAll('img').length;
          const h = box.getBoundingClientRect().height;
          return imgs > 0 && h > 200 ? imgs : 0;
        })(),
      };
    });
    record('카카오맵 높이 드래그', after.height > before.height + 50, `${before.height}px → ${after.height}px`);
    record('카카오맵 리사이즈 후 줌 유지', after.zoom === before.zoom, `${before.zoom} → ${after.zoom}`);
    const [bLat, bLng] = before.center.split(',').map(Number);
    const [aLat, aLng] = after.center.split(',').map(Number);
    const drift = Math.max(Math.abs(bLat - aLat), Math.abs(bLng - aLng));
    record('카카오맵 리사이즈 후 중심 유지(200m 이내)', Number.isFinite(drift) && drift < 0.002, `${before.center} → ${after.center} (Δ${drift.toFixed(5)}°)`);
    record('카카오맵 리사이즈 후 지도 캔버스 유지', after.tiles > 0, `${after.tiles}개`);
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    await page.screenshot({ path: path.join(ROOT, 'v11_kakao_resize.png') });
  }
} catch (error) {
  record('예외', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
} finally {
  if (token) {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    record('정리 · 계정 삭제', res.ok, `HTTP ${res.status}`);
  }
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== 카카오 리사이즈 === 통과 ${results.filter((r) => r.ok === true).length} · 실패 ${fail}`);
  await ctx.close();
  await browser.close();
}
