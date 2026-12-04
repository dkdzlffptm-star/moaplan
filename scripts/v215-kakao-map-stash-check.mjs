/**
 * v21.5 실측 (390×844) — 카카오맵 확대·지도 담기 전수 + 장소명 → 설명 시트 / ＋ 담기 분리.
 *
 *   npm run build:demo && node scripts/v215-kakao-map-stash-check.mjs          # 로컬 dist (포트 4173)
 *   node scripts/v215-kakao-map-stash-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 확인하는 것
 *  1) 보관함 「장소 담기」 — 장소명을 누르면 **담기지 않고** 설명 시트(사진/미니맵·카테고리·주소·좌표·지도 앱)가 열린다.
 *     설명 시트의 `이 장소 담기` 또는 카드의 `＋ 담기` 로만 담긴다(담김 ✓ · 연속 담기).
 *  2) 지도에서 보관함에 담기 — 기본/카카오/구글 전환, 카카오맵 **확대(+)·축소(−)·휠·더블클릭**,
 *     지도 크기 조절, 지도 탭 핀, 가운데 선택, 주변 추천, 지도 내 검색, 부가 정보 펼치기, 이 위치 담기.
 *  3) 지도 검색 결과 — 장소명 → 설명 시트(담기지 않음), ＋ 담기 → 담김, 확대 배율이 지도 전환·핀찍기·크기 조절 후에도 유지.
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
const NAME = `점검${stamp}`;
const HANDLE = `ck${stamp}`;
const BOARD = `점검보드${stamp}`;
const DIRECT = `이름만장소${stamp}`;
const PIN_NAME = `지도핀${stamp}`;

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
      if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
      consoleErrors.push(text);
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|tile|Failed to load resource|ERR_|IntersectionObserver/.test(m.text())) {
        consoleErrors.push(m.text());
      }
    });
  });
  const page = await ctx.newPage();

  const picker = () => page.getByTestId('map-picker');
  const mapScope = () => page.locator('[data-testid="map-picker"] [data-map-provider]').first();
  const provider = async () => (await mapScope().getAttribute('data-map-provider')) ?? '';
  const zoomOf = async () => num(await mapScope().getAttribute('data-map-zoom'));
  const centerOf = async () => (await mapScope().getAttribute('data-map-center')) ?? '';
  const zoomBtn = (which) => picker().getByTestId(which);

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

    // ---------- 1. 장소 담기 — 장소명 = 설명, ＋ = 담기 ----------
    await page.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    await page.getByTestId('stash-add-sheet').waitFor({ timeout: 15000 });
    await page.getByTestId('stash-add-search').fill('성수');
    await page.waitForTimeout(3000);
    const resultCount = await page.getByTestId('stash-add-result').count();
    record('검색 결과 표시', resultCount >= 2, `${resultCount}건`);
    await shot(page, 'v215_search_buttons.png');

    const row0 = page.getByTestId('stash-add-result').nth(0);
    const row0Name = (await row0.getAttribute('data-name')) ?? '';
    const countBefore = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await row0.getByTestId('stash-add-result-body').click();
    await page.waitForTimeout(1400);
    const detailOpen = await page.getByTestId('place-detail-sheet').count();
    const detailName = await page.getByTestId('place-detail-name').innerText().catch(() => '');
    record('장소명 클릭 → 설명 시트 열림', detailOpen === 1 && detailName.includes(row0Name), `시트=${detailOpen} · ${detailName}`);
    record('장소명 클릭만으로는 담기지 않음', (await row0.getAttribute('data-saved')) === '0' && !/[0-9]+곳/.test(countBefore), `data-saved=${await row0.getAttribute('data-saved')}`);

    const addr = (await page.getByTestId('place-detail-full-address').innerText().catch(() => '')).trim();
    const coords = (await page.getByTestId('place-detail-coords').innerText().catch(() => '')).trim();
    const openLinks = await page.getByTestId('place-detail-open-row').locator('a').count();
    record('설명 시트 — 전체 주소·좌표·지도 앱', Boolean(addr) && /[0-9]/.test(coords) && openLinks >= 3, `주소=${addr.slice(0, 40)} · 좌표=${coords} · 앱=${openLinks}`);
    await shot(page, 'v215_place_detail_sheet.png');

    await page.getByTestId('place-detail-save').click();
    await page.waitForTimeout(2200);
    record('설명 시트에서 담기 → 담김 ✓', (await page.getByTestId('place-detail-saved').count()) === 1 && (await row0.getAttribute('data-saved')) === '1', '');

    await page.getByRole('dialog', { name: '장소 설명' }).getByRole('button', { name: '닫기' }).click({ timeout: 12000 }).catch(async () => {
      await page.keyboard.press('Escape');
    });
    await page.waitForTimeout(900);
    record('설명 닫아도 장소 담기 시트 유지', (await page.getByTestId('stash-add-sheet').count()) === 1, '');

    const row1 = page.getByTestId('stash-add-result').nth(1);
    const row1Name = (await row1.getAttribute('data-name')) ?? '';
    await row1.getByTestId('stash-add-add').click();
    await page.waitForTimeout(2200);
    const countText = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record('카드 ＋ 담기 → 담김 ✓ · 시트 유지', (await row1.getAttribute('data-saved')) === '1' && /2곳/.test(countText), countText);

    // 두 번째 행은 장소명 → 설명 → 이 장소 담기 경로
    await page.getByTestId('stash-add-search').fill('서울숲');
    await page.waitForTimeout(2600);
    const dRow = page.getByTestId('stash-add-result').nth(0);
    const dRowName = (await dRow.getAttribute('data-name')) ?? '';
    await dRow.getByTestId('stash-add-result-body').click();
    await page.waitForTimeout(1300);
    await page.getByTestId('place-detail-save').click();
    await page.waitForTimeout(2000);
    record(`설명 시트 담기(${dRowName})`, (await page.getByTestId('place-detail-saved').count()) === 1, '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);

    // 이름만으로 바로 담기
    await page.getByTestId('stash-add-search').fill(DIRECT);
    await page.waitForTimeout(2400);
    await page.getByTestId('stash-add-direct').click();
    await page.waitForTimeout(2200);
    const countAfterDirect = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record('이름만으로 바로 담기 유지', /4곳/.test(countAfterDirect), countAfterDirect);

    await page.getByTestId('stash-add-done').click();
    await page.waitForTimeout(2800);
    const boardBody = await bodyText(page);
    record('보드에 담은 장소 표시', boardBody.includes(row0Name) && boardBody.includes(row1Name) && boardBody.includes(DIRECT), '');

    // ---------- 2. 지도에서 보관함에 담기 ----------
    await page.getByTestId('stash-map-add').first().click({ timeout: 20000 });
    await picker().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    const tabs = await page.locator('[data-testid^="map-picker-provider-"]').count();
    record('지도 전환 탭(기본·구글·카카오)', tabs >= 3, `${tabs}개`);

    // 기본 지도 — 확대/축소
    // 처음 열 때는 기기에 저장된 지도(키가 있으면 기본값 = 구글맵)로 그려진다.
    // '기본 지도' 확대·축소를 재는 단계이므로 먼저 기본 지도 탭을 눌러 확실히 Leaflet 으로 그린 뒤 잰다.
    await page.getByTestId('map-picker-provider-basic').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(2400);
    const basicBefore = await zoomOf();
    await picker().locator('.leaflet-control-zoom-in').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1000);
    const basicIn = await zoomOf();
    await picker().locator('.leaflet-control-zoom-out').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1000);
    const basicOut = await zoomOf();
    record('기본 지도 확대/축소', basicIn > basicBefore && basicOut < basicIn, `${basicBefore}→${basicIn}→${basicOut}`);

    // 카카오맵 — 확대(+)·축소(−)
    await page.getByTestId('map-picker-provider-kakao').click({ timeout: 10000 });
    await page.waitForTimeout(3200);
    const kakaoZoom0 = await zoomOf();
    const zoomCtl = await zoomBtn('map-zoom-controls').isVisible().catch(() => false);
    await zoomBtn('map-zoom-in').click();
    await page.waitForTimeout(1100);
    const kakaoZoom1 = await zoomOf();
    await zoomBtn('map-zoom-out').click();
    await zoomBtn('map-zoom-out').click();
    await page.waitForTimeout(1300);
    const kakaoZoom2 = await zoomOf();
    record('카카오맵 확대(+)·축소(−) 버튼', (await provider()) === 'kakao' && zoomCtl && kakaoZoom1 > kakaoZoom0 && kakaoZoom2 < kakaoZoom1, `${await provider()} · ${kakaoZoom0}→${kakaoZoom1}→${kakaoZoom2}`);

    // 카카오맵 — 휠 확대
    const cbox = await mapScope().boundingBox();
    if (cbox) {
      await page.mouse.move(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2);
      await page.mouse.wheel(0, -600);
      await page.waitForTimeout(1300);
    }
    const kakaoWheel = await zoomOf();
    record('카카오맵 휠 확대', kakaoWheel > kakaoZoom2, `${kakaoZoom2}→${kakaoWheel}`);

    // 카카오맵 — 더블클릭 확대
    if (cbox) {
      await page.mouse.dblclick(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2);
      await page.waitForTimeout(1200);
    }
    const kakaoDbl = await zoomOf();
    record('카카오맵 더블클릭 확대', kakaoDbl > kakaoWheel, `${kakaoWheel}→${kakaoDbl}`);

    // 지도 탭 → 핀 · 확대 배율 유지
    if (cbox) await page.mouse.click(cbox.x + cbox.width * 0.42, cbox.y + cbox.height * 0.45);
    await page.waitForTimeout(2600);
    const tappedName = await page.getByTestId('map-picker-name').inputValue().catch(() => '');
    const afterTapZoom = await zoomOf();
    record('지도 탭 → 핀 + 주소/이름 채움', Boolean(tappedName) && afterTapZoom === kakaoDbl, `이름=${tappedName.slice(0, 24)} · zoom=${kakaoDbl}→${afterTapZoom}`);

    // 지도 크기 조절 — 핸들 드래그
    const handle = picker().getByTestId('map-picker-resize');
    const hBefore = num(await handle.getAttribute('data-map-height'));
    await handle.scrollIntoViewIfNeeded().catch(() => undefined);
    const hBox = await handle.boundingBox();
    if (hBox) {
      await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2 + 110, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(1500);
    }
    const hAfter = num(await handle.getAttribute('data-map-height'));
    const afterResizeZoom = await zoomOf();
    record('지도 크기 조절(카카오) + 배율 유지', hAfter > hBefore + 40 && afterResizeZoom === afterTapZoom, `높이 ${hBefore}→${hAfter} · zoom ${afterTapZoom}→${afterResizeZoom}`);

    // 지도 가운데 선택
    await picker().getByTestId('map-picker-center').click();
    await page.waitForTimeout(2400);
    const centerPickName = await page.getByTestId('map-picker-name').inputValue().catch(() => '');
    const footerPick = (await picker().innerText().catch(() => '')).includes('선택 위치');
    record('지도 가운데 선택', Boolean(centerPickName) && footerPick, `이름=${centerPickName.slice(0, 24)}`);

    // 주변 추천 스팟
    const spot = picker().getByTestId('map-picker-nearby').locator('button').first();
    await spot.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2200);
    const spotName = await page.getByTestId('map-picker-name').inputValue().catch(() => '');
    record('주변 추천 스팟 선택', Boolean(spotName), `이름=${spotName.slice(0, 24)}`);
    await shot(page, 'v215_kakao_map_zoom.png');

    // 지도 전환 — 기본으로 바꿔도 보던 배율 유지
    const zoomBeforeSwitch = await zoomOf();
    await page.getByTestId('map-picker-provider-basic').click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    const basicKeep = await zoomOf();
    record('지도 전환 후 배율 유지', (await provider()) === 'basic' && Math.abs(basicKeep - zoomBeforeSwitch) <= 1, `${zoomBeforeSwitch}→${basicKeep}`);

    // 구글맵 — 한도 소진 시 기본 지도 폴백 + 안내
    await page.getByTestId('map-picker-provider-google').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(5200);
    const googleProvider = await provider();
    const fallback = await page.getByTestId('map-picker-fallback-notice').count();
    record(
      '구글맵 전환(실패 시 기본 지도 + 안내)',
      googleProvider === 'google' || (googleProvider === 'basic' && fallback === 1),
      `${googleProvider} · 안내=${fallback}`,
    );

    // 다시 카카오맵
    await page.getByTestId('map-picker-provider-kakao').click({ timeout: 10000 });
    await page.waitForTimeout(3000);
    record('카카오맵 재전환 + 확대 버튼', (await provider()) === 'kakao' && (await zoomBtn('map-zoom-in').isVisible().catch(() => false)), await provider());

    // 지도 내 검색 — 장소명 = 설명(담기지 않음), ＋ = 담김
    await page.getByTestId('map-picker-search').fill('성수');
    await page.waitForTimeout(3200);
    const mapResults = await page.getByTestId('map-picker-result').count();
    let detailOnlyRow = null;
    for (let i = 0; i < mapResults; i += 1) {
      const row = page.getByTestId('map-picker-result').nth(i);
      const wrapper = row.locator('xpath=..');
      const saved = (await wrapper.getByTestId('map-picker-quick-added').count()) > 0;
      if (!saved) {
        detailOnlyRow = row;
        break;
      }
    }
    record('지도 검색 결과 표시', mapResults >= 2, `${mapResults}건`);
    let mapDetailName = '';
    if (detailOnlyRow) {
      mapDetailName = (await detailOnlyRow.getAttribute('data-name')) ?? '';
      const wrapper = detailOnlyRow.locator('xpath=..');
      await detailOnlyRow.click();
      await page.waitForTimeout(1500);
      const opened = await page.getByTestId('map-picker-detail-sheet').count();
      const stillUnsaved = (await wrapper.getByTestId('map-picker-quick-added').count()) === 0;
      record('지도 검색 — 장소명 → 설명 시트(담기지 않음)', opened === 1 && stillUnsaved, `${mapDetailName} · 시트=${opened}`);
      await page.getByTestId('map-picker-detail-save').click();
      await page.waitForTimeout(2400);
      record('설명 시트에서 담기 → 담김 ✓', (await page.getByTestId('map-picker-detail-saved').count()) === 1, '');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(900);
      record('설명 닫아도 지도 시트 유지', (await picker().count()) === 1, '');
    } else {
      record('지도 검색 — 장소명 → 설명 시트(담기지 않음)', false, '저장 안 된 결과가 없음');
    }

    // 다른 결과는 ＋ 담기로 바로
    let plusRow = null;
    for (let i = 0; i < mapResults; i += 1) {
      const row = page.getByTestId('map-picker-result').nth(i);
      const wrapper = row.locator('xpath=..');
      if ((await wrapper.getByTestId('map-picker-quick-add').count()) > 0) {
        plusRow = wrapper.getByTestId('map-picker-quick-add');
        break;
      }
    }
    if (plusRow) {
      await plusRow.click();
      await page.waitForTimeout(2400);
      record('지도 검색 — ＋ 담기 → 담김 ✓', (await page.getByTestId('map-picker-quick-added').count()) > 0, '');
    } else {
      record('지도 검색 — ＋ 담기 → 담김 ✓', false, '＋ 버튼 대상 없음');
    }
    await page.screenshot({ path: path.join(ROOT, 'v215_map_search_saved.png') }).catch(() => undefined);

    // 부가 정보 펼치기
    await picker().getByTestId('map-picker-details-toggle').click();
    await page.waitForTimeout(700);
    const regionVisible = (await picker().getByTestId('map-picker-region').count()) === 1;
    const categoryVisible = (await picker().getByText('카테고리').count()) > 0;
    record('부가 정보(지역·카테고리) 펼치기', regionVisible && categoryVisible, `지역=${regionVisible}`);

    // 이 위치 담기
    await page.getByTestId('map-picker-name').fill(PIN_NAME);
    await page.getByTestId('map-picker-save').click();
    await page.waitForTimeout(3600);
    const sheetClosed = (await picker().count()) === 0;
    const afterSaveBody = await bodyText(page);
    record('이 위치 담기 → 보관함 저장', sheetClosed && afterSaveBody.includes(PIN_NAME), `닫힘=${sheetClosed}`);

    // ---------- 3. 요약 ----------
  } finally {
    const file = path.join(ROOT, 'v215-kakao-map-stash-verification.json');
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
    console.log(`\n=== v21.5 카카오맵·장소 담기 실측 === 통과 ${pass} · 실패 ${fail}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
    await browser.close();
    if (server) server.close();
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
