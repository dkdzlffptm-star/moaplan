/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.116 3자 평가(평균 8.3) 후보 6건의 실제 화면.
 *   ① 03-map 국내 '지도 앱으로' 줄(네이버·카카오·구글) 유지 + 해외(오사카) '지도 앱으로 구글' 하나 (v23.126 ①)
 *   ② 00-home 흐름 줄 13px 한 줄(h≤18) · hero top ≤ 300 · 360 하단 버튼 한 줄(start · pr 104px · px-2) · FAB 겹침 0 (v23.126 ②⑤)
 *   ③ 03c 지도 안내 펼침 — 자동 스크롤이 하단 '장소 추가' 바까지 탭바 위(actions bottom ≤ navTop − 8) · map-note h ≤ 200 · 넘침 0 (v23.126 ③)
 *   ④ 06 영수증 한도 도달 — receipt-limit-reached + '베타 · 실결제 없음 · 30일 체험' 줄 · 12px 미만 글자 0 · 버튼 → 페이월 (v23.126 ④)
 *   ⑤ 05-paywall — CTA 아래 '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' 12px 1줄 · 가격·조건 한 화면(스크롤 전) · 넘침 0 (v23.126 ⑥)
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23117
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23117');
mkdirSync(OUT, { recursive: true });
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
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
const openPlanMap = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: re }).first().click().catch(() => undefined);
  await p.waitForTimeout(2300);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
};

try {
  /* ① 03-map 지도 앱 링크 줄 — 국내 3종 유지 · 해외 구글 하나 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await openPlanMap(p, /성수동/);
    const read = () => p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), href: el.getAttribute('href') ?? '' }; };
      /* v23.152 ① — 해외는 도크 알약(map-external-directions) 하나가 동선 전체 길찾기를 맡는다. */
      return { row: document.querySelectorAll('[data-testid="map-directions-apps"]').length, rowText: (document.querySelector('[data-testid="map-directions-apps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), naver: box('map-directions-app-naver'), kakao: box('map-directions-app-kakao'), google: box('map-directions-app-google'), ext: box('map-external-directions'), googleFull: document.querySelectorAll('[data-testid="map-google-route"]').length, scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope') ?? null, scrollW: document.documentElement.scrollWidth };
    });
    const A = await read();
    record(
      '①-a 03-map 국내(v23.126 ① 유지) — \'지도 앱으로 네이버 카카오 구글\' · 28px · 넘침 0',
      A.scope === 'domestic' && A.row === 1 && A.rowText === '지도 앱으로 네이버 카카오 구글' && Boolean(A.naver && A.kakao && A.google) && A.google?.h === 28 && (A.google?.right ?? 9999) <= 390 && (A.scrollW ?? 999) <= 390,
      `scope=${A.scope} · \"${A.rowText}\" · google h=${A.google?.h} r=${A.google?.right} · scrollW=${A.scrollW}`,
    );
    await shot(p, '01-map-domestic-390');

    await openPlanMap(p, /오사카/);
    const O = await read();
    record(
      '①-b 03-map 해외 오사카(v23.152) — 도크 알약 하나(외부 지도 길찾기 · 36px · googleRoute 경유지 포함) · 지도 앱으로 줄 0 · 풀폭 0 · 넘침 0',
      O.scope === 'overseas' && O.row === 0 && O.naver === null && O.kakao === null && O.google === null && O.googleFull === 0 && Boolean(O.ext) && O.ext?.h === 36 && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/.test(O.ext?.href ?? '') && /waypoints=|origin=/.test(O.ext?.href ?? '') && (O.ext?.right ?? 9999) <= 390 && (O.scrollW ?? 999) <= 390,
      `scope=${O.scope} · row=${O.row} · ext h=${O.ext?.h} ${String(O.ext?.href).slice(0, 62)}… · googleFull=${O.googleFull} · scrollW=${O.scrollW}`,
    );
    await shot(p, '01b-map-overseas-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const O360 = await read();
    record('①-c 03-map 해외 360 — 도크 알약 하나 · 오른쪽 ≤ 360 · 넘침 0', O360.row === 0 && O360.googleFull === 0 && Boolean(O360.ext) && (O360.ext?.right ?? 9999) <= 360 && (O360.scrollW ?? 999) <= 360, `row=${O360.row} · ext r=${O360.ext?.right} · scrollW=${O360.scrollW}`);
    await shot(p, '01c-map-overseas-360');
    await ctx.close();
  }

  /* ② 00-home 흐름 줄 13px · 360 하단 버튼 한 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      const H = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), dir: cs.flexDirection, jc: cs.justifyContent, pr: cs.paddingRight, bg: cs.backgroundColor }; };
        return { purpose: one('home-purpose'), flow: one('home-flow-guide'), hero: one('home-hero'), ft: one('home-store-footer'), row: one('home-footer-row'), fab: one('home-new-plan'), filterTop: document.querySelector('.seg')?.getBoundingClientRect().top ?? null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `②-${w} 00-home 흐름 줄 13px(v23.126 ②) — 13px 한 줄(h≤18) · 상자 배경 없음 · hero top ≤ 300 · 넘침 0`,
        Boolean(H.flow && H.purpose && H.hero) && H.flow?.fs === 13 && (H.flow?.h ?? 99) <= 18 && H.flow?.bg === 'rgba(0, 0, 0, 0)' && (H.flow?.top ?? 0) >= (H.purpose?.bottom ?? 0) && (H.flow?.bottom ?? 9999) <= (H.filterTop ?? 0) && (H.hero?.top ?? 9999) <= 300 && (H.flow?.right ?? 9999) <= w && (H.scrollW ?? 999) <= w,
        H.flow ? `flow \"${H.flow.text}\" fs=${H.flow.fs} h=${H.flow.h} · hero top=${H.hero?.top} · scrollW=${H.scrollW}` : '흐름 줄 없음',
      );
      if (w === 360) {
        record(
          '②-360 00-home 하단 버튼 한 줄(v23.126 ⑤) — row · justify-start · pr 104px · 버튼 px-2 · FAB 겹침 0 · 넘침 0',
          Boolean(H.row && H.ft && H.fab) && H.row?.dir === 'row' && ['flex-start', 'flow-start', 'start'].includes(String(H.row?.jc)) && H.row?.pr === '104px' && (H.ft?.right ?? 9999) <= (H.fab?.l ?? 0) && (H.scrollW ?? 999) <= 360,
          H.row ? `row dir=${H.row.dir} jc=${H.row.jc} pr=${H.row.pr} · ft ${H.ft?.l}~${H.ft?.r}@${H.ft?.top} · fab ${H.fab?.l}~${H.fab?.r}@${H.fab?.top} · scrollW=${H.scrollW}` : '하단 줄 없음',
        );
      }
      if (w === 390) await shot(p, '02-home-flow13-390');
      if (360 === w) await shot(p, '02b-home-footer-360');
    }
    await ctx.close();
  }

  /* ③ 03c 지도 안내 펼침 — 하단 '장소 추가' 바까지 탭바 위 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await openPlanMap(p, /성수동/);
    const geom = () => p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      return { noteH: box('[data-testid="map-note"]')?.h ?? null, segs: box('[data-testid="route-map-segments"]'), action: box('.timeline-action-bar'), addBtn: box('[data-testid="timeline-add-place"]'), mapTop: box('[data-map-scope]')?.t ?? null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await openPlanMap(p, /성수동/);
      const t = p.getByTestId('map-meta-toggle').first();
      if (await t.count()) { await t.click().catch(() => undefined); await p.waitForTimeout(900); }
      const G = await geom();
      record(
        `③-${w} 03c 지도 안내 펼침(v23.126 ③) — 자동 스크롤로 하단 '장소 추가' 바까지 탭바 위(action.bottom ≤ navTop − 8) · map-note h ≤ 205 · 구간 칩 유지 · 넘침 0`,
        Boolean(G.segs && G.action && G.addBtn && G.navTop != null) && (G.action?.b ?? 9999) <= (G.navTop ?? 0) - 8 && (G.addBtn?.b ?? 9999) <= (G.navTop ?? 0) - 8 && (G.segs?.b ?? 9999) <= (G.navTop ?? 0) && (G.noteH ?? 999) <= 205 && (G.noteH ?? 0) >= 100 && (G.scrollW ?? 999) <= w,
        `action ${G.action?.t}~${G.action?.b} ≤ navTop ${G.navTop}−8=${(G.navTop ?? 0) - 8} · addBtn h=${G.addBtn?.h} · segs bottom=${G.segs?.b} · map-note h=${G.noteH} · mapTop=${G.mapTop} · scrollW=${G.scrollW}`,
      );
      if (w === 390) await shot(p, '03-map-guide-open-390');
      if (w === 360) await shot(p, '03b-map-guide-open-360');
    }
    await ctx.close();
  }

  /* ④ 06 영수증 한도 도달 + 베타 줄 · 12px 미만 0 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const planId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
    await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '3'); } catch { /* ignore */ } }, planId);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1900);
    const splitTab = p.getByTestId('plan-subtab-split');
    if (await splitTab.count()) { await splitTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    const cta = p.getByTestId('receipt-scan-cta').first();
    if (await cta.count()) { await cta.click().catch(() => undefined); await p.waitForTimeout(1100); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const R = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const tiny = dlg ? [...dlg.querySelectorAll('*')].filter((el) => el.children.length === 0 && (el.textContent ?? '').trim() && parseFloat(getComputedStyle(el).fontSize) < 12).map((el) => `${(el.textContent ?? '').trim().slice(0, 12)}:${getComputedStyle(el).fontSize}`) : [];
        return { limit: one('receipt-limit-reached'), beta: one('receipt-limit-beta'), btn: one('receipt-photo-button'), free: one('receipt-free-limit'), when: one('receipt-free-limit-when'), tiny, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 06 영수증 한도 도달(v23.126 ④) — '베타 · 실결제 없음 · 30일 체험' 줄 · 12px · 버튼 '무료 스캔을 다 썼어요 · 팀 패스 보기' · 시트 12px 미만 글자 0 · 넘침 0`,
        Boolean(R.limit && R.beta && R.btn && R.free && R.when) && R.beta?.text === '베타 · 실결제 없음 · 30일 체험' && R.beta?.fs === 12 && R.limit?.fs === 12 && R.btn?.text === '무료 스캔을 다 썼어요 · 팀 패스 보기' && R.tiny.length === 0 && (R.limit?.right ?? 9999) <= w && (R.scrollW ?? 999) <= w,
        R.limit ? `beta \"${R.beta?.text}\" fs=${R.beta?.fs} h=${R.beta?.h} · limit h=${R.limit.h} · btn \"${R.btn?.text}\" · free fs=${R.free?.fs} h=${R.free?.h} · tiny=${R.tiny.join(',') || '0'} · scrollW=${R.scrollW}` : '한도 도달 안내 없음',
      );
      if (w === 390) await shot(p, '04-receipt-limit-beta-390');
      if (w === 360) await shot(p, '04b-receipt-limit-beta-360');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const btn = p.getByTestId('receipt-photo-button');
    if (await btn.count()) { await btn.click().catch(() => undefined); await p.waitForTimeout(1200); }
    const PW = await p.evaluate(() => ({ paywall: Boolean(document.querySelector('[data-testid="pro-trial-start"]')) }));
    record('④-b 한도 도달 버튼 클릭 → 페이월 바로 열림', PW.paywall === true, `paywall=${PW.paywall}`);
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 05-paywall 아이폰 웹앱 힌트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(300);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), left: Math.round(r.left), right: Math.round(r.right) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const price = [...(dlg?.querySelectorAll('*') ?? [])].find((el) => (el.textContent ?? '').trim() === '출시 후 3,900원');
        const pr = price?.getBoundingClientRect();
        return { price: price ? { t: Math.round(pr.top), b: Math.round(pr.bottom) } : null, now: box('pro-status-now'), chip: box('pro-cta-beta-chip'), cta: box('pro-trial-start'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'), vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑤-${w} 05-paywall 아이폰 웹앱 힌트(v23.143 ① 하단 한 줄 메타 통합) — '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' 12px 한 줄 · 390 은 복원과 같은 행(hint.right ≤ restore.left) · 360 은 다음 줄(복원 위) · CTA 노트 아래 · 가격·조건 모두 첫 화면 안 · 넘침 0`,
        Boolean(P.hint && P.cta && P.now && P.chip && P.price) && P.hint?.text === '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' && P.hint?.fs === 12 && (P.hint?.h ?? 99) <= 20 && (P.hint?.top ?? 0) >= (P.cta?.bottom ?? 9999) && ((w <= 380 ? (P.restore?.top ?? 0) >= (P.hint?.bottom ?? 9999) - 1 : Math.abs(((P.hint?.top ?? 0) + (P.hint?.bottom ?? 0)) / 2 - ((P.restore?.top ?? 0) + (P.restore?.bottom ?? 0)) / 2) <= 4 && (P.hint?.right ?? 9999) <= (P.restore?.left ?? 0))) && (P.price?.b ?? 9999) <= (P.vh ?? 844) && (P.now?.bottom ?? 9999) <= (P.vh ?? 844) && (P.chip?.bottom ?? 9999) <= (P.vh ?? 844) && (P.cta?.bottom ?? 9999) <= (P.vh ?? 844) && (P.hint?.right ?? 9999) <= w && (P.scrollW ?? 999) <= w,
        P.hint ? `hint \"${P.hint.text}\" fs=${P.hint.fs} ${P.hint.top}~${P.hint.bottom} · cta ${P.cta?.top}~${P.cta?.bottom} · restore top=${P.restore?.top} · price bottom=${P.price?.b} · vh=${P.vh} · scrollW=${P.scrollW}` : '아이폰 힌트 없음',
      );
      if (w === 390) await shot(p, '05-paywall-iphone-hint-390');
      if (w === 360) await shot(p, '05b-paywall-iphone-hint-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑥ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
