/**
 * v23.197 화면 검증 (데모, 390×844 · 360×800 · 320×568 + Q1 12곳 fixture · 야간 픽스처) — 디자인·UI 개편 44탄(무료·웹).
 *   ① 03d(390/360) — 첫 줄 시차 상시 노출('현지 HH:MM · 한국과 같은 시간') · 예보 범위 안내 한 줄(‘여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요’) · 넘침 0
 *   ② 03d 첫 일정 토스트 — '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'(상단 알약 · 보조 칩 안 가림)
 *   ③ 05h 슬림 띠(390/360/320) — 시차 없음 · 한 줄(h34) · '현재 … 이슬비 [예보 밖]' · 시각 aria '현지 HH:MM'
 *   ④ 05b 320 펼침 — 고정 CTA 경계에 글줄 걸침 0(하드 컷 해소) · summary 헤더 아래 · '아래로 더 내려가요 ▾'
 *   ⑤ 06a-me-top 390 — 보관 안내 두 줄(각 1줄) · 백업 불릿 3개 모두 탭바 위 온전
 *   ⑥ 03-map 다구간(390/360) — 해외 알약 '하루 전체 구글맵' · aria/title Day 전체 · 구간 칩 '이 구간' · 누락 안내 없음(6곳) · 알약 넘침 0
 *   ⑦ Q1 12곳 fixture — '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' · 구간 칩 11 · waypoints 9 · 포함 11곳
 *   ⑧ 야간 픽스처(is_day=0) — 03d 밤 알약·'밤'·시차 · 05h 밤 알약·한 줄
 *   ⑨ 마이 버전 0.8.197 (v23.197) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23176
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23176');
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
/* 예보 범위 밖(오늘 하루치만) · 상태 문구 '이슬비'(code 51) 고정. isDay 0 이면 야간. */
const meteoBody = (isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 51, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (isDay, viewport = { width: 390, height: 844 }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: meteoBody(isDay) })).catch(() => undefined);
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
const createOsakaPlan = async (p) => {
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(700);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(250); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(350); }
  await p.waitForTimeout(500);
};

try {
  /* ───────── Context A: 낮 · 예보 범위 밖 ───────── */
  const { ctx, p } = await makeCtx(1);
  await enterGuest(p);
  await createOsakaPlan(p);

  /* ② 03d 첫 일정 토스트 */
  const T = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height) }; };
    const toast = document.querySelector('[data-testid="toast"]');
    const quick = document.querySelector('[data-testid="empty-quick-fill"]');
    const btns = [...(quick?.querySelectorAll('button') ?? [])].map((b) => b.getAttribute('data-testid'));
    return {
      toast: toast ? { placement: toast.getAttribute('data-placement'), text: (toast.innerText ?? '').replace(/\s+/g, ' ').trim(), ...r(toast), sw: toast.scrollWidth, cw: toast.clientWidth, lines: Math.round(toast.getBoundingClientRect().height) } : null,
      quick: r(quick), btns, topAttr: document.documentElement.getAttribute('data-top-toast'), scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '01-03d-toast-390');
  record(
    "② 03d 첫 일정 토스트 — 상단 알약 · '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원' · 말줄임 0(sw ≤ cw) · 보조 칩 5개 안 가림 · 넘침 0",
    Boolean(T.toast) && T.toast.placement === 'top' && T.toast.text === '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원' && T.toast.sw <= T.toast.cw + 1 && T.toast.b <= (T.quick?.t ?? 0) - 100 && T.btns.length === 5 && T.scrollW <= 390,
    JSON.stringify(T),
  );

  /* ① 03d(390/360) — 시차 상시 노출 · 예보 범위 안내 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const A = await p.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const tb = q('travelbar');
      const row = q('travelbar-row');
      const lt = q('plan-local-time');
      const line = q('plan-local-time-line');
      const off = q('plan-local-time-offset');
      const note = q('travelbar-forecast-range-note');
      const pill = q('travelbar-weather-note');
      const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width), l: Math.round(b.left), r: Math.round(b.right) }; };
      return {
        tb: rect(tb), rowCW: row?.clientWidth, rowSW: row?.scrollWidth, rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
        lt: lt ? (lt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, ltTitle: lt?.getAttribute('title') ?? '', ltLines: lt?.getClientRects().length ?? null,
        off: off ? { text: (off.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: off.getClientRects().length, w: Math.round(off.getBoundingClientRect().width) } : null,
        line: line ? (line.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(note.getBoundingClientRect().height), sw: note.scrollWidth, cw: note.clientWidth } : null,
        pill: pill ? (pill.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, `02-03d-travelbar-${w}`);
    record(
      `①-${w} 03d — 시차 상시 노출('현지 HH:MM · 한국과 같은 시간' · 1줄) · 예보 범위 안내 '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요'(${w === 390 ? '1줄' : '≤2줄'}) · '출발 D-21 · 예보 밖' · 넘침 0`,
      Boolean(A.off) && /^현지 \d{2}:\d{2}$/.test(A.lt?.split(' · ')[0] ?? '') && A.off?.text === '· 한국과 같은 시간' && A.ltLines === 1 && A.off?.lines === 1 && /한국/.test(A.ltTitle) &&
        Boolean(A.note) && A.note?.text === '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요' && (A.note?.sw ?? 999) <= (A.note?.cw ?? 0) + 1 && (w === 390 ? A.note?.h <= 20 : A.note?.h <= 36) &&
        A.pill === '출발 D-21 · 예보 밖' && A.rowSW <= A.rowCW && A.scrollW <= w,
      JSON.stringify(A),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ③ 05h 슬림 띠 — 랜드마크 1탭 → 시차 없음 · 한 줄 · 현재+이슬비+예보 밖 */
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(700);
  }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const el = q('travelbar'); const row = q('travelbar-row');
      if (!el || !row) return null;
      const now = q('travelbar-weather-now'); const txt = q('travelbar-weather-text'); const out = q('travelbar-weather-out'); const tval = q('plan-local-time-value');
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowCW: row.clientWidth, rowSW: row.scrollWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        now: now ? { text: (now.innerText ?? '').trim(), display: getComputedStyle(now).display } : null,
        wtext: txt ? { text: (txt.innerText ?? '').trim(), display: getComputedStyle(txt).display, sw: txt.scrollWidth, cw: txt.clientWidth } : null,
        out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display } : null,
        tval: tval ? { text: (tval.innerText ?? '').trim(), aria: tval.getAttribute('aria-label') ?? '' } : null,
        hasOffset: Boolean(q('plan-local-time-offset')), hasRangeNote: Boolean(q('travelbar-forecast-range-note')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const wide = w >= 360;
    record(
      `③-${w} 05h 슬림 띠 — 시차·예보 안내 없음(한 줄 유지) · '현재' + 이슬비${wide ? " + '예보 밖'" : ''} · 시각 aria '현지 HH:MM' · 한 줄(h34) · 넘침 0`,
      Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w && F.hasOffset === false && F.hasRangeNote === false &&
        F.now?.display !== 'none' && F.now?.text === '현재' && F.wtext?.display !== 'none' && F.wtext?.text === '이슬비' && (F.wtext?.sw ?? 999) <= (F.wtext?.cw ?? 0) &&
        (wide ? F.out?.display !== 'none' && F.out?.text === '예보 밖' : F.out?.display === 'none') && /^현지 \d{2}:\d{2}$/.test(F.tval?.aria ?? '') && /^\d{2}:\d{2}$/.test(F.tval?.text ?? ''),
      JSON.stringify(F),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ④ 05b 320 펼침 — 경계 하드 컷 0 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);

  /* ⑤ 06a-me-top 390 — 보관 안내 두 줄 각 1줄 · 불릿 3개 탭바 위 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const M = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-storage-note"]');
    const spans = note ? [...note.querySelectorAll('span.block')].map((s) => ({ text: (s.innerText ?? '').trim(), lines: s.getClientRects().length, sw: s.scrollWidth, cw: s.clientWidth })) : [];
    const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const lis = [...(ul?.querySelectorAll('li') ?? [])].map((li) => { const r = li.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), text: (li.innerText ?? '').trim() }; });
    return { noteH: note ? Math.round(note.getBoundingClientRect().height) : null, spans, ulB: ul ? Math.round(ul.getBoundingClientRect().bottom) : null, lis, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '06a-me-top-390');
  record(
    '⑤ 06a-me-top 390 — 보관 안내 1줄·지우기 1줄(접힘 0) · 백업 불릿 3개 모두 탭바 위 온전 · 넘침 0',
    M.spans.length === 2 && M.spans.every((s) => s.lines === 1 && s.sw <= s.cw + 1) && M.noteH <= 40 && M.spans[0].text === '보관: 앱 삭제 전까지 · 백업: 파일 관리자 › 다운로드' && M.spans[1].text === '지우기: 브라우저 설정 › 사이트 데이터 삭제' &&
      M.lis.length === 3 && (M.ulB ?? 9999) < (M.navTop ?? 0) && M.lis.every((l, i) => i === 0 || l.t >= M.lis[i - 1].b - 1) && M.scrollW <= 390,
    JSON.stringify(M),
  );

  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const hb = p.getByTestId('pro-scroll-hint');
  if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1100); }
  const CUT = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const sum = document.querySelector('[data-testid="pro-terms-accordion"] summary');
    const more = document.querySelector('[data-testid="pro-scroll-more"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]');
    const footTop = foot ? foot.getBoundingClientRect().top : null;
    let cuts = [];
    if (dlg && footTop != null) {
      const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && !foot.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) {
            if (rc.height > 0 && rc.top < footTop - 1 && rc.bottom > footTop + 1) cuts.push({ text: t.slice(0, 24), t: Math.round(rc.top), b: Math.round(rc.bottom) });
          }
          rg.detach?.();
        }
        n = walker.nextNode();
      }
    }
    const mr = more?.getBoundingClientRect(); const cr = cta?.getBoundingClientRect();
    return {
      open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open ?? null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null,
      footTop: footTop != null ? Math.round(footTop) : null, cuts,
      hdrBottom: hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null, sumTop: sum ? Math.round(sum.getBoundingClientRect().top) : null,
      more: more ? (more.innerText ?? '').replace(/\s+/g, ' ').trim() : null, moreAboveCta: Boolean(mr && cr) && mr.bottom <= cr.top,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04-05b-320-expanded');
  record(
    "④ 05b 320 펼침 — 고정 CTA 경계에 걸친 글줄 0(하드 컷 해소 · 줄 윗선 맞춤) · summary 스티키 헤더 아래 · 접이식 열림 · '아래로 더 내려가요 ▾' CTA 위 · 넘침 0",
    CUT.open === true && (CUT.scrollTop ?? 0) > 0 && CUT.cuts.length === 0 && (CUT.sumTop ?? 0) >= (CUT.hdrBottom ?? 0) && CUT.more === '아래로 더 내려가요 ▾' && CUT.moreAboveCta && CUT.scrollW <= 320,
    JSON.stringify(CUT),
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑥ 03-map 다구간(예시 오사카) 390/360 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  {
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
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(600);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(500);
    const MP = await p.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const ext = q('map-external-directions');
      const dock = q('map-directions-dock');
      const seg = q('route-map-seg');
      const omitted = q('map-route-omitted');
      const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      return {
        extText: ext ? (ext.innerText ?? '').replace(/\s+/g, ' ').trim() : null, extAria: ext?.getAttribute('aria-label') ?? '', extTitle: ext?.getAttribute('title') ?? '',
        ext: rect(ext), dock: rect(dock), segs: document.querySelectorAll('[data-testid="route-map-seg"]').length,
        segAria: seg?.getAttribute('aria-label') ?? '', segTitle: seg?.getAttribute('title') ?? '',
        omitted: omitted ? (omitted.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, `03-map-multi-${w}`);
    record(
      `⑥-${w} 03-map 다구간 — 해외 알약 '하루 전체 구글맵'(넘침 0 · 도크 안) · aria/title Day 전체 · 구간 칩 aria/title '이 구간' · 누락 안내 없음(6곳 ≤ 11) · 넘침 0`,
      MP.extText === '하루 전체 구글맵' && /Day 전체\(첫 장소 → 마지막, 경유지 포함\) 구글맵 길찾기 열기/.test(MP.extAria) && /Day 전체\(첫 장소 → 마지막\)/.test(MP.extTitle) &&
        /이 구간 추정/.test(MP.segAria) && /^이 구간 · 실제 이동시간 아님/.test(MP.segTitle) && MP.omitted === null && MP.segs >= 1 &&
        (MP.ext?.r ?? 9999) <= (MP.dock?.r ?? 0) && (MP.ext?.l ?? 0) >= (MP.dock?.l ?? 0) && MP.scrollW <= w,
      JSON.stringify(MP),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ⑨ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  record(`⑨ 마이 버전 — ${LABEL} 노출`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `has=${bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)}`);
  await ctx.close();

  /* ───────── Context B: Q1 12곳 fixture ───────── */
  {
    const { ctx: ctx2, p: p2 } = await makeCtx(1);
    await enterGuest(p2);
    const seeded = await p2.evaluate(() => {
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
    await p2.goto(`${BASE}/#/plan/plan_twelve`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p2.waitForTimeout(1800);
    for (let i = 0; i < 30; i += 1) { if (await p2.getByTestId('route-map-title').count()) break; await p2.waitForTimeout(400); }
    await p2.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p2.waitForTimeout(700);
    const Q1 = await p2.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const omitted = q('map-route-omitted');
      const ext = q('map-external-directions');
      const href = ext?.getAttribute('href') ?? '';
      const u = href ? new URL(href) : null;
      const wp = u?.searchParams.get('waypoints') ?? '';
      const dock = q('map-directions-dock');
      const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
      return {
        seeded: Boolean(document.querySelector('[data-testid="route-map-title"]')),
        omitted: omitted ? (omitted.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        omittedNums: omitted?.getAttribute('data-omitted-numbers') ?? '',
        extText: ext ? (ext.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        extAria: ext?.getAttribute('aria-label') ?? '',
        waypoints: wp ? wp.split('|').length : 0, origin: u?.searchParams.get('origin') ?? '', dest: u?.searchParams.get('destination') ?? '',
        segs: document.querySelectorAll('[data-testid="route-map-seg"]').length,
        ext: rect(ext), dock: rect(dock), scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p2, '05-q1-12places-390');
    record(
      "⑦ Q1 12곳 fixture — '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' · 알약 '하루 전체 구글맵' · 구간 칩 11 · waypoints 9 · 도착=쓰텐카쿠 · 넘침 0",
      Boolean(seeded) && Q1.seeded && Q1.omitted === '좌표 있는 12곳 중 11곳만 구글맵에 연결 — 11번 빠짐 · 그 구간은 구간 칩으로' && Q1.omittedNums === '11' && Q1.extText === '하루 전체 구글맵' && /12곳 중 11곳/.test(Q1.extAria) &&
        Q1.segs === 11 && Q1.waypoints === 9 && Q1.origin === '간사이공항 일본 오사카' && Q1.dest === '쓰텐카쿠 일본 오사카' && (Q1.ext?.r ?? 9999) <= (Q1.dock?.r ?? 0) && Q1.scrollW <= 390,
      JSON.stringify(Q1),
    );
    await ctx2.close();
  }

  /* ───────── Context C: 야간 픽스처(is_day=0) — 03d · 05h ───────── */
  {
    const { ctx: ctx3, p: p3 } = await makeCtx(0);
    await enterGuest(p3);
    await createOsakaPlan(p3);
    for (let i = 0; i < 30; i += 1) { if (!(await p3.locator('[data-testid="toast"]').count())) break; await p3.waitForTimeout(400); }
    await p3.waitForTimeout(600);
    await p3.evaluate(() => window.scrollTo(0, 0));
    await p3.waitForTimeout(350);
    const N3 = await p3.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const emo = q('travelbar-weather-emoji-lg'); const night = q('travelbar-weather-night'); const off = q('plan-local-time-offset');
      const ecs = emo ? getComputedStyle(emo) : null;
      return {
        emoji: emo ? { text: (emo.innerText ?? '').trim(), night: emo.getAttribute('data-night'), bg: ecs.backgroundColor, color: ecs.color, title: emo.getAttribute('title') ?? '' } : null,
        night: night ? (night.innerText ?? '').trim() : null, offset: off ? (off.innerText ?? '').trim() : null, scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p3, '06-03d-night-390');
    if (await p3.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p3.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await p3.getByTestId('landmark-next-action').count()) break; await p3.waitForTimeout(250); }
      await p3.waitForTimeout(800);
    }
    await p3.evaluate(() => window.scrollTo(0, 0));
    await p3.waitForTimeout(350);
    const N5 = await p3.evaluate(() => {
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const el = q('travelbar'); const row = q('travelbar-row'); const emo = q('travelbar-weather-emoji');
      const ecs = emo ? getComputedStyle(emo) : null;
      return {
        compact: el?.getAttribute('data-compact') ?? null, h: el ? Math.round(el.getBoundingClientRect().height) : null, rowCW: row?.clientWidth, rowSW: row?.scrollWidth,
        text: row ? (row.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        emoji: emo ? { text: (emo.innerText ?? '').trim(), night: emo.getAttribute('data-night'), bg: ecs.backgroundColor, title: emo.getAttribute('title') ?? '' } : null,
        hasOffset: Boolean(q('plan-local-time-offset')), scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p3, '06-05h-night-390');
    record(
      "⑧ 야간 픽스처 — 03d 밤 알약(#26364D)·'밤'·'현지 … · 한국과 같은 시간' · 05h 슬림 띠 밤 알약 · 시차 없음 · '현재 🌧️ 4° 이슬비 예보 밖' 한 줄(h34) · 넘침 0",
      Boolean(N3.emoji && N3.night) && N3.emoji?.night === '1' && N3.emoji?.bg === 'rgb(38, 54, 77)' && N3.emoji?.color === 'rgb(255, 255, 255)' && N3.emoji?.title === '현지 밤' && N3.night === '밤' && N3.offset === '· 한국과 같은 시간' && N3.scrollW <= 390 &&
        N5.compact === '1' && N5.h === 34 && N5.rowSW <= N5.rowCW && N5.hasOffset === false && N5.emoji?.night === '1' && N5.emoji?.bg === 'rgb(38, 54, 77)' && N5.emoji?.title === '현지 밤' && /현재 .+° 이슬비 ?예보 밖/.test(N5.text ?? '') && N5.scrollW <= 390,
      JSON.stringify({ N3, N5 }),
    );
    await ctx3.close();
  }

  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 3).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.197 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
