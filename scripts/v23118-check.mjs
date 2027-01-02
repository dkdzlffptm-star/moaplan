/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.117 3자 평가(평균 8.4) 후보 6건의 실제 화면.
 *   ① 09-place-detail 빈 회색 썸네일 해소 — 사진 소스가 막혀도 미니맵/카테고리 아이콘(빈 상자 0) · data-thumb="loading" 0 (v23.126 ①)
 *   ② 03-map 접힘 상태 하단 여백 — scroll-margin-bottom 64px · main pb 64px(v23.204 ①) · 맨 아래 스크롤에서 장소 추가 바 bottom ≤ 탭바 − 8 (여유 ≥ 8)
 *   ③ 05h 핀 1곳 일정 다음 행동 힌트 — '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' 12px · brand-700 · 390/360 한 화면 안 (v23.126 ③)
 *   ④ 05-guest-save-sheet 단계 시각 대비 — 현재 1단계(브랜드 링2·브랜드 글자·막대 첫 칸 브랜드) · 완료(체크 아이콘) · 다음 2단계(옅은 링) (v23.126 ⑤)
 *   ⑤ 약속 라이브 제약 줄 + 위치 공유 안내 문구 — live-status-note 12px · live-hint '일행 상태(출발·도착)가 함께 보여요' (v23.126 ⑥)
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23118
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23118');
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
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
};

try {
  /* ① 09-place-detail 빈 썸네일 — 사진 소스 차단 → 미니맵/카테고리 아이콘 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com|wikimedia|wikipedia|wikidata/i, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const stashAddOpen = p.getByTestId('stash-add-open');
    if (await stashAddOpen.count()) {
      await stashAddOpen.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
      const stashSearch = p.getByTestId('stash-add-search');
      if (await stashSearch.count()) await stashSearch.fill('오사카').catch(() => undefined);
      await p.waitForTimeout(900);
      const stashBody = p.getByTestId('stash-add-result-body').first();
      if (await stashBody.count()) { await stashBody.click().catch(() => undefined); await p.waitForTimeout(900); }
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const T = await p.evaluate(() => {
        const sheet = document.querySelector('[data-testid="place-detail-sheet"]');
        if (!sheet) return null;
        const thumb = sheet.querySelector('[data-thumb]');
        const r = thumb?.getBoundingClientRect();
        const cs = thumb ? getComputedStyle(thumb) : null;
        const name = (document.querySelector('[data-testid="place-detail-name"]')?.innerText ?? '').trim();
        return {
          name,
          kind: thumb?.getAttribute('data-thumb') ?? null,
          loadingThumb: document.querySelectorAll('[data-thumb="loading"]').length,
          text: (thumb?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0),
          bg: cs?.backgroundColor ?? '', bgImg: (cs?.backgroundImage ?? '').slice(0, 40),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 09-place-detail 빈 썸네일 해소(v23.126 ①) — 사진 소스 차단 시에도 미니맵/카테고리 아이콘(빈 상자 0) · data-thumb="loading" 0 · 96px · 넘침 0`,
        Boolean(T) && T.kind !== 'loading' && T.loadingThumb === 0 && ['minimap', 'category'].includes(T.kind) && T.text.length > 0 && T.w === 96 && T.h === 96 && (T.scrollW ?? 999) <= w,
        T ? `"${T.name}" kind=${T.kind} loadingThumb=${T.loadingThumb} text="${T.text.slice(0, 20)}" ${T.w}×${T.h} bg=${T.bg} · scrollW=${T.scrollW}` : '장소 상세 시트 없음',
      );
      if (w === 390) await shot(p, '01-place-detail-thumb-390');
      if (w === 360) await shot(p, '01b-place-detail-thumb-360');
    }
    await ctx.close();
  }

  /* ② 03-map 접힘 상태 하단 여백 — scroll-margin 64px · main pb 64px(v23.204 ①) · 맨 아래에서 액션 바 탭바 위 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await openPlanMap(p, /성수동/);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(500);
      const G = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
        const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
        const scope = document.querySelector('[data-map-scope]');
        const main = document.querySelector('main');
        return {
          scrollMb: scope ? getComputedStyle(scope).scrollMarginBottom : null,
          mainPb: main ? getComputedStyle(main).paddingBottom : null,
          action: box('.timeline-action-bar'), addBtn: box('[data-testid="timeline-add-place"]'), segs: box('[data-testid="route-map-segments"]'),
          navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const gap = (G.navTop ?? 0) - (G.action?.b ?? 9999);
      record(
        `②-${w} 지도 접힘 상태 하단 여백(v23.126 ② · v23.204 ①) — scroll-margin-bottom 64px · main pb 64px · 맨 아래 스크롤에서 '장소 추가' 바 탭바 위(여유 ≥ 8px) · 넘침 0`,
        G.scrollMb === '64px' && G.mainPb === '64px' && Boolean(G.action && G.addBtn) && (G.action?.b ?? 9999) <= (G.navTop ?? 0) - 8 && gap >= 8 && (G.addBtn?.b ?? 9999) <= (G.navTop ?? 0) - 8 && (G.scrollW ?? 999) <= w,
        `scroll-mb=${G.scrollMb} · main pb=${G.mainPb} · action bottom=${G.action?.b} ≤ navTop ${G.navTop}−8=${(G.navTop ?? 0) - 8} (여유 ${gap}px) · addBtn h=${G.addBtn?.h} · segs bottom=${G.segs?.b} · scrollW=${G.scrollW}`,
      );
      if (w === 390) await shot(p, '02-map-collapsed-bottom-390');
      if (w === 360) await shot(p, '02b-map-collapsed-bottom-360');
    }
    await ctx.close();
  }

  /* ③ 05h 핀 1곳 일정 다음 행동 힌트 — 새 빈 일정 → 추천 랜드마크 1탭 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) {
      await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1500);
      if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
      if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
      await p.waitForTimeout(300);
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1800); }
    for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('map-single-place-hint').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(250); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-single-place-hint"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const title = (document.querySelector('[data-testid="route-map-title"]')?.parentElement?.innerText ?? '').replace(/\s+/g, ' ').trim();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, role: el.getAttribute('role'), h: Math.round(r.height), right: Math.round(r.right), chip: title, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 05h 핀 1곳 다음 행동 힌트(v23.126 ③) — '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' 12px · brand-700 · role=note · 지도에 1곳 · 넘침 0`,
        Boolean(H) && H?.text === '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' && H?.fs === 12 && H?.color === 'rgb(22, 85, 186)' && H?.role === 'note' && /* v23.204 ① 계약 갱신 — 360px 에서도 머리말('지도에 '·'총 ')을 숨기지 않는다(390·360 동일 표기). */ /지도에 1곳/.test(H?.chip ?? '') && (H?.right ?? 9999) <= w && (H?.scrollW ?? 999) <= w,
        H ? `"${H.text}" fs=${H.fs} color=${H.color} role=${H.role} h=${H.h} right=${H.right} · chip "${H.chip}" · scrollW=${H.scrollW}` : '1곳 힌트 없음',
      );
      if (w === 390) await shot(p, '03-single-place-hint-390');
      if (w === 360) await shot(p, '03b-single-place-hint-360');
    }
    await ctx.close();
  }

  /* ④ 05-guest-save-sheet 단계 시각 대비 — 백업 파일 저장 전(현재 1단계) → 확인 후(완료 1단계 + 현재 2단계) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    const readSteps = () => p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
      const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
      const kids = [...(steps?.children ?? [])].filter((c) => c.getAttribute('data-step')).map((c) => {
        const cs = getComputedStyle(c);
        return { step: c.getAttribute('data-step'), active: c.getAttribute('data-active'), bg: cs.backgroundColor, color: cs.color, shadow: cs.boxShadow, text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), check: Boolean(c.querySelector('svg')) };
      });
      return { kids, bar1: bar?.firstElementChild ? getComputedStyle(bar.firstElementChild).backgroundColor : null, bar2: bar?.children?.[1] ? getComputedStyle(bar.children[1]).backgroundColor : null, bar3: bar?.lastElementChild ? getComputedStyle(bar.lastElementChild).backgroundColor : null, h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await readSteps();
      record(
        `④-${w} 게스트 시트 단계 시각 대비(백업 파일 저장 전 · v23.126 ⑤) — 현재 1단계(흰 배경 + 브랜드 글자 + 브랜드 링 2px) · 다음 2단계(투명 + 옅은 링 + 흐린 글자) · 막대 첫 칸 브랜드 · 스크롤 0 · h ≤ 743`,
        Boolean(S) && S.kids.length === 3 && S.kids[0].active === 'true' && S.kids[0].bg === 'rgb(255, 255, 255)' && S.kids[0].color === 'rgb(23, 95, 214)' && /rgb\(23, 95, 214\)/.test(S.kids[0].shadow) && S.kids[1].active === 'false' && S.kids[1].bg === 'rgba(0, 0, 0, 0)' && /rgb\(184, 194, 206\)/.test(S.kids[1].shadow) && S.kids[2].active === 'false' && S.bar1 === 'rgb(23, 95, 214)' && S.bar2 === 'rgb(213, 219, 227)' && S.bar3 === 'rgb(213, 219, 227)' && S.scrollH <= S.clientH + 1 && S.h <= 743 && S.scrollW <= w,
        S ? `step1 active=${S.kids[0].active} bg=${S.kids[0].bg} color=${S.kids[0].color} shadow=${S.kids[0].shadow.slice(0, 44)} · step2 active=${S.kids[1].active} bg=${S.kids[1].bg} color=${S.kids[1].color} shadow=${S.kids[1].shadow.slice(0, 44)} · bar=${S.bar1}/${S.bar2} · h=${S.h} scroll=${S.scrollH}/${S.clientH} · scrollW=${S.scrollW}` : '시트 없음',
      );
      if (w === 390) await shot(p, '04-guest-steps-contrast-before-390');
    }
    /* 확인 후 상태 — '저장했어요' 흐름 대신 저장 시각을 로컬에 남긴 뒤 다시 연다(v2376 과 같은 방법). */
    await p.evaluate(() => {
      try {
        const now = new Date().toISOString();
        localStorage.setItem('moaplan.backup.lastAt', now);
        localStorage.setItem('moaplan.backup.confirmedAt', now);
      } catch { /* ignore */ }
    });
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const warn2 = p.getByTestId('guest-warning-toggle');
    if (await warn2.count()) { await warn2.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info2 = p.getByTestId('me-guest-save-info');
    if (await info2.count()) { await info2.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    const S2 = await readSteps();
    record(
      '④-b 게스트 시트 단계 시각 대비(확인 후 · v23.126 ⑤) — 완료 1단계(흰 배경 + 회색 링 + 초록 체크 아이콘) · 현재 2단계(브랜드 채움) · 막대 두 칸 모두 브랜드',
      Boolean(S2) && S2.kids[0].active === 'false' && S2.kids[0].bg === 'rgb(255, 255, 255)' && S2.kids[0].color === 'rgb(25, 31, 40)' && S2.kids[0].check === true && S2.kids[1].active === 'true' && S2.kids[1].bg === 'rgb(23, 95, 214)' && S2.kids[1].color === 'rgb(255, 255, 255)' && S2.kids[2]?.step === '3' && S2.bar1 === 'rgb(46, 158, 107)' && S2.bar2 === 'rgb(23, 95, 214)' && S2.bar3 === 'rgb(213, 219, 227)',
      S2 ? `step1 active=${S2.kids[0].active} bg=${S2.kids[0].bg} color=${S2.kids[0].color} check=${S2.kids[0].check} shadow=${S2.kids[0].shadow.slice(0, 44)} · step2 active=${S2.kids[1].active} bg=${S2.kids[1].bg} · bar=${S2.bar1}/${S2.bar2}` : '시트 없음',
    );
    if (S2) await shot(p, '04b-guest-steps-contrast-after-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 약속 라이브 제약 줄 + 위치 공유 안내 문구 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    /* v23.103 ③ — 게스트 백업 띠가 떠 있는 동안에는 1회성 '위치 공유' 말풍선을 미룬다. 띠를 닫아 말풍선을 꺼낸다. */
    const stripClose = p.getByTestId('guest-first-save-strip-close');
    if (await stripClose.count()) { await stripClose.first().click().catch(() => undefined); await p.waitForTimeout(600); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const L = await p.evaluate(() => {
        const one = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; };
        const live = document.querySelector('[aria-label="약속 라이브"]');
        return { hint: one('[data-testid="live-hint"]'), note: one('[data-testid="live-status-note"]'), liveH: live ? Math.round(live.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑤-${w} 약속 라이브 제약 줄(v23.126 ⑥) — live-status-note '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' 12px · live-hint '일행 상태(출발·도착)가 함께 보여요' 한 줄(h≤32) · 카드 h ≤ 176 · 넘침 0`,
        Boolean(L.note) && L.note?.text === '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' && L.note?.fs === 12 && (L.note?.right ?? 9999) <= w && Boolean(L.hint) && /'위치 공유'를 켜면 일행 상태\(출발·도착\)가 함께 보여요\./.test(L.hint?.text ?? '') && (L.hint?.h ?? 99) <= 32 && (L.liveH ?? 999) <= 176 && (L.scrollW ?? 999) <= w,
        L.note ? `note "${L.note.text}" fs=${L.note.fs} h=${L.note.h} · hint "${L.hint?.text}" h=${L.hint?.h} · liveH=${L.liveH} · scrollW=${L.scrollW}` : '제약 줄 없음',
      );
      if (w === 390) await shot(p, '05-live-status-note-390');
      if (w === 360) await shot(p, '05b-live-status-note-360');
    }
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
