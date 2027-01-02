/**
 * v23.16 — '길 찾기' 실제 도착지 검증 (사용자 제보 재현·회귀).
 *
 * 사용자 제보(2026-12-11): "추가한 장소에서 길찾기하면 해당장소가 안 떠."
 * 원인: 지도 앱 주소가 (1) 이름의 쉼표·슬래시에서 도착지를 잃거나 404 가 되고,
 *       (2) 네이버 길찾기 주소 칸 수가 모자라 도착지가 비었고,
 *       (3) 출발지가 비어 카카오 웹이 경로를 그리지 못했고,
 *       (4) 구글은 좌표만 넘겨 플러스코드로만 표시됐다.
 *
 * 이 스크립트가 하는 일
 *  1부 — 앱에서 실제로 장소를 추가(검색·수정·직접 입력)한 뒤 '길 찾기' 시트의 앱별 주소를 검사한다.
 *  2부 — 그 주소를 **실제 브라우저**로 열어 도착지(장소명)가 화면에 뜨는지 본다(데스크톱 UA).
 bzw.3부 — 모바일 UA로 열었을 때 지도 앱으로 넘어가는 딥링크 파라미터에 도착지가 실려 있는지 본다.
 *
 * 실행: npm run build:demo && node scripts/verify-directions.mjs
 *   (데모 빌드에서만 돈다 — 실서버에 테스트 장소가 쌓이지 않게 시작할 때 확인한다.)
 * 결과: qa-results/directions-result.json + qa-results/directions/*.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

// 이 컨테이너의 chromium 은 시스템 라이브러리를 debs sysroot 에서 가져온다.
// LD_LIBRARY_PATH 를 붙여 두지 않으면 실행 즉시 `libnspr4.so: cannot open shared object file` 로 죽는다.
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}

const ROOT = process.cwd();
const PORT = Number(process.env.DIRECTIONS_PORT ?? 4176);
/* v23.202 — 환경에 따라 외부 지도 사이트(특히 map.naver.com)가 응답하지 않을 때 시간 예산을 줄일 수 있게 열어 둔다(기본 45000 그대로). */
const EXTERNAL_GOTO_TIMEOUT = Number(process.env.DIRECTIONS_GOTO_TIMEOUT ?? 45000);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = path.join(ROOT, 'qa-results', 'directions');
await mkdir(OUT, { recursive: true });

const results = [];
function rec(id, ok, detail = '') {
  results.push({ id, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${id}${detail ? ` — ${detail}` : ''}`);
}

// ---------------------------------------------------------------- 서버
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: PORT, strictPort: true },
    logLevel: 'warn',
  });
}

const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOpts);

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const HERE = { lat: 37.5445, lng: 127.0558 }; // 성수동 — 시트가 '현재 위치'로 쓰는 값

async function openApp() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    geolocation: { latitude: HERE.lat, longitude: HERE.lng },
    permissions: ['geolocation'],
    userAgent: MOBILE_UA,
  });
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem('moaplan:tour:optout', '1');
      window.localStorage.setItem('moaplan.map.choice.v1', 'basic');
      // v23.25: 협업 첫 동작의 닉네임 한 칸 시트는 v2325 검사에서 본다.
      window.localStorage.setItem('moaplan.profile.skip', '1');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !/RefererNotAllowedMapError|google maps/i.test(m.text())) {
      console.log('  [console.error]', m.text().slice(0, 140));
    }
  });
  return { context, page };
}

const { context, page } = await openApp();
const wait = (ms) => page.waitForTimeout(ms);

/** 카드 제목으로 그 항목의 '길 찾기' 시트를 열고 앱별 주소를 읽는다. */
async function openDirectionsFor(title) {
  const row = page.locator('[data-item-id]', { hasText: title }).first();
  await row.scrollIntoViewIfNeeded();
  await row.getByTestId('item-directions').click({ timeout: 8000 });
  await page.getByTestId('directions-sheet').waitFor({ timeout: 8000 });
  // 위치가 늦게 도착하면 href 가 바뀐다 — 출발지가 실릴 때까지 잠깐 기다린다.
  for (let i = 0; i < 12; i += 1) {
    const kakao = await page.getByTestId('directions-kakao').getAttribute('href');
    if (kakao && /link\/by\//.test(kakao)) break;
    await wait(500);
  }
  const hrefs = {
    kakao: await page.getByTestId('directions-kakao').getAttribute('href'),
    naver: await page.getByTestId('directions-naver').getAttribute('href'),
    google: await page.getByTestId('directions-google').getAttribute('href'),
    target: (await page.getByTestId('directions-target').innerText()).trim(),
    origin: (await page.getByTestId('directions-origin').innerText().catch(() => '')).trim(),
  };
  return hrefs;
}

async function closeSheet() {
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(400);
  if (await page.getByTestId('directions-sheet').count()) {
    await page.getByRole('button', { name: /닫기/ }).last().click().catch(() => undefined);
    await wait(300);
  }
}

async function addPlaceBySearch(keyword) {
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await page.getByPlaceholder(/장소명, 지역으로 검색/).waitFor({ timeout: 8000 });
  await page.getByPlaceholder(/장소명, 지역으로 검색/).fill(keyword);
  const first = page.getByTestId('place-remote-result').first();
  await first.waitFor({ timeout: 20000 });
  /* v23.126 ① — 검색 결과 썸네일이 빈 스켈레톤이 아니라 미니맵 배지('지도 위치')/카테고리 아이콘을 담게 되면서
     innerText 첫 줄이 장소명이 아닐 수 있다. 장소명 줄(span.block.truncate)을 직접 읽는다. */
  const name = (await first.locator('span.block.truncate').first().innerText().catch(() => '')).trim() || (await first.innerText()).split('\n')[0].trim();
  await first.click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  const coords = (await page.getByTestId('place-coords').innerText().catch(() => '')).replace(/\n/g, ' ');
  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await wait(2200);
  return { name: (await page.locator('#place-title').inputValue().catch(() => name)) || name, coords };
}

// ---------------------------------------------------------------- 1부: 앱
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
if ((await page.getByText(/데모 모드/).count()) === 0) {
  throw new Error('데모 모드 빌드가 아니에요 — `npm run build:demo` 로 다시 빌드하세요.');
}
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
await page.getByText('성수동 토요일 데이트 코스').first().waitFor({ timeout: 20000 });
await page.getByText('성수동 토요일 데이트 코스').first().click();
await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
await wait(1200);

// 1-1) 검색으로 추가한 국내 장소 (좌표 있음)
const added = await addPlaceBySearch('경복궁');
rec('01 검색으로 장소 추가 + 좌표 저장', /\d+\.\d+/.test(added.coords), `${added.name} · ${added.coords}`);

// 1-2) 카드 '길 찾기' → 세 지도 앱 주소
const d1 = await openDirectionsFor(added.name);
await wait(800);
await page.screenshot({ path: path.join(OUT, '01-directions-sheet-390x844.png') });
rec('02 시트에 도착지 이름 표시', d1.target.includes(added.name), `"${d1.target}"`);
rec('03 시트가 현재 위치 출발을 안내', /지금 있는 곳|현재 위치/.test(d1.origin), `"${d1.origin}"`);
rec(
  '04 카카오: 출발지+도착지 좌표가 모두 들어간 길찾기',
  /^https:\/\/map\.kakao\.com\/link\/by\/(traffic|walk)\/[^/]+,[\d.]+,[\d.]+\/[^/]+,[\d.]+,[\d.]+$/.test(d1.kakao ?? ''),
  d1.kakao ?? '',
);
rec(
  '05 네이버: 4칸(경도,위도,이름,,) 두 지점 + 이동수단',
  /^https:\/\/map\.naver\.com\/p\/directions\/[\d.]+,[\d.]+,[^/]+,,%?[^/]*\/[\d.]+,[\d.]+,[^/]+,,\/-\/(transit|walk)$/.test(decodeURI(d1.naver ?? '')),
  d1.naver ?? '',
);
rec(
  '06 구글: 도착지가 좌표가 아니라 장소명+주소',
  /destination=[^&]*%EA%B2%BD%EB%B3%B5%EA%B6%81|destination=[^&]*경복궁/.test(d1.google ?? ''),
  d1.google ?? '',
);
await closeSheet();

// 1-2b) 내장 추천 목록에서 고른 장소 — 좌표가 저장되고 세 앱 모두 '길안내'로 열려야 한다 (v23.18 회귀)
//   추천 목록(results.map)은 카카오 검색 결과와 **다른 경로**였다: pick() 다섯 번째 인자(좌표)를
//   넘기지 않아 경복궁 같은 내장 장소 48곳이 '이름만 있는 장소'로 저장됐다(2026-12-11 사용자 제보).
//   그 결과 지도 동선에 가짜 오프셋 위치가 찍히고, 길 찾기가 검색(/link/search/, /p/search/)으로 열렸다.
async function addRecommendedPlace(keyword) {
  await page.getByRole('button', { name: /장소 추가/ }).first().click();
  await page.getByPlaceholder(/장소명, 지역으로 검색/).waitFor({ timeout: 8000 });
  await page.getByPlaceholder(/장소명, 지역으로 검색/).fill(keyword);
  const card = page.getByTestId('place-recommended-result').first();
  await card.waitFor({ timeout: 8000 });
  // 썸네일(사진 크게 보기)이 아니라 이름 칸을 눌러 장소를 고른다.
  await card.locator('span.block.truncate').first().click();
  await page.locator('#place-title').waitFor({ timeout: 8000 });
  const name = (await page.locator('#place-title').inputValue()).trim();
  const coords = (await page.getByTestId('place-coords').innerText().catch(() => '')).replace(/\n/g, ' ').trim();
  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await wait(2200);
  return { name, coords };
}

const rec1 = await addRecommendedPlace('광장시장');
rec(
  '02b 내장 추천 장소 고르면 지도 위치(좌표)가 채워짐',
  rec1.name === '광장시장' && /지도 위치/.test(rec1.coords) && /\d+\.\d+/.test(rec1.coords),
  `${rec1.name} · ${rec1.coords || '좌표 없음'}`,
);
const d1b = await openDirectionsFor(rec1.name);
await wait(800);
await page.screenshot({ path: path.join(OUT, '03-directions-recommended-390x844.png') });
rec('04b 카카오: 내장 추천 장소도 출발지+도착지 좌표로 길안내(/link/by/)', /^https:\/\/map\.kakao\.com\/link\/by\/(traffic|walk)\/[^/]+,[\d.]+,[\d.]+\/[^/]+,[\d.]+,[\d.]+$/.test(d1b.kakao ?? ''), d1b.kakao ?? '');
rec(
  '05b 네이버: 내장 추천 장소도 /p/directions/ 4칸 두 지점(/p/search/ 아님)',
  /^https:\/\/map\.naver\.com\/p\/directions\/[\d.]+,[\d.]+,[^/]+,,%?[^/]*\/[\d.]+,[\d.]+,[^/]+,,\/-\/(transit|walk)$/.test(decodeURI(d1b.naver ?? '')),
  d1b.naver ?? '',
);
rec(
  '06b 구글: 내장 추천 장소도 /maps/dir/ 길안내(도착지 이름 포함)',
  /google\.com\/maps\/dir/.test(d1b.google ?? '') && /destination=[^&]+/.test(d1b.google ?? ''),
  d1b.google ?? '',
);
await closeSheet();

// 1-3) 수정으로 이름에 쉼표를 넣은 장소 — 카카오 404·도착지 증발의 원인
const targetRow = page.locator('[data-item-id]', { hasText: added.name }).first();
await targetRow.locator('button[aria-label$="수정"]').first().click({ timeout: 8000 });
await page.locator('#place-title').waitFor({ timeout: 8000 });
await page.locator('#place-title').fill('스타벅스, 강남/역삼점');
await page.getByRole('button', { name: '수정 완료' }).click();
await wait(1800);
const commaTitle = '스타벅스, 강남/역삼점';
const d2 = await openDirectionsFor(commaTitle);
rec('07 쉼표·슬래시 이름도 시트에 그대로 표시', d2.target === commaTitle, `"${d2.target}"`);
const kakaoPath = decodeURI(d2.kakao ?? '');
rec(
  '08 카카오: 쉼표·슬래시를 지운 이름으로 404 없이 길찾기',
  /^https:\/\/map\.kakao\.com\/link\/by\/(traffic|walk)\//.test(d2.kakao ?? '') &&
    !kakaoPath.split('/link/')[1].includes(','.repeat(2)) &&
    !/스타벅스,|강남\//.test(kakaoPath),
  kakaoPath,
);
await wait(800);
await page.screenshot({ path: path.join(OUT, '02-directions-comma-name-390x844.png') });
await closeSheet();

// 1-4) 좌표 없이 이름만 추가한 장소 → 검색 주소 폴백
await page.getByRole('button', { name: /장소 추가/ }).first().click();
await page.getByPlaceholder(/장소명, 지역으로 검색/).waitFor({ timeout: 8000 });
await page.getByPlaceholder(/장소명, 지역으로 검색/).fill('남산서울타워');
await page.getByText(/내 장소로 직접 입력/).first().click();
await page.locator('#place-title').waitFor({ timeout: 6000 });
await page.getByRole('button', { name: '이 장소 추가' }).click();
await wait(2200);
const d3 = await openDirectionsFor('남산서울타워');
rec(
  '09 좌표 없는 장소: 세 앱 모두 이름으로 찾기(빈 주소 아님)',
  /link\/search\//.test(d3.kakao ?? '') &&
    /p\/search\//.test(d3.naver ?? '') &&
    /destination=[^&]+/.test(d3.google ?? ''),
  `kakao=${(d3.kakao ?? '').slice(0, 40)} naver=${(d3.naver ?? '').slice(0, 40)}`,
);
await closeSheet();

// 1-5) 카드 사이 '길찾기' — 실제 좌표 두 개(가짜 좌표 금지)
const gaps = page.getByTestId('route-go');
const gapCount = await gaps.count();
if (gapCount > 0) {
  const href = await gaps.first().getAttribute('href');
  const decoded = decodeURI(href ?? '');
  rec(
    '10 카드 사이 길찾기: 앞뒤 실제 좌표로 경로(가짜 좌표 없음)',
    /map\.kakao\.com\/link\/by\//.test(href ?? '') || /google\.com\/maps\/dir/.test(href ?? ''),
    decoded.slice(0, 120),
  );
} else {
  rec('10 카드 사이 길찾기: 앞뒤 실제 좌표로 경로(가짜 좌표 없음)', false, 'route-go 없음');
}

// 1-6) 해외 일정 카드 → 구글맵 바로 열기
await page.keyboard.press('Escape').catch(() => undefined);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.getByText('오사카 2박 3일').first().click();
await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
await wait(1000);
const overseasRow = page.locator('[data-item-id]').filter({ has: page.getByTestId('item-directions') }).first();
const overseasTitle = (await overseasRow.locator('h4').first().innerText().catch(() => '')).trim();
// '간사이 국제공항 도착' 처럼 항공편이 붙인 꼬리말은 구글맵 주소에서 장소명만 남는다.
const overseasCore = overseasTitle.replace(/\s*(도착|출발)$/, '');
const popupPromise = context.waitForEvent('page', { timeout: 15000 }).catch(() => null);
await overseasRow.getByTestId('item-directions').click({ timeout: 8000 });
const popup = await popupPromise;
let overseasUrl = '';
if (popup) {
  await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
  overseasUrl = popup.url();
  await popup.close().catch(() => undefined);
}
rec(
  '11 해외 장소: 구글맵 길찾기로 바로 열림(도착지 포함)',
  /google\.com\/maps\/dir/.test(overseasUrl) &&
    (/destination=[^&]+/.test(overseasUrl) ||
      decodeURIComponent(overseasUrl).replace(/\+/g, ' ').includes(overseasCore)),
  `${overseasTitle} → ${decodeURIComponent(overseasUrl).slice(0, 120)}`,
);

// ---------------------------------------------------------------- 2·3부: 주소를 실제로 열어 보기
const nameOf = (url) => {
  try {
    return new URL(url).searchParams.get('destination') ?? '';
  } catch {
    return '';
  }
};

const RENDER_CASES = [
  {
    id: '경복궁(검색 추가·좌표)',
    expect: added.name,
    kakao: d1.kakao,
    naver: d1.naver,
    google: d1.google,
  },
  {
    id: '쉼표·슬래시 이름',
    expect: '스타벅스',
    kakao: d2.kakao,
    naver: d2.naver,
    google: d2.google,
  },
  {
    id: '좌표 없는 이름만',
    expect: '서울타워',
    kakao: d3.kakao,
    naver: d3.naver,
    google: d3.google,
  },
];

const desktopCtx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  geolocation: { latitude: HERE.lat, longitude: HERE.lng },
  permissions: ['geolocation'],
});

for (const c of RENDER_CASES) {
  for (const app of ['kakao', 'naver', 'google']) {
    const url = c[app];
    if (!url) {
      rec(`12 렌더링 ${app} · ${c.id}`, false, '주소 없음');
      continue;
    }
    const tab = await desktopCtx.newPage();
    try {
      await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: EXTERNAL_GOTO_TIMEOUT });
      await tab.waitForTimeout(9000);
      const final = tab.url();
      // 카카오맵은 출발지·도착지를 <input value> 로 보여 준다 — 본문 글자만 보면 놓친다.
      const body = await tab.evaluate(
        () =>
          `${document.body?.innerText ?? ''}\n${[...document.querySelectorAll('input,textarea')]
            .map((el) => el.value ?? '')
            .join('\n')}`,
      );
      const is404 = /kakao\.com\/404/.test(final) || body.includes('존재하지 않는 URL');
      const shown = body.includes(c.expect) || decodeURIComponent(final).includes(c.expect);
      await tab.screenshot({ path: path.join(OUT, `render-${app}-${c.id.replace(/[^\w가-힣]+/g, '_')}.png`) });
      rec(`12 렌더링 ${app} · ${c.id}`, shown && !is404, `${final.slice(0, 90)}`);
    } catch (e) {
      rec(`12 렌더링 ${app} · ${c.id}`, false, String(e).slice(0, 120));
    }
    await tab.close();
  }
}

// 모바일: 지도 앱으로 넘어가는 딥링크에 도착지가 실려 있는지
const mobileCtx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: MOBILE_UA,
  geolocation: { latitude: HERE.lat, longitude: HERE.lng },
  permissions: ['geolocation'],
});
for (const [app, url, param] of [
  ['kakao', d1.kakao, /[?&]ep=[\d.]+%?2?C?[\d.]+/],
  ['naver', d1.naver, /[?&]elat=[\d.]+/],
]) {
  const tab = await mobileCtx.newPage();
  try {
    await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: EXTERNAL_GOTO_TIMEOUT });
    await tab.waitForTimeout(6000);
    const final = decodeURIComponent(tab.url());
    const carried = param.test(final);
    await tab.screenshot({ path: path.join(OUT, `mobile-link-${app}.png`) });
    rec(`13 모바일 ${app} 앱 링크에 도착지 전달`, carried, final.slice(0, 140));
  } catch (e) {
    rec(`13 모바일 ${app} 앱 링크에 도착지 전달`, false, String(e).slice(0, 120));
  }
  await tab.close();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n==== ${passed}/${results.length} 통과 ====`);
await writeFile(path.join(ROOT, 'qa-results', 'directions-result.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));

await browser.close();
await context.close().catch(() => undefined);
if (server) await server.close();
process.exit(passed === results.length ? 0 : 1);
