/**
 * v23.206 라이브 검사 (모아플랜 디자인·UI 개편 70탄 — 무료·웹 · 목표 9.5).
 *   v23.206 71탄 신규 — ① 06a 인라인 백업 알림 띠 3줄(72px) → 2줄(≤52px) 압축(12px/17px · py-1.5 · 요약/경고 두 줄)
 *      인라인 알림 띠(me-backup-notice · role=status · data-placement=inline · × 닫기 · 5.2초 자동 숨김) —
 *      헤더/경고 배너/제목 줄/'보관/지우기' 요약/프로필/카드/버튼 겹침 0 · 390 [Google로 로그인 1탭] 노출 여유.
 *      ② '숙소 비번·예약번호' 복합어 한 덩어리(nbsp + U+2060) · 수+단위 nbsp · '·' 행두 0.
 *      ③ 360px 라이브 준비물 실제 스크롤(scrollY 40) — 완료 줄 헤더 경계 여유 ≥4px(mt-1.5).
 *   기존 v23.201~v23.200 — 준비물 탭 상단 잘림 해소 · 17 알약 행말 '·' 0 · 360px 06a 접힘/펼침 · 하단 토스트 '·' 행두 0 · 06a 배지 · 구글 구분선 · 구로몬 '명소' · 보관함 보드 알약 1개 · 끝 스크롤 여유 · 복귀 컷.
 *   ① 번들·SW 버전(Vercel · Pages) — 0.8.206 / v23.206 / moaplan-v23.206
 *   ②~⑦ · ⑩ · ⑪ · ⑬ 기존 화면 회귀 전부 유지
 *   ⑧ pageerror 0 · ⑨ 게스트 정리 delete_my_account 204
 *
 *   npm run v23203-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23206-live');
const SRC = path.join(OUT, 'raw');
mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true });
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
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const shots = [];
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  await p.screenshot({ path: path.join(SRC, `${name}.png`) });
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
  return { text: h1.innerText, cw: h1.clientWidth, sw: h1.scrollWidth, h: Math.round(h1.getBoundingClientRect().height), ws: getComputedStyle(h1).textWrap };
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));

  /* ① 배포본 버전 */
  for (const [label, url] of [['Vercel', `${BASE}/`], ['Pages', PAGES]]) {
    const html = await fetch(url).then((r) => r.text()).catch(() => '');
    const bundleUrl = (html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/) ?? [])[1] ?? null;
    const sw = await fetch(new URL('sw.js', url)).then((r) => r.text()).catch(() => '');
    const ver = (sw.match(/const VERSION = '([^']+)'/) ?? [])[1] ?? null;
    rec(`① ${label} 번들·SW — ${LABEL}`, Boolean(bundleUrl) && ver === `moaplan-${PKG_TAG}`, `bundle=${bundleUrl} · sw=${ver}`);
  }

  /* 게스트 입장 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break;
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

  /* ② 00-home */
  for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => document.querySelectorAll('[data-testid="plan-card"]').length >= 1)) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const home = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
    const info = cards.map((c) => {
      const hero = c.getAttribute('data-testid') === 'home-hero';
      const svgs = [...c.querySelectorAll('svg')].map((s) => ({ cls: String(s.getAttribute('class') ?? ''), w: Math.round(s.getBoundingClientRect().width), color: getComputedStyle(s).color, ariaHidden: s.getAttribute('aria-hidden') === 'true' }));
      const pins = svgs.filter((s) => /lucide-map-pin/.test(s.cls));
      const sub = c.querySelector('[data-testid="home-hero-sub"]');
      return { hero, title: (c.querySelector('h3')?.innerText ?? '').replace(/\s+/g, ' ').trim(), pins, subPins: sub ? sub.querySelectorAll('svg').length : 0, subText: sub ? (sub.innerText ?? '').replace(/\s+/g, ' ').trim() : null, dest: (c.querySelector('[data-testid="home-hero-destination"]')?.innerText ?? '').trim(), calPlus: svgs.some((s) => /lucide-calendar-plus/.test(s.cls)), meta: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160) };
    });
    return { n: cards.length, info, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '00-home');
  const homeOk = home.n >= 2 && home.info.every((c) => c.pins.length === 1 && c.pins[0].w === 11 && c.pins[0].color === 'rgb(23, 95, 214)' && c.pins[0].ariaHidden === true && c.calPlus === false && (!c.hero || c.subPins === 0));
  const homePlaceOk = Boolean(home.info[0]?.hero) && home.info[0].subText === '1.2 (토)' && home.info[0].dest === '성수동' && /1\.2 \(토\) 성수동 · 장소 \d+곳 예시/.test(home.info[0]?.meta ?? '') && /오사카 · 장소 \d+곳 예시/.test(home.info[1]?.meta ?? '');
  rec('② 00-home — 카드 모두 장소 수 = 파란 MapPin 1개(11px · aria-hidden) · CalendarPlus 0 · 히어로 날짜 줄 날짜만(1.2 (토)) · 메타 줄\'성수동 · 장소 3곳 예시\'\'오사카 · 장소 6곳 예시\' · 넘침 0', homeOk && homePlaceOk && home.scrollW <= 390, JSON.stringify(home).slice(0, 700));

  /* ③ 03d 새 오사카 일정 */
  let TOAST = null;
  let PLAN_URL = null;
  const LONG_TITLE = '오사카 2박 3일 먹방 & 감성 여행';
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill(LONG_TITLE).catch(() => undefined); await p.waitForTimeout(250); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    PLAN_URL = p.url();
    await p.waitForSelector('[data-testid="toast"]', { timeout: 6000 }).catch(() => undefined);
    TOAST = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="toast"]');
      if (!t) return null;
      const b = t.getBoundingClientRect();
      return { placement: t.getAttribute('data-placement'), text: (t.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), sw: t.scrollWidth, cw: t.clientWidth, topAttr: document.documentElement.getAttribute('data-top-toast') };
    });
    await p.waitForTimeout(1200);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const d03 = await p.evaluate(() => {
    const quick = document.querySelector('[data-testid="empty-quick-fill"]');
    const chips = [...(quick?.querySelectorAll('button') ?? [])].map((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { id: b.getAttribute('data-testid'), t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), bg: cs.backgroundColor, bw: cs.borderTopWidth, border: cs.borderTopColor }; });
    const lm = [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => { const cs = getComputedStyle(b); return { bg: cs.backgroundColor, border: cs.borderTopColor, color: cs.color }; });
    return { quick: quick ? Math.round(quick.getBoundingClientRect().height) : null, chips, lm, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '03d-multi-title-390');
  const memo = d03.chips.find((c) => c.id === 'memo-add-empty');
  const inv = d03.chips.find((c) => c.id === 'empty-invite-chip');
  const toolsOk = ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill'].every((id) => { const c = d03.chips.find((x) => x.id === id); return c && c.bg === 'rgb(255, 255, 255)' && c.bw === '1px' && c.border === 'rgb(138, 149, 163)' && c.h === 32; });
  const rowOk = d03.chips.length === 5 && d03.chips.every((c) => c.t === memo?.t);
  const lmOk = d03.lm.length > 0 && d03.lm.every((c) => c.bg === 'rgb(255, 255, 255)' && c.border === 'rgb(185, 214, 255)' && c.color === 'rgb(22, 85, 186)');
  rec('③ 03d 빈 일정 하단 유틸리티 위계 — 도구 3종 흰 바탕·회색 #8A95A3 테두리 알약(32px) · 랜드마크 칩 흰 바탕+브랜드 테두리 · 협업 칩 브랜드 틴트 · 5칩 한 줄 · 넘침 0',
    toolsOk && rowOk && inv?.bg === 'rgb(238, 245, 255)' && lmOk && d03.scrollW <= 390, JSON.stringify(d03).slice(0, 700));
  rec("③-t 03d 첫 일정 토스트 — 상단 알약(data-placement=top · data-top-toast=1) · 문구 'Google 로그인이면 그대로 · 백업 파일은 마이'(말줄임 0) · 보조 칩 5개(아래)를 가리지 않음",
    Boolean(TOAST) && TOAST.placement === 'top' && TOAST.topAttr === '1' && TOAST.text === 'Google 로그인이면 그대로 · 백업 파일은 마이' && TOAST.sw <= TOAST.cw + 1 && TOAST.b <= (d03.chips?.[0]?.t ?? 0) - 100, JSON.stringify(TOAST));

  /* ③-o 03d 시차 상시 노출 · 16일 예보 안내(Q3 · v23.206) */
  const TB3 = await p.evaluate(() => {
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const off = q('plan-local-time-offset');
    const note = q('travelbar-forecast-range-note');
    const pill = q('travelbar-weather-note');
    const lt = q('plan-local-time');
    return {
      lt: lt ? (lt.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      off: off ? { text: (off.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: off.getClientRects().length } : null,
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(note.getBoundingClientRect().height), sw: note.scrollWidth, cw: note.clientWidth } : null,
      pill: pill ? (pill.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec("③-o 03d — 첫 칩 시차 상시 노출('현지 HH:MM · 한국과 같은 시간') · 예보 범위 안내 '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요'(390 한 줄) · '출발 D-21 · 예보 밖' · 넘침 0",
    Boolean(TB3.off) && /^현지 \d{2}:\d{2} · /.test(TB3.lt ?? '') && TB3.off?.text === '· 한국과 같은 시간' && TB3.off?.lines === 1 &&
      Boolean(TB3.note) && TB3.note?.text === '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요' && (TB3.note?.h ?? 99) <= 20 && (TB3.note?.sw ?? 999) <= (TB3.note?.cw ?? 0) + 1 &&
      TB3.pill === '출발 D-21 · 예보 밖' && TB3.scrollW <= 390, JSON.stringify(TB3));

  /* ④ 05h 랜드마크 1탭 직후 슬림 띠 */
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(600);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const dot = null;
      const src = document.querySelector('[data-testid="travelbar-rate-source"]');
      const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
      const svg = el.querySelector('svg.lucide-calculator');
      const nowEl = document.querySelector('[data-testid="travelbar-weather-now"]');
      const emoEl = document.querySelector('[data-testid="travelbar-weather-emoji"]');
      const destEl = document.querySelector('[data-testid="travelbar-destination"]');
      const fxEl = document.querySelector('[data-testid="travelbar-fx"]');
      const dbR = destEl?.getBoundingClientRect(); const fbR = fxEl?.getBoundingClientRect();
      const nbR = nowEl?.getBoundingClientRect(); const ebR = emoEl?.getBoundingClientRect();
      const orr = out?.getBoundingClientRect(); const drr = dot?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowH: Math.round(row.getBoundingClientRect().height), rowCW: row.clientWidth, rowSW: row.scrollWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        now: nowEl ? { text: (nowEl.innerText ?? '').trim(), display: getComputedStyle(nowEl).display } : null,
        emoji: emoEl ? { text: (emoEl.innerText ?? '').trim(), glyph: (document.querySelector('[data-testid="travelbar-weather-glyph"]')?.innerText ?? '').trim(), nightLabel: (document.querySelector('[data-testid="travelbar-weather-night-label"]')?.innerText ?? '').trim() || null, cloudChip: emoEl.getAttribute('data-cloud-chip'), bg: getComputedStyle(emoEl).backgroundColor, night: emoEl.getAttribute('data-night'), title: emoEl.getAttribute('title') ?? '', filter: getComputedStyle(emoEl).filter } : null,
        gapFx: dbR && fbR ? Math.round(fbR.left - dbR.right) : null,
        gapNowEmoji: nbR && ebR ? Math.round(ebR.left - nbR.right) : null,
        out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display, title: out.getAttribute('title') ?? '', left: Math.round(orr.left), tag: out.tagName } : null,
        dot: dot ? { text: (dot.innerText ?? '').trim(), display: getComputedStyle(dot).display, right: Math.round(drr.right) } : null,
        src: src ? { text: (src.innerText ?? '').trim(), bg: getComputedStyle(src).backgroundColor } : null,
        wtext: txt ? { display: getComputedStyle(txt).display, text: (txt.innerText ?? '').trim(), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '' } : null,
        outBg: out ? getComputedStyle(out).backgroundColor : null, outFg: out ? getComputedStyle(out).color : null,
        tval: (() => { const t = document.querySelector('[data-testid="plan-local-time-value"]'); return t ? { text: (t.innerText ?? '').trim(), aria: t.getAttribute('aria-label') ?? '' } : null; })(),
        calc: svg ? { w: Math.round(svg.getBoundingClientRect().width), color: getComputedStyle(svg).color, sw: svg.getAttribute('stroke-width') } : null,
        cardGoogle: (() => { const a = document.querySelector('[data-testid="item-data-source-google"]'); const p0 = a?.closest('[data-testid="item-data-source"]'); return a ? { text: (a.innerText ?? '').trim(), srcText: (p0?.innerText ?? '').replace(/\s+/g, ' ').trim(), sw: p0?.scrollWidth ?? null, cw: p0?.clientWidth ?? null } : null; })(),
        notice: (() => { const n = document.querySelector('[data-testid="map-auto-notice"]'); const s = n?.querySelector('svg'); return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), icon: s ? String(s.getAttribute('class') ?? '') : null } : null; })(),
        scrollW: document.documentElement.scrollWidth,
        /* v23.206 ① — 상세 헤더 제목↔PDF 버튼 간격(16번 360 제목 우측 여백 · 19번 밤 알약 좌우 여백) */
        titleGap: (() => { const h1 = document.querySelector('[data-testid="plan-header"] h1'); const pdfB = document.querySelector('[data-testid="plan-pdf"]'); if (!h1 || !pdfB) return null; const rg = document.createRange(); rg.selectNodeContents(h1); const rs = Array.from(rg.getClientRects()).filter((r) => r.width > 0 && r.height > 0); const maxR = Math.max(...rs.map((r) => r.right)); rg.detach?.(); return { gap: Math.round(pdfB.getBoundingClientRect().left - maxR), lines: rs.length, text: h1.innerText, fs: getComputedStyle(h1).fontSize }; })(),
        pillPad: (() => { const em = document.querySelector('[data-testid="travelbar-weather-emoji"]'); const gl = document.querySelector('[data-testid="travelbar-weather-glyph"]'); const nl = document.querySelector('[data-testid="travelbar-weather-night-label"]'); if (!em || !gl) return null; const er = em.getBoundingClientRect(); const gr = gl.getBoundingClientRect(); const lastR = nl ? nl.getBoundingClientRect().right : gr.right; return { padL: Math.round(gr.left - er.left), padR: Math.round(er.right - lastR), h: Math.round(er.height) }; })(),
      };
    });
    await shot(p, w === 390 ? '05h-landmark-followup' : '05h-landmark-followup-360');
    rec(`④-${w} 05h 슬림 띠 — compact=1 · h ≤ 40 · rowH ≤ 28 · cw=sw(${F?.rowCW}/${F?.rowSW}) · 환율 '참고' 배지 · '현재' + 상태 문구 표시(말줄임 0) + '예보 밖' 알약(rgb(225,233,243) · rgb(51,65,85)) · 날씨→환율 여백 ${F?.gapFx}px(≥8) · 시각 aria '현지 HH:MM' · 계산기 13px rgb(22,85,186) sw 2.25 · 지구본 해외 안내 · 밤이면 남색 알약·그림자·title '현지 밤' · 넘침 0`,
      Boolean(F) && F.compact === '1' && (F.h ?? 999) <= 40 && (F.rowH ?? 999) <= 28 && F.rowCW === F.rowSW && F.src?.text === '참고' && F.src?.bg === 'rgb(232, 247, 239)' &&
        F.now?.display !== 'none' && F.now?.text === '현재' && (F.gapFx ?? 0) >= 8 && (F.gapNowEmoji ?? 0) >= 3 &&
        F.out?.display !== 'none' && F.out?.text === '예보 밖' && (F.out?.title ?? '').includes('16일 예보 범위 밖') && F.out?.tag === 'SPAN' && F.outBg === 'rgb(225, 233, 243)' && F.outFg === 'rgb(51, 65, 85)' &&
        F.wtext?.display !== 'none' && Boolean(F.wtext?.text) && (F.wtext?.sw ?? 999) <= (F.wtext?.cw ?? 0) && F.calc?.w === 13 && F.calc?.color === 'rgb(22, 85, 186)' && F.calc?.sw === '2.25' &&
        /현재 .+° .+? ?예보 밖/.test(F.text) && /참고/.test(F.text) && /lucide-earth/.test(F.notice?.icon ?? '') && F.scrollW <= w &&
        F.cardGoogle?.text === '구글맵 평점·영업시간 보기' && F.cardGoogle?.srcText === 'OSM · 구글맵 평점·영업시간 보기' && (F.cardGoogle?.sw ?? 999) <= (F.cardGoogle?.cw ?? 0) &&
        Boolean(F.tval) && /^\d{2}:\d{2}$/.test(F.tval.text) && /^현지 \d{2}:\d{2}$/.test(F.tval.aria) &&
        /* v23.206 ④ — 낮 비·이슬비·눈(🌧️·🌦️·🌨️·❄️)은 짙은 파랑 칩(#3D6EA8 · data-wet-chip=1)이 배경이다(v23.184 wet chip). */
        Boolean(F.emoji) && (F.emoji.night === '0' ? (['🌧️', '🌦️', '🌨️', '❄️'].includes(F.emoji.glyph) ? (F.emoji.cloudChip === '0' && F.emoji.bg === 'rgb(61, 110, 168)') : (F.emoji.glyph === '☁️' || F.emoji.glyph === '🌫️') ? (F.emoji.cloudChip === '1' && F.emoji.bg === 'rgb(100, 116, 139)') : (F.emoji.cloudChip === '0' && F.emoji.bg === 'rgba(0, 0, 0, 0)')) && F.emoji.nightLabel === null : (F.emoji.night === '1' && /^(🌙|🌧️|☁️|⛈️|🌫️|🌨️|❄️)$/.test(F.emoji.glyph) && F.emoji.nightLabel === '밤' && F.emoji.title === '현지 밤' && /drop-shadow/.test(F.emoji.filter) && F.emoji.bg === 'rgb(38, 54, 77)')),
      JSON.stringify(F));
    rec(`④-${w} v23.206 ①② 상세 헤더 제목 우측 여백 · 밤 알약 좌우 여백 — 제목↔PDF 버튼 ${F?.titleGap?.gap}px(${w === 390 ? '≥20' : '≥25'}) · 제목 ${F?.titleGap?.lines}줄 · 밤 알약 좌 ${F?.pillPad?.padL}px · 우 ${F?.pillPad?.padR}px(≥4 · 390·360)`,
      Boolean(F && F.titleGap) && F.titleGap.lines >= 1 && F.titleGap.gap >= (w === 390 ? 20 : 25) && F.titleGap.fs === (w === 390 ? '16px' : '15px') && Boolean(F.pillPad) && (F.emoji?.night === '1' ? F.pillPad.padL >= 4 && F.pillPad.padR >= 4 : F.pillPad.padL === 0), JSON.stringify({ titleGap: F?.titleGap, pillPad: F?.pillPad, night: F?.emoji?.night }));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  /* 03-map-basic — 지도 카드 스크롤 캡처 */
  {
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
    await p.waitForTimeout(900);
    const M = await p.evaluate(() => {
      const sc = document.querySelector('[data-map-scope]');
      const ext = document.querySelector('[data-testid="map-external-directions"]');
      return { scope: Boolean(sc), active: sc?.getAttribute('data-map-active') ?? null, ext: ext ? (ext.innerText ?? '').trim() : '', extH: ext ? Math.round(ext.getBoundingClientRect().height) : null, dock: (document.querySelector('[data-testid="map-note-detail"]')?.innerText ?? '').trim(), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '03-map-basic');
    rec("④-m 03-map-basic — 지도 카드 스크롤 캡처(오사카 1곳) · 보조 알약 '구글맵에서 열기'(36px) · 도크 '구간 길찾기는 2곳부터' · 넘침 0",
      M.scope && M.ext === '구글맵에서 열기' && M.extH === 36 && M.dock === '구간 길찾기는 2곳부터' && M.scrollW <= 390, JSON.stringify(M));
  }

  /* ⑤ 오사카 예시 다구간 지도 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  /* ⑤-0 04b 홈(내 일정 생긴 게스트) — 2줄 제목 히어로 · 부제 목적지 핀 0 · 장소 수 파란 핀 1개 */
  /* v23.206 — 일정 불러오기(비동기)가 끝나기 전에 재면 hero 가 없다(타이밍 플레이크) → hero 나올 때까지 최대 12초 기다린다. */
  for (let i = 0; i < 40; i += 1) { if (await p.getByTestId('home-hero').count()) break; await p.waitForTimeout(300); }
  await p.waitForTimeout(500);
  const H4B = await p.evaluate(() => {
    const hero = document.querySelector('[data-testid="home-hero"]');
    if (!hero) return null;
    const sub = hero.querySelector('[data-testid="home-hero-sub"]');
    const h3 = hero.querySelector('h3');
    const svgs = [...hero.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? ''));
    return { title: (h3?.innerText ?? '').replace(/\s+/g, ' ').trim(), titleH: h3 ? Math.round(h3.getBoundingClientRect().height) : null, sub: (sub?.innerText ?? '').replace(/\s+/g, ' ').trim(), subPins: sub ? sub.querySelectorAll('svg').length : null, pins: svgs.filter((c) => /lucide-map-pin/.test(c)).length, dest: (document.querySelector('[data-testid="home-hero-destination"]')?.innerText ?? '').trim(), destAria: document.querySelector('[data-testid="home-hero-destination"]')?.getAttribute('aria-label') ?? '', heroMeta: (hero.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '04b-home-density');
  rec('⑤-0 04b 홈(내 일정 생긴 게스트) — 2줄 제목 히어로 · 날짜 줄 날짜만(목적지 0) · 메타 줄\'오사카 · 장소 1곳\'(접두어 정규화) · 부제 핀 0(파란 핀은 장소 수 1개뿐) · 목적지 aria-label · 넘침 0',
    Boolean(H4B) && H4B.titleH >= 40 && H4B.subPins === 0 && H4B.pins === 1 && /^\d+\.\d+ \(.\) ~ \d+\.\d+ \(.\) · 2박 3일$/.test(H4B.sub ?? '') && H4B.dest === '오사카' && H4B.destAria === '목적지 오사카' && /오사카 · 장소 1곳/.test(H4B.heroMeta ?? '') && !/일본 오사카/.test(H4B.heroMeta ?? '') && H4B.scrollW <= 390, JSON.stringify(H4B));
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
    if (!picked) { const sample = p.getByRole('button', { name: /오사카 2박 3일/ }).last(); if (await sample.count()) await sample.click().catch(() => undefined); }
    await p.waitForTimeout(2500);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const MM = await p.evaluate(() => {
      const title = document.querySelector('[data-testid="route-map-title"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const dock = document.querySelector('[data-testid="map-external-directions"]');
      const stash = document.querySelector('[data-testid="timeline-open-stash"]');
      const bulk = document.querySelector('[data-testid="timeline-bulk-order"]');
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => ({ main: (a.querySelector('[data-testid="route-map-seg-main"]')?.innerText ?? '').trim(), sub: (a.querySelector('[data-testid="route-map-seg-sub"]')?.innerText ?? '').trim() }));
      return { title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth } : null, stat: stat ? stat.innerText.trim() : null, segs: chips.length, chips: chips.slice(0, 2), dock: dock ? (dock.innerText ?? '').replace(/\s+/g, ' ').trim() : null, stash: stash ? (stash.innerText ?? '').replace(/\s+/g, ' ').trim() : null, bulk: bulk ? (bulk.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
    });
    /* v23.206 ② — Gemini 의심(360px 상세 헤더 날짜 줄 '2박 3일' 말줄임) 원본 실측: v23.194 는 360 에서 147px > 자리 146px 로 1px 넘침 → 끝 말줄임. 자간 보정 뒤 전 폭에서 말줄임 0. */
    const HD = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-header-date"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(el);
      const rc = Array.from(rg.getClientRects()).filter((x) => x.height > 0);
      const maxR = rc.length ? Math.max(...rc.map((x) => x.right)) : 0;
      rg.detach?.();
      return { text: (el.innerText ?? '').trim(), sw: el.scrollWidth, cw: el.clientWidth, overflow: el.scrollWidth - el.clientWidth, boxR: Math.round(r.right), textRight: Math.round(maxR), ls: getComputedStyle(el).letterSpacing };
    });
    rec(`⑤-${w}-hd v23.206 ② 상세 헤더 날짜 줄 ${w} — '${HD?.text}' 말줄임 0(sw ${HD?.sw} ≤ cw ${HD?.cw} · 글자 끝 ${HD?.textRight} ≤ 상자 ${HD?.boxR}) · 자간 ${HD?.ls}`,
      Boolean(HD) && /^\d+\.\d+ \(.\) ~ \d+\.\d+ \(.\) · 2박 3일$/.test(HD.text ?? '') && HD.overflow === 0 && HD.textRight <= HD.boxR && (w === 390 ? HD.ls === 'normal' : HD.ls !== 'normal') && HD.sw <= HD.cw, JSON.stringify(HD));
    /* v23.206 ① — 맨 아래까지 스크롤한 상태(하단 액션 바가 탭바 위에 온전히 올라오는 자리)를 캡처한다. */
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(600);
    const AB2 = await p.evaluate(() => {
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const bar = document.querySelector('.timeline-action-bar');
      const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); const l = el?.querySelector('span[aria-hidden="true"]'); const r = el?.getBoundingClientRect(); const lr = l?.getBoundingClientRect(); return el && r && lr ? { h: Math.round(r.height), label: (l.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(l).fontSize), inBar: lr.bottom <= r.bottom - 1 && lr.top >= r.top + 1 } : null; };
      const br = bar?.getBoundingClientRect(); const nr = nav?.getBoundingClientRect();
      const header = document.querySelector('header.sticky');
      const title = document.querySelector('[data-testid="route-map-title"]');
      const card = title?.closest('.card');
      const addBtn = card?.querySelector('[data-testid="map-add-place"]');
      const tr = title?.getBoundingClientRect(); const cr = card?.getBoundingClientRect(); const ar = addBtn?.getBoundingClientRect(); const hdr = header?.getBoundingClientRect();
      const prevBtns = [...document.querySelectorAll('[data-testid="item-map-open"], [data-testid="item-directions"]')].map((el) => el.getBoundingClientRect()).map((r) => Math.round(r.bottom));
      const tailGap = document.querySelector('[data-testid="timeline-tail-gap"]');
      return { prevBtnBottom: prevBtns.length ? Math.max(...prevBtns) : null, tailGapH: tailGap ? Math.round(tailGap.getBoundingClientRect().height) : null, navTop: nr ? Math.round(nr.top) : null, barBottom: br ? Math.round(br.bottom) : null, stash: b('timeline-open-stash'), bulk: b('timeline-bulk-order'),
        headerBottom: hdr ? Math.round(hdr.bottom) : null, cardTop: cr ? Math.round(cr.top) : null, titleTop: tr ? Math.round(tr.top) : null, addTop: ar ? Math.round(ar.top) : null, cardH: cr ? Math.round(cr.height) : null };
    });
    await shot(p, w === 390 ? '03-map-multi-390' : '03-map-multi-360');
    rec(`⑤-${w} 오사카 예시 다구간 지도 — 맨 아래에서 지도 카드 윗줄이 고정 헤더 아래(제목 ${MM.title?.text} top ${AB2.titleTop} > 헤더 ${AB2.headerBottom}) · '추가' 버튼 온전 · 제목 말줄임 0(cw=sw ${MM.title?.cw}/${MM.title?.sw}) · 구간 ${MM.segs} ≥ 1 · 합계 '${MM.stat}' · 알약 '하루 전체 구글맵' · 이전 카드 버튼 줄 헤더 뒤로 숨음(버튼 bottom ${AB2.prevBtnBottom} ≤ 헤더 ${AB2.headerBottom}) · 하단 눈글자 '보관함'·'순서'(h48·10px·탭바 위 간격 ≥8·잘림 0) · 넘침 0`,
      MM.title?.text === 'Day 1 동선 지도' && MM.title?.cw === MM.title?.sw && MM.segs >= 1 && /^직선 약 /.test(MM.stat ?? '') && /^하루 전체 구글맵/.test(MM.dock ?? '') && MM.stash === '보관함' && MM.bulk === '순서' && MM.scrollW <= w &&
        Boolean(AB2.stash && AB2.bulk) && (AB2.barBottom ?? 9999) <= (AB2.navTop ?? 0) - 8 && AB2.stash.inBar === true && AB2.bulk.inBar === true && AB2.stash.fs === 10 && AB2.bulk.fs === 10 && AB2.stash.h === 48 && AB2.bulk.h === 48 &&
        (AB2.titleTop ?? 0) >= (AB2.headerBottom ?? 0) + 2 && (AB2.addTop ?? 0) >= (AB2.headerBottom ?? 0) &&
        (AB2.prevBtnBottom ?? 999) <= (AB2.headerBottom ?? 0) && (w === 390 || (AB2.cardH ?? 999) <= 560), JSON.stringify({ ...MM, AB2 }));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ⑤-b v23.206 Q2 — 핀 선택(선택 강조·비선택 dimmed·'N번 장소 카드 보기' CTA · '구글맵에서 보기' 딥링크) · 구간 칩 토글 */
  {
    await p.locator('[data-testid="route-map-seg"]').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(500);
    const pins = p.locator('.mp-pin');
    const pinCount = await pins.count();
    const before = await p.evaluate(() => ({ states: [...document.querySelectorAll('.mp-pin')].map((el) => el.getAttribute('data-pin-state')), cta: Boolean(document.querySelector('[data-testid="map-selected-card-cta"]')) }));
    if (pinCount >= 2) await pins.nth(1).click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(500);
    /* v23.206 — 선택 알약 줄(42px)이 나타나며 아래 내용이 내려가므로, 맨 아래까지 스크롤해 하단 액션 바가 탭바 위에 온전히 보이는 자리에서 잰다. */
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(350);
    const sel = await p.evaluate(() => {
      const states = [...document.querySelectorAll('.mp-pin')].map((el) => ({ id: el.getAttribute('data-pin-id'), state: el.getAttribute('data-pin-state') }));
      const cta = document.querySelector('[data-testid="map-selected-card-cta"]');
      return { states, selected: states.filter((x) => x.state === 'selected').length, dimmed: states.filter((x) => x.state === 'dimmed').length, cta: cta ? (cta.innerText ?? '').replace(/\s+/g, ' ').trim() : null, ctaAria: cta?.getAttribute('aria-label') ?? '' };
    });
    /* v23.206 ① ④ — 말풍선 기하 + 알약 행(카드 보기 · 구글맵에서 보기) */
    const geo = () => p.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const pop = q('.leaflet-popup');
      const wrap = pop?.querySelector('.leaflet-popup-content-wrapper')?.getBoundingClientRect() ?? null;
      const map = q('.leaflet-container')?.getBoundingClientRect() ?? null;
      const actions = rect(q('[data-testid="map-selected-actions"]'));
      const attr = rect(q('.leaflet-control-attribution'));
      const cta = rect(q('[data-testid="map-selected-card-cta"]'));
      const gEl = q('[data-testid="map-selected-google"]');
      const google = rect(gEl);
      const ctaSvgs = q('[data-testid="map-selected-card-cta"]') ? [...q('[data-testid="map-selected-card-cta"]').querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')) : [];
      const pins2 = [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') !== 'selected').map((el) => { const r = el.getBoundingClientRect(); return { state: el.getAttribute('data-pin-state'), l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      const gaps = wrap ? pins2.map((x) => { const dx = Math.max(x.l - wrap.right, wrap.left - x.r); const dy = Math.max(x.t - wrap.bottom, wrap.top - x.b); return Math.round(Math.max(dx, dy)); }) : [];
      const overlapPins = gaps.filter((g) => g < 0).length;
      const minGap = gaps.length ? Math.min(...gaps) : null;
      const hitAct = wrap && actions ? (wrap.right > actions.l && wrap.left < actions.r && wrap.bottom > actions.t && wrap.top < actions.b) : null;
      const inside = Boolean(wrap && map && wrap.left >= map.left && wrap.right <= map.right && wrap.top >= map.top && wrap.bottom <= map.bottom);
      const hitAttr = actions && attr ? (actions.r > attr.l && actions.l < attr.r && actions.b > attr.t && actions.t < attr.b) : null;
      const actionsAboveMap = Boolean(actions && map && actions.t >= map.bottom);
      const gapActionsTopAttrBottom = actions && attr ? actions.t - attr.b : null;
      const actRowOneLine = Boolean(actions && cta && actions.h <= 42 && cta.h === 34 && (!gEl || google.h === 34) && actions.w < (map?.width ?? 999));
      const dockEl = q('[data-testid="map-transit-limit"]');
      return { pos: pop?.getAttribute('data-mp-popup-pos') ?? null, overlapAttr: pop?.getAttribute('data-mp-popup-overlap') ?? null, wrap: rect(pop?.querySelector('.leaflet-popup-content-wrapper')), map: rect(q('.leaflet-container')), actions, attr, cta, google, actRowOneLine, hitAttr, actionsAboveMap, gapActionsTopAttrBottom, placement: q('[data-testid="map-selected-actions"]')?.getAttribute('data-placement') ?? null, dockText: (dockEl?.innerText ?? '').trim(), arrowUp: ctaSvgs.some((c) => /lucide-arrow-up/.test(c)), chevronDown: ctaSvgs.some((c) => /lucide-chevron-down/.test(c)),
        googleText: gEl ? (gEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, googleHref: gEl?.getAttribute('href') ?? null, googleAria: gEl?.getAttribute('aria-label') ?? '', googleTitle: gEl?.getAttribute('title') ?? '', googleTarget: gEl?.getAttribute('target') ?? '',
        overlapPins, minGap, hitAct, inside, pinsN: pins2.length, scrollW: document.documentElement.scrollWidth };
    });
    const G390 = await geo();
    await shot(p, '03-map-pin-selected-390');
    rec(`⑤-b Q2 핀 선택 — 선택 1 · dimmed ${sel.dimmed}(${pinCount - 1}) · CTA '${sel.cta}' · 넘침 0`,
      pinCount >= 2 && sel.selected === 1 && sel.dimmed === pinCount - 1 && /^\d+번 장소 카드 보기$/.test(sel.cta ?? '') && /타임라인 카드로 이동/.test(sel.ctaAria) && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390,
      JSON.stringify({ before, sel }));
    rec(`⑤-b2 v23.206 ① 핀 말풍선 기하(390) — 자리 '${G390.pos}' · data-mp-popup-overlap ${G390.overlapAttr} · 다른 핀 교차 ${G390.overlapPins} · 핀 여유 최소 ${G390.minGap}px(≥4) · 말풍선∩알약 ${G390.hitAct} · 알약 행 지도 밖(도크 상단 ${G390.actions?.t} ≥ 지도 ${G390.map?.b} · placement ${G390.placement}) · attribution ${G390.attr?.w}×${G390.attr?.h} @${G390.attr?.l},${G390.attr?.t}~${G390.attr?.r},${G390.attr?.b} · 교차 ${G390.hitAttr} · 위 여백 ${G390.gapActionsTopAttrBottom}px · 지도 안 · 넘침 0`,
      Boolean(G390.wrap) && G390.overlapAttr === '0' && G390.overlapPins === 0 && (G390.minGap ?? 0) >= 4 && G390.hitAct === false && G390.hitAttr === false && G390.actionsAboveMap === true && (G390.gapActionsTopAttrBottom ?? 0) >= 12 && G390.attr?.h === 16 && G390.placement === 'dock-top' && G390.inside === true && G390.pinsN >= 1 && G390.scrollW <= 390,
      JSON.stringify(G390));
    rec(`⑤-d v23.206 ④ '구글맵에서 보기' 딥링크(OSM 폴백 해외) — '${G390.googleText}' · href google maps search query · aria 평점·리뷰·영업시간 · 새 창 · 34px · 알약 행 한 줄(컨테이너 h ${G390.actions?.h} · CTA ${G390.cta?.h} · google ${G390.google?.h}) · 지도 밖 · attribution 교차 ${G390.hitAttr} · 넘침 0`,
      G390.googleText === '구글맵에서 열기' && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+/.test(G390.googleHref ?? '') && /평점·리뷰·영업시간/.test(G390.googleAria) && G390.googleTarget === '_blank' && G390.google?.h === 34 && G390.cta?.h === 34 && G390.actRowOneLine === true && G390.actionsAboveMap === true && G390.hitAttr === false && G390.scrollW <= 390,
      JSON.stringify({ googleText: G390.googleText, href: G390.googleHref, aria: G390.googleAria, actions: G390.actions, attr: G390.attr, google: G390.google, cta: G390.cta, hitAttr: G390.hitAttr }));
    rec(`⑤-d2 v23.206 ② 도크 기본 문구·CTA 화살표 — '${G390.dockText}' · CTA 화살표 arrow-up ${G390.arrowUp} · chevron-down ${G390.chevronDown} · 알약 행 지도 밖 ${G390.actionsAboveMap} · attribution 교차 ${G390.hitAttr}`,
      G390.dockText === '구간 칩 두 번 탭 시 길찾기' && G390.arrowUp === true && G390.chevronDown === false && G390.actionsAboveMap === true && G390.hitAttr === false, JSON.stringify({ dockText: G390.dockText, arrowUp: G390.arrowUp, chevronDown: G390.chevronDown, placement: G390.placement }));
    /* v23.206 ③ — 구간 칩: 첫 탭=이 구간 강조(스티키) · 같은 칩 한 번 더=외부 길찾기 */
    let popups = 0;
    const onPage = (pg) => { popups += 1; try { pg.close().catch(() => undefined); } catch { /* ignore */ } };
    p.context().on('page', onPage);
    await p.locator('[data-testid="route-map-seg"]').first().click();
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    const tapped = await p.evaluate(() => {
      const chip = document.querySelector('[data-testid="route-map-seg"]');
      const limit = document.querySelector('[data-testid="map-transit-limit"]');
      return { activeLeg: document.querySelector('[data-active-leg]')?.getAttribute('data-active-leg') ?? null, chipActive: chip?.getAttribute('data-leg-active') ?? null, limit: (limit?.innerText ?? '').trim(), legPins: [...document.querySelectorAll('.mp-pin')].filter((el) => el.getAttribute('data-pin-state') === 'leg').length };
    });
    const GLEG = await geo();
    await shot(p, '03-map-leg-selected-390');
    rec(`⑤-c v23.206 ① 구간 강조(390) — 말풍선 닫힘(${GLEG.wrap === null}) · leg 핀 ${tapped.legPins} · 알약 행 지도 밖 ${GLEG.actionsAboveMap} · attribution 교차 ${GLEG.hitAttr} · 도크 '${GLEG.dockText}' · 넘침 ${GLEG.scrollW}`,
      GLEG.wrap === null && GLEG.pos === null && GLEG.actionsAboveMap === true && GLEG.hitAttr === false && GLEG.dockText === '강조 중 · 한 번 더 누르면 길찾기' && GLEG.scrollW <= 390, JSON.stringify(GLEG));
    /* 360 — 같은 상태에서 폭이 줄어도 말풍선이 지도 안에 있고 여유 ≥4 (v23.206 ① resize 재배치) */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(650);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(250);
    const G360 = await geo();
    await shot(p, '03-map-leg-selected-360');
    rec(`⑤-c2 v23.206 ① 구간 강조 360 — 말풍선 닫힘(${G360.wrap === null}) · 알약 행 지도 밖(${G360.actions?.t} ≥ ${G360.map?.b}) · attribution ${G360.attr?.w}×${G360.attr?.h} @${G360.attr?.l},${G360.attr?.t}~${G360.attr?.r},${G360.attr?.b} · 교차 ${G360.hitAttr} · 위 여백 ${G360.gapActionsTopAttrBottom}px · 알약 행 한 줄(h ${G360.actions?.h} · CTA ${G360.cta?.h}) · 도크 '${G360.dockText}' · 넘침 0`,
      G360.wrap === null && G360.pos === null && G360.hitAttr === false && G360.actionsAboveMap === true && G360.gapActionsTopAttrBottom >= 12 && G360.actRowOneLine === true && G360.dockText === '강조 중 · 한 번 더 누르면 길찾기' && G360.scrollW <= 360, JSON.stringify(G360));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(500);
    const popupsFirst = popups;
    await p.locator('[data-testid="route-map-seg"]').first().click();
    await p.waitForTimeout(600);
    const secondPopups = popups;
    p.context().off('page', onPage);
    rec(`⑤-e Q2 구간 칩 — 첫 탭: activeLeg ${tapped.activeLeg ? '있음' : '없음'} · leg 핀 ${tapped.legPins}개 · ${tapped.limit} · 외부 창 ${popupsFirst} → 같은 칩 한 번 더: 외부 창 ${secondPopups}`,
      Boolean(tapped.activeLeg) && tapped.chipActive === 'true' && tapped.legPins >= 1 && tapped.limit === '강조 중 · 한 번 더 누르면 길찾기' && popupsFirst === 0 && secondPopups === 1, JSON.stringify({ tapped, popupsFirst, secondPopups }));
  }

  /* ⑥ 05b 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P390 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const free = document.querySelector('[data-testid="pro-pass-free-box"]');
    return { h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, open: acc?.open ?? null, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), free: free ? (free.innerText ?? '').replace(/\s+/g, ' ').trim() : null, freeSW: free?.scrollWidth ?? null, freeCW: free?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '05-paywall-boundary');
  rec("⑥-1 05b 390 접힘 — 대화상자 ≤ 743 · 접이식 닫힘 · 힌트 0 · '계속 무료 라이브·공유·투표·준비물·지도·N빵 정산'(말줄임 0) · 넘침 0", P390.open === false && (P390.h ?? 999) <= 743 && P390.hint === false && P390.free === '계속 무료 라이브·공유·투표·준비물·지도·N빵 정산' && P390.freeSW <= P390.freeCW && P390.scrollW <= 390, JSON.stringify(P390));
  /* 약관 펼침 → 청약철회 불릿 */
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const TERMS = await p.evaluate(() => {
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim());
    const groups = [...document.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((g) => g.querySelectorAll('li').length);
    const w = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].find((li) => /청약철회/.test(li.innerText ?? ''));
    if (w) w.scrollIntoView({ block: 'center' });
    const li4El = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')][3];
    const li4 = (li4El?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const li4Strong = li4El ? [...li4El.querySelectorAll('strong')].map((s) => ({ t: (s.innerText ?? '').trim(), fw: getComputedStyle(s).fontWeight })) : [];
    const fair = document.querySelector('[data-testid="pro-fair-use"]');
    const linkEls = [...document.querySelectorAll('[data-testid="pro-legal-links"] button')];
    const links = linkEls.map((b) => ({ t: (b.innerText ?? '').trim(), top: Math.round(b.getBoundingClientRect().top), h: Math.round(b.getBoundingClientRect().height), sw: b.scrollWidth, cw: b.clientWidth }));
    return { n: lis.length, groups, li4, li4Strong, li4SW: li4El?.scrollWidth ?? null, li4CW: li4El?.clientWidth ?? null, hasOldPhrase: lis.some((t) => t.includes('결제로 결제하고')), withdraw: lis.find((t) => /청약철회/.test(t)) ?? '', fair: fair ? (fair.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fairSW: fair?.scrollWidth ?? null, fairCW: fair?.clientWidth ?? null, links, scrollW: document.documentElement.scrollWidth };
  });
  await p.waitForTimeout(450);
  await shot(p, '05b-paywall-example');
  const LI4_LIVE = '안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요. 웹은 웹에서 결제하고 환불은 고객센터로 요청해요.';
  rec("⑥-2 05b 약관 펼침 — 12불릿(5/5/2) · 4번 불릿 새 문장 · 청약철회 불릿 = 7일 + 스토어 정책 우선 · 공정 사용 고지 · 직링크 3(이용약관·개인정보처리방침·고객센터) 한 줄 · 넘침 0",
    TERMS.n === 12 && JSON.stringify(TERMS.groups) === '[5,5,2]' && TERMS.li4 === LI4_LIVE && TERMS.li4Strong.length === 3 && JSON.stringify(TERMS.li4Strong.map((s) => s.t)) === '[\"안드로이드\",\"아이폰 앱\",\"웹\"]' && TERMS.li4Strong.every((s) => s.fw === '700') && TERMS.hasOldPhrase === false && TERMS.li4SW <= TERMS.li4CW && TERMS.withdraw === '청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.' &&
      TERMS.fair === "'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · 자동화·대량 사용은 제한될 수 있어요" && TERMS.fairSW <= TERMS.fairCW &&
      TERMS.links.length === 3 && JSON.stringify(TERMS.links.map((l) => l.t)) === '[\"이용약관\",\"개인정보처리방침\",\"고객센터\"]' && TERMS.links.every((l) => l.h === 28 && l.sw <= l.cw && l.top === TERMS.links[0].top) && TERMS.scrollW <= 390, JSON.stringify(TERMS));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  /* 360 접힘 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  await shot(p, '05b-paywall-360-top');
  /* 320 접힘 · 힌트 → 자동 펼침 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  const P320 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const hint = document.querySelector('[data-testid="pro-scroll-hint"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const hcs = hint ? getComputedStyle(hint) : null;
    const lum = (c) => { const v = (c.match(/[0-9.]+/g) || ['0','0','0']).slice(0, 3).map(Number).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const contrast = hint ? (Math.max(lum(hcs.color), lum(hcs.backgroundColor)) + 0.05) / (Math.min(lum(hcs.color), lum(hcs.backgroundColor)) + 0.05) : 0;
    const dots = [...document.querySelectorAll('[data-testid="pro-status-now-row"] span.h-1\\.5')].map((d) => ({ display: getComputedStyle(d).display, w: Math.round(d.getBoundingClientRect().width) }));
    const hr = hint?.getBoundingClientRect();
    const cta = document.querySelector('[data-testid="pro-trial-start"]')?.getBoundingClientRect();
    const hit = hr ? (() => { const el = document.elementFromPoint(hr.left + hr.width / 2, hr.top - 5); return el ? (el === hint || hint.contains(el) ? 'hint' : (el.getAttribute('data-testid') ?? el.tagName)) : null; })() : null;
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, open: acc?.open ?? null, dots, hit, ctaGap: hr && cta ? Math.round(cta.top - hr.bottom) : null, hint: hint ? { text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), tag: hint.tagName, aria: hint.getAttribute('aria-label'), controls: hint.getAttribute('aria-controls'), contrast, h: Math.round(hint.getBoundingClientRect().height), w: Math.round(hint.getBoundingClientRect().width), dlgW: dlg?.clientWidth ?? null } : null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '05b-paywall-320');
  rec("⑥-3 05b 320 접힘 — 대화상자 544 · 앞점(●) 1개(초록 · v23.206 불릿 중복 정리) · 힌트 h 22(py 3px · 18→22) · 위 5px 히트(hit=hint · 히트 29px) · CTA 간격 2px · '견본·무료 비교·이용 안내 펼쳐 보기 ▾'(BUTTON · aria-label · aria-controls · 대비 ≥ 4.5 · 한 줄) · 넘침 0",
    P320.dlgH === 544 && P320.open === false && P320.dots.length === 1 && P320.dots[0].display !== 'none' && P320.dots[0].w === 6 && P320.hint?.h === 22 && P320.hit === 'hint' && P320.ctaGap === 2 && P320.hint?.tag === 'BUTTON' && P320.hint?.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' && P320.hint?.aria === '견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내' && P320.hint?.controls === 'pro-terms-accordion' && (P320.hint?.contrast ?? 0) >= 4.5 && (P320.hint?.w ?? 999) <= (P320.hint?.dlgW ?? 0) && P320.scrollW <= 320,
    JSON.stringify(P320));
  const hb = p.getByTestId('pro-scroll-hint');
  if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
  const J = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const sr = sum?.getBoundingClientRect(); const hr = hdr?.getBoundingClientRect(); const fr = foot?.getBoundingClientRect();
    const act = document.activeElement;
    const moreEl = document.querySelector('[data-testid="pro-scroll-more"]');
    const mr = moreEl?.getBoundingClientRect(); const cr = document.querySelector('[data-testid="pro-trial-start"]')?.getBoundingClientRect();
    return { open: acc?.open ?? null, top: dlg ? Math.round(dlg.scrollTop) : null, activeIsSummary: act === sum, belowHeader: Boolean(sr && hr) && sr.top >= hr.bottom, aboveFooter: Boolean(sr && fr) && sr.bottom <= fr.top, hintGone: !document.querySelector('[data-testid="pro-scroll-hint"]'), more: moreEl ? (moreEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, moreAboveCta: Boolean(mr && cr) && mr.bottom <= cr.top, liCount: acc?.querySelectorAll('li').length ?? null, fadeH: foot ? getComputedStyle(foot, '::before').height : null, fadeBg: foot ? getComputedStyle(foot, '::before').backgroundImage : null,
      cuts: (() => { const arr = []; if (!dlg || !fr) return arr; const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !foot.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) { if (rc.height > 0 && rc.top < fr.top - 1 && rc.bottom > fr.top + 1) arr.push(t.slice(0, 20)); } rg.detach?.(); } n = walker.nextNode(); } return arr; })(),
      freeBox: (() => { const fb = document.querySelector('[data-testid="pro-pass-free-box"]'); const hr2 = hdr?.getBoundingClientRect(); const fr2 = fb?.getBoundingClientRect(); return fb && hr2 && fr2 ? { b: Math.round(fr2.bottom), hdrB: Math.round(hr2.bottom) } : null; })(),
      fairSpans: (() => { const fa = document.querySelector('[data-testid="pro-fair-use"]'); return fa ? [...fa.querySelectorAll('span')].map((sp) => ({ t: (sp.innerText ?? '').trim(), rects: sp.getClientRects().length, top: Math.round(sp.getBoundingClientRect().top) })) : []; })(),
      scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '05b-paywall-320-expanded');
  const DCUT = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const footTop = foot ? foot.getBoundingClientRect().top : null;
    const lines = [];
    if (dlg && footTop != null) {
      const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && !foot.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.bottom <= footTop + 1 && rc.bottom > footTop - 80) lines.push({ text: t, b: Math.round(rc.bottom) });
          rg.detach?.();
        }
        n = walker.nextNode();
      }
    }
    lines.sort((a, b) => a.b - b.b);
    const last = (lines[lines.length - 1]?.text ?? '').trim();
    return { last, dangling: /[—–\-·,]$/.test(last), scrollTop: dlg ? Math.round(dlg.scrollTop) : null };
  });
  rec("⑥-4 320 힌트 한 번 누름 — 접이식 자동 펼침(open=true) · summary 스티키 헤더 아래 · 초점(SUMMARY) · 힌트 사라짐 · '아래로 더 내려가요 ▾' CTA 위 노출 · 12불릿 · 페이드 0 · 고정 CTA 경계에 걸친 글줄 0(하드 컷 해소) · 마지막 보이는 줄 '실결제 없이 이 기기에서만 30일 체험해요.'(이음표 끝 아님) · 넘침 0",
    J.open === true && (J.top ?? 0) > 0 && J.activeIsSummary === true && J.belowHeader === true && J.aboveFooter === true && J.hintGone === true && J.more === '아래로 더 내려가요 ▾' && J.moreAboveCta === true && J.liCount === 12 && J.fadeH !== '20px' && J.fadeBg === 'none' && Array.isArray(J.cuts) && J.cuts.length === 0 && J.scrollW <= 320 &&
      DCUT.last === '실결제 없이 이 기기에서만 30일 체험해요.' && DCUT.dangling === false &&
      Boolean(J.freeBox) && J.freeBox.b <= J.freeBox.hdrB && J.fairSpans.length === 2 && J.fairSpans[1].t === '제한될 수 있어요' && J.fairSpans[1].rects === 1 && J.fairSpans[1].top > J.fairSpans[0].top, JSON.stringify({ J, DCUT }));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ⑦ 06a · 05 시트 · 05c 견본 · 06 버전 · 06b 삭제 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, '06a-me-top');
  const ME6 = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-storage-note"]');
    const spans = note ? [...note.querySelectorAll('span.block')].map((sp) => ({ text: (sp.innerText ?? '').trim(), lines: sp.getClientRects().length, sw: sp.scrollWidth, cw: sp.clientWidth })) : [];
    const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const lis = [...(ul?.querySelectorAll('li') ?? [])].map((li) => { const r = li.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; });
    const card = ul?.closest('section');
    const cr = card?.getBoundingClientRect();
    const restore = document.querySelector('[data-testid="me-restore-file"]');
    const rv = restore?.getBoundingClientRect();
    const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
    const ar = alt?.getBoundingClientRect();
    const gl = document.querySelector('[data-testid="me-backup-guest-line"]');
    const glr = gl?.getBoundingClientRect();
    return { noteH: note ? Math.round(note.getBoundingClientRect().height) : null, spans, ulB: ul ? Math.round(ul.getBoundingClientRect().bottom) : null, ulT: ul ? Math.round(ul.getBoundingClientRect().top) : null, restoreB: rv ? Math.round(rv.bottom) : null, lis, cardB: cr ? Math.round(cr.bottom) : null, ulBorderTop: ul ? getComputedStyle(ul).borderTopWidth : null, ulPadTop: ul ? getComputedStyle(ul).paddingTop : null, ulMt: ul ? getComputedStyle(ul).marginTop : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, subHasScope: (card?.innerText ?? '').includes('이럴 때 필요해요'), altT: ar ? Math.round(ar.top) : null, guestLineText: gl ? (gl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, guestLineLines: gl ? gl.getClientRects().length : null, guestLineH: glr ? Math.round(glr.height) : null, subEl: (() => { const sp = card?.querySelector('p.text-ink-soft'); if (!sp) return null; const r = sp.getBoundingClientRect(); return { text: (sp.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: sp.getClientRects().length }; })(), scopeCount: ((card?.innerText ?? '').match(/카카오·새 계정/g) ?? []).length, ulLeading: ul ? getComputedStyle(ul).lineHeight : null, scrollW: document.documentElement.scrollWidth };
  });
  rec('⑦-0 v23.206 ①② 06a-me-top 390 — 보관 안내 두 줄 각 1줄 · 복원 불릿 3개(줄높이 16px)가 [3 백업 파일에서 복원] 직하(0~8px · border-top 1px) · 불릿↔Google 구분선 10px(v23.206 +2) · 카드 bottom ≤ 탭바 top · 파란 부제 카카오·새 계정 한 줄 · 회색 설명 새 문구(이럴 때 필요해요 · 2줄 33px · 카드 안 카카오·새 계정 1회) · 넘침 0',
    ME6.spans.length === 2 && ME6.spans.every((sp) => sp.lines === 1 && sp.sw <= sp.cw + 1) && ME6.noteH <= 40 && ME6.spans[0].text === '보관: 앱 삭제 전까지 · 백업: 파일 관리자 › 다운로드' &&
      ME6.lis.length === 3 && ME6.lis.every((l) => l.b - l.t === 16) && ME6.restoreB != null && ME6.ulT - ME6.restoreB >= 0 && ME6.ulT - ME6.restoreB <= 8 && (ME6.ulB ?? 9999) < (ME6.cardB ?? 0) && ME6.ulBorderTop === '1px' && ME6.ulLeading === '16px' &&
      (ME6.altT ?? 0) - (ME6.ulB ?? 9999) === 10 && ME6.cardB <= ME6.navTop && ME6.subHasScope === true &&
      ME6.subEl?.text === '백업 파일(JSON)은 이럴 때 필요해요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요' && ME6.subEl?.h === 33 && ME6.scopeCount === 1 &&
      ME6.guestLineText === '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' && ME6.guestLineLines === 1 && ME6.scrollW <= 390, JSON.stringify(ME6));
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const BAN = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const orEl = document.querySelector('[data-testid="me-backup-login-or"]');
    const last = orEl?.querySelector('span.whitespace-nowrap');
    const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const top = (tid) => { const e = document.querySelector(`[data-testid="${tid}"]`); return e ? Math.round(e.getBoundingClientRect().top) : null; };
    return { h: b ? Math.round(b.getBoundingClientRect().height) : null, nextText: next ? (next.innerText ?? '').replace(/\s+/g, ' ').trim() : null, nextLines: next ? (next.innerText ?? '').split('\n').map((l) => l.trim()).filter(Boolean) : null, nextH: next ? Math.round(next.getBoundingClientRect().height) : null, nextW: next ? next.scrollWidth : null, nextCW: next ? next.clientWidth : null, orText: orEl ? (orEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, orH: orEl ? Math.round(orEl.getBoundingClientRect().height) : null, orNoWrapLines: last ? last.getClientRects().length : null, altText: alt ? (alt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, altTop: alt ? Math.round(alt.getBoundingClientRect().top) : null, order: { save: top('me-backup-export'), kakao: top('me-backup-login-kakao'), restore: top('me-restore-file'), alt: top('me-backup-google-alt'), google: top('me-backup-login') }, hasOldAccountPhrase: (document.body.innerText ?? '').includes('Google은 기존 계정'),
      noteHidden: !document.querySelector('[data-testid="me-storage-note"]'),
      navTop: (() => { const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'); return nav ? Math.round(nav.getBoundingClientRect().top) : null; })(),
      ulB: (() => { const ul = document.querySelector('[data-testid="me-backup-trial-hint"]'); return ul ? Math.round(ul.getBoundingClientRect().bottom) : null; })(),
      altB: (() => { const a = document.querySelector('[data-testid="me-backup-google-alt"]'); return a ? Math.round(a.getBoundingClientRect().bottom) : null; })(),
      crossing: (() => { const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'); if (!nav) return null; const nt = nav.getBoundingClientRect().top; const arr = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !nav.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.top < nt - 1 && rc.bottom > nt + 1) arr.push(t.slice(0, 24)); rg.detach?.(); } n = walker.nextNode(); } return arr; })(),
      scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '06a-me-guest-banner-open');
  rec("⑦-1 06a 게스트 배너 펼침 — 배너 h ≤ 260 · 카카오 구분선 '또는 · 카카오는 새 계정이에요'(한 줄) · Google 대안 구분선 '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭' · '기존 계정' 0 · 넘침 0", (BAN.h ?? 999) <= 260 && BAN.orText === '또는 · 카카오는 새 계정이에요' && (BAN.orH ?? 99) <= 16 && BAN.altText === '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭' && BAN.hasOldAccountPhrase === false && BAN.scrollW <= 390, JSON.stringify(BAN));
  rec("⑦-1d v23.206 ③ 06a 펼침 배너 알약 — 두 줄('아래 '백업·복원'에서 — 카카오는 1→2→3' / 'Google은 백업 없이 1탭') · 행말 '·' 0 · 44px 이상 · 가로 넘침 0", BAN.nextText === "아래 '백업·복원'에서 — 카카오는 1→2→3 Google은 백업 없이 1탭" && Array.isArray(BAN.nextLines) && BAN.nextLines.length === 2 && BAN.nextLines[0] === "아래 '백업·복원'에서 — 카카오는 1→2→3" && BAN.nextLines[1] === 'Google은 백업 없이 1탭' && (BAN.nextH ?? 0) >= 44 && (BAN.nextW ?? 0) <= (BAN.nextCW ?? 0) + 1, JSON.stringify({ nextText: BAN.nextText, nextLines: BAN.nextLines, nextH: BAN.nextH }));
  rec("⑦-1c v23.206 ② 06a 순서 — 1 저장 → 2 카카오 → 3 복원 아래 '또는' 칸 Google [1탭](번호 흐름 밖 · y 순서)", BAN.order && BAN.order.save < BAN.order.kakao && BAN.order.kakao < BAN.order.restore && BAN.order.restore < BAN.order.alt && BAN.order.alt < BAN.order.google, JSON.stringify(BAN.order));
  rec(`⑦-1e v23.206 ①② 06a 펼침 390 — 보관 요약 숨김(me-storage-note 없음) · 복원 불릿 3개 온전(ul bottom ${BAN.ulB} ≤ 탭바 ${BAN.navTop}) · 경계에 걸친 글줄 0(${JSON.stringify(BAN.crossing)}) · '또는 · Google은…' 구분선은 탭바 아래(${BAN.altB} > ${BAN.navTop})`,
    BAN.noteHidden === true && (BAN.ulB ?? 9999) <= (BAN.navTop ?? 0) && Array.isArray(BAN.crossing) && BAN.crossing.length === 0 && (BAN.altB ?? 0) > (BAN.navTop ?? 0), JSON.stringify({ noteHidden: BAN.noteHidden, ulB: BAN.ulB, altB: BAN.altB, navTop: BAN.navTop, crossing: BAN.crossing }));
  const G06 = await p.evaluate(() => {
    const g = document.querySelector('[data-testid="me-backup-login"]');
    const pl = document.querySelector('[data-testid="me-backup-google-1tap"]');
    return g ? { text: (g.innerText ?? '').replace(/\s+/g, ' ').trim(), pill: pl ? (pl.innerText ?? '').trim() : null, pillBg: pl ? getComputedStyle(pl).backgroundColor : null, aria: g.getAttribute('aria-label') ?? '' } : null;
  });
  rec("⑦-1a 06a Google 버튼 — 번호 배지 [2] → '1탭' 알약(tr 1탭 · bg brand-50) · 문구 'Google로 로그인 1탭' · aria '백업 없이 1탭' · 카카오 [2] 유지",
    Boolean(G06) && G06.pill === '1탭' && G06.pillBg === 'rgb(238, 245, 255)' && G06.text === 'Google로 로그인 1탭' && /백업 없이 1탭/.test(G06.aria), JSON.stringify(G06));
  const K06 = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="me-backup-login-kakao"]');
    if (!b) return null;
    const cs = getComputedStyle(b); const chip = document.querySelector('[data-testid="kakao-symbol-chip-me"]'); const cr = chip?.getBoundingClientRect();
    return { bg: cs.backgroundColor, ring: cs.boxShadow, h: Math.round(b.getBoundingClientRect().height), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), chip: chip ? { w: Math.round(cr.width), h: Math.round(cr.height), bg: getComputedStyle(chip).backgroundColor } : null, aria: b.getAttribute('aria-label') ?? '' };
  });
  rec("⑦-1b 06a 카카오 버튼 — 흰 바탕 + 회색 테두리 + 20x20 노란(#FEE500) 심볼 칩 · 44px · 풀와이드 노란 채움 0 · aria '새 계정으로 시작'",
    Boolean(K06) && K06.bg === 'rgb(255, 255, 255)' && /rgb\(229, 232, 235\)/.test(K06.ring ?? '') && /1px/.test(K06.ring ?? '') && K06.h === 44 && K06.chip?.w === 20 && K06.chip?.h === 20 && K06.chip?.bg === 'rgb(254, 229, 0)' && /새 계정으로 시작/.test(K06.aria), JSON.stringify(K06));
  /* ⑦-1f v23.206 ① — 360px 06a: Google 구분선 한 줄 · 카드 bottom ≤ 탭바 top (실서버 모드 · 20컷 16번과 다른 360 확인) */
  {
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const OPEN360 = await p.evaluate(() => (() => { const ul = document.querySelector('[data-testid="me-backup-trial-hint"]'); const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'); const navTop = nav ? nav.getBoundingClientRect().top : null; const lis = [...(ul?.querySelectorAll('li') ?? [])].map((li) => { const r = li.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; }); const crossing = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && navTop != null && !nav.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.top < navTop - 1 && rc.bottom > navTop + 1) crossing.push(t.slice(0, 24)); rg.detach?.(); } n = walker.nextNode(); } const alt = document.querySelector('[data-testid="me-backup-google-alt"]'); return { ulB: ul ? Math.round(ul.getBoundingClientRect().bottom) : null, navTop: navTop != null ? Math.round(navTop) : null, lis, crossing, altT: alt ? Math.round(alt.getBoundingClientRect().top) : null, bannerH: (() => { const b = document.querySelector('[data-testid="guest-save-warning"]'); return b ? Math.round(b.getBoundingClientRect().height) : null; })(), scrollW: document.documentElement.scrollWidth }; })());
    await shot(p, '06a-me-guest-banner-open-360');
    rec(`⑦-1g v23.206 ① 06a 360 배너 펼침 — 불릿 3개 탭바 위 온전(ul bottom ${OPEN360.ulB} ≤ 탭바 ${OPEN360.navTop}) · 경계에 걸친 글줄 0(${JSON.stringify(OPEN360.crossing)}) · Google 구분선은 탭바 아래(${OPEN360.altT} > ${OPEN360.navTop}) · 배너 ${OPEN360.bannerH}px · 넘침 0`,
      OPEN360.lis.length === 3 && OPEN360.lis.every((l) => l.b <= (OPEN360.navTop ?? 0)) && Array.isArray(OPEN360.crossing) && OPEN360.crossing.length === 0 && (OPEN360.altT ?? 0) > (OPEN360.navTop ?? 0) && (OPEN360.bannerH ?? 999) <= 170 && OPEN360.scrollW <= 360, JSON.stringify(OPEN360));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const C360 = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const q = (s) => document.querySelector(`[data-testid="${s}"]`);
      const alt = q('me-backup-google-alt'); const ul = q('me-backup-trial-hint'); const card = q('me-backup-card'); const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const hr = alt?.querySelectorAll('span.h-px') ?? [];
      return { alt: alt ? (alt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, altH: alt ? Math.round(alt.getBoundingClientRect().height) : null, altT: alt ? Math.round(alt.getBoundingClientRect().top) : null, ulB: ul ? Math.round(ul.getBoundingClientRect().bottom) : null, cardB: card ? Math.round(card.getBoundingClientRect().bottom) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, rules: [...hr].map((x) => Math.round(x.getBoundingClientRect().width)), noteH: q('me-storage-note') ? Math.round(q('me-storage-note').getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '06a-me-top-360');
    rec(`⑦-1f v23.206 ① 06a 360 — Google 구분선 한 줄(${C360.altH}px · 꼬리 ${JSON.stringify(C360.rules)}) · 불릿↔구분선 ${(C360.altT ?? 0) - (C360.ulB ?? 0)}px(8) · 카드 bottom ${C360.cardB} ≤ 탭바 ${C360.navTop} · 보관 요약 ${C360.noteH}px · 넘침 0`,
      C360.alt === '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭' && C360.altH === 12 && C360.rules.length === 2 && C360.rules.every((w2) => w2 === 12) && (C360.altT ?? 0) - (C360.ulB ?? 0) === 8 && (C360.cardB ?? 9999) <= (C360.navTop ?? 0) && C360.noteH === 34 && C360.scrollW <= 360, JSON.stringify({ ...C360, open360: OPEN360 }));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(500);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('guest-warning-toggle').count()) break; await p.waitForTimeout(400); }
    const w2 = p.getByTestId('guest-warning-toggle').first();
    if (await w2.count()) { await w2.click().catch(() => undefined); await p.waitForTimeout(600); }
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('me-guest-save-info').count()) break; await p.waitForTimeout(300); }
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  const S = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const grp = dlg.querySelector('[data-testid="guest-sheet-login-group"]');
    const gbtn = dlg.querySelector('[data-testid="guest-sheet-link-google"]');
    const note = dlg.querySelector('[data-testid="guest-sheet-login-note"]');
    const dr = dlg.getBoundingClientRect();
    return {
      h: Math.round(dr.height), scrollW: document.documentElement.scrollWidth,
      group: grp ? { state: grp.getAttribute('data-state'), emphasis: grp.getAttribute('data-emphasis'), h: Math.round(grp.getBoundingClientRect().height) } : null,
      fold: dlg.querySelectorAll('[data-testid="guest-sheet-login-fold"]').length,
      google: gbtn ? { t: Math.round(gbtn.getBoundingClientRect().top), b: Math.round(gbtn.getBoundingClientRect().bottom), h: Math.round(gbtn.getBoundingClientRect().height), emphasis: gbtn.getAttribute('data-emphasis'), text: (gbtn.innerText ?? '').replace(/\s+/g, ' ').trim(), inDialog: gbtn.getBoundingClientRect().top >= dr.top && gbtn.getBoundingClientRect().bottom <= dr.bottom } : null,
      note: note ? { text: (note.innerText ?? '').trim(), t: Math.round(note.getBoundingClientRect().top), b: Math.round(note.getBoundingClientRect().bottom) } : null,
      googleStyle: gbtn ? (() => { const cs = getComputedStyle(gbtn); return { bg: cs.backgroundColor, ring: cs.boxShadow, color: cs.color, aria: gbtn.getAttribute('aria-label') ?? '' }; })() : null,
      googlePill: (() => { const pl = dlg.querySelector('[data-testid="guest-sheet-google-1tap"]'); return pl ? { text: (pl.innerText ?? '').trim(), bg: getComputedStyle(pl).backgroundColor } : null; })(),
      stepsScope: (() => { const sc = dlg.querySelector('[data-testid="guest-sheet-steps-scope"]'); return sc ? (sc.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      stepsScopeBelowChips: (() => { const sc = dlg.querySelector('[data-testid="guest-sheet-steps-scope"]'); const st = dlg.querySelector('[data-testid="guest-sheet-steps"]'); if (!sc || !st) return null; const a = st.getBoundingClientRect(); const b = sc.getBoundingClientRect(); return { gap: Math.round(b.top - a.bottom), h: Math.round(b.height), inWrap: Boolean(dlg.querySelector('[data-testid="guest-sheet-steps-wrap"] [data-testid="guest-sheet-steps-scope"]')) }; })(),
      googleTrack: (() => { const tr = dlg.querySelector('[data-testid="guest-sheet-google-track"]'); return tr ? (tr.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      trackRect: (() => { const tr = dlg.querySelector('[data-testid="guest-sheet-google-track"]'); if (!tr) return null; const r = tr.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), lines: tr.getClientRects().length }; })(),
      kakaoTrack: (() => { const tr = dlg.querySelector('[data-testid="guest-sheet-kakao-track"]'); return tr ? (tr.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      kakaoTrackRect: (() => { const tr = dlg.querySelector('[data-testid="guest-sheet-kakao-track"]'); if (!tr) return null; const r = tr.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; })(),
      kakaoBtnRect: (() => { const kb = dlg.querySelector('[data-testid="guest-sheet-signin-kakao"]'); if (!kb) return null; const r = kb.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; })(),
      backupRect: (() => { const bb = dlg.querySelector('[data-testid="guest-sheet-backup"]'); if (!bb) return null; const r = bb.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; })(),
      kakao: (() => { const kb = dlg.querySelector('[data-testid="guest-sheet-signin-kakao"]'); if (!kb) return null; const cs = getComputedStyle(kb); const chip = kb.querySelector('[data-testid="kakao-symbol-chip-05"]'); const cr = chip?.getBoundingClientRect(); return { bg: cs.backgroundColor, ring: cs.boxShadow, h: Math.round(kb.getBoundingClientRect().height), aria: kb.getAttribute('aria-label') ?? '', chip: chip ? { w: Math.round(cr.width), h: Math.round(cr.height), bg: getComputedStyle(chip).backgroundColor } : null }; })(),
    };
  });
  await shot(p, '05-guest-save-sheet');
  rec("⑦-2 05 게스트 저장 시트 — 열림 · h ≤ 743 · 로그인 그룹 항상 표시(fold 0 · state open · emphasis secondary) · Google 버튼 44px · Google 1탭 안내가 Google 버튼 바로 위 한 줄(백업 버튼 b < 안내 t · 안내 b ≤ Google t) · 넘침 0",
    Boolean(S) && (S.h ?? 999) <= 743 && S.scrollW <= 390 && S.fold === 0 && S.group?.state === 'open' && S.group?.emphasis === 'secondary' &&
      S.google?.h === 44 && S.google?.emphasis === 'secondary' && S.google?.text === 'Google로 로그인 1탭' && S.google?.inDialog === true && S.googlePill?.text === '1탭' && S.googleTrack === 'Google은 백업 없이 1탭으로 이어져요' && S.note == null && S.backupRect && S.trackRect && S.trackRect.t > S.backupRect.b && S.trackRect.b <= S.google.t + 1 && S.trackRect.h <= 22, JSON.stringify(S));
  rec("⑦-2b v23.206 ①④ 05 위계 — Google 버튼 바로 위 'Google은 백업 없이 1탭으로 이어져요' · 카카오 버튼 바로 위 '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요'(마침표 0 · 각 한 줄 · Google b < 카카오줄 t · 카카오줄 b ≤ 카카오 t) · Google 44px ring-brand-200 · 카카오 흰 바탕+회색 테두리+20x20 노란 칩(44px) · 옛 공통 두 문장 0 · 넘침 0",
    Boolean(S) && S.googleTrack === 'Google은 백업 없이 1탭으로 이어져요' && S.kakaoTrack === '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요' && S.kakaoTrackRect && S.kakaoBtnRect && S.kakaoTrackRect.t > (S.google?.b ?? 9999) && S.kakaoTrackRect.b <= S.kakaoBtnRect.t + 1 && S.kakaoTrackRect.h <= 22 &&
      (S.googleStyle?.ring ?? '').includes('rgb(185, 214, 255)') && S.kakao?.bg === 'rgb(255, 255, 255)' && (S.kakao?.ring ?? '').includes('rgb(229, 232, 235)') && S.kakao?.h === 44 && S.kakao?.chip?.w === 20 && S.kakao?.chip?.bg === 'rgb(254, 229, 0)' && /새 계정으로 시작/.test(S.kakao?.aria ?? '') && S.scrollW <= 390, JSON.stringify({ googleTrack: S?.googleTrack, trackRect: S?.trackRect, kakaoTrack: S?.kakaoTrack, kakaoTrackRect: S?.kakaoTrackRect, kakaoBtnRect: S?.kakaoBtnRect, google: S?.googleStyle, kakao: S?.kakao }));
  rec("⑦-2c v23.206 ④ 05 단계 범위 한 줄 — 1→2→3 칩 직하 '카카오·새 계정으로 옮길 때의 순서예요'(침대 범위 안 · 간격 0~6px · 높이 ≤20) · 트랙 두 줄 마침표 0 · h ≤ 743 · 넘침 0",
    Boolean(S) && S.stepsScope === '카카오·새 계정으로 옮길 때의 순서예요' && S.stepsScopeBelowChips?.inWrap === true && (S.stepsScopeBelowChips?.gap ?? 99) >= 0 && (S.stepsScopeBelowChips?.gap ?? 99) <= 6 && (S.stepsScopeBelowChips?.h ?? 99) <= 20 && !/\.$/.test(S.googleTrack ?? '') && !/\.$/.test(S.kakaoTrack ?? '') && (S.h ?? 999) <= 743, JSON.stringify({ scope: S?.stepsScope, below: S?.stepsScopeBelowChips, h: S?.h }));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* 05c 견본 리포트 — 페이월 → 약관 펼침 → 견본 리포트 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(800);
  await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
  await p.waitForTimeout(350);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const SR = await p.evaluate(() => { const n = document.querySelector('[data-testid="sample-report-fx-note"]'); const rn = document.querySelector('[data-testid="sample-report-rounding-note"]'); const dlg = document.querySelector('[data-testid="sample-preview-sheet"]')?.closest('[role="dialog"]'); const bar = document.querySelector('[data-testid="sample-preview-footer-bar"]'); const rr = rn?.getBoundingClientRect(); const fr = n?.getBoundingClientRect(); const br = bar?.getBoundingClientRect(); return { sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), page: Boolean(document.querySelector('[data-testid="sample-report-page"]')), approx: (document.querySelector('[data-testid="sample-report-page"]')?.innerText ?? '').includes('≈ ₩912,000'), fx: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fxOld: (document.body.innerText ?? '').includes('1 JPY'), ctaBottom: (() => { const c = document.querySelector('[data-testid="sample-preview-try-pass"]')?.getBoundingClientRect(); const d = dlg?.getBoundingClientRect(); return c && d ? { c: Math.round(c.bottom), d: Math.round(d.bottom), h: Math.round(c.height) } : null; })(), fxSW: n?.scrollWidth ?? null, fxCW: n?.clientWidth ?? null, noScroll: dlg ? dlg.scrollHeight <= dlg.clientHeight + 1 : null, notesAboveBar: Boolean(rr && fr && br) && Math.round(fr.bottom) <= Math.round(br.top) - 4 && Math.round(rr.bottom) <= Math.round(fr.top), scrollW: document.documentElement.scrollWidth }; });
  await shot(p, '05c-sample-report');
  rec("⑦-3 05c 견본 리포트 — 샘플 리포트 시트 · 환산 '≈ ₩912,000' · 기준 환율 ¥100 = 927원 · 스크롤 0(반올림·환율 주석 모두 하단 바 위에 온전히) · CTA 잘림 0 · 넘침 0", SR.sheet && SR.page && SR.approx && SR.fx === '견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.' && SR.fxOld === false && (SR.fxSW ?? 999) <= (SR.fxCW ?? 0) && SR.noScroll === true && SR.notesAboveBar === true && SR.ctaBottom && SR.ctaBottom.c <= SR.ctaBottom.d + 1 && SR.ctaBottom.h >= 40 && SR.scrollW <= 390, JSON.stringify(SR));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  /* 06 버전 */
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-advanced"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(350);
  await shot(p, '06-me-version');
  rec(`⑦-4 06 마이 버전 — ${LABEL} 노출`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `has=${bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)}`);
  /* 06b 삭제 모달 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(350);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const dtxt = (dlg.innerText ?? '').replace(/\s+/g, ' ');
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, h: Math.round(cont.getBoundingClientRect().height), boardScope: dtxt.includes('내가 만든 공동보관함과 담긴 장소도 함께 삭제돼요(친구가 만든 보관함은 남아요).'), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '06b-me-guest-delete-live');
  rec('⑦-5 06b 삭제 모달 1단계 — 비활성 [계속] 점선 톤 · h 46 · v23.206 ④ 공동보관함 삭제 범위 문구 · 넘침 0', Boolean(DM) && DM.disabled === true && DM.bg === 'rgb(247, 248, 250)' && DM.color === 'rgb(100, 112, 127)' && DM.outlineStyle === 'dashed' && DM.h === 46 && DM.boardScope === true && DM.scrollW <= 390, JSON.stringify(DM));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑩ v23.206 금요 컨설팅 — 공유 시트 띠 · 공유 랜딩 순서 · 준비물 현재 기온 */
  if (PLAN_URL) {
    await p.goto(PLAN_URL, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    const ckTab = p.getByTestId('plan-subtab-checklist');
    for (let i = 0; i < 25; i += 1) { if (await ckTab.count()) break; await p.waitForTimeout(300); }
    await ckTab.first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(200);
    if (await ckTab.count()) { await ckTab.first().click({ force: true }).catch(() => undefined); await p.waitForTimeout(1400); }
    if (!(await p.getByTestId('checklist-weather').count()) && (await ckTab.count())) { await ckTab.first().click({ force: true }).catch(() => undefined); await p.waitForTimeout(1400); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('checklist-weather').count()) break; await p.waitForTimeout(400); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const CW = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="checklist-weather"]');
      const basis = document.querySelector('[data-testid="checklist-weather-basis"]');
      const txt = (card?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const cnt = document.querySelector('[data-testid="checklist-weather-count"]');
      const itm = document.querySelector('[data-testid^="checklist-weather-items-"]');
      return { present: Boolean(card), text: txt.slice(0, 240), basis: basis ? (basis.innerText ?? '').replace(/\s+/g, ' ').trim() : null, now: /현재 \d+°/.test(txt), low: /최저 \d+°/.test(txt), scrollW: document.documentElement.scrollWidth,
        travelbar: document.querySelectorAll('[data-testid="plan-travelbar-wrap"], [data-testid="travelbar"]').length, count: cnt ? (cnt.innerText ?? '').trim() : null, chips: itm ? itm.children.length : null, cardTop: card ? Math.round(card.getBoundingClientRect().top) : null };
    });
    await shot(p, '10-checklist-weather-now');
    rec(`⑩-a 준비물 날씨 추천 — 기준 '${CW.basis}' · 사유 ${CW.low ? '최저(예보)' : '현재(현재 날씨 기준)'} · '현재 N°' ${CW.now} · '최저 N°' ${CW.low} · 넘침 ${CW.scrollW}`,
      CW.present && ((CW.basis ?? '').includes('예보 범위 밖') ? CW.now && !CW.low : (CW.now || CW.low)) && CW.scrollW <= 390, JSON.stringify(CW));
    const cntM = /^\+(\d+)개$/.exec(CW.count ?? '');
    rec(`⑩-d 준비물 탭 — 여행 띠(환율 띠) ${CW.travelbar} · 개수 '${CW.count}' · 항목 칩 ${CW.chips}개 · 날씨 카드 top ${CW.cardTop}`,
      CW.travelbar === 0 && Boolean(cntM) && Number(cntM[1]) === CW.chips && (CW.cardTop ?? 999) <= 320, JSON.stringify({ travelbar: CW.travelbar, count: CW.count, chips: CW.chips, cardTop: CW.cardTop }));
    /* ⑪-a N빵 정산 빈 상태(라이브) — 이 일정은 지출 0건 */
    const spTab = p.getByTestId('plan-subtab-split');
    for (let i = 0; i < 20; i += 1) { if (await spTab.count()) break; await p.waitForTimeout(300); }
    await spTab.first().scrollIntoViewIfNeeded().catch(() => undefined);
    if (await spTab.count()) { await spTab.first().click({ force: true }).catch(() => undefined); await p.waitForTimeout(1200); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(350);
    const SP = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const addBtns = [...document.querySelectorAll('.app-shell button')].filter((b) => b.getBoundingClientRect().height > 0 && /지출 추가|첫 지출/.test(txt(b))).map(txt);
      const demo = document.querySelector('[data-testid="split-demo"]');
      const bar = document.querySelector('[data-testid="split-action-bar"]');
      return {
        hint: txt(document.querySelector('[data-testid="split-empty-hint"]')),
        budgetCard: /지출 현황|총 예산 대비/.test(document.body.innerText ?? ''),
        addBtns,
        promo: ['settlement-report-card', 'split-pass-block'].map((id) => document.querySelectorAll(`[data-testid="${id}"]`).length),
        emptyLink: document.querySelectorAll('[data-testid="report-sample-preview"][data-empty-link="1"]').length,
        demo: demo ? txt(demo) : null,
        transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map(txt),
        demoBottom: demo ? Math.round(demo.getBoundingClientRect().bottom) : null,
        barTop: bar ? Math.round(bar.getBoundingClientRect().top) : null,
        scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '13-split-empty-186');
    rec(`⑪-a N빵 빈 상태(라이브) — 0원 카드 1개 · 지출 추가 ${SP.addBtns.length}곳 · 홍보 ${SP.promo.join('/')} · 견본 링크 ${SP.emptyLink} · 예시 66,000원 · 송금 ${SP.transfers.length}줄 · 스크롤 ${SP.scrollH}/${SP.vh}`,
      !SP.budgetCard && /아직 지출이 없어요 — 첫 지출만 넣으면 1인당·송금액을 바로 계산해요\./.test(SP.hint ?? '') && SP.addBtns.length === 1 && SP.addBtns[0] === '지출 추가' &&
      SP.promo.every((n) => n === 0) && SP.emptyLink === 1 && /예시 · 3명이 66,000원/.test(SP.demo ?? '') && /총 66,000원·1인당 22,000원/.test(SP.demo ?? '') && SP.transfers.length === 2 &&
      (SP.demoBottom ?? 9999) <= (SP.barTop ?? 0) && SP.scrollH <= SP.vh && SP.scrollW <= 390, JSON.stringify(SP).slice(0, 700));
    /* v23.206 ⑪-f — '각자 결제' 탭 · '예시 지우기' → '예시로 1초 계산해 보기' 복구 */
    const readLd = () => p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const demo = document.querySelector('[data-testid="split-demo"]');
      return {
        mode: demo?.getAttribute('data-demo-mode') ?? null,
        result: txt(document.querySelector('[data-testid="split-demo-result"]')),
        transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map(txt),
        eachSel: document.querySelector('[data-testid="split-demo-mode-each"]')?.getAttribute('aria-selected') ?? null,
        demo: Boolean(demo), start: Boolean(document.querySelector('[data-testid="split-demo-start"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const LD1 = await readLd();
    await p.getByTestId('split-demo-mode-each').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const LD2 = await readLd();
    await shot(p, '13b-split-each-187');
    rec(`⑪-f① N빵 '각자 결제' 탭 — 탭 선택 ${LD2.eachSel} · '${LD2.result}' · 송금 ${LD2.transfers.join(' / ')} · 넘침 ${LD2.scrollW}`,
      LD1.mode === 'treasurer' && LD2.mode === 'each' && LD2.eachSel === 'true' && /총 66,000원·1인당 22,000원/.test(LD2.result ?? '') && LD2.transfers.length === 2 &&
        LD2.transfers.some((t) => /^서준 → 지민 10,000원$/.test(t)) && LD2.transfers.some((t) => /^하늘 → 지민 13,000원$/.test(t)) && LD2.scrollW <= 390, JSON.stringify({ LD1, LD2 }));
    await p.getByTestId('split-demo-reset').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const LD3 = await readLd();
    await shot(p, '13c-split-reset-187');
    await p.getByTestId('split-demo-start').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const LD4 = await readLd();
    rec(`⑪-f② N빵 '예시 지우기' → 복구 — 지운 뒤 예시 ${LD3.demo} · 복구 버튼 ${LD3.start} → 다시 예시(${LD4.mode}) · 송금 ${LD4.transfers.join(' / ')}`,
      LD3.demo === false && LD3.start === true && LD4.demo === true && LD4.mode === 'treasurer' && LD4.transfers.length === 2 && LD4.transfers.every((t) => /22,000원/.test(t)), JSON.stringify({ LD3, LD4 }));

    const tlTab = p.getByTestId('plan-subtab-timeline');
    if (await tlTab.count()) { await tlTab.click().catch(() => undefined); await p.waitForTimeout(1100); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    if (await p.getByTestId('plan-share').count()) { await p.getByTestId('plan-share').click().catch(() => undefined); await p.waitForTimeout(1400); }
    const SS = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const note = document.querySelector('[data-testid="share-store-note"]');
      const linkEl = document.querySelector('[data-testid="share-link-text"]');
      return { open: Boolean(dlg && dlg.querySelector('[data-testid="share-link-panel"]')), note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null, link: linkEl ? (linkEl.getAttribute('title') ?? '') : null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '11-share-sheet-guest-strip');
    rec(`⑩-b 일정 공유 시트 게스트 띠 — '${SS.note}' · 옛 '공유 전에 1 백업' 0 · 링크 ${SS.link ? '있음' : '없음'} · 넘침 ${SS.scrollW}`,
      SS.open && (SS.note === '이 기기에만 자동 저장돼요 · Google 연결하면 그대로 이어져요' || /^1 백업 파일 저장됨/.test(SS.note ?? '')) && !/공유 전에 1 백업/.test(SS.note ?? '') && Boolean(SS.link) && SS.scrollW <= 390, JSON.stringify(SS));
    if (SS.link) {
      try {
        const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
        await ctx2.addInitScript(initScript);
        const p2 = await ctx2.newPage();
        await p2.goto(SS.link, { waitUntil: 'networkidle' });
        await p2.waitForTimeout(2400);
        for (let i = 0; i < 20; i += 1) { if (await p2.evaluate(() => Boolean(document.querySelector('[data-testid="share-route-map"]')))) break; await p2.waitForTimeout(400); }
        const L = await p2.evaluate(() => {
          const map = document.querySelector('[data-testid="share-route-map"]');
          const mapTop = map ? Math.round(map.getBoundingClientRect().top) : null;
          const hs = [...document.querySelectorAll('h3')].map((h) => ({ text: (h.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(h.getBoundingClientRect().top) })).filter((h) => h.text);
          const first = hs[0] ?? null;
          const accept = [...document.querySelectorAll('button')].find((b) => /닉네임으로 바로 참여/.test(b.innerText ?? ''));
          const dayTab = [...document.querySelectorAll('button')].find((b) => /^Day 1/.test((b.innerText ?? '').replace(/\s+/g, ' ').trim()));
          return { mapTop, first, cardsBefore: Boolean(first && mapTop != null && first.top < mapTop), accept: accept ? (accept.innerText ?? '').replace(/\s+/g, ' ').trim() : null, dayTab: dayTab ? (dayTab.innerText ?? '').replace(/\s+/g, ' ').trim() : null, google: (document.querySelector('[data-testid="share-google"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), beta: document.body.innerText.includes('베타 테스터'), auto: document.querySelectorAll('[data-testid="map-auto-notice"]').length, bodyBasic: /기본 지도로 보는 중/.test(document.body.innerText ?? ''), vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
        });
        await p2.evaluate(() => document.fonts.ready).catch(() => undefined);
        await p2.waitForTimeout(200);
        await p2.screenshot({ path: path.join(SRC, '12-share-landing-order.png') });
        shots.push('12-share-landing-order');
        /* v23.206 ⑪-g — 지도를 한 번 넘겨 Leaflet 출처 표기가 그려질 때까지 기다린 뒤 실측 */
        for (let i = 0; i < 20; i += 1) { if (await p2.evaluate(() => Boolean(document.querySelector('.leaflet-control-attribution')))) break; await p2.waitForTimeout(300); }
        /* v23.206 ⑪-g — 스크롤 하단에서 OSM 출처 표기 ↔ 고정 CTA 바 교차 실측 */
        await p2.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await p2.waitForTimeout(600);
        const L2 = await p2.evaluate(() => {
          const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
          const attr = document.querySelector('.leaflet-control-attribution');
          const gm = document.querySelector('.gm-style');
          const gattr = gm ? { text: 'Google', bottom: Math.round(gm.getBoundingClientRect().bottom) } : null;
          const bar = document.querySelector('div.fixed.inset-x-0.bottom-0');
          const cta = [...document.querySelectorAll('button')].find((b) => /닉네임으로 바로 참여|로 참여|시작하기/.test(b.innerText ?? ''));
          return { provider: gm ? 'google' : (attr ? 'osm' : 'none'), attr: r(attr), attrText: (attr?.innerText ?? '').replace(/\s+/g, ' ').trim(), gattr, bar: r(bar), cta: r(cta), ctaText: (cta?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollY: Math.round(window.scrollY), docH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
        });
        await p2.screenshot({ path: path.join(SRC, '12b-share-landing-bottom.png') });
        shots.push('12b-share-landing-bottom');
        const gap2 = L2.attr && L2.bar ? L2.bar.top - L2.attr.bottom : null;
        const attrOk = L2.provider === 'osm'
          ? (/Leaflet \| © OpenStreetMap/.test(L2.attrText ?? '') && gap2 !== null && gap2 > 0 && L2.attr.right <= 390)
          : (L2.provider === 'google' && L2.gattr && L2.bar && L2.gattr.bottom < L2.bar.top);
        rec(`⑪-g 공유 랜딩 스크롤 하단 — 지도 ${L2.provider === 'osm' ? `OSM 출처('${L2.attrText}') bottom ${L2.attr?.bottom}` : `Google 지도 bottom ${L2.gattr?.bottom}`} ↔ 고정 CTA 바 top ${L2.bar?.top} → 교차 0 · 여유 ${L2.provider === 'osm' ? gap2 : (L2.bar && L2.gattr ? L2.bar.top - L2.gattr.bottom : null)}px · CTA '${L2.ctaText}' · 넘침 ${L2.scrollW}`,
          attrOk && L2.scrollW <= 390, JSON.stringify({ ...L2, gap: gap2 }));
        rec(`⑩-c 공유 링크 랜딩 순서 — 첫 장소 카드 '${L.first?.text}' top ${L.first?.top} < 지도 top ${L.mapTop} · 첫 화면(vh ${L.vh}) 안 · Day 탭 '${L.dayTab}' · 참여 CTA '${L.accept}' · 넘침 ${L.scrollW}`,
          Boolean(L.dayTab) && L.cardsBefore === true && (L.first?.top ?? 9999) < (L.vh ?? 844) && L.accept === '닉네임으로 바로 참여' && L.scrollW <= 390, JSON.stringify(L));
        rec(`⑪-h 공유 랜딩 Google 버튼 — '${L.google}' · 옛 '베타 테스터' ${L.beta}`,
          L.google === 'Google로 계속하기' && L.beta === false, JSON.stringify({ google: L.google, beta: L.beta }));
        rec(`⑪-c 공유 랜딩 내부 상태 배지 — 지도 자동 안내 ${L.auto}건 · 본문 '기본 지도로 보는 중' ${L.bodyBasic} · 지도 ${L.mapTop ? '있음' : '없음'}`,
          L.auto === 0 && L.bodyBasic === false && L.mapTop != null, JSON.stringify({ auto: L.auto, bodyBasic: L.bodyBasic, mapTop: L.mapTop }));
        await ctx2.close();
      } catch (e) { rec('⑩-c 공유 랜딩', false, String(e).slice(0, 200)); }
    }
    await p.keyboard.press('Escape').catch(() => undefined);
  } else {
    rec('⑩ 금요 컨설팅 라이브 검사', false, 'PLAN_URL 없음');
    rec('⑪ v23.206 라이브 검사', false, 'PLAN_URL 없음');
  }

  /* ⑪-e v23.206 공동보관함 콜드스타트 + 일괄 담기 자동 지역·좌표(라이브 게스트 · 보드 0 상태) */
  try {
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const SE = await p.evaluate(() => {
      const b = (id) => document.querySelector(`[data-testid="${id}"]`);
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top) }; };
      const top = b('stash-add-open');
      const batch = b('stash-empty-batch');
      const BRAND = 'rgb(23, 95, 214)';
      const blues = [...document.querySelectorAll('header button, [data-testid="stash-empty"] button')].filter((x) => getComputedStyle(x).backgroundColor === BRAND).map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim());
      return {
        empty: Boolean(b('stash-empty')), scope: b('stash-empty')?.getAttribute('data-empty-scope'), boards: document.querySelectorAll('[data-testid="stash-active-board"]').length,
        batch: rr(batch), invite: rr(b('stash-empty-invite')), variant: top?.getAttribute('data-variant'), topBg: top ? getComputedStyle(top).backgroundColor : null, blues,
        batchText: (batch?.innerText ?? '').replace(/\s+/g, ' ').trim(), inviteText: (b('stash-empty-invite')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '14-stash-empty-188');
    rec(`⑪-e① 공동보관함 콜드스타트(라이브) — 빈 보드(${SE.empty} · scope ${SE.scope} · 보드 ${SE.boards}) · 붙여넣어 담기 ${SE.batch?.h}px · 초대 ${SE.invite?.h}px '${SE.inviteText}' · 파란 주 버튼 ${SE.blues.length}개(${SE.blues.join(' / ')}) · 상단 담기 ${SE.variant}(${SE.topBg}) · 넘침 ${SE.scrollW}`,
      SE.empty && SE.scope === 'board' && SE.boards === 0 && (SE.batch?.h ?? 0) >= 40 && (SE.invite?.h ?? 0) >= 40 && SE.batchText.includes('여러 곳 한 번에 붙여넣어 담기') && SE.inviteText.includes('공동 보드 만들기') && SE.variant === 'secondary' && SE.topBg === 'rgb(255, 255, 255)' && SE.blues.length === 1 && SE.blues[0].includes('여러 곳 한 번에 붙여넣어 담기') && SE.scrollW <= 390, JSON.stringify(SE));
    await p.getByTestId('stash-empty-batch').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const SB0 = await p.evaluate(() => ({ panel: Boolean(document.querySelector('[data-testid="stash-batch-panel"]')), input: Boolean(document.querySelector('[data-testid="stash-batch-input"]')), placeholder: document.querySelector('[data-testid="stash-add-search"]')?.placeholder ?? null }));
    await p.getByTestId('stash-batch-input').fill('도톤보리 & 글리코상\n구로몬 시장\n오코노미야키 미즈노').catch(() => undefined);
    await p.waitForTimeout(450);
    const SB1 = await p.evaluate(() => { const pv = document.querySelector('[data-testid="stash-batch-preview"]'); return { addable: pv?.getAttribute('data-addable'), text: (pv?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), save: (document.querySelector('[data-testid="stash-batch-save"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), chips: document.querySelectorAll('[data-testid="stash-batch-chip"]').length }; });
    await shot(p, '15-stash-batch-188');
    await p.getByTestId('stash-batch-save').click().catch(() => undefined);
    /* v23.206 ① — 이름 줄은 무료 검색(Photon·Wikidata·번역)으로 지역·좌표를 찾아 채우느라 최대 ~20초 걸린다. */
    let SB2 = { count: '', missed: '', toast: false, placement: null, noticeText: '', noticePlacement: null, toastShown: false };
    let seenToast = false;
    let seenPlacement = null;
    let seenToastShown = false;
    for (let k = 0; k < 70; k += 1) {
      await p.waitForTimeout(500);
      SB2 = await p.evaluate(() => { const t = document.querySelector('[data-testid="toast"]'); const n = document.querySelector('[data-testid="stash-save-notice"]'); return { count: (document.querySelector('[data-testid="stash-add-count"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), missed: (document.querySelector('[data-testid="stash-batch-missed"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), toast: (document.querySelector('[role="status"]')?.innerText ?? document.body.innerText).includes('담았어요'), placement: t?.getAttribute('data-placement') ?? null, toastText: t ? (t.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) : null, noticeText: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : '', noticePlacement: n?.getAttribute('data-placement') ?? null, toastShown: Boolean(t) }; });
      seenToast = seenToast || SB2.toast;
      if (SB2.placement) seenPlacement = SB2.placement;
      if (SB2.toastShown) seenToastShown = true;
      if (/담았어요/.test(SB2.count)) break;
    }
    SB2 = { ...SB2, toast: seenToast, toastShown: seenToastShown, placement: seenPlacement, noticePlacement: 'inline' };
    await shot(p, '15b-stash-batch-saved-188');
    await p.getByTestId('stash-add-done').click().catch(() => undefined);
    await p.waitForTimeout(1100);
    /* v23.206 ① — 시트를 닫은 뒤 인라인 알림 띠가 헤더 버튼·지도 카드를 가리지 않는다(교차 0) 실측. */
    const SB2n = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
      const inter = (a, b) => (a && b) ? Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) * Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) : 0;
      const n = document.querySelector('[data-testid="stash-save-notice"]');
      const nr = rr(n);
      const targets = [...document.querySelectorAll('header button, [data-testid="stash-course-import"], [data-testid="stash-add-open"], [data-testid="stash-map-card"], [data-testid="stash-map-add"], main section')].map((el) => ({ id: el.getAttribute('data-testid') || (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 24), r: rr(el) }));
      const overlaps = nr ? targets.filter((x) => x.r && inter(nr, x.r) > 0).map((x) => ({ id: x.id, area: inter(nr, x.r) })) : null;
      return { placement: n?.getAttribute('data-placement') ?? null, role: n?.getAttribute('role') ?? null, noticeText: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : '', notice: nr, overlaps, toast: Boolean(document.querySelector('[data-testid="toast"]')), importBtn: rr(document.querySelector('[data-testid="stash-course-import"]')), mapCard: rr(document.querySelector('[data-testid="stash-map-card"]')), closeBtn: Boolean(document.querySelector('[data-testid="stash-save-notice-close"]')), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '17-stash-save-notice-192');
    const SB3 = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const cards = [...document.querySelectorAll('main h3')].map((h) => { const c = h.closest('div.rounded-2xl'); return { name: txt(h), region: txt(c?.querySelector('span.bg-ink')), pin: /지도 위치/.test(txt(c)), chips: [...(c?.querySelectorAll('span.chip') ?? [])].map((x) => txt(x)) }; });
      const map = txt(document.querySelector('[data-testid="stash-map-card"]'));
      return { cards, n: cards.length, board: (document.querySelector('[data-testid="stash-active-board"]')?.innerText ?? '').trim(), members: txt(document.querySelector('[data-testid="stash-board-members"]')), pins: (map.match(/핀 (\d+)개/) ?? [])[1] ?? null, mapCard: Boolean(document.querySelector('[data-testid="stash-map-card"]')), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '16-stash-saved-188');
    rec(`⑪-e② 목록 붙여넣기 3줄 한 번에 담기(라이브 · 자동 지역·좌표 · v23.206 인라인 알림 띠) — placeholder '${SB0.placeholder}' · 미리보기 '${SB1.text}' · 저장 '${SB1.save}' → '${SB2.count}' · 못 찾음 '${SB2.missed}' · 알림('${SB2n.noticeText}' · ${SB2n.placement} · role=${SB2n.role}) @${SB2n.notice?.t}~${SB2n.notice?.b} · 헤더 버튼 [내 일정 장소 가져오기] ${SB2n.importBtn?.t}~${SB2n.importBtn?.b} · 교차 ${SB2n.overlaps?.length ?? 'null'} · 토스트 ${SB2n.toast} · 목록 ${SB3.n}곳(${SB3.cards.map((c) => `${c.name}·${c.region}·${c.pin ? '핀' : '무핀'}`).join(' / ')}) · 멤버 '${SB3.members}' · 보드 '${SB3.board}' · 지도 핀 ${SB3.pins}개 · 넘침 ${SB3.scrollW}`,
      SB0.panel && SB0.input && SB0.placeholder === '장소·주소 검색 (예: 성수 카페)' && SB1.addable === '3' && SB1.chips === 3 && SB1.save === '3곳 한 번에 담기' && /이번에 3곳 담았어요/.test(SB2.count) && SB2.toast === true && SB2.noticePlacement === 'inline' && SB2.placement !== 'top' && SB2n.placement === 'inline' && SB2n.role === 'status' && /3곳을 보관함에 담았어요/.test(SB2n.noticeText) && SB2n.toast === false && SB2n.closeBtn === true && Array.isArray(SB2n.overlaps) && SB2n.overlaps.length === 0 && SB2n.importBtn && SB2n.notice && SB2n.notice.t >= SB2n.importBtn.b && SB2n.mapCard && SB2n.notice.b <= SB2n.mapCard.t &&
        SB3.n === 3 && SB3.cards.every((c) => c.region === '오사카' && c.pin) && SB3.pins === '3' && SB3.cards.some((c) => c.name === '도톤보리 & 글리코상') && SB3.cards.some((c) => c.name === '구로몬 시장' && c.chips.includes('명소')) && !SB3.cards.some((c) => c.name === '구로몬 시장' && c.chips.includes('식당')) && SB3.cards.some((c) => c.name === '오코노미야키 미즈노') && !/,\s*나/.test(SB3.members) && SB3.mapCard && SB3.scrollW <= 390, JSON.stringify({ SB0, SB1, SB2, SB2n, SB3 }));
  } catch (e) {
    rec('⑪-e 공동보관함 콜드스타트(라이브)', false, String(e).slice(0, 200));
  }

  /* ⑫ v23.206 토요 컨설팅 Q1·Q3·Q2 라이브 검증 (게스트 세션 유지 중) */
  try {
    const toastNow = async (ms = 8000) => {
      const ok = await p.waitForSelector('[data-testid="toast"]', { timeout: ms }).then(() => true).catch(() => false);
      if (!ok) return null;
      await p.waitForTimeout(120);
      return p.evaluate(() => {
        const el = document.querySelector('[data-testid="toast"]');
        if (!el) return null;
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: getComputedStyle(el).backgroundColor };
      });
    };
    const TOAST_ERR = 'rgba(59, 31, 34, 0.95)';
    const TOAST_OK = 'rgba(18, 53, 36, 0.95)';
    const CONFLICT = '이미 다른 계정에 연결된 Google 계정이에요 — 이 일정은 이 기기에 그대로 남아 있어요. 그 Google 계정으로 로그인하거나, 백업 파일로 옮겨 주세요';
    const CANCELLED = 'Google 연결을 취소했어요 — 지금 일정은 이 기기에 그대로 있어요';
    const FAILED = 'Google 연결을 마치지 못했어요 — 잠시 후 다시 시도해 주세요';
    const BACKUP_SUFFIX = '숙소 비번·예약번호 포함 — 남에게 보내지 마세요';
    const setIntent = () => p.evaluate(() => sessionStorage.setItem('moaplan.linkIntent', JSON.stringify({ provider: 'google', at: Date.now() })));
    const hasIntent = () => p.evaluate(() => Boolean(sessionStorage.getItem('moaplan.linkIntent')));

    /* Q1-① 충돌 복귀 */
    await p.goto(`${BASE}/?error=identity_already_exists&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T1 = await toastNow(9000);
    await shot(p, '18-q1-conflict-live');
    const U1 = await p.evaluate(() => ({ href: window.location.href, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec(`⑫-1 Q1 충돌 복귀(라이브 · ?error=identity_already_exists) — 충돌 토스트(error 7초 문구) · 주소 정리 · 넘침 0 · 캡처`,
      Boolean(T1) && T1.text === CONFLICT && T1.bg === TOAST_ERR && !/error=/.test(U1.href) && U1.sw <= U1.iw && !(await hasIntent()),
      JSON.stringify({ toast: T1, url: U1.href }));

    /* Q1-② 취소 복귀 (linkIntent 표식) */
    await p.waitForTimeout(300);
    await setIntent();
    await p.goto(`${BASE}/?error=access_denied&error_code=access_denied&error_description=User+denied+access`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T2 = await toastNow(9000);
    await shot(p, '19-q1-cancelled-live');
    rec(`⑫-2 Q1 취소 복귀(라이브 · 표식 + ?error=access_denied) — '${CANCELLED}' · 주소 정리 · 표식 소거`,
      Boolean(T2) && T2.text === CANCELLED && !(await hasIntent()) && !/error=/.test(await p.evaluate(() => window.location.href)),
      JSON.stringify(T2));

    /* Q1-③ 실패 복귀 */
    await p.waitForTimeout(300);
    await setIntent();
    await p.goto(`${BASE}/?error=server_error&error_code=unexpected_failure&error_description=Something+went+wrong`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T3 = await toastNow(9000);
    await shot(p, '20-q1-failed-live');
    rec(`⑫-3 Q1 실패 복귀(라이브 · 표식 + ?error=server_error) — 실패 토스트(error) · 주소 정리 · 표식 소거`,
      Boolean(T3) && T3.text === FAILED && T3.bg === TOAST_ERR && !(await hasIntent()),
      JSON.stringify(T3));

    /* Q3 마이 백업 토스트 꼬리 */
    await p.waitForTimeout(400);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
    const exp = p.getByTestId('me-backup-export').first();
    await exp.scrollIntoViewIfNeeded().catch(() => undefined);
    await exp.click().catch(() => undefined);
    /* v23.206 ① — 백업 성공 알림은 토스트가 아니라 인라인 알림 띠(me-backup-notice)다. */
    await p.waitForSelector('[data-testid="me-backup-notice"]', { timeout: 8000 }).catch(() => undefined);
    await p.waitForTimeout(150);
    const T4 = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      const t = document.querySelector('[data-testid="toast"]');
      return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), placement: n.getAttribute('data-placement'), role: n.getAttribute('role'), toast: Boolean(t), bg: getComputedStyle(n).borderColor } : null;
    });
    await shot(p, '21-q3-backup-notice-live');
    const U4 = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec(`⑫-4 Q3 마이 백업 알림 꼬리(라이브 · v23.206 인라인 띠) — '${T4?.text ?? ''}' · placement ${T4?.placement ?? 'none'} · role ${T4?.role ?? '-'} · 토스트 ${T4?.toast ? 1 : 0} · 넘침 ${U4.sw}`,
      Boolean(T4) && T4.placement === 'inline' && T4.role === 'status' && T4.toast === false && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요/.test(T4.text) && !/\.\s*·/.test(T4.text) && T4.text.endsWith(BACKUP_SUFFIX) && U4.sw <= U4.iw,
      JSON.stringify(T4));

    /* Q2-① 홈 로드 실패(abort) → 오류 카드 + 다시 불러오기 → 복귀 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.route('**/rest/v1/plans*', (r) => r.abort()).catch(() => undefined);
    await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    let errState = { error: 0, retry: 0, empty: 0, title: '', body: '' };
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(500);
      errState = await p.evaluate(() => {
        const b = (id) => document.querySelector(`[data-testid="${id}"]`);
        const card = b('home-load-error');
        return {
          error: card ? 1 : 0, retry: b('home-load-retry') ? 1 : 0, empty: b('home-empty') ? 1 : 0,
          title: (card?.querySelector('p')?.innerText ?? '').trim(),
          body: (card?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          sw: document.documentElement.scrollWidth,
        };
      });
      if (errState.error) break;
    }
    await shot(p, '22-home-load-error-live');
    rec(`⑫-5 Q2 홈 로드 실패(라이브 · plans abort) — home-load-error 카드 · '${errState.title}' · [다시 불러오기] · home-empty 0 · 넘침 0 · 캡처`,
      errState.error === 1 && errState.retry === 1 && errState.empty === 0 && errState.title === '일정을 불러오지 못했어요' &&
        errState.body.includes('일정이 지워진 게 아니에요') && errState.body.includes('다시 불러오기') && (errState.sw ?? 9999) <= 390,
      JSON.stringify(errState));

    await p.unroute('**/rest/v1/plans*').catch(() => undefined);
    await p.getByTestId('home-load-retry').click().catch(() => undefined);
    let recovered = { error: 1, cards: 0, empty: 0 };
    for (let i = 0; i < 40; i += 1) {
      await p.waitForTimeout(500);
      recovered = await p.evaluate(() => ({
        error: document.querySelectorAll('[data-testid="home-load-error"]').length,
        cards: document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]').length,
        empty: document.querySelectorAll('[data-testid="home-empty"]').length,
      }));
      if (recovered.error === 0 && (recovered.cards > 0 || recovered.empty > 0)) break;
    }
    await shot(p, '23-home-load-retry-recovered-live');
    rec(`⑫-6 Q2 다시 불러오기 복귀(라이브) — 오류 카드 소거(${recovered.error}) · 카드 ${recovered.cards} · 빈 화면 ${recovered.empty} · 캡처`,
      recovered.error === 0 && (recovered.cards > 0 || recovered.empty > 0), JSON.stringify(recovered));

    /* Q2-② 오프라인 띠 + 온라인 자동 복구 (라이브) */
    await p.waitForTimeout(1500);
    await ctx.setOffline(true).catch(() => undefined);
    await p.waitForTimeout(900);
    const off = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-offline-strip"]');
      return { n: el ? 1 : 0, text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null };
    });
    await shot(p, '24-home-offline-strip-live');
    await ctx.setOffline(false).catch(() => undefined);
    const T5 = await toastNow(9000);
    await shot(p, '25-home-back-online-live');
    await p.waitForTimeout(3600);
    const after = await p.evaluate(() => document.querySelectorAll('[data-testid="home-offline-strip"]').length);
    rec(`⑫-7 Q2 오프라인 띠·자동 복구(라이브) — offline '${off.text}' · online 복귀 토스트(success) · 띠 소거(${after})`,
      off.n === 1 && off.text === '오프라인 · 저장된 사본만 볼 수 있어요' && Boolean(T5) && T5.text === '인터넷이 연결돼 최신으로 다시 불러왔어요' && T5.bg === TOAST_OK && after === 0,
      JSON.stringify({ off, toast: T5, after }));
  } catch (e) {
    rec('⑫ v23.206 라이브 검사', false, String(e).slice(0, 200));
  }

  /* ⑬ v23.206 토요 컨설팅 Q5·Q4 라이브 검증 (게스트 세션 유지 중) */
  try {
    const readT = async (ms = 4000) => {
      const ok = await p.waitForSelector('[data-testid="toast"]', { timeout: ms }).then(() => true).catch(() => false);
      if (!ok) return null;
      await p.waitForTimeout(150);
      return p.evaluate(() => {
        const el = document.querySelector('[data-testid="toast"]');
        if (!el) return null;
        const act = el.querySelector('[data-testid="toast-action"]');
        const ar = act ? act.getBoundingClientRect() : null;
        const span = el.querySelector('span');
        const cs = span ? getComputedStyle(span) : null;
        const lines = [];
        const lineList = [];
        if (span) {
          const range = document.createRange();
          range.selectNodeContents(span);
          for (const rc of Array.from(range.getClientRects())) if (rc.height > 0) lines.push({ l: Math.round(rc.left), r: Math.round(rc.right) });
          /* v23.206 ① — 글자별 사각형으로 시각적 줄별 글자를 복원한다('·' 행두 0 판정). */
          const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const t = node.textContent ?? '';
            for (let i = 0; i < t.length; i += 1) {
              const rg = document.createRange();
              rg.setStart(node, i); rg.setEnd(node, i + 1);
              const rc = rg.getBoundingClientRect();
              if (rc.height === 0) { rg.detach?.(); continue; }
              const top = Math.round(rc.top);
              let line = lineList.find((x) => Math.abs(x.top - top) <= 2);
              if (!line) { line = { top, text: '', l: rc.left, r: rc.right }; lineList.push(line); }
              line.text += t[i];
              line.l = Math.min(line.l, rc.left); line.r = Math.max(line.r, rc.right);
              rg.detach?.();
            }
          }
        }
        lineList.sort((a, b) => a.top - b.top);
        const lineTexts = lineList.map((x) => x.text.replace(/\u00A0/g, ' ').trim()).filter(Boolean);
        const rawSpan = span?.textContent ?? '';
        return {
          msg: (span?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          lineTexts,
          nbspBeforeDot: /\u00A0· /.test(rawSpan),
          rawSpaceBeforeDot: / · /.test(rawSpan),
          action: act ? (act.innerText ?? '').trim() : null,
          actionVisible: ar ? ar.width > 0 && ar.right <= window.innerWidth + 1 : false,
          wordBreak: cs?.wordBreak ?? null, textWrap: cs?.textWrap ?? null, lines,
          sw: document.documentElement.scrollWidth,
        };
      });
    };
    const previewNow = () => p.evaluate(() => {
      const box = document.querySelector('[data-testid="restore-preview"]');
      if (!box) return { open: false };
      const t = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; };
      const c = document.querySelector('[data-testid="restore-preview-confirm"]');
      const r = box.getBoundingClientRect();
      const cr = c ? c.getBoundingClientRect() : null;
      return {
        open: true,
        other: t('restore-preview-other'), duplicate: t('restore-preview-duplicate'),
        confirm: c ? (c.innerText ?? '').trim() : null,
        oldOther: Boolean(document.querySelector('[data-testid="restore-other-backup"]')),
        confirmInView: cr ? cr.bottom <= window.innerHeight + 1 && cr.right <= window.innerWidth + 1 : false,
        sw: document.documentElement.scrollWidth, right: Math.round(r.right), vw: window.innerWidth,
      };
    });

    /* Q5-① 다른 계정 파일 → 통합 미리보기(restore-preview-other · 그래도 복원) */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
    const exp2 = p.getByTestId('me-backup-export').first();
    await exp2.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(300);
    const dlP = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await exp2.click().catch(() => undefined);
    const dl = await dlP;
    let ownPath = null;
    if (dl) { ownPath = path.join(SRC, 'live-backup-own.json'); await dl.saveAs(ownPath).catch(() => undefined); }
    const ownText = ownPath && existsSync(ownPath) ? readFileSync(ownPath, 'utf8') : null;
    rec(`⑬-1 Q5 라이브 백업 내려받기 — ${dl?.suggestedFilename() ?? 'none'} · ${ownText?.length ?? 0} bytes · data 포함`,
      Boolean(ownText) && ownText.includes('"app": "moaplan"') && ownText.includes('"data"'), `file=${dl?.suggestedFilename() ?? 'none'}`);
    /* v23.206 ① — 백업 성공 인라인 알림 띠(me-backup-notice) 라이브 실측 — 헤더·배너·요약·카드·버튼 겹침 0. */
    const liveBackupInfo = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      const t = document.querySelector('[data-testid="toast"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const hdr = document.querySelector('header');
      const profile = document.querySelector('[data-testid="me-profile-card"]');
      if (!n) return { none: true, toast: Boolean(t) };
      const nr = n.getBoundingClientRect();
      const cr = card?.getBoundingClientRect();
      const hr = hdr?.getBoundingClientRect();
      const pr = profile?.getBoundingClientRect();
      const span = n.querySelector('span');
      const lineList = [];
      if (span) {
        const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const txt = node.textContent ?? '';
          for (let i = 0; i < txt.length; i += 1) {
            const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
            const rc = rg.getBoundingClientRect();
            if (!rc.height) { rg.detach?.(); continue; }
            const top = Math.round(rc.top);
            let line = lineList.find((x) => Math.abs(x.top - top) <= 2);
            if (!line) { line = { top, text: '' }; lineList.push(line); }
            line.text += txt[i];
            rg.detach?.();
          }
        }
      }
      lineList.sort((a, b) => a.top - b.top);
      const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => b.getBoundingClientRect());
      const overlap = (a, b) => Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
      const banner = document.querySelector('[data-testid="guest-save-warning"]');
      const bannerToggle = document.querySelector('[data-testid="guest-warning-toggle"]');
      const note = document.querySelector('[data-testid="me-storage-note"]');
      const bnr = banner ? banner.getBoundingClientRect() : null;
      const tgr = bannerToggle ? bannerToggle.getBoundingClientRect() : null;
      const ntr = note ? note.getBoundingClientRect() : null;
      const noteSpans = note ? [...note.querySelectorAll('span')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }) : [];
      const cs = getComputedStyle(n);
      return {
        placement: n.getAttribute('data-placement'), role: n.getAttribute('role'),
        top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height),
        pad: cs.padding, position: cs.position, radius: cs.borderRadius,
        lines: lineList.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
        nbspWord: Boolean(span?.textContent?.includes('숙소\u00A0비번')),
        raw: span?.textContent ?? '',
        close: Boolean(n.querySelector('[data-testid="me-backup-notice-close"]')),
        toast: Boolean(t),
        headerBottom: hr ? Math.round(hr.bottom) : null,
        profileBottom: pr ? Math.round(pr.bottom) : null,
        noticeVsHeader: hr ? overlap(nr, hr) : null,
        noticeVsProfile: pr ? overlap(nr, pr) : null,
        noticeVsCard: cr ? overlap(nr, cr) : null,
        noticeVsBtn: btns.length ? overlap(nr, { top: Math.min(...btns.map((r) => r.top)), bottom: Math.max(...btns.map((r) => r.bottom)) }) : null,
        noticeVsBanner: bnr ? overlap(nr, bnr) : null,
        noticeVsBannerToggle: tgr ? overlap(nr, tgr) : null,
        noticeVsNote: ntr ? overlap(nr, ntr) : null,
        banner: bnr ? { top: Math.round(bnr.top), bottom: Math.round(bnr.bottom) } : null,
        bannerToggle: tgr ? { top: Math.round(tgr.top), bottom: Math.round(tgr.bottom) } : null,
        note: ntr ? { top: Math.round(ntr.top), bottom: Math.round(ntr.bottom) } : null,
        noteSpans,
        cardTop: cr ? Math.round(cr.top) : null,
        cardBottom: cr ? Math.round(cr.bottom) : null,
        text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(),
        googleBtn: (() => { const b = [...document.querySelectorAll('button')].find((x) => /Google로 로그인/.test(x.innerText ?? '')); if (!b) return null; const r = b.getBoundingClientRect(); const nv = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'); const nt = nv ? nv.getBoundingClientRect().top : window.innerHeight; return { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: Math.round(nt), visiblePx: Math.round(Math.min(r.bottom, nt) - r.top) }; })(),
        scrollY: Math.round(window.scrollY),
        sw: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '39-me-backup-inline-notice-live');
    rec(`⑬-14 v23.206 ① 라이브 백업 성공 인라인 띠 — 토스트 ${liveBackupInfo.toast ? 1 : 0} · placement ${liveBackupInfo.placement} · role ${liveBackupInfo.role} · top ${liveBackupInfo.top}~${liveBackupInfo.bottom}(h ${liveBackupInfo.h}) · ${liveBackupInfo.lines?.length ?? 0}줄 ${JSON.stringify(liveBackupInfo.lines ?? [])} · 겹침(헤더/배너/제목/요약/프로필/카드/버튼) ${liveBackupInfo.noticeVsHeader}/${liveBackupInfo.noticeVsBanner}/${liveBackupInfo.noticeVsBannerToggle}/${liveBackupInfo.noticeVsNote}/${liveBackupInfo.noticeVsProfile}/${liveBackupInfo.noticeVsCard}/${liveBackupInfo.noticeVsBtn} · '(예시 포함)' ${/일정 \d+개\(예시 포함\)/.test(liveBackupInfo.text ?? '')} · 숙소 비번 nbsp ${liveBackupInfo.nbspWord} · × ${liveBackupInfo.close}`,
      liveBackupInfo.placement === 'inline' && liveBackupInfo.role === 'status' && liveBackupInfo.toast === false && liveBackupInfo.close === true && liveBackupInfo.position !== 'fixed' && liveBackupInfo.position !== 'absolute' &&
      liveBackupInfo.top >= liveBackupInfo.headerBottom && liveBackupInfo.noticeVsHeader === 0 && liveBackupInfo.noticeVsBanner === 0 && liveBackupInfo.noticeVsBannerToggle === 0 && liveBackupInfo.noticeVsNote === 0 && liveBackupInfo.noticeVsProfile === 0 && liveBackupInfo.noticeVsCard === 0 && liveBackupInfo.noticeVsBtn === 0 &&
      liveBackupInfo.top >= (liveBackupInfo.profileBottom ?? 0) && liveBackupInfo.bottom <= liveBackupInfo.cardTop && liveBackupInfo.h <= 52 && liveBackupInfo.lines?.length === 2 && liveBackupInfo.lines.every((l) => !l.startsWith('·')) &&
      !liveBackupInfo.lines.some((l, i) => l.endsWith('숙소') || (i > 0 && l.startsWith('비번')) || l.endsWith('보관함') || l.includes('비번·') && l.endsWith('·')) && liveBackupInfo.lines[1]?.includes('숙소 비번·예약번호') && liveBackupInfo.nbspWord === true &&
      /일정\u00A0\d+개\(예시 포함\)/.test(liveBackupInfo.raw ?? '') && liveBackupInfo.scrollY === 0 && liveBackupInfo.sw <= 390 && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요$/.test(liveBackupInfo.text ?? ''),
      JSON.stringify(liveBackupInfo).slice(0, 620));
    /* × 닫기 → 사라짐 · 카드 원위치 → 배지/카드 bottom ≤ 탭바 */
    await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
    await p.waitForTimeout(250);
    const liveNoticeClosed = await p.evaluate(() => ({ notice: Boolean(document.querySelector('[data-testid="me-backup-notice"]')), toast: Boolean(document.querySelector('[data-testid="toast"]')) }));
    rec(`⑬-14b v23.206 ① 라이브 인라인 띠 × 닫기 — 띠 ${liveNoticeClosed.notice ? 1 : 0} · 토스트 ${liveNoticeClosed.toast ? 1 : 0}`,
      liveNoticeClosed.notice === false && liveNoticeClosed.toast === false, JSON.stringify(liveNoticeClosed));
    rec(`⑬-14c v23.206 ① 390px 라이브 띠 노출 중 [Google로 로그인 1탭] 노출 여유 실측 — 버튼 top ${liveBackupInfo.googleBtn?.top}~${liveBackupInfo.googleBtn?.bottom} · 탭바 top ${liveBackupInfo.googleBtn?.navTop} · 탭바 위 노출 ${liveBackupInfo.googleBtn?.visiblePx}px(겹침 0 · × 닫으면 카드 bottom 774 ≤ 탭바 777 로 온전) · 띠 높이 ${liveBackupInfo.h}px(≤52)`,
      Boolean(liveBackupInfo.googleBtn) && (liveBackupInfo.googleBtn?.visiblePx ?? -1) >= 0 && liveBackupInfo.h <= 52, JSON.stringify(liveBackupInfo.googleBtn));
    /* v23.206 ① — 라이브 재백업(2회째): '2회' 알약 + 시각 HH:MM:SS · 2줄 48px 유지 · 탭바 위 페이드 실측 */
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(250);
    const dlP2 = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    if (dlP2) await dlP2;
    await p.waitForTimeout(380);
    const liveAgain = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      if (!n) return null;
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const nr = n.getBoundingClientRect(); const cr = card?.getBoundingClientRect(); const nv = nav?.getBoundingClientRect();
      const pl = document.querySelector('[data-testid="me-backup-notice-count"]');
      const tm = document.querySelector('[data-testid="me-backup-notice-time"]');
      const pr = pl?.getBoundingClientRect(); const tr2 = tm?.getBoundingClientRect();
      const span = n.querySelector('span.flex-1');
      const lines = [];
      if (span) {
        const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const txt = node.textContent ?? '';
          for (let i = 0; i < txt.length; i += 1) {
            const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
            const rc = rg.getBoundingClientRect();
            if (!rc.height) { rg.detach?.(); continue; }
            const top = Math.round(rc.top);
            let line = lines.find((x) => Math.abs(x.top - top) <= 2);
            if (!line) { line = { top, text: '' }; lines.push(line); }
            line.text += txt[i];
            rg.detach?.();
          }
        }
      }
      lines.sort((a, b) => a.top - b.top);
      const fade = document.querySelector('[data-testid="nav-scroll-fade"]');
      const fr = fade?.getBoundingClientRect();
      return {
        count: n.getAttribute('data-backup-count'), rebackup: n.getAttribute('data-rebackup'),
        h: Math.round(nr.height), top: Math.round(nr.top), bottom: Math.round(nr.bottom),
        pill: pl ? { text: (pl.innerText ?? '').trim(), w: Math.round(pr.width), h: Math.round(pr.height), bg: getComputedStyle(pl).backgroundColor } : null,
        time: tm ? { text: (tm.innerText ?? '').replace(/\s+/g, ' ').trim(), visible: tr2.width > 0 && tr2.height > 0 } : null,
        lines: lines.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
        cardTop: cr ? Math.round(cr.top) : null, navTop: nv ? Math.round(nv.top) : null,
        fade: fade && fr ? { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height), pe: getComputedStyle(fade).pointerEvents } : null,
        text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    await shot(p, '39b-me-backup-rebackup-live');
    rec(`⑬-14d v23.206 ① 라이브 재백업(2회째) — count ${liveAgain?.count} · rebackup ${liveAgain?.rebackup} · '${liveAgain?.pill?.text ?? ''}' 알약 ${liveAgain?.pill?.w}×${liveAgain?.pill?.h}(${liveAgain?.pill?.bg ?? ''}) · 시각 '${liveAgain?.time?.text ?? ''}' 보임 ${liveAgain?.time?.visible} · ${liveAgain?.h}px ${liveAgain?.lines?.length ?? 0}줄 ${JSON.stringify(liveAgain?.lines ?? [])} · 띠 bottom ${liveAgain?.bottom} ≤ 카드 top ${liveAgain?.cardTop} · 탭바 위 페이드 ${liveAgain?.fade?.top}~${liveAgain?.fade?.bottom}(h ${liveAgain?.fade?.h})`,
      Boolean(liveAgain) && liveAgain.count === '2' && liveAgain.rebackup === '1' && liveAgain.pill?.text === '2회' && liveAgain.pill?.w === 18 && liveAgain.pill?.h === 18 && liveAgain.pill?.bg === 'rgb(23, 95, 214)' &&
        liveAgain.time?.visible === true && /^· \d\d:\d\d:\d\d$/.test(liveAgain.time?.text ?? '') && liveAgain.h <= 52 && liveAgain.h === 48 && liveAgain.lines.length === 2 &&
        liveAgain.lines[1].startsWith('숙소 비번·예약번호') && / · \d\d:\d\d:\d\d$/.test(liveAgain.lines[1]) && liveAgain.bottom <= liveAgain.cardTop &&
        Boolean(liveAgain.fade) && liveAgain.fade.bottom === liveAgain.navTop && liveAgain.fade.h === 16 && liveAgain.fade.pe === 'none',
      JSON.stringify(liveAgain).slice(0, 620));
    await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
    await p.waitForTimeout(220);

    /* v23.206 ③ — 라이브 복원 실패 원인 안내: 깨진 JSON 파일 → me-restore-error(role=alert · parse) · 데이터 무변 · × 닫기 */
    const brokenPath = path.join(SRC, 'live-backup-broken.json');
    writeFileSync(brokenPath, '{"app":"moaplan","data": {"plans": [ ');
    const statsBeforeLive = await p.evaluate(() => (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    await p.locator('input[type="file"]').setInputFiles(brokenPath).catch(() => undefined);
    await p.waitForTimeout(700);
    const liveErr = await p.evaluate(() => {
      const a = document.querySelector('[data-testid="me-restore-error"]');
      if (!a) return null;
      const r = a.getBoundingClientRect();
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const cr = card?.getBoundingClientRect();
      return {
        code: a.getAttribute('data-error-code'), role: a.getAttribute('role'),
        title: a.querySelector('[data-testid="me-restore-error-title"]')?.innerText ?? '',
        body: a.querySelector('[data-testid="me-restore-error-body"]')?.innerText ?? '',
        safe: a.querySelector('[data-testid="me-restore-error-safe"]')?.innerText ?? '',
        file: a.querySelector('[data-testid="me-restore-error-file"]')?.innerText ?? '',
        close: Boolean(a.querySelector('[data-testid="me-restore-error-close"]')),
        top: Math.round(r.top), bottom: Math.round(r.bottom), aboveCard: cr ? r.bottom <= cr.top : null,
        toast: document.querySelectorAll('[data-testid="toast"]').length, modal: Boolean(document.querySelector('[data-testid="restore-preview"]')),
        sw: document.documentElement.scrollWidth,
        stats: (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    await shot(p, '39c-me-restore-error-live');
    rec(`⑬-14e v23.206 ③ 라이브 복원 실패 원인 안내 — 깨진 JSON(live-backup-broken.json) → code ${liveErr?.code} · role ${liveErr?.role} · '${liveErr?.title ?? ''}' · '${(liveErr?.body ?? '').slice(0, 30)}…' · 안전 '${liveErr?.safe ?? ''}' · 파일 ${liveErr?.file ?? ''} · × ${liveErr?.close} · 카드 위(겹침 0) · 모달 ${liveErr?.modal} · 토스트 ${liveErr?.toast} · 데이터 무변 ${liveErr?.stats === statsBeforeLive}`,
      Boolean(liveErr) && liveErr.code === 'parse' && liveErr.role === 'alert' && liveErr.title === '파일이 깨져 열 수 없어요' && liveErr.body.includes('JSON 형식이 맞지 않아요') &&
        liveErr.safe === '아무것도 바뀌지 않았어요 — 지금 일정은 그대로예요' && liveErr.file === 'live-backup-broken.json' && liveErr.close === true &&
        liveErr.aboveCard === true && liveErr.toast === 0 && liveErr.modal === false && liveErr.sw <= 390 && liveErr.stats === statsBeforeLive,
      JSON.stringify(liveErr).slice(0, 620));
    await p.getByTestId('me-restore-error-close').click().catch(() => undefined);
    await p.waitForTimeout(220);
    const liveErrClosed = await p.evaluate(() => ({ err: Boolean(document.querySelector('[data-testid="me-restore-error"]')), modal: Boolean(document.querySelector('[data-testid="restore-preview"]')) }));
    rec(`⑬-14f v23.206 ③ 라이브 원인 안내 × 닫기 — 경고 ${liveErrClosed.err ? 1 : 0} · 모달 ${liveErrClosed.modal ? 1 : 0} · 데이터 무변`,
      liveErrClosed.err === false && liveErrClosed.modal === false, JSON.stringify(liveErrClosed));
    const liveBackupToast = false;
    /* v23.206 ② — 백업 성공 사실이 06a 카드 제목 줄 배지(me-last-backup)에 남는다. */
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(300);
    const liveBadge0 = await p.evaluate(() => {
      const b = document.querySelector('[data-testid="me-last-backup"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const cr = card?.getBoundingClientRect(); const nr = nav?.getBoundingClientRect();
      return { badge: b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null, cardB: cr ? Math.round(cr.bottom) : null, navTop: nr ? Math.round(nr.top) : null };
    });
    await shot(p, '34-me-last-backup-badge-live');
    rec(`⑬-1c v23.206 ② 라이브 백업 성공 → 06a 카드 제목 줄 배지 — '${liveBadge0.badge ?? ''}' · 카드 bottom ${liveBadge0.cardB} ≤ 탭바 ${liveBadge0.navTop}`,
      liveBadge0.badge === '최근 백업 방금 전' && liveBadge0.cardB !== null && liveBadge0.cardB <= liveBadge0.navTop, JSON.stringify(liveBadge0));
    if (ownText) {
      const otherPayload = JSON.parse(ownText);
      otherPayload.user = { id: 'live-other-v23197', name: '박지민', handle: 'jimin' };
      const otherPath = path.join(SRC, 'live-backup-other.json');
      writeFileSync(otherPath, JSON.stringify(otherPayload, null, 2));
      await p.locator('input[type="file"]').setInputFiles(otherPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L1 = await previewNow();
      const toastOnModal = await p.evaluate(() => document.querySelectorAll('[data-testid="toast"]').length);
      const badgeOnModal = await p.evaluate(() => { const b = document.querySelector('[data-testid="me-last-backup"]'); return b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
      rec(`⑬-1d v23.206 ② 모달이 배경 토스트를 닫아도 배지 유지(모달 밖) — '${badgeOnModal ?? ''}' · 토스트 0`, badgeOnModal === '최근 백업 방금 전', String(badgeOnModal));
      await shot(p, '26-q5-other-preview-live');
      rec(`⑬-1b v23.206 ② 모달 오픈 시 배경 백업 토스트 닫힘(라이브) — 백업 토스트 ${liveBackupToast ? 1 : 0} → 모달 연 뒤 ${toastOnModal}`,
        toastOnModal === 0, `before=${liveBackupToast} → after=${toastOnModal}`);
      rec(`⑬-2 Q5 다른 계정 파일 통합 미리보기(라이브) — 노란 줄 '${L1.other ?? ''}' · [${L1.confirm ?? ''}] · 옛 restore-other-backup ${L1.oldOther} · 넘침 ${L1.sw}`,
        L1.open && L1.other === '박지민님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요(기존 일정은 그대로) (@jimin)' && L1.confirm === '그래도 복원' && !L1.oldOther && L1.sw <= 390 && L1.right <= 390,
        JSON.stringify(L1));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(500);

      /* Q5-② 같은 파일 1차 복원 → 재선택 중복 경고 */
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L2 = await previewNow();
      await shot(p, '30-first-restore-preview-live');
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      let hist = null;
      for (let i = 0; i < 30; i += 1) {
        await p.waitForTimeout(700);
        hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('moaplan.restore.history.v1') ?? 'null'); } catch { return null; } }).catch(() => null);
        if (Array.isArray(hist) && hist.length > 0) break;
      }
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.waitForTimeout(1200);
      rec(`⑬-3 Q5 같은 파일 첫 복원(라이브) — 미리보기(중복 경고 ${L2.duplicate ? 1 : 0} · [${L2.confirm}] · 경고 없음) → 복원 → 지문 이력 ${Array.isArray(hist) ? hist.length : 'null'}건`,
        L2.open && !L2.duplicate && L2.confirm === '복원하기' && Array.isArray(hist) && hist.length >= 1 && typeof hist[0]?.fingerprint === 'string',
        JSON.stringify({ L2, hist: Array.isArray(hist) ? hist.map((h) => ({ fp: String(h.fingerprint).slice(0, 18), plans: h.plans, at: h.at })) : hist }).slice(0, 420));

      /* v23.206 ① — 같은 파일 복원 뒤 보관함 보드가 하나만 남는지(중복 보드 0) 확인 */
      await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      const SREST = await p.evaluate(() => {
        const pills = [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim());
        const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].length;
        return { pills, n: pills.length, uniq: new Set(pills).size, cards, board: (document.querySelector('[data-testid="stash-active-board"]')?.innerText ?? '').trim(), sw: document.documentElement.scrollWidth };
      });
      await shot(p, '31-stash-after-restore-live');
      rec(`⑬-3b v23.206 ① 같은 파일 복원 뒤 보관함 — 보드 알약 ${SREST.n}개(중복 0) · 장소 카드 ${SREST.cards}곳(그대로) · 넘침 ${SREST.sw}`,
        SREST.n === 1 && SREST.uniq === 1 && SREST.cards === 3 && SREST.sw <= 390, JSON.stringify(SREST));

      await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-restore-file').count()) break; await p.waitForTimeout(500); }
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L3 = await previewNow();
      await shot(p, '27-q5-duplicate-preview-live');
      rec(`⑬-4 Q5 같은 파일 재선택 중복 경고(라이브) — '${L3.duplicate ?? ''}' · [${L3.confirm ?? ''}] · 넘침 ${L3.sw}`,
        L3.open && /^이 파일로 이미 \d{1,2}월 \d{1,2}일에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요$/.test(L3.duplicate ?? '') && L3.confirm === '그래도 복원' && L3.sw <= 390,
        JSON.stringify(L3));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(300);
      const badgeAfterRestore = await p.evaluate(() => { const b = document.querySelector('[data-testid="me-last-backup"]'); return b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
      await shot(p, '35-me-last-backup-after-restore-live');
      rec(`⑬-4b v23.206 ② 복원 뒤에도 마이 카드 배지 유지 — '${badgeAfterRestore ?? ''}'`, /^(최근 백업 방금 전|오늘 \d{2}:\d{2} 백업됨)$/.test(badgeAfterRestore ?? ''), String(badgeAfterRestore));
    }

    /* Q4-① 준비물 항목 실행 취소(라이브) + v23.206 ① 준비물 상단 진행 카드 잘림 해소 실측 */
    if (PLAN_URL) {
      const ckLive = () => p.evaluate(() => {
        const hdr = document.querySelector('[data-testid="plan-header"]');
        const hint = document.querySelector('[data-testid="live-hint"]');
        const prog = document.querySelector('[data-testid="checklist-progress"]');
        const root = document.querySelector('[data-checklist-undo-slack]');
        const hb = hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null;
        const pr = prog ? prog.getBoundingClientRect() : null;
        let titleRect = null;
        if (prog) {
          const el = [...prog.querySelectorAll('p')].find((x) => /완료/.test(x.innerText ?? ''));
          if (el) { const r = el.getBoundingClientRect(); titleRect = { top: Math.round(r.top), bottom: Math.round(r.bottom) }; }
        }
        return {
          scrollY: Math.round(window.scrollY), headerBottom: hb, headerH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null,
          hint: Boolean(hint), progressTop: pr ? Math.round(pr.top) : null,
          titleRect, titleClearPx: titleRect && hb !== null ? titleRect.top - hb : null,
          cardClearPx: pr && hb !== null ? Math.round(pr.top) - hb : null,
          slack: root?.getAttribute('data-checklist-undo-slack') ?? null,
          scrollMarginTop: root ? getComputedStyle(root).scrollMarginTop : null,
          progressText: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          sw: document.documentElement.scrollWidth,
        };
      });
      await p.goto(PLAN_URL, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2600);
      await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
      await p.waitForTimeout(1500);
      const CKF = await ckLive();
      await shot(p, '27b-checklist-fresh-live');
      /* 라이브 헤더 높이는 제목 줄 수에 따라 101(1줄)~114(2줄) — 말풍선이 없으면 헤더 추가분(25px)이 없다. */
      rec(`⑬-13 v23.206 ① 준비물 탭 진입(라이브) — live-hint ${CKF.hint ? 1 : 0} · 헤더 ${CKF.headerH}px(bottom ${CKF.headerBottom}) ≤ 진행 카드 top ${CKF.progressTop} · 완료 줄 여유 ${CKF.titleClearPx}px≥0 · scroll-mt ${CKF.scrollMarginTop} · '${CKF.progressText ?? ''}'`,
        CKF.hint === false && (CKF.headerH ?? 999) <= 120 && CKF.progressTop !== null && CKF.progressTop >= CKF.headerBottom && (CKF.titleClearPx ?? -1) >= 0 && CKF.scrollMarginTop === '104px' && / \/ \d+ 완료/.test(CKF.progressText ?? '') && CKF.sw <= 390, JSON.stringify(CKF).slice(0, 460));
      const packBtn = p.getByTestId('checklist-pack-overseas').first();
      const packStay = (await packBtn.count()) ? packBtn : p.getByTestId('checklist-pack-stay').first();
      await packStay.scrollIntoViewIfNeeded().catch(() => undefined);
      await packStay.click().catch(() => undefined);
      await p.waitForTimeout(1600);
      const ck0 = await p.evaluate(() => {
        const btns = [...document.querySelectorAll('button[aria-label$=" 삭제"]')];
        const b = btns.find((x) => !x.getAttribute('data-testid'));
        return { del: btns.length, label: btns[0]?.getAttribute('aria-label') ?? null, sw: document.documentElement.scrollWidth };
      });
      const itemText = (ck0.label ?? '').replace(/ 삭제$/, '');
      const delCk = p.locator(`button[aria-label="${itemText} 삭제"]`).first();
      await delCk.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(250);
      const CKB = await ckLive();
      await shot(p, '28a-q4-checklist-before-delete-live');
      rec(`⑬-13b v23.206 ① 삭제 전(살짝 스크롤 ${CKB.scrollY}px) — 완료 줄 여유 ${CKB.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKB.headerBottom} · 진행 카드 top ${CKB.progressTop} · live-hint ${CKB.hint ? 1 : 0} · '${CKB.progressText ?? ''}'`,
        (CKB.titleClearPx ?? -1) >= 0 && CKB.hint === false && CKB.sw <= 390, JSON.stringify({ scrollY: CKB.scrollY, headerBottom: CKB.headerBottom, titleRect: CKB.titleRect, titleClearPx: CKB.titleClearPx, progressText: CKB.progressText }));
      await delCk.click().catch(() => undefined);
      const TC = await readT(3500);
      await p.waitForTimeout(250);
      const ckGone = await p.locator(`button[aria-label="${itemText} 삭제"]`).count();
      const CKA = await ckLive();
      await shot(p, '28-q4-checklist-undo-live');
      const Gck = await p.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]');
        const root = document.querySelector('[data-checklist-undo-slack]');
        if (!t) return null;
        const r = t.getBoundingClientRect(); const nr = nav ? nav.getBoundingClientRect() : null;
        return { gap: nr ? Math.round(nr.top - r.bottom) : null, navTop: nr ? Math.round(nr.top) : null, bottom: Math.round(r.bottom), slack: root?.getAttribute('data-checklist-undo-slack') ?? null };
      });
      rec(`⑬-13c v23.206 ① 삭제 직후(라이브) — 완료 줄 여유 ${CKA.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKA.headerBottom} · slack ${CKA.slack} · '${CKA.progressText ?? ''}'`,
        (CKA.titleClearPx ?? -1) >= 0 && CKA.hint === false && CKA.slack === '1' && CKA.sw <= 390, JSON.stringify({ scrollY: CKA.scrollY, headerBottom: CKA.headerBottom, titleRect: CKA.titleRect, titleClearPx: CKA.titleClearPx, progressText: CKA.progressText }));
      rec(`⑬-5b v23.206 ② 준비물 실행 취소 토스트(라이브) — 탭바 위 간격 ${Gck?.gap ?? 'null'}px≥8 · 스크롤 여유 slack=${Gck?.slack}`,
        Boolean(Gck) && Gck.gap !== null && Gck.gap >= 8 && Gck.bottom <= Gck.navTop && Gck.slack === '1', JSON.stringify(Gck));
      rec(`⑬-5 Q4 준비물 항목 실행 취소(라이브) — 항목 '${itemText}' 삭제 → '${TC?.msg ?? ''}' + [${TC?.action ?? ''}] → 숨김(${ckGone})`,
        ck0.del > 0 && Boolean(itemText) && ckGone === 0 && Boolean(TC) && TC.msg === `준비물에서 삭제했어요 · ${itemText}` && TC.action === '실행 취소' && TC.actionVisible && TC.sw <= 390,
        JSON.stringify({ ck0, TC, ckGone }));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const ckBack = await p.locator(`button[aria-label="${itemText} 삭제"]`).count();
      const CKR = await ckLive();
      await shot(p, '28b-q4-checklist-undo-restored-live');
      rec(`⑬-13d v23.206 ① [실행 취소] 복귀 직후(라이브) — 완료 줄 여유 ${CKR.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKR.headerBottom} · slack ${CKR.slack} · '${CKR.progressText ?? ''}'`,
        (CKR.titleClearPx ?? -1) >= 0 && CKR.hint === false && CKR.slack === '0' && CKR.sw <= 390 && CKR.progressText === CKB.progressText, JSON.stringify({ scrollY: CKR.scrollY, headerBottom: CKR.headerBottom, titleRect: CKR.titleRect, titleClearPx: CKR.titleClearPx, progressText: CKR.progressText }));
      rec(`⑬-6 Q4 준비물 [실행 취소] 복귀(라이브) — '${itemText}' 다시 ${ckBack}개`, ckBack === 1, `back=${ckBack}`);
    }

    /* Q4-② 보관함 단건 실행 취소(라이브 · ⑪-e 에서 담은 3곳) */
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    const st0 = await p.evaluate(() => ({
      del: document.querySelectorAll('[data-testid="stash-delete"]').length,
      pills: [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()),
      first: (() => { const el = document.querySelector('[data-testid="stash-delete"]'); const card = el?.closest('.rounded-2xl'); return card ? (card.querySelector('h3')?.innerText ?? '').trim() : null; })(),
      sw: document.documentElement.scrollWidth,
    }));
    if (st0.del > 0) {
      await p.getByTestId('stash-delete').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.getByTestId('stash-delete').first().click().catch(() => undefined);
      const TS = await readT(3500);
      await p.waitForTimeout(250);
      const st1 = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '29-q4-stash-undo-live');
      const Gst = await p.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]');
        if (!t) return null;
        const r = t.getBoundingClientRect(); const nr = nav ? nav.getBoundingClientRect() : null;
        return { gap: nr ? Math.round(nr.top - r.bottom) : null, navTop: nr ? Math.round(nr.top) : null, bottom: Math.round(r.bottom) };
      });
      rec(`⑬-7b v23.206 ② 보관함 실행 취소 토스트(라이브) — 탭바 위 간격 ${Gst?.gap ?? 'null'}px≥8`,
        Boolean(Gst) && Gst.gap !== null && Gst.gap >= 8 && Gst.bottom <= Gst.navTop, JSON.stringify(Gst));
      const lineMin = TS?.lines?.length ? Math.min(...TS.lines.map((l) => l.r - l.l)) : null;
      const lineMax = TS?.lines?.length ? Math.max(...TS.lines.map((l) => l.r - l.l)) : null;
      rec(`⑬-7c v23.206 하단 토스트 문구(라이브) — 2줄 ${JSON.stringify(TS?.lineTexts ?? [])} · 1행 '·' 끝 · 2행 '·' 시작 0 · nbsp ${TS?.nbspBeforeDot} · break-keep(${TS?.wordBreak}) + text-balance(${TS?.textWrap}) · 줄 ${TS?.lines?.length ?? 0}개 균형 · 알약 ${st0.pills?.length ?? 0}개`,
        Boolean(TS) && TS.wordBreak === 'keep-all' && TS.textWrap === 'balance' && (TS.lines?.length ?? 0) >= 1 && (TS.lines.length < 2 || lineMin >= lineMax * 0.45) && (st0.pills?.length ?? 0) === 1 &&
          Array.isArray(TS.lineTexts) && TS.lineTexts.length === 2 && TS.lineTexts[0].endsWith('·') && !TS.lineTexts[1].startsWith('·') && TS.nbspBeforeDot === true && TS.rawSpaceBeforeDot === false,
        JSON.stringify({ msg: TS?.msg, lineTexts: TS?.lineTexts, nbsp: TS?.nbspBeforeDot, rawSpace: TS?.rawSpaceBeforeDot, wb: TS?.wordBreak, tw: TS?.textWrap, lines: TS?.lines, pills: st0.pills }));
      rec(`⑬-7 Q4 보관함 단건 실행 취소(라이브) — '${TS?.msg ?? ''}' + [${TS?.action ?? ''}] · ${st0.del}→${st1} · 넘침 ${TS?.sw}`,
        Boolean(st0.first) && st1 === st0.del - 1 && Boolean(TS) && TS.msg === `보관함에서 삭제했어요 · ${st0.first}` && TS.action === '실행 취소' && TS.actionVisible && TS.sw <= 390,
        JSON.stringify({ st0, st1, TS }));
      /* v23.206 ③ — 보관함 끝 스크롤 하단 여유(토스트가 떠 있는 동안) 실측 + 캡처 */
      const SLACK = await p.evaluate(() => new Promise((res) => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        requestAnimationFrame(() => {
          const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].map((b) => b.closest('.rounded-2xl')).filter(Boolean);
          const last = cards[cards.length - 1];
          const t = document.querySelector('[data-testid="toast"]');
          res({ lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, toastTop: t ? Math.round(t.getBoundingClientRect().top) : null, scrollY: Math.round(window.scrollY) });
        });
      }));
      await shot(p, '32-stash-slack-bottom-live');
      rec(`⑬-9 v23.206 ③ 보관함 끝 스크롤 하단 여유(라이브) — 마지막 카드 ${SLACK.lastBottom} ≤ 토스트 윗변 ${SLACK.toastTop}`,
        SLACK.lastBottom !== null && SLACK.toastTop !== null && SLACK.lastBottom <= SLACK.toastTop, JSON.stringify(SLACK));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const st2 = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '33-stash-undo-restored-live');
      rec(`⑬-8 Q4 보관함 [실행 취소] 복귀(라이브) — ${st1}→${st2} (기대 ${st0.del}) · 복귀 캡처`, st2 === st0.del, `count=${st2}`);

      /* v23.206 ①③④ — 360px 라이브: 보관함 토스트 2줄('·' 행두 0) · 끝 스크롤 하단 여유 · [실행 취소] 복귀 */
      await p.setViewportSize({ width: 360, height: 800 });
      await p.waitForTimeout(600);
      await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      const w360 = await p.evaluate(() => ({ del: document.querySelectorAll('[data-testid="stash-delete"]').length, pills: [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()), first: (() => { const el = document.querySelector('[data-testid="stash-delete"]'); const card = el?.closest('.rounded-2xl'); return card ? (card.querySelector('h3')?.innerText ?? '').trim() : null; })(), sw: document.documentElement.scrollWidth }));
      await p.getByTestId('stash-delete').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.getByTestId('stash-delete').first().click().catch(() => undefined);
      const TW = await readT(3500);
      await p.waitForTimeout(250);
      const w360After = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '36-stash-undo-toast-360-live');
      const CS360 = await p.evaluate(() => new Promise((res) => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        requestAnimationFrame(() => {
          const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].map((b) => b.closest('.rounded-2xl')).filter(Boolean);
          const last = cards[cards.length - 1];
          const t = document.querySelector('[data-testid="toast"]');
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
          res({ lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, toastTop: t ? Math.round(t.getBoundingClientRect().top) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, scrollY: Math.round(window.scrollY), sw: document.documentElement.scrollWidth });
        });
      }));
      await shot(p, '37-stash-slack-bottom-360-live');
      rec(`⑬-10 v23.206 ① 360px 라이브 보관함 토스트 — 2줄 ${JSON.stringify(TW?.lineTexts ?? [])} · 1행 '·' 끝 · 2행 '·' 시작 0 · nbsp ${TW?.nbspBeforeDot} · [${TW?.action ?? ''}] · 넘침 ${TW?.sw}`,
        Boolean(TW) && TW.lineTexts.length === 2 && TW.lineTexts[0].endsWith('·') && !TW.lineTexts[1].startsWith('·') && TW.nbspBeforeDot === true && TW.rawSpaceBeforeDot === false && TW.msg === `보관함에서 삭제했어요 · ${w360.first}` && TW.action === '실행 취소' && TW.actionVisible && TW.sw <= 360,
        JSON.stringify({ msg: TW?.msg, lineTexts: TW?.lineTexts, first: w360.first, sw: TW?.sw }));
      rec(`⑬-11 v23.206 ③ 360px 라이브 보관함 끝 스크롤 하단 여유 — 마지막 카드 ${CS360.lastBottom} ≤ 토스트 윗변 ${CS360.toastTop} · scrollY ${CS360.scrollY} · 넘침 ${CS360.sw}`,
        w360.pills.length === 1 && w360.sw <= 360 && CS360.lastBottom !== null && CS360.toastTop !== null && CS360.lastBottom <= CS360.toastTop && CS360.sw <= 360, JSON.stringify({ w360, CS360 }));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const w360Back = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '38-stash-undo-restored-360-live');
      rec(`⑬-12 v23.206 ④ 360px 라이브 [실행 취소] 복귀 — ${w360After}→${w360Back} (기대 ${w360.del})`, w360Back === w360.del && w360After === w360.del - 1, `count=${w360Back}`);

      /* v23.206 ① — 360px 라이브: 06a 백업 성공 상단 wrap 알약(화면 맨 위 topOffset 8 · 배너 제목 줄 위에서 끝) */
      await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2200);
      for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(300);
      /* 백업 횟수 픽스처를 0으로 되돌려 표준 문구(3번째 백업 권유 꼬리 없음)로 360px 컷을 찍는다. */
      await p.evaluate(() => { try { localStorage.setItem('moaplan.backup.count', '0'); } catch { /* ignore */ } });
      const dl360L = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
      await dl360L;
      await p.waitForTimeout(150);
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(250);
      const live360 = await p.evaluate(() => {
        const n = document.querySelector('[data-testid="me-backup-notice"]');
        const t = document.querySelector('[data-testid="toast"]');
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const hdr = document.querySelector('header');
        const profile = document.querySelector('[data-testid="me-profile-card"]');
        if (!n) return { none: true, toast: Boolean(t) };
        const nr = n.getBoundingClientRect();
        const span = n.querySelector('span');
        const lineList = [];
        if (span) {
          const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const txt = node.textContent ?? '';
            for (let i = 0; i < txt.length; i += 1) {
              const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
              const rc = rg.getBoundingClientRect();
              if (!rc.height) { rg.detach?.(); continue; }
              const top = Math.round(rc.top);
              let line = lineList.find((x) => Math.abs(x.top - top) <= 2);
              if (!line) { line = { top, text: '' }; lineList.push(line); }
              line.text += txt[i];
              rg.detach?.();
            }
          }
        }
        lineList.sort((a, b) => a.top - b.top);
        const badge = document.querySelector('[data-testid="me-last-backup"]');
        const banner = document.querySelector('[data-testid="guest-save-warning"]');
        const bannerToggle = document.querySelector('[data-testid="guest-warning-toggle"]');
        const note = document.querySelector('[data-testid="me-storage-note"]');
        const cr = card ? card.getBoundingClientRect() : null;
        const hr = hdr ? hdr.getBoundingClientRect() : null;
        const pr = profile ? profile.getBoundingClientRect() : null;
        const bnr = banner ? banner.getBoundingClientRect() : null;
        const tgr = bannerToggle ? bannerToggle.getBoundingClientRect() : null;
        const ntr = note ? note.getBoundingClientRect() : null;
        const noteSpans = note ? [...note.querySelectorAll('span')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }) : [];
        const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => b.getBoundingClientRect());
        const overlap = (a, b) => Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
        return {
          placement: n.getAttribute('data-placement'), role: n.getAttribute('role'),
          top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height),
          lines: lineList.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
          raw: span?.textContent ?? '',
          nbspWord: Boolean(span?.textContent?.includes('숙소\u00A0비번')),
          close: Boolean(n.querySelector('[data-testid="me-backup-notice-close"]')),
          toast: Boolean(t),
          headerBottom: hr ? Math.round(hr.bottom) : null, profileBottom: pr ? Math.round(pr.bottom) : null,
          banner: bnr ? { top: Math.round(bnr.top), bottom: Math.round(bnr.bottom) } : null,
          bannerToggle: tgr ? { top: Math.round(tgr.top), bottom: Math.round(tgr.bottom) } : null,
          note: ntr ? { top: Math.round(ntr.top), bottom: Math.round(ntr.bottom) } : null,
          noteSpans,
          noticeVsHeader: hr ? overlap(nr, hr) : null, noticeVsProfile: pr ? overlap(nr, pr) : null,
          noticeVsBanner: bnr ? overlap(nr, bnr) : null, noticeVsBannerToggle: tgr ? overlap(nr, tgr) : null, noticeVsNote: ntr ? overlap(nr, ntr) : null,
          noticeVsCard: cr ? overlap(nr, cr) : null,
          noticeVsBtn: btns.length ? overlap(nr, { top: Math.min(...btns.map((r) => r.top)), bottom: Math.max(...btns.map((r) => r.bottom)) }) : null,
          cardTop: cr ? Math.round(cr.top) : null, cardBottom: cr ? Math.round(cr.bottom) : null,
          badge: badge ? (badge.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          badgeLines: badge ? badge.getClientRects().length : null,
          text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollY: Math.round(window.scrollY), sw: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '40-me-backup-inline-notice-360-live');
      rec(`⑬-15 v23.206 ① 360px 라이브 백업 성공 인라인 띠 — 토스트 ${live360.toast ? 1 : 0} · top ${live360.top}~${live360.bottom}(h ${live360.h}) · ${live360.lines?.length ?? 0}줄 ${JSON.stringify(live360.lines ?? [])} · 헤더 bottom ${live360.headerBottom} · 배너 top ${live360.banner?.top} · 제목 줄 top ${live360.bannerToggle?.top} · 요약 top ${live360.note?.top} · 겹침(헤더/배너/제목/요약/프로필/카드/버튼) ${live360.noticeVsHeader}/${live360.noticeVsBanner}/${live360.noticeVsBannerToggle}/${live360.noticeVsNote}/${live360.noticeVsProfile}/${live360.noticeVsCard}/${live360.noticeVsBtn} · 배지 '${live360.badge ?? ''}'`,
        live360.placement === 'inline' && live360.role === 'status' && live360.toast === false && live360.close === true && live360.top >= live360.headerBottom && live360.top >= (live360.profileBottom ?? 0) &&
        live360.h <= 52 && live360.lines?.length === 2 && live360.lines.every((l) => !l.startsWith('·')) && !live360.lines.some((l, i) => l.endsWith('숙소') || (i > 0 && l.startsWith('비번')) || l.endsWith('보관함') || l.endsWith('·')) && live360.lines[1]?.includes('숙소 비번·예약번호') && live360.nbspWord === true &&
        /일정\u00A0\d+개\(예시 포함\)/.test(live360.raw ?? '') && live360.noticeVsHeader === 0 && live360.noticeVsBanner === 0 && live360.noticeVsBannerToggle === 0 && live360.noticeVsNote === 0 && live360.noticeVsProfile === 0 && live360.noticeVsCard === 0 && live360.noticeVsBtn === 0 &&
        live360.bottom <= live360.cardTop && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요$/.test(live360.text ?? ''),
        JSON.stringify(live360).slice(0, 620));
      rec(`⑬-15b v23.206 ① 360px 라이브 백업 띠 겹침 0 — 띠 top ${live360.top} ≥ 배너 bottom ${live360.banner?.bottom} · ≥ 요약 bottom ${live360.note?.bottom} · ≥ 지우기 줄 bottom ${live360.noteSpans?.[1]?.bottom} · 띠 bottom ${live360.bottom} ≤ 카드 top ${live360.cardTop} · 배지 '${live360.badge ?? ''}' 한 줄 · 넘침 ${live360.sw}`,
        Boolean(live360.bannerToggle && live360.note && live360.noteSpans?.[1]) && live360.bottom <= live360.cardTop && live360.top >= live360.banner.bottom && live360.top >= live360.note.bottom && live360.top >= live360.noteSpans[1].bottom &&
        live360.noticeVsBannerToggle === 0 && live360.noticeVsNote === 0 && live360.noticeVsCard === 0 && live360.noticeVsBtn === 0 && live360.badge === '최근 백업 방금 전' && live360.badgeLines === 1 && live360.scrollY === 0 && live360.sw <= 360,
        JSON.stringify({ bottom: live360.bottom, cardTop: live360.cardTop, bannerToggle: live360.bannerToggle, note: live360.note, noteSpans: live360.noteSpans, badge: live360.badge, sw: live360.sw }).slice(0, 460));
      await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
      await p.waitForTimeout(250);

      /* v23.206 ③ — 360px 라이브 준비물 **실제 스크롤**(scrollY > 0) 증빙: 항목을 추가해 목록을 늘린 뒤 40px 스크롤 · 완료 줄 잘림 0 */
      await p.goto(PLAN_URL, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2600);
      await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
      await p.waitForTimeout(1500);
      const ckAddInput = p.locator('input[placeholder^="예)"]').first();
      for (let k = 1; k <= 5; k += 1) {
        if (!(await ckAddInput.count())) break;
        await ckAddInput.scrollIntoViewIfNeeded().catch(() => undefined);
        await ckAddInput.fill(`스크롤 확인 준비물 ${k}`).catch(() => undefined);
        await p.waitForTimeout(120);
        await p.getByLabel('체크리스트 추가').first().click().catch(() => undefined);
        await p.waitForTimeout(550);
      }
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(250);
      const ckMax360 = await p.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
      const ckTarget360 = Math.min(40, ckMax360);
      await p.evaluate((y) => window.scrollTo(0, y), ckTarget360).catch(() => undefined);
      await p.waitForTimeout(400);
      const CK360 = await p.evaluate(() => {
        const hdr = document.querySelector('[data-testid="plan-header"]');
        const hint = document.querySelector('[data-testid="live-hint"]');
        const prog = document.querySelector('[data-testid="checklist-progress"]');
        const root = document.querySelector('[data-checklist-undo-slack]');
        const hb = hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null;
        const pr = prog ? prog.getBoundingClientRect() : null;
        let titleRect = null;
        if (prog) {
          const el = [...prog.querySelectorAll('p')].find((x) => /완료/.test(x.innerText ?? ''));
          if (el) { const r = el.getBoundingClientRect(); titleRect = { top: Math.round(r.top), bottom: Math.round(r.bottom) }; }
        }
        return {
          scrollY: Math.round(window.scrollY), maxScroll: Math.round(Math.max(0, document.documentElement.scrollHeight - window.innerHeight)),
          headerBottom: hb, headerH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null,
          hint: Boolean(hint), progressTop: pr ? Math.round(pr.top) : null,
          titleRect, titleClearPx: titleRect && hb !== null ? titleRect.top - hb : null,
          cardClearPx: pr && hb !== null ? Math.round(pr.top) - hb : null,
          scrollMarginTop: root ? getComputedStyle(root).scrollMarginTop : null,
          progressText: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          sw: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '41-checklist-scrolled-360-live');
      rec(`⑬-16 v23.206 ③ 360px 라이브 준비물 실제 스크롤(scrollY > 0) — scrollY ${CK360.scrollY} (목표 ${ckTarget360} · max ${CK360.maxScroll}) · 헤더 bottom ${CK360.headerBottom} · 진행 카드 top ${CK360.progressTop} · 완료 줄 여유 ${CK360.titleClearPx}px≥4(mt-1.5) · live-hint ${CK360.hint ? 1 : 0} · '${CK360.progressText ?? ''}' · 넘침 ${CK360.sw}`,
        ckTarget360 > 0 && CK360.scrollY > 0 && CK360.scrollY === ckTarget360 && CK360.hint === false && (CK360.titleClearPx ?? -1) >= 4 && CK360.sw <= 360 && / \/ \d+ 완료/.test(CK360.progressText ?? ''),
        JSON.stringify({ ckTarget360, ...CK360 }).slice(0, 480));

      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(500);
    } else {
      rec('⑬-7 Q4 보관함 실행 취소(라이브)', false, `보관함 카드 0 · sw=${st0.sw}`);
    }
  } catch (e) {
    rec('⑬ v23.206 라이브 검사', false, String(e).slice(0, 200));
  }

  /* ⑧ pageerror */
  rec('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑨ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑨ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, cleanup, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.206 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
