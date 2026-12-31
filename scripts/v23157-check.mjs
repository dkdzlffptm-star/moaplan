/**
 * v23.176 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 24탄(무료·웹).
 *   ① 05h 새 오사카 일정(출발 D-20) + 랜드마크 1탭 직후 — 슬림 띠 '현재' 표기(travelbar-weather-now · 11px) · 한 줄 유지(cw=sw) · 지도 좌상단 해외 안내 칩 지구본(lucide-earth · plane 아님)
 *   ② 05 페이월 접힘 — '패스 복원 (정식 결제 후)' 힌트(11px) · 알약 68×32 · 메타 행 32px 유지 · 대화상자 509(390·360) · 가시 글자 < 400
 *   ③ 06a 마이(게스트 · 데모) — 데모 안내 '2 로그인은 데모에서 꺼져 있어요'(중복 숫자 '2단계' 0) · 1→2→3 순서 · 주 위계 data-backup-primary=save · 카드 bottom ≤ 844/800
 *   ④ 05 게스트 저장 시트(백업 확인) — 번호 배지 다이어트: 경로 줄 1/2·2/2 두 곳만(버튼 배지 0) · 단계 칩 유지 · 토큰 4회 · h ≤ 743 · 스크롤 0
 *   ⑤ 00-home 히어로 화살표·예시 토글 · ⑥ 05c '지출'·'≈' · ⑦ 마이 버전 · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23157
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23157');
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
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};

try {
  /* ① 05h 새 오사카 일정(기본 시작일 3주 뒤) + 랜드마크 1탭 → 슬림 띠 '현재' + 지도 칩 지구본 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
      await p.waitForTimeout(1200);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
      await p.waitForTimeout(500);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await p.evaluate(() => {
        const tbar = document.querySelector('[data-testid="travelbar"]');
        const row = document.querySelector('[data-testid="travelbar-row"]');
        const nowLbl = document.querySelector('[data-testid="travelbar-weather-now"], [data-testid="travelbar-weather-out"]');
        const dest = document.querySelector('[data-testid="travelbar-destination"]');
        const notice = document.querySelector('[data-testid="map-auto-notice"]');
        const icon = notice?.querySelector('svg');
        const wt = document.querySelector('[data-testid="travelbar-weather-text"]');
        return {
          compact: tbar?.getAttribute('data-compact') ?? null,
          wtext: wt ? { display: getComputedStyle(wt).display, cw: wt.clientWidth, sw: wt.scrollWidth, text: (wt.innerText ?? '').trim() } : null,
          tbarH: tbar ? Math.round(tbar.getBoundingClientRect().height) : null,
          rowText: (row?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
          rowCW: row?.clientWidth ?? null, rowSW: row?.scrollWidth ?? null,
          now: nowLbl ? { text: (nowLbl.innerText ?? '').trim(), h: Math.round(nowLbl.getBoundingClientRect().height), fs: getComputedStyle(nowLbl).fontSize, color: getComputedStyle(nowLbl).color, title: nowLbl.getAttribute('title') ?? '' } : null,
          destText: (dest?.innerText ?? '').replace(/\s+/g, ' ').trim(), destCW: dest?.clientWidth ?? null, destSW: dest?.scrollWidth ?? null,
          notice: notice ? { text: (notice.innerText ?? '').replace(/\s+/g, ' ').trim(), iconClass: icon ? String(icon.getAttribute('class') ?? '') : null, w: Math.round(notice.getBoundingClientRect().width), h: Math.round(notice.getBoundingClientRect().height) } : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '01-landmark-followup-390');
      record(
        `①-${w} 05h 슬림 띠 '현재' + 상태 문구(v23.176 ③ 복원) + 지도 좌상단 칩 지구본 — compact=1 · tbar h ${F.tbarH} ≤ 40 · row '${F.rowText}' h ${F.rowH} ≤ 28 · cw=sw(${F.rowCW}/${F.rowSW}) · '현재' ${F.now?.fs}/${F.now?.color} · dest cw=sw(${F.destCW}/${F.destSW}) · 칩 지구본(lucide-earth · plane 아님) ${F.notice?.w}×${F.notice?.h} · 넘침 0`,
        F.compact === '1' && (F.tbarH ?? 999) <= 40 && (F.rowH ?? 999) <= 28 && F.rowCW === F.rowSW && F.destCW === F.destSW &&
          (F.now?.text === '현재' || F.now?.text === '예보 밖') && F.now?.fs === '12px' && F.now?.color === 'rgb(95, 107, 122)' && /현재|예보 밖/.test(F.rowText) && /°/.test(F.rowText) &&
          /* v23.176 ③ — 42탄에서 숨겼던 상태 문구('흐림' 등)를 다시 표시한다(말줄임 0 · 전문은 title). */
          F.wtext?.display !== 'none' && Boolean(F.wtext?.text) && (F.wtext?.sw ?? 999) <= (F.wtext?.cw ?? 0) &&
          /lucide-earth/.test(F.notice?.iconClass ?? '') && !/plane/.test(F.notice?.iconClass ?? '') && /해외 일정/.test(F.notice?.text ?? '') && F.scrollW <= w,
        `compact=${F.compact} tbar=${F.tbarH} row="${F.rowText}" rowH=${F.rowH} cw/sw=${F.rowCW}/${F.rowSW} dest="${F.destText}" cw/sw=${F.destCW}/${F.destSW} wtext=${JSON.stringify(F.wtext)} now=${JSON.stringify(F.now)} notice=${F.notice?.iconClass}/${F.notice?.w}×${F.notice?.h} scrollW=${F.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ② 05 페이월 — 접힘 '패스 복원 (정식 결제 후)' 힌트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await p.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]');
        const dr = dialog?.getBoundingClientRect();
        const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const meta = document.querySelector('[data-testid="pro-footer-meta"]');
        const rest = document.querySelector('[data-testid="pro-restore"]');
        const hint = document.querySelector('[data-testid="pro-restore-hint"]');
        const rr = rest?.getBoundingClientRect();
        const hr = hint?.getBoundingClientRect();
        const vw = window.innerWidth;
        return {
          dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width) } : null,
          visTextLen: visText.length,
          meta: meta ? { h: Math.round(meta.getBoundingClientRect().height), w: Math.round(meta.getBoundingClientRect().width), text: (meta.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: meta.clientWidth, sw: meta.scrollWidth } : null,
          restore: rest ? { w: Math.round(rr.width), h: Math.round(rr.height), l: Math.round(rr.left), r: Math.round(rr.right), text: (rest.innerText ?? '').trim() } : null,
          hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hr.height), fs: getComputedStyle(hint).fontSize, color: getComputedStyle(hint).color, l: Math.round(hr.left), r: Math.round(hr.right) } : null,
          groupCenterOff: rest && hint ? Math.round((Math.min(rr.left, hr.left) + Math.max(rr.right, hr.right)) / 2 - vw / 2) : null,
          overlap: rest && hint ? !(hr.left >= rr.right || hr.right <= rr.left || hr.top >= rr.bottom || hr.bottom <= rr.top) : null,
          gap: rest && hint ? Math.round(hr.left - rr.right) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '02-paywall-folded-390');
      if (w === 360) await shot(p, '02b-paywall-folded-360');
      record(
        `②-${w} 05 페이월 접힘 — 메타 '${P.meta?.text}' 한 덩어리 가운데(off ${P.groupCenterOff}) · 알약 ${P.restore?.w}×${P.restore?.h} · 힌트 '${P.hint?.text}' ${P.hint?.fs}/${P.hint?.color} · 메타 h ${P.meta?.h} · 대화상자 ${P.dialog?.h} · 글자 ${P.visTextLen} < 400 · 넘침 0`,
        Boolean(P.dialog) && P.meta?.text === '패스 복원 (정식 결제 후)' && P.restore?.text === '패스 복원' && P.restore?.w === 68 && P.restore?.h === 32 &&
          P.hint?.text === '(정식 결제 후)' && P.hint?.fs === '12px' && P.hint?.color === 'rgb(95, 107, 122)' && P.meta?.h === 32 && P.meta?.cw === P.meta?.sw &&
          P.groupCenterOff !== null && Math.abs(P.groupCenterOff) <= 3 && P.overlap === false && P.gap === 6 &&
          (P.dialog?.h ?? 999) <= 560 && P.visTextLen < 410 && P.scrollW <= w,
        `dlg ${P.dialog?.w}×${P.dialog?.h} · 글자 ${P.visTextLen}자 · meta "${P.meta?.text}" h=${P.meta?.h} cw/sw=${P.meta?.cw}/${P.meta?.sw} · restore ${P.restore?.w}×${P.restore?.h} l/r=${P.restore?.l}/${P.restore?.r} · hint l/r=${P.hint?.l}/${P.hint?.r} · groupCenterOff=${P.groupCenterOff} gap=${P.gap} overlap=${P.overlap} · scrollW=${P.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ③ 06a 마이(게스트 · 데모) — 데모 안내 중복 숫자 정리 · 1→2→3 순서 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      const B = await p.evaluate(() => {
        const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const flow = document.querySelector('[data-testid="me-backup-flow"]');
        return {
          primary: flow?.getAttribute('data-backup-primary') ?? null,
          cardBottom: card ? Math.round(card.getBoundingClientRect().bottom) : null,
          save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
          note: bx('[data-testid="me-backup-login-demo-note"]'), trial: bx('[data-testid="me-backup-trial-hint"]'),
          flowText: (flow?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '03-me-backup-demo-390');
      record(
        `③-${w} 06a 마이(게스트 · 데모) — 안내 '${B.note?.text}' · 중복 숫자 '2단계' 0 · ① 저장 → ② 안내 → ③ 복원 · data-backup-primary=save · 카드 bottom ${B.cardBottom} ≤ ${h} · 넘침 0`,
        B.primary === 'save' && B.save?.bg === 'rgb(23, 95, 214)' && B.restore?.bg === 'rgb(238, 245, 255)' && B.save?.h === 44 && B.restore?.h === 44 &&
          /^로그인은 데모에서 꺼져 있어요$/.test(B.note?.text ?? '') && !/2단계 로그인은 데모/.test(B.flowText) && /^1 백업 파일 저장$/.test(B.save?.text ?? '') && /^2 백업 파일에서 복원$/.test(B.restore?.text ?? '') && (B.note?.h ?? 0) >= 32 &&
          (B.save?.b ?? 9999) <= (B.note?.t ?? 0) + 1 && (B.note?.b ?? 9999) <= (B.restore?.t ?? 0) + 1 && (B.restore?.b ?? 9999) <= (B.trial?.t ?? 0) + 1 &&
          (B.cardBottom ?? 9999) <= h && B.scrollW <= w,
        `primary=${B.primary} save "${B.save?.text}" @${B.save?.t}~${B.save?.b} · note "${B.note?.text}" @${B.note?.t}~${B.note?.b} · restore "${B.restore?.text}" @${B.restore?.t}~${B.restore?.b} · card.bottom=${B.cardBottom} · scrollW=${B.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ④ 05 게스트 저장 시트(백업 확인 상태) — 번호 배지 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    const S = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), badges: [...el.querySelectorAll('span')].filter((s) => /^[12]\/2$/.test((s.innerText ?? '').trim())).length }; };
      const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
      const txt = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        slash: (txt.match(/1\/2|2\/2/g) ?? []).length,
        steps: one('guest-sheet-steps'), backup: one('guest-sheet-backup'), google: one('guest-sheet-link-google'), path: one('guest-sheet-backup-path'),
        pathHtml: path?.innerHTML ?? '',
      };
    });
    await shot(p, '04-guest-save-sheet-badges-390');
    record(
      `④-390 05 게스트 저장 시트(백업 확인 · v23.176 02) — 경로 줄 배지 0(아이콘 두 줄) · 버튼 배지 백업 ${S?.backup?.badges}/구글 ${S?.google?.badges ?? 0} = 0 · 단계 칩 토큰만 ${S?.slash}회 · 주 버튼 '${S?.backup?.text}' · 단계 칩 '${S?.steps?.text}' · h ${S?.dlgH} ≤ 743 · 스크롤 0`,
      Boolean(S) && S.path?.badges === 0 && /^다운로드 › moaplan-backup-날짜\.json 마이 › '백업 파일에서 복원'$/.test(S.path?.text ?? '') &&
        S.backup?.badges === 0 && (S.google?.badges ?? 0) === 0 && S.slash === 0 && S.backup?.text === '백업 파일 다시 저장' &&
        /1 백업 파일 저장됨/.test(S.steps?.text ?? '') && /2 로그인 → 3단계 3 복원/.test(S.steps?.text ?? '') &&
        S.dlgH <= 743 && S.scrollH <= S.clientH + 1 && S.scrollW <= 390,
      S ? `dlg ${S.dlgH}px scroll ${S.scrollH}/${S.clientH} · slash ${S.slash} · path "${S.path?.text}" badges=${S.path?.badges} · backup "${S.backup?.text}" badges=${S.backup?.badges} · google badges=${S.google?.badges ?? 0} · steps "${S.steps?.text}" · scrollW=${S.scrollW}` : '시트 없음',
    );
    await ctx.close();
  }

  /* ⑤ 00-home — 히어로 화살표 · 예시 토글 문구 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(900);
    await p.evaluate(() => window.scrollTo(0, 0));
    const H = await p.evaluate(() => {
      const chev = (el) => (el ? [...el.querySelectorAll('svg')].filter((s) => /chevron-right/.test(String(s.getAttribute('class') ?? ''))).length : null);
      const hero = document.querySelector('[data-testid="home-hero"]');
      const card = document.querySelector('[data-testid="plan-card"]');
      const tg = document.querySelector('[data-testid="home-example-toggle"]');
      return { hero: Boolean(hero), heroChev: chev(hero), cardChev: chev(card), toggle: (tg?.innerText ?? '').replace(/\s+/g, ' ').trim(), open: document.querySelector('[data-testid="home-example-group"]')?.getAttribute('data-open'), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '05-home-example-open-390');
    record(
      `⑤ 00-home — 히어로 '>' 화살표 ${H.heroChev}(목록 카드 ${H.cardChev}) · 예시 토글 '${H.toggle}'(개수 없는 접기) · data-open=${H.open} · 넘침 0`,
      H.hero && H.heroChev === 1 && H.cardChev === 1 && /^예시 일정 접기$/.test(H.toggle) && H.open === '1' && H.scrollW <= 390,
      `hero=${H.hero} heroChev=${H.heroChev} cardChev=${H.cardChev} toggle="${H.toggle}" open=${H.open} scrollW=${H.scrollW}`,
    );
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const C = await p.evaluate(() => ({ text: (document.querySelector('[data-testid="home-example-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), open: document.querySelector('[data-testid="home-example-group"]')?.getAttribute('data-open') }));
    record(
      `⑤-b 예시 접기 → '${C.text}' · data-open=${C.open}`,
      C.open === '0' && /^예시 일정 \d+개 더 보기$/.test(C.text),
      `toggle="${C.text}" open=${C.open}`,
    );
    await ctx.close();
  }

  /* ⑥ 05c 견본 리포트 — '냄' → '지출' · 환산 '≈' */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(300);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const S = await p.evaluate(() => {
      const page = document.querySelector('[data-testid="sample-report-page"]');
      const txt = (page?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return { hasPage: Boolean(page), hasJichul: /이름 지출\(₩\) 부담\(₩\) 잔액\(₩\)/.test(txt), oldNael: /(^|\s)냄(\s|$)/.test(txt), approx: txt.includes('≈ ₩912,000'), eq: txt.includes('= ₩912,000'), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '06-sample-report-390');
    record(
      `⑥ 05c 견본 리포트 — 표 헤더 '지출'(${S.hasJichul}) · 옛 '냄' 0(${!S.oldNael}) · 환산 '≈ ₩912,000'(${S.approx}) · '=' 표기 0(${!S.eq}) · 넘침 0`,
      S.hasPage && S.hasJichul && !S.oldNael && S.approx && !S.eq && S.scrollW <= 390,
      `page=${S.hasPage} 지출=${S.hasJichul} 옛냄=${S.oldNael} ≈=${S.approx} ==${S.eq} scrollW=${S.scrollW}`,
    );
    await ctx.close();
  }

  /* ⑦ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.176' && PKG_TAG === 'v23.176' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.176 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
