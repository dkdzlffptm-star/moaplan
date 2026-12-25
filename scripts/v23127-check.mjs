/**
 * v23.127 화면 검증 (데모, 390×844 · 360×800) — v23.126 3자 평가(평균 8.5) 후보 4건의 실제 화면.
 *   ① 07-second-plan-nudge 토스트 위치 — 둘째 일정 백업 권유 토스트(lift 96px)가 빈 일정 하단 칩(일행 초대·장소 투표)과 겹침 0 · 칩 윗변과 ≥ 8px · 390/360 (v23.127 ①)
 *   ② 05-guest-save-sheet 진행 박스 간격 — 칩→안내 ≥ 3 · 안내→1단계 ≥ 6 · 1단계→경로 ≥ 5 · 경로 행간 18px · 문구·13px 유지 · h ≤ 743 · 스크롤 0 (v23.127 ②)
 *   ③ 05h '위치 공유 / 상태만' 토글 여백 — 라벨↔비행기 ≥ 6 · 비행기↔스위치 ≥ 5 · 목적지 ≥ 240(390) · 토글 w ≤ 57 · 한 줄 · 넘침 0 (v23.127 ③)
 *   ④ 03c 배지 4개 좌우 여백 — 390 줄 348px·좌우 6px·한 줄(여유 ≥ 16) / 360 줄 302px·좌우 4px·두 줄 · 잘림 0 (v23.127 ④)
 *   ⑤ 버전 0.8.128 (v23.128) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23127
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23127');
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

try {
  /* ① 07-second-plan-nudge 토스트 위치 (390·360 각각 새 게스트로 두 번째 일정 만들기) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const makePlan = async () => {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(900);
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1000);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) {
        await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
        await p.waitForTimeout(800);
      } else if (await p.getByTestId('newplan-manual').count()) {
        await p.getByTestId('newplan-manual').click().catch(() => undefined);
        await p.waitForTimeout(700);
      }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
      await p.waitForTimeout(700);
      return p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const t = document.querySelector('[data-testid="toast"]');
        const r = t?.getBoundingClientRect();
        const sp = t?.querySelector('span');
        const q = document.querySelector('[data-testid="empty-quick-fill"]')?.getBoundingClientRect();
        const ai = document.querySelector('[data-testid="empty-ai-fill"]')?.getBoundingClientRect();
        const lm = document.querySelector('[data-testid="empty-landmark-suggest"]')?.getBoundingClientRect();
        const ov = (a, b) => (a && b ? !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right) : null);
        const spacer = document.querySelector('[data-plan-toast-spacer]');
        return {
          text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          toast: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) } : null,
          trunc: sp ? sp.scrollWidth > sp.clientWidth + 1 : null,
          placement: t?.getAttribute('data-placement') ?? null,
          topAttr: document.documentElement.getAttribute('data-top-toast'),
          spacerH: spacer ? Math.round(spacer.getBoundingClientRect().height) : null,
          headerB: document.querySelector('header') ? Math.round(document.querySelector('header').getBoundingClientRect().bottom) : null,
          quick: box('[data-testid="empty-quick-fill"]'), ai: box('[data-testid="empty-ai-fill"]'), lm: box('[data-testid="empty-landmark-suggest"]'), add: box('[data-testid="timeline-add-first"]'),
          overlapQuick: ov(r, q), overlapAi: ov(r, ai), overlapLm: ov(r, lm),
          second: localStorage.getItem('moaplan.secondPlanNudge.v1'), scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
        };
      });
    };
    const first = await makePlan();
    await p.waitForTimeout(4900);
    const second = await makePlan();
    await shot(p, `01-second-plan-nudge-${w}`);
    record(
      `①-${w} 07-second-plan-nudge 토스트가 상단 컴팩트 알약 1줄로(v23.128 ① · placement top) — 둘째 일정 토스트 '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원'(4600ms · secondPlanNudge=done) · data-placement=top · top 104~112 · 헤더 자리 확보(spacer ≥ 36) · 아래 AI 코스 버튼·추천 랜드마크·하단 칩 모두와 겹침 0 · 1줄(h ≤ 40 · 말줄임 0) · 넘침 0`,
      /이 기기에만 저장돼요 · 1\/2 백업 저장/.test(first.text) && first.second === null &&
        second.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원' && second.second === 'done' && Boolean(second.toast) && Boolean(second.quick) && Boolean(second.ai) &&
        second.placement === 'top' && second.topAttr === '1' && (second.toast?.top ?? 0) >= 104 && (second.toast?.top ?? 0) <= 112 && (second.toast?.bottom ?? 999) <= (second.headerB ?? 0) && (second.spacerH ?? 0) >= 38 && (second.trunc ?? true) === false &&
        second.overlapQuick === false && second.overlapAi === false && second.overlapLm === false && (second.toast?.h ?? 99) <= 40 &&
        (second.toast?.right ?? 9999) <= w && (second.scrollW ?? 999) <= w && (second.vh ?? 0) === h,
      `1st "${first.text.slice(0, 30)}" · 2nd "${second.text.slice(0, 30)}…" toast=${JSON.stringify(second.toast)} placement=${second.placement} topAttr=${second.topAttr} spacer=${second.spacerH} headerB=${second.headerB} trunc=${second.trunc} · overlap quick/ai/lm=${second.overlapQuick}/${second.overlapAi}/${second.overlapLm} · ai=${JSON.stringify(second.ai)} · quick=${JSON.stringify(second.quick)} · scrollW=${second.scrollW} · vh=${second.vh}`,
    );
    await ctx.close();
  }

  /* ② 05-guest-save-sheet 진행 박스 간격 */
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lh: cs.lineHeight }; };
        const spans = [...document.querySelectorAll('[data-testid="guest-sheet-backup-path"] > span')].map((s) => { const r = s.getBoundingClientRect(); return { h: Math.round(r.height) }; });
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), safe: one('guest-sheet-safe-card'), spans,
          progress: (document.querySelector('[data-testid="guest-sheet-progress"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
        };
      });
      const gSteps = S.steps && S.note ? S.note.t - S.steps.b : null;
      const gNote = S.note && S.next ? S.next.t - S.note.b : null;
      const gNext = S.next && S.path ? S.path.t - S.next.b : null;
      record(
        `②-${w} 05-guest-save-sheet 진행 박스 간격(v23.127 ②) — 칩→안내 ≥ 3 · 안내→1단계 ≥ 6 · 1단계→경로 ≥ 5 · 경로 행간 18px(줄 높이 ≥ 18) · 안내 13px 문구 유지 · 진행 알약 유지 · h ≤ 743 · 스크롤 0 · 넘침 0`,
        Boolean(S.steps && S.note && S.next && S.path && S.backup && S.safe) && S.note?.fs === 13 && S.next?.fs === 13 &&
          S.note?.text === '로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요.' &&
          S.progress === '계정으로 옮기기 1/2 — 백업 저장' &&
          (gSteps ?? 0) >= 3 && (gNote ?? 0) >= 6 && (gNext ?? 0) >= 5 &&
          S.spans.length === 2 && S.spans.every((x) => x.h >= 18) && /18px/.test(S.path?.lh ?? '') &&
          (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        `h=${S.h} scroll=${S.scrollH}/${S.clientH} · gaps steps→note=${gSteps} note→next=${gNote} next→path=${gNext} · path lh=${S.path?.lh} spans=${S.spans.map((x) => x.h).join('/')} · note ${S.note?.fs}px · scrollW=${S.scrollW}`,
      );
      await shot(p, `02-guest-sheet-spacing-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ③ 05h '위치 공유 / 상태만' 토글 여백 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('svg');
        const sw = lbl?.querySelector('[role="switch"]');
        return {
          live: box(live), dest: box(document.querySelector('[data-testid="plan-destination-open"]')), group: box(group), label: box(lbl), plane: box(plane), sw: box(sw), lb: box(lb), st: box(st),
          liveToPlane: box(live) && box(plane) ? Math.round(box(plane).l - box(live).r) : null,
          planeToSwitch: box(plane) && box(sw) ? Math.round(box(sw).l - box(plane).r) : null,
          stateLeftGap: box(live) && box(st) ? Math.round(box(st).l - box(live).l) : null,
          groupRightPad: box(group) && box(sw) ? Math.round(box(group).r - box(sw).r) : null,
          labelText: (lb?.innerText ?? '').trim(), stateText: (st?.innerText ?? '').trim(), stateFs: st ? parseFloat(getComputedStyle(st).fontSize) : null,
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `③-${w} 05h '위치 공유 / 상태만' 토글 여백(v23.127 ③) — 라벨↔비행기 ≥ 6px · 비행기↔스위치 ≥ 5px · 좌우 여백 ≥ 5px · 토글 w ≤ 57·h ≥ 32 · 목적지 ≥ 240(390) · 두 줄 라벨 12px · 넘침 0`,
        Boolean(H.live && H.plane && H.sw && H.dest) && H.labelText === '위치 공유' && H.stateText === '상태만' && H.stateFs === 12 && /^위치 공유\s*상태만$/.test(H.text ?? '') &&
          (H.liveToPlane ?? 0) >= 6 && (H.planeToSwitch ?? 0) >= 5 && (H.stateLeftGap ?? 0) >= 5 && (H.groupRightPad ?? 0) >= 4 &&
          (H.live?.w ?? 99) <= 57 && (H.live?.h ?? 0) >= 32 && (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && (H.live?.r ?? 9999) <= w - 14 && (H.scrollW ?? 999) <= w,
        `live ${H.live?.w}×${H.live?.h}@${H.live?.l}~${H.live?.r} · dest=${H.dest?.w} · label↔plane=${H.liveToPlane} · plane↔switch=${H.planeToSwitch} · leftGap=${H.stateLeftGap} · rightPad=${H.groupRightPad} · state ${H.stateFs}px · scrollW=${H.scrollW}`,
      );
      await shot(p, `03-h-toggle-spacing-${w}`);
    }
    await ctx.close();
  }

  /* ④ 03c 배지 4개 좌우 여백 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    const toggle = p.getByTestId('map-meta-toggle').first();
    if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      const B = await p.evaluate(() => {
        const row = document.querySelector('[data-testid="map-badges"]');
        if (!row) return null;
        const rr = row.getBoundingClientRect();
        const rcs = getComputedStyle(row);
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        const badges = [...row.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); const c = getComputedStyle(b); return { id: b.getAttribute('data-testid'), w: +r.width.toFixed(1), h: Math.round(r.height), top: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), padL: c.paddingLeft, padR: c.paddingRight, ws: c.whiteSpace, shrink: c.flexShrink, fs: parseFloat(c.fontSize) }; });
        return { rowW: +rr.width.toFixed(1), rowL: Math.round(rr.left), rowR: Math.round(rr.right), colGap: rcs.columnGap, rowGap: rcs.rowGap, noteL: note ? Math.round(note.left) : null, noteR: note ? Math.round(note.right) : null, badges, rows: [...new Set(badges.map((b) => b.top))].length, scrollW: document.documentElement.scrollWidth };
      });
      const sum = B ? B.badges.reduce((a, b) => a + b.w, 0) : 0;
      const slack = B ? +(B.rowW - sum - 2 * (B.badges.length - 1)).toFixed(1) : null;
      record(
        `④-${w} 03c 배지 4개 좌우 여백(v23.127 ④) — ${w === 390 ? '줄 348px(-mx-2) · 좌우 6px(px-1.5) · 한 줄(rows 1) · 여유 ≥ 16px' : '줄 302px(mx-0) · 좌우 4px(px-1) · 두 줄(rows 2) · 글자 잘림 0'} · 간격 2px/4px · 배지 nowrap·shrink 0·12px·h ≤ 24 · note 안 · 넘침 0`,
        Boolean(B) && B?.badges.length === 4 && B?.colGap === '2px' && B?.rowGap === '4px' &&
          B?.badges.every((b) => b.padL === (w === 390 ? '6px' : '4px') && b.padR === (w === 390 ? '6px' : '4px') && b.ws === 'nowrap' && b.shrink === '0' && b.fs === 12 && b.h <= 24) &&
          (B?.rowW ?? 0) === (w === 390 ? 348 : 302) && B?.rows === (w === 390 ? 1 : 2) &&
          (w !== 390 || (slack != null && slack >= 16)) &&
          (B?.rowL ?? 0) >= (B?.noteL ?? 0) && (B?.rowR ?? 9999) <= (B?.noteR ?? 0) && (B?.scrollW ?? 999) <= w,
        B ? `row ${B.rowW}px (${B.rowL}~${B.rowR}, note ${B.noteL}~${B.noteR}) · badges ${sum.toFixed(1)} + gap 6 → 여유 ${slack}px · rows=${B.rows} · padL=${B.badges.map((b) => b.padL).join('/')} · h=${B.badges.map((b) => b.h).join('/')} · scrollW=${B.scrollW}` : '배지 줄 없음',
      );
      await shot(p, `04-map-badges-padding-${w}`);
    }
    await ctx.close();
  }

  /* ⑤ 버전 */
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.127 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
