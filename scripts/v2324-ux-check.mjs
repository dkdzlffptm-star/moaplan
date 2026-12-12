/**
 * v23.24 UX 반복 점검 검증 — 390×844 실제 화면에서 이번 회차에 고친 불편점을 기계로 확인한다.
 *
 *   node scripts/v2324-ux-check.mjs                                  # 라이브(배포본)
 *   MOA_BASE=http://127.0.0.1:4173 node scripts/v2324-ux-check.mjs    # 로컬 프리뷰
 *
 * 확인 항목(이번 회차 수정)
 *   C1 준비물 담당자 배지 터치 영역 ≥ 32px
 *   C2 준비물 탭 — 목록이 입력 바로 아래(추천 묶음은 목록 뒤)
 *   C3 날씨 맞춤 준비물 — 목록이 있으면 접혀 있고(펼치면 그룹 버튼), 목록이 비면 펼쳐져 있다
 *   C4 포토북 — 30장 안내가 한 번만(0/30장 + 한 줄)
 *   C5 공동보관함 — 장소가 없으면 지역 칩 줄(‘전체’ 하나)을 그리지 않는다
 *   C6 투표 — 확정 버튼의 조사가 받침에 맞는다(‘돼지국밥’을 / ‘밀면’을 / ‘회’를)
 *
 * 게스트 1명을 만들어 일정·장소·준비물·투표를 심고, 끝나면 delete_my_account(204).
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2324');
mkdirSync(OUT_DIR, { recursive: true });
const OUT = path.join(OUT_DIR, process.env.MOA_SUFFIX ? `live-${process.env.MOA_SUFFIX}.json` : 'ui.json');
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
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
}
const api = (token, pathname, init = {}) =>
  fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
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
const shot = (name) => page.screenshot({ path: path.join(OUT_DIR, `${process.env.MOA_PREFIX ?? 'v2324'}_${name}_390x844.png`) });
const count = (id) => page.getByTestId(id).count();

let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(3000);
  if (!(await count('home-new-plan'))) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 25000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await count('home-new-plan'))) await wait(900);
  }
  for (let i = 0; i < 6; i += 1) {
    if (await count('tour-skip-x')) {
      await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
      await wait(400);
      continue;
    }
    break;
  }
  token = await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (t) return t;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  rec('게스트 세션', Boolean(token), token ? '세션 있음' : '세션 없음');

  const planRes = await api(token, 'plans', {
    method: 'POST',
    body: JSON.stringify({
      owner_id: uid,
      title: '부산 먹방 1박 2일',
      kind: 'travel',
      start_date: '2026-12-19',
      end_date: '2026-12-20',
      destination: '부산',
      memo: '',
      emoji: '🍜',
      share_slug: `v2324-${Math.random().toString(36).slice(2, 8)}`,
      is_public: true,
      travel_mode: true,
      currency: 'KRW',
      exchange_rate: 1,
      checklist: [
        { id: 'c1', text: '여권/신분증', done: false, assignee: '공통' },
        { id: 'c2', text: '보조배터리', done: true, assignee: '주최자' },
        { id: 'c3', text: '우산', done: false, assignee: '공통' },
      ],
      budget_krw: 400000,
      flights: [],
      polls: [
        {
          id: 'p1',
          question: '둘째 날 점심 뭐 먹지?',
          multi: false,
          closed: false,
          options: [
            { id: 'o1', name: '돼지국밥', category: 'food', votes: 1, cost: 0 },
            { id: 'o2', name: '밀면', category: 'food', votes: 0, cost: 0 },
            { id: 'o3', name: '회', category: 'food', votes: 0, cost: 0 },
          ],
          ballots: [{ voter: '주최자', option_ids: ['o1'], voted_at: new Date().toISOString() }],
          created_at: new Date().toISOString(),
        },
      ],
    }),
  });
  const planJson = await planRes.json().catch(() => null);
  const planId = Array.isArray(planJson) ? planJson[0]?.id : planJson?.id;
  rec('일정 심기', planRes.status === 201 && Boolean(planId), `HTTP ${planRes.status}`);
  await api(token, 'plan_items', {
    method: 'POST',
    body: JSON.stringify([
      { plan_id: planId, day_index: 1, sort_order: 0, time: '10:00', title: '해운대 해수욕장', category: 'sight', address: '부산 해운대구', lat: 35.1587, lng: 129.1603, memo: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null },
      { plan_id: planId, day_index: 1, sort_order: 1, time: '12:30', title: '광안리 밀면집', category: 'food', address: '부산 수영구', lat: 35.1532, lng: 129.1186, memo: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null },
    ]),
  });
  await api(token, 'plan_members', {
    method: 'POST',
    body: JSON.stringify([
      { plan_id: planId, name: '주최자', user_id: uid, role: 'owner' },
      { plan_id: planId, name: '민지', user_id: null, role: 'member' },
    ]),
  });

  // ─── 준비물 탭
  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await wait(3200);
  await page.getByRole('button', { name: /^준비물$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1400);

  // C1 담당자 배지 터치 영역
  const badge = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button[aria-label*="담당자 변경"]')][0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height) };
  });
  await shot('01_checklist');
  rec('C1 담당자 배지 터치 영역 ≥ 32px', Boolean(badge) && badge.h >= 32 && badge.w >= 44, JSON.stringify(badge));

  // C2 목록이 입력 바로 아래 — 첫 항목 y 가 추천 묶음 y 보다 위
  const order = await page.evaluate(() => {
    const first = document.querySelector('button[aria-label$="완료"], button[aria-label$="완료 취소"]');
    const packs = document.querySelector('[data-testid="checklist-packs"]');
    const item = first?.closest('div.rounded-xl') ?? first;
    const y = (el) => (el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null);
    return { itemY: y(item), packsY: y(packs) };
  });
  rec('C2 목록이 추천 묶음보다 위', order.itemY != null && order.packsY != null && order.itemY < order.packsY, `항목 ${order.itemY} · 묶음 ${order.packsY}`);

  // C3 날씨 카드 — 목록이 있으면 접힘
  const weather = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="checklist-weather"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return { open: card.getAttribute('data-open'), h: Math.round(r.height), addButtons: card.querySelectorAll('[data-testid^="checklist-weather-add-"]').length };
  });
  rec('C3a 날씨 카드가 접혀 있다(목록 있음)', weather?.open === '0' && weather.addButtons === 0 && (weather?.h ?? 999) < 130, JSON.stringify(weather));
  if (weather) {
    await page.locator('[data-testid="checklist-weather"] button').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(700);
    const opened = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="checklist-weather"]');
      return card ? { open: card.getAttribute('data-open'), addButtons: card.querySelectorAll('[data-testid^="checklist-weather-add-"]').length } : null;
    });
    rec('C3b 눌러서 펼치면 추천 버튼이 나온다', opened?.open === '1' && (opened?.addButtons ?? 0) > 0, JSON.stringify(opened));
    await page.locator('[data-testid="checklist-weather"] button').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(500);
  }

  // C3c/C3d — 목록을 비우고 다시 열면 날씨 카드가 펼쳐져 있고, 항목을 담아도 접히지 않는다(레이아웃 시프트 방지)
  await api(token, `plans?id=eq.${planId}`, { method: 'PATCH', body: JSON.stringify({ checklist: [] }) });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(3000);
  await page.getByRole('button', { name: /^준비물$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1200);
  const emptyWeather = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="checklist-weather"]');
    return card ? { open: card.getAttribute('data-open'), addButtons: card.querySelectorAll('[data-testid^="checklist-weather-add-"]').length } : null;
  });
  rec('C3c 목록이 비면 날씨 카드가 펼쳐져 있다', emptyWeather?.open === '1' && (emptyWeather?.addButtons ?? 0) > 0, JSON.stringify(emptyWeather));
  const nameInput = page.locator('input[placeholder^="예) 여권"]').first();
  if (await nameInput.count()) {
    await nameInput.fill('우비');
    await wait(200);
    await page.locator('button[aria-label="체크리스트 추가"]').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(2000);
  }
  const afterAdd = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="checklist-weather"]');
    const rows = document.querySelectorAll('button[aria-label$="완료"], button[aria-label$="완료 취소"]').length;
    return card ? { open: card.getAttribute('data-open'), rows } : null;
  });
  rec('C3d 항목을 하나 담아도 날씨 카드가 접히지 않는다', afterAdd?.open === '1' && (afterAdd?.rows ?? 0) >= 1, JSON.stringify(afterAdd));

  // C6 투표 확정 버튼 조사 — 일정 탭
  await page.getByRole('button', { name: /^일정$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1400);
  const confirmText = await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="poll-confirm-open"]');
    return btn ? (btn.innerText || '').replace(/\s+/g, ' ').trim() : '';
  });
  await shot('02_poll_confirm');
  rec('C6 투표 확정 문구 조사(‘돼지국밥’을)', /돼지국밥’을|돼지국밥'을/.test(confirmText), confirmText);

  // C4 포토북 30장 안내 한 번
  await page.getByRole('button', { name: /^포토북$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1500);
  const photoText = await page.evaluate(() => (document.querySelector('main') ?? document.body).innerText.replace(/\s+/g, ' '));
  const limitHits = (photoText.match(/30장/g) ?? []).length;
  await shot('03_photobook');
  rec('C4 포토북 30장 안내 2회 이하(장수 표시 + 한 줄)', limitHits <= 2, `30장 ${limitHits}회 · ${photoText.slice(0, 160)}`);
  const autoSort = (photoText.match(/장소·시간순/g) ?? []).length;
  rec('C4b 자동 정리 안내 1회', autoSort <= 1, `장소·시간순 ${autoSort}회`);

  // C5 공동보관함 — 장소 0이면 지역 칩 없음
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await wait(2600);
  const stash = await page.evaluate(() => {
    const body = (document.querySelector('main') ?? document.body).innerText;
    const chips = [...document.querySelectorAll('header button')].map((b) => (b.innerText || '').trim());
    return { hasAllChip: chips.includes('전체'), empty: body.includes('아직 담은 장소가 없어요'), hasLikeHint: body.includes('좋아요를 누르거나') };
  });
  await shot('04_stash_empty');
  rec('C5 장소 0일 때 지역 칩(전체) 없음', stash.empty && !stash.hasAllChip, JSON.stringify(stash));
} catch (error) {
  rec('실행 예외', false, String(error).slice(0, 300));
} finally {
  if (token) {
    const del = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    rec('게스트 계정 정리(delete_my_account 204)', del.status === 204 || del.status === 200, `HTTP ${del.status}`);
  }
  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n==== v23.24 UX ${results.length}항목 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
  console.log(`결과: ${OUT}`);
  process.exit(results.some((r) => !r.ok) ? 1 : 0);
}
