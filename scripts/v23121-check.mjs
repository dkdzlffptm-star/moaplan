/**
 * v23.123 화면 검증 (데모, 390×844 · 360×800) — v23.120 3자 평가(평균 8.2) 후보 6건의 실제 화면.
 *   ① 05h 상단 토글 여백 정리 — 회색 점 제거 · 좌우 여백(px-1.5) · 비행기↔스위치 4px · '상태만' 대비(ink-mute) · 목적지 ≥ 240(390) · 넘침 0 (v23.123 ①)
 *   ② '위치 공유' 토글을 처음 켤 때 1회 '상태만' 안내 토스트 · 꺼는 동작 0 · 다시 켜면 0 (v23.123 ⑤)
 *   ③ 05-paywall CTA 바로 아래 '실제 결제 없음 — 30일 뒤 자동으로 무료 플랜으로 돌아가요' 한 줄(12px · 1줄) · 기존 칩·고지·금액 1곳·베타 1곳 유지 · 대화상자 ≤ 743 (v23.123 ②)
 *   ④ 05-guest-save-sheet 상단 진행 알약('계정으로 옮기기 1/2 — 백업 저장') + 완료 조건 한 줄('홈에 새 일정이 보여요') · h ≤ 743 · 스크롤 0 (v23.123 ⑥)
 *   ⑤ 06b-guest-restore-prompt 상단 진행 알약('계정으로 옮기기 2/2 — 복원') · dlg h ≤ 640 · 기존 단계·안내 유지 (v23.123 ⑥)
 *   ⑥ 버전 0.8.123 (v23.123) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23121
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23121');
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
  /* ① 05h 상단 토글 여백 + ② 첫 사용 1회 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), right: Math.round(r.right), left: Math.round(r.left) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('svg');
        const sw = lbl?.querySelector('[role="switch"]');
        const pr = plane?.getBoundingClientRect();
        const sr = sw?.getBoundingClientRect();
        const gr = group?.getBoundingClientRect();
        const lr = live?.getBoundingClientRect();
        const tr = st?.getBoundingClientRect();
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          live: box(live), group: box(group),
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), color: getComputedStyle(st).color, ...box(st) } : null,
          liveKids: live ? live.children.length : 0,
          dot: live ? [...live.querySelectorAll('span')].filter((s) => { const r = s.getBoundingClientRect(); return r.width <= 8 && r.height <= 8 && r.width > 0 && Math.round(r.width) === Math.round(r.height) && getComputedStyle(s).borderRadius === '9999px'; }).length : null,
          stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,
          planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,
          groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05h 상단 토글 여백 정리(v23.123 ①) — 회색 점 제거(kids 1 · dot 0) · 좌우 여백 ≥ 5px · 비행기↔스위치 4px · '상태만' 12px ink-soft(rgb(78, 89, 104)) · 토글 h ≥ 32 · 폭 ≤ 57 · 목적지 ≥ 240(390) · title·aria 유지 · 넘침 0`,
        Boolean(H.live && H.state && H.dest) && H.state?.text === '상태만' && H.state?.fs === 12 && H.state?.color === 'rgb(78, 89, 104)' && H.dot === 0 && H.liveKids === 1 &&
          /^위치 공유\s*상태만$/.test(H.text ?? '') && /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') &&
          (H.live?.h ?? 0) >= 32 && (H.live?.w ?? 99) <= 57 && (H.stateLeftGap ?? 0) >= 5 && (H.planeToSwitch ?? 0) >= 4 && (H.groupRightPad ?? 0) >= 4 &&
          (w !== 390 || ((H.dest?.w ?? 0) >= 240 && (H.live?.right ?? 9999) <= 376)) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h}@${H.live?.left}~${H.live?.right} · kids=${H.liveKids} dot=${H.dot} · state "${H.state?.text}" ${H.state?.fs}px ${H.state?.color} gap ${H.stateLeftGap} · plane↔switch ${H.planeToSwitch} · rightPad ${H.groupRightPad} · dest=${H.dest?.w} · scrollW=${H.scrollW}`,
      );
      if (w === 390) await shot(p, '01-toggle-spacing-390');
      if (w === 360) await shot(p, '01b-toggle-spacing-360');
    }
    /* ② 토글을 처음 켤 때 1회 안내 — 끄기는 조용, 첫 켜기에 토스트 1회, 다시 켜면 0 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.liveStatusNote.v1'); } catch { /* ignore */ } });
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(700);
    const off = await p.evaluate(() => ({ toast: document.querySelector('[data-testid="toast"]')?.innerText?.trim() ?? null, flag: localStorage.getItem('moaplan.liveStatusNote.v1'), pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed') }));
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(800);
    const on = await p.evaluate(() => ({ toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() || null, flag: localStorage.getItem('moaplan.liveStatusNote.v1'), pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed'), toasts: document.querySelectorAll('[data-testid="toast"]').length }));
    await shot(p, '02-toggle-first-notice-390');
    for (let i = 0; i < 20; i += 1) {
      if (await p.evaluate(() => !document.querySelector('[data-testid="toast"]'))) break;
      await p.waitForTimeout(400);
    }
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(500);
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(800);
    const again = await p.evaluate(() => ({ toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() || null, pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed') }));
    record(
      "② '위치 공유' 토글 첫 사용 1회 안내(v23.123 ⑤) — 끄기는 토스트 0 · 처음 켜면 토스트 1개 '상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.' · 기기 기억 moaplan.liveStatusNote.v1=done · 다시 켜면 토스트 0",
      off.pressed === 'false' && off.toast === null && off.flag === null && on.pressed === 'true' && on.toasts === 1 && on.flag === 'done' && /^상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요\.$/.test(on.toast ?? '') && again.pressed === 'true' && again.toast === null,
      `끄기 toast=${off.toast ? '있음' : '없음'} flag=${off.flag} → 켜기 toast="${on.toast}" toasts=${on.toasts} flag=${on.flag} → 다시 켜기 toast=${again.toast ? '있음' : '없음'}`,
    );
    await ctx.close();
  }

  /* ③ 05-paywall CTA 바로 아래 '실제 결제 없음 — 30일 뒤 …' 한 줄 */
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
      await p.waitForTimeout(350);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const dlg = document.querySelector('[role="dialog"]');
        let beta = null;
        if (dlg) { const clone = dlg.cloneNode(true); clone.querySelectorAll('details').forEach((d) => d.remove()); beta = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length; }
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, rTop: dlg ? Math.round(dlg.getBoundingClientRect().top) : null, rBottom: dlg ? Math.round(dlg.getBoundingClientRect().bottom) : null,
          nopay: box('pro-cta-nopay'), cta: box('pro-trial-start'), row: box('pro-cta-note-row'), chip: box('pro-cta-beta-chip'), note: box('pro-beta-note'), after: box('pro-cta-after'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'),
          example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'), glance: box('pro-compare-glance'), terms: box('pro-terms-accordion'),
          ctaWrapT: (() => { const c = dlg?.querySelector('.sticky'); return c ? Math.round(c.getBoundingClientRect().top) : null; })(),
          nopayPhrase: (txt.match(/실제 결제 없음/g) ?? []).length, chipPhrase: (txt.match(/실결제 없음/g) ?? []).length,
          beta, money: (txt.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
        };
      });
      record(
        `③-${w} 05-paywall CTA 고지 통합(v23.123 ②) — 녹색 pro-cta-nopay 0 · 노란 상자 안 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요(12px bold · h ≤ 20 한 줄 · 녹색) · CTA 아래 4~12px · 금액 1곳·베타 1곳 · 대화상자 ≤ 743 · 넘침 0`,
        Boolean(P.cta && P.row && P.chip && P.note && P.after && P.glance) && P.nopay === null &&
          P.chip?.text === '실결제 없음' && P.note?.text === '누르면 바로 켜져요' && P.after?.text === '30일 뒤 자동으로 무료 플랜으로 돌아가요' && P.after?.fs === 12 && P.after?.weight === '700' && (P.after?.h ?? 99) <= 20 && /rgb\(11, 107, 79\)/.test(P.after?.color ?? '') &&
          (P.row?.t ?? 0) >= (P.cta?.b ?? 9999) - 1 && (P.row?.t ?? 9999) - (P.cta?.b ?? 0) <= 12 && (P.row?.h ?? 99) <= 50 &&
          P.nopayPhrase === 0 && P.chipPhrase === 1 && P.money === 1 && P.beta === 1 &&
          (P.example?.h ?? 99) <= 52 && (P.free?.h ?? 0) === (P.paid?.h ?? -1) && (P.glance?.b ?? 9999) <= (P.ctaWrapT ?? 0) - 20 &&
          (P.dlgH ?? 9999) <= 743 && (P.rBottom ?? 9999) <= (P.vh ?? 844) && (P.scrollW ?? 999) <= w,
        `row h=${P.row?.h} @${P.row?.t} · cta b=${P.cta?.b} · chip "${P.chip?.text}" · note "${P.note?.text}" · after "${P.after?.text}" ${P.after?.fs}px w${P.after?.weight} ${P.after?.color} h=${P.after?.h} · nopayPhrase=${P.nopayPhrase} chipPhrase=${P.chipPhrase} · money=${P.money} beta=${P.beta} · example h=${P.example?.h} (${P.free?.h}/${P.paid?.h}) · glance b=${P.glance?.b} ≤ ctaWrap ${P.ctaWrapT}−20 · dlgH=${P.dlgH} bottom=${P.rBottom} · scrollW=${P.scrollW}`,
      );
      if (w === 390) await shot(p, '03-paywall-cta-nopay-390');
      if (w === 360) await shot(p, '03b-paywall-cta-nopay-360');
    }
    await ctx.close();
  }

  /* ④ 05-guest-save-sheet 진행 알약 + 완료 조건 */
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
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, right: Math.round(r.right) }; };
        const prog = document.querySelector('[data-testid="guest-sheet-progress"]');
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          progress: prog ? { text: (prog.innerText ?? '').replace(/\s+/g, ' ').trim(), step: prog.getAttribute('data-progress'), h: Math.round(prog.getBoundingClientRect().height), t: Math.round(prog.getBoundingClientRect().top), b: Math.round(prog.getBoundingClientRect().bottom), fs: parseFloat(getComputedStyle(prog).fontSize) } : null,
          headline: (document.querySelector('[role="dialog"] h2')?.innerText ?? '').trim(),
          finish: one('guest-sheet-finish'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), steps: one('guest-sheet-steps'), path: one('guest-sheet-backup-path'), help: one('guest-sheet-path-help'), backup: one('guest-sheet-backup'),
          count12: ((dlg?.innerText ?? '').match(/1\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `④-${w} 05-guest-save-sheet 한 화면 진행 상태(v23.123 ⑥) — 제목 아래 진행 알약 '계정으로 옮기기 1/2 — 백업 저장'(data-progress=1 · 12px · 제목 바로 아래·요약보다 위) · 완료 조건 '복원을 마치면 홈에 새 일정이 보여요 — 그게 계정으로 다 옮겨진 거예요.'(12px brand-700 · 다음 할 일 위) · 시트 h ≤ 743 · 스크롤 0 · 넘침 0`,
        Boolean(S.progress && S.finish && S.note && S.next && S.steps && S.path && S.help && S.backup) && S.progress?.text === '계정으로 옮기기 1/2 — 백업 저장' && S.progress?.step === '1' && S.progress?.fs === 12 &&
          (S.progress?.t ?? 9999) > (S.headline ? 0 : 9999) && (S.progress?.b ?? 9999) <= (S.note?.t ?? 0) &&
          /^복원을 마치면 홈에 새 일정이 보여요 — 그게 계정으로 다 옮겨진 거예요\.$/.test(S.finish?.text ?? '') && S.finish?.fs === 12 && S.finish?.color === 'rgb(22, 85, 186)' &&
          (S.finish?.t ?? 0) >= (S.note?.b ?? 9999) - 1 && (S.next?.t ?? 0) >= (S.finish?.b ?? 9999) - 1 && (S.path?.t ?? 0) >= (S.next?.b ?? 9999) - 1 && (S.help?.t ?? 0) >= (S.path?.b ?? 9999) - 1 && (S.backup?.t ?? 0) >= (S.help?.b ?? 9999) - 1 &&
          S.count12 === 3 && (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        `h=${S.h} scroll=${S.scrollH}/${S.clientH} · progress "${S.progress?.text}" step=${S.progress?.step} ${S.progress?.fs}px @${S.progress?.t}~${S.progress?.b} · finish "${S.finish?.text}" h=${S.finish?.h} ${S.finish?.color} @${S.finish?.t} · next @${S.next?.t} · path @${S.path?.t} · help @${S.help?.t} · backup @${S.backup?.t} · 1/2×${S.count12} · scrollW=${S.scrollW}`,
      );
      if (w === 390) await shot(p, '04-guest-sheet-progress-390');
      if (w === 360) await shot(p, '04b-guest-sheet-progress-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 06b-guest-restore-prompt 진행 알약 */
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const G = await p.evaluate(() => {
        const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
        const dlg = prompt?.closest('[role="dialog"]');
        if (!prompt) return null;
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, progress: one('guest-restore-progress'), body: one('guest-restore-body'), steps: one('guest-restore-steps'), check: one('guest-restore-check'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑤-${w} 06b-guest-restore-prompt 진행 상태(v23.123 ⑥) — 제목 아래 알약 '계정으로 옮기기 2/2 — 복원'(12px · 본문보다 위) · 기존 단계 칩(1/2 백업 저장 완료 → 2/2 복원 남음)·확인·안내 유지 · 대화상자 ≤ 640 · 넘침 0`,
        Boolean(G && G.progress && G.body && G.steps && G.check && G.howto && G.go) && G.progress?.text === '계정으로 옮기기 2/2 — 복원' && G.progress?.fs === 12 && (G.progress?.b ?? 9999) <= (G.body?.t ?? 0) &&
          /1\/2 백업 저장 완료 → 2\/2 복원 남음/.test(G.steps?.text ?? '') && /홈에 새 일정이 보이면 완료예요/.test(G.check?.text ?? '') && (G.go?.t ?? 0) >= (G.howto?.b ?? 9999) - 1 &&
          (G.dlgH ?? 9999) <= 640 && (G.scrollW ?? 999) <= w,
        `dlgH=${G.dlgH} · progress "${G.progress?.text}" ${G.progress?.fs}px @${G.progress?.t}~${G.progress?.b} · body @${G.body?.t} · steps "${G.steps?.text}" · howto @${G.howto?.t}~${G.howto?.b} · go @${G.go?.t} · scrollW=${G.scrollW}`,
      );
      if (w === 390) await shot(p, '05-restore-prompt-progress-390');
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
console.log(`\n==== v23.123 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
