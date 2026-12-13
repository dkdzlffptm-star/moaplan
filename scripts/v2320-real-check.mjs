/**
 * v23.20 (0.8.20) 끝단 검증 — 이번에 고친 ①·②·③ 항목을 **실서버·실브라우저(390×844)** 로 확인한다.
 *
 *   npm run build            # .env 의 Supabase 설정으로 라이브 빌드
 *   node scripts/v2320-real-check.mjs
 *
 * 이 스크립트는 게스트 2개(A·B)만 만들어 쓰고, 끝나면 둘 다 delete_my_account(204) 로 지운다.
 * - A: 좌표 없는 장소 2곳 + 투표 확정 + AI 코스 + 오사카 플랜B·기사님 화면 + 백업 내려받기
 * - B: A 의 백업 파일을 복원해 일정·장소·지출·바우처가 살아나는지
 * 결과: qa-results/v2320-real.json · 스크린샷 qa-results/v2320/
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.V2320_PORT ?? 4202);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2320');
const OUT = path.join(ROOT, 'qa-results', 'v2320-real.json');
mkdirSync(OUT_DIR, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}

const env = Object.fromEntries(
  readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);

const results = [];
function rec(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 900) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 260)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
}
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const shot = (page, name) => page.screenshot({ path: path.join(OUT_DIR, name), fullPage: false });

async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
const uidOf = (token) => {
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
  } catch {
    return null;
  }
};
async function rest(token, pathName, init = {}) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathName}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, text };
}
const rows = (r) => (Array.isArray(r.data) ? r.data : []);
async function deleteGuest(token) {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
async function skipOverlays(page) {
  for (let i = 0; i < 8; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 4000 }).catch(() => undefined);
      await wait(page, 700);
      continue;
    }
    if (await count(page, 'tour-skip')) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 4000 }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true, timeout: 2500 }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}
async function guestLogin(browser, label) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  page.on('dialog', (d) => d.accept().catch(() => undefined));
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3200);
  for (let i = 0; i < 4; i += 1) {
    if ((await count(page, 'home-new-plan')) > 0) break;
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 20000 }).catch(() => undefined);
    const deadline = Date.now() + 22000;
    while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    if ((await count(page, 'home-new-plan')) > 0) break;
    if (/429|rate limit/i.test(errors.join(' '))) break;
    await wait(page, 2500);
  }
  await wait(page, 800);
  await skipOverlays(page);
  const token = await accessToken(page);
  console.log(`  (${label} 로그인 ${token ? 'ok' : '실패'}${errors.length ? ` · 콘솔 ${errors.length}` : ''})`);
  return { context, page, token, uid: uidOf(token), errors };
}

// ── 미리보기 서버(dist = 라이브 빌드) ─────────────────────────────
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });

let guestA = null;
let guestB = null;
try {
  /* ══ ②-5 · ③-1: 익명 가입 429 안내 + 로그인 로딩 문구 ═══════════ */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const page = await ctx.newPage();
    let slow = true;
    await page.route('**/auth/v1/signup**', async (route) => {
      if (slow) {
        await wait(page, 2600);
        await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 500, error_code: 'unexpected_failure', msg: 'test' }) });
      } else {
        await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' }) });
      }
    });
    await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' });
    await wait(page, 1200);
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click().catch(() => undefined);
    await wait(page, 900);
    const loadingText = await page.getByTestId('guest-entering').innerText().catch(() => '');
    rec('③-1 로그인 로딩 문구 오타 수정(곧)', loadingText.includes('곧 바로') && !loadingText.includes('곷'), loadingText.replace(/\s+/g, ' ').slice(0, 120));
    await wait(page, 2600);
    slow = false;
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click().catch(() => undefined);
    await wait(page, 1800);
    const bodyText = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec(
      '②-5 익명 가입 429 → 한도·대안 안내',
      /익명 체험 한도|시간당 15회/.test(bodyText) && /Google 로그인/.test(bodyText),
      bodyText.match(/[^.]*익명 체험[^.]*\./)?.[0] ?? bodyText.slice(0, 160),
    );
    await shot(page, 'v2320_10_login_429.png');
    await ctx.close();
  }

  /* ══ 게스트 A 준비 ═══════════════════════════════════════════ */
  guestA = await guestLogin(browser, 'A');
  rec('게스트 A 로그인', Boolean(guestA.token), guestA.errors.slice(-2).join(' | '));
  if (!guestA.token) throw new Error('guest A login failed');
  const tokenA = guestA.token;
  const uidA = guestA.uid;
  const pageA = guestA.page;

  // 첫 화면이 만든 샘플 일정은 지우고, 검증용 일정만 남긴다.
  const existing = rows(await rest(tokenA, `plans?select=id&owner_id=eq.${uidA}`));
  for (const plan of existing) await rest(tokenA, `plans?id=eq.${plan.id}`, { method: 'DELETE' });

  const rnd = Math.random().toString(36).slice(2, 7);
  const p1 = rows(await rest(tokenA, 'plans', {
    method: 'POST',
    body: {
      owner_id: uidA, title: `v2320 부산 검증 ${rnd}`, kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-20',
      destination: '부산', memo: '좌표 없는 장소·투표 확정 검증', emoji: '🌊', share_slug: `v2320-busan-${rnd}`,
      is_public: true, travel_mode: false, currency: 'KRW', exchange_rate: 1,
    },
  }))[0];
  rec('A 일정 생성(부산)', Boolean(p1?.id), p1?.id ?? '');
  const ownerMember = rows(await rest(tokenA, 'plan_members', {
    method: 'POST',
    body: { plan_id: p1.id, user_id: uidA, name: '검증A', role: 'owner' },
  }))[0];
  for (const [i, title] of ['해운대 해수욕장', '광안리 해수욕장'].entries()) {
    await rest(tokenA, 'plan_items', {
      method: 'POST',
      body: { plan_id: p1.id, day_index: 1, sort_order: i, time: i === 0 ? '10:00' : '13:00', title, category: 'sight', memo: '', address: '', cost: 0, lat: null, lng: null },
    });
  }
  await rest(tokenA, 'expenses', {
    method: 'POST',
    body: { plan_id: p1.id, payer_id: ownerMember.id, title: 'v2320 점심', amount: 24000, participant_ids: [ownerMember.id], category: 'food' },
  });
  await rest(tokenA, `plans?id=eq.${p1.id}`, {
    method: 'PATCH',
    body: {
      polls: [{
        id: 'poll_v2320', question: 'Day 1 저녁 어디 갈까요?', multi: false, closed: false,
        options: [{ id: 'po_v2320', name: '자갈치 시장', category: 'food', votes: 1, cost: 0 }],
        ballots: [{ voter: '검증A', option_ids: ['po_v2320'], voted_at: new Date().toISOString() }],
        created_at: new Date().toISOString(),
      }],
    },
  });

  const p3 = rows(await rest(tokenA, 'plans', {
    method: 'POST',
    body: {
      owner_id: uidA, title: `v2320 오사카 검증 ${rnd}`, kind: 'travel', start_date: '2026-12-22', end_date: '2026-12-23',
      destination: '오사카', memo: '플랜B·기사님 화면·공유 지도 검증', emoji: '🍜', share_slug: `v2320-osaka-${rnd}`,
      is_public: true, travel_mode: true, currency: 'JPY', exchange_rate: 9.4,
    },
  }))[0];
  const osakaItem = rows(await rest(tokenA, 'plan_items', {
    method: 'POST',
    body: {
      plan_id: p3.id, day_index: 1, sort_order: 0, time: '18:30', title: '도톤보리 & 글리코상', category: 'sight',
      memo: '네온 야경', address: '도톤보리', local_address: '大阪市中央区道頓堀1-10-1', cost: 1000,
      lat: 34.6687, lng: 135.5013, voucher: { code: 'V2320-777', note: 'QR 입장', img: '' },
    },
  }))[0];
  rec('A 일정 생성(오사카·좌표/현지주소/바우처)', Boolean(p3?.id && osakaItem?.id), `${p3?.id ?? ''} · ${osakaItem?.id ?? ''}`);

  const board = rows(await rest(tokenA, 'stash_boards', {
    method: 'POST',
    body: { owner_id: uidA, name: `v2320 보관함 ${rnd}`, members: ['검증A'], is_shared: false, invite_slug: `v2320-board-${rnd}` },
  }))[0];
  if (board?.id) {
    await rest(tokenA, 'stash_items', {
      method: 'POST',
      body: { board_id: board.id, user_id: uidA, added_by: '검증A', region: '부산', name: 'v2320 광안리 횟집', category: 'food', source: '검증', memo: '백업 확인', cost: 30000, lat: 35.153, lng: 129.118 },
    });
  }
  await rest(tokenA, 'saved_places', {
    method: 'POST',
    body: { user_id: uidA, name: `v2320 저장 장소 ${rnd}`, category: 'cafe', memo: '백업 확인', address: '부산 해운대구', local_address: '', region: '부산', lat: 35.16, lng: 129.16 },
  });

  /* ══ ①-1: 좌표 없는 장소만 있는 동선 지도 ═════════════════════ */
  await pageA.goto(`${BASE}/#/plan/${p1.id}`, { waitUntil: 'domcontentloaded' });
  await wait(pageA, 5200);
  await skipOverlays(pageA);
  const planText = (await pageA.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('①-1 좌표 없는 2곳은 지도·거리에서 제외 안내', /좌표가 없는 2곳은 지도·거리에서 빠져/.test(planText), planText.match(/좌표가 없는[^)]*/)?.[0] ?? '');
  rec('①-1 가짜 총거리·구간거리 없음', !/총 \d+(?:\.\d+)?km/.test(planText) && !/\d→\d+ \d/.test(planText), planText.match(/총 \d+(?:\.\d+)?km/)?.[0] ?? '없음');
  await shot(pageA, 'v2320_01_no_coord_map.png');

  /* ══ ②-1: 투표 확정 장소에 좌표 저장 ═════════════════════════ */
  await pageA.getByTestId('poll-confirm-open').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 900);
  await shot(pageA, 'v2320_02_poll_confirm_sheet.png');
  await pageA.getByTestId('poll-confirm-save').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 7000);
  const pollItems = rows(await rest(tokenA, `plan_items?select=title,lat,lng,address&plan_id=eq.${p1.id}&title=eq.${encodeURIComponent('자갈치 시장')}`));
  rec('②-1 투표 확정 장소 좌표·주소 저장', Boolean(pollItems[0] && typeof pollItems[0].lat === 'number' && typeof pollItems[0].lng === 'number'), JSON.stringify(pollItems[0] ?? {}));
  await shot(pageA, 'v2320_03_poll_confirmed.png');

  /* ══ ②-1: AI 10초 코스 장소 좌표 저장 ═══════════════════════ */
  const aiStartedAt = new Date(Date.now() - 3000).toISOString();
  await pageA.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(pageA, 2500);
  await pageA.getByTestId('home-quick-ai').click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 900);
  const promptBox = pageA.locator('textarea, input[type="text"]').first();
  await promptBox.fill('부산 해운대 당일치기 맛집 코스').catch(() => undefined);
  await pageA.getByRole('button', { name: /AI 10초 코스 만들기/ }).first().click({ force: true }).catch(() => undefined);
  await pageA.getByTestId('ai-apply').waitFor({ timeout: 40000 }).catch(() => undefined);
  const aiText = (await pageA.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const selected = aiText.match(/선택 (\d+)개 반영/)?.[1] ?? '0';
  await shot(pageA, 'v2320_04_ai_preview.png');
  await pageA.getByTestId('ai-apply').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  // 좌표 찾기(최대 15초) + 장소 저장까지 기다린다.
  await pageA.getByTestId('ai-apply').waitFor({ state: 'detached', timeout: 70000 }).catch(() => undefined);
  await wait(pageA, 3000);
  const aiPlans = rows(await rest(tokenA, `plans?select=id,title,created_at&owner_id=eq.${uidA}&order=created_at.desc&limit=5`));
  let aiPlanId = '';
  let aiLocated = 0;
  let aiTotal = 0;
  for (const plan of aiPlans) {
    if (plan.id === p1.id || plan.id === p3.id) continue;
    if (String(plan.created_at) < aiStartedAt) continue;
    const items = rows(await rest(tokenA, `plan_items?select=lat,lng&plan_id=eq.${plan.id}`));
    aiTotal = items.length;
    aiLocated = items.filter((row) => typeof row.lat === 'number' && typeof row.lng === 'number').length;
    if (items.length > 0) {
      aiPlanId = plan.id;
      break;
    }
  }
  rec('②-1 AI 코스 장소 실제 좌표 저장', aiTotal > 0 && aiLocated > 0, `선택 ${selected} · 좌표 ${aiLocated}/${aiTotal} (${aiPlanId})`);
  await shot(pageA, 'v2320_05_ai_applied.png');

  /* ══ ②-3: 해외 플랜B 교체 좌표·현지 주소 ═════════════════════ */
  await pageA.route('**/functions/v1/plan-b', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ options: [{ placeName: '난바 파크스 쇼핑몰', category: 'sight', memo: '비 올 때 실내 쇼핑', cost: 0 }] }) }),
  );
  await pageA.route('**/functions/v1/resolve-place-query', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ local_name: 'なんばパークス', en_name: 'Namba Parks', city: 'Osaka', country_code: 'JP', aliases: ['Namba Parks'] }] }) }),
  );
  await pageA.goto(`${BASE}/#/plan/${p3.id}`, { waitUntil: 'domcontentloaded' });
  await wait(pageA, 5200);
  await skipOverlays(pageA);
  // v23.33: '대안'은 ⋯ 메뉴 안으로 옮겼다.
  await pageA.getByTestId('item-more').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 500);
  await pageA.getByTestId('item-plan-b').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 1500);
  await shot(pageA, 'v2320_06_planb_options.png');
  await pageA.getByRole('button', { name: /^교체$/ }).first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 12000);
  const planbItems = rows(await rest(tokenA, `plan_items?select=title,lat,lng,address,local_address,is_custom_place&plan_id=eq.${p3.id}&order=sort_order.asc`));
  const planb = planbItems[0] ?? {};
  rec(
    '②-3 플랜B 교체 후 지도 위치·현지 주소 유지',
    typeof planb.lat === 'number' && typeof planb.lng === 'number' && Boolean(planb.local_address || planb.address),
    JSON.stringify(planb),
  );
  rec('②-3 플랜B 교체 제목 반영', /난바 파크스|Namba Parks/i.test(String(planb.title ?? '')), String(planb.title ?? ''));
  await shot(pageA, 'v2320_07_planb_swapped.png');

  /* ══ ②-6 · ③-3: 기사님 화면 링크 + 해외 카카오 탭 숨김 ═══════ */
  await pageA.getByTestId('item-edit').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 1200);
  const kakaoTabs = await count(pageA, 'place-map-kakao');
  const abroadNote = await count(pageA, 'place-map-abroad-note');
  rec('③-3 해외 장소: 카카오 탭 숨김 + 안내', kakaoTabs === 0 && abroadNote > 0, `kakao=${kakaoTabs} note=${abroadNote}`);
  await shot(pageA, 'v2320_08_place_map_overseas.png');
  await pageA.getByTestId('place-driver-view').first().click({ force: true, timeout: 8000 }).catch(() => undefined);
  await wait(pageA, 900);
  const driverHref = await pageA.getByTestId('driver-maps').first().getAttribute('href').catch(() => '');
  const decoded = decodeURIComponent(driverHref ?? '');
  rec(
    '②-6 기사님 구글맵: 장소명·주소 함께 전달',
    /난바|Namba|파크스/i.test(decoded) && /大阪|難波|Namba|Naniwa|Kuramae|Osaka/i.test(decoded),
    decoded.slice(0, 220),
  );
  await shot(pageA, 'v2320_09_driver_maps.png');
  await pageA.keyboard.press('Escape').catch(() => undefined);

  /* ══ ②-4: 비로그인 공유 화면 지도·인쇄 ═══════════════════════ */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/#/s/${p3.share_slug}`, { waitUntil: 'domcontentloaded' });
    await wait(page, 6500);
    await page.getByTestId('share-route-map').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(page, 2500);
    const markers = await page.locator('[data-testid="share-route-map"] .leaflet-marker-icon').count();
    const mapText = (await page.getByTestId('share-route-map').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('②-4 비로그인 공유 화면에 동선 지도', markers > 0 && /이동 동선 지도/.test(mapText), `마커 ${markers} · ${mapText.slice(0, 80)}`);
    rec('②-4 공유 화면에 인쇄 버튼', (await count(page, 'share-print')) > 0, '');
    await shot(page, 'v2320_11_share_map.png');
    await page.emulateMedia({ media: 'print' });
    await wait(page, 400);
    const printState = await page.evaluate(() => {
      const area = document.querySelector('[data-testid="share-print-area"]');
      if (!area) return { exists: false, display: '', text: '' };
      const style = getComputedStyle(area);
      return { exists: true, display: style.display, visibility: style.visibility, text: (area.textContent ?? '').replace(/\s+/g, ' ').slice(0, 240) };
    });
    rec('②-4 인쇄(PDF)용 일정표 렌더', printState.exists && printState.display !== 'none' && /Day 1/.test(printState.text), JSON.stringify(printState));
    await page.screenshot({ path: path.join(OUT_DIR, 'v2320_12_share_print.png') });
    await ctx.close();
  }

  /* ══ ①-2: 백업 내려받기(서버 일정 포함) ═════════════════════ */
  await pageA.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await wait(pageA, 2200);
  await pageA.getByTestId('me-advanced-toggle').click({ force: true }).catch(() => undefined);
  await wait(pageA, 700);
  const [download] = await Promise.all([
    pageA.waitForEvent('download', { timeout: 40000 }).catch(() => null),
    pageA.getByRole('button', { name: /백업 파일 저장/ }).first().click({ force: true }).catch(() => undefined),
  ]);
  let backupPath = '';
  let backupJson = null;
  if (download) {
    backupPath = path.join(OUT_DIR, `backup-A-${rnd}.json`);
    await download.saveAs(backupPath);
    backupJson = JSON.parse(readFileSync(backupPath, 'utf8'));
  }
  const backupPlans = backupJson?.data?.plans ?? [];
  const backupItems = backupPlans.reduce((sum, bundle) => sum + (bundle.items?.length ?? 0), 0);
  const backupExpenses = backupPlans.reduce((sum, bundle) => sum + (bundle.expenses?.length ?? 0), 0);
  rec('①-2 백업 JSON에 서버 일정 포함', Boolean(backupJson) && backupPlans.length >= 2 && backupItems >= 3, `plans=${backupPlans.length} items=${backupItems} expenses=${backupExpenses} bytes=${backupPath ? readFileSync(backupPath).length : 0}`);
  rec('①-2 백업 version 이 현재 앱 버전', backupJson?.version === '0.8.21', String(backupJson?.version ?? ''));
  rec('①-2 백업에 보관함·내 장소 포함', (backupJson?.data?.boards?.length ?? 0) >= 1 && (backupJson?.data?.saved_places?.length ?? 0) >= 1, `boards=${backupJson?.data?.boards?.length ?? 0} places=${backupJson?.data?.saved_places?.length ?? 0}`);
  rec('①-2 백업에 지출·바우처 포함', backupExpenses >= 1 && JSON.stringify(backupJson?.data ?? {}).includes('V2320-777'), `expenses=${backupExpenses}`);
  await shot(pageA, 'v2320_13_backup_saved.png');

  /* ══ ①-2: 다른 게스트(B)가 백업 복원 ════════════════════════ */
  guestB = await guestLogin(browser, 'B');
  rec('게스트 B 로그인', Boolean(guestB.token), guestB.errors.slice(-2).join(' | '));
  if (!guestB.token) throw new Error('guest B login failed');
  const tokenB = guestB.token;
  const pageB = guestB.page;
  const bPlansBefore = rows(await rest(tokenB, 'plans?select=id'));
  await pageB.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await wait(pageB, 2300);
  await pageB.getByTestId('me-advanced-toggle').click({ force: true }).catch(() => undefined);
  await wait(pageB, 700);
  if (backupPath) await pageB.locator('input[type="file"]').first().setInputFiles(backupPath).catch(() => undefined);
  await wait(pageB, 1800);
  const otherModal = await count(pageB, 'restore-other-confirm');
  if (otherModal > 0) {
    await pageB.getByTestId('restore-other-confirm').click({ force: true }).catch(() => undefined);
  }
  let bPlansAfter = [];
  const restoreDeadline = Date.now() + 70000;
  while (Date.now() < restoreDeadline) {
    await wait(pageB, 2500);
    bPlansAfter = rows(await rest(tokenB, `plans?select=id,title&order=created_at.desc`));
    if (bPlansAfter.some((plan) => String(plan.title).includes('v2320 오사카 검증'))) break;
  }
  const restoredBusan = bPlansAfter.find((plan) => String(plan.title).includes('v2320 부산 검증'));
  const restoredOsaka = bPlansAfter.find((plan) => String(plan.title).includes('v2320 오사카 검증'));
  rec('①-2 다른 계정에서 일정 복원', Boolean(restoredBusan && restoredOsaka), `전 ${bPlansBefore.length} → 후 ${bPlansAfter.length}: ${bPlansAfter.map((p) => p.title).slice(0, 4).join(' / ')}`);
  let restoredItems = [];
  if (restoredOsaka) restoredItems = rows(await rest(tokenB, `plan_items?select=title,lat,lng,address,local_address,voucher&plan_id=eq.${restoredOsaka.id}`));
  const restoredOsakaItem = restoredItems.find(
    (row) => String(row.title).includes('도톤보리') || row.voucher?.code === 'V2320-777',
  );
  rec(
    '①-2 복원된 장소: 좌표·현지주소·바우처 유지',
    Boolean(restoredOsakaItem && typeof restoredOsakaItem.lat === 'number' && restoredOsakaItem.local_address && restoredOsakaItem.voucher?.code === 'V2320-777'),
    JSON.stringify(restoredOsakaItem ?? {}).slice(0, 300),
  );
  let restoredExpenses = [];
  if (restoredBusan) restoredExpenses = rows(await rest(tokenB, `expenses?select=title,amount&plan_id=eq.${restoredBusan.id}`));
  rec('①-2 복원된 지출 유지', restoredExpenses.some((row) => row.title === 'v2320 점심' && row.amount === 24000), JSON.stringify(restoredExpenses));
  // 복원은 일정 → 보관함 → 내 장소 순서라, 일정이 보인 뒤 보관함·장소까지 기다린다.
  let bBoards = [];
  let bSaved = [];
  const extraDeadline = Date.now() + 60000;
  while (Date.now() < extraDeadline) {
    bBoards = rows(await rest(tokenB, 'stash_boards?select=id,name'));
    bSaved = rows(await rest(tokenB, 'saved_places?select=id,name'));
    if (bBoards.some((b) => String(b.name).includes('v2320 보관함')) && bSaved.some((p) => String(p.name).includes('v2320 저장 장소'))) break;
    await wait(pageB, 2500);
  }
  rec('①-2 복원된 보관함·내 장소', bBoards.some((b) => String(b.name).includes('v2320 보관함')) && bSaved.some((p) => String(p.name).includes('v2320 저장 장소')), `boards=${bBoards.length} places=${bSaved.length}`);
  await pageB.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(pageB, 3500);
  const bHome = (await pageB.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('①-2 복원 후 홈에 일정 표시', /v2320 부산 검증/.test(bHome), bHome.slice(0, 120));
  await shot(pageB, 'v2320_14_restored_home.png');
} catch (error) {
  rec('검증 스크립트 완주', false, error instanceof Error ? error.stack?.slice(0, 700) ?? error.message : String(error));
} finally {
  const delA = guestA?.token ? await deleteGuest(guestA.token) : 'none';
  const delB = guestB?.token ? await deleteGuest(guestB.token) : 'none';
  console.log(`\n게스트 정리: A=${delA} B=${delB}`);
  rec('게스트 A 삭제(204)', delA === '204', delA);
  rec('게스트 B 삭제(204)', delB === '204', delB);
  await guestA?.context.close().catch(() => undefined);
  await guestB?.context.close().catch(() => undefined);
  await browser.close();
  if (server) await server.close();
  writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
  console.log(`\n==== v23.20 실서버 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length} ====`);
  console.log(`결과: ${OUT}`);
}
