/**
 * v23.18 라이브 검증 — 내장 추천 장소(경복궁)를 **앱 화면에서 직접** 골라 추가했을 때
 * 좌표가 저장되고 '길 찾기'가 길안내로 열리는지 (실서버 Supabase · 게스트 1개 생성 → 삭제 204).
 *
 * 2026-12-11 결함: 내장 추천 목록(`results.map`)은 pick() 다섯째 인자(좌표)를 넘기지 않아
 * 경복궁 등 48곳이 이름만 저장되고, 지도 동선에 가짜 위치가 찍히고 길찾기가 검색으로 열렸다.
 *
 *   node scripts/v2318-live-recommended.mjs
 * 결과: qa-results/v2318-live-recommended.json · 스크린샷 qa-results/v2318_*.png
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// 이 컨테이너의 chromium 은 시스템 라이브러리를 debs sysroot 에서 가져온다.
// LD_LIBRARY_PATH 를 붙여 두지 않으면 실행 즉시 `libnspr4.so: cannot open shared object file` 로 죽는다.
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2318-live-recommended.json');
const SHOT = (name) => path.join(ROOT, 'qa-results', name);
const results = [];
const rec = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, results }, null, 1),
  );
};

function readEnv(file) {
  try {
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
const ENV = readEnv(path.join(ROOT, '.env'));

async function accessToken(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
async function rest(token, pathName, init = {}) {
  const res = await fetch(`${ENV.VITE_SUPABASE_URL}/rest/v1/${pathName}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: ENV.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}
async function deleteGuest(page) {
  const token = await accessToken(page);
  if (!token) return 'no-token';
  const res = await fetch(`${ENV.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: ENV.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();

const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOpts);

let ctx = null;
let page = null;
let cleanup = 'none';
try {
  ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    geolocation: { latitude: 37.5665, longitude: 126.978 },
    permissions: ['geolocation'],
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3000);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 45000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
  rec('L0 라이브 게스트 로그인', (await count(page, 'home-new-plan')) > 0, BASE);
  const token = await accessToken(page);
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  rec('L0 게스트 세션·uid', Boolean(token) && Boolean(uid), String(uid));

  // 일정만 실서버에 만들고, 장소는 **앱 화면에서** 추가한다(결함이 있던 경로 그대로).
  const planRes = await rest(token, 'plans', {
    method: 'POST',
    body: {
      owner_id: uid,
      title: 'v2318 추천장소 좌표 검증',
      kind: 'daily',
      start_date: '2026-12-20',
      end_date: '2026-12-20',
      destination: '서울',
      memo: '',
      emoji: '🗺️',
      share_slug: `v2318-${Math.random().toString(36).slice(2, 8)}`,
      is_public: false,
      travel_mode: false,
      currency: 'KRW',
      exchange_rate: 1,
      checklist: [],
      budget_krw: 0,
      flights: [],
      pinned_info: [],
      polls: [],
      photos: [],
      live_status: {},
      share_guests: [],
      split_settled: {},
    },
  });
  const planId = Array.isArray(planRes.data) ? planRes.data[0]?.id : null;
  rec('L1 실서버 일정 생성', (planRes.status === 201 || planRes.status === 200) && Boolean(planId), String(planRes.status));
  const memberRes = await rest(token, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uid, name: '게스트', role: 'owner' } });
  rec('L1 참여자(주최자) 등록', memberRes.status === 201 || memberRes.status === 200, String(memberRes.status));

  // 첫 장소(성수)를 실제 좌표로 넣어 두고, 두 번째를 화면에서 '경복궁'으로 추가한다.
  await rest(token, 'plan_items', {
    method: 'POST',
    body: {
      plan_id: planId,
      day_index: 1,
      time: '09:30',
      title: '어니언 성수',
      category: 'cafe',
      address: '서울 성동구 아차산로9길 8',
      memo: '',
      cost: 0,
      is_custom_place: false,
      lat: 37.5446,
      lng: 127.0557,
      sort_order: 1,
    },
  });
  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  const d2 = Date.now() + 30000;
  while (Date.now() < d2 && (await count(page, 'item-directions')) === 0) await wait(page, 700);
  rec('L2 라이브 일정 화면', (await count(page, 'item-directions')) >= 1, '');

  // ── 앱 화면에서 내장 추천 장소('경복궁') 고르기
  await page.getByRole('button', { name: /장소 추가/ }).first().click({ timeout: 15000 });
  await page.getByPlaceholder(/장소명, 지역으로 검색/).waitFor({ timeout: 15000 });
  await page.getByPlaceholder(/장소명, 지역으로 검색/).fill('경복궁');
  const card = page.getByTestId('place-recommended-result').first();
  await card.waitFor({ timeout: 15000 });
  await wait(page, 600);
  await page.screenshot({ path: SHOT('v2318_01_recommended_list.png') });
  await card.locator('span.block.truncate').first().click();
  await page.locator('#place-title').waitFor({ timeout: 12000 });
  const pickedName = (await page.locator('#place-title').inputValue()).trim();
  const coordsText = (await page.getByTestId('place-coords').innerText().catch(() => '')).replace(/\n/g, ' ').trim();
  // '지도 위치' 줄이 하단 고정 버튼에 가리지 않게 시트를 조금 올려 찍는다.
  await page.getByTestId('place-coords').scrollIntoViewIfNeeded().catch(() => undefined);
  // 시트 본문을 조금 더 올려 '지도 위치' 줄이 하단 버튼 위로 올라오게 한다.
  await page.mouse.move(195, 520);
  await page.mouse.wheel(0, 260);
  await wait(page, 600);
  await page.screenshot({ path: SHOT('v2318_02_form_coords.png') });
  await page.getByTestId('place-coords').screenshot({ path: SHOT('v2318_02b_place_coords.png') }).catch(() => undefined);
  rec(
    'L3 내장 추천 장소를 고르면 지도 위치(좌표)가 채워짐',
    pickedName === '경복궁' && /지도 위치/.test(coordsText) && /37\.5\d+,\s*126\.9\d+/.test(coordsText),
    `${pickedName} · ${coordsText || '좌표 없음'}`,
  );
  // 저장된 좌표가 내장 카탈로그 값(37.5796, 126.977)인지 — 엉뚱한 좌표가 붙지 않았는지 확인
  rec('L3 좌표 값이 내장 카탈로그와 일치', /37\.5796\d*,\s*126\.97\d*/.test(coordsText), coordsText);

  await page.getByRole('button', { name: '이 장소 추가' }).click();
  await wait(page, 2600);
  const saved = await rest(token, `plan_items?plan_id=eq.${planId}&select=title,lat,lng&title=eq.${encodeURIComponent('경복궁')}`);
  const row = Array.isArray(saved.data) ? saved.data[0] : null;
  rec(
    'L4 실서버에 좌표가 함께 저장됨',
    Boolean(row) && typeof row.lat === 'number' && typeof row.lng === 'number' && Math.abs(row.lat - 37.5796) < 0.002,
    JSON.stringify(row),
  );

  // 토스트가 사라지고 지도 오버레이가 접힌 뒤에 찍어야 시트의 앱 버튼 세 개가 가리지 않는다.
  await wait(page, 3500);
  const hideMap = page.getByRole('button', { name: /지도 접기/ }).first();
  if (await hideMap.count()) await hideMap.click().catch(() => undefined);
  await wait(page, 700);

  // ── 카드의 '길 찾기' → 카카오/네이버/구글 주소
  const target = page.locator('[data-item-id]', { hasText: '경복궁' }).first();
  await target.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: SHOT('v2318_03_timeline_card.png') });
  await target.getByTestId('item-directions').click({ timeout: 12000 });
  await page.getByTestId('directions-sheet').waitFor({ timeout: 12000 });
  for (let i = 0; i < 14; i += 1) {
    const kakao = await page.getByTestId('directions-kakao').getAttribute('href').catch(() => null);
    if (kakao && /link\/by\//.test(kakao)) break;
    await wait(page, 400);
  }
  await wait(page, 1000);
  const hrefs = {
    kakao: await page.getByTestId('directions-kakao').getAttribute('href').catch(() => null),
    naver: await page.getByTestId('directions-naver').getAttribute('href').catch(() => null),
    google: await page.getByTestId('directions-google').getAttribute('href').catch(() => null),
    origin: (await page.getByTestId('directions-origin').innerText().catch(() => '')).trim(),
  };
  await page.screenshot({ path: SHOT('v2318_04_directions_sheet.png') });
  rec('L5 카카오: /link/by/ 출발지+도착지 좌표 길안내', /link\/by\/(traffic|walk)\/[^/]+,[\d.]+,[\d.]+\/[^/]+,[\d.]+,[\d.]+$/.test(decodeURI(hrefs.kakao ?? '')), decodeURI(hrefs.kakao ?? ''));
  rec('L5 네이버: /p/directions/ 4칸 두 지점(/p/search/ 아님)', /map\.naver\.com\/p\/directions\/[\d.]+,[\d.]+,[^/]+,[^/]*\/[\d.]+,[\d.]+,[^/]+,[^/]*\/-\/(transit|walk)$/.test(decodeURI(hrefs.naver ?? '')), decodeURI(hrefs.naver ?? ''));
  rec('L5 구글: /maps/dir/ + 도착지 이름', /google\.com\/maps\/dir/.test(hrefs.google ?? '') && /destination=[^&]+/.test(hrefs.google ?? ''), decodeURI(hrefs.google ?? ''));
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(page, 400);
  if (await count(page, 'directions-sheet')) {
    await page.getByRole('button', { name: /닫기/ }).last().click().catch(() => undefined);
    await wait(page, 300);
  }

  // ── 지도 동선에 실제 좌표로 찍히는지(가짜 오프셋 위치 아님) — 카드 사이 '길찾기' 거리
  //   성수(37.5446,127.0557) → 경복궁(37.5796,126.977) 실제 직선 약 7.6km.
  //   결함이 있던 때는 경복궁이 '직전 장소 근처 가짜 오프셋'으로 찍혀 몇백 m로 나왔다.
  const gapText = (await page.getByTestId('route-gap-km').first().innerText().catch(() => '')).replace(/\n/g, ' ').trim();
  const gapM = /([\d.]+)\s*(km|m)/.exec(gapText);
  const gapKm = gapM ? (gapM[2] === 'm' ? Number(gapM[1]) / 1000 : Number(gapM[1])) : null;
  rec(
    'L6 카드 사이 거리가 제 두 좌표(약 7.6km)로 계산됨(가짜 오프셋 아님)',
    gapKm !== null && gapKm > 6 && gapKm < 10,
    gapText || '거리 표시 없음',
  );

  // ── 실제 브라우저로 세 주소를 열어 도착지가 뜨는지
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const render = [
    ['kakao', hrefs.kakao, '경복궁', 'v2318_05_kakao_destination.png'],
    ['naver', hrefs.naver, '경복궁', 'v2318_06_naver_destination.png'],
    ['google', hrefs.google, '경복궁', 'v2318_07_google_destination.png'],
  ];
  for (const [app, url, expect, shot] of render) {
    if (!url) {
      rec(`L7 렌더링 ${app}`, false, '주소 없음');
      continue;
    }
    const tab = await desktop.newPage();
    try {
      await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await tab.waitForTimeout(9000);
      const final = tab.url();
      const body = await tab.evaluate(
        () => `${document.body?.innerText ?? ''}\n${[...document.querySelectorAll('input,textarea')].map((el) => el.value ?? '').join('\n')}`,
      );
      const is404 = /kakao\.com\/404/.test(final) || body.includes('존재하지 않는 URL');
      const shown = body.includes(expect) || decodeURIComponent(final).replace(/\+/g, ' ').includes(expect);
      await tab.screenshot({ path: SHOT(shot) });
      rec(`L7 렌더링 ${app}: 도착지 '경복궁' 표시`, shown && !is404, final.slice(0, 100));
    } catch (e) {
      rec(`L7 렌더링 ${app}: 도착지 '경복궁' 표시`, false, String(e).slice(0, 120));
    }
    await tab.close();
  }
  await desktop.close();

  cleanup = await deleteGuest(page);
  rec('L9 게스트 삭제(204)', cleanup === '204', cleanup);
} catch (error) {
  rec('실행 예외', false, String(error).slice(0, 300));
  if (page) {
    cleanup = await deleteGuest(page).catch(() => 'error');
    rec('L9 게스트 삭제(204) — 예외 경로', cleanup === '204', cleanup);
  }
} finally {
  await browser.close();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n==== ${passed}/${results.length} 통과 · 게스트 삭제 ${cleanup} ====`);
process.exit(passed === results.length ? 0 : 1);
