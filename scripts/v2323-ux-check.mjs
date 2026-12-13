/**
 * v23.23 UX 반복 개선 검증 — 390×844 로 홈 → 새 일정 → 일정 → 지도 → 정산 → 공유를 실제로 눌러 본다.
 *
 *   node scripts/v2323-ux-check.mjs                 # 라이브(배포본) 검증
 *   MOA_BASE=http://127.0.0.1:4173 node scripts/v2323-ux-check.mjs   # 로컬 프리뷰
 *
 * - 게스트 1명을 만들고(있으면 저장된 세션 재사용) 끝나면 delete_my_account(204)로 지운다.
 * - 일정·장소는 REST 로 심는다(핀 겹침을 10m 이내 좌표로 정확히 만들기 위해).
 * - 결과: qa-results/v2323/live.json · 스크린샷 qa-results/v2323/live_*.png
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2323');
mkdirSync(OUT_DIR, { recursive: true });
const SUFFIX = process.env.MOA_SUFFIX ?? '';
const OUT = path.join(OUT_DIR, `live${SUFFIX}.json`);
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
  writeFileSync(
    OUT,
    JSON.stringify(
      { base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results },
      null,
      1,
    ),
  );
}

// 로컬 프리뷰(MOA_BASE=127.0.0.1)면 이 프로세스 안에서 vite preview 를 띄운다.
let server = null;
if (/^http:\/\/127\.0\.0\.1/.test(BASE)) {
  const { preview } = await import('vite');
  const port = Number(new URL(BASE).port || 4173);
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port, strictPort: true }, logLevel: 'warn' });
  }
}

const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOpts);

const STATE = path.join(OUT_DIR, 'session.json');

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  ...(existsSync(STATE) ? { storageState: STATE } : {}),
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
const wait = (ms) => page.waitForTimeout(ms);
const count = (id) => page.getByTestId(id).count();
const txt = async (id) => ((await count(id)) ? (await page.getByTestId(id).first().innerText()).replace(/\n/g, ' ').trim() : '');
const shot = (name, full = false) => page.screenshot({ path: path.join(OUT_DIR, `${SUFFIX ? SUFFIX + '_' : ''}${name}`), fullPage: full });

async function accessToken() {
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
async function deleteGuest(token) {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}

/** 10m 이내로 겹치는 두 곳(우메다) + 흩어진 네 곳 — 지도 핀이 실제로 겹치는지 본다. */
const ITEMS = [
  { day_index: 1, sort_order: 0, time: '09:00', title: '우메다 스카이빌딩', category: 'sight', address: '오사카 우메다', lat: 34.70545, lng: 135.49029 },
  { day_index: 1, sort_order: 1, time: '10:30', title: '우메다 지하상가 맛집', category: 'food', address: '오사카 우메다', lat: 34.70548, lng: 135.49033 },
  { day_index: 1, sort_order: 2, time: '12:00', title: '우메다 근처 카페', category: 'cafe', address: '오사카 우메다', lat: 34.70542, lng: 135.49025 },
  { day_index: 1, sort_order: 3, time: '14:00', title: '오사카성', category: 'sight', address: '오사카 주오구', lat: 34.68732, lng: 135.52584 },
  { day_index: 1, sort_order: 4, time: '17:30', title: '도톤보리 타코야키', category: 'food', address: '오사카 도톤보리', lat: 34.66872, lng: 135.50128 },
];

let token = null;
let planId = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(3200);
  if (!(await count('home-new-plan'))) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 25000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await count('home-new-plan'))) await wait(900);
  }
  for (let i = 0; i < 6; i += 1) {
    if (await count('profile-save')) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await wait(800);
      continue;
    }
    if (await count('tour-skip')) {
      await page.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
      await wait(500);
      continue;
    }
    break;
  }
  await context.storageState({ path: STATE });
  token = await accessToken();
  rec('게스트 세션', Boolean(token), token ? '세션 있음' : '세션 없음');
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(2500);

  // ─── 홈: 첫 화면 진입점 밀도·위계
  const homeEntry = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return null;
    const planList = document.querySelector('[data-testid="plan-card"], [data-testid="home-empty"], [data-testid="home-hero"]');
    const buttons = [...main.querySelectorAll('button')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && (!planList || r.top < planList.getBoundingClientRect().top);
    });
    return { count: buttons.length, labels: buttons.map((el) => (el.innerText || el.getAttribute('aria-label') || '').replace(/\n/g, ' ').trim().slice(0, 24)) };
  });
  await shot('home.png');
  rec('홈 첫 화면 진입점 수(계획 목록 위)', (homeEntry?.count ?? 99) <= 7, `${homeEntry?.count}개 · ${homeEntry?.labels.join(' / ')}`);

  // ─── 새 일정 시트: 위계(주요 시작 카드 2개 + 부가)
  await page.getByTestId('home-new-plan').click();
  await wait(900);
  const pickInfo = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="newplan-city-quick"]')?.closest('div.space-y-2\\.5') ?? document.body;
    const buttons = [...root.querySelectorAll('button')].filter((el) => el.getBoundingClientRect().height > 0);
    return { count: buttons.length, labels: buttons.map((el) => (el.innerText || '').replace(/\n/g, ' ').trim().slice(0, 18)) };
  });
  await shot('newplan_pick.png');
  rec('새 일정 첫 화면 선택지 수', true, `${pickInfo.count}개 · ${pickInfo.labels.join(' / ')}`);
  rec('새 일정 — 주요 시작 카드 2개(새 일정·AI) 존재', (await count('newplan-manual')) > 0 && (await page.getByText(/AI 10초 코스/).count()) > 0, '');
  await page.keyboard.press('Escape');
  await wait(600);

  // ─── 일정 심기(REST): 핀 겹침·카드 액션 줄 확인용
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  const planRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      owner_id: uid,
      title: '오사카 2박 3일 먹방 여행',
      kind: 'travel',
      start_date: '2026-12-20',
      end_date: '2026-12-22',
      destination: '일본 오사카',
      memo: '',
      emoji: '🍜',
      share_slug: `v2323-${Math.random().toString(36).slice(2, 8)}`,
      is_public: false,
      travel_mode: true,
      currency: 'JPY',
      exchange_rate: 9.4,
      checklist: [],
      budget_krw: 500000,
      flights: [],
    }),
  });
  const planJson = await planRes.json().catch(() => null);
  planId = Array.isArray(planJson) ? planJson[0]?.id : planJson?.id;
  if (planId) {
    const itemRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plan_items`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(ITEMS.map((row) => ({ ...row, plan_id: planId, memo: '', cost: 0, is_custom_place: false, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null }))),
    });
    rec('장소 5곳 심기', itemRes.status === 201 || itemRes.status === 200, `HTTP ${itemRes.status}`);
    await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
    await wait(3500);
    await shot('plan_top.png');
  }

  // ─── 일정 상단·카드 액션 줄이 390px 에서 줄바꿈되지 않는가
  // v23.33: 카드 기본 액션은 지도·길찾기·⋯ 3개다('대안'은 ⋯ 안). 기준은 기본 줄의 첫 버튼으로 잡는다.
  const actionRows = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="item-map-open"]')].map((el) => {
      const row = el.parentElement;
      const children = [...row.children].map((c) => c.getBoundingClientRect());
      const rowBox = row.getBoundingClientRect();
      return {
        buttons: row.querySelectorAll(':scope > button').length,
        rowHeight: Math.round(rowBox.height),
        childTops: children.map((c) => Math.round(c.top)),
        maxRight: Math.round(Math.max(...children.map((c) => c.right))),
        rowRight: Math.round(rowBox.right),
      };
    });
    return rows;
  });
  const wrapped = actionRows.filter((r) => new Set(r.childTops).size > 1);
  rec('카드 액션 버튼(지도·길찾기·더보기) 줄바꿈 없음', wrapped.length === 0, `${actionRows.length}장 중 ${wrapped.length}장 줄바꿈 · ${JSON.stringify(actionRows[0] ?? {})}`);
  rec('카드 기본 액션 3개', actionRows.length > 0 && actionRows.every((r) => r.buttons === 3), JSON.stringify(actionRows.map((r) => r.buttons)));

  // ─── 지도: 겹친 핀이 흩어져 눌리는가
  if (await count('route-map-resize')) {
    await page.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(900);
    await shot('map_view.png');
    const pins = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.mp-pin')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return nodes;
    });
    const uniq = new Set(pins.map((p) => `${p.x},${p.y}`));
    let overlaps = 0;
    for (let i = 0; i < pins.length; i += 1) {
      for (let j = i + 1; j < pins.length; j += 1) {
        const a = pins[i];
        const b = pins[j];
        if (Math.abs(a.x - b.x) < 12 && Math.abs(a.y - b.y) < 12) overlaps += 1;
      }
    }
    await shot('map_pins.png');
    /* 해외 일정은 앱이 구글맵으로 자동 전환한다(키가 살아 있는 날). 구글맵 마커는 DOM(.mp-pin)이 아니라
       캔버스/SVG 라 개수를 셀 수 없음 — 그때는 국내 일정을 하나 더 만들어 기본 지도(Leaflet)에서 같은 성질을 잰다. */
    let pinCount = pins.length;
    let overlapsFinal = overlaps;
    let uniqFinal = uniq.size;
    if (pins.length === 0) {
      rec('해외 일정 지도 제공자', true, '구글맵 경로(마커가 DOM 이 아니어서 별도 측정)');
      const seoulSlug = `v2323b-${Math.random().toString(36).slice(2, 8)}`;
      const seoulRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({
          owner_id: uid,
          title: '서울 한 자리 핀 점검',
          kind: 'travel',
          start_date: '2026-12-20',
          end_date: '2026-12-20',
          destination: '서울',
          memo: '',
          emoji: '📍',
          share_slug: seoulSlug,
          is_public: false,
          travel_mode: false,
          currency: 'KRW',
          exchange_rate: 1,
          checklist: [],
          budget_krw: 0,
          flights: [],
        }),
      });
      const seoulJson = await seoulRes.json().catch(() => null);
      const seoulId = Array.isArray(seoulJson) ? seoulJson[0]?.id : seoulJson?.id;
      if (seoulId) {
        await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plan_items`, {
          method: 'POST',
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify([
            { plan_id: seoulId, day_index: 1, sort_order: 0, time: '10:00', title: '성수 카페', category: 'cafe', address: '서울 성동구', lat: 37.5445, lng: 127.0559, memo: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null },
            { plan_id: seoulId, day_index: 1, sort_order: 1, time: '10:30', title: '성수 빵집', category: 'food', address: '서울 성동구', lat: 37.54453, lng: 127.05593, memo: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null },
            { plan_id: seoulId, day_index: 1, sort_order: 2, time: '11:00', title: '성수 편집숍', category: 'etc', address: '서울 성동구', lat: 37.54447, lng: 127.05586, memo: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null },
          ]),
        });
        await page.goto(`${BASE}/#/plan/${seoulId}`, { waitUntil: 'domcontentloaded' });
        await wait(3500);
        // 기본 지도(Leaflet)로 바꿔 DOM 핀을 잰다 — 기기 기본값이 구글맵이라 그대로 두면 마커가 DOM 이 아니다.
        await page.getByText('기본 지도', { exact: true }).first().click({ timeout: 6000 }).catch(() => undefined);
        await wait(1500);
        await page.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
        await wait(1200);
        const domPins = await page.evaluate(() =>
          [...document.querySelectorAll('.mp-pin')].map((el) => {
            const r = el.getBoundingClientRect();
            return { x: Math.round(r.x), y: Math.round(r.y) };
          }),
        );
        let domOverlaps = 0;
        for (let i = 0; i < domPins.length; i += 1) {
          for (let j = i + 1; j < domPins.length; j += 1) {
            if (Math.abs(domPins[i].x - domPins[j].x) < 12 && Math.abs(domPins[i].y - domPins[j].y) < 12) domOverlaps += 1;
          }
        }
        await shot('map_pins_domestic.png');
        pinCount = domPins.length;
        overlapsFinal = domOverlaps;
        uniqFinal = new Set(domPins.map((p) => `${p.x},${p.y}`)).size;
        rec('국내 지도 핀 겹침 해소(같은 자리 3곳)', domPins.length >= 3 && domOverlaps === 0, `핀 ${domPins.length}개 · 겹친 쌍 ${domOverlaps} · 고유 좌표 ${uniqFinal}`);
        await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${seoulId}`, {
          method: 'DELETE',
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
        });
        // 뒤 단계(정산·공유 시트)는 원래 일정 화면에서 이어진다.
        await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
        await wait(3000);
      }
    }
    rec('지도 핀 겹침 해소(같은 자리 12px 이내 쌍)', pinCount > 0 && overlapsFinal === 0 && uniqFinal === pinCount, `핀 ${pinCount}개 · 겹친 쌍 ${overlapsFinal} · 고유 좌표 ${uniqFinal}`);
    if (pinCount > 0 && (await page.locator('.mp-pin').count()) > 0) {
      const pin = page.locator('.mp-pin').nth(1);
      await pin.click({ force: true }).catch(() => undefined);
      await wait(700);
      const popup = await page.locator('.mp-popup').count();
      rec('겹쳐 있던 두 번째 핀도 눌려 정보가 뜬다', popup > 0, `팝업 ${popup}`);
      await shot('map_pin_tap.png');
    }
  } else {
    rec('지도 카드 렌더', false, 'route-map-resize 없음');
  }

  // ─── 정산: 지출 추가 시트 안의 영수증 진입점
  await page.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await wait(1600);
  // 참여자가 없으면 지출 추가 자체가 막히므로 먼저 한 명 넣는다(실사용자와 같은 순서).
  if (await count('split-member-add')) {
    await page.getByTestId('split-member-add').first().click().catch(() => undefined);
    await wait(700);
    if (await count('split-member-name')) {
      await page.getByTestId('split-member-name').fill('지민').catch(() => undefined);
      await page.getByTestId('split-member-add-save').click().catch(() => undefined);
      await wait(1200);
    }
  }
  if (await count('split-empty-add')) await page.getByTestId('split-empty-add').click().catch(() => undefined);
  else await page.getByTestId('split-add-expense').click().catch(async () => {
    await page.getByRole('button', { name: /지출 추가|Add expense/ }).first().click().catch(() => undefined);
  });
  await wait(1200);
  const receiptEntry = await count('exp-receipt-scan');
  await shot('add_expense.png');
  rec('지출 추가 시트 안 영수증 스캔 진입점', receiptEntry > 0, receiptEntry ? 'exp-receipt-scan' : '없음');
  if (receiptEntry) {
    // 적던 내용이 스캔을 다녀와도 남아 있는지 — 제미나이 교차검증 지적(입력값 증발) 반영 확인(v23.23)
    await page.locator('#exp-title').fill('스캔 테스트 지출').catch(() => undefined);
    await page.locator('#exp-amount').fill('1200').catch(() => undefined);
    await page.getByTestId('exp-receipt-scan').click();
    await wait(1400);
    const scanOpen = await page.getByText(/영수증|1초 스캔/).count();
    await shot('receipt_from_expense.png');
    rec('지출 추가 → 영수증 스캔 시트 열림', scanOpen > 0, `텍스트 ${scanOpen}`);
    await page.keyboard.press('Escape');
    await wait(700);
    const keptTitle = await page.locator('#exp-title').inputValue().catch(() => '(없음)');
    const keptAmount = await page.locator('#exp-amount').inputValue().catch(() => '(없음)');
    await shot('expense_after_scan_cancel.png');
    rec('스캔 취소 후 적던 지출 내용 유지', keptTitle === '스캔 테스트 지출' && keptAmount === '1200', `${keptTitle} / ${keptAmount}`);
  }
  await page.keyboard.press('Escape');
  await wait(500);

  // ─── 순서·편집 시트 가독성 (사용자는 도구 시트에서 연다)
  await page.getByTestId('plan-tools').click().catch(() => undefined);
  await wait(1000);
  let bulkOpened = false;
  if (await count('more-bulk-order')) {
    await page.getByTestId('more-bulk-order').click().catch(() => undefined);
    bulkOpened = true;
  }
  await wait(1300);
  if (!bulkOpened) {
    await page.getByTestId('timeline-bulk-order').scrollIntoViewIfNeeded().catch(() => undefined);
    await page.getByTestId('timeline-bulk-order').click({ force: true }).catch(() => undefined);
    await wait(1200);
  }
  await shot('bulk_sheet.png');
  const bulkSections = await page.evaluate(() => {
    const sheet = document.querySelector('[aria-modal="true"]') ?? document.body;
    return [...sheet.querySelectorAll('section')].map((s) => (s.innerText || '').split('\n')[0].slice(0, 30));
  });
  rec('순서·편집 시트 섹션', bulkSections.length >= 3, bulkSections.join(' / '));
  await page.keyboard.press('Escape');
  await wait(600);

  // ─── 공유 시트
  await page.getByTestId('plan-share').click();
  await wait(1400);
  await shot('share_sheet.png');
  const shareButtons = await page.evaluate(() => {
    const sheet = document.querySelector('[aria-modal="true"]') ?? document.body;
    return [...sheet.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0).length;
  });
  rec('공유 시트 버튼 수', true, `${shareButtons}개`);
  await page.keyboard.press('Escape');
  await wait(600);

  const versionText = await page.evaluate(async () => {
    const res = await fetch('sw.js', { cache: 'no-store' }).catch(() => null);
    const text = res && res.ok ? await res.text() : '';
    return (text.match(/moaplan-v[0-9.]+/) ?? [''])[0];
  });
  rec('서비스워커 버전', /moaplan-v23\.2[3-9]/.test(versionText), versionText || '읽지 못함');
} catch (error) {
  rec('스크립트 실행', false, error instanceof Error ? error.message : String(error));
  await shot('error.png').catch(() => undefined);
} finally {
  // 심은 일정이 남지 않도록 지운다(계정 삭제 대상이라 실제로는 cascade).
  if (planId && token) {
    await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}`, {
      method: 'DELETE',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  }
  if (process.env.MOA_KEEP_SESSION === '1') {
    rec('게스트 계정 유지(재검증용)', true, 'MOA_KEEP_SESSION=1');
  } else {
    const status = await deleteGuest(token);
    rec('게스트 계정 정리(delete_my_account 204)', status === '204' || status === 'no-token', `HTTP ${status}`);
  }
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await server?.close?.().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== ${results.length - failed}/${results.length} 통과 ====`);
process.exitCode = failed > 0 ? 1 : 0;
