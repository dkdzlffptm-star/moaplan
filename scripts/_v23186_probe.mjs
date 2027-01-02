/**
 * v23.206 작업 확인용 프로브(데모 빌드 · 임시) — 변경 ①~④ 실측 + 캡처.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23186-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody(3, 1) })).catch(() => undefined);
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 200)));
const shot = async (name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(220); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };

try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);

  /* 빈 일정 1개(오사카 여행 · 지출 0 · 준비물 0) 시드 */
  const seeded = await p.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key) ?? '{}');
    const base = st.plans?.[0];
    if (!base) return null;
    const plan = { ...base, id: 'plan_probe186', title: '오사카 2박 3일 먹방 & 감성 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-probe186', is_public: true, destination: '오사카', currency: 'JPY', travel_mode: true, photos: [], polls: [], checklist: [], budget_krw: 0, memo: '' };
    const items = [
      { id: 'itm_probe186_1', plan_id: 'plan_probe186', day_index: 1, sort_order: 0, time: '10:00', title: '도톤보리 & 글리코상', category: 'sight', memo: '해질 무렵 네온', address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: 34.6687, lng: 135.5013, open_hours: '', closed_day: '', voucher: null },
      { id: 'itm_probe186_2', plan_id: 'plan_probe186', day_index: 1, sort_order: 1, time: '12:30', title: '구로몬 시장 먹거리 투어', category: 'food', memo: '참치 초밥·타코야키', address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: 34.665, lng: 135.506, open_hours: '', closed_day: '', voucher: null },
    ];
    st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_probe186_me', plan_id: 'plan_probe186', name: '나', is_me: true, is_owner: true });
    localStorage.setItem(key, JSON.stringify(st));
    return { plans: st.plans.length, items: st.items.length };
  });
  console.log('seeded', JSON.stringify(seeded));

  /* ① N빵 정산 빈 상태 */
  await p.goto(`${BASE}/#/plan/plan_probe186`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const SPLIT = await p.evaluate(() => {
    const t = (sel) => [...document.querySelectorAll(sel)].map((e) => (e.innerText ?? '').replace(/\s+/g, ' ').trim());
    const btn = (re) => [...document.querySelectorAll('button')].filter((b) => re.test((b.innerText ?? '').replace(/\s+/g, ' ').trim())).map((b) => ({ t: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), id: b.getAttribute('data-testid'), top: Math.round(b.getBoundingClientRect().top), h: Math.round(b.getBoundingClientRect().height) }));
    const zeroCards = [...document.querySelectorAll('.card, [data-testid="split-empty"]')].filter((c) => /₩0/.test(c.innerText ?? '')).length;
    const addBtns = btn(/지출 추가|첫 지출/);
    const promo = ['settlement-report-card', 'report-sample-preview', 'split-pass-block'].map((id) => ({ id, n: document.querySelectorAll(`[data-testid="${id}"]`).length, top: document.querySelector(`[data-testid="${id}"]`) ? Math.round(document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().top) : null }));
    const demo = document.querySelector('[data-testid="split-demo"]');
    return {
      zeroCards, addBtns, promo,
      banner: document.querySelectorAll('[data-testid="split-empty-banner"]').length,
      cta: document.querySelectorAll('[data-testid="split-empty-example-cta"]').length,
      emptyAdd: document.querySelectorAll('[data-testid="split-empty-add"]').length,
      head: t('[data-testid="split-empty-head"]'), hint: t('[data-testid="split-empty-hint"]'),
      demo: demo ? (demo.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      demoTop: demo ? Math.round(demo.getBoundingClientRect().top) : null,
      demoBottom: demo ? Math.round(demo.getBoundingClientRect().bottom) : null,
      transfers: t('[data-testid="split-demo-transfer"]'),
      barTop: document.querySelector('[data-testid="split-action-bar"]') ? Math.round(document.querySelector('[data-testid="split-action-bar"]').getBoundingClientRect().top) : null,
      barBottom: document.querySelector('[data-testid="split-action-bar"]') ? Math.round(document.querySelector('[data-testid="split-action-bar"]').getBoundingClientRect().bottom) : null,
      bodyText: document.body.innerText.replace(/\s+/g, ' ').slice(0, 600),
      scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('SPLIT', JSON.stringify(SPLIT, null, 1));
  await shot('01-split-empty-top');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(300);
  await shot('02-split-empty-bottom');
  // 각자 결제 탭
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByTestId('split-demo-mode-each').click().catch(() => undefined);
  await p.waitForTimeout(300);
  console.log('each', JSON.stringify(await p.evaluate(() => ({ res: (document.querySelector('[data-testid="split-demo-result"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), tr: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()) }))));
  await p.getByTestId('split-demo-reset').click().catch(() => undefined);
  await p.waitForTimeout(300);
  await shot('03-split-demo-collapsed');

  /* ② 준비물 +3 & 환율 띠 제거 */
  await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const CK = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="checklist-weather"]');
    const items = document.querySelector('[data-testid="checklist-weather-items-cold"]');
    const chips = items ? [...items.querySelectorAll('span')].map((e) => e.innerText.trim()) : [];
    const count = document.querySelector('[data-testid="checklist-weather-count"]');
    return {
      travelbar: document.querySelectorAll('[data-testid="plan-travelbar-wrap"], [data-testid="travelbar"]').length,
      cardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
      text: card ? (card.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      count: count ? count.innerText.trim() : null,
      chips,
      packsTop: document.querySelector('[data-testid="checklist-packs"]') ? Math.round(document.querySelector('[data-testid="checklist-packs"]').getBoundingClientRect().top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('CK', JSON.stringify(CK, null, 1));
  await shot('04-checklist');

  /* ③ 공유 랜딩 내부 폴백 칩 */
  await p.goto(`${BASE}/#/s/osaka-probe186`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2200);
  for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-route-map"]')))) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-testid="share-route-map"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(500);
  const SHARE = await p.evaluate(() => ({
    auto: document.querySelectorAll('[data-testid="map-auto-notice"]').length,
    map: Boolean(document.querySelector('[data-testid="share-route-map"]')),
    mapText: (document.querySelector('[data-testid="share-route-map"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200),
    bodyHasBasic: /기본 지도로 보는 중/.test(document.body.innerText),
  }));
  console.log('SHARE', JSON.stringify(SHARE, null, 1));
  await shot('05-share-landing-map');

  /* ④ 05 게스트 저장 시트 · 06a 마이 */
  await p.goto(`${BASE}/#/plan/plan_probe186`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  // 게스트 저장 시트 열기: 홈의 저장 안내 다시보기 또는 me-guest-save-info
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await shot('06-me-top');
  const ME = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="me-backup-login"]');
    const pill = document.querySelector('[data-testid="me-backup-google-1tap"]');
    const kk = document.querySelector('[data-testid="me-backup-login-kakao"]');
    return { loginText: b ? b.innerText.replace(/\s+/g, ' ').trim() : null, pill: pill ? pill.innerText.trim() : null, kakao: kk ? kk.innerText.replace(/\s+/g, ' ').trim() : null, step: b?.getAttribute('data-step'), cardH: document.querySelector('[data-testid="me-backup-card"]')?.getBoundingClientRect().height };
  });
  console.log('ME', JSON.stringify(ME, null, 1));
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.scrollIntoViewIfNeeded().catch(() => undefined); await info.click().catch(() => undefined); await p.waitForTimeout(900); }
  await shot('07-guest-save-sheet');
  const GS = await p.evaluate(() => {
    const sh = document.querySelector('[data-testid="guest-save-sheet"]');
    const g = document.querySelector('[data-testid="guest-sheet-link-google"]');
    const track = document.querySelector('[data-testid="guest-sheet-google-track"]');
    const pill = document.querySelector('[data-testid="guest-sheet-google-1tap"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    return { present: Boolean(sh), h: sh ? Math.round(sh.getBoundingClientRect().height) : null, top: sh ? Math.round(sh.getBoundingClientRect().top) : null, bottom: sh ? Math.round(sh.getBoundingClientRect().bottom) : null,
      google: g ? g.innerText.replace(/\s+/g, ' ').trim() : null, pill: pill ? pill.innerText.trim() : null, track: track ? track.innerText.trim() : null, steps: steps ? steps.innerText.replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
  });
  console.log('GS', JSON.stringify(GS, null, 1));
  console.log('ERRORS', JSON.stringify(errors));
} catch (e) {
  console.log('ERR', e instanceof Error ? e.stack : String(e));
} finally {
  await ctx.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
