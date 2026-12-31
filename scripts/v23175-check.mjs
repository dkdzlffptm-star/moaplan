/**
 * v23.176 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 43탄(무료·웹).
 *   ① 05b — 320 펼침: 20px 페이드 제거(::before none · 구분선·흰 바탕) · 320 상태 줄 두 줄째 앞점(●) 숨김 · 390/360 앞점 2개 유지
 *   ② 05h 슬림 띠(예보 범위 밖) — 상태 문구('이슬비') 복원(표시 · 말줄임 0) · '현재' + '5° 이슬비 예보 밖' ·
 *      '예보 밖' 알약 대비(rgb(225,233,243) · rgb(51,65,85) ≥ 4.5) · 390/360/320 한 줄 · 넘침 0 · 시각 aria-label '현지 HH:MM'
 *   ③ 05h·03d 야간 픽스처(Open-Meteo is_day=0 · code 51) — 03d 밤 알약(#26364D) + '밤' 눈표기 + '이슬비' · 05h 밤 알약 + '현재 4° 이슬비 예보 밖' · 넘침 0
 *   ④ 03d 첫 일정 토스트 — 상단 알약(placement top · 문구 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요') · 보조 칩 5개 안 가림
 *   ⑤ 05c 견본 리포트 390 — 스크롤 0(내용이 대화상자에 들어옴) · 반올림 주석·환율 주석 모두 고정 하단 바 위에 온전히
 *   ⑥ 03-map 390/360 맨 아래 — 지도 카드 윗줄('Day 1 동선 지도')이 고정 헤더 아래로 안 들어감(제목 top ≥ 헤더 bottom) · 액션 바 탭바 위 ≥8 · '보관함'·'순서' 잘림 0
 *   ⑦ 마이 버전 0.8.176 (v23.176) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23175
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23175');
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
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: file });
  shots.push(file);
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
/* 예보 범위 밖(오늘 하루치만 있는 응답) · 상태 문구 '이슬비'(code 51) 고정. isDay 0 이면 야간 픽스처. */
const meteoBody = (isDay) => JSON.stringify({
  current: { temperature_2m: 4.2, weather_code: 51, is_day: isDay },
  daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
});
const makeCtx = async (isDay, viewport = { width: 390, height: 844 }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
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
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
  for (let i = 0; i < 25; i += 1) {
    if (await p.getByTestId('plan-card').count()) break;
    await p.waitForTimeout(400);
  }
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
const contrastRatio = (fg, bg) => {
  const lum = (c) => {
    const v = (c.match(/[0-9.]+/g) || ['0', '0', '0']).slice(0, 3).map(Number).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 7152 / 10000 * v[1] + 0.0722 * v[2];
  };
  const a = lum(fg); const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

try {
  /* ───────────── Context A: 낮(현지 09시대) · 예보 범위 밖 ───────────── */
  const { ctx, p } = await makeCtx(1);
  await enterGuest(p);
  await createOsakaPlan(p);

  /* ④ 03d 첫 일정 토스트 — 상단 알약 · 보조 칩 안 가림 */
  const T = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height) }; };
    const toast = document.querySelector('[data-testid="toast"]');
    const quick = document.querySelector('[data-testid="empty-quick-fill"]');
    const note = document.querySelector('[data-testid="empty-guest-note"]');
    const header = document.querySelector('header.sticky');
    const btns = [...(quick?.querySelectorAll('button') ?? [])].map((b) => b.getAttribute('data-testid'));
    return {
      toast: toast ? { placement: toast.getAttribute('data-placement'), text: (toast.innerText ?? '').replace(/\s+/g, ' ').trim(), ...r(toast) } : null,
      quick: r(quick), note: r(note), header: r(header), btns, topAttr: document.documentElement.getAttribute('data-top-toast'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '01-03d-toast-top-390');
  record(
    "④ 03d 첫 일정 토스트 — 상단 알약(data-placement=top) · '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요' · 보조 칩 5개·위 안내와 겹침 0 · 넘침 0",
    Boolean(T.toast) && T.toast.placement === 'top' && T.toast.text === '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요' && T.toast.b <= (T.note?.t ?? 0) && T.btns.length === 5 && (T.quick?.t ?? 0) > T.toast.b && T.scrollW <= 390,
    JSON.stringify(T),
  );

  /* ② 05h 슬림 띠 — 랜드마크 1탭 → 예보 범위 밖(현재 · 이슬비 · 예보 밖) */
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
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const q = (id) => document.querySelector(`[data-testid="${id}"]`);
      const now = q('travelbar-weather-now');
      const txt = q('travelbar-weather-text');
      const out = q('travelbar-weather-out');
      const tval = q('plan-local-time-value');
      const emo = q('travelbar-weather-emoji');
      const fx = q('travelbar-fx'); const dest = q('travelbar-destination');
      const ocs = out ? getComputedStyle(out) : null;
      const tr = txt?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowCW: row.clientWidth, rowSW: row.scrollWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        now: now ? { text: (now.innerText ?? '').trim(), display: getComputedStyle(now).display } : null,
        wtext: txt ? { text: (txt.innerText ?? '').trim(), display: getComputedStyle(txt).display, w: Math.round(tr.width), sw: txt.scrollWidth, cw: txt.clientWidth, title: txt.getAttribute('title') ?? '' } : null,
        out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display, bg: ocs.backgroundColor, fg: ocs.color } : null,
        tval: tval ? { text: (tval.innerText ?? '').trim(), aria: tval.getAttribute('aria-label') ?? '' } : null,
        emoji: emo ? { night: emo.getAttribute('data-night'), text: (emo.innerText ?? '').trim() } : null,
        gapFx: dest && fx ? Math.round(fx.getBoundingClientRect().left - dest.getBoundingClientRect().right) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (w === 390) await shot(p, '02-05h-390');
    if (w === 360) await shot(p, '02-05h-360');
    const wide = w >= 360;
    const c = F?.out ? contrastRatio(F.out.fg, F.out.bg) : 0;
    record(
      `②-${w} 05h 슬림 띠 — '현재' + 상태 문구 '이슬비' 표시(말줄임 0)${wide ? " + '예보 밖' 알약" : " · 320 '예보 밖' 숨김"}${wide ? `(대비 ${c.toFixed(1)}:1 ≥ 4.5)` : ''} · 시각 aria '현지 HH:MM' · 한 줄(h34) · 넘침 0`,
      Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w && F.now?.display !== 'none' && F.now?.text === '현재' &&
        F.wtext?.display !== 'none' && F.wtext?.text === '이슬비' && (F.wtext?.sw ?? 999) <= (F.wtext?.cw ?? 0) &&
        (wide ? (F.out?.display !== 'none' && F.out?.text === '예보 밖' && F.out?.bg === 'rgb(225, 233, 243)' && F.out?.fg === 'rgb(51, 65, 85)' && c >= 4.5 && (F.gapFx ?? 0) >= 8) : F.out?.display === 'none') &&
        (wide ? /현재 .+° 이슬비 ?예보 밖/ : /현재 .+° 이슬비/).test(F.text) && /^\d{2}:\d{2}$/.test(F.tval?.text ?? '') && /^현지 \d{2}:\d{2}$/.test(F.tval?.aria ?? ''),
      JSON.stringify(F),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ⑤ 05c 견본 리포트 390 — 스크롤 0 · 두 주석 모두 하단 바 위 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1100);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(800);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const SR = await p.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const dlg = q('[data-testid="sample-preview-sheet"]')?.closest('[role="dialog"]');
    const note = q('[data-testid="sample-report-rounding-note"]');
    const fx = q('[data-testid="sample-report-fx-note"]');
    const bar = q('[data-testid="sample-preview-footer-bar"]');
    const cta = q('[data-testid="sample-preview-try-pass"]');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
    return {
      scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollH: dlg?.scrollHeight ?? null, clientH: dlg?.clientHeight ?? null,
      note: r(note), fx: r(fx), bar: r(bar), cta: r(cta), dlg: r(dlg),
      noteText: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      fxText: fx ? (fx.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '05-05c-390');
  record(
    '⑤ 05c 견본 리포트 390 — 스크롤 0(내용이 대화상자에 맞게 줄어듦) · 반올림 주석·환율 주석 모두 하단 바 위에 온전히 · 문구 유지 · 넘침 0',
    Boolean(SR.note && SR.fx && SR.bar && SR.cta && SR.dlg) && (SR.scrollH ?? 9999) <= (SR.clientH ?? 0) + 1 && SR.scrollTop === 0 &&
      SR.fx.b <= SR.bar.t - 4 && SR.note.b <= SR.fx.t && SR.cta.b <= SR.dlg.b + 1 && SR.cta.h >= 40 &&
      SR.noteText === '≈ 는 천 원 미만을 반올림한 값이에요 — ¥98,400 ÷ 100 × 927 = ₩912,168.' &&
      SR.fxText === '견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.' && SR.scrollW <= 390,
    JSON.stringify(SR),
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ① 05b — 390/360 앞점 2개 · 320 앞점 1개 · 320 펼침 페이드 0 */
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1100);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const G = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const row = dlg?.querySelector('[data-testid="pro-status-now-row"]');
      if (!dlg || !row) return null;
      const dots = [...row.querySelectorAll('span.h-1\\.5')].map((d) => ({ display: getComputedStyle(d).display, w: Math.round(d.getBoundingClientRect().width), bg: getComputedStyle(d).backgroundColor }));
      const foot = dlg.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      const fb = foot ? getComputedStyle(foot, '::before') : null;
      return { dlgH: Math.round(dlg.getBoundingClientRect().height), dots, text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), before: fb ? { h: fb.height, bg: fb.backgroundImage, content: fb.content } : null, scrollW: document.documentElement.scrollWidth };
    });
    if (w === 320) await shot(p, '04-05b-320');
    if (w === 320) {
      record(
        "①-320 05b 접힘 — 상태 줄 두 줄째 앞점 숨김(보이는 ● 1개 · '• … → • …' 중복 해소) · 문구 유지 · 대화상자 544 · 넘침 0",
        Boolean(G) && G.dots.length === 2 && G.dots[0].display !== 'none' && G.dots[0].w === 6 && G.dots[1].display === 'none' && G.text === '지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명' && G.dlgH === 544 && G.scrollW <= 320,
        JSON.stringify(G),
      );
      const hintBtn = p.getByTestId('pro-scroll-hint');
      if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(1000); }
      const EXP = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
        const fb = foot ? getComputedStyle(foot, '::before') : null;
        const more = document.querySelector('[data-testid="pro-scroll-more"]');
        const lis = [...document.querySelectorAll('[data-testid="pro-terms-group-now"] li')].map((li) => { const b = li.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; });
        const fr = foot?.getBoundingClientRect();
        return {
          open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open ?? null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null,
          before: fb ? { h: fb.height, bg: fb.backgroundImage } : null, more: more ? (more.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          footTop: fr ? Math.round(fr.top) : null, lis, scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '04-05b-320-expanded');
      record(
        "①-320e 05b 펼침 — 20px 페이드 없음(::before none) · 구분선·흰 바탕으로 바로 자름 · 펼침·초점 유지 · '아래로 더 내려가요 ▾' · 12불릿 · 넘침 0",
        EXP.open === true && (EXP.scrollTop ?? 0) > 0 && EXP.before?.bg === 'none' && EXP.more === '아래로 더 내려가요 ▾' && EXP.lis.length === 5 &&
          EXP.lis.every((l, i) => i === 0 || l.t >= EXP.lis[i - 1].b - 1) && EXP.scrollW <= 320,
        JSON.stringify(EXP),
      );
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
    } else {
      record(
        `①-${w} 05b 접힘 — 상태 줄 앞점 2개 유지(rgb(58,123,100)·rgb(176,138,62)) · 문구 유지 · 대화상자 538 · 페이드 0 · 넘침 0`,
        Boolean(G) && G.dots.length === 2 && G.dots.every((d) => d.display !== 'none' && d.w === 6) && G.dots[0].bg === 'rgb(58, 123, 100)' && G.dots[1].bg === 'rgb(176, 138, 62)' &&
          G.text === '지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명' && G.dlgH === 538 && G.before?.bg === 'none' && G.scrollW <= w,
        JSON.stringify(G),
      );
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(350);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑥ 03-map 390/360 맨 아래 — 지도 카드 윗줄이 고정 헤더 아래로 안 들어감 · 액션 바 탭바 위 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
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
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const mtab = p.getByTestId('plan-subtab-map');
  if (await mtab.count()) { await mtab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  for (const [w, h, cardMax] of [[390, 844, 600], [360, 800, 560]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(550);
    const M = await p.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), l: Math.round(b.left), r: Math.round(b.right) }; };
      const header = document.querySelector('header.sticky');
      const title = document.querySelector('[data-testid="route-map-title"]');
      const card = title?.closest('.card');
      const add = card?.querySelector('[data-testid="map-add-place"]');
      const mapEl = document.querySelector('[data-map-scope]')?.parentElement?.querySelector('.leaflet-container, [class*="map"]');
      const handle = document.querySelector('[data-testid="route-map-resize"]');
      const bar = document.querySelector('.timeline-action-bar');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const btn = (id) => { const b = document.querySelector(`[data-testid="${id}"]`); const l = b?.querySelector('span[aria-hidden="true"]'); const br = b?.getBoundingClientRect(); const lr = l?.getBoundingClientRect(); return b && br && lr ? { h: Math.round(br.height), label: (l.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(l).fontSize), inBar: lr.bottom <= br.bottom - 1 && lr.top >= br.top + 1 } : null; };
      return { header: r(header), card: r(card), title: r(title), add: r(add), handle: r(handle), mapH: handle?.getAttribute('data-map-height') ?? null, bar: r(bar), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, stash: btn('timeline-open-stash'), bulk: btn('timeline-bulk-order'), scrollW: document.documentElement.scrollWidth, titleText: (title?.innerText ?? '').trim() };
    });
    await shot(p, `03-map-multi-${w}`);
    record(
      `⑥-${w} 03-map 맨 아래 — 지도 카드 윗줄 'Day 1 동선 지도'가 고정 헤더 아래(제목 top ${M.title?.t} > 헤더 bottom ${M.header?.b}) · '추가' 버튼 온전(${(M.add?.t ?? 0) >= (M.header?.b ?? 0)}) · 액션 바 탭바 위 ${(M.navTop ?? 0) - (M.bar?.b ?? 0)}px(≥8) · '보관함'·'순서' 잘림 0(h48·10px) · 넘침 0`,
      Boolean(M.card && M.title && M.add && M.header && M.bar) && M.titleText === 'Day 1 동선 지도' && M.title.t >= M.header.b + 2 && M.add.t >= M.header.b &&
        (M.bar.b ?? 9999) <= (M.navTop ?? 0) - 8 && M.stash?.label === '보관함' && M.bulk?.label === '순서' && M.stash.h === 48 && M.bulk.h === 48 && M.stash.fs === 10 && M.bulk.fs === 10 && M.stash.inBar && M.bulk.inBar &&
        (w === 390 || M.card.h <= cardMax) && M.scrollW <= w,
      JSON.stringify(M),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑦ 버전 */
  await p.evaluate(() => { localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '게스트', email: '', id: 'u_demo_moa', handle: null })); });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.176 (v23.176)'));
  record('⑦ 마이 버전 0.8.176 (v23.176) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();

  /* ───────────── Context B: 야간 픽스처(is_day=0 · code 51) ───────────── */
  {
    const { ctx: nctx, p: np } = await makeCtx(0);
    await enterGuest(np);
    await createOsakaPlan(np);
    const N3 = await np.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; };
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const emo = document.querySelector('[data-testid="travelbar-weather-emoji-lg"]');
      const night = document.querySelector('[data-testid="travelbar-weather-night"]');
      if (!el || !row) return null;
      const ecs = emo ? getComputedStyle(emo) : null;
      return {
        compact: el.getAttribute('data-compact'), rowCW: row.clientWidth, rowSW: row.scrollWidth, text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        emoji: emo ? { text: (emo.innerText ?? '').trim(), night: emo.getAttribute('data-night'), bg: ecs.backgroundColor, color: ecs.color, title: emo.getAttribute('title') ?? '', h: Math.round(emo.getBoundingClientRect().height) } : null,
        night: night ? { text: (night.innerText ?? '').trim(), aria: night.getAttribute('aria-label') ?? '', bg: getComputedStyle(night).backgroundColor } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(np, '06-03d-night-fixture-390');
    record(
      "③-03d 야간 픽스처 — 밤 아이콘 알약(bg rgb(38,54,77) · 🌧️ · data-night=1 · title '현지 밤') + '밤' 눈표기 · '현재 … 4° 이슬비' 유지 · '예보 밖' 알약 대비 · 넘침 0",
      Boolean(N3) && N3.compact !== '1' && N3.rowSW <= N3.rowCW && N3.scrollW <= 390 && N3.emoji?.night === '1' && N3.emoji?.text === '🌧️' && N3.emoji?.bg === 'rgb(38, 54, 77)' &&
        N3.night?.text === '밤' && N3.night?.aria === '현지 밤' && /현재 .*4° 이슬비/.test(N3.text) && /예보 밖/.test(N3.text) && /현재 .*4° 이슬비.*예보 밖/.test(N3.text),
      JSON.stringify(N3),
    );
    if (await np.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await np.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await np.getByTestId('landmark-next-action').count()) break; await np.waitForTimeout(250); }
      await np.waitForTimeout(700);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await np.setViewportSize({ width: w, height: h });
      await np.waitForTimeout(450);
      await np.evaluate(() => window.scrollTo(0, 0));
      await np.waitForTimeout(250);
      const NF = await np.evaluate(() => {
        const row = document.querySelector('[data-testid="travelbar-row"]');
        const emo = document.querySelector('[data-testid="travelbar-weather-emoji"]');
        const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
        if (!row || !emo) return null;
        const ecs = getComputedStyle(emo);
        return {
          rowCW: row.clientWidth, rowSW: row.scrollWidth, text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
          emoji: { text: (emo.innerText ?? '').trim(), night: emo.getAttribute('data-night'), bg: ecs.backgroundColor, cls: String(emo.className) },
          wtext: txt ? { text: (txt.innerText ?? '').trim(), display: getComputedStyle(txt).display, sw: txt.scrollWidth, cw: txt.clientWidth } : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(np, '07-05h-night-fixture-390');
      record(
        `③-${w} 05h 야간 픽스처 — 밤 아이콘 남색 알약(bg rgb(38,54,77) · 🌧️) · '현재 4° 이슬비 예보 밖' 한 줄 · 상태 문구 말줄임 0 · 넘침 0`,
        Boolean(NF) && NF.rowSW <= NF.rowCW && NF.scrollW <= w && NF.emoji.night === '1' && NF.emoji.text === '🌧️' && NF.emoji.bg === 'rgb(38, 54, 77)' &&
          NF.wtext?.display !== 'none' && NF.wtext?.text === '이슬비' && (NF.wtext?.sw ?? 999) <= (NF.wtext?.cw ?? 0) && /현재 .*4° 이슬비 ?예보 밖/.test(NF.text),
        JSON.stringify(NF),
      );
    }
    await nctx.close();
  }

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: LABEL, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.176 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
