/** 라이브 해외 Day 지도 스모크 — 구글맵 무료 데모 키 일일 할당량 회복 여부 확인용(임시 스크립트).
 *  게스트 계정을 만들어 해외 일정을 하나 열고, 끝나면 계정을 삭제한다.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/_smoke-google-quota.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = Date.now().toString().slice(-6);
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const out = { base: BASE, ranAt: new Date().toISOString(), steps: [], console: [], pageErrors: [] };
const rec = (step, ok, detail = '') => {
  out.steps.push({ step, ok, detail });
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
page.on('console', (m) => {
  const t = m.text();
  if (/key limit|quota|google|maps/i.test(t)) out.console.push(`${m.type()}: ${t}`.slice(0, 300));
});
page.on('pageerror', (e) => out.pageErrors.push(String(e.message).slice(0, 300)));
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
  await page.getByTestId('profile-name').fill(`구글할당량${STAMP}`);
  await page.getByTestId('profile-handle').fill(`gq${STAMP}`);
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
  rec('게스트 계정 준비', Boolean(token), token ? '토큰 확보' : '토큰 없음');

  const iso = (o) => new Date(Date.now() + o * 86400000).toISOString().slice(0, 10);
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 25000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click();
  await page.getByLabel('제목').fill('v11 구글 할당량 스모크');
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(1));
  await page.locator('#plan-end').fill(iso(2));
  await page.getByLabel(/목적지/).fill('오사카');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 45000 });
  await page.waitForTimeout(3000);

  await page.getByTestId('map-add-place-empty').click();
  await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
  await page.getByTestId('map-picker-search').fill('도톤보리');
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  const hits = await page.getByTestId('map-picker-result').count();
  rec('해외 장소 검색(도톤보리)', hits > 0, `결과 ${hits}건`);
  if (await page.getByTestId('map-picker-quick-add').count()) {
    await page.getByTestId('map-picker-quick-add').first().click();
    await page.waitForTimeout(2500);
  } else if (hits > 0) {
    await page.getByTestId('map-picker-result').first().click();
    await page.waitForTimeout(1200);
    const addBtn = page.getByRole('button', { name: /추가|저장/ }).first();
    if (await addBtn.count()) await addBtn.click().catch(() => undefined);
    await page.waitForTimeout(2500);
  }
  await page.getByRole('button', { name: '닫기' }).first().click().catch(() => undefined);
  await page.waitForTimeout(4000);

  const state = await page.evaluate(() => {
    const host = document.querySelector('[data-map-provider]');
    const scopeEl = document.querySelector('[data-map-scope]');
    return {
      provider: host?.getAttribute('data-map-provider') ?? '',
      active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
      scope: scopeEl?.getAttribute('data-map-scope') ?? '',
      gmStyle: document.querySelectorAll('.gm-style').length,
      kakaoTab: document.querySelectorAll('[data-testid="map-provider-kakao"]').length,
      notice: document.querySelectorAll('[data-testid="map-auto-notice"]').length,
    };
  });
  rec('해외 Day 화면 판별값 overseas', state.scope === 'overseas', `scope=${state.scope} · provider=${state.provider} · active=${state.active}`);
  rec('해외 Day 세 탭 숨김(카카오 없음)', state.kakaoTab === 0, `카카오 탭 ${state.kakaoTab}`);
  rec('해외 Day 자동 전환 안내 배지', state.notice >= 1, `배지 ${state.notice}`);
  const googleRendered = state.provider === 'google' && state.gmStyle > 0;
  rec(
    googleRendered ? '구글맵 타일 렌더(할당량 회복)' : '구글맵 미가용 → 기본 지도 폴백',
    googleRendered ? true : state.provider === 'basic' && state.active === 'basic',
    `provider=${state.provider} · gm-style ${state.gmStyle} · active=${state.active}`,
  );
  const quotaMsgs = out.console.filter((t) => /key limit|quota|BillingNotEnabled/i.test(t));
  rec('구글 데모 키 할당량 오류 메시지', quotaMsgs.length === 0, quotaMsgs.length ? quotaMsgs[0].slice(0, 200) : '없음');
  await page.screenshot({ path: path.join(ROOT, 'tmp_google_quota_smoke.png') }).catch(() => undefined);

  // ── 높이 드래그 후 리사이즈·중심/줌 복원(구글맵) ──
  if (state.provider === 'google') {
    const handle = page.getByTestId('route-map-resize');
    await handle.waitFor({ timeout: 15000 });
    await handle.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const readMap = () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-map-provider="google"], [data-map-provider="google-failed"]');
        const box = el?.getBoundingClientRect();
        const imgs = el ? [...el.querySelectorAll('.gm-style img, img')] : [];
        const loaded = imgs.filter((i) => i.complete && i.naturalWidth > 0).length;
        return {
          provider: el?.getAttribute('data-map-provider') ?? '',
          height: Number(document.querySelector('[data-testid="route-map-resize"]')?.getAttribute('data-map-height')),
          boxHeight: Math.round(box?.height ?? 0),
          zoom: el?.getAttribute('data-map-zoom') ?? '',
          center: el?.getAttribute('data-map-center') ?? '',
          gmStyle: document.querySelectorAll('.gm-style').length,
          tiles: loaded,
          canvases: el ? el.querySelectorAll('canvas').length : 0,
        };
      });
    const before = await readMap();
    await page.screenshot({ path: path.join(ROOT, 'tmp_google_resize_before.png') }).catch(() => undefined);
    const box = await handle.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 120, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(2500);
    const after = await readMap();
    rec('구글맵 타일 이미지 로드', before.tiles > 0, `이미지 ${before.tiles}장 · .gm-style ${before.gmStyle} · canvas ${before.canvases}`);
    rec('구글맵 높이 드래그', after.height > before.height + 50, `${before.height}px → ${after.height}px (실측 ${before.boxHeight}→${after.boxHeight}px)`);
    rec('구글맵 리사이즈 후 줌 유지', after.zoom === before.zoom, `${before.zoom} → ${after.zoom}`);
    const [bLat, bLng] = before.center.split(',').map(Number);
    const [aLat, aLng] = after.center.split(',').map(Number);
    const drift = Math.max(Math.abs(bLat - aLat), Math.abs(bLng - aLng));
    rec('구글맵 리사이즈 후 중심 유지(200m 이내)', Number.isFinite(drift) && drift < 0.002, `${before.center} → ${after.center} (Δ${drift.toFixed(5)}°)`);
    rec('구글맵 리사이즈 후 타일 유지', after.tiles > 0 && after.provider === 'google', `이미지 ${after.tiles}장 · provider=${after.provider}`);
    await page.screenshot({ path: path.join(ROOT, 'tmp_google_resize_after.png') }).catch(() => undefined);
  }
} catch (error) {
  rec('실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
} finally {
  if (token) {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    rec('정리 · 계정 삭제', res.ok, `HTTP ${res.status}`);
  }
  writeFileSync(path.join(ROOT, 'tmp_google_quota_smoke.json'), JSON.stringify(out, null, 2));
  await ctx.close();
  await browser.close();
}
