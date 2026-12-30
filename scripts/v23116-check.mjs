/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.115 3자 평가(평균 8.3) 후보 6건의 실제 화면.
 *   ① 06a-me-top '보관 기간' 노트 12px → 13px (v23.126 ①) — ink 15.9:1 · 2줄 h≤40 · 넘침 0 (390·360)
 *   ② 00-home 첫 진입 핵심 흐름 한 줄 home-flow-guide '일정 만들기 → 링크 공유 → 일행 참여' ·
 *      내 일정을 만들면 사라짐 · hero top ≤ 300 · 390/360 한 줄 (v23.126 ④)
 *   ③ 03-map-basic '지도 앱으로' 무료 딥링크 줄 — 네이버·카카오·구글 href·target·rel·28px · 360 넘침 0 ·
 *      해외 일정(오사카)에는 없음 (v23.126 ③)
 *   ④ 장소 전체 화면 지도 PlaceFullMap 폴백 힌트 — 13px · role=status · 탭 state fallback · 탭이 힌트 아래 (v23.126 ②)
 *   ⑤ 06b 복원 안내 단계 '3 복원 남음' 통일 · 페이월 3,900원 1곳 + '실결제 없음'·'지금 베타' 조건 근접 (v23.126 ⑤)
 *   ⑥ 영수증 무료 한도 도달 — receipt-limit-reached · 버튼 '무료 스캔을 다 썼어요 · 팀 패스 보기' → 페이월 직행 ·
 *      키보드 Tab 으로 주요 버튼 포커스 outline 보임 (v23.126 ⑥)
 *   ⑦ 버전 0.8.126 (v23.126) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23116
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23116');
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
  /* ① 06a-me-top 보관 기간 노트 13px (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const N = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="me-storage-note"]');
        if (!el) return null;
        const cs = getComputedStyle(el);
        const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2] }; };
        const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
        const fg = parse(cs.color); const bg = { r: 244, g: 246, b: 249 };
        const ratio = Math.round(((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)) * 100) / 100;
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), lh: cs.lineHeight, ratio, h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `①-${w} 06a-me-top 보관 기간 노트 13px(v23.126 ①) — text-ink(rgb 25,31,40) · 대비 ≥ 12:1 · 2줄 h≤40 · 문구 유지 · 넘침 0`,
        Boolean(N) && N.color === 'rgb(25, 31, 40)' && N.fs === 13 && (N.ratio ?? 0) >= 12 && N.h >= 30 && N.h <= 40 && /보관 기간: 앱을 지우기 전까지/.test(N.text ?? '') && /지우기: 브라우저 설정/.test(N.text ?? '') && (N.right ?? 9999) <= w && (N.scrollW ?? 999) <= w,
        N ? `"${N.text.slice(0, 40)}…" fs=${N.fs} lh=${N.lh} color=${N.color} 대비=${N.ratio}:1 h=${N.h} right=${N.right} scrollW=${N.scrollW}` : '보관 기간 노트 없음',
      );
      if (w === 390) await shot(p, '01-me-storage-note-13px-390');
      if (w === 360) await shot(p, '01b-me-storage-note-13px-360');
    }
    await ctx.close();
  }

  /* ② 00-home 첫 진입 핵심 흐름 한 줄 (390 · 360) */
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
      const H = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; };
        const filter = document.querySelector('.seg');
        const fr = filter?.getBoundingClientRect();
        return { purpose: one('home-purpose'), flow: one('home-flow-guide'), hero: one('home-hero'), filterTop: fr ? Math.round(fr.top) : null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `②-${w} 00-home 첫 진입 흐름 한 줄(v23.126 ② 13px) — '일정 만들기 → 링크 공유 → 일행 참여' 13px 한 줄(h≤18) · 목적 줄 아래·필터 위 · 상자 배경 없음 · hero top ≤ 300 · 넘침 0`,
        Boolean(H.flow && H.purpose && H.hero) && H.flow?.text === '일정 만들기 → 링크 공유 → 일행 참여' && H.flow?.fs === 13 && (H.flow?.h ?? 99) <= 18 && H.flow?.bg === 'rgba(0, 0, 0, 0)' && (H.flow?.top ?? 0) >= (H.purpose?.bottom ?? 0) && (H.flow?.bottom ?? 9999) <= (H.filterTop ?? 0) && (H.hero?.top ?? 9999) <= 300 && (H.flow?.right ?? 9999) <= w && (H.scrollW ?? 999) <= w,
        H.flow ? `flow "${H.flow.text}" fs=${H.flow.fs} ${H.flow.top}~${H.flow.bottom} h=${H.flow.h} bg=${H.flow.bg} color=${H.flow.color} · purpose ${H.purpose?.bottom} ≤ flow · filter ${H.filterTop} · hero ${H.hero?.top} · scrollW=${H.scrollW}` : '흐름 줄 없음',
      );
      if (w === 390) await shot(p, '02-home-flow-guide-390');
      if (w === 360) await shot(p, '02b-home-flow-guide-360');
    }
    /* 내 일정을 만들면 흐름 줄이 사라진다 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const newBtn = p.getByTestId('home-new-plan').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1200); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1600);
      const after = await p.evaluate(() => ({ flow: Boolean(document.querySelector('[data-testid="home-flow-guide"]')), own: Boolean(document.querySelector('[data-testid="home-guest-backup-nudge"]')) }));
      record('②-c 내 일정을 만든 뒤 — 홈 흐름 줄(첫 진입 안내) 사라짐', after.flow === false, `flow=${after.flow} · guestNudge=${after.own}`);
    }
    await ctx.close();
  }

  /* ③ 03-map '지도 앱으로' 무료 딥링크 (국내) · 해외에는 없음 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await openPlanMap(p, /성수동/);
    const readApps = () => p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), href: el.getAttribute('href') ?? '', target: el.getAttribute('target') ?? '', rel: el.getAttribute('rel') ?? '' }; };
      const note = document.querySelector('[data-testid="map-note"]');
      return { row: box('map-directions-apps'), naver: box('map-directions-app-naver'), kakao: box('map-directions-app-kakao'), google: box('map-directions-app-google'), ext: box('map-external-directions'), noteH: note ? Math.round(note.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const A = await readApps();
      const hrefOk = /^https:\/\/map\.naver\.com\/p\/directions\//.test(A.naver?.href ?? '') && /^https:\/\/map\.kakao\.com\/link\/by\/(walk|traffic)\//.test(A.kakao?.href ?? '') && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/.test(A.google?.href ?? '') && /waypoints=/.test(A.google?.href ?? '');
      record(
        `③-${w} 03-map 국내 '지도 앱으로' 무료 딥링크(v23.126 ③) — 네이버·카카오·구글(경유지 포함) · 새 창+noreferrer · 28px · 링크 오른쪽 ≤ ${w} · map-note h ≤ 130 · 넘침 0`,
        Boolean(A.row && A.naver && A.kakao && A.google && A.ext) && A.row?.text === '지도 앱으로 네이버 카카오 구글' && hrefOk && A.naver?.target === '_blank' && A.kakao?.target === '_blank' && A.google?.target === '_blank' && A.naver?.rel === 'noreferrer' && A.naver?.h === 28 && A.kakao?.h === 28 && A.google?.h === 28 && A.ext?.h === 36 && A.ext?.text === '외부 지도 길찾기' && (A.google?.right ?? 9999) <= w && (A.row?.right ?? 9999) <= w && (A.noteH ?? 999) <= 130 && (A.scrollW ?? 999) <= w,
        A.row ? `row "${A.row.text}" h=${A.row.h} right=${A.row.right} · naver ${A.naver?.href.slice(0, 52)}… · kakao ${A.kakao?.href.slice(0, 52)}… · google waypoints=${/waypoints=/.test(A.google?.href ?? '')} · ext h=${A.ext?.h} · noteH=${A.noteH} · scrollW=${A.scrollW}` : '앱 링크 줄 없음',
      );
      if (w === 390) await shot(p, '03-map-app-links-390');
      if (w === 360) await shot(p, '03b-map-app-links-360');
    }
    /* 펼침(안내 펼치기)에서도 높이 예산 유지 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const t = p.getByTestId('map-meta-toggle').first();
    if (await t.count()) { await t.click().catch(() => undefined); await p.waitForTimeout(500); }
    const O = await readApps();
    record('③-c 03c 지도 안내 펼침에서도 앱 링크 유지 · map-note h ≤ 220 · 넘침 0', Boolean(O.row) && (O.noteH ?? 999) <= 220 && (O.scrollW ?? 999) <= 390, `noteH=${O.noteH} · row=${Boolean(O.row)} · scrollW=${O.scrollW}`);
    await shot(p, '03c-map-app-links-open-390');

    /* 해외(오사카) 일정에는 국내 앱 링크 줄이 없다 */
    await openPlanMap(p, /오사카/);
    const ov = await p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), href: el.getAttribute('href') ?? '' }; };
      /* v23.172 ① 계약 갱신 — 해외는 도크의 '외부 지도 길찾기' 알약(googleRoute) 하나가 동선 전체 길찾기를 맡아, 같은 주소를 보여 주던 '지도 앱으로 구글' 줄과 풀폭 버튼을 걷었다. */
      return { row: document.querySelectorAll('[data-testid="map-directions-apps"]').length, rowText: document.querySelector('[data-testid="map-directions-apps"]')?.innerText?.replace(/\s+/g, ' ').trim() ?? '', naver: box('map-directions-app-naver'), google: box('map-directions-app-google'), ext: box('map-external-directions'), googleFull: document.querySelectorAll('[data-testid="map-google-route"]').length, scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope') ?? null, scrollW: document.documentElement.scrollWidth };
    });
    record('③-d 해외 일정(오사카) v23.172 — 도크 알약 하나(외부 지도 길찾기 · 36px · googleRoute) · 지도 앱으로 줄 0 · 풀폭 구글맵 동선 버튼 0 · 공개 URL', ov.row === 0 && ov.naver === null && ov.google === null && ov.googleFull === 0 && Boolean(ov.ext) && ov.ext?.h === 36 && ov.ext?.text === '구글맵 길찾기' && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/.test(ov.ext?.href ?? '') && ov.scope === 'overseas' && (ov.scrollW ?? 999) <= 390, `scope=${ov.scope} · row=${ov.row} · ext h=${ov.ext?.h} ${String(ov.ext?.href).slice(0, 46)} · googleFull=${ov.googleFull} · scrollW=${ov.scrollW}`);
    await ctx.close();
  }

  /* ④ 장소 전체 화면 지도(PlaceFullMap) 폴백 힌트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const addOpen = p.getByTestId('stash-add-open');
    if (await addOpen.count()) {
      await addOpen.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
      const srch = p.getByTestId('stash-add-search');
      if (await srch.count()) await srch.fill('성수').catch(() => undefined);
      await p.waitForTimeout(1000);
      const body = p.getByTestId('stash-add-result-body').first();
      if (await body.count()) { await body.click().catch(() => undefined); await p.waitForTimeout(900); }
      const exp = p.getByTestId('place-detail-map-expand');
      if (await exp.count()) { await exp.first().click().catch(() => undefined); await p.waitForTimeout(1500); }
      for (const [w, h] of [[390, 844], [360, 800]]) {
        await p.setViewportSize({ width: w, height: h });
        await p.waitForTimeout(400);
        const F = await p.evaluate(() => {
          const fm = document.querySelector('[data-testid="place-detail-full-map"]');
          const hint = document.querySelector('[data-testid="place-detail-full-map-fallback-hint"]');
          const tab = document.querySelector('[data-testid="place-detail-full-map-provider-google"]');
          const sw = document.querySelector('[data-testid="place-detail-full-map-provider-switch"]');
          const hr = hint?.getBoundingClientRect(); const hc = hint ? getComputedStyle(hint) : null; const sr = sw?.getBoundingClientRect();
          return { full: Boolean(fm), hint: hint ? { text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), fs: parseFloat(hc.fontSize), color: hc.color, role: hint.getAttribute('role') } : null, tab: tab ? { state: tab.getAttribute('data-map-tab-state'), title: tab.getAttribute('title') } : null, swTop: sr ? Math.round(sr.top) : null, scrollW: document.documentElement.scrollWidth };
        });
        record(
          `④-${w} PlaceFullMap 폴백 힌트(v23.126 ②) — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' 13px · role=status · 탭 state=fallback · 탭이 힌트 아래(탭 top ≥ 힌트 bottom) · 넘침 0`,
          Boolean(F.full && F.hint && F.tab) && F.hint?.text === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' && F.hint?.fs === 13 && F.hint?.role === 'status' && F.tab?.state === 'fallback' && /기본 지도로 보여 주고 있어요/.test(F.tab?.title ?? '') && (F.swTop ?? 0) >= (F.hint?.bottom ?? 9999) - 1 && (F.scrollW ?? 999) <= w,
          F.hint ? `hint "${F.hint.text}" fs=${F.hint.fs} ${F.hint.top}~${F.hint.bottom} role=${F.hint.role} · tab=${F.tab?.state} · switch top=${F.swTop} · scrollW=${F.scrollW}` : '폴백 힌트 없음',
        );
        if (w === 390) await shot(p, '04-place-fullmap-fallback-hint-390');
        if (w === 360) await shot(p, '04b-place-fullmap-fallback-hint-360');
      }
    } else {
      record('④ PlaceFullMap 폴백 힌트 — 보관함 추가 버튼 없음', false, 'stash-add-open 없음');
    }
    await ctx.close();
  }

  /* ⑤ 06b 복원 안내 단계 통일 · 페이월 조건 근접 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const G = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const steps = document.querySelector('[data-testid="guest-restore-steps"]');
      if (!prompt) return null;
      return { steps: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: (document.querySelector('[data-testid="guest-restore-body"]')?.innerText ?? '').trim(), scrollW: document.documentElement.scrollWidth };
    });
    record(
      '⑤-390 06b 복원 안내 단계 통일(v23.126 ⑤) — 1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 남음(홈 가져오기 카드와 같은 말) · 본문 유지 · 넘침 0',
      Boolean(G) && /1 백업 파일 저장됨/.test(G.steps ?? '') && /3 복원 남음/.test(G.steps ?? '') && /2 로그인 완료/.test(G.steps ?? '') && /게스트 백업 파일을 이 계정에 불러와요 — 자동으로 넘어오지 않아요\./.test(G.body ?? '') && (G.scrollW ?? 999) <= 390,
      G ? `steps "${G.steps}" · body "${(G.body ?? '').slice(0, 30)}…" · scrollW=${G.scrollW}` : '복원 안내 시트 없음',
    );
    await shot(p, '05-guest-restore-steps-unified-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);

    /* 페이월 — 3,900원 1곳 + '실결제 없음'·'지금 베타' 조건이 같은 첫 화면 안에 근접 */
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
        const dlg = document.querySelector('[role="dialog"]');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) }; };
        const price = [...(dlg?.querySelectorAll('*') ?? [])].find((el) => (el.textContent ?? '').trim() === '출시 후 3,900원');
        const pr = price?.getBoundingClientRect();
        return { money: (txt.match(/3,900원/g) ?? []).length, now: box('pro-status-now'), chip: box('pro-cta-beta-chip'), cta: box('pro-trial-start'), price: price ? { text: (price.textContent ?? '').trim(), top: Math.round(pr.top), bottom: Math.round(pr.bottom) } : null, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑤-${w} 05-paywall 가격·조건 근접(v23.126 ⑤) — '출시 후 3,900원' 1곳 · '지금 베타 · 이 기기만' · '실결제 없음' · '결제 없이 30일 체험 켜기' 모두 같은 화면(스크롤 전) 안 · 넘침 0`,
        Boolean(P.now && P.chip && P.cta && P.price) && P.money === 1 && P.price?.text === '출시 후 3,900원' && (P.price?.top ?? 9999) >= 0 && (P.price?.bottom ?? 9999) <= (P.vh ?? 844) && (P.now?.bottom ?? 9999) <= (P.vh ?? 844) && (P.chip?.bottom ?? 9999) <= (P.vh ?? 844) && (P.cta?.bottom ?? 9999) <= (P.vh ?? 844) && P.now?.text === '지금 베타 · 이 기기만' && P.chip?.text === '실결제·자동 전환 없음' && P.cta?.text === '결제 없이 30일 체험 켜기' && (P.scrollW ?? 999) <= w,
        P.price ? `price "${P.price.text}"@${P.price.top}~${P.price.bottom} · now "${P.now?.text}"@${P.now?.bottom} · chip "${P.chip?.text}"@${P.chip?.bottom} · cta@${P.cta?.bottom} ≤ vh ${P.vh} · money=${P.money} · scrollW=${P.scrollW}` : '가격 표기 없음',
      );
      if (w === 360) await shot(p, '05b-paywall-price-proximity-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑥ 영수증 무료 한도 도달 → 다음 행동 (페이월 직행) + 키보드 포커스 */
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
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, role: el.getAttribute('role') }; };
        const dlg = document.querySelector('[role="dialog"]');
        return { limit: one('receipt-limit-reached'), btn: one('receipt-photo-button'), freeRow: one('receipt-free-limit'), dlgText: (dlg?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 80), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑥-${w} 06 영수증 무료 한도 도달(v23.126 ⑥) — receipt-limit-reached(#FFF9EC · role=status · '3장을 다 썼어요…팀 패스를 켜면') · 버튼 '무료 스캔을 다 썼어요 · 팀 패스 보기' · 넘침 0`,
        Boolean(R.limit && R.btn && R.freeRow) && /이 일정 무료 스캔 3장을 다 썼어요\. 팀 패스를 켜면/.test(R.limit?.text ?? '') && R.limit?.role === 'status' && R.limit?.bg === 'rgb(255, 249, 236)' && R.btn?.text === '무료 스캔을 다 썼어요 · 팀 패스 보기' && /남은 0장/.test(R.freeRow?.text ?? '') && (R.btn?.right ?? 9999) <= w && (R.limit?.right ?? 9999) <= w && (R.scrollW ?? 999) <= w,
        R.limit ? `limit "${(R.limit.text ?? '').slice(0, 40)}…" h=${R.limit.h} bg=${R.limit.bg} role=${R.limit.role} · btn "${R.btn?.text}" · row "${(R.freeRow?.text ?? '').slice(0, 34)}…" · scrollW=${R.scrollW}` : '한도 도달 안내 없음',
      );
      if (w === 390) await shot(p, '06-receipt-limit-reached-390');
    }
    /* 한도 도달 시 버튼 클릭 → 사진 선택창 없이 페이월이 바로 열린다 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const btn = p.getByTestId('receipt-photo-button');
    if (await btn.count()) { await btn.click().catch(() => undefined); await p.waitForTimeout(1200); }
    const PW = await p.evaluate(() => ({ paywall: Boolean(document.querySelector('[data-testid="pro-trial-start"]')), paywallText: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 40) }));
    record('⑥-b 한도 도달 버튼 클릭 → 페이월 바로 열림', PW.paywall === true, `paywall=${PW.paywall} · "${PW.paywallText}"`);
    await shot(p, '06b-receipt-limit-paywall-390');

    /* 키보드 탐색 — 페이월에서 Tab 으로 주요 버튼에 포커스가 가고 outline 이 보인다 */
    const kb = await p.evaluate(() => {
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      if (!cta) return null;
      cta.focus();
      const cs = getComputedStyle(cta);
      return { active: document.activeElement?.getAttribute('data-testid') ?? null, outline: `${cs.outlineStyle} ${cs.outlineWidth}`, visible: cs.outlineStyle !== 'none' || cs.boxShadow !== 'none' };
    });
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    const kb2 = await p.evaluate(() => ({ active: document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName ?? null }));
    record(
      '⑥-c 키보드 탐색 — 페이월 주요 버튼에 포커스 가능 · 포커스 표시(outline/ring) 있음 · Tab 으로 다음 요소로 이동',
      Boolean(kb) && kb.active === 'pro-trial-start' && kb.visible === true && Boolean(kb2.active) && kb2.active !== 'pro-trial-start',
      kb ? `focus=${kb.active} ${kb.outline} · Tab→${kb2.active}` : 'CTA 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑦ 버전 */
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
    record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑧ pageerror */
  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
