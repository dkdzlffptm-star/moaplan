/**
 * [기본 지도 | 구글맵 | 카카오맵] 3택 + 카카오맵 렌더·클릭 역지오코딩·줌 유지 검증 (v9.9)
 *
 * 카카오맵 JavaScript 키를 실제로 넣은 빌드에서:
 *  1) **순수 국내 일정(성수동)**: 3택(기본/구글/카카오) 노출 · 카카오맵 타일 렌더 · 번호 핀(커스텀 오버레이) · 확대 후 드래그·리렌더에도 줌 유지
 *  2) 「지도에서 장소 추가」 시트(국내): 3택 노출 · 카카오맵 전환 · 확대 · 지도 클릭 → 카카오 역지오코딩(도로명 주소) 자동 입력 · 클릭/드래그/이름 입력 후에도 줌 유지
 *  3) **해외 일정(오사카)**: v9.9 국내·해외 자동 지도에 따라 카카오 탭·전환 탭이 사라지고 구글맵으로 자동 전환(안내 배지)
 *  4) 스크린샷: kakao_timeline_korea.png · kakao_picker.png · kakao_timeline.png(해외 자동 구글)
 *
 * 실행 (데모 빌드 + 로컬 preview):
 *   npm run build:demo   # (지도 키는 .env 에서 주입)
 *   node scripts/verify-kakao-map.mjs
 * 라이브(배포본) 검증:
 *   KAKAO_BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/verify-kakao-map.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
// 카카오 JavaScript 키는 등록된 도메인(포트 포함)에서만 동작한다 → 로컬 기본 포트 4173(등록됨).
const PORT = Number(process.env.KAKAO_PORT ?? 4173);
const LIVE_BASE = (process.env.KAKAO_BASE ?? '').trim().replace(/\/$/, '');
const BASE = LIVE_BASE || `http://127.0.0.1:${PORT}`;

const results = [];
const consoleErrors = [];
const pageErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const num = (v) => (v == null ? NaN : Number(v));

/** 4173 에 이미 preview 가 떠 있으면 그대로 쓴다(다른 회귀 스크립트와 같은 규칙). */
let server = null;
if (!LIVE_BASE) {
  const inUse = await fetch(`http://127.0.0.1:${PORT}/`)
    .then(() => true)
    .catch(() => false);
  if (!inUse) {
    server = await preview({
      root: ROOT,
      preview: { host: '127.0.0.1', port: PORT, strictPort: true },
      logLevel: 'warn',
    });
  }
}

const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOptions);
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
page.on('pageerror', (err) => pageErrors.push(String(err)));

/** 카카오 타일 응답 크기 — 국내는 실제 타일(수십 KB), 국외는 빈 타일(수백 B). */
let tileBytes = [];
page.on('response', (res) => {
  if (!/mts\.kakaocdn\.net/.test(res.url())) return;
  if (res.status() !== 200) return;
  res
    .body()
    .then((b) => tileBytes.push(b.length))
    .catch(() => undefined);
});

const provider = (scope) => page.locator(`${scope} [data-map-provider]`).first();
const zoomOf = async (scope) => num(await provider(scope).getAttribute('data-map-zoom'));
const centerOf = async (scope) => (await provider(scope).getAttribute('data-map-center')) ?? '';
/** 카카오 지도 레벨 변경(핀치 확대와 같은 효과) → idle 로 data-map-zoom 동기화 */
const kakaoSetLevel = (mapRef, delta) =>
  page.evaluate(
    ({ ref, d }) => {
      const map = window[ref];
      if (!map) return null;
      const next = Math.min(14, Math.max(1, map.getLevel() + d));
      map.setLevel(next, { animate: false });
      return next;
    },
    { ref: mapRef, d: delta },
  );
/** 카카오 지도 인스턴스에 실제 클릭 리스너로 클릭 이벤트를 흘려보낸다(역지오코딩 경로 검증). */
const kakaoClickCenter = (mapRef) =>
  page.evaluate((ref) => {
    const map = window[ref];
    const kakao = window.kakao;
    if (!map || !kakao?.maps?.event) return false;
    kakao.maps.event.trigger(map, 'click', { latLng: map.getCenter() });
    return true;
  }, mapRef);
const kakaoTileCount = () =>
  page.evaluate(() => {
    const host = document.querySelector('[data-map-provider="kakao"]');
    if (!host) return 0;
    const nodes = host.querySelectorAll('*');
    let n = 0;
    nodes.forEach((el) => {
      const bg = el.getAttribute('style') ?? '';
      if (/background(-image)?:\s*url\(/.test(bg) || (el.tagName === 'IMG' && /daum|kakao/.test(el.getAttribute('src') ?? ''))) n += 1;
    });
    return n;
  });

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.waitForTimeout(900);

  if (LIVE_BASE) {
    const profileSave = page.getByTestId('profile-save');
    await profileSave.waitFor({ timeout: 15000 }).catch(() => undefined);
    if (await profileSave.count()) {
      await profileSave.click();
      await page.waitForTimeout(1200);
    }
    const guide = page.getByRole('button', { name: '확인했어요' });
    await guide.waitFor({ timeout: 5000 }).catch(() => undefined);
    if (await guide.count()) {
      await guide.click();
      await page.waitForTimeout(600);
    }
  }

  // 지도 선택값은 기기에 저장된다 → 기본 지도에서 시작.
  await page.evaluate(() => localStorage.setItem('moaplan.map.choice.v1', 'basic'));

  /**
   * v9.9부터 국내·해외 자동 지도: 해외 좌표가 섞인 Day 에서는 카카오맵 탭이 사라지고 구글맵으로 자동 전환된다.
   * 그래서 카카오맵 3택·타일·역지오코딩 검증은 **순수 국내 일정(성수동)** 에서 하고,
   * 해외 일정(오사카)은 "카카오 탭 없이 구글맵 자동" 을 확인하는 쪽으로 나눴다.
   */
  const openDomesticPlan = async () => {
    if (LIVE_BASE) {
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      await page.getByRole('heading', { name: /성수동/ }).first().click();
    } else {
      await page.goto(`${BASE}/#/plan/plan_seongsu`, { waitUntil: 'networkidle' });
    }
    await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2200);
  };

  await openDomesticPlan();

  // ── 1. 순수 국내 일정 · 3택 스위치 존재
  const tabs = {
    basic: page.getByTestId('map-provider-basic'),
    google: page.getByTestId('map-provider-google'),
    kakao: page.getByTestId('map-provider-kakao'),
  };
  const tabCounts = {
    basic: await tabs.basic.count(),
    google: await tabs.google.count(),
    kakao: await tabs.kakao.count(),
  };
  record(
    '국내 일정 · 타임라인 지도 [기본 지도 | 구글맵 | 카카오맵] 3택 노출',
    tabCounts.basic === 1 && tabCounts.google === 1 && tabCounts.kakao === 1,
    `기본 ${tabCounts.basic} · 구글 ${tabCounts.google} · 카카오 ${tabCounts.kakao}`,
  );

  // ── 2. 카카오맵 전환 · 렌더
  const mapScope = 'body';
  await tabs.kakao.click();
  const kakakoReady = await page
    .waitForFunction(
      () => document.querySelector('[data-map-provider="kakao"]') || document.querySelector('[data-map-provider="kakao-failed"]'),
      null,
      { timeout: 15000 },
    )
    .then(() => true)
    .catch(() => false);
  await page.waitForTimeout(2400);
  const provName = await provider(mapScope).getAttribute('data-map-provider');
  const tiles = await kakaoTileCount();
  const sdkLoaded = await page.evaluate(() => Boolean(window.kakao?.maps?.Map));
  record(
    '카카오맵 전환 · JS SDK 로드·타일 렌더(국내)',
    kakakoReady && provName === 'kakao' && sdkLoaded && tiles > 0,
    `provider=${provName ?? '(없음)'} · sdk=${sdkLoaded} · 타일 ${tiles}`,
  );

  // 카카오맵 안의 번호 핀(커스텀 오버레이) — 동선 마커 수
  const pinCount = await page.evaluate(() => {
    const host = document.querySelector('[data-map-provider="kakao"]');
    if (!host) return 0;
    return Array.from(host.querySelectorAll('div')).filter(
      (el) => (el.getAttribute('style') ?? '').includes('border-radius:9999px') && /^\d{1,2}$/.test(el.textContent?.trim() ?? ''),
    ).length;
  });
  record('카카오맵 · 번호 핀(커스텀 오버레이) 렌더', pinCount >= 2, `핀 ${pinCount}개`);

  // ── 3. 확대 후 줌 유지 (드래그·리렌더)
  const k0 = await zoomOf(mapScope);
  await kakaoSetLevel('__moaplanKakaoMap', -2);
  await page.waitForTimeout(1500);
  const k1 = await zoomOf(mapScope);
  record('카카오맵 확대', k1 === k0 + 2, `${k0} → ${k1}`);

  const kbox = await page.locator('[data-map-provider="kakao"]').first().boundingBox();
  if (kbox) {
    const cx = kbox.x + kbox.width / 2;
    const cy = kbox.y + kbox.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 40, cy - 50, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
  }
  const k2 = await zoomOf(mapScope);
  const k2center = await centerOf(mapScope);
  record('카카오맵 · 드래그(중심 이동) 후 줌 유지', k2 === k1, `${k1} → ${k2} · 중심 ${k2center}`);

  await page.getByTestId('map-drag-toggle').click();
  await page.waitForTimeout(700);
  const k3 = await zoomOf(mapScope);
  record('카카오맵 · 리렌더(조작 토글) 후 줌 유지', k3 === k1, `${k1} → ${k3}`);
  await page.getByTestId('map-drag-toggle').click();
  await page.waitForTimeout(400);

  record(
    '국내 일정 · 해외 안내 문구 없음(카카오 타일 정상)',
    (await page.getByTestId('kakao-overseas-notice').count()) === 0,
    '성수 일정',
  );

  await page.screenshot({ path: path.join(ROOT, 'kakao_timeline_korea.png') });

  // ── 4. 「지도에서 장소 추가」 시트 (국내)
  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker').waitFor({ timeout: 8000 });
  await page.waitForTimeout(1600);

  const pickTabs = {
    basic: page.getByTestId('map-picker-provider-basic'),
    google: page.getByTestId('map-picker-provider-google'),
    kakao: page.getByTestId('map-picker-provider-kakao'),
  };
  const pickCounts = {
    basic: await pickTabs.basic.count(),
    google: await pickTabs.google.count(),
    kakao: await pickTabs.kakao.count(),
  };
  record(
    '장소 추가 시트 · 국내 Day 3택 노출',
    pickCounts.basic === 1 && pickCounts.google === 1 && pickCounts.kakao === 1,
    `기본 ${pickCounts.basic} · 구글 ${pickCounts.google} · 카카오 ${pickCounts.kakao}`,
  );

  const PICK = '[data-testid="map-picker"]';
  await pickTabs.kakao.click();
  await page.waitForTimeout(2600);
  const pickProv = (await page.locator(`${PICK} [data-map-provider]`).first().getAttribute('data-map-provider')) ?? '';
  const pickTiles = await page.evaluate(() => {
    const host = document.querySelector('[data-testid="map-picker"] [data-map-provider="kakao"]');
    if (!host) return 0;
    let n = 0;
    host.querySelectorAll('*').forEach((el) => {
      const bg = el.getAttribute('style') ?? '';
      if (/background(-image)?:\s*url\(/.test(bg) || (el.tagName === 'IMG' && /daum|kakao/.test(el.getAttribute('src') ?? ''))) n += 1;
    });
    return n;
  });
  record('장소 추가 시트 · 카카오맵 렌더', pickProv === 'kakao' && pickTiles > 0, `provider=${pickProv} · 타일 ${pickTiles}`);

  const pz = async () => num(await page.locator(`${PICK} [data-map-zoom]`).first().getAttribute('data-map-zoom'));
  const p0 = await pz();
  await kakaoSetLevel('__moaplanKakaoMap', -2);
  await page.waitForTimeout(1500);
  const p1 = await pz();
  record('장소 추가 시트 · 카카오맵 확대', p1 === p0 + 2, `${p0} → ${p1}`);

  // 지도 클릭 → 카카오 역지오코딩(도로명 주소·건물명) 자동 입력
  await page.getByTestId('map-picker-name').fill('');
  const clicked = await kakaoClickCenter('__moaplanKakaoMap');
  await page
    .waitForFunction(
      () => (document.querySelector('[data-testid="map-picker-address"]')?.value ?? '').length > 0,
      null,
      { timeout: 12000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(600);
  const pName = await page.getByTestId('map-picker-name').inputValue().catch(() => '');
  const pAddr = await page.getByTestId('map-picker-address').inputValue().catch(() => '');
  const p2 = await pz();
  record(
    '카카오맵 · 지도 클릭 → 역지오코딩 주소 자동 입력',
    clicked && pAddr.length > 0 && /[가-힣A-Za-z0-9]/.test(pAddr),
    `이름 "${pName.slice(0, 24)}" · 주소 "${pAddr.slice(0, 42)}"`,
  );
  record('카카오맵 · 지도 클릭 후 줌 유지', p2 === p1, `${p1} → ${p2}`);

  const pbox = await page.locator(`${PICK} [data-map-provider="kakao"]`).first().boundingBox();
  if (pbox) {
    const cx = pbox.x + pbox.width / 2;
    const cy = pbox.y + pbox.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 45, cy - 40, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(1600);
  }
  const p4 = await pz();
  record('카카오맵 · 드래그(중심 이동) 후 줌 유지', p4 === p1, `${p1} → ${p4}`);

  await page.getByTestId('map-picker-name').fill('카카오맵 확인');
  await page.waitForTimeout(700);
  const p5 = await pz();
  record('카카오맵 · 이름 입력(리렌더) 후 줌 유지', p5 === p1, `${p1} → ${p5}`);

  await page.getByTestId('map-picker').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: path.join(ROOT, 'kakao_picker.png') });

  // 검증용으로 고른 장소는 저장하지 않는다.
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(600);

  // ── 5. 해외 일정(오사카) — 카카오 탭 없이 구글맵 자동
  if (LIVE_BASE) {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    await page.getByRole('heading', { name: /오사카 2박 3일/ }).first().click();
  } else {
    await page.goto(`${BASE}/#/plan/plan_osaka`, { waitUntil: 'networkidle' });
  }
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(3600);
  const overseasTabCounts = {
    switch: await page.getByTestId('map-provider-switch').count(),
    kakao: await page.getByTestId('map-provider-kakao').count(),
    google: await page.getByTestId('map-provider-google').count(),
  };
  const overseasProv = (await provider(mapScope).getAttribute('data-map-provider')) ?? '';
  record(
    '해외 일정 · 카카오 탭·전환 탭 숨김',
    overseasTabCounts.switch === 0 && overseasTabCounts.kakao === 0 && overseasTabCounts.google === 0,
    `스위치 ${overseasTabCounts.switch} · 카카오 ${overseasTabCounts.kakao} · 구글 탭 ${overseasTabCounts.google}`,
  );
  // 구글맵 키가 살아 있으면 구글맵, 키·할당량 문제로 실패하면 기본 지도로 폴백(설계) — 둘 다 카카오는 아니다.
  record(
    '해외 일정 · 카카오맵 대신 구글맵 자동(실패 시 기본 지도 폴백)',
    overseasProv === 'google' || overseasProv === 'basic',
    `provider=${overseasProv}${overseasProv === 'basic' ? ' · 구글맵 키 할당량/차단으로 폴백' : ''}`,
  );
  record(
    '해외 일정 · 자동 전환 안내 배지',
    (await page.getByTestId('map-auto-notice').count()) === 1,
    '안내 배지 표시',
  );
  await page.screenshot({ path: path.join(ROOT, 'kakao_timeline.png') });

  // 해외 일정은 v9.9 자동 전환으로 구글맵을 시도한다 — 구글맵 자체 메시지(할당량·리퍼러)는 우리 코드 오류가 아니므로 따로 센다.
  const googleNoise = (text) =>
    /Maps Demo Key limit|BillingNotEnabled|Google Maps JavaScript API error|RefererNotAllowed|maps\.googleapis\.com|IntersectionObserver/i.test(text);
  const appConsoleErrors = consoleErrors.filter((text) => !googleNoise(text));
  const appPageErrors = pageErrors.filter((text) => !googleNoise(text));
  record(
    '콘솔 오류 0건(구글맵 자체 메시지는 제외)',
    appConsoleErrors.length === 0,
    `${appConsoleErrors.length}건${consoleErrors.length - appConsoleErrors.length ? ` · 구글맵 메시지 ${consoleErrors.length - appConsoleErrors.length}건 제외` : ''}${appConsoleErrors.length ? ` · ${appConsoleErrors[0]?.slice(0, 120)}` : ''}`,
  );
  record(
    '페이지 오류 0건(구글맵 자체 예외는 제외)',
    appPageErrors.length === 0,
    `${appPageErrors.length}건${pageErrors.length - appPageErrors.length ? ` · 구글맵 예외 ${pageErrors.length - appPageErrors.length}건 제외` : ''}${appPageErrors.length ? ` · ${appPageErrors[0]?.slice(0, 120)}` : ''}`,
  );
} catch (error) {
  record('실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, 'kakao_error.png') }).catch(() => undefined);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

// 배포 번들에 비밀키가 섞이지 않았는지(지도 키는 도메인 제한 공개 키라 제외)
async function scanBundle() {
  const dir = path.join(ROOT, 'dist', 'assets');
  const patterns = [/service_role/i, /GEMINI_API_KEY/, /SUPABASE_DB_PASSWORD/, /SUPABASE_ACCESS_TOKEN/, /sb_secret/];
  const hits = [];
  let files = [];
  try {
    files = await readdir(dir);
  } catch {
    return { hits: ['dist/assets 없음'], detail: 'dist 없음(빌드 후 실행 필요)' };
  }
  let total = 0;
  for (const file of files) {
    if (!/\.(js|css|html)$/.test(file)) continue;
    const full = path.join(dir, file);
    const info = await stat(full).catch(() => null);
    if (!info || info.size > 8_000_000) continue;
    total += 1;
    const text = await readFile(full, 'utf8').catch(() => '');
    for (const re of patterns) if (re.test(text)) hits.push(`${file}: ${re}`);
  }
  return { hits, detail: `${total}개 번들 파일 · 비밀키 적중 ${hits.length}건` };
}
const secretScan = await scanBundle();
record('번들 비밀키 0건(service_role/Gemini/DB/액세스 토큰)', secretScan.hits.length === 0, secretScan.detail);

const pass = results.filter((r) => r.ok).length;
const out = {
  base: BASE,
  ranAt: new Date().toISOString(),
  pass,
  fail: results.length - pass,
  consoleErrors: consoleErrors.slice(0, 20),
  pageErrors: pageErrors.slice(0, 20),
  results,
};
await writeFile(path.join(ROOT, 'kakao-map-verification.json'), JSON.stringify(out, null, 2)).catch(() => undefined);
console.log(`\n${pass}/${results.length} PASS · BASE ${BASE}`);
console.log(JSON.stringify(results.filter((r) => !r.ok), null, 2));
process.exit(0);
