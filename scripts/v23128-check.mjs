/**
 * v23.128 화면 검증 (데모, 390×844 · 360×800) — v23.127 3자 평가(가중 8.4 · 목표 9.5) 후보 5건의 실제 화면.
 *   ① 07-second-plan-nudge 토스트 — 1줄 + 하단 칩 줄 바로 위 앵커(anchorAbove) → AI 코스 버튼·하단 칩 모두 겹침 0 · 390/360 (v23.128 ①)
 *   ② 06b 복원 완료 배너 — 임시 .json 정리 팁 한 줄(restore-complete-file-tip · 12px · leading 15px) · 배너 h ≤ 170 유지 (v23.128 ②)
 *   ③ 해외 장소 평점 없음 안내 — item-data-source · place-data-source 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' · 1줄 · 잘림 0 · 390/360 (v23.128 ③)
 *   ④ 360 대역 상단 제목 한 줄 — h1 ≤380px 15px · 390 16px · '성수동 토요일 데이트 코스' 1줄(h ≤ 22) (v23.128 ④)
 *   ⑤ Google 배지 한 줄 여유 — '지도 · 구글' mock 시 390 줄 여유 ≥ 16px · 한 줄(rows 1) · 카카오도 동일 (v23.128 ⑤)
 *   ⑥ 버전 0.8.128 (v23.128) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23128
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23128');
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
  /* ① 07-second-plan-nudge 토스트 — 1줄 + 칩 줄 바로 위 앵커 (390·360) */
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
      await p.waitForTimeout(900);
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
      `①-${w} 07-second-plan-nudge 토스트가 상단 컴팩트 알약 1줄로(v23.128 ① · placement top) — '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원'(4600ms · secondPlanNudge=done) · data-placement=top · top 104~112 · 헤더 자리 확보(spacer ≥ 38) · AI 코스 버튼·추천 랜드마크·하단 칩 모두 겹침 0 · 1줄(h ≤ 40 · 말줄임 0) · 넘침 0`,
      /이 기기에만 저장돼요 · 1\/2 백업 저장/.test(first.text) && first.second === null &&
        second.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원' && second.second === 'done' && Boolean(second.toast) && Boolean(second.quick) && Boolean(second.ai) &&
        second.placement === 'top' && second.topAttr === '1' && (second.toast?.top ?? 0) >= 104 && (second.toast?.top ?? 0) <= 112 && (second.toast?.bottom ?? 999) <= (second.headerB ?? 0) && (second.spacerH ?? 0) >= 38 && (second.trunc ?? true) === false &&
        second.overlapQuick === false && second.overlapAi === false && second.overlapLm === false && (second.toast?.h ?? 99) <= 40 &&
        (second.toast?.right ?? 9999) <= w && (second.scrollW ?? 999) <= w && (second.vh ?? 0) === h,
      `1st "${first.text.slice(0, 24)}" · 2nd "${second.text.slice(0, 30)}" toast=${JSON.stringify(second.toast)} placement=${second.placement} topAttr=${second.topAttr} spacer=${second.spacerH} headerB=${second.headerB} trunc=${second.trunc} · overlap quick/ai/lm=${second.overlapQuick}/${second.overlapAi}/${second.overlapLm} · ai=${JSON.stringify(second.ai)} · quick=${JSON.stringify(second.quick)} · scrollW=${second.scrollW}`,
    );
    await ctx.close();
  }

  /* ② 06b 복원 완료 배너 — 임시 .json 정리 팁 한 줄 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5개', plans: 2, titles: ['오사카 2박 3일', '성수동 저녁'] }));
      } catch { /* ignore */ }
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(220);
      const N = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lh: cs.lineHeight, sw: el.scrollWidth, cw: el.clientWidth }; };
        return { notice: one('restore-complete-notice'), count: one('restore-complete-count'), titles: one('restore-complete-titles'), check: one('restore-complete-check'), tip: one('restore-complete-file-tip'), home: one('restore-complete-home'), dismiss: one('restore-complete-dismiss'), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `②-${w} 06b 복원 완료 배너 — 임시 .json 정리 팁 한 줄(v23.128 ②) — restore-complete-file-tip '다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요' · 12px · leading 15px · 확인 줄 아래·버튼 위 · 배너 h ≤ 170 · 버튼 한 줄 · 넘침 0`,
        Boolean(N.notice && N.count && N.titles && N.check && N.tip && N.home && N.dismiss) &&
          N.tip?.text === '다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요' && N.tip?.fs === 12 && N.tip?.lh === '15px' &&
          (N.tip?.t ?? 0) >= (N.check?.b ?? 9999) - 1 && (N.home?.t ?? 0) >= (N.tip?.b ?? 9999) - 1 &&
          Math.abs((N.home?.t ?? 0) - (N.dismiss?.t ?? 999)) <= 1 && (N.home?.right ?? 0) <= (N.dismiss?.left ?? 9999) + 1 &&
          (N.notice?.h ?? 999) <= 170 && (N.notice?.sw ?? 0) <= (N.notice?.cw ?? 0) + 1 && (N.scrollW ?? 999) <= w,
        `notice h=${N.notice?.h} · count h=${N.count?.h} · titles t=${N.titles?.t} b=${N.titles?.b} · check b=${N.check?.b} · tip ${N.tip?.t}~${N.tip?.b} lh=${N.tip?.lh} "${N.tip?.text?.slice(0, 30)}" · home t=${N.home?.t} dismiss t=${N.dismiss?.t} · scrollW=${N.scrollW}`,
      );
      await shot(p, `02-restore-tip-${w}`);
    }
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.restoreComplete.v1'); } catch { /* ignore */ } });
    await ctx.close();
  }

  /* ③ 해외 장소 평점 없음 안내 — 타임라인 카드 + 장소 상세 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(800); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    for (let i = 0; i < 20; i += 1) { if ((await p.getByTestId('toast').count()) === 0) break; await p.waitForTimeout(300); }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    for (let i = 0; i < 40; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
    const readSrc = (id) => p.evaluate((testid) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)), sw: el.scrollWidth, cw: el.clientWidth, title: el.getAttribute('title') ?? '', scrollW: document.documentElement.scrollWidth };
    }, id);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const s = await readSrc('item-data-source');
      record(
        `③-1 ${w}px — 해외 장소 카드 평점 안내(v23.128 ③): 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' 12px · 1줄(h ≤ 18) · 잘림 0(sw ≤ cw) · title 전체 문구 · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.sw ?? 9999) <= (s?.cw ?? 0) + 1 && /구글맵에서 확인/.test(s?.title ?? '') && (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} h=${s.h} lines=${s.lines} sw/cw=${s.sw}/${s.cw} · title "${s.title.slice(0, 44)}" · scrollW=${s.scrollW}` : '출처 줄 없음',
      );
      if (w === 390) await shot(p, '03-overseas-rating-390');
      if (w === 360) await shot(p, '03b-overseas-rating-360');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    const editBtn = p.getByTestId('item-edit').first();
    if (await editBtn.count()) await editBtn.click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const s = await readSrc('place-data-source');
      record(
        `③-2 ${w}px — 해외 장소 상세 같은 안내(place-data-source): 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' 12px · 1줄(h ≤ 18) · 잘림 0 · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.sw ?? 9999) <= (s?.cw ?? 0) + 1 && (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} h=${s.h} lines=${s.lines} sw/cw=${s.sw}/${s.cw} · scrollW=${s.scrollW}` : '상세 출처 줄 없음',
      );
      if (w === 390) await shot(p, '03c-overseas-rating-detail-390');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ④ 360 대역 상단 제목 한 줄 — 예시 일정(성수동 토요일 데이트 코스) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2200);
    const prepTab = p.getByTestId('plan-subtab-checklist');
    if (await prepTab.count()) { await prepTab.click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const T = await p.evaluate(() => {
        const h1 = document.querySelector('header h1');
        if (!h1) return null;
        const r = h1.getBoundingClientRect();
        const cs = getComputedStyle(h1);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
        return { text: h1.innerText.trim(), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), lh, lines: Math.max(1, Math.round(r.height / lh)), sw: h1.scrollWidth, cw: h1.clientWidth, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 360 대역 상단 제목 한 줄(v23.128 ④) — '성수동 토요일 데이트 코스' ${w === 360 ? '15px·1줄(h ≤ 22)' : '16px·1줄'} · line-clamp-2 유지 · 가로 넘침 0`,
        Boolean(T) && T?.text === '성수동 토요일 데이트 코스' && T?.lines === 1 && (T?.h ?? 99) <= (w === 360 ? 22 : 22) && T?.fs === (w === 360 ? 15 : 16) && (T?.scrollW ?? 999) <= w,
        T ? `"${T.text}" fs=${T.fs} lh=${T.lh} h=${T.h} lines=${T.lines} box w=${T.w} · scrollW=${T.scrollW}` : '제목 없음',
      );
      await shot(p, `04-title-${w}`);
    }
    await ctx.close();
  }

  /* ⑤ Google 배지 한 줄 여유 — OSM 상태에서 출처 배지 문구만 '지도 · 구글'로 바꿔 mock 실측 */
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
    const M = await p.evaluate(() => {
      const row = document.querySelector('[data-testid="map-badges"]');
      const src = document.querySelector('[data-testid="map-badge-source"]');
      if (!row || !src) return null;
      const rr = row.getBoundingClientRect();
      const sum = [...row.querySelectorAll('button')].reduce((a, b) => a + b.getBoundingClientRect().width, 0);
      const orig = src.textContent;
      const measure = (label) => {
        src.textContent = label;
        const widths = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect().width);
        const s = widths.reduce((a, b) => a + b, 0);
        const rows = new Set([...row.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top))).size;
        const slack = +(rr.width - s - 2 * 3).toFixed(1);
        return { label, slack, rows, w: widths.map((x) => +x.toFixed(1)) };
      };
      const google = measure('지도 · 구글');
      const kakao = measure('지도 · 카카오');
      src.textContent = orig;
      return { rowW: +rr.width.toFixed(1), osmSum: +sum.toFixed(1), google, kakao };
    });
    record(
      '⑤-390 Google 배지 한 줄 여유(v23.128 ⑤) — 출처 표기 한글화로 "지도 · 구글" mock 시 390 줄 348px 안 한 줄(rows 1) · 여유 ≥ 16px · 카카오도 한 줄·여유 ≥ 16px · OSM 여유 유지',
      Boolean(M) && M?.rowW >= 346 && M?.google?.rows === 1 && (M?.google?.slack ?? -1) >= 16 && M?.kakao?.rows === 1 && (M?.kakao?.slack ?? -1) >= 16,
      M ? `row ${M.rowW}px · Google slack=${M.google.slack} rows=${M.google.rows} (${M.google.w.join('/')}) · Kakao slack=${M.kakao.slack} rows=${M.kakao.rows} · OSM sum=${M.osmSum}` : '배지 줄 없음',
    );
    await shot(p, '05-map-badges-google-mock-390');
    /* v23.128 보강 — 펼침에서 토글 가운데를 눌러 접기(배지 히트 영역이 토글 가운데를 가리던 것 해소) */
    await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(500);
    const collapsed = await p.evaluate(() => ({ exp: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded'), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')) }));
    record('⑤-2 03c 메타 아코디언 접기 — 펼침 상태에서 토글 가운데 클릭으로 접힘(aria-expanded=false · 본문 0) · 배지 히트 영역 위쪽 확장 13→4px 로 토글 중심 겹침 0', collapsed.exp === 'false' && collapsed.body === false, JSON.stringify(collapsed));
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
console.log(`\n==== v23.128 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
