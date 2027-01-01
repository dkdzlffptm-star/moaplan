/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.103 평가 후보 6항목의 실제 화면 동작
 *   ① 00-home 상단 헤더 다이어트 — 날짜·일정 수 한 줄(home-date-row) + 제목·부제 + 예시 안내 + 필터(4덩어리) ·
 *      히어로 카드가 첫 화면 위쪽(≤300) · purpose h ≤ 16 · 390/360 넘침 0
 *   ② 05 페이월 — CTA '결제 없이 30일 체험 켜기' · 칩 '실결제 없음' · 고지 '누르면 바로 켜져요' ·
 *      무료 한도 기준 줄(pro-free-basis)이 '패스에서 열려요' 격자 안(상단 회색 상자 0) · 숫자(2회·30장) 되풀이 0 ·
 *      지금(초록 띠)/출시 후(호박 띠) 분리 · 카드 ≤ CTA 위 − 20 · 3,900원 1곳 · 보이는 '베타' 1곳 · 390/360
 *   ③ 14 날씨 재시도 실패 — 폴백 아래 주황 줄 '잠시 뒤 다시 시도해 주세요.' 한 줄(12px · 중복 문구 0) + 상단 토스트 유지 · 390
 *   ④ 06b 로그인 직후 마이 — 백업·복원 카드 안 3단계 체크리스트(me-login-restore-steps · ①②③ · ② 완료) + 기존 한 줄 ·
 *      전환 기록 지우면 사라짐 · 390
 *   ⑤ 장소 카드 데이터 출처 한 줄 — 일정 카드 item-data-source(해외: OpenStreetMap 기반 · 평점·영업시간 없음 · 직선거리 추정 · 12px) ·
 *      장소 상세 시트 place-data-source · 390
 *   ⑧ 버전 0.8.126 (v23.126) · ⑨ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23104
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23104');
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
  /* ① 00-home 상단 헤더 다이어트 (390 / 360) */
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
        const cs = getComputedStyle(el);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dateText = box('[data-testid="home-date-row"] p');
      const stats = box('[data-testid="home-stats"]');
      const statsEl = document.querySelector('[data-testid="home-stats"]');
      const statsClip = statsEl ? { sw: statsEl.scrollWidth, cw: statsEl.clientWidth } : null;
      const statsMode = statsEl ? statsEl.getAttribute('data-mode') : null;
      const h1 = box('h1');
      const purpose = box('[data-testid="home-purpose"]');
      const strip = box('[data-testid="home-guest-backup-nudge"]');
      const hero = box('[data-testid="home-hero"]');
      const filter = box('.seg');
      return { dateText, stats, statsClip, statsMode, h1, purpose, strip, hero, filter, scrollW: document.documentElement.scrollWidth };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await readHome();
      const sameRow = Boolean(H.dateText && H.stats) && Math.abs((H.dateText?.top ?? 0) - (H.stats?.top ?? 0)) <= 8 && H.dateText?.bottom <= (H.h1?.top ?? 9999) + 2;
      /* 데모 빌드는 dataMode='demo' 라 게스트 띠(guestLive)가 없다 — 띠가 있으면(라이브) 위치까지 확인한다. */
      const stripOk = !H.strip || ((H.strip?.bottom ?? 9999) <= (H.filter?.top ?? 0) + 2);
      record(
        (w === 390 ? '①-1 390px' : '①-2 360px') + " — 00-home 헤더 다이어트: 날짜·일정 수 한 줄(같은 줄) → 제목 → 부제(h≤16) → (라이브)예시 안내 → 필터, 히어로 카드가 첫 화면 위쪽(top≤300) · 넘침 0",
        Boolean(H.dateText && H.stats && H.h1 && H.purpose && H.hero) && sameRow && /월|일/.test(H.dateText?.text ?? '') && (/* v23.193 ② — 예시만 있는 첫 방문은 '예시 일정 N개' 로 따로 센다. */ (/^예시 일정 \d+개$/.test(H.stats?.text ?? '') && H.statsMode === 'sample') || (/다가오는/.test(H.stats?.text ?? '') && /전체/.test(H.stats?.text ?? ''))) &&
          (H.purpose?.top ?? 0) >= (H.h1?.bottom ?? 0) - 1 && (H.purpose?.h ?? 99) <= 16 && stripOk && (H.filter?.bottom ?? 9999) <= (H.hero?.top ?? 0) + 8 &&
          (H.hero?.top ?? 9999) <= 300 && (!H.strip || /예시 일정 둘러보는 중/.test(H.strip?.text ?? '')) && (H.scrollW ?? 999) <= w &&
          (H.statsClip?.sw ?? 0) <= (H.statsClip?.cw ?? 0) + 1,
        H.dateText ? `date "${H.dateText.text}"@${H.dateText.top} · stats "${H.stats?.text}"@${H.stats?.top} · h1 ${H.h1?.top}~${H.h1?.bottom} · purpose h=${H.purpose?.h}@${H.purpose?.top} · strip ${H.strip ? `${H.strip.top}~${H.strip.bottom}` : '(데모 없음)'} · filter ${H.filter?.top}~${H.filter?.bottom} · statsScroll ${H.statsClip?.sw}/${H.statsClip?.cw} · hero top=${H.hero?.top} · scrollW=${H.scrollW}` : '홈 없음',
      );
      if (w === 390) await shot(p, '01-home-header-390');
      if (w === 360) await shot(p, '01b-home-header-360');
    }
    await ctx.close();
  }

  /* ② 05 페이월 CTA 체험 문구 + 상단 무료 한도 안내 통합 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    const readPay = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        /* v23.150 ① — 무료 한도 기준 줄은 접이식 pro-terms-accordion 안이라 innerText 가 빈 문자열 → textContent 로 읽는다. */
        return { text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const note = document.querySelector('[data-testid="pro-free-note"]');
      const dlgText = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
      const clone = dlg ? dlg.cloneNode(true) : null;
      if (clone) clone.querySelectorAll('details').forEach((d) => d.remove());
      return {
        title: (unlocks?.querySelector('p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        cta: one('pro-trial-start'), chip: one('pro-cta-beta-chip'), betaNote: one('pro-beta-note'),
        now: one('pro-status-now'), launch: one('pro-status-launch'), nowRow: one('pro-status-now-row'), launchRow: one('pro-status-launch-row'),
        baseline: one('pro-free-baseline'), basis: one('pro-free-basis'), freeNote: note ? { inUnlocks: Boolean(unlocks && unlocks.contains(note)), inDetails: Boolean(note.closest('details')), text: ((note.innerText || note.textContent) ?? '').replace(/\s+/g, ' ').trim() } : null,
        money: (dlgText.match(/3,900원/g) ?? []).length,
        betaVisible: clone ? ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length : null,
        glanceBottom: (() => { const g = document.querySelector('[data-testid="pro-compare-glance"]')?.getBoundingClientRect(); return g ? Math.round(g.bottom) : null; })(),
        ctaWrapTop: (() => { const c = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed')?.getBoundingClientRect(); return c ? Math.round(c.top) : null; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const P = await readPay();
      const basisText = P.basis?.text ?? '';
      record(
        (w === 390 ? '②-1 390px' : '②-2 360px') + " — 05 페이월: CTA '결제 없이 30일 체험 켜기' · 칩 '실결제 없음' · 고지 한 줄 · 무료 한도 기준 줄이 '패스에서 열려요' 격자 안(상단 회색 상자 0 · 숫자 2회/30장 되풀이 0) · v23.126 지금→출시 후 한 줄 상태 띠 · 카드 ≤ CTA 위 − 20 · 3,900원 1곳 · 베타 1곳 · 넘침 0",
        Boolean(P.cta && P.chip && P.betaNote && P.now && P.launch && P.basis && P.freeNote) &&
          P.title === '패스에서 열려요' && P.cta?.text === '결제 없이 30일 체험 켜기' && P.chip?.text === '실결제·자동 전환 없음' && P.betaNote?.text .startsWith('누르면 바로 켜져요') &&
          P.now?.text === '지금 베타 · 이 기기만' && P.launch?.text === '출시 후 1명 결제 · 최대 10명' && Math.abs((P.now?.top ?? 0) - (P.launch?.top ?? 99)) <= 2 &&
          /* v23.150 ① 계약 갱신 — 무료 한도 기준 줄은 접이식 상세 안, 문구는 '위 표' 로. */
          P.freeNote?.inDetails === true && /이 기기 기준/.test(basisText) && /위 표/.test(basisText) && !/2회|3장|30장/.test(basisText) && P.basis?.fs === 12 &&
          P.nowRow && !P.launchRow && /rgba\(0, 0, 0, 0\)/.test(P.nowRow.bg ?? '') &&
          (P.baseline?.h ?? 99) <= 24 && P.money === 1 && P.betaVisible === 1 &&
          (w === 360 || (P.glanceBottom ?? 9999) <= (P.ctaWrapTop ?? 0) - 20) && (P.scrollW ?? 999) <= w,
        P.cta ? `cta "${P.cta.text}" · chip "${P.chip?.text}" · note "${P.betaNote?.text}" · basis "${basisText.slice(0, 46)}" fs=${P.basis?.fs} inUnlocks=${P.freeNote?.inUnlocks} · rowBg now=${P.nowRow?.bg} launch=${P.launchRow?.bg} · baseline h=${P.baseline?.h} · money=${P.money} beta=${P.betaVisible} · glanceBottom ${P.glanceBottom} ≤ CTA ${P.ctaWrapTop} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      if (w === 390) await shot(p, '02-paywall-390');
      if (w === 360) await shot(p, '02b-paywall-360');
    }
    await ctx.close();
  }

  /* ③ 14 날씨 재시도 실패 — 주황 줄 한 줄(중복 0) + 상단 토스트 (390) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.route('**/api.open-meteo.com/**', async (route) => {
      await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
    });
    await enterGuest(p);
    await createEmptyPlan(p);
    await p.waitForTimeout(700);
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1700);
    for (let i = 0; i < 16; i += 1) {
      if (await p.getByTestId('checklist-weather-fallback').count()) break;
      await p.waitForTimeout(300);
    }
    const retryBtn = p.getByTestId('checklist-weather-retry');
    if (await retryBtn.count()) await retryBtn.click().catch(() => undefined);
    await p.waitForTimeout(2200);
    const W = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      return { fb: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')), inline: one('checklist-weather-retry-result'), toast: one('toast'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "③-1 390px — 14 날씨 재시도 실패: 폴백 아래 주황 줄은 '잠시 뒤 다시 시도해 주세요.' 한 줄(12px · '다시 시도했지만…' 중복 0) · 상단 토스트 '다시 시도했지만 아직 못 불러왔어요' 유지 · 넘침 0",
      W.fb === true && W.inline?.text === '잠시 뒤 다시 시도해 주세요.' && W.inline?.fs === 12 && !/다시 시도했지만/.test(W.inline?.text ?? '') && W.inline?.h <= 20 &&
        /다시 시도했지만 아직 못 불러왔어요/.test(W.toast?.text ?? '') && (W.toast?.top ?? 9999) <= 160 && (W.scrollW ?? 999) <= 390,
      W.inline ? `inline "${W.inline?.text}" fs=${W.inline?.fs} h=${W.inline?.h} ${W.inline?.color} · toast "${W.toast?.text}" top=${W.toast?.top} · scrollW=${W.scrollW}` : '인라인 안내 없음',
    );
    await shot(p, '03-weather-retry-390');
    await ctx.close();
  }

  /* ④ 06b 로그인 직후 마이 — 3단계 체크리스트 + 기존 한 줄 (390) */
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
    const readSteps = () => p.evaluate(() => {
      const ol = document.querySelector('[data-testid="me-login-restore-steps"]');
      const hint = document.querySelector('[data-testid="me-login-restore-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const old = document.querySelector('[data-testid="me-guest-restore-hint"]');
      if (!ol) return { steps: null, hint: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null, inCard: false, old: Boolean(old), scrollW: document.documentElement.scrollWidth };
      const lis = [...ol.querySelectorAll('li')].map((li) => ({ step: li.getAttribute('data-step'), done: li.getAttribute('data-done'), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(li).fontSize) }));
      const r = ol.getBoundingClientRect();
      return { steps: { tag: ol.tagName, lis, top: Math.round(r.top), h: Math.round(r.height) }, hint: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null, hintFs: hint ? parseFloat(getComputedStyle(hint).fontSize) : null, inCard: Boolean(card && card.contains(ol)), old: Boolean(old), scrollW: document.documentElement.scrollWidth };
    });
    const on = await readSteps();
    const lis = on.steps?.lis ?? [];
    record(
      "④-1 390px — 06b 로그인 직후 마이: 백업·복원 카드 안 3단계 체크리스트(ol · ① 백업 파일 저장 · ② 로그인(완료) · ③ 백업 파일에서 복원) · 중복 한 줄(me-login-restore-hint) 0 · 기존 me-guest-restore-hint 0 · 넘침 0",
      on.steps?.tag === 'OL' && lis.length === 3 && lis[0]?.step === '1' && /백업 파일 저장/.test(lis[0]?.text ?? '') && lis[1]?.step === '2' && lis[1]?.done === '1' && /로그인/.test(lis[1]?.text ?? '') && /완료/.test(lis[1]?.text ?? '') &&
        lis[2]?.step === '3' && /백업 파일에서 복원/.test(lis[2]?.text ?? '') && lis.every((li) => li.fs === 12 && li.h > 0) && on.inCard === true && on.old === false &&
        on.hint === null && (on.scrollW ?? 999) <= 390,
      on.steps ? `ol top=${on.steps.top} h=${on.steps.h} · steps [${lis.map((l) => `${l.step}:${l.text.slice(0, 24)}${l.done ? '(done)' : ''}`).join(' | ')}] · hint "${on.hint}" · inCard=${on.inCard} old=${on.old} · scrollW=${on.scrollW}` : '체크리스트 없음',
    );
    await shot(p, '04-me-login-steps-390');
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.guestImport.v1'); localStorage.removeItem('moaplan.guestRestorePrompt.v1'); } catch { /* ignore */ } });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1200); }
    const off = await readSteps();
    record('④-2 390px — 전환 기록을 지우면 3단계 체크리스트가 사라진다', off.steps === null && off.hint === null && (off.scrollW ?? 999) <= 390, `steps=${Boolean(off.steps)} hint=${Boolean(off.hint)}`);
    await ctx.close();
  }

  /* ⑤ 장소 카드 데이터 출처 한 줄 + 장소 상세 시트 출처 줄 (390) */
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
    const srcRead = await p.evaluate(() => {
      const item = document.querySelector('[data-item-id]');
      const src = item?.querySelector('[data-testid="item-data-source"]');
      if (!src) return null;
      const r = src.getBoundingClientRect();
      const cs = getComputedStyle(src);
      const itemR = item.getBoundingClientRect();
      return { text: (src.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), itemH: Math.round(itemR.height), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑤-1 390px — 해외 장소 카드 출처 줄(v23.146 ①): 'OSM · 구글맵에서 열기' 링크만 12px 한 줄 · 방어 문구 0(맨 위 timeline-data-note 한 곳) · 넘침 0",
      Boolean(srcRead) && srcRead?.text === 'OSM · 구글맵에서 열기' && !/평점 없음|직선거리 추정/.test(srcRead?.text ?? '') && srcRead?.fs === 12 && (srcRead?.scrollW ?? 999) <= 390,
      srcRead ? `"${srcRead.text}" fs=${srcRead.fs} h=${srcRead.h} itemH=${srcRead.itemH} · scrollW=${srcRead.scrollW}` : '출처 줄 없음',
    );
    await shot(p, '05-item-data-source-390');
    /* 장소 상세(수정 시트)에도 같은 출처 줄 */
    const editBtn = p.getByTestId('item-edit').first();
    if (await editBtn.count()) await editBtn.click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const placeSrc = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="place-data-source"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑤-2 390px — 장소 상세 시트에도 데이터 출처 한 줄(place-data-source · 12px · 같은 문구) · 넘침 0",
      Boolean(placeSrc) && /OSM ·/.test(placeSrc?.text ?? '') && /평점 없음/.test(placeSrc?.text ?? '') && /구글맵에서 열기/.test(placeSrc?.text ?? '') && /직선거리 추정/.test(placeSrc?.text ?? '') && placeSrc?.fs === 12 && (placeSrc?.scrollW ?? 999) <= 390,
      placeSrc ? `"${placeSrc.text}" fs=${placeSrc.fs} h=${placeSrc.h} · scrollW=${placeSrc.scrollW}` : '상세 출처 줄 없음',
    );
    if (placeSrc) await shot(p, '05b-place-data-source-390');
    await ctx.close();
  }

  /* ⑧ 버전 */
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
    record(`⑧ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑨ pageerror */
  record('⑨ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
