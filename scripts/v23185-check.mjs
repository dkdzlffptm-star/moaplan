/**
 * v23.202 화면 검증 (데모 빌드 · 390×844) — 금요 컨설팅(협업·공유·N빵 정산·보관함·준비물) + 52탄 잔존 병목.
 *   ① 공유 링크 랜딩(#/s/<slug>) 순서 역전 — 장소 타임라인 카드가 지도(share-route-map)보다 먼저 보인다.
 *      (첫 화면에 '10:00 도톤보리' 같은 장소 카드가 지도 핀보다 위 → 받은 사람 중심) · 지도·참여 CTA 그대로 · 넘침 0
 *   ② 준비물 날씨 추천 정직성 — 예보 범위 밖(현재 날씨 기준)이면 사유가 '현재 4°'(현재 기온) · '최저 4°' 0 ·
 *      기준 줄 '현지 현재 날씨 기준 (예보 범위 밖)' 그대로 · 묶음 3개(+3) · 넘침 0
 *   ③ 마이 버전 0.8.202 (v23.202) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23185
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23185');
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
/* 예보 범위 밖을 만들기 위해 daily 날짜를 '오늘 하나'만 준다 — 여행 날짜(1.21~1.23)와 겹치지 않는다. */
const meteoBody = (code, isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: code, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [code], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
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
  /* ───────── ①② 한 컨텍스트: 오사카 공유 일정 1개 시드(장소 2곳) ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 }, meteoBody(3, 1));
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const plan = { ...base, id: 'plan_share185', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-share185', is_public: true, photos: [], polls: [], checklist: [] };
      const rows = [
        ['도톤보리 & 글리코상', '10:00', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
        ['구로몬 시장 먹거리 투어', '12:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
      ];
      const items = rows.map((r, i) => ({ id: `itm_share185_1_${i}`, plan_id: 'plan_share185', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_share185_me', plan_id: 'plan_share185', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length };
    });
    record('①-0 데모 시드 — 공유 일정(장소 2곳 · is_public) 준비', Boolean(seeded) && seeded.items >= 2, JSON.stringify(seeded));

    /* ① 공유 링크 랜딩 순서 */
    await p.goto(`${BASE}/#/s/osaka-share185`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-route-map"]') && document.querySelector('h3')))) break; await p.waitForTimeout(400); }
    const LANDING = await p.evaluate(() => {
      const map = document.querySelector('[data-testid="share-route-map"]');
      const h3s = [...document.querySelectorAll('h3')].map((h) => ({ text: (h.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(h.getBoundingClientRect().top), h: Math.round(h.getBoundingClientRect().height) }));
      const place = h3s.find((h) => /도톤보리/.test(h.text));
      const mapTop = map ? Math.round(map.getBoundingClientRect().top) : null;
      const mapH = map ? Math.round(map.getBoundingClientRect().height) : null;
      const order = (() => { if (!map || !place) return null; const el = [...document.querySelectorAll('h3')].find((h) => /도톤보리/.test(h.innerText ?? '')); return place.top < mapTop; })();
      const cta = [...document.querySelectorAll('button')].find((b) => /닉네임으로 바로 참여/.test(b.innerText ?? ''));
      const dayTab = [...document.querySelectorAll('button')].find((b) => /^Day 1/.test((b.innerText ?? '').replace(/\s+/g, ' ').trim()));
      return { place, mapTop, mapH, order, h3s: h3s.slice(0, 4), cta: cta ? (cta.innerText ?? '').trim() : null, dayTab: dayTab ? (dayTab.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth, vh: window.innerHeight };
    });
    await shot(p, '01-share-landing-order');
    record('① 공유 링크 랜딩 — 장소 카드(h3 도톤보리)가 지도(share-route-map)보다 먼저(top ' + LANDING.place?.top + ' < ' + LANDING.mapTop + ') · 첫 화면(vh ' + LANDING.vh + ') 안에 장소 카드 · 지도 그대로(mapH ' + LANDING.mapH + ') · Day 탭 유지 · 넘침 0',
      Boolean(LANDING.place) && LANDING.order === true && (LANDING.place?.top ?? 9999) < (LANDING.vh ?? 844) && (LANDING.mapH ?? 0) > 80 && Boolean(LANDING.dayTab) && LANDING.scrollW <= 390,
      JSON.stringify(LANDING).slice(0, 600));

    /* ② 준비물 날씨 카드 — 예보 범위 밖 → 현재 4° */
    await p.goto(`${BASE}/#/plan/plan_share185`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    const ckTab = p.getByTestId('plan-subtab-checklist');
    if (await ckTab.count()) { await ckTab.click().catch(() => undefined); await p.waitForTimeout(1300); }
    for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('checklist-weather').count()) break; await p.waitForTimeout(400); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(350);
    const WEATHER = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="checklist-weather"]');
      const basis = document.querySelector('[data-testid="checklist-weather-basis"]');
      const txt = (card?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return { present: Boolean(card), text: txt.slice(0, 220), basis: basis ? (basis.innerText ?? '').replace(/\s+/g, ' ').trim() : null, hasNow: /현재 4°/.test(txt), hasLow: /최저 4°/.test(txt), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '02-checklist-weather-now');
    record("② 준비물 날씨 카드(예보 범위 밖) — 사유 '현재 4°'(현재 기온) · '최저 4°' 0 · 기준 '오사카 · 현지 현재 날씨 기준 (예보 범위 밖)' · 묶음 +3 · 넘침 0",
      WEATHER.present && WEATHER.hasNow && !WEATHER.hasLow && /현지 현재 날씨 기준 \(예보 범위 밖\)/.test(WEATHER.basis ?? '') && /\+3/.test(WEATHER.text) && WEATHER.scrollW <= 390,
      JSON.stringify(WEATHER));

    /* ③ 마이 버전 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(400);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(LABEL)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`③ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
    await ctx.close();
  }
  record('④ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.202 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
