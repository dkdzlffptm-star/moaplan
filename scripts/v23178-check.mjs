/**
 * v23.191 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 46탄(무료·웹).
 *   ① Q2 핀 선택 말풍선 — 흐린(dimmed) 핀을 가리지 않는다(data-mp-popup-overlap 0 · 핀 상자 교차 0 · 지도 안) · 390 캡처
 *   ② 구간 칩 토글 — 첫 탭=이 구간 강조(스티키) · 다른 칩=강조 이동 · 같은 칩 한 번 더=외부 길찾기 새 창 1 · 도크 문구
 *   ③ 12곳 fixture(390/360) — 빠지는 핀 번호 '11번 빠짐 · 그 구간은 구간 칩으로' · data-omitted-numbers=11 · 넘침 0 · 캡처
 *   ④ 05b 320 펼침 — 고정 CTA 경계 걸침 0 · 마지막 보이는 줄 '실결제 없이 이 기기에서만 30일 체험해요.'(이음표 끝 아님) · 캡처
 *   ⑤ 마이 버전 0.8.191 (v23.191) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23178
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23178');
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
const meteoBody = JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 51, is_day: 1 },
  daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (viewport = { width: 390, height: 844 }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody })).catch(() => undefined);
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
const openOsakaExample = async (p) => {
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) {
    const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) {
    const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
};

try {
  /* ───────── A: Q2 핀 선택 말풍선(390) + 구간 칩 토글 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 });
    await enterGuest(p);
    await openOsakaExample(p);
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(600);
    const pins = p.locator('.mp-pin');
    const pinCount = await pins.count();
    if (pinCount >= 2) await pins.nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(500);
    const POP = await p.evaluate(() => {
      const pop = document.querySelector('.leaflet-popup');
      const wrap = pop?.querySelector('.leaflet-popup-content-wrapper');
      const map = document.querySelector('.leaflet-container');
      const wr = wrap?.getBoundingClientRect(); const mr = map?.getBoundingClientRect();
      const pins = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state'), l: r.left + r.width / 2, t: r.top + r.height / 2 }; });
      const hit = (half) => pins.filter((c) => wr && wr.right > c.l - half + 2 && wr.left < c.l + half - 2 && wr.bottom > c.t - half + 2 && wr.top < c.t + half - 2).length;
      return { pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlap: pop?.getAttribute('data-mp-popup-overlap') ?? null,
        inside: Boolean(wr && mr && wr.left >= mr.left && wr.right <= mr.right && wr.top >= mr.top && wr.bottom <= mr.bottom),
        hit17: hit(17), hit15: hit(15), pins: pins.length, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '01-q2-pin-selected-390');
    record(
      `① Q2 핀 선택 말풍선 — 자리 '${POP.pos}' · data-mp-popup-overlap ${POP.overlap} · 흐린 핀 상자(±17px) 교차 ${POP.hit17} · 원(±15px) 교차 ${POP.hit15} · 지도 안 · 넘침 0`,
      Boolean(POP.pos) && POP.overlap === '0' && POP.hit17 === 0 && POP.hit15 === 0 && POP.inside === true && POP.scrollW <= 390 && POP.pins >= 1,
      JSON.stringify(POP),
    );

    /* 구간 칩 토글 — 첫 탭 강조(스티키) · 다른 칩은 강조 이동 · 같은 칩 한 번 더=외부 길찾기 */
    let popups = 0;
    const onPage = (pg) => { popups += 1; try { pg.close().catch(() => undefined); } catch { /* ignore */ } };
    p.context().on('page', onPage);
    const chips = p.locator('[data-testid="route-map-seg"]');
    const chipCount = await chips.count();
    if (chipCount >= 2) {
      await chips.nth(0).click();
      await p.waitForTimeout(700);
      const t1 = await p.evaluate(() => ({ leg: document.querySelector('[data-active-leg]')?.getAttribute('data-active-leg') ?? null, limit: (document.querySelector('[data-testid="map-transit-limit"]')?.innerText ?? '').trim() }));
      await chips.nth(1).click();
      await p.waitForTimeout(450);
      const t2 = await p.evaluate(() => ({ leg: document.querySelector('[data-active-leg]')?.getAttribute('data-active-leg') ?? null }));
      const popAfterSwitch = popups;
      await chips.nth(1).click();
      await p.waitForTimeout(600);
      const t3 = { popups };
      p.context().off('page', onPage);
      record(
        `② 구간 칩 토글 — 첫 탭 '${t1.leg}' 스티키(0.7s 유지) · 도크 '${t1.limit}' · 다른 칩 탭 → '${t2.leg}' 로 이동(외부 창 ${popAfterSwitch}) · 같은 칩 한 번 더 → 외부 창 ${t3.popups}`,
        Boolean(t1.leg) && t1.limit === '구간 강조 중 · 칩을 한 번 더 누르면 길찾기' && Boolean(t2.leg) && t2.leg !== t1.leg && popAfterSwitch === 0 && t3.popups === 1,
        JSON.stringify({ t1, t2, popAfterSwitch, t3 }),
      );
    } else {
      record('② 구간 칩 토글 — 구간 칩 2개 이상 필요', false, `chips=${chipCount}`);
    }
    await ctx.close();
  }

  /* ───────── B: 12곳 fixture — 빠지는 핀 번호(390/360) ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 390, height: 844 });
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const plan = { ...base, id: 'plan_twelve', title: '오사카 12곳 동선 점검', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-twelve', is_public: false, photos: [], polls: [] };
      const names = ['간사이공항', '난바역', '신사이바시', '도톤보리', '구로몬 시장', '오사카성', '우메다 공중정원', '헵파이브', '가이유칸', '유니버설', '덴포잔', '쓰텐카쿠'];
      const items = names.map((name, i) => ({
        id: `itm_plan_twelve_1_${i}`, plan_id: 'plan_twelve', day_index: 1, sort_order: i,
        time: `${String(9 + Math.floor(i * 0.9)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`, title: name,
        category: i === 0 ? 'move' : i % 3 === 0 ? 'food' : 'sight', memo: '', address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0,
        lat: Number((34.58 + i * 0.0125).toFixed(4)), lng: Number((135.42 + i * 0.009).toFixed(4)), open_hours: '', closed_day: '', voucher: null,
      }));
      st.plans.push(plan); st.items.push(...items); st.members.push({ id: 'mem_twelve_me', plan_id: 'plan_twelve', name: '나', is_me: true, is_owner: true });
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length };
    });
    await p.goto(`${BASE}/#/plan/plan_twelve`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(600);
      const O = await p.evaluate(() => {
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        const omitted = q('map-route-omitted');
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
        const rects = omitted ? Array.from(omitted.getClientRects()).length : 0;
        return { text: omitted ? (omitted.innerText ?? '').replace(/\s+/g, ' ').trim() : null, nums: omitted?.getAttribute('data-omitted-numbers') ?? null, rects, rect: r(omitted), segs: document.querySelectorAll('[data-testid="route-map-seg"]').length, scrollW: document.documentElement.scrollWidth, ext: r(q('map-external-directions')) };
      });
      await shot(p, `03-map-12places-${w}`);
      record(
        `③-${w} 12곳 — '${O.text}' · data-omitted-numbers ${O.nums} · 줄 ${O.rects}(≤2) · 구간 칩 ${O.segs} · 넘침 0`,
        Boolean(seeded) && O.text === '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' && O.nums === '11' && O.rects >= 1 && O.rects <= 2 && O.segs === 11 && O.scrollW <= w,
        JSON.stringify(O),
      );
    }
    await ctx.close();
  }

  /* ───────── C: 05b 320 펼침 + 버전 ───────── */
  {
    const { ctx, p } = await makeCtx({ width: 320, height: 568 });
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    /* v23.191 라이브처럼 390 에서 접이식을 한 번 펼쳤다 닫은 뒤 320 으로 온다(스크롤 시작점·접힘 상태 동일) */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(700);
    await p.evaluate(() => { const w = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].find((li) => /청약철회/.test(li.innerText ?? '')); if (w) w.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(400);
    const hb = p.getByTestId('pro-scroll-hint');
    if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1100); }
    const CUT = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      const footTop = foot ? foot.getBoundingClientRect().top : null;
      const cuts = [];
      const lines = [];
      if (dlg && footTop != null) {
        const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
        let n = walker.nextNode();
        while (n) {
          const t = (n.textContent ?? '').trim();
          const par = n.parentElement;
          if (t && par && !foot.contains(par)) {
            const rg = document.createRange();
            rg.selectNodeContents(n);
            for (const rc of Array.from(rg.getClientRects())) {
              if (rc.height > 0 && rc.top < footTop - 1 && rc.bottom > footTop + 1) cuts.push({ text: t.slice(0, 24) });
              if (rc.height > 0 && rc.bottom <= footTop + 1 && rc.bottom > footTop - 80) lines.push({ text: t, b: Math.round(rc.bottom) });
            }
            rg.detach?.();
          }
          n = walker.nextNode();
        }
      }
      lines.sort((a, b) => a.b - b.b);
      const last = lines[lines.length - 1]?.text?.trim() ?? '';
      return { open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open ?? null, cuts, last, lastDangling: /[—–\-·,]$/.test(last), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '04-05b-320-expanded');
    record(
      `④ 05b 320 펼침 — 경계 걸침 ${CUT.cuts.length} · 마지막 보이는 줄 '${CUT.last}' · 이음표 끝 아님 · 넘침 0`,
      CUT.open === true && CUT.cuts.length === 0 && CUT.last === '실결제 없이 이 기기에서만 30일 체험해요.' && CUT.lastDangling === false && CUT.scrollW <= 320,
      JSON.stringify(CUT),
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
    await p.waitForTimeout(400);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑤ 마이 버전 — ${LABEL} 노출 · pageerror 0`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`) && errors.length === 0, `has=${bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)} errors=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }

  const pass = results.filter((r) => r.ok).length;
  console.log(`\n==== v23.191 화면 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
  process.exitCode = results.length === pass ? 0 : 1;
} finally {
  await browser.close();
  if (server) server.httpServer?.close?.();
}
