/**
 * v23.198 화면 검증 (데모 빌드 · 390×844) — 모아플랜 디자인·UI 개편 53탄.
 *   ① N빵 정산 빈 상태 대청소 — '함께 쓴 돈' 카드 하나(0원 · 예산 설정·내 계좌) · '지출 추가'는 하단 고정 바 하나 ·
 *      홍보 3곳 → '정산 리포트 견본 보기' 한 줄 · 예시 하나(3명 66,000원 = 1인당 22,000원 · 송금 2줄 모두 바 위) ·
 *      첫 화면 한 장에 들어옴(스크롤 0) · 넘침 0
 *   ② 준비물 — 여행 띠(환율·현지 시각) 숨김 · '+3개' · 항목 칩 3개 · 날씨 카드·추천 묶음이 첫 화면 안 · 넘침 0
 *   ③ 공유 랜딩(#/s/<slug>) — 지도 내부 상태 배지('해외 일정 · 기본 지도로 보는 중') 0 · 장소 카드가 지도보다 먼저 · 넘침 0
 *   ④ 마이 버전 0.8.198 (v23.198) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23186
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23186');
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
const meteoBody = (code, isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: code, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [code], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (viewport) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody(3, 1) })).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  return { ctx, p };
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
};

try {
  const { ctx, p } = await makeCtx({ width: 390, height: 844 });
  await enterGuest(p);
  const seeded = await p.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key) ?? '{}');
    const base = st.plans?.[0];
    if (!base) return null;
    const plan = { ...base, id: 'plan_v23186', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-v23186', is_public: true, destination: '오사카', currency: 'JPY', travel_mode: true, photos: [], polls: [], checklist: [], budget_krw: 0, memo: '' };
    const rows = [
      ['도톤보리 & 글리코상', '10:00', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
      ['구로몬 시장 먹거리 투어', '12:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
    ];
    const items = rows.map((r, i) => ({ id: `itm_v23186_1_${i}`, plan_id: 'plan_v23186', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
    st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_v23186_me', plan_id: 'plan_v23186', name: '나', is_me: true, is_owner: true });
    localStorage.setItem(key, JSON.stringify(st));
    return { plans: st.plans.length, items: st.items.length };
  });
  record('①-0 데모 시드 — 지출 0 · 준비물 0 · 오사카 여행 일정(장소 2곳 · 공유)', Boolean(seeded) && seeded.items >= 2, JSON.stringify(seeded));

  /* ① N빵 정산 빈 상태 */
  await p.goto(`${BASE}/#/plan/plan_v23186`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(350);
  const SP = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const btns = [...document.querySelectorAll('main button, .app-shell button')].filter((b) => b.getBoundingClientRect().height > 0);
    const addBtns = btns.filter((b) => /지출 추가|첫 지출/.test(txt(b))).map((b) => ({ t: txt(b), id: b.getAttribute('data-testid') }));
    const demo = document.querySelector('[data-testid="split-demo"]');
    const bar = document.querySelector('[data-testid="split-action-bar"]');
    const head = document.querySelector('[data-testid="split-empty"]');
    const hint = document.querySelector('[data-testid="split-empty-hint"]');
    const zeroCount = [...document.querySelectorAll('.card')].filter((c) => /0원/.test(txt(c)) && c.getBoundingClientRect().height > 0 && !/정산 리포트/.test(txt(c))).length;
    return {
      budgetCard: /지출 현황|총 예산 대비/.test(document.body.innerText ?? ''),
      budgetEdit: Boolean(document.querySelector('[data-testid="split-budget-edit"]')),
      accountEdit: Boolean(document.querySelector('[data-testid="split-account-edit"]')),
      hint: txt(hint),
      banner: document.querySelectorAll('[data-testid="split-empty-banner"]').length,
      cta: document.querySelectorAll('[data-testid="split-empty-example-cta"]').length,
      emptyAdd: document.querySelectorAll('[data-testid="split-empty-add"]').length,
      addBtns,
      promo: ['settlement-report-card', 'split-pass-block'].map((id) => document.querySelectorAll(`[data-testid="${id}"]`).length),
      emptyLink: document.querySelectorAll('[data-testid="report-sample-preview"][data-empty-link="1"]').length,
      emptyLinkText: txt(document.querySelector('[data-testid="report-sample-preview"][data-empty-link="1"]')),
      demo: demo ? txt(demo) : null,
      transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map(txt),
      demoBottom: demo ? Math.round(demo.getBoundingClientRect().bottom) : null,
      barTop: bar ? Math.round(bar.getBoundingClientRect().top) : null,
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
      memberRow: document.querySelectorAll('[data-testid="split-member-row"]').length,
      memberAdd: document.querySelectorAll('[data-testid="split-member-add"]').length,
      vh: window.innerHeight,
    };
  });
  await shot(p, '01-split-empty');
  record("① N빵 빈 상태 대청소 — 0원 카드 1개('함께 쓴 돈' · 예산 설정·내 계좌 카드 머리) · 지출 추가 버튼 1곳(하단 바) · 홍보 0·견본 링크 1줄 · 예시 '3명이 66,000원'(송금 2줄) · 스크롤 0 · 넘침 0",
    !SP.budgetCard && SP.budgetEdit && SP.accountEdit && /아직 지출이 없어요 — 첫 지출만 넣으면 1인당·송금액을 바로 계산해요\./.test(SP.hint ?? '') &&
    SP.banner === 0 && SP.cta === 0 && SP.emptyAdd === 0 && SP.addBtns.length === 1 && SP.addBtns[0].t === '지출 추가' &&
    SP.promo.every((n) => n === 0) && SP.emptyLink === 1 && SP.emptyLinkText === '정산 리포트 견본 보기 ›' &&
    /예시 · 3명이 66,000원/.test(SP.demo ?? '') && /총 66,000원·1인당 22,000원/.test(SP.demo ?? '') && SP.transfers.length === 2 &&
    SP.memberRow === 1 && SP.memberAdd === 1 && (SP.demoBottom ?? 9999) <= (SP.barTop ?? 0) && SP.scrollH <= SP.vh && SP.scrollW <= 390,
    JSON.stringify(SP).slice(0, 900));

  /* 예시 접기 → 다시 열기 */
  await p.getByTestId('split-demo-reset').click().catch(() => undefined);
  await p.waitForTimeout(350);
  const collapsed = await p.evaluate(() => ({ start: document.querySelectorAll('[data-testid="split-demo-start"]').length, demo: document.querySelectorAll('[data-testid="split-demo"]').length }));
  await p.getByTestId('split-demo-start').click().catch(() => undefined);
  await p.waitForTimeout(350);
  const reopened = await p.evaluate(() => ({ demo: document.querySelectorAll('[data-testid="split-demo"]').length }));
  record('①-b 예시 접기/다시 열기 — 예시 지우기 → [예시로 1초 계산해 보기] 1 · 예시 0 → 다시 열면 예시 1', collapsed.start === 1 && collapsed.demo === 0 && reopened.demo === 1, JSON.stringify({ collapsed, reopened }));

  /* ② 준비물 — 여행 띠 숨김 · '+3개' · 항목 칩 3개 */
  await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(350);
  const CK = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const card = document.querySelector('[data-testid="checklist-weather"]');
    const items = document.querySelector('[data-testid="checklist-weather-items-cold"]');
    const chips = items ? [...items.children].map(txt) : [];
    const packs = document.querySelector('[data-testid="checklist-packs"]');
    return {
      travelbar: document.querySelectorAll('[data-testid="plan-travelbar-wrap"], [data-testid="travelbar"]').length,
      cardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
      text: txt(card).slice(0, 200),
      count: txt(document.querySelector('[data-testid="checklist-weather-count"]')),
      chips,
      packsTop: packs ? Math.round(packs.getBoundingClientRect().top) : null,
      packsVisible: packs ? packs.getBoundingClientRect().top < window.innerHeight : false,
      scrollW: document.documentElement.scrollWidth,
      vh: window.innerHeight,
    };
  });
  await shot(p, '02-checklist');
  record("② 준비물 — 여행 띠(환율·현지 시각) 0 · '+3개' · 항목 칩 3개('두꺼운 외투'·'목도리·장갑'·'보습제·립밤') · 날씨 카드 top 300 이하 · 추천 묶음 첫 화면 안 · 넘침 0",
    CK.travelbar === 0 && CK.count === '+3개' && CK.chips.length === 3 && CK.chips[0] === '두꺼운 외투' && CK.chips[1] === '목도리·장갑' && CK.chips[2] === '보습제·립밤' &&
    (CK.cardTop ?? 999) <= 300 && /날씨 맞춤 준비물\s*\+3개/.test(CK.text ?? '') && /현재 4°/.test(CK.text ?? '') && CK.packsVisible === true && CK.scrollW <= 390,
    JSON.stringify(CK).slice(0, 600));

  /* ③ 공유 랜딩 — 내부 상태 배지 0 */
  await p.goto(`${BASE}/#/s/osaka-v23186`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2200);
  for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-route-map"]')))) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-testid="share-route-map"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(500);
  const SH = await p.evaluate(() => {
    const map = document.querySelector('[data-testid="share-route-map"]');
    const h3s = [...document.querySelectorAll('h3')].map((h) => (h.innerText ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    return {
      auto: document.querySelectorAll('[data-testid="map-auto-notice"]').length,
      map: Boolean(map),
      mapText: (map?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160),
      bodyBasic: /기본 지도로 보는 중/.test(document.body.innerText ?? ''),
      firstH3: h3s[0] ?? null,
      mapTop: map ? Math.round(map.getBoundingClientRect().top) : null,
      firstTop: document.querySelector('h3') ? Math.round(document.querySelector('h3').getBoundingClientRect().top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '03-share-landing');
  record("③ 공유 랜딩 — 지도 내부 상태 배지('해외 일정 · 기본 지도로 보는 중') 0 · 본문에 '기본 지도로 보는 중' 0 · 지도·출처 표기 유지 · 장소 카드가 지도보다 먼저 · 넘침 0",
    SH.auto === 0 && SH.bodyBasic === false && SH.map === true && /Leaflet \| © OpenStreetMap/.test(SH.mapText ?? '') && SH.firstH3 === '도톤보리 & 글리코상' && (SH.firstTop ?? 9999) < (SH.mapTop ?? 0) && SH.scrollW <= 390,
    JSON.stringify(SH));

  /* ④ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(LABEL)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  record(`④ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
  await ctx.close();
  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.198 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
