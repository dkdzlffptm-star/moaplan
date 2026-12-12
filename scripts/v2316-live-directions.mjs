/**
 * v23.16 라이브 '길 찾기' 검증 (실서버 Supabase · 게스트 1개 생성 → 삭제 204).
 *
 * 사용자 제보 흐름 그대로: 실서버에 일정·장소를 넣고, 라이브 화면(390×844)에서 카드의 '길 찾기'를 눌러
 * 카카오·네이버·구글 주소를 얻은 뒤, 그 주소를 실제 브라우저로 열어 **도착지(그 장소)가 뜨는지** 본다.
 *
 *   node scripts/v2316-live-directions.mjs
 * 결과: qa-results/v2316-live-directions.json · 스크린샷 qa-results/directions/live-*.png
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2316-live-directions.json');
const SHOT = path.join(ROOT, 'qa-results', 'directions');
const results = [];
const rec = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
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
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.profile.skip', '1');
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
  rec('L0 게스트 세션', Boolean(token), String(token ?? '').slice(0, 12));
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  rec('L0 게스트 uid', Boolean(uid), String(uid));

  // 실서버에 일정 + 장소 3곳(정상 이름 / 쉼표·슬래시 이름 / 좌표 없음)을 넣는다.
  const planRes = await rest(token, 'plans', {
    method: 'POST',
    body: {
      owner_id: uid,
      title: 'v2316 길찾기 검증',
      kind: 'daily',
      start_date: '2026-12-20',
      end_date: '2026-12-20',
      destination: '서울',
      memo: '',
      emoji: '🗺️',
      share_slug: `v2316-${Math.random().toString(36).slice(2, 8)}`,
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
  rec('L1 실서버 일정 생성', (planRes.status === 201 || planRes.status === 200) && Boolean(planId), `${planRes.status} ${JSON.stringify(planRes.data).slice(0, 160)}`);
  const memberRes = await rest(token, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uid, name: '게스트', role: 'owner' } });
  rec('L1 참여자(주최자) 등록', memberRes.status === 201 || memberRes.status === 200, `${memberRes.status}`);

  const items = [
    { title: '경복궁', address: '서울 종로구 사직로 161', lat: 37.579617, lng: 126.977041, time: '10:00', sort_order: 1 },
    { title: '스타벅스, 광화문/사직점', address: '서울 종로구 사직로 8', lat: 37.5759, lng: 126.9769, time: '11:00', sort_order: 2 },
    { title: '청계천 산책', address: '', lat: null, lng: null, time: '12:00', sort_order: 3 },
  ];
  let inserted = 0;
  for (const item of items) {
    const res = await rest(token, 'plan_items', {
      method: 'POST',
      body: { plan_id: planId, day_index: 1, category: 'sight', memo: '', cost: 0, is_custom_place: false, ...item },
    });
    if (res.status === 201 || res.status === 200) inserted += 1;
    else console.log('  insert err', res.status, JSON.stringify(res.data).slice(0, 200));
  }
  rec('L1 실서버 장소 3곳 저장', inserted === 3, `${inserted}/3`);

  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  const d2 = Date.now() + 30000;
  while (Date.now() < d2 && (await count(page, 'item-directions')) === 0) await wait(page, 700);
  rec('L2 라이브 일정 화면 · 길 찾기 버튼', (await count(page, 'item-directions')) >= 3, `${await count(page, 'item-directions')}개`);

  const hrefs = {};
  for (const title of ['경복궁', '스타벅스', '청계천']) {
    const row = page.locator('[data-item-id]', { hasText: title }).first();
    await row.scrollIntoViewIfNeeded().catch(() => undefined);
    await row.getByTestId('item-directions').click({ timeout: 8000 }).catch(() => undefined);
    await page.getByTestId('directions-sheet').waitFor({ timeout: 8000 }).catch(() => undefined);
    for (let i = 0; i < 12; i += 1) {
      const kakao = await page.getByTestId('directions-kakao').getAttribute('href').catch(() => null);
      if (kakao && /link\/by\//.test(kakao)) break;
      await wait(page, 400);
    }
    hrefs[title] = {
      kakao: await page.getByTestId('directions-kakao').getAttribute('href').catch(() => null),
      naver: await page.getByTestId('directions-naver').getAttribute('href').catch(() => null),
      google: await page.getByTestId('directions-google').getAttribute('href').catch(() => null),
    };
    if (title === '경복궁') {
      await page.screenshot({ path: path.join(SHOT, 'live-01-directions-sheet.png') });
    }
    if (title === '스타벅스') {
      await page.screenshot({ path: path.join(SHOT, 'live-02-directions-comma.png') });
    }
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(page, 400);
    if (await count(page, 'directions-sheet')) {
      await page.getByRole('button', { name: /닫기/ }).last().click().catch(() => undefined);
      await wait(page, 300);
    }
  }
  rec('L2 카카오: 출발지+도착지 길찾기 주소', /link\/by\/(traffic|walk)\//.test(hrefs['경복궁']?.kakao ?? ''), hrefs['경복궁']?.kakao ?? '');
  rec('L2 네이버: 4칸 두 지점 주소', /\/p\/directions\/[\d.]+,[\d.]+,/ .test(hrefs['경복궁']?.naver ?? ''), hrefs['경복궁']?.naver ?? '');
  rec('L2 쉼표·슬래시 이름 카카오 주소에 쉼표 없음(404 회피)', !/스타벅스,|광화문\//.test(decodeURI(hrefs['스타벅스']?.kakao ?? '')), decodeURI(hrefs['스타벅스']?.kakao ?? ''));
  rec('L2 좌표 없는 장소는 이름으로 찾기', /link\/search\//.test(hrefs['청계천']?.kakao ?? '') && /p\/search\//.test(hrefs['청계천']?.naver ?? ''), `${hrefs['청계천']?.kakao?.slice(0, 46)} …`);

  // 실제 브라우저로 열어 도착지가 뜨는지 (데스크톱 UA — 지도 웹이 경로를 그리는 화면)
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    geolocation: { latitude: 37.5665, longitude: 126.978 },
    permissions: ['geolocation'],
  });
  const render = [
    ['kakao', hrefs['경복궁']?.kakao, '경복궁'],
    ['naver', hrefs['경복궁']?.naver, '경복궁'],
    ['google', hrefs['경복궁']?.google, '경복궁'],
    ['kakao', hrefs['스타벅스']?.kakao, '스타벅스'],
    ['google', hrefs['스타벅스']?.google, '스타벅스'],
  ];
  for (const [app, url, expect] of render) {
    if (!url) {
      rec(`L3 렌더링 ${app} ${expect}`, false, '주소 없음');
      continue;
    }
    const tab = await desktop.newPage();
    try {
      await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await tab.waitForTimeout(9000);
      const final = tab.url();
      const body = await tab.evaluate(
        () => `${document.body?.innerText ?? ''}\n${[...document.querySelectorAll('input')].map((el) => el.value ?? '').join('\n')}`,
      );
      const ok = body.includes(expect) || decodeURIComponent(final).replace(/\+/g, ' ').includes(expect);
      const is404 = /kakao\.com\/404/.test(final);
      await tab.screenshot({ path: path.join(SHOT, `live-03-render-${app}-${expect}.png`) });
      rec(`L3 렌더링 ${app} ${expect}`, ok && !is404, final.slice(0, 90));
    } catch (e) {
      rec(`L3 렌더링 ${app} ${expect}`, false, String(e).slice(0, 100));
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
