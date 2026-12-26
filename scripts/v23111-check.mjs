/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.110 제3자 외부 평가 후보 4항목의 실제 화면
 *   ① 00-home-360 FAB 겹침 해소 — 360×800 기본 뷰포트(scroll 0)에서 하단 두 버튼이 왼쪽 세로 배치
 *      (row paddingRight 112px · flex-col · items-start)로 '+ 새 일정' FAB(오른쪽 고정) 왼쪽에 머문다 ·
 *      390×844 는 가운데 한 줄 그대로 · 두 폭 모두 가로 넘침 0
 *   ② 03-map-basic 하단 폴백 상자 — 보이는 '기본 지도로 보는 중' 0(고지는 sr-only 1×1) ·
 *      '지도 안내 ▾' + '지도 · OSM' 이 상자 가운데 한 줄 · 상자 h ≤ 32 · map-note h ≤ 135(v23.126 ③ 앱 링크 줄 +30) ·
 *      탭 직하단 힌트 13px · 360px 에서 잘림 0(span scrollWidth ≤ clientWidth) · 03c 펼침 중복 정리 유지
 *   ③ 페이월 초록·호박 띠 — '지금 베타 · 이 기기만' · 배경 rgb(244,249,246)/rgb(253,250,243) ·
 *      글자 rgb(58,123,100) 700 / rgb(138,106,36) 600 · 한 줄(h ≤ 16) · CTA '결제 없이 30일 체험 켜기'
 *   ④ 게스트 백업 안내 새 문구 — guest-restore-body(복원 안내 본문 13px) 390·360 2줄 이하 / 홈 가져오기 본문(12px) 2줄 이하
 *   ⑤ 버전 0.8.126 (v23.126) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23111
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23111');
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
const HINT = '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요';
const NOW = '지금 베타 · 이 기기만';
const RESTORE_BODY = '게스트 백업 파일을 이 계정에 불러와요 — 자동으로 넘어오지 않아요.';
const IMPORT_BODY = "백업 파일을 이 계정으로 옮겨요 — 마이 › '백업 파일에서 복원'을 누르면 새 일정으로 불러와요.";

try {
  /* ① 360/390 홈 하단 버튼 ↔ FAB */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      const T = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), dir: cs.flexDirection, align: cs.alignItems, pr: cs.paddingRight, jc: cs.justifyContent };
        };
        const fab = one('home-new-plan');
        const ft = one('home-store-footer');
        const row = one('home-footer-row');
        const overlap = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
        return { fab, ft, row, overlapFt: overlap(fab, ft), scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight, scrollY: Math.round(window.scrollY) };
      });
      const small = w <= 380;
      record(
        `①-${w} 홈 하단 버튼 ↔ FAB 겹침 0 — ${small ? '380px 이하 한 줄(start 정렬 · gap 6px · pr 104px · px-2)' : '390px 가운데 한 줄(row · pr 104px · v23.141 ①)'} · 기본 뷰포트에서 겹침 0 · 넘침 0 (v23.126 ⑤)`,
        Boolean(T.fab && T.ft && T.row) &&
          T.overlapFt === 0 &&
          (small
            ? T.row?.dir === 'row' && ['flex-start', 'flow-start', 'start'].includes(String(T.row?.jc)) && T.row?.pr === '104px' && (T.ft?.r ?? 999) <= (T.fab?.l ?? 0)
            : T.row?.dir === 'row' && T.row?.pr === '104px' && T.row?.jc === 'center') &&
          T.scrollW <= w,
        T.row ? `row dir=${T.row.dir} align=${T.row.align} pr=${T.row.pr} ${T.row.l}~${T.row.r} · ft ${T.ft?.l}~${T.ft?.r}@${T.ft?.t} · fab ${T.fab?.l}~${T.fab?.r}@${T.fab?.t} · 겹침 ${T.overlapFt}px · scrollW=${T.scrollW}` : '하단 줄 없음',
      );
      await shot(p, `01-home-footer-${w}`);
    }
    await ctx.close();
  }

  /* ② 지도 폴백 — 하단 상자 간결(가운데 한 줄 · sr-only 고지) · 힌트 13px 잘림 0 */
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
    const readNote = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
      };
      const blockEl = document.querySelector('[data-testid="map-fallback-block"]');
      const hintEl = document.querySelector('[data-testid="map-switch-fallback-hint"]');
      const span = hintEl?.querySelector('span');
      const sr = document.querySelector('[data-testid="map-fallback-block"] [data-testid="map-route-fallback-notice"]');
      const noteEl = document.querySelector('[data-testid="map-note"]');
      /* 보이는 글자만(복제본에서 .sr-only 제거) — 하단 상자에 '기본 지도로 보는 중' 이 보이면 안 된다. */
      const clone = noteEl ? noteEl.cloneNode(true) : null;
      if (clone) clone.querySelectorAll('.sr-only').forEach((n) => n.remove());
      return {
        active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        hint: one('map-switch-fallback-hint'), hintSpanSW: span ? span.scrollWidth : null, hintSpanCW: span ? span.clientWidth : null,
        block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), srClass: sr ? sr.className : null,
        toggle: one('map-meta-toggle'), source: one('map-source-badge'), badgeSource: one('map-badge-source'), detail: one('map-badge-detail'), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        note: one('map-note'), visibleText: clone ? (clone.innerText ?? '').replace(/\s+/g, ' ') : '',
        osmInNote: (clone ? clone.innerText ?? '' : '').match(/지도 · OSM/g)?.length ?? 0,
        badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const M = await readNote();
      const midBlock = M.block ? (M.block.l + M.block.r) / 2 : 0;
      const midHead = M.toggle && M.source ? (M.toggle.l + M.source.r) / 2 : 0;
      record(
        `②-${w} 지도 하단 폴백 상자 — 보이는 '기본 지도로 보는 중' 0(sr-only 1×1) · '지도 안내 ▾'+'지도 · OSM' 가운데 한 줄 · 상자 h ≤ 32 · 힌트 13px 잘림 0 · map-note h ≤ 135(v23.126 ③ 앱 링크 줄 +30) · 넘침 0`,
        M.active === 'basic' && Boolean(M.hint && M.block && M.toggle && M.source) &&
          M.hint?.text === HINT && (M.hint?.fs ?? 0) === 13 && (M.hintSpanSW ?? 999) <= (M.hintSpanCW ?? 0) + 1 && (M.hint?.r ?? 9999) <= w &&
          (M.block?.h ?? 999) <= 32 && Math.abs(midBlock - midHead) <= 6 &&
          Boolean(M.notice) && (M.notice?.w ?? 99) <= 1 && (M.notice?.h ?? 99) <= 1 && /sr-only/.test(M.srClass ?? '') &&
          !/기본 지도로 보는 중/.test(M.visibleText) && (M.osmInNote ?? 9) === 1 && M.source?.text === '지도 · OSM' && M.body === false &&
          (M.note?.h ?? 999) <= 135 && M.scrollW <= w,
        M.block ? `active=${M.active} · hint fs=${M.hint?.fs} ${M.hintSpanSW}/${M.hintSpanCW} "${M.hint?.text}" · 상자 ${M.block.w}×${M.block.h} center ${Math.round(midBlock)}~${Math.round(midHead)} · notice ${M.notice?.w}×${M.notice?.h} · toggle "${M.toggle?.text}" · source "${M.source?.text}" · map-note h=${M.note?.h} · visible "${M.visibleText.slice(0, 70)}"` : `폴백 상자 없음(active=${M.active})`,
      );
      await shot(p, `02-map-fallback-${w}`);
      if (w === 390) {
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(500);
        const O = await readNote();
        await p.getByTestId('map-badge-source').click().catch(() => undefined);
        await p.waitForTimeout(450);
        const Od = await readNote();
        const oneRow = Od.badges.length === 4 && Od.badges.every((t) => Math.abs(t - Od.badges[0]) <= 8);
        record(
          '②-390 03c 펼침 유지 — 헤더 출처 배지 숨김(map-source-badge 0) · 배지 줄 출처 배지 1개 · visible "지도 · OSM" 1회 · 근거 상자 OpenStreetMap… · map-note h ≤ 185(v23.126 ③ 간격 +8px) · 넘침 0',
          O.body === true && O.source === null && Boolean(O.badgeSource) && O.badgeSource?.text === '지도 · OSM' && oneRow && (Od.osmInNote ?? 9) === 1 &&
            /^OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\.$/.test(Od.detail?.text ?? '') && (Od.detail?.fs ?? 0) === 12 &&
            (Od.note?.h ?? 999) <= 185 && Od.scrollW <= 390,
          `header source=${O.source ? O.source.text : '숨김'} · badge "${O.badgeSource?.text}" · visible OSM ${Od.osmInNote}회 · detail "${(Od.detail?.text ?? '').slice(0, 40)}…" · map-note ${M.note?.h}→${Od.note?.h}px`,
        );
        await shot(p, '02b-map-expanded-390');
        await p.getByTestId('map-badge-source').click().catch(() => undefined);
        await p.waitForTimeout(350);
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(350);
      }
    }
    await ctx.close();
  }

  /* ③ 페이월 초록·호박 띠 톤 다운 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(350);
      const T = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, weight: cs.fontWeight };
        };
        const dlg = document.querySelector('[role="dialog"]');
        return { now: one('pro-status-now'), launch: one('pro-status-launch'), nowRow: one('pro-status-now-row'), launchRow: one('pro-status-launch-row'), baseline: one('pro-free-baseline'), cta: one('pro-trial-start'), option: one('pro-option-team'), scrollW: document.documentElement.scrollWidth, overflowX: dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null };
      });
      record(
        `③-${w} 페이월 띠 톤 다운(v23.126 한 줄 통합) — '${NOW}' 12px 700 rgb(58,123,100) · 출시 후 600 rgb(138,106,36) · 한 줄 띠(rgb(244,249,246))에 나란히(같은 줄) · 각 h ≤ 16 · CTA '결제 없이 30일 체험 켜기' · 넘침 0`,
        Boolean(T.now && T.launch && T.nowRow && !T.launchRow && T.cta) &&
          T.now?.text === NOW && T.now?.weight === '700' && T.now?.color === 'rgb(58, 123, 100)' && T.nowRow?.bg === 'rgb(244, 249, 246)' && (T.now?.h ?? 99) <= 16 &&
          T.launch?.weight === '600' && T.launch?.color === 'rgb(138, 106, 36)' && T.nowRow?.bg === 'rgb(244, 249, 246)' && (T.launch?.h ?? 99) <= 16 &&
          Math.abs((T.now?.t ?? 0) - (T.launch?.t ?? 99)) <= 2 &&
          /^출시 후 1명 결제 · 최대 10명$/.test(T.launch?.text ?? '') &&
          T.cta?.text === '결제 없이 30일 체험 켜기' && (T.baseline?.h ?? 99) <= 24 && T.overflowX === false && (T.scrollW ?? 999) <= w,
        T.now ? `now h=${T.now.h}@${T.now.t} ${T.now.weight} ${T.now.color} on ${T.nowRow?.bg} · launch h=${T.launch?.h}@${T.launch?.t} ${T.launch?.weight} ${T.launch?.color} · launchRow=${T.launchRow ? '있음' : '없음'} · baseline h=${T.baseline?.h} · CTA "${T.cta?.text}" · scrollW=${T.scrollW}` : '페이월 없음',
      );
      await shot(p, `03-paywall-bands-${w}`);
    }
    await ctx.close();
  }

  /* ④ 게스트 백업 새 문구 — 390·360 줄 수 (복원 안내 본문 13px · 홈 가져오기 본문 12px) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    for (const w of [390, 360]) {
      await p.setViewportSize({ width: w, height: 844 });
      await p.waitForTimeout(300);
      const M = await p.evaluate((texts) => {
        const measure = (text, cls, width) => {
          const d = document.createElement('p');
          d.className = cls;
          d.style.cssText = `width:${width}px; position:absolute; left:0; top:0; visibility:hidden;`;
          d.textContent = text;
          document.body.appendChild(d);
          const r = d.getBoundingClientRect();
          const lh = parseFloat(getComputedStyle(d).lineHeight);
          const out = { h: Math.round(r.height), lh, lines: Math.round(r.height / lh) };
          d.remove();
          return out;
        };
        return {
          restore: measure(texts.restore, 'break-keep text-[13px] leading-relaxed text-ink-soft', window.innerWidth - 64),
          importBody: measure(texts.importBody, 'text-[12px] leading-relaxed text-ink-mute', window.innerWidth - 64),
          scrollW: document.documentElement.scrollWidth,
        };
      }, { restore: RESTORE_BODY, importBody: IMPORT_BODY });
      record(
        `④-${w} 게스트 백업 새 문구 — 복원 안내 본문(${RESTORE_BODY.length}자) 13px 2줄 이하 · 홈 가져오기 본문(${IMPORT_BODY.length}자) 12px 2줄 이하 · 넘침 0`,
        M.restore.lines <= 2 && M.importBody.lines <= 2 && M.scrollW <= w,
        `restore h=${M.restore.h} lines=${M.restore.lines} · import h=${M.importBody.h} lines=${M.importBody.lines} · scrollW=${M.scrollW}`,
      );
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
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
