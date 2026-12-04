/**
 * v21.6 실측 (390×844) — 장소 설명 시트의 작은 지도 → **전체 화면 지도 보기**.
 *
 *   npm run build:demo && node scripts/v216-place-full-map-check.mjs          # 로컬 dist (포트 4173)
 *   node scripts/v216-place-full-map-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 확인하는 것
 *  1) 장소 설명 시트의 **작은 지도(지도 위치 미니맵)를 탭**하면 전체 화면 지도가 열린다(핀 표시).
 *  2) 사진이 표시되는 장소에서도 **`지도 크게 보기`** 버튼으로 전체 지도를 열 수 있다.
 *  3) 전체 지도에서 **드래그 이동 · 기본 지도 ＋/− · 카카오맵 ＋/− · 지도 전환**이 동작한다.
 *  4) 닫기(X) · Escape · 안드로이드 뒤로가기로 **전체 지도만 닫히고 장소 설명 시트는 유지**된다
 *     (그 상태에서 `이 장소 담기` 가 계속 동작한다).
 */
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const DIST = path.join(ROOT, 'dist');
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = argBase ? argBase.slice('--base='.length).replace(/\/$/, '') : 'http://127.0.0.1:4173';
const PORT = 4173;
const stamp = Date.now().toString().slice(-6);
const NAME = `전체지도${stamp}`;
const HANDLE = `fm${stamp}`;
const BOARD = `지도보드${stamp}`;

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 300) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};
const num = (v) => (v == null ? NaN : Number(v));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(DIST, urlPath);
      if (!existsSync(file) || statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

const shot = async (page, name) => {
  await page.screenshot({ path: path.join(ROOT, name) }).catch(() => undefined);
};
const bodyText = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');

async function signInGuest(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page
      .getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ })
      .first()
      .click({ timeout: 40000 })
      .catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) return { ok: true, mode: 'profile' };
      const body = await bodyText(page);
      if ((await page.getByTestId('home-new-plan').count()) > 0 && (await page.getByRole('dialog').count()) === 0) return { ok: true, mode: 'home' };
      if (/시작하지 못했어요|Too many|rate limit|잠시 뒤/.test(body)) return { ok: false, error: body.slice(0, 200) };
      await page.waitForTimeout(1200);
    }
  }
  return { ok: false, error: (await bodyText(page)).slice(0, 200) };
}

async function main() {
  let server = null;
  if (!LIVE) {
    server = await startServer();
    console.log('local dist server on', BASE);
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
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => {
      const text = e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e);
      if (/IntersectionObserver|googleapis|google maps|kakao/.test(text)) return;
      consoleErrors.push(text);
    });
    p.on('console', (m) => {
      if (
        m.type() === 'error' &&
        !/카카오|kakao|google|tile|Failed to load resource|ERR_|IntersectionObserver/.test(m.text())
      ) {
        consoleErrors.push(m.text());
      }
    });
  });
  const page = await ctx.newPage();

  const fullMap = () => page.getByTestId('place-detail-full-map');
  const mapBox = () => page.locator('[data-testid="place-detail-full-map"] [data-map-provider]').first();
  const provider = async () => (await mapBox().getAttribute('data-map-provider')) ?? '';
  const zoomOf = async () => num(await mapBox().getAttribute('data-map-zoom'));
  const centerOf = async () => (await mapBox().getAttribute('data-map-center')) ?? '';
  /** 지도는 열린 뒤 한두 초 안에 타일·핀이 그려진다 — 값이 바뀔 때까지 조금 기다린다. */
  const waitFor = async (read, predicate, timeout = 6000) => {
    const deadline = Date.now() + timeout;
    let last = await read();
    while (Date.now() < deadline) {
      if (predicate(last)) return last;
      await page.waitForTimeout(400);
      last = await read();
    }
    return last;
  };
  /** 지도 타일 이미지가 다 도착할 때까지 기다린다(대표 스크린샷이 빈 타일로 찍히지 않게). */
  const settleTiles = async (timeout = 10000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const pending = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="place-detail-full-map"]');
        return [...(root?.querySelectorAll('img') ?? [])].filter((i) => !i.complete || i.naturalWidth === 0).length;
      });
      if (pending === 0) break;
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(700);
  };
  const detailOpen = async () => (await page.getByTestId('place-detail-sheet').count()) === 1;

  /** 검색 결과를 차례로 열어 설명 시트의 썸네일 종류(minimap/photo)를 확인한다. */
  const openDetailWith = async (queries, want) => {
    for (const query of queries) {
      await page.getByTestId('stash-add-search').fill(query);
      await page.waitForTimeout(3200);
      const count = await page.getByTestId('stash-add-result').count();
      for (let i = 0; i < Math.min(count, 4); i += 1) {
        const row = page.getByTestId('stash-add-result').nth(i);
        const name = (await row.getAttribute('data-name')) ?? '';
        await row.getByTestId('stash-add-result-body').click();
        await page.waitForTimeout(2800);
        if ((await page.getByTestId('place-detail-sheet').locator(`[data-thumb="${want}"]`).count()) > 0) {
          return { name, found: true };
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(800);
      }
    }
    return { name: '', found: false };
  };

  try {
    // ---------- 0. 게스트 로그인 + 보드 ----------
    const signin = await signInGuest(page);
    record('게스트 로그인', signin.ok, signin.error ?? signin.mode);
    if (signin.mode === 'profile') {
      await page.getByTestId('profile-name').fill(NAME);
      await page.getByTestId('profile-handle').fill(HANDLE);
      await page.waitForTimeout(1500);
      await page.getByTestId('profile-save').click();
      await page.waitForTimeout(3500);
      await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
    }

    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3200);
    if (await page.getByRole('button', { name: /새 보드/ }).count()) {
      await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 20000 }).catch(() => undefined);
      await page.getByTestId('stash-board-name').fill(BOARD).catch(() => undefined);
      await page.getByTestId('stash-board-create').click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(2800);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
    }
    await page.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    await page.getByTestId('stash-add-sheet').waitFor({ timeout: 15000 });

    // ---------- 1. 작은 지도 탭 → 전체 지도 ----------
    const picked = await openDetailWith(['성수', '서울숲', '광장시장', '경복궁', '을지로'], 'minimap');
    const placeName = picked.name;
    record('장소명 → 설명 시트 · 작은 지도(미니맵) 표시', (await detailOpen()) && picked.found, placeName);
    const thumbMap = page.getByTestId('place-detail-thumb-map');
    record('미니맵 썸네일이 탭 가능한 버튼', (await thumbMap.count()) === 1, `버튼=${await thumbMap.count()}`);
    await page.waitForTimeout(3000);
    await shot(page, 'v216_place_sheet_minimap.png');

    await thumbMap.click();
    await fullMap().waitFor({ timeout: 12000 });
    await mapBox().waitFor({ timeout: 12000 });
    await page.waitForTimeout(2600);
    const fullName = await page.getByTestId('place-detail-full-map-name').innerText().catch(() => '');
    record('작은 지도 탭 → 전체 지도 열림', (await fullMap().count()) === 1 && fullName.includes(placeName), `이름=${fullName}`);

    const pinCount = await waitFor(
      () => page.locator('[data-testid="place-detail-full-map"] .mp-pin').count(),
      (n) => n >= 1,
      4000,
    );
    const hasCoords = (await fullMap().getAttribute('data-place-has-coords')) === '1';
    const firstProvider = await provider();
    // 기기에 저장된 지도(기본값 = 구글맵 키가 있으면 구글맵)로 열린다. 구글맵은 자체 핀·확대 버튼을 쓴다.
    record(
      '전체 지도가 이 장소 좌표로 열림',
      hasCoords && (firstProvider === 'google' || pinCount >= 1),
      `지도=${firstProvider} · 핀=${pinCount} · 좌표=${hasCoords}`,
    );
    record('전체 지도가 화면을 덮음(전체 화면)', await fullMap().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.width >= window.innerWidth - 1 && r.height >= window.innerHeight - 1;
    }), '');

    const switchTabs = await page.locator('[data-testid^="place-detail-full-map-provider-"]').count();
    record('전체 지도에 지도 전환 탭(기본·구글·카카오)', switchTabs >= 3, `${switchTabs}개`);
    await settleTiles();
    await shot(page, 'v216_place_full_map.png');

    // ---------- 2. 기본 지도 확대·축소 + 드래그 ----------
    // 처음 열 때는 기기에 저장된 지도(기본값 = 구글맵)로 그려진다 — 여기서는 기본 지도(Leaflet)로 바꿔 실측한다.
    await page.getByTestId('place-detail-full-map-provider-basic').click({ timeout: 10000 });
    const basicProvider = await waitFor(provider, (p) => p === 'basic', 10000);
    const pinOnBasic = await waitFor(
      () => page.locator('[data-testid="place-detail-full-map"] .mp-pin').count(),
      (n) => n >= 1,
      8000,
    );
    record('기본 지도로 전환 + 이 장소 핀', basicProvider === 'basic' && pinOnBasic >= 1, `${basicProvider} · 핀=${pinOnBasic}`);
    const basicZoom0 = await zoomOf();
    const center0 = await centerOf();
    await page
      .locator('[data-testid="place-detail-full-map"] .leaflet-control-zoom-in')
      .click({ timeout: 10000 })
      .catch((error) => console.log('zoom-in click', String(error).slice(0, 120)));
    const basicZoomIn = await waitFor(zoomOf, (z) => z > basicZoom0);
    await page
      .locator('[data-testid="place-detail-full-map"] .leaflet-control-zoom-out')
      .click({ timeout: 10000 })
      .catch((error) => console.log('zoom-out click', String(error).slice(0, 120)));
    const basicZoomOut = await waitFor(zoomOf, (z) => z < basicZoomIn);
    record('기본 지도 ＋ / − 확대·축소', basicZoomIn > basicZoom0 && basicZoomOut < basicZoomIn, `${basicZoom0}→${basicZoomIn}→${basicZoomOut}`);

    const box = await mapBox().boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - 70, box.y + box.height / 2 - 60, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(1400);
    }
    const center1 = await centerOf();
    record('전체 지도 드래그 이동', Boolean(center1) && center1 !== center0, `${center0} → ${center1}`);
    const zoomAfterDrag = await zoomOf();
    record('드래그 후에도 배율 유지', zoomAfterDrag === basicZoomOut, `${basicZoomOut} → ${zoomAfterDrag}`);

    // ---------- 3. 카카오맵 전환 + ＋/− ----------
    await page.getByTestId('place-detail-full-map-provider-kakao').click({ timeout: 12000 });
    await page.waitForTimeout(3400);
    const kakaoProvider = await waitFor(provider, (p) => p === 'kakao', 9000);
    const kakaoZoom0 = await zoomOf();
    const zoomCtl = await fullMap().getByTestId('map-zoom-controls').isVisible().catch(() => false);
    await fullMap().getByTestId('map-zoom-in').click({ timeout: 8000 });
    const kakaoZoom1 = await waitFor(zoomOf, (z) => z > kakaoZoom0);
    await fullMap().getByTestId('map-zoom-out').click({ timeout: 8000 });
    const kakaoZoom2 = await waitFor(zoomOf, (z) => z < kakaoZoom1);
    record(
      '카카오맵 전환 + ＋/− 확대·축소',
      kakaoProvider === 'kakao' && zoomCtl && kakaoZoom1 > kakaoZoom0 && kakaoZoom2 < kakaoZoom1,
      `${kakaoProvider} · ${kakaoZoom0}→${kakaoZoom1}→${kakaoZoom2}`,
    );
    // 카카오 타일이 다 그려질 때까지 두고 찍는다(타일은 늦게 채워진다).
    await settleTiles(12000);
    await shot(page, 'v216_place_full_map_kakao.png');
    await page.getByTestId('place-detail-full-map-provider-basic').click({ timeout: 12000 });
    const backToBasic = await waitFor(provider, (p) => p === 'basic', 9000);
    const keepZoom = await zoomOf();
    record('전체 지도에서 기본 지도로 되돌리기', backToBasic === 'basic', `${backToBasic} · zoom=${keepZoom}`);

    // ---------- 4. 닫기(X) → 전체 지도만 닫힘 ----------
    await page.getByTestId('place-detail-full-map-close').click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    record('X 로 닫으면 전체 지도만 닫힘', (await fullMap().count()) === 0 && (await detailOpen()), `지도=${await fullMap().count()} · 시트=${await detailOpen()}`);

    // ---------- 5. '지도 크게 보기' 버튼 + Escape ----------
    await page.getByTestId('place-detail-map-expand').click({ timeout: 8000 });
    await fullMap().waitFor({ timeout: 10000 });
    await page.waitForTimeout(1600);
    record('`지도 크게 보기` 버튼 → 전체 지도', (await fullMap().count()) === 1, '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    record('Escape → 전체 지도만 닫힘', (await fullMap().count()) === 0 && (await detailOpen()), `지도=${await fullMap().count()} · 시트=${await detailOpen()}`);

    // ---------- 6. 안드로이드 뒤로가기 → 전체 지도만 닫힘 ----------
    await page.getByTestId('place-detail-map-expand').click({ timeout: 8000 });
    await fullMap().waitFor({ timeout: 10000 });
    await page.waitForTimeout(1600);
    await page.evaluate(() => window.history.back());
    await page.waitForTimeout(1600);
    record('뒤로가기 → 전체 지도만 닫힘 · 시트 유지', (await fullMap().count()) === 0 && (await detailOpen()), `지도=${await fullMap().count()} · 시트=${await detailOpen()}`);

    // 닫힌 뒤에도 시트의 담기가 그대로 동작한다
    await page.getByTestId('place-detail-save').click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    record('전체 지도 닫은 뒤 `이 장소 담기` 동작', (await page.getByTestId('place-detail-saved').count()) === 1, '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    record('설명 시트 닫아도 장소 담기 시트 유지', (await page.getByTestId('stash-add-sheet').count()) === 1, '');

    // ---------- 7. 사진이 있는 장소 — 버튼으로 전체 지도 ----------
    const photoPicked = await openDetailWith(['경복궁', '광장시장', '서울숲', '성수', '을지로'], 'photo');
    const photoPlace = photoPicked.name;
    if (photoPicked.found) {
      const expandVisible = await page.getByTestId('place-detail-map-expand').isVisible().catch(() => false);
      await page.getByTestId('place-detail-map-expand').click({ timeout: 8000 });
      await fullMap().waitFor({ timeout: 10000 });
      await page.waitForTimeout(2200);
      record(`사진 있는 장소(${photoPlace}) — '지도 크게 보기'로 전체 지도`, expandVisible && (await fullMap().count()) === 1, '');
      const photoMapName = await page.getByTestId('place-detail-full-map-name').innerText().catch(() => '');
      record('사진 장소 전체 지도 — 이름·핀 일치', photoMapName.includes(photoPlace), `${photoMapName}`);
      await settleTiles();
      await shot(page, 'v216_place_full_map_photo_place.png');
      await page.getByTestId('place-detail-full-map-close').click({ timeout: 8000 });
      await page.waitForTimeout(1000);
      record('사진 장소 — 닫으면 설명 시트 유지', (await detailOpen()) && (await fullMap().count()) === 0, '');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
    } else {
      record('사진 있는 장소 — 지도 크게 보기 확인', false, '사진이 뜬 검색 결과를 못 찾음');
    }

    await page.getByTestId('stash-add-done').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(2400);
  } finally {
    const file = path.join(ROOT, 'v216-place-full-map-verification.json');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      JSON.stringify(
        { at: new Date().toISOString(), base: BASE, live: LIVE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) },
        null,
        1,
      ),
    );
    const pass = results.filter((r) => r.ok).length;
    const fail = results.filter((r) => !r.ok).length;
    console.log(`\n=== v21.6 전체 지도 보기 실측 === 통과 ${pass} · 실패 ${fail}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
    await browser.close();
    if (server) server.close();
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
