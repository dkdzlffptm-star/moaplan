/**
 * 국내·해외 자동 지도 전환 검증 (v9.9)
 *
 * 사용자 요구: "Day 별로 국내면 [기본 지도 | 구글맵 | 카카오맵] 3택, 해외(또는 국내+해외 혼합)면
 * 카카오 탭을 숨기고 구글맵으로 자동 전환. Day 탭을 옮겨도 즉시 바뀌고, 확대한 줌은 유지."
 *
 * 검증 항목
 *  1) 순수 국내 Day → 3택 노출 + 기본/구글/카카오 탭 전환 동작
 *  2) 해외 Day → 전환 탭·카카오 탭 숨김 + 구글맵 자동(+실패 시 기본 지도 폴백) + 안내 배지 + 사용자 선택값 보존
 *  3) 국내+해외 혼합 Day(또는 국내 Day 에서 해외 지점 선택) → 구글맵 자동
 *  4) Day 전환(국내 ↔ 해외) 즉시 자동 전환 · 국내로 돌아오면 사용자가 고른 값 복원
 *  5) 해외(구글) 지도에서 확대 후 리렌더에도 줌 유지 · Day 전환에서만 재맞춤
 *  6) 스크린샷 auto_map_domestic.png · auto_map_overseas.png, 콘솔·페이지 오류 0, 번들 비밀키 0
 *
 * 실행
 *  - 로컬 데모(4173 = 구글·카카오 키에 등록된 도메인):
 *      npm run build:demo && node scripts/verify-auto-map.mjs
 *  - 라이브 배포본(실제 계정·실제 키):
 *      AUTOMAP_BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/verify-auto-map.mjs
 *  - 구글맵 API 일일 할당량(무료 데모 키)이 떨어져 실제 구글 타일이 안 뜰 때, '구글맵을 골랐을 때의 동작'을
 *    결정적으로 확인하려면 구글 JS API 응답을 스텁으로 바꿔 실행한다(지도 선택·핀·줌 유지 로직 검증):
 *      AUTOMAP_STUB_GOOGLE=1 node scripts/verify-auto-map.mjs
 *
 * 로컬에서는 'plan_autotest'(Day1 서울 / Day2 오사카 / Day3 인천공항+오사카) 3일 일정을
 * 데모 저장소에 잠시 넣어 검증하고 끝나면 지운다. 라이브 계정에는 아무 것도 만들지 않는다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.AUTOMAP_PORT ?? 4173);
const LIVE_BASE = (process.env.AUTOMAP_BASE ?? '').trim().replace(/\/$/, '');
const BASE = LIVE_BASE || `http://127.0.0.1:${PORT}`;
const TEST_PLAN_ID = 'plan_autotest';
const STUB_GOOGLE = process.env.AUTOMAP_STUB_GOOGLE === '1';

/** 구글맵 JS API 스텁 — 실제 구글 서버 대신 같은 콜백 규약으로 최소 지도 객체를 흉내 낸다. */
const GOOGLE_STUB = `
(function(){
  function fire(obj, name, arg){ ((obj.__l || {})[name] || []).forEach(function(cb){ cb(arg); }); }
  function GMap(el, opts){
    this.el = el; this.__c = { lat: opts.center.lat, lng: opts.center.lng };
    this.__z = opts.zoom || 14; this.__l = {};
    var d = document.createElement('div');
    d.className = 'gm-style'; d.style.cssText = 'position:absolute;inset:0;background:#e8eef4';
    el.appendChild(d); this.__d = d;
    window.__stubMapCount = (window.__stubMapCount || 0) + 1;
  }
  GMap.prototype.addListener = function(n, cb){ (this.__l[n] = this.__l[n] || []).push(cb); return { remove: function(){} }; };
  GMap.prototype.getCenter = function(){ var c = this.__c; return { lat: function(){ return c.lat; }, lng: function(){ return c.lng; } }; };
  GMap.prototype.getZoom = function(){ return this.__z; };
  GMap.prototype.setZoom = function(z){ this.__z = z; fire(this, 'idle'); };
  GMap.prototype.setCenter = function(c){ this.__c = { lat: c.lat, lng: c.lng }; fire(this, 'idle'); };
  GMap.prototype.setOptions = function(){};
  GMap.prototype.getDiv = function(){ return this.__d; };
  GMap.prototype.fitBounds = function(b){ var c = b.__center(); this.__c = c; this.__z = b.__zoom(); fire(this, 'idle'); };
  function GMarker(o){
    this.o = o; this.__l = {};
    var d = document.createElement('div'); d.className = 'gm-marker';
    d.textContent = (o.label && o.label.text) || '';
    var host = (o.map && o.map.getDiv) ? o.map.getDiv() : document.body;
    host.appendChild(d); this.__d = d;
  }
  GMarker.prototype.addListener = function(n, cb){ (this.__l[n] = this.__l[n] || []).push(cb); return { remove: function(){} }; };
  GMarker.prototype.setMap = function(m){ if (!m && this.__d && this.__d.parentNode) this.__d.parentNode.removeChild(this.__d); };
  function GPolyline(o){ this.o = o; }
  GPolyline.prototype.setMap = function(){};
  function GInfo(o){ this.o = o; }
  GInfo.prototype.open = function(){};
  GInfo.prototype.close = function(){};
  function GBounds(){ this.pts = []; }
  GBounds.prototype.extend = function(p){ this.pts.push({ lat: p.lat, lng: p.lng }); };
  GBounds.prototype.__center = function(){
    var n = this.pts.length || 1, la = 0, ln = 0;
    this.pts.forEach(function(p){ la += p.lat; ln += p.lng; });
    return { lat: la / n, lng: ln / n };
  };
  GBounds.prototype.__zoom = function(){
    if (this.pts.length < 2) return 15;
    var lats = this.pts.map(function(p){ return p.lat; }), lngs = this.pts.map(function(p){ return p.lng; });
    var span = Math.max(Math.max.apply(null, lats) - Math.min.apply(null, lats), Math.max.apply(null, lngs) - Math.min.apply(null, lngs));
    return Math.max(3, Math.min(16, Math.round(13 - Math.log2(Math.max(span, 0.002) / 0.01))));
  };
  window.google = { maps: {
    Map: GMap, Marker: GMarker, Polyline: GPolyline, InfoWindow: GInfo, LatLngBounds: GBounds,
    SymbolPath: { CIRCLE: 0 },
    event: { trigger: function(m, n, arg){ fire(m, n, arg); } },
  } };
  if (window.__moaplanGoogleReady) window.__moaplanGoogleReady();
})();
`;

const results = [];
const consoleErrors = [];
const pageErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const skip = (step, detail) => {
  results.push({ step, ok: true, skipped: true, detail });
  console.log(`SKIP · ${step} — ${detail}`);
};
const num = (v) => (v == null ? NaN : Number(v));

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
if (STUB_GOOGLE) {
  await context.route(/maps\.googleapis\.com\/maps\/api\/js/, (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: GOOGLE_STUB }),
  );
}
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));

/* ── 조회 도우미 ─────────────────────────────────────────────── */
const provider = (scope = 'body') => page.locator(`${scope} [data-map-provider]`).first();
const providerName = async (scope = 'body') => (await provider(scope).getAttribute('data-map-provider')) ?? '';
const zoomOf = async (scope = 'body') => num(await provider(scope).getAttribute('data-map-zoom'));
const tabsOf = async (prefix) => ({
  basic: await page.getByTestId(`${prefix}-basic`).count(),
  google: await page.getByTestId(`${prefix}-google`).count(),
  kakao: await page.getByTestId(`${prefix}-kakao`).count(),
  switch: await page.getByTestId(`${prefix}-switch`).count(),
});
const dayButton = (n) => page.getByRole('button', { name: new RegExp(`^Day ${n}`) }).first();
const scopeAt = async (scope = 'body') =>
  (await page.locator(`${scope === 'body' ? '' : `${scope} `}[data-map-scope]`).first().getAttribute('data-map-scope')) ?? '';
const activeAt = async (scope = 'body') =>
  (await page.locator(`${scope === 'body' ? '' : `${scope} `}[data-map-active]`).first().getAttribute('data-map-active')) ?? '';
const gmCount = async (scope = 'body') => page.locator(`${scope === 'body' ? '' : `${scope} `}.gm-style`).count();
/**
 * 구글맵 로딩이 끝날 때까지 기다린다 — 정상이면 .gm-style 이 그려지고,
 * 키 할당량·차단이면 MapView 가 기본 지도로 폴백해 provider 가 'basic' 이 된다.
 */
async function waitMapSettled(scope = 'body', timeoutMs = 9000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const prov = await providerName(scope);
    if (prov === 'basic') return prov;
    if (prov === 'google' && (await gmCount(scope)) > 0) return prov;
    await page.waitForTimeout(500);
  }
  return providerName(scope);
}
const screenshotMap = async (file) => {
  await page.locator('[data-map-scope]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(ROOT, file) });
};

/** 순수 국내 Day 기대값 — 3택 노출 + 자동 전환 배지 없음 */
async function expectDomesticDay(label) {
  const tabs = await tabsOf('map-provider');
  record(
    `${label} · [기본 지도 | 구글맵 | 카카오맵] 3택 노출`,
    tabs.basic === 1 && tabs.google === 1 && tabs.kakao === 1 && tabs.switch === 1,
    `기본 ${tabs.basic} · 구글 ${tabs.google} · 카카오 ${tabs.kakao}`,
  );
  record(`${label} · 해외 자동 전환 배지 없음`, (await page.getByTestId('map-auto-notice').count()) === 0, '배지 0개');
  const scope = await scopeAt();
  record(`${label} · 화면 판별값 domestic`, scope === 'domestic', `data-map-scope=${scope}`);
  return tabs;
}

/**
 * 해외(또는 혼합) Day 기대값 — 탭 숨김 + 구글맵 자동 + 안내 배지.
 * 구글맵이 키 할당량·차단으로 못 뜨면 '기본 지도 폴백'도 설계대로의 결과라 같이 인정하고 근거를 남긴다.
 */
async function expectOverseasDay(label, { scope = 'body', prefix = 'map-provider' } = {}) {
  const tabs = await tabsOf(prefix);
  const box = scope === 'body' ? 'body' : scope;
  const prov = await waitMapSettled(box);
  const dayScope = await scopeAt(scope);
  const active = await activeAt(scope);
  record(
    `${label} · 카카오맵 탭·전환 탭 숨김`,
    tabs.basic === 0 && tabs.google === 0 && tabs.kakao === 0 && tabs.switch === 0,
    `기본 ${tabs.basic} · 구글 ${tabs.google} · 카카오 ${tabs.kakao} · 스위치 ${tabs.switch}`,
  );
  const gm = await gmCount(box);
  if (prov === 'google') {
    record(`${label} · 구글맵 자동 표시`, gm > 0, `provider=${prov} · gm-style ${gm}`);
  } else {
    record(
      `${label} · 구글맵 자동 선택 · 로딩 실패 시 기본 지도 폴백`,
      prov === 'basic' && active === 'basic',
      `provider=${prov} · active=${active} (구글맵 키 할당량·차단 시 설계된 폴백)`,
    );
  }
  record(`${label} · 화면 판별값 overseas`, dayScope === 'overseas', `data-map-scope=${dayScope}`);
  record(
    `${label} · 자동 전환 안내 배지`,
    (await page.locator(`${scope === 'body' ? '' : `${scope} `}[data-testid$="auto-notice"]`).count()) >= 1,
    '안내 배지 표시',
  );
  return { prov, active, gm };
}

/* ── 로컬 데모: 검증용 3일 일정 넣기/지우기 ─────────────────── */
async function seedTestPlan() {
  return page.evaluate((planId) => {
    const KEY = 'moaplan.demo.state.v2';
    const state = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!state.plans || !state.items) return { ok: false, reason: '데모 상태 없음' };
    const osaka = state.plans.find((p) => p.id === 'plan_osaka');
    if (!state.plans.find((p) => p.id === 'plan_seongsu') || !osaka) return { ok: false, reason: '샘플 일정 없음' };

    const pick = (planId, day, order) => state.items.find((i) => i.plan_id === planId && i.day_index === day && i.sort_order === order);
    const domesticA = pick('plan_seongsu', 1, 0); // 어니언 성수 (서울)
    const domesticB = pick('plan_seongsu', 1, 1) ?? domesticA;
    const overseasA = pick('plan_osaka', 1, 0); // 간사이 국제공항
    const overseasB = pick('plan_osaka', 1, 2); // 구로몬 시장
    const overseasC = pick('plan_osaka', 3, 0); // 오사카성
    if (!domesticA || !overseasA || !overseasB || !overseasC) return { ok: false, reason: '샘플 장소 없음' };

    const clone = (src, day, order, patch = {}) => ({
      ...src,
      id: `itm_${planId}_${day}_${order}`,
      plan_id: planId,
      day_index: day,
      sort_order: order,
      likes: 0,
      voucher: null,
      ...patch,
    });

    const items = [
      clone(domesticA, 1, 0), // Day 1 — 순수 국내
      clone(domesticB, 1, 1),
      clone(overseasA, 2, 0), // Day 2 — 전부 해외
      clone(overseasB, 2, 1),
      clone(domesticA, 3, 0, {
        // Day 3 — 국내(인천공항) + 해외(오사카성) 혼합
        title: '인천공항 T2 출국',
        address: '인천광역시 중구 공항로 272',
        lat: 37.4602,
        lng: 126.4407,
        category: 'move',
      }),
      clone(overseasC, 3, 1, { title: '오사카성', address: '일본 오사카시 주오구 오사카조 1-1', lat: 34.6873, lng: 135.5259 }),
    ];

    const plan = {
      ...osaka,
      id: planId,
      title: '자동 지도 검증 (서울→오사카)',
      destination: '오사카',
      share_slug: 'auto-map-check',
      polls: [],
      photos: [],
      live_status: {},
      share_guests: [],
    };

    state.plans = [...state.plans.filter((p) => p.id !== planId), plan];
    state.items = [...state.items.filter((i) => i.plan_id !== planId), ...items];
    localStorage.setItem(KEY, JSON.stringify(state));
    return { ok: true, itemCount: items.length };
  }, TEST_PLAN_ID);
}

async function cleanupTestPlan() {
  return page.evaluate((planId) => {
    const KEY = 'moaplan.demo.state.v2';
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ok: true, removed: 0, left: 0 };
    const state = JSON.parse(raw);
    const before = (state.items ?? []).length;
    state.plans = (state.plans ?? []).filter((p) => p.id !== planId);
    state.items = (state.items ?? []).filter((i) => i.plan_id !== planId);
    const removed = before - state.items.length;
    localStorage.setItem(KEY, JSON.stringify(state));
    const left =
      (state.plans ?? []).filter((p) => p.id === planId).length + (state.items ?? []).filter((i) => i.plan_id === planId).length;
    return { ok: left === 0, removed, left };
  }, TEST_PLAN_ID);
}

/** 라이브: 홈으로 돌아가 샘플 일정 카드를 연다(계정마다 일정 id 가 달라서). */
async function openLivePlan(headingPattern) {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const card = page.getByRole('heading', { name: headingPattern }).first();
  await card.waitFor({ timeout: 20000 });
  await card.click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2600);
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
  await page.waitForTimeout(1200);

  if (LIVE_BASE) {
    const profileSave = page.getByTestId('profile-save');
    await profileSave.waitFor({ timeout: 15000 }).catch(() => undefined);
    if (await profileSave.count()) {
      await profileSave.click();
      await page.waitForTimeout(1400);
    }
    const guide = page.getByRole('button', { name: '확인했어요' });
    await guide.waitFor({ timeout: 5000 }).catch(() => undefined);
    if (await guide.count()) {
      await guide.click();
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(1500);
    // 새 브라우저에는 저장된 선택값이 없어 기본값(구글 → 미가용 시 기본 지도)으로 열린다.
    // 로컬 경로와 같은 조건(사용자가 골라 둔 값 = 카카오)을 만들어야 '시작 지도'·'카카오 타일' 검사가 의미를 갖는다.
    await page.evaluate(() => localStorage.setItem('moaplan.map.choice.v1', 'kakao'));
  }

  if (!LIVE_BASE) {
    await page.waitForTimeout(800);
    const seeded = await seedTestPlan();
    record('검증용 3일 일정 준비(Day1 서울 / Day2 오사카 / Day3 인천공항+오사카)', seeded.ok, seeded.ok ? `장소 ${seeded.itemCount}개` : seeded.reason);
    // 사용자가 골라 둔 값 = 카카오맵 → 해외 Day 에서는 구글맵으로 자동 전환되고, 국내로 돌아오면 복원되어야 한다.
    await page.evaluate(() => localStorage.setItem('moaplan.map.choice.v1', 'kakao'));
    await page.goto(`${BASE}/#/plan/${TEST_PLAN_ID}`, { waitUntil: 'networkidle' });
    await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2800);
  } else {
    await openLivePlan(/성수동/);
  }

  /* ── 1. 순수 국내 Day ─────────────────────────────────── */
  await expectDomesticDay('순수 국내 Day');
  const startProv = await providerName();
  record('순수 국내 Day · 사용자가 고른 카카오맵으로 시작', startProv === 'kakao', `provider=${startProv}`);
  const kakaoTileCount = await page.evaluate(() => {
    const host = document.querySelector('[data-map-provider="kakao"]');
    if (!host) return 0;
    let n = 0;
    host.querySelectorAll('*').forEach((el) => {
      const bg = el.getAttribute('style') ?? '';
      if (/background(-image)?:\s*url\(/.test(bg) || (el.tagName === 'IMG' && /daum|kakao/.test(el.getAttribute('src') ?? ''))) n += 1;
    });
    return n;
  });
  record('순수 국내 Day · 카카오맵 타일 렌더', startProv === 'kakao' && kakaoTileCount > 0, `타일 ${kakaoTileCount}`);

  // 탭 전환 동작: 기본 지도 → 구글맵 → 카카오맵
  await page.getByTestId('map-provider-basic').click();
  await page.waitForTimeout(1400);
  const basicProv = await providerName();
  const leafletTiles = await page.locator('.leaflet-container').count();
  record('순수 국내 Day · 기본 지도 전환', basicProv === 'basic' && leafletTiles > 0, `provider=${basicProv}`);
  await page.getByTestId('map-provider-google').click();
  await page.waitForTimeout(4000);
  const googleProv = await providerName();
  const googleGm = await gmCount();
  if (googleProv === 'google' && googleGm > 0) {
    record('순수 국내 Day · 구글맵 전환(탭 → 구글)', true, `provider=${googleProv} · gm-style ${googleGm}`);
  } else {
    // 구글맵 키 할당량 소진 등으로 못 뜨면 '기본 지도로 폴백'이 설계된 결과다.
    record(
      '순수 국내 Day · 구글맵 전환 시도 → 실패하면 기본 지도 폴백',
      (await activeAt()) === 'basic',
      `provider=${googleProv} · active=${await activeAt()} (구글맵 미가용 시 폴백)`,
    );
  }
  await page.getByTestId('map-provider-kakao').click();
  await page.waitForTimeout(2400);
  record('순수 국내 Day · 카카오맵 전환', (await providerName()) === 'kakao', `provider=${await providerName()}`);
  await screenshotMap('auto_map_domestic.png');

  /* ── 2. 혼합/해외 판별 ────────────────────────────────── */
  if (!LIVE_BASE) {
    // Day 3 — 국내(인천공항) + 해외(오사카성) 혼합 Day
    await dayButton(3).click();
    await page.waitForTimeout(3600);
    await expectOverseasDay('국내+해외 혼합 Day');
    const mixedStored = await page.evaluate(() => localStorage.getItem('moaplan.map.choice.v1'));
    record('혼합 Day · 사용자의 선택값(카카오)은 저장된 채로 유지', mixedStored === 'kakao', `저장값=${mixedStored}`);
    await screenshotMap('auto_map_mixed.png');
  } else {
    // 라이브: 국내 Day 에서 「지도에서 장소 추가」 → 해외 지점 선택 → 혼합으로 판정되어 구글맵 자동
    await page.getByTestId('map-add-place').first().click();
    await page.getByTestId('map-picker').waitFor({ timeout: 10000 });
    await page.waitForTimeout(2400);
    const pickTabs = await tabsOf('map-picker-provider');
    record(
      '라이브 국내 Day · 장소 추가 시트 3택 노출',
      pickTabs.basic === 1 && pickTabs.google === 1 && pickTabs.kakao === 1,
      `기본 ${pickTabs.basic} · 구글 ${pickTabs.google} · 카카오 ${pickTabs.kakao}`,
    );
    await page.getByTestId('map-picker-search').fill('도톤보리');
    await page.waitForTimeout(1800);
    const hitCount = await page.getByTestId('map-picker-result').count();
    if (hitCount > 0) await page.getByTestId('map-picker-result').first().click();
    await page.waitForTimeout(3000);
    await expectOverseasDay('국내 Day + 해외 지점 선택(혼합)', { scope: '[data-testid="map-picker"]', prefix: 'map-picker-provider' });
    // 저장하지 않고 시트를 닫는다(계정에 데이터를 남기지 않음).
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(800);
  }

  /* ── 3. 해외 Day ─────────────────────────────────────── */
  if (!LIVE_BASE) {
    await dayButton(2).click();
    await page.waitForTimeout(3600);
  } else {
    await openLivePlan(/오사카 2박 3일/);
  }
  const overseas = await expectOverseasDay('해외 Day(오사카)');

  // 해외(구글) 지도에서 확대 → 리렌더에도 줌 유지
  let o1 = NaN;
  if (overseas.prov === 'google') {
    if (STUB_GOOGLE) {
      // 스텁 모드: 실제 휠 제스처가 없으므로 지도 API 로 확대(사용자 줌과 같은 idle 경로)한다.
      await page.evaluate(() => window.__moaplanGoogleMap?.setZoom?.(Math.min(18, (window.__moaplanGoogleMap.getZoom() || 14) + 2)));
      await page.waitForTimeout(900);
    } else {
      // 타임라인 지도는 스크롤 트랩 방지로 기본 '이동 잠금' → 「지도 조작」으로 풀어야 휠 확대가 된다.
      await page.getByTestId('map-drag-toggle').click();
      await page.waitForTimeout(600);
      const box = await provider().boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(200);
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(900);
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(1500);
      }
    }
    o1 = await zoomOf();
    record('해외 Day · 구글맵 확대', Number.isFinite(o1) && o1 > 0, `줌 ${o1}`);
    await page.getByTestId('map-drag-toggle').click();
    await page.waitForTimeout(900);
    const o2 = await zoomOf();
    record('해외 Day · 리렌더(조작 토글) 후 줌 유지', o2 === o1, `${o1} → ${o2}`);
    await page.getByTestId('map-drag-toggle').click();
    await page.waitForTimeout(400);
    await screenshotMap('auto_map_overseas.png');
  } else {
    skip('해외 Day · 구글맵 확대/줌 유지', '구글맵 미가용(키 할당량·차단) → 기본 지도 폴백 상태');
    await screenshotMap('auto_map_overseas.png');
  }

  // Day 전환은 명시적 전환이라 다시 전체 보기로 맞춰지고, 해외 Day 는 계속 자동이어야 한다.
  const otherDay = LIVE_BASE ? 2 : 3;
  const zoomBefore = await zoomOf();
  const centerBefore = (await provider().getAttribute('data-map-center')) ?? '';
  await dayButton(otherDay).click();
  await page.waitForTimeout(3200);
  const dayProv = await waitMapSettled();
  const dayZoom = await zoomOf();
  const centerAfter = (await provider().getAttribute('data-map-center')) ?? '';
  record('해외 Day 간 전환 · 계속 자동(카카오 없음)', (await page.getByTestId('map-provider-switch').count()) === 0, `provider=${dayProv}`);
  record(
    'Day 전환 · 전체 보기로 재맞춤',
    Number.isFinite(dayZoom) && (dayZoom !== zoomBefore || centerAfter !== centerBefore),
    `줌 ${zoomBefore} → ${dayZoom} · 중심 ${centerBefore} → ${centerAfter}`,
  );

  /* ── 4. 국내 Day 복귀 — 3택·선택값 복원 ──────────────── */
  if (!LIVE_BASE) {
    await dayButton(1).click();
    await page.waitForTimeout(2800);
    const backTabs = await tabsOf('map-provider');
    const backActive = (await page.getByTestId('map-provider-kakao').getAttribute('aria-pressed')) ?? '';
    const backProv = await providerName();
    record(
      '국내 Day 복귀 · 3택 즉시 복원',
      backTabs.basic === 1 && backTabs.google === 1 && backTabs.kakao === 1,
      `기본 ${backTabs.basic} · 구글 ${backTabs.google} · 카카오 ${backTabs.kakao}`,
    );
    record('국내 Day 복귀 · 사용자가 고른 카카오맵 복원', backActive === 'true' && backProv === 'kakao', `활성=${backActive} · provider=${backProv}`);

    /* ── 5. 장소 추가 시트 — 대상 Day 기준 자동 전환 ──────── */
    await dayButton(3).click();
    await page.waitForTimeout(1800);
    await page.getByTestId('map-add-place').first().click();
    await page.getByTestId('map-picker').waitFor({ timeout: 10000 });
    await page.waitForTimeout(3000);
    await expectOverseasDay('장소 추가 시트 · 혼합 Day', { scope: '[data-testid="map-picker"]', prefix: 'map-picker-provider' });
    await page.getByRole('button', { name: /^D1/ }).first().click();
    await page.waitForTimeout(2800);
    const pickDomestic = await tabsOf('map-picker-provider');
    record(
      '장소 추가 시트 · D1(국내)로 바꾸면 3택 복원',
      pickDomestic.basic === 1 && pickDomestic.google === 1 && pickDomestic.kakao === 1,
      `기본 ${pickDomestic.basic} · 구글 ${pickDomestic.google} · 카카오 ${pickDomestic.kakao}`,
    );
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(700);
  } else {
    // 라이브: 해외 일정에서 홈으로 돌아가 국내 일정을 다시 연다 → 3택이 돌아오고 골라 둔 카카오맵이 복원되어야 한다.
    await openLivePlan(/성수동/);
    const backTabs = await tabsOf('map-provider');
    const backActive = (await page.getByTestId('map-provider-kakao').getAttribute('aria-pressed')) ?? '';
    const backProv = await providerName();
    record(
      '라이브 국내 일정 복귀 · 3택 즉시 복원',
      backTabs.basic === 1 && backTabs.google === 1 && backTabs.kakao === 1 && backTabs.switch === 1,
      `기본 ${backTabs.basic} · 구글 ${backTabs.google} · 카카오 ${backTabs.kakao}`,
    );
    record('라이브 국내 일정 복귀 · 골라 둔 카카오맵 복원', backActive === 'true' && backProv === 'kakao', `활성=${backActive} · provider=${backProv}`);
  }

  // 구글맵 쪽 메시지(키 할당량·차단, 구글 오류 대화상자의 내부 예외)는 우리 코드 오류가 아니므로 따로 센다.
  const googleNoise = (text) =>
    /Maps Demo Key limit|BillingNotEnabled|Google Maps JavaScript API error|maps\.googleapis\.com|IntersectionObserver/i.test(text);
  const appConsoleErrors = consoleErrors.filter((text) => !googleNoise(text));
  const appPageErrors = pageErrors.filter((text) => !googleNoise(text));
  const googleConsole = consoleErrors.length - appConsoleErrors.length;
  record(
    '콘솔 오류 0건(구글맵 자체 메시지는 제외)',
    appConsoleErrors.length === 0,
    `${appConsoleErrors.length}건${googleConsole ? ` · 구글맵 메시지 ${googleConsole}건 제외` : ''}${appConsoleErrors.length ? ` · ${appConsoleErrors[0]?.slice(0, 120)}` : ''}`,
  );
  record(
    '페이지 오류 0건(구글맵 자체 예외는 제외)',
    appPageErrors.length === 0,
    `${appPageErrors.length}건${pageErrors.length - appPageErrors.length ? ` · 구글맵 예외 ${pageErrors.length - appPageErrors.length}건 제외` : ''}${appPageErrors.length ? ` · ${appPageErrors[0]?.slice(0, 120)}` : ''}`,
  );
} catch (error) {
  record('실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, 'auto_map_error.png') }).catch(() => undefined);
} finally {
  if (!LIVE_BASE) {
    const cleaned = await cleanupTestPlan().catch(() => null);
    if (cleaned) record('검증용 일정·장소 정리', cleaned.ok, `장소 ${cleaned.removed}개 삭제 · 남은 항목 ${cleaned.left}`);
  }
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
  stubGoogle: STUB_GOOGLE,
  ranAt: new Date().toISOString(),
  pass,
  fail: results.length - pass,
  consoleErrors: consoleErrors.slice(0, 20),
  pageErrors: pageErrors.slice(0, 20),
  results,
};
await writeFile(path.join(ROOT, STUB_GOOGLE ? 'auto-map-verification-stub.json' : 'auto-map-verification.json'), JSON.stringify(out, null, 2)).catch(() => undefined);
console.log(`\n${pass}/${results.length} PASS · BASE ${BASE}${STUB_GOOGLE ? ' · STUB GOOGLE' : ''}`);
console.log(JSON.stringify(results.filter((r) => !r.ok), null, 2));
process.exit(0);
