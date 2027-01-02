/**
 * v23.200 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 48탄(무료·웹).
 *   ① 05h 슬림 띠 긴 날씨 — Open-Meteo 현재 날씨 '구름 조금'(code 2) 야간 · '대체로 맑음'(code 1) 야간 fixture:
 *      390/360 날씨→환율 여백 ≥8px · 상태 문구 말줄임 0(sw ≤ cw) · 문구는 짧게('구름'/'맑음') ·
 *      title·aria-label 에 전체 문구('구름 조금'/'대체로 맑음') · 한 줄(h 34) · 넘침 0 · 320 '예보 밖' 숨김 유지
 *   ② 03-map 핀 선택 말풍선 번호 배지 — 3곳 fixture: 선택 핀(2) 말풍선 .mp-popup-num '2' · .mp-popup-head flex ·
 *      말풍선 높이 50px 유지 · 자리 above · 다른 핀 교차 0 · 390/360 캡처
 *   ③ 마이 버전 0.8.200 (v23.200) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23180
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23180');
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
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
};
const makeCtx = async (viewport, meteo) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  if (meteo) await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteo })).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  return { ctx, p };
};
/* 새 오사카 일정 → 랜드마크 1탭 → 05h 슬림 띠 (v23174-check ④ 와 같은 흐름 · 날씨만 고정 픽스처) */
const createOsakaPlanWithLandmark = async (p) => {
  await enterGuest(p);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  await p.waitForTimeout(600);
};
const readSlim = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-testid="travelbar"]');
  const row = document.querySelector('[data-testid="travelbar-row"]');
  if (!el || !row) return null;
  const dest = document.querySelector('[data-testid="travelbar-destination"]');
  const fx = document.querySelector('[data-testid="travelbar-fx"]');
  const now = document.querySelector('[data-testid="travelbar-weather-now"]');
  const out = document.querySelector('[data-testid="travelbar-weather-out"]');
  const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
  const calc = document.querySelector('[data-testid="travelbar-calc-icon"]');
  const emoji = document.querySelector('[data-testid="travelbar-weather-emoji"]');
  const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const ob = out?.getBoundingClientRect();
  return {
    compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth,
    text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
    gapFx: db && fb ? Math.round(fb.left - db.right) : null, outRight: ob ? Math.round(ob.right) : null, fxLeft: fb ? Math.round(fb.left) : null,
    now: now ? { text: (now.innerText ?? '').trim(), display: getComputedStyle(now).display } : null,
    out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display } : null,
    wtext: txt ? { text: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '', aria: txt.getAttribute('aria-label') ?? '' } : null,
    calc: calc ? { display: getComputedStyle(calc).display, w: Math.round(calc.getBoundingClientRect().width) } : null,
    emoji: emoji ? { night: emoji.getAttribute('data-night'), bg: getComputedStyle(emoji).backgroundColor } : null,
    scrollW: document.documentElement.scrollWidth,
  };
});

try {
  /* ───────── A: 05h 슬림 띠 — 긴 날씨 2종(야간) ───────── */
  for (const [code, full, short, tag] of [[2, '구름 조금', '구름', 'cloudy'], [1, '대체로 맑음', '맑음', 'mostly-clear']]) {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, meteoBody(code, 0));
    await createOsakaPlanWithLandmark(p);
    for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await readSlim(p);
      if (w === 390) await shot(p, `01-05h-${tag}-390`);
      if (w === 360) await shot(p, `01-05h-${tag}-360`);
      const wide = w >= 360;
      record(
        `①-${tag}-${w} 05h 슬림 띠 '${full}' 야간 — 문구 '${F?.wtext?.text}'(짧게 '${short}') · 전체 title/aria '${F?.wtext?.title}' · 말줄임 ${F?.wtext?.sw}≤${F?.wtext?.cw} · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 한 줄(h ${F?.h}) · 넘침 ${F?.rowSW}/${F?.rowCW} · scrollW ${F?.scrollW}`,
        Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w &&
          F.wtext?.text === short && F.wtext?.sw <= F.wtext?.cw && F.wtext?.title === full && F.wtext?.aria === full &&
          (F.gapFx ?? 0) >= 8 && F.rowSW <= F.rowCW &&
          (wide
            ? (F.out?.display !== 'none' && F.out?.text === '예보 밖' && (F.outRight ?? 999) <= (F.fxLeft ?? 0) && /현재 .+° .+ ?예보 밖/.test(F.text))
            : (F.out?.display === 'none' && (F.gapFx ?? 0) >= 8)) &&
          F.emoji?.night === '1' && F.emoji?.bg === 'rgb(38, 54, 77)',
        JSON.stringify(F),
      );
    }
    await ctx.close();
  }

  /* ───────── B: 03-map 핀 선택 말풍선 번호 배지 (3곳 fixture) ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const plan = { ...base, id: 'plan_live3', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-live3', is_public: false, photos: [], polls: [] };
      const rows = [
        ['구로몬 시장 먹거리 투어', '11:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
        ['난바 호텔 체크인', '15:00', 'stay', '짐 보관 후 산책', 34.666, 135.5012],
        ['도톤보리 & 글리코상', '18:30', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
      ];
      const items = rows.map((r, i) => ({ id: `itm_plan_live3_1_${i}`, plan_id: 'plan_live3', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_live3_me', plan_id: 'plan_live3', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length };
    });
    await p.goto(`${BASE}/#/plan/plan_live3`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    const pinCount = await p.locator('.mp-pin').count();
    if (pinCount >= 2) await p.locator('.mp-pin').nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(700);
    const B = await p.evaluate(() => {
      const pop = document.querySelector('.leaflet-popup');
      const wrap = pop?.querySelector('.leaflet-popup-content-wrapper');
      const wr = wrap?.getBoundingClientRect();
      const num = pop?.querySelector('.mp-popup-num');
      const head = pop?.querySelector('.mp-popup-head');
      const sub = pop?.querySelector('.mp-popup > span');
      const pins = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => el.getBoundingClientRect());
      const gaps = wr ? pins.map((r) => { const dx = Math.max(r.left - wr.right, wr.left - r.right); const dy = Math.max(r.top - wr.bottom, wr.top - r.bottom); return Math.round(Math.max(dx, dy)); }) : [];
      const numR = num?.getBoundingClientRect();
      return {
        pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapPins: gaps.filter((g) => g < 0).length, minGap: gaps.length ? Math.min(...gaps) : null,
        h: wr ? Math.round(wr.height) : null, num: num ? (num.innerText ?? '').trim() : null,
        numSize: numR ? `${Math.round(numR.width)}x${Math.round(numR.height)}` : null, numBg: num ? getComputedStyle(num).backgroundColor : null,
        headFlex: head ? getComputedStyle(head).display : null, headText: head ? (head.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        subText: sub ? (sub.innerText ?? '').trim() : null, subDisplay: sub ? getComputedStyle(sub).display : null,
        text: (pop?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '02-map-popup-badge-390');
    record(
      `②-390 핀 선택 말풍선 번호 배지 — .mp-popup-num '${B.num}' (${B.numSize} · ${B.numBg}) · 제목 줄 '${B.headText}'(${B.headFlex}) · 부제 '${B.subText?.slice(0, 24)}…'(${B.subDisplay}) · 높이 ${B.h}px 유지 · 자리 '${B.pos}' · 다른 핀 교차 ${B.overlapPins} · 여유 ${B.minGap}px(≥4) · 넘침 0`,
      Boolean(seeded) && pinCount === 3 && B.num === '2' && B.numSize === '16x16' && B.numBg === 'rgb(27, 107, 232)' && B.headFlex === 'flex' && /^2 난바 호텔 체크인$/.test(B.headText ?? '') && B.subDisplay === 'block' && Boolean(B.subText) && B.h === 50 && B.pos === 'above' && B.overlapPins === 0 && (B.minGap ?? 0) >= 4 && B.scrollW <= 390,
      JSON.stringify(B),
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(700);
    const B360 = await p.evaluate(() => {
      const pop = document.querySelector('.leaflet-popup');
      const num = pop?.querySelector('.mp-popup-num');
      const wr = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect();
      return { num: num ? (num.innerText ?? '').trim() : null, h: wr ? Math.round(wr.height) : null, pos: pop?.getAttribute('data-mp-popup-pos') ?? null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '02-map-popup-badge-360');
    record(
      `②-360 핀 선택 말풍선 번호 배지 — '${B360.num}' · 높이 ${B360.h}px · 자리 '${B360.pos}' · 넘침 0`,
      B360.num === '2' && B360.h === 50 && B360.scrollW <= 360,
      JSON.stringify(B360),
    );
    await ctx.close();
  }

  /* ───────── C: 마이 버전 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, null);
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
    const has = await p.evaluate((label) => document.body.innerText.includes(label), LABEL);
    record(`③ 마이 버전 — ${LABEL} 노출 · pageerror ${errors.length}`, has && errors.length === 0, `has=${has} errors=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  if (server) await server.httpServer?.close?.();
}

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.200 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
