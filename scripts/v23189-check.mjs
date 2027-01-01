/**
 *  v23.191 화면 검증 (데모 빌드 · 390×844) — 모아플랜 디자인·UI 개편 55탄.
 *   ① 공동보관함 자잘한 정리 — 멤버 '게스트6066, 나' 중복 제거('게스트6066' 만) · '{who}님이 담음' 말투 ·
 *      빈 화면 주 버튼 1개(상단 '+' 장소 담기 secondary · 빈 카드 '여러 곳 붙여넣어 담기' primary) ·
 *      검색 placeholder 짧게('장소·주소 검색 (예: 성수 카페)') 잘림 0.
 *   ② 일괄 담기 자동 지역·좌표 보완 — '오사카 맛집 보드'(힌트 오사카)에 3줄 붙여넣기 →
 *      검색 응답(Photon·Wikidata 목 픽스처)으로 3곳 모두 지역 '오사카' · '지도 위치' 칩 · 지도 카드 '핀 3개'.
 *   ③ 위치를 못 찾은 줄 — 힌트 없는 '내 보관함'에서 담으면 지역 '기타' · 핀 없음 · 푸터 '핀이 없는 장소 1곳' 안내.
 *   ④ 공유 랜딩 Google 버튼 — 'Google로 계속하기' (옛 '베타 테스터 전용' 없음).
 *   ⑤ 빈 보관함 안내 '목록을 붙여넣어 한 번에 담거나, 친구를 초대해 함께 모아 보세요.'(헤더 버튼 되풀이 제거) · 마이 버전 0.8.191 (v23.191) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23189
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23189');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const photonFeature = (name, city, country, lat, lng) => ({
  type: 'Feature',
  properties: { name, city, state: 'Osaka', country: 'Japan', countrycode: 'JP' },
  geometry: { type: 'Point', coordinates: [lng, lat] },
});
const mockSearch = async (ctx) => {
  await ctx.route('**://photon.komoot.io/**', async (route) => {
    const u = new URL(route.request().url());
    const q = (u.searchParams.get('q') ?? '').toLowerCase();
    let features = [];
    if (q.includes('dotonbori')) features = [photonFeature('Dotonbori', 'Osaka', 'Japan', 34.6686752, 135.4989978)];
    else if (q.includes('mizuno') || q.includes('미즈노')) features = [photonFeature('Mizuno', 'Osaka', 'Japan', 34.6683721, 135.5032203)];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ type: 'FeatureCollection', features }) });
  }).catch(() => undefined);
  await ctx.route('**://nominatim.openstreetmap.org/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })).catch(() => undefined);
  await ctx.route('**://dapi.kakao.com/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ documents: [] }) })).catch(() => undefined);
  await ctx.route('**://www.wikidata.org/**', async (route) => {
    const u = new URL(route.request().url());
    const action = u.searchParams.get('action');
    if (action === 'wbsearchentities') {
      const search = u.searchParams.get('search') ?? '';
      const hit = search.includes('구로몬');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ search: hit ? [{ id: 'Q9001', label: '구로몬 시장', description: '오사카의 시장' }] : [] }) });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          entities: {
            Q9001: {
              labels: { ko: { value: '구로몬 시장' }, en: { value: 'Kuromon Market' } },
              descriptions: { ko: { value: '오사카의 시장' } },
              claims: { P625: [{ mainsnak: { datavalue: { value: { latitude: 34.6653277, longitude: 135.5069795 } } } }] },
            },
          },
        }),
      });
    }
  }).catch(() => undefined);
};
const makeCtx = async (viewport) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await mockSearch(ctx);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  return { ctx, p };
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
};
const seedStashState = async (p, { boards, stashes, plan }) => p.evaluate(({ boards, stashes, plan }) => {
  const key = 'moaplan.demo.state.v2';
  const st = JSON.parse(localStorage.getItem(key) ?? '{}');
  st.boards = boards;
  st.stashes = stashes;
  if (plan) {
    const base = st.plans?.[0];
    const full = { ...base, ...plan };
    st.plans = (st.plans ?? []).filter((x) => x.id !== full.id);
    st.items = (st.items ?? []).filter((x) => x.plan_id !== full.id);
    st.plans.push(full);
    st.items.push(...(plan.items ?? []).map((r, i) => ({ id: `itm_v88_${i}`, plan_id: full.id, day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null })));
  }
  localStorage.setItem(key, JSON.stringify(st));
  return { boards: st.boards.length, stashes: st.stashes.length, plans: st.plans?.length ?? 0 };
}, { boards, stashes, plan });
const reloadAt = async (p, url) => {
  await p.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
};
const nowIso = new Date().toISOString();

try {
  const { ctx, p } = await makeCtx({ width: 390, height: 844 });
  await enterGuest(p);

  /* ① 멤버 중복 정리 + '담음' 말투 */
  const seed1 = await seedStashState(p, {
    boards: [{ id: 'b_v88_a', owner_id: 'u_demo_moa', name: '내 보관함', members: ['게스트6066', '나'], is_shared: false, invite_slug: 'my-v88', created_at: nowIso }],
    stashes: [{ id: 's_v88_1', board_id: 'b_v88_a', added_by: '게스트6066', region: '오사카', name: '도톤보리 & 글리코상', category: 'sight', source: '여러 곳 붙여넣기', memo: '', cost: 0, likes: 0, lat: 34.6687, lng: 135.5013, created_at: nowIso }],
  });
  await reloadAt(p, `${BASE}/#/stash`);
  const A = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const card = document.querySelector('main h3')?.closest('div.rounded-2xl');
    return { members: txt(document.querySelector('[data-testid="stash-board-members"]')), card: txt(card), pins: txt(document.querySelector('[data-testid="stash-map-card"]')), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '01-stash-member-dedup');
  record("①-a 멤버 중복 제거 — '게스트6066, 나' → '게스트6066' · 카드 '{who}님이 담음' (옛 '던짐' 없음) · '핀 1개' · 넘침 0",
    Boolean(seed1) && A.members === '게스트6066' && !/,\s*나/.test(A.members) && /게스트6066님이 담음/.test(A.card) && !/던짐/.test(A.card) && /핀 1개/.test(A.pins) && A.scrollW <= 390,
    JSON.stringify(A).slice(0, 400));

  /* ①-b 빈 화면 주 버튼 1개 + placeholder */
  await seedStashState(p, {
    boards: [{ id: 'b_v88_empty', owner_id: 'u_demo_moa', name: '새 보관함', members: ['나'], is_shared: false, invite_slug: 'empty-v88', created_at: nowIso }],
    stashes: [],
  });
  await reloadAt(p, `${BASE}/#/stash`);
  const E = await p.evaluate(() => {
    const top = document.querySelector('[data-testid="stash-add-open"]');
    const batch = document.querySelector('[data-testid="stash-empty-batch"]');
    const bg = (el) => (el ? getComputedStyle(el).backgroundColor : null);
    const BRAND = 'rgb(23, 95, 214)';
    const blues = [...document.querySelectorAll('header button, [data-testid="stash-empty"] button')].filter((b) => getComputedStyle(b).backgroundColor === BRAND).map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim());
    return {
      variant: top?.getAttribute('data-variant'), topBg: bg(top), batchBg: bg(batch),
      topText: (top?.innerText ?? '').trim(), batchText: (batch?.innerText ?? '').replace(/\s+/g, ' ').trim(), blues, empty: Boolean(document.querySelector('[data-testid="stash-empty"]')), emptyText: (document.querySelector('[data-testid="stash-empty"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '02-stash-empty-single-primary');
  record("①-b 빈 보관함 — 파란 주 버튼 1개(빈 카드 '여러 곳 한 번에 붙여넣어 담기') · 상단 '+ 장소 담기' secondary(흰 바탕) · 넘침 0",
    E.empty && E.variant === 'secondary' && E.topBg === 'rgb(255, 255, 255)' && E.batchBg === 'rgb(23, 95, 214)' && E.blues.length === 1 && E.blues[0].includes('여러 곳 한 번에 붙여넣어 담기') && E.emptyText.includes('목록을 붙여넣어 한 번에 담거나, 친구를 초대해 함께 모아 보세요.') && !E.emptyText.includes('위의 ‘장소 담기’') && E.scrollW <= 390,
    JSON.stringify(E).slice(0, 500));

  await p.getByTestId('stash-add-open').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const PL = await p.evaluate(() => {
    const input = document.querySelector('[data-testid="stash-add-search"]');
    if (!input) return null;
    const cs = getComputedStyle(input);
    const canvas = document.createElement('canvas');
    const c = canvas.getContext('2d');
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const w = Math.ceil(c.measureText(input.placeholder).width);
    const avail = Math.round(input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    return { placeholder: input.placeholder, w, avail, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '02b-stash-search-placeholder');
  record("①-c 검색 placeholder — '장소·주소 검색 (예: 성수 카페)' · 글자 폭 ≤ 입력칸 안쪽 폭(잘림 0) · 넘침 0",
    Boolean(PL) && PL.placeholder === '장소·주소 검색 (예: 성수 카페)' && PL.w <= PL.avail && PL.scrollW <= 390,
    JSON.stringify(PL));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ② 일괄 담기 자동 지역·좌표 보완 (힌트 오사카) */
  await seedStashState(p, {
    boards: [{ id: 'b_v88_osaka', owner_id: 'u_demo_moa', name: '오사카 맛집 보드', members: ['나'], is_shared: false, invite_slug: 'osaka-v88', created_at: nowIso }],
    stashes: [],
  });
  await reloadAt(p, `${BASE}/#/stash`);
  await p.getByTestId('stash-empty-batch').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const LIST = ['도톤보리 & 글리코상', '구로몬 시장', '오코노미야키 미즈노'].join('\n');
  await p.getByTestId('stash-batch-input').fill(LIST).catch(() => undefined);
  await p.waitForTimeout(450);
  await shot(p, '02c-stash-batch-preview');
  await p.getByTestId('stash-batch-save').click().catch(() => undefined);
  let B2 = null;
  for (let i = 0; i < 60; i += 1) {
    await p.waitForTimeout(500);
    B2 = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return { count: txt(document.querySelector('[data-testid="stash-add-count"]')), missed: txt(document.querySelector('[data-testid="stash-batch-missed"]')), inputVal: document.querySelector('[data-testid="stash-batch-input"]')?.value ?? null };
    });
    if (/이번에 3곳 담았어요/.test(B2.count ?? '')) break;
  }
  await shot(p, '02d-stash-batch-saved');
  await p.getByTestId('stash-add-done').click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const B3 = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const cards = [...document.querySelectorAll('main h3')].map((h) => {
      const c = h.closest('div.rounded-2xl');
      return { name: txt(h), region: txt(c?.querySelector('span.bg-ink')), pin: /지도 위치/.test(txt(c)), text: txt(c).slice(0, 120) };
    });
    const map = txt(document.querySelector('[data-testid="stash-map-card"]'));
    return { cards, pins: (map.match(/핀 (\d+)개/) ?? [])[1] ?? null, mapText: map.slice(0, 80), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '03-stash-resolved');
  record("② 일괄 담기 자동 보완 — 3줄 저장 → '이번에 3곳 담았어요' · 못 찾은 수 안내 없음 · 3곳 모두 지역 '오사카' · '지도 위치' 칩 · 지도 카드 '핀 3개' · 붙여넣은 이름 유지 · 넘침 0",
    /이번에 3곳 담았어요/.test(B2?.count ?? '') && (B2?.missed ?? '') === '' && (B2?.inputVal === '' || B2?.inputVal === null) &&
    B3.cards.length === 3 && B3.cards.map((c) => c.name).sort().join('|') === ['도톤보리 & 글리코상', '구로몬 시장', '오코노미야키 미즈노'].sort().join('|') &&
    B3.cards.every((c) => c.region === '오사카' && c.pin) && B3.pins === '3' && B3.scrollW <= 390,
    JSON.stringify({ B2, B3 }).slice(0, 700));

  /* ③ 못 찾은 줄 — 힌트 없는 '내 보관함' → '기타' · 핀 없음 · 정직 안내 */
  await seedStashState(p, {
    boards: [{ id: 'b_v88_plain', owner_id: 'u_demo_moa', name: '내 보관함', members: ['나'], is_shared: false, invite_slug: 'plain-v88', created_at: nowIso }],
    stashes: [],
  });
  await reloadAt(p, `${BASE}/#/stash`);
  await p.getByTestId('stash-empty-batch').click().catch(() => undefined);
  await p.waitForTimeout(700);
  await p.getByTestId('stash-batch-input').fill('세상에없는가게이름').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.getByTestId('stash-batch-save').click().catch(() => undefined);
  let M = null;
  for (let i = 0; i < 40; i += 1) {
    await p.waitForTimeout(500);
    M = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return { count: txt(document.querySelector('[data-testid="stash-add-count"]')), missed: txt(document.querySelector('[data-testid="stash-batch-missed"]')), toast: txt(document.querySelector('[data-testid="toast"]')) };
    });
    if (/이번에 1곳 담았어요/.test(M.count ?? '')) break;
  }
  await shot(p, '04-stash-batch-missed');
  await p.getByTestId('stash-add-done').click().catch(() => undefined);
  await p.waitForTimeout(1300);
  const M2 = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const h = document.querySelector('main h3');
    const c = h?.closest('div.rounded-2xl');
    return { name: txt(h), region: txt(c?.querySelector('span.bg-ink')), pin: /지도 위치/.test(txt(c)), map: txt(document.querySelector('[data-testid="stash-map-card"]')) };
  });
  await shot(p, '04b-stash-missed-card');
  record("③ 위치 못 찾은 줄 — 힌트 없는 보관함 → 지역 '기타' · 핀 없음 · 푸터 '핀이 없는 장소 1곳 — 이름만 담았어요'(힌트 없는 보관함) 안내",
    /핀이 없는 장소 1곳 — 이름만 담았어요\. 지도에서 추가로 핀을 찍어 보세요/.test(M?.missed ?? '') &&
    M2.name === '세상에없는가게이름' && M2.region === '기타' && M2.pin === false && /핀 0개/.test(M2.map ?? ''),
    JSON.stringify({ M, M2 }).slice(0, 500));

  /* ④ 공유 랜딩 Google 버튼 문구 */
  await seedStashState(p, {
    boards: [], stashes: [],
    plan: {
      id: 'plan_v88', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-v23189', is_public: true, destination: '오사카', currency: 'JPY', travel_mode: true, photos: [], polls: [], checklist: [], budget_krw: 0, memo: '',
      items: [['도톤보리 & 글리코상', '10:00', 'sight', '해질 무렵 네온', 34.6687, 135.5013]],
    },
  });
  const stateStr = await p.evaluate(() => localStorage.getItem('moaplan.demo.state.v2'));
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx2.addInitScript(({ st }) => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1'); localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.demo.state.v2', st);
    } catch { /* ignore */ }
  }, { st: stateStr });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await p2.goto(`${BASE}/#/s/osaka-v23189`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p2.waitForTimeout(2200);
  const G = await p2.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const g = document.querySelector('[data-testid="share-google"]');
    return { google: txt(g), body: document.body.innerText.includes('베타 테스터'), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p2, '05-share-google');
  await ctx2.close();
  record("④ 공유 랜딩 Google 버튼 — 'Google로 계속하기' · '베타 테스터' 문구 없음 · 넘침 0",
    G.google === 'Google로 계속하기' && G.body === false && G.scrollW <= 390,
    JSON.stringify(G).slice(0, 300));

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(LABEL)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  record(`⑤ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
  await ctx.close();
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.191 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
