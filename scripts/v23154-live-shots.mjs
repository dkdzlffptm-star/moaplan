/**
 * v23.163 라이브 검사 (모아플랜 디자인·UI 개편 20탄 — 지도 하단 중복 정리 · 페이월 기본 정보 다이어트 · 접근성 배지 대비 · 무료·웹).
 *   이 회차는 4410줄짜리 누적 라이브 스크립트(v23149-live-shots)를 그대로 복사하지 않고,
 *   v23.151 초점 라이브 검사를 v23.163 계약으로 갱신한다(캡처 이름은 평가 세트와 같은 이름 사용).
 *   ① 번들·SW 버전(Vercel · Pages) — 0.8.163 / v23.163 / moaplan-v23.163
 *   ② 00-home — 게스트 홈 · 목적 한 줄 · 샘플 일정 카드 · 넘침 0  (평가 컷 00-home)
 *   ③ 05h 해외 상세(오사카 · 랜드마크 1탭 직후) — TravelBar 한 줄 슬림 띠(data-compact=1 · h ≤ 40) · 첫 장소 카드 top ≤ 290 · 지도 카드 top ≤ 560 · 헤더 98~106 · 390/360 캡처
 *   ④ 05 페이월 기본 모달(접힘) — h ≤ 510/526 · details 1개 닫힘 · 가시 글자 < 400자 · 가치 한 줄 기본 숨김 · 3,900원 1곳 → 펼침(견본 버튼 → 가치 한 줄 → 기준 문단 '위 표' → 마지막 날 정산 → 약관 12사실) → 견본 리포트 05c-sample-report 캡처
 *   ⑤ 04b 홈 게스트 백업 띠 다음 행동(내 일정 있는 게스트) — 백업 파일 저장 전 '백업 파일 저장'(data-next=backup) → 백업 확인 상태 주입 후 재로드 '로그인 · 복원'(data-next=login)
 *   ⑥ 06a 마이 상단 · 05 게스트 저장 시트 · 06 마이 버전 캡처 · ⑦ 03 맵 기본 캡처(오사카 일정 지도 탭) · ⑧ pageerror 0 · ⑨ 게스트 정리 204
 *   npm run v23154-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23154-live');
const SRC = path.join(OUT, 'raw');
mkDir(OUT); mkDir(SRC);
const ONE = path.join(ROOT, 'qa-results', 'v23154-live-1x');
mkDir(ONE);
function mkDir(d) { mkdirSync(d, { recursive: true }); }
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
const T0 = Date.now();
const rec = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  const file = path.join(SRC, `${name}.png`);
  await p.screenshot({ path: file });
  shots.push(name);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
let token = null;
let cleanup = 'skip';

const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));

  /* ① 배포본 버전 */
  for (const [label, url] of [['Vercel', `${BASE}/`], ['Pages', PAGES]]) {
    const html = await fetch(url).then((r) => r.text()).catch(() => '');
    const bundle = (html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/) ?? [])[1] ?? null;
    const sw = await fetch(new URL('sw.js', url)).then((r) => r.text()).catch(() => '');
    const ver = (sw.match(/const VERSION = '([^']+)'/) ?? [])[1] ?? null;
    rec(`① ${label} 번들·SW — ${LABEL}`, Boolean(bundle) && ver === `moaplan-${PKG_TAG}`, `bundle=${bundle} · sw=${ver}`);
  }

  /* 게스트 입장 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(2400);
  token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch { return null; }
  });
  for (let i = 0; i < 12; i += 1) {
    const busy = await p.evaluate(() => /일정을 불러오는 중/.test(document.body.innerText ?? '') || !document.querySelector('[data-testid="plan-card"]'));
    if (!busy) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(700);
  await p.evaluate(() => window.scrollTo(0, 0));

  /* ② 00-home */
  const home = await p.evaluate(() => ({
    purpose: (document.querySelector('[data-testid="home-purpose"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    cards: document.querySelectorAll('[data-testid="plan-card"]').length,
    scrollW: document.documentElement.scrollWidth,
  }));
  await shot(p, '00-home');
  rec('② 00-home — 목적 한 줄 · 샘플 일정 카드 ≥ 1 · 넘침 0', /장소 투표 · 지도 · N빵 정산/.test(home.purpose) && home.cards >= 1 && home.scrollW <= 390, `purpose="${home.purpose.slice(0, 40)}" cards=${home.cards} scrollW=${home.scrollW}`);

  /* ③ 05h 해외 상세(오사카) — 새 빈 일정 → 추천 랜드마크 1탭 직후 */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3200);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('timeline-add-first').count()) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) {
      if (await p.getByTestId('landmark-next-action').count()) break;
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(500);
  }
  const readFollow = () => p.evaluate(() => {
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const item = document.querySelector('[data-item-id]');
    const map = document.querySelector('[data-map-scope]');
    const tbarEl = document.querySelector('[data-testid="travelbar"]');
    const tbr = document.querySelector('[data-testid="travelbar-row"]');
    return {
      header: bx('header'), tbar: bx('[data-testid="travelbar"]'), compact: tbarEl?.getAttribute('data-compact') ?? null,
      rowH: tbr ? Math.round(tbr.getBoundingClientRect().height) : null,
      hasTime: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="plan-local-time"]')),
      hasRate: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="travelbar-rate"]')),
      banner: bx('[data-testid="landmark-next-action"]'),
      item: item ? { t: Math.round(item.getBoundingClientRect().top) } : null,
      map: map ? { t: Math.round(map.getBoundingClientRect().top) } : null,
      /* v23.151 ② — 제목 말줄임 0 · 수치 머리말 · 컨트롤 줄(힌트 span + ⤢ 버튼 하나) */
      title: (() => { const t = document.querySelector('[data-testid="route-map-title"]'); return t ? { text: t.innerText, cw: t.clientWidth, sw: t.scrollWidth } : null; })(),
      stat: (() => { const st = document.querySelector('[data-testid="route-map-stat"]'); return st ? { text: st.innerText.trim(), aria: st.getAttribute('aria-label') } : null; })(),
      hint: (() => { const el = document.querySelector('[data-testid="map-immersive-hint"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { tag: el.tagName, text: (el.innerText ?? '').trim(), h: Math.round(r.height), r: Math.round(r.right), bg: getComputedStyle(el).backgroundColor }; })(),
      imm: (() => { const el = document.querySelector('[data-testid="map-immersive"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), aria: el.getAttribute('aria-label') }; })(),
      label: (() => { const el = document.querySelector('[data-testid="map-immersive-label"]'); return el ? (el.innerText ?? '').trim() : null; })(),
      barButtons: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); return bar ? [...bar.querySelectorAll('button')].map((b) => b.getAttribute('data-testid') ?? (b.getAttribute('aria-label') ?? '')) : []; })(),
      dock: (() => { const el = document.querySelector('[data-testid="map-note-detail"]'); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      ext: (() => { const el = document.querySelector('[data-testid="map-external-directions"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const svg = el.querySelector('svg'); return { text: (el.innerText ?? '').trim(), h: Math.round(r.height), bg: cs.backgroundColor, single: el.getAttribute('data-single'), overseas: el.getAttribute('data-overseas'), aria: el.getAttribute('aria-label') ?? '', icon: svg ? String(svg.getAttribute('class') ?? '') : null }; })(),
      head: (() => { const live = document.querySelector('[data-testid="plan-live-toggle"]'); const travel = document.querySelector('[data-testid="plan-travel-toggle"]'); const dest = document.querySelector('[data-testid="plan-destination-open"]'); const plane = travel?.querySelector('[data-testid="plan-travel-icon"]'); const swi = travel?.querySelector('[role="switch"]'); const bx0 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }; return travel ? { liveW: bx0(live)?.w ?? null, travelW: bx0(travel)?.w ?? null, travelH: bx0(travel)?.h ?? null, destW: bx0(dest)?.w ?? null, on: travel.getAttribute('data-on'), bg: getComputedStyle(travel).backgroundColor, plane: plane ? getComputedStyle(plane).color : null, swAria: swi?.getAttribute('aria-label') ?? null, swChecked: swi?.getAttribute('aria-checked') ?? null } : null; })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await readFollow();
    await shot(p, w === 390 ? '05h-landmark-followup' : '05h-landmark-followup-360');
    rec(
      `③-${w} 05h 해외 상세(랜드마크 1탭 직후) — TravelBar 한 줄 슬림 띠(data-compact=1 · h ≤ 40) · 헤더 98~106 · 첫 장소 카드 top ≤ 290 · 지도 카드 top ≤ 560 · 배너 · 넘침 0`,
      F.compact === '1' && (F.tbar?.h ?? 999) <= 40 && F.hasTime && F.hasRate && (F.rowH ?? 999) <= 28 && (F.header?.h ?? 0) >= 98 && (F.header?.h ?? 0) <= 106 && Boolean(F.banner) && (F.item?.t ?? 9999) <= 290 && (F.map?.t ?? 9999) <= 560 && F.scrollW <= w,
      `header ${F.header?.h} · tbar ${F.tbar?.h} compact=${F.compact} row=${F.rowH} · banner ${F.banner?.h} · first ${F.item?.t} · map ${F.map?.t} · scrollW=${F.scrollW}`,
    );
    const wantStat = w === 390 ? '지도에 1곳' : '1곳';
    rec(
      `③-${w} 지도 카드 제목 말줄임 0 + 수치('${wantStat}' · aria '지도에 1곳') — 제목 clientWidth = scrollWidth(${F.title?.cw}/${F.title?.sw}) · 'Day 1 동선 지도'`,
      F.title?.text === 'Day 1 동선 지도' && F.title?.cw === F.title?.sw && F.stat?.text === wantStat && F.stat?.aria === '지도에 1곳' && F.scrollW <= w,
      `title cw/sw ${F.title?.cw}/${F.title?.sw} · stat "${F.stat?.text}" aria "${F.stat?.aria}"`,
    );
    rec(
      `③-${w} 지도 컨트롤 줄 — 1회 힌트는 SPAN 라벨('지도 크게 보기' · h ≤ 20 · bg 투명) · ⤢ 버튼 32×32 하나(aria '지도 크게 보기') · 힌트 오른끝 = 버튼 왼끝 − 8(±2) · 버튼 2개(확장·조작)`,
      F.hint?.tag === 'SPAN' && F.hint?.text === '지도 크게 보기' && (F.hint?.h ?? 99) <= 20 && F.hint?.bg === 'rgba(0, 0, 0, 0)' &&
        F.imm?.w === 32 && F.imm?.h === 32 && F.imm?.aria === '지도 크게 보기' && Math.abs((F.imm?.l ?? 0) - 8 - (F.hint?.r ?? 0)) <= 2 && F.label === null &&
        (F.barButtons ?? []).filter((b) => /map-immersive$/.test(b)).length === 1 && (F.barButtons ?? []).length === 2,
      F.hint ? `hint <${F.hint.tag}> "${F.hint.text}" ${F.hint.h}px bg=${F.hint.bg} r=${F.hint.r} · imm ${F.imm?.w}×${F.imm?.h}@${F.imm?.l} aria "${F.imm?.aria}" · buttons=[${(F.barButtons ?? []).join(', ')}]` : '힌트 없음',
    );
    rec(
      `③-b-${w} 지도 1곳(구간 0개) 도크 분기 — '구간 길찾기는 2곳부터'(구간 탭 시 0) · 알약 보조 톤(흰 바탕·브랜드 글자) '구글맵에서 보기'(data-single=true · overseas=true · 36px) · 아이콘 ArrowUpRight(↗) · aria '구글맵에서 이 장소 열기'`,
      F.dock === '구간 길찾기는 2곳부터' && F.ext?.text === '구글맵에서 보기' && F.ext?.h === 36 && F.ext?.bg === 'rgb(255, 255, 255)' && F.ext?.single === 'true' && F.ext?.overseas === 'true' && /lucide-arrow-up-right/.test(F.ext?.icon ?? '') && /구글맵에서 이 장소 열기/.test(F.ext?.aria ?? '') && F.scrollW <= w,
      `dock "${F.dock}" · ext "${F.ext?.text}" ${F.ext?.h}px bg=${F.ext?.bg} single=${F.ext?.single} overseas=${F.ext?.overseas} icon="${F.ext?.icon}" aria="${F.ext?.aria}"`,
    );
  }
  /* ③-c 헤더 여행 모드 토글 시각 분리 — 해외(오사카) · 켜짐 */
  {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const HD = await p.evaluate(() => {
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const plane = travel?.querySelector('[data-testid="plan-travel-icon"]');
      const swi = travel?.querySelector('[role="switch"]');
      const bx0 = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
      return travel ? { liveW: bx0(live)?.w ?? null, travelW: bx0(travel)?.w ?? null, travelH: bx0(travel)?.h ?? null, destW: bx0(dest)?.w ?? null, on: travel.getAttribute('data-on'), bg: getComputedStyle(travel).backgroundColor, plane: plane ? getComputedStyle(plane).color : null, swAria: swi?.getAttribute('aria-label') ?? null, swChecked: swi?.getAttribute('aria-checked') ?? null, scrollW: document.documentElement.scrollWidth } : null;
    });
    rec(
      '③-c 05h 헤더 · 여행 모드 토글(해외 · 켜짐) — data-on=true · 옅은 브랜드 틴트 bg rgb(238,245,255) · 비행기 rgb(22,85,186) · switch aria 여행 모드 checked=true · 72×32 · 위치 공유 55 · 목적지 ≥ 240 · 넘침 0',
      Boolean(HD) && HD.on === 'true' && HD.bg === 'rgb(238, 245, 255)' && HD.plane === 'rgb(22, 85, 186)' && HD.swAria === '여행 모드' && HD.swChecked === 'true' && HD.travelW === 72 && HD.travelH === 32 && HD.liveW === 55 && (HD.destW ?? 0) >= 240 && HD.scrollW <= 390,
      HD ? `travel ${HD.travelW}×${HD.travelH} on=${HD.on} bg=${HD.bg} plane=${HD.plane} sw=${HD.swAria}/${HD.swChecked} · live ${HD.liveW} · dest ${HD.destW} · scrollW=${HD.scrollW}` : '여행 토글 없음',
    );
  }

  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ⑦ 03-map-basic — 타임라인 지도 카드([data-map-scope])로 스크롤해 캡처 */
  {
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
    await p.waitForTimeout(900);
    const M = await p.evaluate(() => {
      const sc = document.querySelector('[data-map-scope]');
      const r = sc?.getBoundingClientRect();
      const ext = document.querySelector('[data-testid="map-external-directions"]');
      const er = ext?.getBoundingClientRect();
      const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
      return {
        scope: Boolean(sc), top: r ? Math.round(r.top) : null, h: r ? Math.round(r.height) : null, fallback: Boolean(document.querySelector('[data-testid="map-switch-fallback-hint"]')), scrollW: document.documentElement.scrollWidth,
        active: sc?.getAttribute('data-map-active') ?? null,
        googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length, extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
        appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length, extH: er ? Math.round(er.height) : null, extText: ext ? (ext.innerText ?? '').trim() : '',
        extSingle: ext ? ext.getAttribute('data-single') : null, dockText: (document.querySelector('[data-testid="map-note-detail"]')?.innerText ?? '').trim(),
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
      };
    });
    await shot(p, '03-map-basic');
    rec("⑦ 03-map-basic — 지도 카드 스크롤 캡처(오사카 1곳) · 1곳 분기: 도크 '구간 길찾기는 2곳부터' · 보조 알약 '구글맵에서 보기'(data-single=true · 36px · 흰 바탕) · 카드 ≤ 515 · 넘침 0",
      M.scope && (M.h ?? 0) > 150 && M.googleCount === 0 && M.extCount === 1 && M.appsCount === 0 && M.extH === 36 && M.extText === '구글맵에서 보기' && M.extSingle === 'true' && M.dockText === '구간 길찾기는 2곳부터' && (M.cardH ?? 999) <= 515 && M.scrollW <= 390,
      `scope=${M.scope} top=${M.top} h=${M.h} active=${M.active} google=${M.googleCount} ext=${M.extCount} apps=${M.appsCount} extH=${M.extH} ext="${M.extText}" single=${M.extSingle} dock="${M.dockText}" cardH=${M.cardH} fallbackHint=${M.fallback} scrollW=${M.scrollW}`);
  }

  /* ⑤ 04b 홈 — 내 일정 생긴 게스트: 백업 띠 다음 행동 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const readNudge = () => p.evaluate(() => {
    const n = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    const c = document.querySelector('[data-testid="home-guest-backup-cta"]');
    return n ? {
      variant: n.getAttribute('data-variant') ?? 'full',
      cta: (c?.innerText ?? '').replace(/\s+/g, ' ').trim(), next: c?.getAttribute('data-next') ?? null,
      status: (document.querySelector('[data-testid="home-guest-backup-status"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      aria: n.getAttribute('aria-label') ?? '', h: Math.round(n.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth,
    } : null;
  });
  let nudge = await readNudge();
  if (!nudge) {
    await p.waitForTimeout(1200);
    nudge = await readNudge();
  }
  await shot(p, '04b-home-density');
  rec(
    "⑤-1 04b 홈 게스트 백업 띠(내 일정 있음) — 백업 파일 저장 전: CTA '백업 파일 저장' · data-next=backup · aria 3단계 유지 · 넘침 0",
    Boolean(nudge) && nudge.variant === 'full' && nudge.cta === '백업 파일 저장' && nudge.next === 'backup' && /1\/2 백업 파일 저장 → 2\/2 로그인 → 복원/.test(nudge.aria ?? '') && nudge.scrollW <= 390,
    nudge ? `variant=${nudge.variant} cta="${nudge.cta}" next=${nudge.next} status="${nudge.status}" h=${nudge.h}` : '게스트 백업 띠 없음',
  );
  /* 백업 확인 상태 주입 → 다음 행동이 '로그인 · 복원'(2/2)으로 바뀐다 */
  await p.evaluate(() => {
    const now = new Date().toISOString();
    localStorage.setItem('moaplan.backup.lastAt', now);
    localStorage.setItem('moaplan.backup.confirmedAt', now);
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const nudgeAfter = await readNudge();
  await shot(p, '04b-home-backup-login');
  rec(
    "⑤-2 백업 확인 상태 — CTA '로그인 · 복원' · data-next=login · 상태 '백업 완료 · 1/2' · 넘침 0",
    Boolean(nudgeAfter) && nudgeAfter.cta === '로그인 · 복원' && nudgeAfter.next === 'login' && /백업 완료/.test(nudgeAfter.status ?? '') && nudgeAfter.scrollW <= 390,
    nudgeAfter ? `cta="${nudgeAfter.cta}" next=${nudgeAfter.next} status="${nudgeAfter.status}" h=${nudgeAfter.h}` : '게스트 백업 띠 없음',
  );
  const footer = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-store-footer"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? '', h: Math.round(r.height), old: (document.body.innerText ?? '').includes('백업 내보내기'), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑤-3 04b 홈 하단 용어 통일 — '백업 파일 저장'(aria '백업 파일 저장 — 마이페이지에서') · '백업 내보내기' 0 · ≥ 32px · 넘침 0",
    Boolean(footer) && footer.text === '백업 파일 저장' && footer.aria === '백업 파일 저장 — 마이페이지에서' && footer.h >= 32 && footer.old === false && footer.scrollW <= 390,
    footer ? `text "${footer.text}" aria "${footer.aria}" h=${footer.h} 옛용어=${footer.old} scrollW=${footer.scrollW}` : 'home-store-footer 없음',
  );

  /* ⑥ 06a 마이 상단 · 05 게스트 저장 시트 · 06 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, '06a-me-top');
  const meTop = await p.evaluate(() => ({ head: Boolean(document.querySelector('[data-testid="me-profile-card"]')), backup: Boolean(document.querySelector('[data-testid="me-backup-card"], [data-testid="me-backup-trial-card"]')), scrollW: document.documentElement.scrollWidth }));
  rec('⑥-1 06a 마이 상단 캡처 — 헤더 · 백업 카드 · 넘침 0', meTop.head && meTop.backup && meTop.scrollW <= 390, `head=${meTop.head} backup=${meTop.backup} scrollW=${meTop.scrollW}`);
  const bk = await p.evaluate(() => {
    const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
    const g = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; return { bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(el.getBoundingClientRect().top), aria: el.getAttribute('aria-label') ?? '' }; };
    const card = document.querySelector('[data-testid="me-backup-card"]');
    return { primary: grid?.getAttribute('data-backup-primary') ?? null, save: g('me-backup-export'), restore: g('me-restore-file'), login: g('me-backup-login'), demoNote: Boolean(document.querySelector('[data-testid="me-backup-login-demo-note"]')), gridBottom: grid ? Math.round(grid.getBoundingClientRect().bottom) : null, card: card ? { h: Math.round(card.getBoundingClientRect().height), b: Math.round(card.getBoundingClientRect().bottom) } : null, scrollW: document.documentElement.scrollWidth };
  });
  rec('⑥-1b 06a 마이 백업 카드 위계(게스트 · 백업 기록 있음) — 주 버튼은 여전히 \'백업 파일 저장\'(브랜드 채움 · 44px) · 복원 보조 brand-50 · data-backup-primary=save(역전 0) · 카드 bottom ≤ 844',
    bk.primary === 'save' && bk.save?.bg === 'rgb(23, 95, 214)' && bk.restore?.bg === 'rgb(238, 245, 255)' && bk.save?.h === 44 && (bk.card?.b ?? 9999) <= 844,
    `primary=${bk.primary} · 저장 bg=${bk.save?.bg} · 복원 bg=${bk.restore?.bg} · h=${bk.save?.h}/${bk.restore?.h} · card h=${bk.card?.h} bottom=${bk.card?.b}`);
  rec("⑥-1c 06a 마이 백업 카드 2단계 '로그인' 버튼(게스트 · 실서버) — me-backup-login 있음 · '2 Google로 로그인' · 흰 바탕·테두리 보조 톤 · 44px · 그리드(저장·복원) 아래 · 데모 안내 0 · 넘침 0",
    Boolean(bk.login) && /2\s*Google로 로그인/.test(bk.login?.text ?? '') && bk.login?.h === 44 && (bk.login?.t ?? 0) >= (bk.gridBottom ?? 9999) - 1 && bk.login?.bg === 'rgb(255, 255, 255)' && bk.demoNote === false && (bk.scrollW ?? 999) <= 390,
    bk.login ? `login "${bk.login.text}" ${bk.login.w}×${bk.login.h} bg=${bk.login.bg} @${bk.login.t} (grid.b ${bk.gridBottom}) aria="${bk.login.aria}" · demoNote=${bk.demoNote}` : 'me-backup-login 없음');
  /* 게스트 저장 시트 */
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const r = dlg.getBoundingClientRect();
    const txt = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth, backup: Boolean(document.querySelector('[data-testid="guest-sheet-backup"]')),
      backupText: (document.querySelector('[data-testid="guest-sheet-backup"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      confirmed: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirmed"]')), last: Boolean(document.querySelector('[data-testid="guest-sheet-last-backup"]')), again: Boolean(document.querySelector('[data-testid="guest-sheet-backup-again"]')),
      confirmCount: (txt.match(/백업 파일 저장됨/g) ?? []).length };
  });
  await shot(p, '05-guest-save-sheet');
  rec('⑥-2 05 게스트 저장 시트 — 열림 · h ≤ 743 · 스크롤 없음 · 넘침 0', Boolean(sheet) && sheet.h <= 743 && sheet.scrollH <= sheet.clientH + 1 && sheet.scrollW <= 390 && sheet.backup, sheet ? `h=${sheet.h} scroll=${sheet.scrollH}/${sheet.clientH} scrollW=${sheet.scrollW}` : '시트 없음');
  rec("⑥-2b 05 게스트 저장 시트(백업 확인 상태) 압축 — '마지막 백업' 줄 0 · '파일이 없으면 다시 저장' 링크 0 · 백업 파일 저장됨 1 · 다시 저장 주 버튼 1('1/2 백업 파일 다시 저장')",
    Boolean(sheet) && sheet.confirmed === true && sheet.last === false && sheet.again === false && sheet.confirmCount === 1 && /1\/2\s*백업 파일 다시 저장/.test(sheet.backupText ?? ''),
    sheet ? `confirmed=${sheet.confirmed} last=${sheet.last} again=${sheet.again} confirmCount=${sheet.confirmCount} backup="${sheet.backupText}"` : '시트 없음');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* 버전 */
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
  await p.waitForTimeout(350);
  await shot(p, '06-me-version');
  rec(`⑥-3 06 마이 버전 — ${LABEL}`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ④ 05 페이월 기본 모달(접힘 → 펼침 → 견본) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1500);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim() }; };
    const dr = dialog?.getBoundingClientRect();
    const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
    let betaVisible = null;
    if (dialog) { const clone = dialog.cloneNode(true); clone.querySelectorAll('details:not([open])').forEach((d) => d.remove()); betaVisible = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length; }
    return {
      dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height) } : null, visTextLen: visText.length, betaVisible,
      money: (visText.match(/3,900원/g) ?? []).length,
      details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim() })),
      baseline: box('pro-free-baseline'), free: box('pro-pass-free-box'), basis: box('pro-free-basis'), paid: box('pro-pass-paid-box'), report: box('pro-sample-report'), offline: box('pro-sample-offline'),
      vs: box('pro-vs-alt'),
      vsVisible: (() => { const el = document.querySelector('[data-testid="pro-vs-alt"]'); return el ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null; })(),
      vsText: (document.querySelector('[data-testid="pro-vs-alt"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      ctaAfter: Boolean(document.querySelector('[data-testid="pro-cta-after"]')), iphoneHint: Boolean(document.querySelector('[data-testid="pro-iphone-webapp-hint"]')),
      /* v23.151 ② — 5번째 홀수 칸(포토북) 가운데 정렬 확인 */
      cells: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const row = li.classList.contains('h-6') ? li : li.querySelector(':scope > span'); return { h: Math.round(li.getBoundingClientRect().height), jc: row ? getComputedStyle(row).justifyContent : null }; }),
      liCount: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const P = await readPay();
    await shot(p, w === 390 ? '05-paywall-boundary' : '05b-paywall-360-top');
    rec(
      `④-${w} 05 페이월 기본(접힘) — h ≤ ${w === 390 ? 510 : 526}(${P.dialog?.h}) · 가시 글자 < 400자(${P.visTextLen}자) · 접이식 1개 닫힘 · 가치 한 줄(pro-vs-alt) 기본 화면 복원 · 중복 베타 고지 0 · 격자 5칸 24px · 계속 무료 ≤ 22px · 베타 1 · 3,900원 1 · 넘침 0`,
      Boolean(P.dialog) && (P.dialog?.h ?? 999) <= (w === 390 ? 510 : 526) && P.visTextLen < 400 && P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false && /견본 · 무료 비교 · 이용 안내/.test(P.details[0]?.summary ?? '') &&
        P.cells.length === 5 && P.cells.every((c) => c.h === 24) && P.cells.slice(0, 4).every((c) => c.jc === 'space-between') && P.cells[4]?.jc === 'center' &&
        P.vsVisible === true && P.vsText === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && P.ctaAfter === false && P.iphoneHint === false && (P.free?.h ?? 99) <= 22 && P.betaVisible === 1 && P.money === 1 && P.scrollW <= w,
      P.dialog ? `dlg h=${P.dialog.h} 글자 ${P.visTextLen}자 details=${P.details.map((d) => `${d.id.replace('pro-', '')}:${d.open ? 'open' : 'closed'}:${d.summary.slice(0, 24)}`).join(',')} 칸 ${P.cells.map((c) => c.h + '/' + c.jc).join(' ')} vsVisible=${P.vsVisible} vs="${(P.vsText ?? '').slice(0, 20)}" ctaAfter=${P.ctaAfter} iphone=${P.iphoneHint} 무료줄 ${P.free?.h} 베타 ${P.betaVisible} 3,900원 ${P.money} scrollW=${P.scrollW}` : '페이월 없음',
    );
  }
  for (const w of [390, 360]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 800 });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const Q = await p.evaluate(() => {
      const q = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), display: cs.display }; };
      const dot = (id) => { const el = document.querySelector(`[data-testid="${id}"] span`); return el ? getComputedStyle(el).display : null; };
      return { chip: q('pro-cta-beta-chip'), note: q('pro-beta-note'), row: q('pro-cta-note-row'), base: q('pro-free-baseline'), now: q('pro-status-now'), launch: q('pro-status-launch'), dotNow: dot('pro-status-now'), dotLaunch: dot('pro-status-launch'), scrollW: document.documentElement.scrollWidth };
    });
    const pl = (Q.now?.l ?? 0) - (Q.base?.l ?? 0), pr = (Q.base?.r ?? 0) - (Q.launch?.r ?? 0);
    rec(`④-b-${w} 05 페이월 CTA 칩 '실결제·자동 전환 없음' + 노트 '누르면 바로 켜져요' 한 줄(행 h ${Q.row?.h}) · ${w === 360 ? '360 상태 띠 점 숨김 · 좌우 여백 ' + pl + '/' + pr + 'px (≥14)' : '390 상태 띠 점 보임'} · 넘침 0`,
      Q.chip?.text === '실결제·자동 전환 없음' && Q.note?.text === '누르면 바로 켜져요' && (Q.row?.h ?? 99) <= 24 && Q.scrollW <= w &&
        (w === 360 ? Q.dotNow === 'none' && Q.dotLaunch === 'none' && pl >= 14 && pr >= 14 : Q.dotNow !== 'none' && Q.dotLaunch !== 'none'),
      `chip "${Q.chip?.text}" ${Q.chip?.w}px · note "${Q.note?.text}" · row ${Q.row?.h}px · dot ${Q.dotNow}/${Q.dotLaunch} · pad ${pl}/${pr} · scrollW=${Q.scrollW}`);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  const PO = await readPay();
  await shot(p, '05b-paywall-example');
  rec(
    "④-390 펼침(pro-terms-accordion 한 줄 · v23.163 ② 계약 갱신) — 가치 한 줄은 접이식 밖 기본 화면 그대로(위) · 접이식 안: 견본 버튼 2개 → 기준 문단 '위 표' → 마지막 날 정산 → 약관 12불릿 · 넘침 0",
    PO.details.length === 1 && PO.details[0]?.open === true && PO.vsVisible === true && PO.vs?.text === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && (PO.vs?.t ?? 0) < (PO.report?.t ?? 0) && PO.basis?.text === '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' && /마지막 날 정산/.test(PO.paid?.text ?? '') && /정산 리포트/.test(PO.report?.text ?? '') && /오프라인 팩/.test(PO.offline?.text ?? '') && PO.liCount === 12 && PO.scrollW <= 390,
    `open=${PO.details[0]?.open} vsVisible=${PO.vsVisible} vs "${(PO.vs?.text ?? '').slice(0, 24)}" basis "${(PO.basis?.text ?? '').slice(0, 36)}" · paid "${(PO.paid?.text ?? '').slice(0, 30)}" · report ${PO.report?.w}×${PO.report?.h} · offline ${PO.offline?.w}×${PO.offline?.h} · li ${PO.liCount}`,
  );
  /* 견본 리포트 */
  await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
  await p.waitForTimeout(350);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const sample = await p.evaluate(() => ({ sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), page: Boolean(document.querySelector('[data-testid="sample-report-page"]')), badge: Boolean(document.querySelector('[data-testid="sample-preview-badge"]')), text: (document.querySelector('[data-testid="sample-report-page"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 60) }));
  await shot(p, '05c-sample-report');
  rec('④ 05c-sample-report — 견본 버튼 → 샘플 리포트 시트 · 예시 배지 · 본문', sample.sheet && sample.page && sample.badge, `sheet=${sample.sheet} page=${sample.page} badge=${sample.badge} "${sample.text}"`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑧ pageerror 0 */
  rec('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑨ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑨ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, cleanup, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.163 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
