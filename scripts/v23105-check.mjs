/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.104 평가 후보 5항목의 실제 화면 동작
 *   ① 360px 하단 여백 — 00-home 리스트 하단 pb 190px(계산값) · 끝까지 스크롤하면 마지막 줄(`백업 내보내기`/`홈 화면에 추가`)이
 *      `+ 새 일정` FAB 위로 24px 이상 떨어진다 · 390/360 넘침 0 · 360 대표 컷(하단·상단)
 *   ② 00-home 부제 다이어트 — '장소 투표 · 지도 · N빵 정산을 일정 한곳에' 한 줄(h≤16) · 제목과 겹치는 '링크로 함께 짜…' 0
 *   ③ 05b 페이월 360 아코디언 펼침 — 끝까지 스크롤 시 약관 마지막 줄이 고정 CTA 위로 12px+ 여유 · CTA pt 10px/pb 16px ·
 *      CTA '결제 없이 30일 체험 켜기' 유지 · 390/360 넘침 0
 *   ④ 06b 로그인 직후 마이 — 3단계 체크리스트 유지 · 중복 파란 한 줄(me-login-restore-hint) 0 · 390
 *   ⑤ 장소 카드·상세 출처 줄 — 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' 12px · 390·360 모두 1줄(h≤18) · 넘침 0
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23105
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23105');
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
const createEmptyPlan = async (p) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
};

try {
  /* ①·② 00-home — 하단 여백 190px · FAB 위 여유 · 부제 다이어트 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1600);
    const readHome = () => p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) };
      };
      const main = document.querySelector('main');
      const purpose = document.querySelector('[data-testid="home-purpose"]');
      const pcs = purpose ? getComputedStyle(purpose) : null;
      const pr = purpose?.getBoundingClientRect();
      return {
        mainPb: main ? getComputedStyle(main).paddingBottom : null,
        docH: document.documentElement.scrollHeight,
        vh: window.innerHeight,
        scrollY: Math.round(window.scrollY),
        fab: box('[data-testid="home-new-plan"]'),
        pwa: box('[data-testid="home-pwa-hint"]'),
        footer: box('[data-testid="home-store-footer"]'),
        purpose: purpose ? { text: (purpose.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(pr.height), fs: parseFloat(pcs.fontSize), lh: parseFloat(pcs.lineHeight) || parseFloat(pcs.fontSize) * 1.4 } : null,
        h1: (document.querySelector('h1')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const top = await readHome();
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(450);
      const end = await readHome();
      const lastBottom = Math.max(end.pwa?.bottom ?? 0, end.footer?.bottom ?? 0);
      const clearance = end.fab ? end.fab.top - lastBottom : null;
      const lines = top.purpose ? Math.round(top.purpose.h / top.purpose.lh) : null;
      record(
        `① ${w}px — 00-home 하단 여백: main pb 150px(v23.132 ① · 190→150) · 끝까지 스크롤 시 마지막 줄이 FAB 위로 24px+ · 부제 '${'장소 투표 · 지도 · N빵 정산을 일정 한곳에'}' 1줄 · 제목과 겹치는 단어 0 · 넘침 0`,
        top.mainPb === '150px' &&
          Boolean(end.fab) && lastBottom + 24 <= (end.fab?.top ?? 0) && (end.pwa ? (end.pwa.right ?? 999) <= w : true) &&
          top.purpose?.text === '장소 투표 · 지도 · N빵 정산을 일정 한곳에' && top.purpose?.fs === 12 && lines === 1 && (top.purpose?.h ?? 99) <= 16 &&
          !/링크로/.test(top.purpose?.text ?? '') && !/여행·모임/.test(top.purpose?.text ?? '') && /링크로 함께 짜는 모임·여행 일정/.test(top.h1) &&
          (top.scrollW ?? 999) <= w && (end.scrollW ?? 999) <= w,
        top.purpose ? `pb=${top.mainPb} docH=${top.docH}/${top.vh} · scrollEnd y=${end.scrollY} lastBottom=${lastBottom} ≤ FAB top=${end.fab?.top} (여유 ${clearance}px) · purpose "${top.purpose.text}" h=${top.purpose.h} lines=${lines} · h1 "${top.h1}" · scrollW=${top.scrollW}` : '홈 없음',
      );
      if (w === 360) {
        await shot(p, '01-home-360-bottom');
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForTimeout(300);
        await shot(p, '01b-home-360-top');
      } else {
        await shot(p, '01c-home-390-bottom');
      }
    }
    await ctx.close();
  }

  /* ③ 05b 페이월 360 아코디언 펼침 — 마지막 줄 여유 + CTA 패딩 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click();
    });
    await p.waitForTimeout(400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(450);
      const P = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const terms = document.querySelector('[data-testid="pro-terms-accordion"]');
        const tail = document.querySelector('[data-testid="pro-terms-group-data"]');
        const sticky = dlg?.querySelector('.sticky');
        const cta = document.querySelector('[data-testid="pro-trial-start"]');
        const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
        const scs = sticky ? getComputedStyle(sticky) : null;
        return {
          dlg: b(dlg), dlgScroll: dlg ? { top: Math.round(dlg.scrollTop), max: dlg.scrollHeight - dlg.clientHeight } : null,
          terms: b(terms), tail: b(tail), sticky: b(sticky), cta: b(cta),
          pt: scs?.paddingTop ?? null, pb: scs?.paddingBottom ?? null,
          ctaText: (cta?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const gap = P.tail && P.sticky ? P.sticky.top - P.tail.bottom : null;
      record(
        `③ ${w}px — 05b 페이월 아코디언 펼침: 끝까지 스크롤 시 약관 마지막 줄 아래 여유 ≥12px · 고정 CTA pt 10px · pb 16px · CTA '결제 없이 30일 체험 켜기' · 넘침 0`,
        Boolean(P.terms && P.tail && P.sticky && P.cta) && P.dlgScroll?.top === P.dlgScroll?.max && (gap ?? -1) >= 12 && P.pt === '10px' && P.pb === '16px' && P.ctaText === '결제 없이 30일 체험 켜기' && (P.scrollW ?? 999) <= w,
        P.sticky ? `dlg ${P.dlg?.top}~${P.dlg?.bottom} · scroll ${P.dlgScroll?.top}/${P.dlgScroll?.max} · tail bottom=${P.tail?.bottom} ≤ sticky top=${P.sticky?.top} (여유 ${gap}px) · sticky h=${P.sticky?.h} pt=${P.pt} pb=${P.pb} · cta "${P.ctaText.slice(0, 24)}" · scrollW=${P.scrollW}` : '페이월 없음',
      );
      if (w === 360) await shot(p, '02-paywall-example-360');
      else await shot(p, '02-paywall-example-390');
    }
    await ctx.close();
  }

  /* ④ 06b 로그인 직후 마이 — 체크리스트 유지 · 중복 파란 한 줄 0 (390) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
        localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
        localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 3600000).toISOString()); /* v23.110 ④: 체크리스트는 백업 기록이 있을 때만 */
        localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
        localStorage.removeItem('moaplan.restoreComplete.v1');
      } catch { /* ignore */ }
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1900);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1400); }
    await p.waitForTimeout(500);
    const M = await p.evaluate(() => {
      const ol = document.querySelector('[data-testid="me-login-restore-steps"]');
      const hint = document.querySelector('[data-testid="me-login-restore-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const lis = ol ? [...ol.querySelectorAll('li')].map((li) => ({ step: li.getAttribute('data-step'), done: li.getAttribute('data-done'), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(li).fontSize) })) : [];
      const body = (document.querySelector('[data-testid="me-backup-card"]')?.innerText ?? '').replace(/\s+/g, ' ');
      return { hasSteps: Boolean(ol), inCard: Boolean(card && ol && card.contains(ol)), lis, hint: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null, dupPhrase: (body.match(/백업 파일에서 복원/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
    });
    record(
      "④ 390px — 06b 로그인 직후 마이: 3단계 체크리스트 유지(①②③ · 12px · 카드 안) · 같은 말을 되풀이하던 파란 한 줄(me-login-restore-hint) 0 · 넘침 0",
      M.hasSteps && M.inCard && M.lis.length === 3 && M.lis[0]?.step === '1' && M.lis[1]?.done === '1' && M.lis[2]?.step === '3' && M.lis.every((l) => l.fs === 12) && /백업 파일 저장/.test(M.lis[0]?.text ?? '') && /백업 파일에서 복원/.test(M.lis[2]?.text ?? '') && M.hint === null && M.dupPhrase <= 3 && (M.scrollW ?? 999) <= 390,
      M.hasSteps ? `steps [${M.lis.map((l) => `${l.step}:${l.text.slice(0, 20)}${l.done ? '(done)' : ''}`).join(' | ')}] · hint=${M.hint === null ? '0' : `"${M.hint}"`} · '백업 파일에서 복원' ${M.dupPhrase}회 · scrollW=${M.scrollW}` : '체크리스트 없음',
    );
    await shot(p, '04-me-login-steps-390');
    await ctx.close();
  }

  /* ⑤ 장소 카드·상세 출처 줄 1줄 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await createEmptyPlan(p);
    await p.waitForTimeout(800);
    for (let i = 0; i < 20; i += 1) { if ((await p.getByTestId('toast').count()) === 0) break; await p.waitForTimeout(300); }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    for (let i = 0; i < 40; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(600);
    const readSrc = (id) => p.evaluate((testid) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), lh, lines: Math.max(1, Math.round(r.height / lh)), sw: el.scrollWidth, cw: el.clientWidth, scrollW: document.documentElement.scrollWidth };
    }, id);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const s = await readSrc('item-data-source');
      record(
        `⑤-1 ${w}px — 장소 카드 출처 줄: 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' 12px · 1줄(h≤18) · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} h=${s.h} lines=${s.lines} sw/cw=${s.sw}/${s.cw} · scrollW=${s.scrollW}` : '출처 줄 없음',
      );
      if (w === 390) await shot(p, '05-item-data-source-390');
      if (w === 360) await shot(p, '05b-item-data-source-360');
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
        `⑤-2 ${w}px — 장소 상세 출처 줄: 같은 문구 12px · 1줄(h≤18) · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} h=${s.h} lines=${s.lines} · scrollW=${s.scrollW}` : '상세 출처 줄 없음',
      );
      if (w === 390) await shot(p, '05c-place-data-source-390');
      if (w === 360) await shot(p, '05d-place-data-source-360');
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
console.log(`\n==== v23.110 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
