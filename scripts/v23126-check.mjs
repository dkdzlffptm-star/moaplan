/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.125 3자 평가(평균 8.4) 후보 4건의 실제 화면.
 *   ① 05 게스트 저장 시트 문장 경량화 — 완료 조건을 복원 안내(13px) 한 줄에 합침 · finish 별도 줄 0 · path-help 0 · 첫 화면 문장 종결 ≤ 6 · h ≤ 743 · 스크롤 0 (v23.126 ①)
 *   ② 홈 하단 컨트롤 시각적 무게 정리 — 백업 내보내기·홈 화면 추가가 보조 텍스트 링크(그림자·테두리·흰 배경 0 · underline · 32px 터치) · 예시 토글 껍데기 제거 · FAB 겹침 0 (v23.126 ②)
 *   ③ 지도 폴백 힌트 — '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 13px · 360 한 줄(잘림 0) (v23.126 ③)
 *   ④ 페이월 '자세한 이용 안내' 3묶음 — 2·3묶음 위 구분선(1px) + 여백 · 첫 묶음 0 · 12px/18px · h ≤ 450 (v23.126 ④)
 *   ⑤ 버전 0.8.126 (v23.126) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23126
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23126');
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
const HINT = '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요';
const NOTE = '로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요.';

try {
  /* ① 05 게스트 저장 시트 문장 경량화 */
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
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), color: cs.color }; };
        const body = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const more = document.querySelector('[data-testid="guest-sheet-more"]');
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          progress: (document.querySelector('[data-testid="guest-sheet-progress"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), steps: one('guest-sheet-steps'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'),
          progressEl: Boolean(document.querySelector('[data-testid="guest-sheet-progress"]')),
          finish: Boolean(document.querySelector('[data-testid="guest-sheet-finish"]')),
          help: Boolean(document.querySelector('[data-testid="guest-sheet-path-help"]')),
          sentences: (body.match(/[.!?](\s|$)/g) ?? []).length, bodyLen: body.length,
          moreOpen: more?.hasAttribute('open') ?? null, hasHelpText: /받은 파일은 폰 다운로드 폴더에 남고/.test(body),
          hasFinishText: /복원을 마치면 홈에 새 일정/.test(body),
          count12: (body.match(/1\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05 게스트 시트 문장 경량화(v23.126 ①) — 복원 안내 13px 한 줄에 완료 조건 포함 · finish 별도 줄 0 · path-help 0 · 자세히 보기 닫힘 · 문장 종결 ≤ 6 · h ≤ 743 · 스크롤 0 · 1/2×3 · 넘침 0`,
        Boolean(S.note && S.next && S.steps && S.path && S.backup && S.progressEl) && S.note?.text === NOTE && S.note?.fs === 13 && S.progress === '계정으로 옮기기 1/2 — 백업 저장' &&
          S.finish === false && S.help === false && S.hasHelpText === false && S.hasFinishText === false && S.moreOpen === false &&
          S.sentences <= 6 && S.bodyLen <= 480 && (S.next?.t ?? 0) >= (S.note?.b ?? 9999) - 1 && (S.path?.t ?? 0) >= (S.next?.b ?? 9999) - 1 && (S.backup?.t ?? 0) >= (S.path?.b ?? 9999) - 1 &&
          S.count12 === 3 && (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        `h=${S.h} scroll=${S.scrollH}/${S.clientH} · note ${S.note?.fs}px "${S.note?.text?.slice(0, 34)}…" · finish=${S.finish} help=${S.help} · 문장 ${S.sentences} · ${S.bodyLen}자 · 1/2×${S.count12} · scrollW=${S.scrollW}`,
      );
      if (w === 390) await shot(p, '01-guest-sheet-slim-390');
      if (w === 360) await shot(p, '01b-guest-sheet-slim-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ② 홈 하단 컨트롤 시각적 무게 정리 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(400);
      const F = await p.evaluate(() => {
        const info = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), shadow: cs.boxShadow, borderTop: cs.borderTopWidth, bg: cs.backgroundColor, deco: cs.textDecorationLine, color: cs.color }; };
        const row = document.querySelector('[data-testid="home-footer-row"]');
        const infoAtTop = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), shadow: cs.boxShadow, bg: cs.backgroundColor, borderTop: cs.borderTopWidth, deco: cs.textDecorationLine }; };
        return {
          ft: info('home-store-footer'), row: row ? { dir: getComputedStyle(row).flexDirection, jc: getComputedStyle(row).justifyContent, pr: getComputedStyle(row).paddingRight, mt: getComputedStyle(row).marginTop } : null,
          fab: info('home-new-plan'), ex: infoAtTop('home-example-toggle'), scrollW: document.documentElement.scrollWidth,
        };
      });
      const small = w <= 380;
      record(
        `②-${w} 홈 하단 보조 컨트롤(v23.126 ②) — 백업 내보내기 보조 텍스트 링크(그림자 none · 테두리 0 · 배경 투명 · underline · h ≥ 32) · row 한 줄(${small ? 'start · pr 104px · mt 4px' : 'center · pr 0px · mt 20px'}) · 예시 토글 꺼짐 상태도 껍데기 0 · FAB 는 브랜드 채움 유지 · 넘침 0`,
        Boolean(F.ft && F.row && F.fab && F.ex) && F.ft?.shadow === 'none' && F.ft?.borderTop === '0px' && (F.ft?.bg === 'rgba(0, 0, 0, 0)' || F.ft?.bg === 'transparent') && /underline/.test(F.ft?.deco ?? '') && (F.ft?.h ?? 0) >= 32 && /백업 내보내기/.test(F.ft?.text ?? '') &&
          (small ? ['flex-start', 'flow-start', 'start'].includes(F.row?.jc) && F.row?.pr === '104px' && F.row?.mt === '4px' && (F.ft?.r ?? 999) <= (F.fab?.l ?? 0) : F.row?.jc === 'center' && F.row?.pr === '0px' && F.row?.mt === '20px') && F.row?.dir === 'row' &&
          F.ex?.shadow === 'none' && (F.ex?.bg === 'rgba(0, 0, 0, 0)' || F.ex?.bg === 'transparent') && (F.ex?.h ?? 0) >= 36 && /예시 일정 \d+개 (더 보기|접기)/.test(F.ex?.text ?? '') &&
          (F.scrollW ?? 999) <= w,
        `ft "${F.ft?.text}" h=${F.ft?.h} shadow=${F.ft?.shadow} border=${F.ft?.borderTop} bg=${F.ft?.bg} deco=${F.ft?.deco} ${F.ft?.l}~${F.ft?.r} · row ${F.row?.jc} pr=${F.row?.pr} mt=${F.row?.mt} · ex h=${F.ex?.h} shadow=${F.ex?.shadow} bg=${F.ex?.bg} "${F.ex?.text}" · fab ${F.fab?.l}~${F.fab?.r} bg=${F.fab?.bg} · scrollW=${F.scrollW}`,
      );
      if (w === 390) await shot(p, '02-home-footer-quiet-390');
      if (w === 360) await shot(p, '02b-home-footer-quiet-360');
    }
    await ctx.close();
  }

  /* ③ 지도 폴백 힌트 사용자 언어로 축약 */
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      const M = await p.evaluate(() => {
        const hintEl = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        const span = hintEl?.querySelector('span');
        const r = hintEl?.getBoundingClientRect();
        const cs = hintEl ? getComputedStyle(hintEl) : null;
        return {
          active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
          text: (hintEl?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: r ? Math.round(r.height) : null, r: r ? Math.round(r.right) : null, fs: cs ? parseFloat(cs.fontSize) : null,
          spanSW: span ? span.scrollWidth : null, spanCW: span ? span.clientWidth : null, truncated: hintEl ? /truncate/.test(span?.className ?? '') && (span?.scrollWidth ?? 0) > (span?.clientWidth ?? 0) + 1 : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `③-${w} 03-map-basic 폴백 힌트(v23.126 ③) — "${HINT}" · 13px · 한 줄(잘림 0 · h ≤ 30) · 넘침 0`,
        M.active === 'basic' && M.text === HINT && M.fs === 13 && M.truncated === false && (M.spanSW ?? 999) <= (M.spanCW ?? 0) + 1 && (M.h ?? 99) <= 30 && (M.r ?? 9999) <= w && M.scrollW <= w,
        `active=${M.active} · "${M.text}" fs=${M.fs} h=${M.h} ${M.spanSW}/${M.spanCW} right=${M.r} truncated=${M.truncated} · scrollW=${M.scrollW}`,
      );
      if (w === 360) await shot(p, '03-map-hint-360');
    }
    await ctx.close();
  }

  /* ④ 페이월 자세한 이용 안내 3묶음 구분선 */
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
    const acc = p.locator('[data-testid="pro-terms-accordion"] summary').first();
    if (await acc.count()) { await acc.click().catch(() => undefined); await p.waitForTimeout(450); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const T = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!d) return null;
        const g = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return { id: el.getAttribute('data-testid'), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), borderTop: cs.borderTopWidth, borderColor: cs.borderTopColor, pt: cs.paddingTop, h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) };
        });
        return { open: d.hasAttribute('open'), h: Math.round(d.getBoundingClientRect().height), text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), g, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 05b '자세한 이용 안내' 3묶음 스캔성(v23.126 ④) — 2·3묶음 위 구분선 1px(rgb(238,241,245)) + pt 6px · 첫 묶음 구분선 0pt 0px · 12px/18px · 묶음 간 여백 · 아코디언 h ≤ 450 · 약관 사실 유지 · 넘침 0`,
        Boolean(T) && T.open === true && T.g.length === 3 && T.g.map((x) => x.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
          T.g[0].borderTop === '0px' && T.g[1].borderTop === '1px' && T.g[2].borderTop === '1px' && /238, 241, 245/.test(T.g[1].borderColor) && /238, 241, 245/.test(T.g[2].borderColor) && T.g[1].pt === '6px' && T.g[2].pt === '6px' &&
          T.g.every((x) => x.fs === 12 && x.lh === 18) && T.g[1].t > T.g[0].b && T.g[2].t > T.g[1].b &&
          /일정 1건 3,900원/.test(T.text) && /청약철회는 결제 후 7일 이내/.test(T.text) && /패스 복원/.test(T.text) && (T.h ?? 999) <= 450 && T.scrollW <= w,
        T ? `open=${T.open} h=${T.h} · ${T.g.map((x) => `${x.id.replace('pro-terms-group-', '')} ${x.h}px bt=${x.borderTop} pt=${x.pt} ${x.fs}/${x.lh}`).join(' · ')} · scrollW=${T.scrollW}` : '아코디언 없음',
      );
      if (w === 390) await shot(p, '04-paywall-terms-dividers-390');
      if (w === 360) await shot(p, '04b-paywall-terms-dividers-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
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
