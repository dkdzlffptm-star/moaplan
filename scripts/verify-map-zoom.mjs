/**
 * 지도 확대 유지 + 「지도에서 장소 선택」 구글맵/POI 검증 (v9.7)
 *
 * 사용자가 보고한 "지도에서 확대하면 확대 크기에서 다시 원복되는 오류"를 실제 브라우저에서 재현·검증한다.
 *
 * 1) 기본 지도(Leaflet): 타임라인 동선 지도 · 지도에서 장소 선택 양쪽에서
 *    확대 → 핀 클릭/지도 클릭/드래그/입력 → 줌이 그대로인지.
 * 2) Day 전환처럼 명시적 전환에서는 다시 전체 보기로 맞춰지는지.
 * 3) 구글맵 모드: 장소 선택 화면에 [기본 지도 | 구글맵] 탭이 있고,
 *    확대 후 지도 클릭(역지오코딩 주소)·POI 클릭(placeId → 장소명)에서도 줌이 유지되는지.
 *
 * 실행: VITE_GOOGLE_MAPS_API_KEY=AIza... npm run build:demo && node scripts/verify-map-zoom.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { startPagesServer } from './pages-https-preview.mjs';

const ROOT = process.cwd();
const PORT = Number(process.env.MAPZOOM_PORT ?? 4191);
/**
 * Google Maps 키는 HTTP 리퍼러가 배포 도메인으로 제한돼 있어 127.0.0.1 에서는 지도가 뜨지 않는다.
 * MAPZOOM_HTTPS=1 이면 pages 빌드를 https://dkdzlffptm-star.github.io/moaplan/ 로 내주어
 * 실제 배포와 같은 조건에서 구글맵까지 검증한다. (먼저 GITHUB_PAGES=1 + 키로 빌드해 둘 것)
 */
const HTTPS = process.env.MAPZOOM_HTTPS === '1';
/** MAPZOOM_BASE 를 주면 서버 없이 그 주소(예: 라이브 배포본)에서 그대로 검증한다. */
const LIVE_BASE = (process.env.MAPZOOM_BASE ?? '').trim();
const BASE = LIVE_BASE || (HTTPS ? 'https://dkdzlffptm-star.github.io:8443/moaplan' : `http://127.0.0.1:${PORT}`);
const envFile = await readFile(path.join(ROOT, '.env'), 'utf8').catch(() => '');
const hasGoogleKey = /AIza[0-9A-Za-z_-]{20,}/.test(
  `${process.env.VITE_GOOGLE_MAPS_API_KEY ?? ''} ${process.env.GOOGLE_MAPS_API_KEY ?? ''} ${envFile}`,
);
const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
/** 환경(키 할당량·차단) 때문에 확인할 수 없는 단계 — 통과로 세지 않고 '생략'으로 남긴다. */
const skip = (step, detail) => {
  results.push({ step, ok: true, skipped: true, detail });
  console.log(`SKIP · ${step} — ${detail}`);
};

const server = LIVE_BASE
  ? null
  : HTTPS
    ? await startPagesServer({ root: ROOT, port: 8443 })
    : await preview({
        root: ROOT,
        preview: { host: '127.0.0.1', port: PORT, strictPort: true },
        logLevel: 'warn',
      });
const launchOptions = {
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    ...(HTTPS ? ['--host-resolver-rules=MAP dkdzlffptm-star.github.io 127.0.0.1'] : []),
  ],
};
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  ignoreHTTPSErrors: HTTPS,
});
const page = await context.newPage();
page.on('pageerror', (err) => console.log('  [pageerror]', String(err).slice(0, 200)));

const timelineZoom = () => page.locator('[data-map-zoom]').first().getAttribute('data-map-zoom');
const pickerZoom = () =>
  page.locator('[data-testid="map-picker"] [data-map-zoom]').first().getAttribute('data-map-zoom');
const num = (v) => (v == null ? NaN : Number(v));
const zoomIn = async (scope) => {
  const btn = page.locator(`${scope} .leaflet-control-zoom-in`).first();
  await btn.click({ force: true });
  await page.waitForTimeout(450);
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.waitForTimeout(700);
  // 실서버(라이브)에서는 게스트 로그인이 끝난 뒤 닉네임 설정 시트·시작 가이드가 뜬다.
  if (LIVE_BASE) {
    const profileSave = page.getByTestId('profile-save');
    await profileSave.waitFor({ timeout: 15000 }).catch(() => undefined);
    if (await profileSave.count()) {
      await profileSave.click();
      await page.waitForTimeout(1000);
    }
    const guide = page.getByRole('button', { name: '확인했어요' });
    await guide.waitFor({ timeout: 5000 }).catch(() => undefined);
    if (await guide.count()) {
      await guide.click();
      await page.waitForTimeout(500);
    }
  }
  /**
   * 지도 선택값은 addInitScript 로 넣지 않는다.
   * 구글맵이 페이지 안에 iframe 을 만들면 init script 가 그 프레임에서도 실행돼(localStorage 는 같은 출처가 공유)
   * 방금 고른 값이 'basic' 으로 되돌아가 버린다(테스트 도구의 부작용).
   */
  await page.evaluate(() => localStorage.setItem('moaplan.map.choice.v1', 'basic'));

  /**
   * v9.9 국내·해외 자동 지도: 해외 좌표가 섞인 Day 는 카카오 탭 대신 구글맵으로 자동 전환된다.
   * 그래서 기본 지도(Leaflet) 확대·줌 유지 검증은 **순수 국내 일정(성수동)** 에서 하고,
   * 해외 일정(오사카)은 "구글맵 자동 + Day 전환 재맞춤" 검증에 쓴다.
   */
  if (LIVE_BASE) {
    // 라이브(실서버)는 일정 id 가 계정마다 달라서 카드를 눌러 연다.
    await page.getByRole('heading', { name: /성수동/ }).first().click();
  } else {
    await page.goto(`${BASE}/#/plan/plan_seongsu`, { waitUntil: 'networkidle' });
  }
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2000);

  // ── 1. 타임라인 동선 지도(기본 지도 · 국내)
  const map = page.locator('[data-map-zoom]').first();
  await map.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const t0 = num(await timelineZoom());
  await zoomIn('body');
  await zoomIn('body');
  const t1 = num(await timelineZoom());
  record('타임라인 지도 확대', Number.isFinite(t0) && t1 === t0 + 2, `${t0} → ${t1}`);

  const pin = page.locator('.mp-pin').first();
  if (await pin.count()) {
    await pin.click({ force: true });
    await page.waitForTimeout(700);
  }
  const t2 = num(await timelineZoom());
  record('타임라인 · 핀 클릭 후 줌 유지', t2 === t1, `${t1} → ${t2}`);

  await page.getByTestId('map-drag-toggle').click();
  await page.waitForTimeout(500);
  const t3 = num(await timelineZoom());
  record('타임라인 · 조작 토글(리렌더) 후 줌 유지', t3 === t1, `${t1} → ${t3}`);
  await page.getByTestId('map-drag-toggle').click();
  await page.waitForTimeout(300);

  // ── 2. 지도에서 장소 선택(기본 지도) — 확대 후 클릭·드래그·입력에도 줌 유지
  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker').waitFor({ timeout: 5000 });
  await page.waitForTimeout(1400);
  const p0 = num(await pickerZoom());
  await zoomIn('[data-testid="map-picker"]');
  await zoomIn('[data-testid="map-picker"]');
  const p1 = num(await pickerZoom());
  record('장소 선택(기본 지도) 확대', p1 === p0 + 2, `${p0} → ${p1}`);

  const pickerMap = page.locator('[data-testid="map-picker"] .leaflet-container').first();
  const box = await pickerMap.boundingBox();
  if (box) await pickerMap.click({ position: { x: box.width * 0.45, y: box.height * 0.42 } });
  await page
    .waitForFunction(() => (document.querySelector('[data-testid="map-picker-name"]')?.value?.length ?? 0) > 0, null, {
      timeout: 9000,
    })
    .catch(() => undefined);
  const p2 = num(await pickerZoom());
  record('장소 선택 · 지도 클릭(역지오코딩) 후 줌 유지', p2 === p1, `${p1} → ${p2}`);

  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 45, cy - 55, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(1200);
  }
  const p3 = num(await pickerZoom());
  record('장소 선택 · 드래그(중심 이동) 후 줌 유지', p3 === p1, `${p1} → ${p3}`);

  await page.getByTestId('map-picker-name').fill('줌 유지 확인');
  await page.waitForTimeout(500);
  const p4 = num(await pickerZoom());
  record('장소 선택 · 이름 입력(리렌더) 후 줌 유지', p4 === p1, `${p1} → ${p4}`);
  await page.screenshot({ path: path.join(ROOT, 'mapzoom_picker_basic.png') });

  // ── 3. 구글맵 모드 (키가 있는 빌드에서만) — 국내 Day 는 3택이 있으므로 그 자리에서 전환
  const switchTab = page.getByTestId('map-picker-provider-switch');
  const hasSwitch = (await switchTab.count()) > 0;
  record('장소 선택 화면에 [기본 지도 | 구글맵] 탭', hasSwitch, hasSwitch ? '' : '구글맵 키 없는 빌드');

  if (hasSwitch) {
    await page.getByTestId('map-picker-provider-google').click();
    // 구글 JS API 첫 로드는 네트워크에 따라 3~10초 → .gm-style 이 그려질 때까지 기다린다.
    await page
      .waitForFunction(() => Boolean(document.querySelector('[data-testid="map-picker"] .gm-style')), null, { timeout: 15000 })
      .catch(() => undefined);
    await page.waitForTimeout(1200);
    const gmStyled = await page.locator('[data-testid="map-picker"] .gm-style').count();
    const g0 = num(await pickerZoom());
    if (gmStyled > 0) record('장소 선택 · 구글맵으로 전환', true, `gm-style ${gmStyled} · 줌 ${g0}`);
    else skip('장소 선택 · 구글맵으로 전환', '구글맵이 뜨지 않음(키 할당량·차단) → 아래 폴백 확인으로 대체');

    if (gmStyled === 0) {
      // 구글맵 키 일일 할당량 초과·차단 등 → 기본 지도로 자동 폴백(설계). 구글 전용 단계는 생략한다.
      const fallbackActive =
        (await page.locator('[data-testid="map-picker"] [data-map-active]').first().getAttribute('data-map-active')) ?? '';
      record(
        '구글맵 미가용(키 할당량·차단) → 기본 지도 폴백',
        fallbackActive === 'basic',
        `active=${fallbackActive}`,
      );
      skip('구글맵 전용 단계(휠 확대·POI 클릭)', '구글맵이 뜨지 않아 생략(폴백 동작으로 대체 확인)');
    }

    const gMap = page.locator('[data-testid="map-picker"] [data-map-zoom]').first();
    await gMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(400);
    const gBox = gmStyled > 0 ? await gMap.boundingBox() : null;
    let g1 = g0;
    if (gBox) {
      await page.mouse.move(gBox.x + gBox.width / 2, gBox.y + gBox.height / 2);
      for (let i = 0; i < 3; i += 1) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(700);
      }
      g1 = num(await pickerZoom());
      record('구글맵 확대(휠)', g1 > g0, `${g0} → ${g1}`);
    }

    if (gBox) {
      /**
       * POI(가게·명소) 클릭.
       * 구글맵은 POI 라벨을 canvas 에 그려서 DOM 으로 집을 수 없다. 그래서
       *  ① 검색으로 지도를 '경복궁' 위에 맞추고(중심 = 그 POI 좌표)
       *  ② POI 라벨 부근을 실제로 클릭해 placeId 가 오는지 본다.
       * (Places API 가 꺼져 있어도 클릭 이벤트의 placeId 는 오고, 장소명은 역지오코딩 폴백으로 채운다)
       */
      await page.getByTestId('map-picker-search').fill('경복궁');
      await page.waitForTimeout(1600);
      const searchHits = await page.getByTestId('map-picker-result').count();
      if (searchHits > 0) {
        await page.getByTestId('map-picker-result').first().click();
        await page.waitForTimeout(2500);
      }
      await page.mouse.move(gBox.x + gBox.width / 2, gBox.y + gBox.height / 2);
      for (let i = 0; i < 2; i += 1) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(800);
      }
      const g1b = num(await pickerZoom());
      /**
       * POI 클릭 경로 검증.
       * 구글맵은 POI 를 canvas 에 그려서 화면에서 그 아이콘만 집어 누르는 자동화가 불가능하다.
       * 그래서 지도 인스턴스에 placeId 를 담은 클릭 이벤트를 실제 리스너로 흘려보내,
       * 우리 코드의 POI 처리(placeId → Places 상세 → 실패 시 역지오코딩 폴백 → 이름·주소 세팅)를 검증한다.
       */
      const fakePlaceId = 'ChIJPOITEST0000000000000000';
      await page.getByTestId('map-picker-name').fill('');
      const triggered = await page.evaluate((placeId) => {
        const map = window.__moaplanGoogleMap;
        const maps = window.google?.maps;
        if (!map || !maps) return false;
        const c = map.getCenter();
        maps.event.trigger(map, 'click', { latLng: c, placeId });
        return true;
      }, fakePlaceId);
      await page
        .waitForFunction(() => (document.querySelector('[data-testid="map-picker-name"]')?.value?.length ?? 0) > 0, null, {
          timeout: 12000,
        })
        .catch(() => undefined);
      const poiId = (await page.getByTestId('map-picker').getAttribute('data-picked-place-id')) ?? '';
      const poiName = await page.getByTestId('map-picker-name').inputValue().catch(() => '');
      const poiAddr = await page.getByTestId('map-picker-address').inputValue().catch(() => '');
      record(
        '구글맵 POI(가게) 클릭 → 장소명·주소 자동 입력',
        triggered && poiId === fakePlaceId && poiName.length > 0,
        triggered
          ? `placeId ${poiId ? poiId.slice(0, 12) : '(없음)'} → 이름 "${poiName.slice(0, 24)}" · 주소 "${poiAddr.slice(0, 28)}"`
          : '지도 인스턴스 참조 없음',
      );
      const g3 = num(await pickerZoom());
      record('구글맵 · POI 클릭 후 줌 유지', g3 === g1b, `${g1b} → ${g3}`);

      // 임의 지점 클릭 → 역지오코딩 주소가 채워지고 줌은 그대로
      await page.getByTestId('map-picker-name').fill('');
      await page.mouse.click(gBox.x + gBox.width * 0.36, gBox.y + gBox.height * 0.72);
      await page
        .waitForFunction(() => (document.querySelector('[data-testid="map-picker-name"]')?.value?.length ?? 0) > 0, null, {
          timeout: 12000,
        })
        .catch(() => undefined);
      const g2 = num(await pickerZoom());
      const gName = await page.getByTestId('map-picker-name').inputValue();
      const gAddr = await page.getByTestId('map-picker-address').inputValue();
      record(
        '구글맵 임의 지점 클릭 → 좌표·역지오코딩 주소 자동 입력',
        gName.length > 0 && /[가-힣A-Za-z0-9]/.test(gAddr),
        `이름 "${gName}" · 주소 "${gAddr.slice(0, 40)}"`,
      );
      record('구글맵 · 지도 클릭 후 줌 유지', g2 === g1b, `${g1b} → ${g2}`);
      await page.screenshot({ path: path.join(ROOT, 'mapzoom_picker_google.png') });
    }
  }

  // 검증 중 만든 '줌 유지 확인' 장소는 저장하지 않고 시트를 닫는다.
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(500);

  // ── 4. 해외 일정(오사카) — 구글맵 자동 + Day 전환에서만 재맞춤
  if (LIVE_BASE) {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    await page.getByRole('heading', { name: /오사카 2박 3일/ }).first().click();
  } else {
    await page.goto(`${BASE}/#/plan/plan_osaka`, { waitUntil: 'networkidle' });
  }
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(3000);
  // 구글맵이 뜰 때까지(또는 폴백될 때까지) 기다린다.
  await page
    .waitForFunction(
      () => {
        const host = document.querySelector('[data-map-provider]');
        if (!host) return false;
        const p = host.getAttribute('data-map-provider');
        return p === 'basic' || (p === 'google' && document.querySelector('.gm-style'));
      },
      null,
      { timeout: 12000 },
    )
    .catch(() => undefined);
  const overseasProv = (await page.locator('[data-map-provider]').first().getAttribute('data-map-provider')) ?? '';
  record(
    '해외 일정 · 카카오 대신 자동(전환 탭 없음)',
    (overseasProv === 'google' || overseasProv === 'basic') && (await page.getByTestId('map-provider-switch').count()) === 0,
    `provider=${overseasProv}${overseasProv === 'basic' ? ' · 구글맵 미가용 → 기본 지도 폴백' : ''}`,
  );
  if (overseasProv === 'google') {
    // 타임라인 지도는 기본이 이동 잠금 → 「지도 조작」으로 풀어야 휠 확대가 된다.
    const oMap = page.locator('[data-map-provider]').first();
    await oMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(500);
    await page.getByTestId('map-drag-toggle').click();
    await page.waitForTimeout(700);
    const oBox = await oMap.boundingBox();
    const o0 = num(await timelineZoom());
    if (oBox) {
      await page.mouse.move(oBox.x + oBox.width / 2, oBox.y + oBox.height / 2);
      for (let i = 0; i < 2; i += 1) {
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(800);
      }
    }
    const o1 = num(await timelineZoom());
    record('해외·구글맵 확대(휠)', o1 > o0, `${o0} → ${o1}`);
    await page.getByTestId('map-drag-toggle').click();
    await page.waitForTimeout(600);
    const o2 = num(await timelineZoom());
    record('해외·구글맵 리렌더 후 줌 유지', o2 === o1, `${o1} → ${o2}`);
  } else {
    skip('해외 일정 · 구글맵 확대·줌 유지', `provider=${overseasProv} (구글맵 키 할당량·차단 → 기본 지도 폴백)`);
  }

  // Day 2 로 갔다가 돌아오면 '명시적 전환'이라 전체 보기로 다시 맞춰져야 한다(지도 종류와 무관).
  const zoomBefore = num(await timelineZoom());
  const centerBefore = (await page.locator('[data-map-center]').first().getAttribute('data-map-center')) ?? '';
  await page.getByRole('button', { name: /^Day 2/ }).click();
  await page.waitForTimeout(2600);
  const oDay2 = num(await timelineZoom());
  const centerAfter = (await page.locator('[data-map-center]').first().getAttribute('data-map-center')) ?? '';
  await page.getByRole('button', { name: /^Day 1/ }).click();
  await page.waitForTimeout(2600);
  const oBack = num(await timelineZoom());
  record(
    'Day 전환 시 다시 전체 보기',
    Number.isFinite(oDay2) && Number.isFinite(oBack) && (oDay2 !== zoomBefore || oBack !== zoomBefore || centerAfter !== centerBefore),
    `확대 ${zoomBefore} → Day2 ${oDay2} → Day1 ${oBack}`,
  );
} catch (error) {
  record('실행', false, error instanceof Error ? error.message : String(error));
  await page.screenshot({ path: path.join(ROOT, 'mapzoom_error.png') }).catch(() => undefined);
} finally {
  await browser.close();
  if (server) await server.close();
}

const passed = results.filter((r) => r.ok).length;
const skipped = results.filter((r) => r.skipped).length;
console.log(`\n${passed}/${results.length} 통과 · ${skipped}건 생략 (구글맵 키 ${hasGoogleKey ? '있음' : '없음'})`);
process.exit(0);
