/**
 * v23.185(46탄) 데모 보조 컷 (데모 빌드 · 외부 호출 0)
 *   ① 03d-night-fixture — Open-Meteo 목(is_day=0 · code 51 · 4.2°, 오늘 하루치=예보 밖) 03d 야간 알약·'밤'
 *   ② 05h-night-fixture — 같은 응답에서 랜드마크 1탭 직후 슬림 띠(05h) 야간
 *   ③ 03-map-12places-390 — Q1: 좌표 12곳 fixture(데모 state 에 plan_twelve 주입) → 지도 탭
 *      '하루 전체 구글맵' 알약 · '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' · 구간 칩 11개
 *
 *   npm run build:demo && node scripts/_v23179_fixtures.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'qa-results', 'v23179-live', 'raw');
mkdirSync(SRC, { recursive: true });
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(SRC, `${name}.png`) });
};

const meta = { at: new Date().toISOString(), shots: {} };
try {
  /* ③ Q1 12곳 fixture */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    const seeded = await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return null;
      const now = new Date().toISOString();
      const plan = {
        ...base,
        id: 'plan_twelve',
        title: '오사카 12곳 동선 점검',
        start_date: '2027-01-21',
        end_date: '2027-01-23',
        share_slug: 'osaka-twelve',
        is_public: false,
        photos: [],
        polls: [],
      };
      const names = ['간사이공항', '난바역', '신사이바시', '도톤보리', '구로몬 시장', '오사카성', '우메다 공중정원', '헵파이브', '가이유칸', '유니버설', '덴포잔', '쓰텐카쿠'];
      const items = names.map((name, i) => ({
        id: `itm_plan_twelve_1_${i}`,
        plan_id: 'plan_twelve',
        day_index: 1,
        sort_order: i,
        time: `${String(9 + Math.floor(i * 0.9)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
        title: name,
        category: i === 0 ? 'move' : i % 3 === 0 ? 'food' : 'sight',
        memo: '',
        address: '일본 오사카',
        cost: 0,
        is_custom_place: true,
        likes: 0,
        lat: Number((34.58 + i * 0.0125).toFixed(4)),
        lng: Number((135.42 + i * 0.009).toFixed(4)),
        open_hours: '',
        closed_day: '',
        voucher: null,
      }));
      const member = { id: 'mem_twelve_me', plan_id: 'plan_twelve', name: '나', is_me: true, is_owner: true };
      st.plans.push(plan);
      st.items.push(...items);
      st.members.push(member);
      localStorage.setItem(key, JSON.stringify(st));
      return { plans: st.plans.length, items: st.items.length, planId: plan.id };
    });
    console.log('12-place seeded', JSON.stringify(seeded));
    await p.goto(`${BASE}/#/plan/plan_twelve`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(700);
    const T = await p.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const omitted = q('map-route-omitted');
      const ext = q('map-external-directions');
      const segs = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
      const href = ext?.getAttribute('href') ?? '';
      const wp = new URL(href).searchParams.get('waypoints');
      const dock = q('map-note-detail');
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width), l: Math.round(b.left), r: Math.round(b.right) }; };
      /* v23.185 ② — 두 줄(뜻 단위)로 나눈 빠짐 안내: 줄마다 한 줄인지(rects 1) · 말줄임 0 · 높이 */
      const lines = omitted ? [...omitted.querySelectorAll('span[data-omitted-line]')].map((s) => ({ line: s.getAttribute('data-omitted-line'), text: (s.innerText ?? '').trim(), rects: s.getClientRects().length, h: Math.round(s.getBoundingClientRect().height), sw: s.scrollWidth, cw: s.clientWidth })) : [];
      return {
        omitted: omitted ? (omitted.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        omittedLines: lines,
        omittedH: omitted ? Math.round(omitted.getBoundingClientRect().height) : null,
        omittedWrap: omitted ? getComputedStyle(omitted).wordBreak : null,
        omittedHidden: omitted ? getComputedStyle(omitted).display === 'none' : null,
        extText: ext ? (ext.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        extAria: ext?.getAttribute('aria-label') ?? '', extTitle: ext?.getAttribute('title') ?? '',
        waypoints: wp ? wp.split('|').length : 0,
        origin: new URL(href).searchParams.get('origin'), dest: new URL(href).searchParams.get('destination'),
        segs: segs.length,
        segAria: segs[0]?.getAttribute('aria-label') ?? '', segTitle: segs[0]?.getAttribute('title') ?? '',
        dock: dock ? (dock.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        stat: q('route-map-stat')?.innerText ?? null,
        omittedRect: r(omitted), extRect: r(ext),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.evaluate(() => document.fonts.ready).catch(() => undefined);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(SRC, '03-map-12places-390.png') });
    meta.shots['03-map-12places-390'] = T;
    console.log('12-place map', JSON.stringify(T));
    await ctx.close();
  }
  writeFileSync(path.join(SRC, 'fixtures.meta.json'), JSON.stringify(meta, null, 1));
} finally {
  await browser.close();
  if (server) await server.close().catch(() => undefined);
}
