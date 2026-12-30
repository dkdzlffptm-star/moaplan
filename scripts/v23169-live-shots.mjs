/**
 * v23.169 라이브 검사 (모아플랜 디자인·UI 개편 36탄 — 04d 복원 완료 전환 + 날짜 타일 · 06a 배너 중복 주 버튼 제거 · 길찾기/장소 용어 · 03-map-multi 750m · 06b 점선 비활성 + 입력칸 단일 테두리 + 06 로그아웃 문구 — 무료·웹).
 *   ① 번들·SW 버전(Vercel · Pages) — 0.8.169 / v23.169 / moaplan-v23.169
 *   ② 00-home — 게스트 홈 · 목적 한 줄 · 샘플 일정 카드 · 넘침 0
 *   ③ 05h 해외 상세(새 오사카 일정 · 랜드마크 1탭 직후) — TravelBar 한 줄 슬림 띠 · 헤더 여행 모드 지구본(lucide-earth · tint · 색) · 03-map-basic 캡처
 *   ③-d 오사카 예시(다구간 · 긴 제목) — 헤더 h1 text-balance 2줄 외톨이 0(390·360) · 지도 카드 제목 81/81 말줄임 0 · 03-map-multi-390/360 캡처 · 구간 ≥ 1
 *   ④ 05 페이월 — 접힘 390/360(화살표 → 통일 · '↑' 0 · 칸 넘침 0 · 509px · 글자 < 400) · 펼침(약관 12건 마침표 · 12번 베타 체험 문맥 문장 · 12사실) · 견본 리포트 캡처
 *   ⑤ 04b 홈 게스트 백업 띠 다음 행동(백업 파일 저장 전 '백업 파일 저장' → 확인 후 '로그인 · 복원') · 홈 하단 '백업 파일 저장'
 *   ⑥ 06a 마이 상단(실서버) — 1→2→3 세로 흐름: ① 저장(브랜드) → ② Google(G 4색 SVG) + 카카오(노랑) → ③ 복원(brand-50) · 44px · 카드 bottom ≤ 844
 *      05 게스트 저장 시트(실서버) — 경로 줄 1/2·2/2 통일 · Google G 아이콘 · h ≤ 743 · 06 마이 버전 캡처
 *   ⑦ pageerror 0 · ⑨ 게스트 정리 delete_my_account 204
 *   npm run v23169-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23169-live');
const SRC = path.join(OUT, 'raw');
mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true });
const ONE = path.join(ROOT, 'qa-results', 'v23169-live-1x');
mkdirSync(ONE, { recursive: true });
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
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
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
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};

const readTitle = () => {
  const h1 = document.querySelector('header h1');
  if (!h1) return null;
  const lines = [];
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  let node;
  let cur = { text: '', top: null };
  while ((node = walker.nextNode())) {
    for (let i = 0; i < node.textContent.length; i += 1) {
      const r = document.createRange();
      r.setStart(node, i); r.setEnd(node, i + 1);
      const rect = r.getBoundingClientRect();
      if (!rect.height) continue;
      const top = Math.round(rect.top);
      if (cur.top === null || Math.abs(top - cur.top) > 3) { if (cur.text) lines.push(cur.text.trim()); cur = { text: '', top }; }
      cur.text += node.textContent[i];
    }
  }
  if (cur.text) lines.push(cur.text.trim());
  return { text: h1.innerText, lines, cw: h1.clientWidth, sw: h1.scrollWidth, h: Math.round(h1.getBoundingClientRect().height), ws: getComputedStyle(h1).textWrap };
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
  const home = await p.evaluate(() => {
    const chev = (el) => (el ? [...el.querySelectorAll('svg')].filter((s) => /chevron-right/.test(String(s.getAttribute('class') ?? ''))).length : null);
    const hero = document.querySelector('[data-testid="home-hero"]');
    const tg = document.querySelector('[data-testid="home-example-toggle"]');
    return {
      purpose: (document.querySelector('[data-testid="home-purpose"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      cards: document.querySelectorAll('[data-testid="plan-card"]').length,
      heroChev: chev(hero), cardChev: chev(document.querySelector('[data-testid="plan-card"]')),
      toggle: (tg?.innerText ?? '').replace(/\s+/g, ' ').trim(), stats: (document.querySelector('[data-testid="home-stats"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      statMode: document.querySelector('[data-testid="home-stats"]')?.getAttribute('data-mode') ?? null,
      /* v23.169 ① — 필터 탭: 숫자=내 일정(data-own), 예시는 아래 줄(data-sample)에 따로. */
      filters: [...document.querySelectorAll('.seg button')].map((b) => ({ text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), own: b.getAttribute('data-own'), sample: b.getAttribute('data-sample'), cw: b.clientWidth, sw: b.scrollWidth, aria: b.getAttribute('aria-label') ?? '' })),
      tiles: [...document.querySelectorAll('[data-testid="plan-date-tile"]')].map((t) => (t.innerText ?? '').replace(/\s+/g, ' ').trim()),
      emojiCal: (document.body.innerText ?? '').includes('📅'),
      placeCount: (document.body.innerText ?? '').match(/장소 \d+곳/g)?.length ?? 0,
      oldItemCount: /항목 \d+개/.test(document.body.innerText ?? ''),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '00-home');
  rec('②-0 00-home 용어·날짜 타일 — 카드 항목 수는 \'장소 N곳\'(옛 \'항목 N개\' 0) · 화면에 📅 0 · 라이브 예시 이모지(🍜·🌧️)는 그대로 · 📅→날짜 타일은 하루 일정에서 v23168-check ③ · 04d 로 검증 · 넘침 0',
    home.emojiCal === false && home.placeCount >= 1 && home.oldItemCount === false && home.scrollW <= 390 && home.tiles.every((t) => /^\d+월 \d+$/.test(t)),
    `tiles=${JSON.stringify(home.tiles)} emojiCal=${home.emojiCal} placeCount=${home.placeCount} oldItem=${home.oldItemCount} scrollW=${home.scrollW}`);
  rec('② 00-home(예시만 있는 첫 방문) — 목적 한 줄 · 샘플 일정 카드 ≥ 1 · 히어로 > 화살표 1 · 예시 토글 \'예시 일정 접기\' · 통계 \'예시 일정 2개\'(data-mode=sample) · 필터 탭 숫자=내 일정(전체 0 · 모임·당일 0 · 여행 0) + 아래 줄 예시 2/1/1개 · 넘침 0',
    /장소 투표 · 지도 · N빵 정산/.test(home.purpose) && home.cards >= 1 && home.heroChev === 1 && home.cardChev === 1 && /^예시 일정 접기$/.test(home.toggle) && home.statMode === 'sample' && /^예시 일정 2개$/.test(home.stats) &&
      home.filters.length === 3 && home.filters.every((f) => f.own === '0' && f.cw === f.sw) && home.filters.map((f) => f.sample).join(',') === '2,1,1' && /^전체 0\s*예시 2개$/.test(home.filters[0].text) && /^모임·당일 0\s*예시 1개$/.test(home.filters[1].text) && /^여행 0\s*예시 1개$/.test(home.filters[2].text) && /전체 — 내 일정 0개, 예시 2개/.test(home.filters[0].aria) && home.scrollW <= 390,
    `purpose="${home.purpose.slice(0, 40)}" cards=${home.cards} heroChev=${home.heroChev} cardChev=${home.cardChev} toggle="${home.toggle}" stats="${home.stats}" mode=${home.statMode} · filters=${home.filters.map((f) => `${f.text}[own=${f.own},sample=${f.sample},${f.cw}/${f.sw}]`).join(' | ')} · scrollW=${home.scrollW}`);

  /* ③ 05h 해외 상세(새 빈 일정 → 추천 랜드마크 1탭 직후) */
  const LONG_TITLE = '오사카 2박 3일 먹방 & 감성 여행';
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); }
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    /* 긴 제목(2줄 외톨이 줄바꿈 검증용) — v23.169 ③ text-balance 확인 */
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill(LONG_TITLE).catch(() => undefined); await p.waitForTimeout(250); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1200);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (let i = 0; i < 30; i += 1) {
    if (await p.getByTestId('timeline-add-first').count()) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(500);
  /* v23.169 ⑤ — 03d 는 05h(랜드마크 1탭 뒤)와 다른 화면으로 따로 촬영: 새 일정 직후(장소 0곳 · Day 1/2/3 탭) 긴 제목 헤더. */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, '03d-multi-title-390');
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
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const icon = travel?.querySelector('[data-testid="plan-travel-icon"]');
    const swi = travel?.querySelector('[role="switch"]');
    const w = (el) => (el ? Math.round(el.getBoundingClientRect().width) : null);
    return {
      header: bx('header'), tbar: bx('[data-testid="travelbar"]'), compact: tbarEl?.getAttribute('data-compact') ?? null,
      rowH: tbr ? Math.round(tbr.getBoundingClientRect().height) : null,
      hasTime: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="plan-local-time"]')),
      hasRate: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="travelbar-rate"]')),
      banner: bx('[data-testid="landmark-next-action"]'),
      item: item ? { t: Math.round(item.getBoundingClientRect().top) } : null,
      map: map ? { t: Math.round(map.getBoundingClientRect().top) } : null,
      title: (() => { const t = document.querySelector('[data-testid="route-map-title"]'); return t ? { text: t.innerText, cw: t.clientWidth, sw: t.scrollWidth } : null; })(),
      stat: (() => { const st = document.querySelector('[data-testid="route-map-stat"]'); return st ? { text: st.innerText.trim(), aria: st.getAttribute('aria-label') } : null; })(),
      hint: (() => { const el = document.querySelector('[data-testid="map-immersive-hint"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { tag: el.tagName, text: (el.innerText ?? '').trim(), h: Math.round(r.height), r: Math.round(r.right), bg: getComputedStyle(el).backgroundColor }; })(),
      imm: (() => { const el = document.querySelector('[data-testid="map-immersive"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), aria: el.getAttribute('aria-label') }; })(),
      label: (() => { const el = document.querySelector('[data-testid="map-immersive-label"]'); return el ? (el.innerText ?? '').trim() : null; })(),
      barButtons: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); return bar ? [...bar.querySelectorAll('button')].map((b) => b.getAttribute('data-testid') ?? (b.getAttribute('aria-label') ?? '')) : []; })(),
      dock: (() => { const el = document.querySelector('[data-testid="map-note-detail"]'); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      ext: (() => { const el = document.querySelector('[data-testid="map-external-directions"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const svg = el.querySelector('svg'); return { text: (el.innerText ?? '').trim(), h: Math.round(r.height), bg: cs.backgroundColor, single: el.getAttribute('data-single'), overseas: el.getAttribute('data-overseas'), aria: el.getAttribute('aria-label') ?? '', icon: svg ? String(svg.getAttribute('class') ?? '') : null }; })(),
      head: travel ? { liveW: w(live), travelW: w(travel), travelH: Math.round(travel.getBoundingClientRect().height), travelRadius: getComputedStyle(travel).borderRadius, divider: (() => { const el = document.querySelector('[data-testid="plan-controls-divider"]'); if (!el) return false; const r = el.getBoundingClientRect(); return Math.round(r.width) === 1 && Math.round(r.height) === 16; })(), destW: w(dest), on: travel.getAttribute('data-on'), bg: getComputedStyle(travel).backgroundColor, icon: icon ? String(icon.getAttribute('class') ?? '') : null, iconTag: icon ? icon.tagName : null, iconText: icon ? (icon.innerText ?? '').trim() : null, iconColor: icon ? getComputedStyle(icon).color : null, swAria: swi?.getAttribute('aria-label') ?? null, swChecked: swi?.getAttribute('aria-checked') ?? null } : null,
      /* v23.169 ② — 슬림 띠 '현재' 표기 + 지도 좌상단 해외 안내 칩 지구본 */
      rowText: (tbr?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      weatherText: (() => { const el = document.querySelector('[data-testid="travelbar-weather-text"]'); if (!el) return null; const cs = getComputedStyle(el); return { display: cs.display, cw: el.clientWidth, sw: el.scrollWidth, text: (el.innerText ?? '').trim() }; })(),
      nowLabel: (() => { const el = document.querySelector('[data-testid="travelbar-weather-now"]'); return el ? { text: (el.innerText ?? '').trim(), fs: getComputedStyle(el).fontSize, color: getComputedStyle(el).color } : null; })(),
      notice: (() => { const el = document.querySelector('[data-testid="map-auto-notice"]'); if (!el) return null; const svg = el.querySelector('svg'); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), icon: svg ? String(svg.getAttribute('class') ?? '') : null, w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) }; })(),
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
      `③-${w} 05h 해외 상세(랜드마크 1탭 직후) — TravelBar 한 줄 슬림 띠(data-compact=1 · h ≤ 40) · 헤더 98~120(긴 제목 2줄 포함 · 1줄이면 98~106) · 첫 장소 카드 top ≤ 290 · 지도 카드 top ≤ 560 · 배너 · 넘침 0`,
      F.compact === '1' && (F.tbar?.h ?? 999) <= 40 && F.hasTime && F.hasRate && (F.rowH ?? 999) <= 28 && (F.header?.h ?? 0) >= 98 && (F.header?.h ?? 0) <= 120 && Boolean(F.banner) && (F.item?.t ?? 9999) <= 290 && (F.map?.t ?? 9999) <= 560 && F.scrollW <= w,
      `header ${F.header?.h} · tbar ${F.tbar?.h} compact=${F.compact} row=${F.rowH} · banner ${F.banner?.h} · first ${F.item?.t} · map ${F.map?.t} · scrollW=${F.scrollW}`,
    );
    const wantStat = '지도에 1곳'; /* v23.169 ① — 360px 에서도 머리말(지도에 / 총 )을 숨기지 않는다 */
    rec(
      `③-${w} 지도 카드 제목 말줄임 0 + 수치('${wantStat}' · aria '지도에 1곳') — 제목 clientWidth = scrollWidth(${F.title?.cw}/${F.title?.sw}) · 'Day 1 동선 지도'`,
      F.title?.text === 'Day 1 동선 지도' && F.title?.cw === F.title?.sw && F.stat?.text === wantStat && F.stat?.aria === '지도에 1곳' && F.scrollW <= w,
      `title cw/sw ${F.title?.cw}/${F.title?.sw} · stat "${F.stat?.text}" aria "${F.stat?.aria}"`,
    );
    rec(
      `③-${w} 지도 컨트롤 줄 — 1회 힌트 SPAN 라벨 · ⤢ 버튼 32×32 하나(aria '지도 크게 보기') · 힌트 오른끝 = 버튼 왼끝 − 8(±2) · 버튼 2개`,
      F.hint?.tag === 'SPAN' && F.hint?.text === '지도 크게 보기' && (F.hint?.h ?? 99) <= 20 && F.hint?.bg === 'rgba(0, 0, 0, 0)' &&
        F.imm?.w === 32 && F.imm?.h === 32 && F.imm?.aria === '지도 크게 보기' && Math.abs((F.imm?.l ?? 0) - 8 - (F.hint?.r ?? 0)) <= 2 && F.label === null &&
        (F.barButtons ?? []).filter((b) => /map-immersive$/.test(b)).length === 1 && (F.barButtons ?? []).length === 2,
      F.hint ? `hint <${F.hint.tag}> "${F.hint.text}" ${F.hint.h}px r=${F.hint.r} · imm ${F.imm?.w}×${F.imm?.h}@${F.imm?.l} · buttons=[${(F.barButtons ?? []).join(', ')}]` : '힌트 없음',
    );
    rec(
      `③-b-${w} 지도 1곳 도크 분기 — '구간 길찾기는 2곳부터' · 알약 '구글맵에서 보기'(data-single=true · 36px · 흰 바탕 · ArrowUpRight ↗)`,
      F.dock === '구간 길찾기는 2곳부터' && F.ext?.text === '구글맵에서 보기' && F.ext?.h === 36 && F.ext?.bg === 'rgb(255, 255, 255)' && F.ext?.single === 'true' && F.ext?.overseas === 'true' && /lucide-arrow-up-right/.test(F.ext?.icon ?? '') && /구글맵에서 이 장소 열기/.test(F.ext?.aria ?? '') && F.scrollW <= w,
      `dock "${F.dock}" · ext "${F.ext?.text}" ${F.ext?.h}px bg=${F.ext?.bg} single=${F.ext?.single} icon="${F.ext?.icon}"`,
    );
    rec(
      `③-c-${w} 05h 헤더 · 여행 모드 토글 '여행' 라벨(10px bold · min-w 70) · 켜짐 tint rgb(238,245,255) · 색 rgb(22,85,186) · switch aria 여행 모드 checked=true · 70×32 · 둥근 사각(11px) · 위치 공유와 세로 구분선(1×16) · 목적지 ≥ ${w === 390 ? 240 : 180} · 넘침 0`,
      Boolean(F.head) && F.head?.on === 'true' && F.head?.bg === 'rgb(238, 245, 255)' && F.head?.iconColor === 'rgb(22, 85, 186)' && F.head?.iconTag === 'SPAN' && F.head?.iconText === '여행' && /text-\[10px\] font-bold/.test(F.head?.icon ?? '') && F.head?.swAria === '여행 모드' && F.head?.swChecked === 'true' && F.head?.travelW === 70 && F.head?.travelH === 32 && F.head?.liveW === 55 && F.head?.divider === true && F.head?.travelRadius === '11px' && (F.head?.destW ?? 0) >= (w === 390 ? 240 : 180) && F.scrollW <= w,
      F.head ? `travel ${F.head.travelW}×${F.head.travelH} r=${F.head.travelRadius} div=${F.head.divider} on=${F.head.on} bg=${F.head.bg} icon="${F.head.icon}" color=${F.head.iconColor} sw=${F.head.swAria}/${F.head.swChecked} · live ${F.head.liveW} · dest ${F.head.destW} · scrollW=${F.scrollW}` : '여행 토글 없음',
    );
    rec(
      `③-n-${w} 05h 슬림 띠 '현재' 표기(360 숨김·390 전문) + 지도 좌상단 해외 안내 칩 지구본(lucide-earth · plane 아님) — row '${F.rowText}' · '현재' ${F.nowLabel?.fs}/${F.nowLabel?.color} · 칩 ${F.notice?.w}×${F.notice?.h} · 넘침 0`,
      F.nowLabel?.text === '현재' && F.nowLabel?.fs === '12px' && F.nowLabel?.color === 'rgb(95, 107, 122)' && /현재/.test(F.rowText || '') && /°/.test(F.rowText || '') &&
        (w === 360 ? F.weatherText?.display === 'none' && !/대체로/.test(F.rowText || '') : F.weatherText?.display !== 'none' && F.weatherText?.cw === F.weatherText?.sw && (F.weatherText?.text ?? '').length > 0 && (F.rowText || '').includes(F.weatherText?.text ?? '')) &&
        Boolean(F.notice) && /lucide-earth/.test(F.notice?.icon ?? '') && !/plane/.test(F.notice?.icon ?? '') && /해외 일정/.test(F.notice?.text ?? '') && F.scrollW <= w,
      F.nowLabel ? `row "${F.rowText}" · wtext=${JSON.stringify(F.weatherText)} · now ${F.nowLabel.text} ${F.nowLabel.fs}/${F.nowLabel.color} · notice icon="${F.notice?.icon}" ${F.notice?.w}×${F.notice?.h} "${F.notice?.text}" · scrollW=${F.scrollW}` : '현재 표기 없음',
    );
  }

  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  /* ③-e 새 일정 긴 제목 — h1 text-balance 2줄 외톨이 0 (390·360) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const T = await p.evaluate(readTitle);
    rec(
      `③-e-${w} 새 일정 긴 제목('오사카 2박 3일 먹방 & 감성 여행') — text-balance 2줄 [${T?.lines.join(' / ')}] · '여행' 외톨이 0 · cw=sw(${T?.cw}/${T?.sw}) · 넘침 0`,
      Boolean(T) && T?.text === LONG_TITLE && T?.lines.length === 2 && T?.lines[1] !== '여행' && (T?.lines[1] ?? '').split(/\s+/).length >= 2 && T?.cw === T?.sw && T?.ws === 'balance',
      T ? `lines [${T.lines.join(' | ')}] wrap=${T.ws} cw/sw=${T.cw}/${T.sw} h=${T.h}` : '제목 없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  /* ⑦ 03-map-basic — 타임라인 지도 카드 스크롤 캡처 */
  {
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
    await p.waitForTimeout(900);
    const M = await p.evaluate(() => {
      const sc = document.querySelector('[data-map-scope]');
      const r = sc?.getBoundingClientRect();
      const ext = document.querySelector('[data-testid="map-external-directions"]');
      const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
      return {
        scope: Boolean(sc), h: r ? Math.round(r.height) : null,
        active: sc?.getAttribute('data-map-active') ?? null,
        googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length, extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
        appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length, extH: ext ? Math.round(ext.getBoundingClientRect().height) : null, extText: ext ? (ext.innerText ?? '').trim() : '',
        extSingle: ext ? ext.getAttribute('data-single') : null, dockText: (document.querySelector('[data-testid="map-note-detail"]')?.innerText ?? '').trim(),
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '03-map-basic');
    rec("⑦ 03-map-basic — 지도 카드 스크롤 캡처(오사카 1곳) · 1곳 분기: 도크 '구간 길찾기는 2곳부터' · 보조 알약 '구글맵에서 보기'(data-single=true · 36px · 흰 바탕) · 카드 ≤ 515 · 넘침 0",
      M.scope && (M.h ?? 0) > 150 && M.googleCount === 0 && M.extCount === 1 && M.appsCount === 0 && M.extH === 36 && M.extText === '구글맵에서 보기' && M.extSingle === 'true' && M.dockText === '구간 길찾기는 2곳부터' && (M.cardH ?? 999) <= 515 && M.scrollW <= 390,
      `scope=${M.scope} h=${M.h} active=${M.active} google=${M.googleCount} ext=${M.extCount} apps=${M.appsCount} extH=${M.extH} ext="${M.extText}" single=${M.extSingle} dock="${M.dockText}" cardH=${M.cardH} scrollW=${M.scrollW}`);
  }

  /* ③-d 오사카 예시(다구간 · 긴 제목) — h1 text-balance 외톨이 0 · 지도 카드 제목 81/81 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  /* 라이브 예시 일정 카드('예시' 배지) — 내 일정이 생기면 예시 묶음이 접히므로 펼친 뒤 고른다 */
  {
    const exToggle = p.getByTestId('home-example-toggle').first();
    if (await exToggle.count()) {
      const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
      if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
    }
    const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
    const cnt = await exCards.count();
    let picked = false;
    for (let i = 0; i < cnt; i += 1) {
      const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
      if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); picked = true; break; }
    }
    if (!picked) {
      const sample = p.getByRole('button', { name: /오사카 2박 3일/ }).last();
      if (await sample.count()) await sample.click().catch(() => undefined);
    }
    await p.waitForTimeout(2500);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const T = await p.evaluate(readTitle);
    if (w === 390) await shot(p, '03d-sample-title-390');
    rec(
      `③-d-${w} 오사카 예시 헤더 제목 — text-balance 외톨이 0 [${T?.lines.join(' / ')}] · cw=sw(${T?.cw}/${T?.sw}) · 넘침 0`,
      Boolean(T) && /^오사카 2박 3일/.test(T?.text ?? '') && T?.lines.length >= 1 && T?.lines.length <= 2 && (T?.lines.length === 1 || (T?.lines[1] !== '여행' && (T?.lines[1] ?? '').split(/\s+/).length >= 2)) && T?.cw === T?.sw && T?.ws === 'balance',
      T ? `lines [${T.lines.join(' | ')}] wrap=${T.ws} cw/sw=${T.cw}/${T.sw} h=${T.h}` : '제목 없음',
    );
  }
  /* 지도 탭 다구간 카드 */
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const MM = await p.evaluate(() => {
      const title = document.querySelector('[data-testid="route-map-title"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
      const hintBtn = document.querySelector('[data-testid="route-map-segments-hint"]');
      const wrap = document.querySelector('[data-testid="route-map-segments"]');
      const wr = wrap?.getBoundingClientRect();
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => {
        const r = a.getBoundingClientRect();
        const mn = a.querySelector('[data-testid="route-map-seg-main"]');
        const sb = a.querySelector('[data-testid="route-map-seg-sub"]');
        return { main: (mn?.innerText ?? '').trim(), sub: (sb?.innerText ?? '').trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), aria: a.getAttribute('aria-label') ?? '' };
      });
      const numM = (s) => { const m = s.match(/(\d+)m/); return m ? Number(m[1]) : NaN; };
      const statM = (() => { const m = (stat?.innerText ?? '').match(/직선 약 (\d+)m/); return m ? Number(m[1]) : null; })();
      const chipSum = chips.reduce((n, c) => n + numM(c.main), 0);
      return {
        title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth } : null,
        stat: stat ? { text: stat.innerText.trim(), aria: stat.getAttribute('aria-label') ?? '' } : null,
        statM, chipSum,
        segs: document.querySelectorAll('[data-testid="route-map-seg"]').length, scrollW: document.documentElement.scrollWidth,
        chips, wrap: wrap ? { cw: wrap.clientWidth, sw: wrap.scrollWidth, more: wrap.getAttribute('data-seg-more'), l: Math.round(wr.left), r: Math.round(wr.right) } : null, hint: Boolean(hintBtn),
        fade: fade ? { w: Math.round(fade.getBoundingClientRect().width), visible: fade.getAttribute('data-visible'), opacity: getComputedStyle(fade).opacity, l: Math.round(fade.getBoundingClientRect().left) } : null,
        hintRight: hintBtn ? Math.round(hintBtn.getBoundingClientRect().right) : null,
      };
    });
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(600);
    await shot(p, w === 390 ? '03-map-multi-390' : '03-map-multi-360');
    rec(
      `③-d-m${w} 다구간 지도 카드 — 제목 'Day 1 동선 지도' 말줄임 0(cw=sw ${MM.title?.cw}/${MM.title?.sw} · 81/81) · 수치 '${MM.stat?.text}'(aria '${MM.stat?.aria}') · 구간 ${MM.segs} ≥ 1 · 페이드 w-16(64) · 넘침 0`,
      MM.title?.text === 'Day 1 동선 지도' && MM.title?.cw === 81 && MM.title?.sw === 81 && /^직선 약 \d+(\.\d+)?(km|m)$/.test(MM.stat?.aria ?? '') && MM.segs >= 1 && MM.fade?.w === 64 && (MM.segs <= 1 || MM.fade?.visible === 'true' || MM.fade?.visible === 'false') && MM.scrollW <= w,
      `title cw/sw ${MM.title?.cw}/${MM.title?.sw} · stat "${MM.stat?.text}" aria "${MM.stat?.aria}" · segs ${MM.segs} · fade=${JSON.stringify(MM.fade)} hintRight=${MM.hintRight} · scrollW=${MM.scrollW}`,
    );

    /* v23.169 ③ — 구간 칩 두 줄('직선 약 450m' / '도보 약 7~8분') · 360 에서 두 칩 모두 힌트·페이드에 가리지 않음 */
    rec(
      `③-d-c${w} 구간 칩 두 줄 — '1→2 직선 약 450m' / '도보 약 7~8분' · '2→3 직선 약 300m' / '도보 약 5~6분' · 한정어 '직선' 복원 · h ≤ 40 · ${w === 360 ? '360 두 칩 모두 완전 노출(segMore false · 페이드 0 · 힌트 0 · 둘째 칩 오른끝 ≤ 칸 오른끝)' : '390 두 칩 완전 노출'} · 넘침 0`,
      MM.chips.length === 2 && MM.chips[0]?.main === '1→2 직선 약 450m' && MM.chips[0]?.sub === '도보 약 7~8분' && MM.chips[1]?.main === '2→3 직선 약 300m' && MM.chips[1]?.sub === '도보 약 5~6분' &&
        MM.chips.every((c) => /추정/.test(c.aria) && c.h <= 40) && MM.chips[1].r <= (MM.wrap?.r ?? 0) - 8 && MM.wrap?.more === 'false' && MM.fade?.visible === 'false' && MM.hint === false && MM.scrollW <= w,
      MM.chips ? `chips=${MM.chips.map((c) => `[${c.main} / ${c.sub} L${c.l}~R${c.r} h${c.h}]`).join(' ')} · wrap ${JSON.stringify(MM.wrap)} · fade=${JSON.stringify(MM.fade)} hint=${MM.hint} · scrollW=${MM.scrollW}` : '칩 없음',
    );
    rec(
      `③-d-s${w} 합계↔구간 합 일치 — 상단 '${MM.stat?.text}'(${MM.statM}m) = 구간 칩 합 ${MM.chipSum}m (10m 단위 반올림 · '약' 표기 유지) · 넘침 0`,
      MM.stat?.text === '직선 약 750m' && MM.statM === 750 && MM.chipSum === 750 && MM.statM === MM.chipSum && /^직선 약 \d+(\.\d+)?(km|m)$/.test(MM.stat?.aria ?? '') && MM.scrollW <= w,
      `stat "${MM.stat?.text}" aria "${MM.stat?.aria}" statM=${MM.statM} chipSum=${MM.chipSum} chips=${JSON.stringify(MM.chips.map((c) => c.main))} scrollW=${MM.scrollW}`,
    );
  }

  /* ⑤ 04b 홈 — 내 일정 생긴 게스트: 백업 띠 다음 행동 (390×844로 복귀) */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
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
      barRole: document.querySelector('[data-testid="home-guest-backup-bar"]')?.getAttribute('role') ?? null, barAria: document.querySelector('[data-testid="home-guest-backup-bar"]')?.getAttribute('aria-label') ?? null, barHidden: document.querySelector('[data-testid="home-guest-backup-bar"]')?.getAttribute('aria-hidden') ?? null,
      dots: [...(document.querySelector('[data-testid="home-guest-backup-bar"]')?.querySelectorAll('[data-seg]') ?? [])].map((d) => ({ seg: d.getAttribute('data-seg'), bg: getComputedStyle(d).backgroundColor, w: Math.round(d.getBoundingClientRect().width), h: Math.round(d.getBoundingClientRect().height) })),
      heroSub: (() => { const sub = document.querySelector('[data-testid="home-hero-sub"]'); const dest = document.querySelector('[data-testid="home-hero-destination"]'); if (!sub) return null; const sr = sub.getBoundingClientRect(); return { text: (sub.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(sr.height), dest: (dest?.innerText ?? '').trim(), destCw: dest?.clientWidth ?? null, destSw: dest?.scrollWidth ?? null }; })(),
    } : null;
  });
  let nudge = await readNudge();
  if (!nudge) { await p.waitForTimeout(1200); nudge = await readNudge(); }
  await shot(p, '04b-home-density');
  rec("⑤-1 04b 홈 게스트 백업 띠(내 일정 있음) — 백업 파일 저장 전: 상태 '백업 파일 저장 전' · CTA '백업 파일 저장' · data-next=backup · 진행 점 6px 3개(1=지금 브랜드 rgb(23,95,214) · 2·3=남음 rgb(154,165,179)) · hero 부제 목적지 잘림 0 · aria 3단계 유지 · 넘침 0",
    Boolean(nudge) && nudge.variant === 'full' && nudge.status === '백업 파일 저장 전' && nudge.cta === '백업 파일 저장' && nudge.next === 'backup' && /1 백업 파일 저장 → 2 로그인 → 3 복원/.test(nudge.aria ?? '') && nudge.scrollW <= 390 &&
      nudge.dots.length === 3 && nudge.dots.every((d) => d.w === 6 && d.h === 6) && nudge.dots[0].bg === 'rgb(23, 95, 214)' && nudge.dots[1].bg === 'rgb(154, 165, 179)' && nudge.dots[2].bg === 'rgb(154, 165, 179)' &&
      nudge.barRole === 'img' && nudge.barAria === '진행 3단계 중 1 백업 파일 저장 차례 · 2 로그인 · 3 복원 남음' && nudge.barHidden === null &&
      Boolean(nudge.heroSub) && nudge.heroSub.dest === '일본 오사카' && nudge.heroSub.destCw === nudge.heroSub.destSw && /일본 오사카/.test(nudge.heroSub.text) && /2박 3일/.test(nudge.heroSub.text),
    nudge ? `variant=${nudge.variant} cta="${nudge.cta}" next=${nudge.next} status="${nudge.status}" h=${nudge.h} · bar=${nudge.barRole}/${nudge.barAria} · dots=${JSON.stringify(nudge.dots)} · heroSub=${JSON.stringify(nudge.heroSub)}` : '게스트 백업 띠 없음');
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
  rec("⑤-2 백업 확인 상태 — CTA '로그인 · 복원' · data-next=login · 상태 '백업 파일 저장됨'(옛 '백업 완료' 0) · 진행 점 6px 3개(1=완료 초록 rgb(46,158,107) · 2=다음 브랜드 rgb(23,95,214) · 3=남음 rgb(154,165,179)) · hero 부제 '1.20 (수) ~ 1.22 (금) · 2박 3일' + 둘째 줄 핀 '일본 오사카' 잘림 0(말줄임 0) · 넘침 0",
    Boolean(nudgeAfter) && nudgeAfter.cta === '로그인 · 복원' && nudgeAfter.next === 'login' && nudgeAfter.status === '백업 파일 저장됨' && nudgeAfter.scrollW <= 390 &&
      nudgeAfter.dots.length === 3 && nudgeAfter.dots.every((d) => d.w === 6 && d.h === 6) && nudgeAfter.dots[0].bg === 'rgb(46, 158, 107)' && nudgeAfter.dots[1].bg === 'rgb(23, 95, 214)' && nudgeAfter.dots[2].bg === 'rgb(154, 165, 179)' &&
      nudgeAfter.barRole === 'img' && nudgeAfter.barAria === '진행 3단계 중 1 백업 파일 저장됨 · 2 로그인 · 3 복원 남음' &&
      Boolean(nudgeAfter.heroSub) && nudgeAfter.heroSub.dest === '일본 오사카' && nudgeAfter.heroSub.destCw === nudgeAfter.heroSub.destSw && nudgeAfter.heroSub.h === 36 && /일본 오사카/.test(nudgeAfter.heroSub.text) && !/…|\.\.\./.test(nudgeAfter.heroSub.text),
    nudgeAfter ? `cta="${nudgeAfter.cta}" next=${nudgeAfter.next} status="${nudgeAfter.status}" h=${nudgeAfter.h} · bar=${nudgeAfter.barRole}/${nudgeAfter.barAria} · dots=${JSON.stringify(nudgeAfter.dots)} · heroSub=${JSON.stringify(nudgeAfter.heroSub)}` : '게스트 백업 띠 없음');
  const footer = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-store-footer"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? '', h: Math.round(r.height), old: (document.body.innerText ?? '').includes('백업 내보내기'), scrollW: document.documentElement.scrollWidth };
  });
  rec("⑤-3 04b 홈 하단 — 실서버 게스트는 위 백업 띠와 중복이던 '백업 파일 저장' 링크 0(home-store-footer 없음) · '백업 내보내기' 0 · 화면에 '백업 파일 저장' 은 띠 CTA 1곳뿐(v23.169 ②) · 넘침 0",
    footer === null && (await p.evaluate(() => ((document.body.innerText ?? '').match(/백업 파일 저장/g) ?? []).length === 1)) && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390,
    footer ? `text "${footer.text}" aria "${footer.aria}" h=${footer.h} 옛용어=${footer.old}` : 'home-store-footer 없음(게스트)' );
  /* v23.169 ①② — 04b 홈(내 일정 있는 게스트): 통계 own+예시 · 히어로 2줄 제목(말줄임 0) */
  const home158 = await p.evaluate(() => {
    const st = document.querySelector('[data-testid="home-stats"]');
    const t = document.querySelector('[data-testid="home-hero-title"]');
    const cs = t ? getComputedStyle(t) : null;
    const lh = cs ? parseFloat(cs.lineHeight) || 0 : 0;
    const h = t ? Math.round(t.getBoundingClientRect().height) : null;
    return {
      stats: st ? { text: (st.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: st.getAttribute('data-mode'), dedup: st.getAttribute('data-dedup'), cw: st.clientWidth, sw: st.scrollWidth } : null,
      title: t ? { text: (t.innerText ?? '').trim(), cw: t.clientWidth, sw: t.scrollWidth, h, lines: lh ? Math.round(h / lh) : null, wrap: cs.textWrap, clamp: cs.webkitLineClamp } : null,
      pwa: Boolean(document.querySelector('[data-testid="home-pwa-hint"]')),
      filters: [...document.querySelectorAll('.seg button')].map((b) => ({ text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), own: b.getAttribute('data-own'), sample: b.getAttribute('data-sample'), cw: b.clientWidth, sw: b.scrollWidth })),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec("⑤-4 04b 홈(내 일정+예시) — 통계 '다가오는 일정 1개 · 예시 2개'(중복 제거 · data-dedup=1 · data-mode=own · 잘림 0) · 필터 탭 숫자=내 일정(전체 1 · 모임·당일 0 · 여행 1) + 아래 줄 예시 2/1/1개 · 히어로 제목 2줄 균형('오사카 2박 3일 먹방 & 감성 여행' · text-balance · line-clamp-2 · cw=sw · 말줄임 0) · 넘침 0",
    Boolean(home158.stats && home158.title) && home158.stats?.mode === 'own' && home158.stats?.dedup === '1' && /^다가오는 일정 1개 · 예시 \d+개$/.test(home158.stats?.text ?? '') && home158.stats?.sw <= home158.stats?.cw + 1 &&
      home158.filters.length === 3 && home158.filters.map((f) => f.own).join(',') === '1,0,1' && home158.filters.map((f) => f.sample).join(',') === '2,1,1' && home158.filters.every((f) => f.cw === f.sw) && /^전체 1\s*예시 2개$/.test(home158.filters[0].text) && /^여행 1\s*예시 1개$/.test(home158.filters[2].text) &&
      home158.title?.text === '오사카 2박 3일 먹방 & 감성 여행' && home158.title?.cw === home158.title?.sw && home158.title?.wrap === 'balance' && home158.title?.clamp === '2' && (home158.title?.lines ?? 9) <= 2 && home158.scrollW <= 390,
    `stats "${home158.stats?.text}" mode=${home158.stats?.mode} ${home158.stats?.sw}/${home158.stats?.cw} · filters=${home158.filters.map((f) => `${f.text}[own=${f.own},sample=${f.sample},${f.cw}/${f.sw}]`).join(' | ')} · title "${home158.title?.text}" lines=${home158.title?.lines} wrap=${home158.title?.wrap} clamp=${home158.title?.clamp} cw/sw=${home158.title?.cw}/${home158.title?.sw} · pwa=${home158.pwa} · scrollW=${home158.scrollW}`);

  /* ⑥ 06a 마이 상단 · 05 게스트 저장 시트 · 06 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, '06a-me-top');
  const meTop = await p.evaluate(() => ({ head: Boolean(document.querySelector('[data-testid="me-profile-card"]')), backup: Boolean(document.querySelector('[data-testid="me-backup-card"], [data-testid="me-backup-trial-card"]')), scrollW: document.documentElement.scrollWidth }));
  rec('⑥-1 06a 마이 상단 캡처 — 헤더 · 백업 카드 · 넘침 0', meTop.head && meTop.backup && meTop.scrollW <= 390, `head=${meTop.head} backup=${meTop.backup} scrollW=${meTop.scrollW}`);
  /* v23.169 ① — 06a 통계: 내 일정만 세고(내 일정 1개 · 모은 장소 1곳) 예시는 아래 note 줄로 분리. */
  const meStats = await p.evaluate(() => {
    const g = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), own: el.getAttribute('data-own'), sample: el.getAttribute('data-sample'), cw: el.clientWidth, sw: el.scrollWidth } : null; };
    const note = document.querySelector('[data-testid="me-stats-note"]');
    return { plans: g('me-stat-plans'), places: g('me-stat-places'), note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: note.clientWidth, sw: note.scrollWidth } : null, scrollW: document.documentElement.scrollWidth };
  });
  rec("⑥-1c 06a 통계 — 내 일정만 센다: '내 일정 1개'(data-own=1 · data-sample=2) · '모은 장소 1곳'(data-own=1 · data-sample=9) · 아래 줄 '예시 일정 2개(장소 9곳)는 빼고 셌어요' · 잘림 0 · 넘침 0",
    meStats.plans?.text === '1개' && meStats.plans?.own === '1' && meStats.plans?.sample === '2' && meStats.places?.text === '1곳' && meStats.places?.own === '1' && meStats.places?.sample === '9' && meStats.note?.text === '예시 일정 2개(장소 9곳)는 빼고 셌어요' && meStats.note?.cw === meStats.note?.sw && meStats.scrollW <= 390,
    `plans "${meStats.plans?.text}" own=${meStats.plans?.own} sample=${meStats.plans?.sample} · places "${meStats.places?.text}" own=${meStats.places?.own} sample=${meStats.places?.sample} · note "${meStats.note?.text}" ${meStats.note?.cw}/${meStats.note?.sw} · scrollW=${meStats.scrollW}`);
  const bk = await p.evaluate(() => {
    const g = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const gg = el.querySelector('[data-testid="google-g-icon"]');
      const kk = el.querySelector('[data-testid="kakao-bubble-icon"]');
      return { bg: cs.backgroundColor, color: cs.color, ring: cs.boxShadow.slice(0, 70), h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? '', hasG: Boolean(gg), gPaths: gg ? gg.querySelectorAll('path').length : 0, hasK: Boolean(kk), kPaths: kk ? kk.querySelectorAll('path').length : 0, svgs: [...el.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')).join(',') };
    };
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const flow = document.querySelector('[data-testid="me-backup-flow"]');
    return { flow: Boolean(flow), primary: flow?.getAttribute('data-backup-primary') ?? null, save: g('me-backup-export'), login: g('me-backup-login'), or: g('me-backup-login-or'), kakao: g('me-backup-login-kakao'), restore: g('me-restore-file'), card: card ? { h: Math.round(card.getBoundingClientRect().height), b: Math.round(card.getBoundingClientRect().bottom) } : null, scrollW: document.documentElement.scrollWidth };
  });
  rec("⑥-1b 06a 마이 백업 카드 1→2→3 세로 흐름(실서버 · 게스트) — ① 저장(브랜드 채움 rgb(23,95,214) · 44px · '1 백업 파일 저장') → ② Google('2 Google로 로그인' · 흰 바탕 · 44px · Google G 4색 SVG) → 또는 구분선('또는 · Google은 기존 계정, 카카오는 새 계정이에요') → ② 카카오('2 카카오로 로그인' · 노랑 rgb(254,229,0) · 44px · 카카오 말풍선) → ③ 복원(brand-50 rgb(238,245,255) · 44px · '3 백업 파일에서 복원') · data-backup-primary=save · 카드 bottom ≤ 844",
    bk.flow === true && bk.primary === 'save' && bk.save?.bg === 'rgb(23, 95, 214)' && bk.restore?.bg === 'rgb(238, 245, 255)' && bk.save?.h === 44 && bk.login?.h === 44 && bk.kakao?.h === 44 && bk.restore?.h === 44 &&
      /^1\s/.test(bk.save?.text ?? '') && /^2\s*Google로 로그인/.test(bk.login?.text ?? '') && /^2\s*카카오로 로그인$/.test(bk.kakao?.text ?? '') && /^3\s/.test(bk.restore?.text ?? '') &&
      /새 계정으로 시작/.test(bk.kakao?.aria ?? '') && /또는 · Google은 기존 계정, 카카오는 새 계정이에요/.test(bk.or?.text ?? '') &&
      /* v23.169 ⑤ — 06a Google 버튼도 시트와 같은 ring-brand-200 · text-ink (외형 일치) */ bk.login?.bg === 'rgb(255, 255, 255)' && bk.login?.color === 'rgb(25, 31, 40)' && /rgb\(185, 214, 255\)/.test(bk.login?.ring ?? '') && bk.login?.hasG === true && bk.login?.gPaths === 4 && bk.kakao?.bg === 'rgb(254, 229, 0)' && bk.kakao?.hasK === true && bk.kakao?.kPaths === 1 &&
      (bk.save?.b ?? 9999) <= (bk.login?.t ?? 0) + 1 && (bk.login?.b ?? 9999) <= (bk.or?.t ?? 0) + 1 && (bk.or?.b ?? 9999) <= (bk.kakao?.t ?? 0) + 1 && (bk.kakao?.b ?? 9999) <= (bk.restore?.t ?? 0) + 1 &&
      (bk.card?.b ?? 9999) <= 844 && bk.scrollW <= 390,
    `flow=${bk.flow} primary=${bk.primary} · save "${bk.save?.text}" ${bk.save?.w}×${bk.save?.h} bg=${bk.save?.bg} @${bk.save?.t}~${bk.save?.b} · login "${bk.login?.text}" ${bk.login?.w}×${bk.login?.h} bg=${bk.login?.bg} c=${bk.login?.color} ring=${(bk.login?.ring ?? '').slice(0, 45)} G=${bk.login?.hasG}/${bk.login?.gPaths} @${bk.login?.t}~${bk.login?.b} · or "${bk.or?.text}" @${bk.or?.t}~${bk.or?.b} · kakao "${bk.kakao?.text}" aria="${bk.kakao?.aria}" ${bk.kakao?.w}×${bk.kakao?.h} bg=${bk.kakao?.bg} K=${bk.kakao?.hasK}/${bk.kakao?.kPaths} @${bk.kakao?.t}~${bk.kakao?.b} · restore "${bk.restore?.text}" ${bk.restore?.w}×${bk.restore?.h} bg=${bk.restore?.bg} @${bk.restore?.t}~${bk.restore?.b} · card h=${bk.card?.h} bottom=${bk.card?.b} · scrollW=${bk.scrollW}`);
  /* 게스트 저장 시트 */
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  /* v23.169 ③ — 06a 게스트 배너 펼침(본문 첫 문장 = 저장 시트 요약 문장) */
  await shot(p, '06a-me-guest-banner-open');
  const bannerLive = await p.evaluate(() => {
    const linesOf = (el) => {
      if (!el) return 0;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const tops = new Set(); let n;
      while ((n = w.nextNode())) {
        const t = n.textContent ?? '';
        for (let i = 0; i < t.length; i += 1) {
          if (!t[i].trim()) continue;
          const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
          const rect = r.getBoundingClientRect(); if (!rect.height) continue;
          tops.add(Math.round(rect.top / 4));
        }
      }
      return tops.size;
    };
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const nx = document.querySelector('[data-testid="guest-warn-next"]');
    const ln = document.querySelector('[data-testid="guest-warn-login-note"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const btn = card?.querySelector('button');
    const nav = document.querySelector('nav[aria-label]');
    const r = (el) => el ? el.getBoundingClientRect() : null;
    const ncs = nx ? getComputedStyle(nx) : null;
    const blueBtns = [...document.querySelectorAll('[data-testid="guest-save-warning"] button, [data-testid="me-backup-card"] button')].filter((el) => getComputedStyle(el).backgroundColor === 'rgb(23, 95, 214)').length;
    return {
      h: b ? Math.round(r(b).height) : null,
      hasBackupInBanner: Boolean(document.querySelector('[data-testid="guest-warn-backup"]')),
      nextH: nx ? Math.round(r(nx).height) : null, nextBg: ncs ? ncs.backgroundColor : null, blueBtns,
      nextText: (nx?.innerText ?? '').replace(/\s+/g, ' ').trim(), nextLines: linesOf(nx),
      noteText: (ln?.innerText ?? '').replace(/\s+/g, ' ').trim(), noteLines: linesOf(ln),
      bodyLines: linesOf(document.querySelector('[data-testid="guest-warning-body"] p')),
      cardTop: card ? Math.round(r(card).top) : null,
      btnTop: btn ? Math.round(r(btn).top) : null, btnBottom: btn ? Math.round(r(btn).bottom) : null,
      navTop: nav ? Math.round(r(nav).top) : null, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
    };
  });
  rec("⑥-1d 06a 게스트 배너 펼침(실서버) — 배너 안 [1 백업 파일 저장] 중복 0(guest-warn-backup 없음) · guest-warn-next 44px+ 흰 보조 버튼(2줄 46px · '아래 백업·복원 카드에서 — 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원') · 로그인 전 안내 한 줄 · 배너+카드 파란 주 버튼 1개(카드 1 백업 파일 저장) · 배너 h ≤ 260 · 카드 첫 버튼이 하단 탭바에 가리지 않음(btnBottom ≤ navTop) · 넘침 0",
    bannerLive.hasBackupInBanner === false && bannerLive.nextText === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원" && bannerLive.nextH >= 44 && bannerLive.nextH <= 50 && bannerLive.nextLines <= 2 && bannerLive.nextBg === 'rgb(255, 255, 255)' &&
      bannerLive.noteText === '' && bannerLive.noteLines === 0 /* v23.169 ② — guest-warn-login-note 제거 */ &&
      bannerLive.blueBtns === 1 && (bannerLive.h ?? 999) <= 260 && bannerLive.bodyLines === 2 /* v23.169 ② — 경고 한 문장(2줄) */ && bannerLive.btnBottom !== null && bannerLive.navTop !== null && bannerLive.btnBottom <= bannerLive.navTop && bannerLive.scrollW <= 390,
    JSON.stringify(bannerLive));
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const r = dlg.getBoundingClientRect();
    const txt = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
    const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const firstSpan = path?.querySelector('span');
    const googleBtn = document.querySelector('[data-testid="guest-sheet-link-google"], [data-testid="guest-sheet-link-google-fold"]');
    const anyGoogle = document.querySelector('[data-testid="guest-sheet-link-google"]');
    const gg = anyGoogle?.querySelector('[data-testid="google-g-icon"]');
    return {
      h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
      backup: Boolean(document.querySelector('[data-testid="guest-sheet-backup"]')),
      backupText: (document.querySelector('[data-testid="guest-sheet-backup"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      confirmed: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirmed"]')), last: Boolean(document.querySelector('[data-testid="guest-sheet-last-backup"]')), again: Boolean(document.querySelector('[data-testid="guest-sheet-backup-again"]')),
      confirmCount: (txt.match(/백업 파일 저장됨/g) ?? []).length,
      pathText: (path?.innerText ?? '').replace(/\s+/g, ' ').trim(), beforeContent: firstSpan ? getComputedStyle(firstSpan, '::before').content : null,
      standalone: (txt.match(/(^|\s)[12](\s|$)/g) ?? []).length,
      gIcon: Boolean(gg), gPaths: gg ? gg.querySelectorAll('path').length : 0,
      stepsText: (document.querySelector('[data-testid="guest-sheet-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      slash: (txt.match(/1\/2|2\/2/g) ?? []).length,
      kakaoBtn: Boolean(document.querySelector('[data-testid="guest-sheet-signin-kakao"]')),
      kakaoIcon: Boolean(document.querySelector('[data-testid="guest-sheet-signin-kakao"] [data-testid="kakao-bubble-icon"]')),
      backupBtnBadges: [...(document.querySelector('[data-testid="guest-sheet-backup"]')?.querySelectorAll('span') ?? [])].filter((sp) => /^[12]\/2$/.test((sp.innerText ?? '').trim())).length,
      pathIcons: (path?.querySelectorAll('svg') ?? []).length,
      pathNumbers: /1\/2|2\/2/.test(path?.innerText ?? ''),
      googleNumSpan: [...(anyGoogle?.querySelectorAll('span') ?? [])].filter((sp) => /^2$/.test((sp.innerText ?? '').trim())).length,
      googleSpans: anyGoogle ? [...anyGoogle.querySelectorAll('span')].map((sp) => (sp.innerText ?? '').trim()).filter(Boolean).length : null,
      googleBtnBadges: [...(anyGoogle?.querySelectorAll('span') ?? [])].filter((sp) => /^[12]\/2$/.test((sp.innerText ?? '').trim())).length,
      googleBg: anyGoogle ? getComputedStyle(anyGoogle).backgroundColor : null,
      googleColor: anyGoogle ? getComputedStyle(anyGoogle).color : null,
      googleH: anyGoogle ? Math.round(anyGoogle.getBoundingClientRect().height) : null,
      googleEmphasis: anyGoogle?.getAttribute('data-emphasis') ?? null,
      googleRing: anyGoogle ? getComputedStyle(anyGoogle).boxShadow.slice(0, 80) : null,
      googleBadge: anyGoogle ? [...anyGoogle.querySelectorAll('span')].map((s) => (s.innerText ?? '').trim()).filter(Boolean).join('|') : null,
      googleGSize: anyGoogle ? (() => { const svg = anyGoogle.querySelector('svg'); return svg ? Math.round(svg.getBoundingClientRect().width) : null; })() : null,
      noteText: (document.querySelector('[data-testid="guest-sheet-login-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  await shot(p, '05-guest-save-sheet');
  rec('⑥-2 05 게스트 저장 시트 — 열림 · h ≤ 743 · 스크롤 없음 · 넘침 0', Boolean(sheet) && sheet.h <= 743 && sheet.scrollH <= sheet.clientH + 1 && sheet.scrollW <= 390 && sheet.backup, sheet ? `h=${sheet.h} scroll=${sheet.scrollH}/${sheet.clientH} scrollW=${sheet.scrollW}` : '시트 없음');
  rec("⑥-2b 05 게스트 저장 시트(실서버 · 백업 확인) — Google 버튼 흰 바탕(rgb(255,255,255) · ink 글자 · 48px · ring-brand-200 · data-emphasis=primary · 번호 배지 0) ↔ 카카오 버튼 노랑(번호 배지 0 · 대칭) · 연결 문구 '…옮겨요' · 경로 두 줄은 아이콘(Download · FolderOpen)만 · 1/2·2/2 토큰은 단계 칩 1 백업 파일 저장됨 → 2 로그인 → 3단계 3 복원 2회뿐 · 단독 숫자 0 · Google G 4색(15px) · 카카오 말풍선 · '백업 파일 다시 저장' · 확인 1회",
    Boolean(sheet) && /^다운로드 › /.test(sheet.pathText ?? '') && /마이 › '백업 파일에서 복원'/.test(sheet.pathText ?? '') && (sheet.beforeContent === 'none' || sheet.beforeContent === 'normal') && sheet.standalone <= 3 &&
      sheet.slash === 0 && sheet.pathNumbers === false && sheet.pathIcons === 2 && sheet.backupBtnBadges === 0 && sheet.googleBtnBadges === 0 && sheet.googleNumSpan === 0 && sheet.kakaoBtn === true && sheet.kakaoIcon === true &&
      sheet.gIcon === true && sheet.gPaths === 4 && /1 백업 파일 저장됨/.test(sheet.stepsText ?? '') && /2 로그인 → 3단계 3 복원/.test(sheet.stepsText ?? '') && /^백업 파일 다시 저장$/.test(sheet.backupText ?? '') && sheet.confirmed === true && sheet.last === false && sheet.again === false && sheet.confirmCount === 2 &&
      sheet.googleBg === 'rgb(255, 255, 255)' && sheet.googleColor === 'rgb(25, 31, 40)' && sheet.googleH === 48 && sheet.googleEmphasis === 'primary' && /rgb\(185, 214, 255\)/.test(sheet.googleRing ?? '') && /백업 파일로 옮겨요 · 카카오는 새 계정이에요/.test(sheet.noteText ?? '') &&
      /* v23.169 02 — Google 버튼 '2' 배지 제거로 카카오와 대칭 (G 15px · ring-brand-200 · text-ink 유지) */
      sheet.googleGSize === 15 && sheet.googleSpans === 0,
    sheet ? `h=${sheet.h} path "${sheet.pathText}" icons=${sheet.pathIcons} pathNum=${sheet.pathNumbers} before=${sheet.beforeContent} standalone=${sheet.standalone} slash=${sheet.slash} confirmCount=${sheet.confirmCount} btnBadges=${sheet.backupBtnBadges}/${sheet.googleBtnBadges} googleNumSpan=${sheet.googleNumSpan} googleSpans=${sheet.googleSpans} kakao=${sheet.kakaoBtn}/${sheet.kakaoIcon} · G ${sheet.gIcon}/${sheet.gPaths} · google bg=${sheet.googleBg} color=${sheet.googleColor} h=${sheet.googleH} emph=${sheet.googleEmphasis} ring=${sheet.googleRing} · note "${sheet.noteText}" · steps "${sheet.stepsText}" · backup "${sheet.backupText}" · confirmed=${sheet.confirmed} last=${sheet.last} again=${sheet.again} count=${sheet.confirmCount}` : '시트 없음');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-advanced"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(350);
  await shot(p, '06-me-version');
  const meVer = await p.evaluate(() => {
    const adv = document.querySelector('[data-testid="me-advanced"]');
    const txt = (adv?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const full = document.body.innerText ?? '';
    const copyRow = [...document.querySelectorAll('button')].find((b) => /고객센터 이메일 복사/.test(b.innerText ?? ''));
    const rowChev = (re) => { const row = [...document.querySelectorAll('button')].find((b) => re.test(b.innerText ?? '')); if (!row) return null; return [...row.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length; };
    return { txt, hasNew: txt.includes('이 기기에만 저장'), hasOld: txt.includes('이 기기와 서버에 임시 저장'), gmail: full.includes('dkdzlffptm@gmail.com'), copyText: (copyRow?.innerText ?? '').replace(/\s+/g, ' ').trim(), footer: (full.match(/© 2026 MoaPlan[^\n]*/) ?? [''])[0], scrollW: document.documentElement.scrollWidth, storageChev: rowChev(/^데이터 저장 방식/), versionChev: (() => { const r = document.querySelector('[data-testid="me-version-row"]'); return r ? [...r.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length : null; })(), deleteText: (document.querySelector('[data-testid="me-account-actions"] button:last-of-type')?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  rec(`⑥-3 06 마이 버전 — ${LABEL} · 저장소 '이 기기에만 저장'(옛 '이 기기와 서버에 임시 저장' 0) · 고급 행 꺾쇠 0('데이터 저장 방식'·'앱 버전') · 게스트 삭제 라벨 '게스트 데이터·임시 계정 삭제'(회원 탈퇴 0) · 개인 Gmail 화면 노출 0(복사 줄 '탭해서 복사' · 푸터 '문의: 고객센터') · 06-me-version 캡처에 저장소 줄과 버전 줄 모두 보임`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`) && meVer.hasNew && meVer.hasOld === false && meVer.storageChev === 0 && meVer.versionChev === 0 && meVer.deleteText === '게스트 데이터·임시 계정 삭제' && meVer.txt.includes(`${PKG_VERSION} (${PKG_TAG})`) && meVer.gmail === false && /탭해서 복사/.test(meVer.copyText) && /문의: 고객센터/.test(meVer.footer) && meVer.scrollW <= 390, `${PKG_VERSION} (${PKG_TAG}) · adv "${meVer.txt.slice(0, 90)}" · new=${meVer.hasNew} old=${meVer.hasOld} chev=${meVer.storageChev}/${meVer.versionChev} · delete="${meVer.deleteText}" · gmail=${meVer.gmail} · copy="${meVer.copyText}" · footer="${meVer.footer}"`);

  /* v23.169 ①④⑥ — 06b 비활성 톤 · 06 로그아웃/삭제 두 줄 · 06a 배너 번호 1·2 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(350);
  const meAcc = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-guest-logout-note"]');
    const rows = [...document.querySelectorAll('[data-testid="me-account-actions"] button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim());
    const b = document.querySelector('[data-testid="guest-warn-backup"]');
    const g = document.querySelector('[data-testid="guest-link-google"]');
    const nx = document.querySelector('[data-testid="guest-warn-next"]');
    const lt = document.querySelector('[data-testid="guest-warn-later"]');
    return {
      note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(), rows,
      backupBadge: b?.querySelector('span') ? (b.querySelector('span').innerText ?? '').trim() : null,
      googleBadge: g?.querySelector('span') ? (g.querySelector('span').innerText ?? '').trim() : null,
      backupText: (b?.innerText ?? '').replace(/\s+/g, ' ').trim(), googleText: (g?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      hasGoogle: Boolean(g), hasLater: Boolean(lt), nextText: (nx?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      body: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  await shot(p, '06-me-account-actions');
  rec("⑥-4 06 로그아웃↔삭제 구분 + 06a 배너(실서버) — 두 줄('로그아웃 · 화면 나가기 — 비밀번호 없어 다시 못 열어요' / '삭제 · 일정·장소·임시 계정을 지금 영구 삭제') · 배너 안 [1 백업 파일 저장] 0(중복 Google·나중에 0) · guest-warn-next '아래 백업·복원 카드에서 — 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원' · 본문 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원 · 행 2개",
    /로그아웃 · 화면 나가기 — 비밀번호 없어 다시 못 열어요/.test(meAcc.note) && /삭제 · 일정·장소·임시 계정을 지금 영구 삭제/.test(meAcc.note) && JSON.stringify(meAcc.rows) === '["로그아웃","게스트 데이터·임시 계정 삭제"]' &&
      meAcc.backupBadge === null && meAcc.backupText === '' && meAcc.hasGoogle === false && meAcc.hasLater === false &&
      meAcc.nextText === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원" && meAcc.body === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.',
    `note "${meAcc.note}" · rows=${JSON.stringify(meAcc.rows)} · backup="${meAcc.backupText}" google=${meAcc.hasGoogle}/${meAcc.googleText} later=${meAcc.hasLater} · next="${meAcc.nextText}" · body "${meAcc.body.slice(0, 70)}"`);
  const delBtnL = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtnL.count()) { await delBtnL.click().catch(() => undefined); await p.waitForTimeout(650); }
  const dmL = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    const bk = dlg.querySelector('[data-testid="delete-backup-first"]');
    const cntL = dlg.querySelector('[data-testid="delete-count-line"]');
    const smpL = dlg.querySelector('[data-testid="delete-sample-line"]');
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, op: Number(cs.opacity), cursor: cs.cursor, h: Math.round(cont.getBoundingClientRect().height), hint: hint ? (hint.innerText ?? '').trim() : null, ring: cs.boxShadow,
      outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth,
      cnt: cntL ? (cntL.innerText ?? '').replace(/\s+/g, ' ').trim() : null, smp: smpL ? (smpL.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      bk: bk ? { text: (bk.innerText ?? '').trim(), h: Math.round(bk.getBoundingClientRect().height), w: Math.round(bk.getBoundingClientRect().width), dlgW: dlg.clientWidth } : null };
  });
  await shot(p, '06b-me-guest-delete-live');
  rec("⑥-5 06b 비활성 [계속] — 점선 테두리(rgb(201,210,220) 1px dashed) · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) · h 46 · 체크 전 안내 · 백업 바로가기 44px · 1단계 카운트 실측: '내 일정 1개와 장소 1곳이 모두 삭제돼요.'(own 만) + '예시 일정 2개(장소 9곳)도 함께 지워져요.' 별도 줄",
    Boolean(dmL) && dmL.disabled === true && dmL.op === 1 && dmL.bg === 'rgb(247, 248, 250)' && dmL.color === 'rgb(100, 112, 127)' && dmL.outlineStyle === 'dashed' && dmL.outlineColor === 'rgb(201, 210, 220)' && dmL.outlineWidth === '1px' && dmL.cursor === 'not-allowed' && dmL.h === 46 && dmL.hint === '위 동의 항목을 체크하면 계속할 수 있어요' &&
      dmL.bk?.text === '지우기 전에 백업 파일 저장' && dmL.bk?.h === 44 && dmL.bk?.w === dmL.bk?.dlgW - 40 &&
      dmL.cnt === '· 내 일정 1개와 장소 1곳이 모두 삭제돼요.' && dmL.smp === '· 예시 일정 2개(장소 9곳)도 함께 지워져요.',
    dmL ? `bg=${dmL.bg} color=${dmL.color} outline=${dmL.outlineStyle}/${dmL.outlineColor} cursor=${dmL.cursor} h=${dmL.h} hint="${dmL.hint}" · cnt=${JSON.stringify(dmL.cnt)} · smp=${JSON.stringify(dmL.smp)} · bk=${JSON.stringify(dmL.bk)}` : '모달 없음');
  /* v23.169 ④ — 06b 2단계 라이브 확인: 체크 → 계속 → '삭제' 입력했을 때 빨간 활성 버튼(누르지 않고 닫는다 — 게스트 계정 보호) */
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(250); }
  const contL = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contL.count()) { await contL.click().catch(() => undefined); await p.waitForTimeout(450); }
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().click().catch(() => undefined); await p.waitForTimeout(250); }
  const dmL2a = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const h2 = dlg.querySelector('h2');
    const pEl = dlg.querySelector('p');
    const btn = [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? ''));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(btn);
    const lineTops = new Set([...range.getClientRects()].map((x) => Math.round(x.top / 6)));
    const bcs = getComputedStyle(btn);
    const inp = dlg.querySelector('input.input');
    const ics = inp ? getComputedStyle(inp) : null;
    return { h2: (h2?.innerText ?? '').trim(), phrase: (pEl?.innerText ?? '').replace(/\s+/g, ' ').trim(), disabled: btn.disabled, bg: bcs.backgroundColor, color: bcs.color, outlineStyle: bcs.outlineStyle, outlineColor: bcs.outlineColor, h: Math.round(r.height), w: Math.round(r.width), lines: lineTops.size, sw: btn.scrollWidth, cw: btn.clientWidth, text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(),
      inp: ics ? { border: ics.borderColor, outlineColor: ics.outlineColor, outlineStyle: ics.outlineStyle, boxShadow: ics.boxShadow } : null };
  });
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const dmL2b = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    return btn ? { disabled: btn.disabled, bg: getComputedStyle(btn).backgroundColor, color: getComputedStyle(btn).color } : null;
  });
  await shot(p, '06b-me-guest-delete-step2-live');
  rec("⑥-6 06b 2단계(라이브 · 누르지 않고 닫음) — 제목 '임시 계정 삭제 — 마지막 확인이에요' · '…아래에 삭제를 입력해 주세요.'('삭제 를' 공백 0) · [게스트 데이터 영구 삭제] 한 줄(lines 1 · 높이 46 · 잘림 0) 비활성 점선 톤(rgb(247,248,250)/rgb(100,112,127)) → '삭제' 입력 후 빨간 활성 rgb(185,47,47) · 입력칸 포커스 단일 테두리(border rgb(23,95,214) · outline 투명 · brand/15 링)",
    Boolean(dmL2a) && dmL2a.h2 === '임시 계정 삭제 — 마지막 확인이에요' && dmL2a.phrase === '게스트 데이터를 영구 삭제하려면 아래에 삭제를 입력해 주세요.' && dmL2a.text === '게스트 데이터 영구 삭제' && dmL2a.lines === 1 && dmL2a.sw <= dmL2a.cw && dmL2a.h === 46 && dmL2a.disabled === true && dmL2a.bg === 'rgb(247, 248, 250)' && dmL2a.color === 'rgb(100, 112, 127)' && dmL2a.outlineStyle === 'dashed' && dmL2a.outlineColor === 'rgb(201, 210, 220)' &&
      Boolean(dmL2a.inp) && dmL2a.inp.border === 'rgb(23, 95, 214)' && /rgba\(0, 0, 0, 0\)|transparent/.test(dmL2a.inp.outlineColor) && /rgba\(23, 95, 214, 0\.15\)/.test(dmL2a.inp.boxShadow) && Boolean(dmL2b) && dmL2b.disabled === false && dmL2b.bg === 'rgb(185, 47, 47)',
    `before=${JSON.stringify(dmL2a)} after=${JSON.stringify(dmL2b)}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 05 페이월 기본 모달(접힘 → 펼침 → 견본) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1500);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim() }; };
    const dr = dialog?.getBoundingClientRect();
    const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
    let betaVisible = null;
    if (dialog) { const clone = dialog.cloneNode(true); clone.querySelectorAll('details:not([open])').forEach((d) => d.remove()); betaVisible = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length; }
    const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
      /* v23.169 ③ — 모든 칸이 '라벨 위 / 값 아래' 두 줄 칸이다. */
      const spans = [...li.querySelectorAll(':scope > span')];
      const label = spans[0]?.getBoundingClientRect(); const value = spans[1]?.getBoundingClientRect();
      return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), cw: li.clientWidth, sw: li.scrollWidth, lines: spans.length, stacked: Boolean(label && value) && label.bottom <= value.top + 1 };
    });
    return {
      dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height) } : null, visTextLen: visText.length, betaVisible,
      arrowUp: (visText.match(/↑/g) ?? []).length,
      legend: (document.querySelector('[data-testid="pro-unlock-legend"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      legendChips: (() => { const el = document.querySelector('[data-testid="pro-unlock-legend"]'); return el ? [...el.querySelectorAll('span')].map((sp) => getComputedStyle(sp).backgroundColor) : null; })(),
      hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
      money: (visText.match(/3,900원/g) ?? []).length,
      details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim() })),
      baseline: box('pro-free-baseline'), free: box('pro-pass-free-box'), basis: box('pro-free-basis'), paid: box('pro-pass-paid-box'), report: box('pro-sample-report'), offline: box('pro-sample-offline'),
      vs: box('pro-vs-alt'),
      vsVisible: (() => { const el = document.querySelector('[data-testid="pro-vs-alt"]'); return el ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null; })(),
      vsText: (document.querySelector('[data-testid="pro-vs-alt"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      ctaAfter: Boolean(document.querySelector('[data-testid="pro-cta-after"]')), iphoneHint: Boolean(document.querySelector('[data-testid="pro-iphone-webapp-hint"]')),
      restore: box('pro-restore'), restoreHint: box('pro-restore-hint'), meta: box('pro-footer-meta'),
      groupCenterOff: (() => { const r = box('pro-restore'); const h = box('pro-restore-hint'); return r && h ? Math.round((Math.min(r.l, h.l) + Math.max(r.r, h.r)) / 2 - window.innerWidth / 2) : null; })(),
      overlap: (() => { const r = box('pro-restore'); const h = box('pro-restore-hint'); return r && h ? !(h.l >= r.r || h.r <= r.l || h.t >= r.b || h.b <= r.t) : null; })(),
      gap: (() => { const r = box('pro-restore'); const h = box('pro-restore-hint'); return r && h ? h.l - r.r : null; })(),
      cells,
      liCount: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length,
      lis: [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()),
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
      `④-${w} 05 페이월 기본(접힘) — 화살표 → 통일(AI 코스 2회 → 무제한 · 정산 리포트 미리보기 → CSV·PDF · 포토북 30장 → 무제한) · '↑' 0 · 범례 '${P.legend}' · 칸 cw=sw(${P.cells.every((c) => c.cw === c.sw)}) · h ≤ ${w === 390 ? 560 : 576}(${P.dialog?.h}) · 가시 글자 < 410자(${P.visTextLen}자) · 접이식 1개 닫힘 · 가치 한 줄 기본 화면 · 중복 베타 고지 0 · 격자 5칸 두 줄 h 34 · 베타 1 · 3,900원 1 · 넘침 0`,
      Boolean(P.dialog) && P.arrowUp === 0 && P.legend === '무료 → 팀 패스' && P.cells.length === 5 && P.cells[0]?.text === 'AI 코스 2회 → 무제한' && P.cells[1]?.text === '영수증 3장 → 무제한' && P.cells[2]?.text === '정산 리포트 미리보기 → CSV·PDF' && P.cells[3]?.text === '오프라인 팩 미리보기 → 저장·열람' && P.cells[4]?.text === '포토북 사진 담기 30장 → 무제한' &&
        P.cells.slice(0, 4).every((c) => c.cw === c.sw && c.h === 34 && c.lines === 2 && c.stacked) && P.cells[4].h === 23 && P.cells[4].cw === P.cells[4].sw && P.cells[4].lines === 2 &&
        (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 576) && P.visTextLen < 410 && P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false && /견본 · 무료 비교 · 이용 안내/.test(P.details[0]?.summary ?? '') &&
        P.vsVisible === true && P.vsText === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && P.ctaAfter === false && P.iphoneHint === false && (P.free?.h ?? 99) <= 22 && P.betaVisible === 1 && P.money === 1 &&
        P.restore?.h === 32 && P.restoreHint?.text === '(정식 결제 후)' && P.meta?.text === '패스 복원 (정식 결제 후)' && P.meta?.h === 32 &&
        P.groupCenterOff !== null && Math.abs(P.groupCenterOff) <= 3 && P.overlap === false && P.gap === 6 && P.scrollW <= w &&
        /* v23.169 05 — 범례 두 칩(무료 회색 · 팀 패스 브랜드 틴트) + 접힘에는 스크롤 힌트 없음 · 격자 칸 cw=sw */
        (P.legendChips ?? []).includes('rgb(242, 244, 246)') && (P.legendChips ?? []).includes('rgb(238, 245, 255)') && P.hint === false && P.cells.every((c) => c.cw === c.sw),
      P.dialog ? `dlg h=${P.dialog.h} 글자 ${P.visTextLen}자 ↑${P.arrowUp} legend "${P.legend}" 칸 ${P.cells.map((c) => `${c.text}[${c.cw}/${c.sw}]`).join(' | ')} details=${P.details.map((d) => `${d.id.replace('pro-', '')}:${d.open ? 'open' : 'closed'}`).join(',')} vsVisible=${P.vsVisible} 무료줄 ${P.free?.h} 베타 ${P.betaVisible} 3,900원 ${P.money} groupOff=${P.groupCenterOff} gap=${P.gap} overlap=${P.overlap} scrollW=${P.scrollW}` : '페이월 없음',
    );
  }
  /* v23.169 ⑤ — 320px 실서버 첫 화면: '데모용' 없음('누르면 바로 켜져요') · 제목 1줄 · 보조문 2줄 균형 · 비교표 4행 완전 노출 · 넘침 0 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P320L = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const h2 = dlg?.querySelector('h2');
    const sub = dlg?.querySelector('[data-testid="pro-positioning"]');
    const note = dlg?.querySelector('[data-testid="pro-beta-note"]');
    const footEl = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const foot = footEl?.getBoundingClientRect();
    const rows = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { h: Math.round(r.height), lh: getComputedStyle(li.querySelector('span')).lineHeight, full: Boolean(dr && foot) && r.top >= dr.top && r.bottom <= foot.top + 1 }; });
    const rowEl = document.querySelector('[data-testid="pro-status-now-row"]');
    const kids = rowEl ? [...rowEl.children].map((c) => ({ lines: c.innerText.replace(/\s+/g, ' ').trim(), top: Math.round(c.getBoundingClientRect().top), l: Math.round(c.getBoundingClientRect().left), r: Math.round(c.getBoundingClientRect().right) })) : [];
    const vs = document.querySelector('[data-testid="pro-vs-alt"]')?.getBoundingClientRect();
    const fBefore = footEl ? getComputedStyle(footEl, '::before') : null;
    return { h2: (h2?.innerText ?? '').replace(/\s+/g, ' ').trim(), sub: (sub?.innerText ?? '').replace(/\s+/g, ' ').trim(), note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(), full: rows.filter((r) => r.full).length, hs: rows.map((r) => r.h), lhs: rows.map((r) => r.lh), dlgH: dr ? Math.round(dr.height) : null, dlgTop: dr ? Math.round(dr.top) : null, footTop: foot ? Math.round(foot.top) : null, kids, vs: vs ? { t: Math.round(vs.top), b: Math.round(vs.bottom), visible: Boolean(dr && foot) && vs.top >= dr.top && vs.bottom <= foot.top + 1 } : null, beforeH: fBefore?.height, scrollW: document.documentElement.scrollWidth, dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null };
  });
  await shot(p, '05b-paywall-320');
  rec("④-320 05b 페이월 320px 실서버 첫 화면 — '누르면 바로 켜져요'(데모용 0) · 대화상자 544(12~556) · 제목 1줄 · 보조문 2줄 · 화살표가 '출시 후' 줄과 한 묶음 · 비교표 5행 h18 전부 노출 · 가치 한 줄 완전 노출 · 8px 페이드 · 넘침 0",
    /누르면 바로 켜져요/.test(P320L.note) && !/데모용/.test(P320L.note) && P320L.h2 === '이 일정 하나, 팀 패스 30일' && P320L.sub === '링크 하나로 일행과 함께 — 팀 패스는 한도 없이' && P320L.full === 5 && P320L.hs.every((h) => h === 18) && P320L.lhs.every((h) => h === '18px') && P320L.dlgH === 544 && P320L.dlgTop === 12 &&
      P320L.kids.length === 2 && /^→\s*출시 후 1명 결제 · 최대 10명$/.test(P320L.kids[1]?.lines ?? '') && (P320L.kids[1]?.top ?? 0) > (P320L.kids[0]?.top ?? 0) && Math.abs((P320L.kids[1]?.l ?? 0) - (P320L.kids[1]?.r ?? 0)) > 100 && P320L.vs?.visible === true && P320L.beforeH === '8px',
    `h2 "${P320L.h2}" · sub "${P320L.sub}" · note "${P320L.note}" · full ${P320L.full}/5 h=${P320L.hs.join(',')} lh=${P320L.lhs.join(',')} · dlgH=${P320L.dlgH} top=${P320L.dlgTop} · kids=${JSON.stringify(P320L.kids)} · vs=${JSON.stringify(P320L.vs)} footTop=${P320L.footTop} · beforeH=${P320L.beforeH} · scrollW=${P320L.scrollW}`);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(250);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(750);
  const autoOpen = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return { gap: dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), scrollTop: dlg ? Math.round(dlg.scrollTop) : null };
  });
  await shot(p, '05b-paywall-example');
  const stuckHead = await p.evaluate(() => { const h = document.querySelector('[data-testid="pro-sticky-header"]'); const cs = h ? getComputedStyle(h, '::after') : null; return cs ? { h: cs.height, bg: cs.backgroundColor, img: cs.backgroundImage, sh: cs.boxShadow.slice(0, 120) } : null; });
  rec('④-390 펼침 자동 스크롤(v23.169 ②) — 접이식을 누르면 그 자리로 이어서 내려 약관 12불릿 전체가 고정 CTA 위에 들어옴(scrollGap 0 · 힌트 0) · 스크롤 시 헤더 아래 1px 구분선(#DDE1E6)+옅은 그림자(흰 페이드 0)',
    autoOpen.gap === 0 && autoOpen.hint === false && stuckHead?.h === '1px' && stuckHead?.bg === 'rgb(221, 225, 230)' && stuckHead?.img === 'none',
    `scrollTop=${autoOpen.scrollTop} gap=${autoOpen.gap} hint=${autoOpen.hint} · stuck after ${JSON.stringify(stuckHead)}`);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(600);
  const PO = await readPay();
  const hintAtTop = PO.hint;
  const hintState = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const el = document.querySelector('[data-testid="pro-scroll-hint"]');
    const sticky = el ? el.closest('div.sticky') ?? el.parentElement?.parentElement : null;
    return { hint: Boolean(el), text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(), insideFooter: Boolean(el && sticky), scrollGap: dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null };
  });
  const hintAfterBottom = await p.evaluate(async () => {
    const dlg = document.querySelector('[role="dialog"]');
    if (dlg) dlg.scrollTop = dlg.scrollHeight;
    await new Promise((r) => setTimeout(r, 350));
    return Boolean(document.querySelector('[data-testid="pro-scroll-hint"]'));
  });
  rec('④-390 스크롤 힌트 — 사용자가 맨 위로 올려 스크롤이 남았을 때만 고정 CTA 바 안쪽 위에 \'아래로 더 보기 ▾\' 알약(12px · 본문 비가림) · 끝까지 내리면 사라짐',
    hintAtTop === true && hintState.hint === true && hintState.text === '아래로 더 보기 ▾' && hintState.insideFooter === true && (hintState.scrollGap ?? 0) > 24 && hintAfterBottom === false,
    `top hint=${hintAtTop} text="${hintState.text}" inFooter=${hintState.insideFooter} gap=${hintState.scrollGap} afterBottom=${hintAfterBottom}`);
  /* v23.169 ⑤ — 05d 약관 펼침(맨 아래)을 라이브 기준으로 촬영(고지에 '데모용' 없음). */
  await shot(p, '05d-paywall-terms-open');
  const liveTerms = await p.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const note = d?.querySelector('[data-testid="pro-beta-note"]');
    const dlg = d; const r = dlg?.getBoundingClientRect();
    return { betaNote: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: r ? Math.round(r.height) : null, demo: /데모용/.test(note?.innerText ?? '') };
  });
  rec('④-390 05d 약관 펼침(라이브) — 고지 \'누르면 바로 켜져요\'(데모용 0 · 실서버 화면) · 대화상자 743 · 맨 아래까지 내려 약관 12불릿·데이터·복원 보임',
    /누르면 바로 켜져요/.test(liveTerms.betaNote) && liveTerms.demo === false && liveTerms.h === 743, `note "${liveTerms.betaNote}" h=${liveTerms.h} demo=${liveTerms.demo}`);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(300);
  const facts = ['실결제 없이 이 기기에서만 30일 체험해요.', '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.', '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.', '웹앱이라 스토어 결제는 아직 없어요.', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', '총무 1명 결제로 일행 최대 10명이 함께 써요.', '안드로이드는 Google Play에서 결제와 환불을 처리해요.', '아이폰 앱은 App Store 앱 내 결제로 결제하고 환불도 App Store에서 처리해요.', '웹은 웹 결제로 결제하고 환불은 고객센터로 요청해요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).', '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도'];
  const joined = PO.lis.join(' | ');
  const TGrp = await p.evaluate(() => ({ groups: [...document.querySelectorAll('[data-testid="pro-terms-groups"] > div')].map((g) => g.querySelectorAll('li').length) }));
  rec(
    "④-390 펼침 — 약관 불릿 12건(5/5/2) 모두 마침표 · '해지' 0 · 12번에 '30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.' · 12사실 누락 0 · 3묶음 · 견본 → 기준 문단 → 정산 → 약관 순 · 접이식 1개 열림 · 넘침 0",
    PO.details.length === 1 && PO.details[0]?.open === true && PO.liCount === 12 && JSON.stringify(TGrp.groups) === '[5,5,2]' && !/결제·해지|해지·환불/.test(joined) && PO.lis.every((t) => t.endsWith('.')) && PO.lis[11]?.includes('30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.') && PO.lis[11]?.includes('패스 복원') && facts.every((f) => joined.includes(f)) &&
      PO.vsVisible === true && (PO.vs?.t ?? 0) < (PO.report?.t ?? 0) && PO.basis?.text === '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' && /마지막 날 정산/.test(PO.paid?.text ?? '') && /정산 리포트/.test(PO.report?.text ?? '') && /오프라인 팩/.test(PO.offline?.text ?? '') && PO.arrowUp === 0 && PO.scrollW <= 390,
    `open=${PO.details[0]?.open} li ${PO.liCount} groups ${JSON.stringify(TGrp.groups)} 해지표현=${(/결제·해지|해지·환불/.test(joined) ? 1 : 0)} 마침표 ${PO.lis.filter((t) => t.endsWith('.')).length}/12 누락 ${facts.filter((f) => !joined.includes(f)).length} li12 "${(PO.lis[11] ?? '').slice(0, 60)}" · vs "${(PO.vs?.text ?? '').slice(0, 20)}" · basis "${(PO.basis?.text ?? '').slice(0, 30)}"`,
  );
  await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
  await p.waitForTimeout(350);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const sampleR = await p.evaluate(() => { const txt = (document.querySelector('[data-testid="sample-report-page"]')?.innerText ?? '').replace(/\s+/g, ' '); return { sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), page: Boolean(document.querySelector('[data-testid="sample-report-page"]')), badge: Boolean(document.querySelector('[data-testid="sample-preview-badge"]')), text: txt.slice(0, 60), jichul: /이름 지출\(₩\) 부담\(₩\) 잔액\(₩\)/.test(txt), oldNael: /(^|\s)냄(\s|$)/.test(txt), approx: txt.includes('≈ ₩912,000'), eq: txt.includes('= ₩912,000') }; });
  await shot(p, '05c-sample-report');
  rec("④ 05c-sample-report — 견본 버튼 → 샘플 리포트 시트 · 예시 배지 · 표 헤더 '지출(₩) · 부담(₩) · 잔액(₩)' · 환산 '≈ ₩912,000'", sampleR.sheet && sampleR.page && sampleR.badge && sampleR.jichul && !sampleR.oldNael && sampleR.approx && !sampleR.eq, `sheet=${sampleR.sheet} page=${sampleR.page} badge=${sampleR.badge} 지출=${sampleR.jichul} 옛냄=${sampleR.oldNael} ≈=${sampleR.approx} ==${sampleR.eq} "${sampleR.text}"`);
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
console.log(`\n==== v23.169 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
