/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.122 3자 평가(평균 8.0) 후보 6건의 실제 화면.
 *   ① 05h 두 줄 라벨 위계 — '위치 공유' 12px bold + '상태만' 12px semibold · 토글 ≤ 57 · 목적지 ≥ 240(390) · 여백 회수(px-0.5·gap-0.5·pl-0.5) · 넘침 0 (v23.126 ⑤)
 *   ② 05-paywall CTA 고지 통합 — 녹색 pro-cta-nopay 0 · 노란 상자 한 곳에 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요 · '결제 없음' 1곳 · 금액 1곳 · 베타 1곳 · 대화상자 ≤ 743 (v23.126 ②)
 *   ③ 로그인 화면 게스트 백업 한 줄 — moaplan.guestImport.v1 있으면 login-guest-backup-note · 없으면 0 · 12px brand-700 · 한 줄 · 넘침 0 (v23.126 ④)
 *   ④ 마이 패스 카드 결제 상태 문구 통일 — 실결제 없음 + me-pro-beta-note · Google Play 구독 링크 0 (유지)
 *   ⑤ AI 무료 한도 도달 — ai-limit-beta '베타 · 실결제 없음 · 30일 체험' 12px 병기 (유지)
 *   ⑥ '상태만' 첫 토스트가 하단 액션 바('+ 장소 추가'·메모)를 덮지 않는다 — 바 위 16px(토스트 bottom 146px) · 겹침 0 (v23.126 ①)
 *   ⑦ 버전 0.8.126 (v23.126) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23124
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23124');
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
  /* ① 05h 두 줄 라벨 위계 (위치 공유 12px bold + 상태만 12px semibold) */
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
        const lbl = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lab = group?.querySelector('label');
        const plane = lab?.querySelector('svg');
        const sw = lab?.querySelector('[role="switch"]');
        const pr = plane?.getBoundingClientRect();
        const sr = sw?.getBoundingClientRect();
        const gr = group?.getBoundingClientRect();
        const lr = live?.getBoundingClientRect();
        const tr = st?.getBoundingClientRect();
        const lbr = lbl?.getBoundingClientRect();
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          live: box(live), group: box(group),
          label: lbl ? { text: (lbl.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(lbl).fontSize), lh: getComputedStyle(lbl).lineHeight, weight: getComputedStyle(lbl).fontWeight, w: Math.round(lbr.width) } : null,
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), lh: getComputedStyle(st).lineHeight, weight: getComputedStyle(st).fontWeight, color: getComputedStyle(st).color, w: Math.round(tr.width) } : null,
          liveKids: live ? live.children.length : 0,
          stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,
          planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,
          groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05h 두 줄 라벨 위계(v23.126 ⑤) — '위치 공유' 12px bold(700) · '상태만' 12px semibold(600) 행간 13px ink-soft · 토글 ≤ 57 · h ≥ 32 · 목적지 ≥ 240(390) · 여백 px-1.5 · 비행기↔스위치 4px · title·aria 유지 · 넘침 0`,
        Boolean(H.live && H.state && H.label && H.dest) && H.label?.text === '위치 공유' && H.label?.fs === 12 && H.label?.weight === '700' && H.label?.lh === '13px' &&
          H.state?.text === '상태만' && H.state?.fs === 12 && H.state?.lh === '13px' && H.state?.weight === '600' && (H.pressed === 'true' ? H.state?.color === 'rgb(255, 255, 255)' : H.state?.color === 'rgb(78, 89, 104)') && H.liveKids === 1 &&
          /^위치 공유\s*상태만$/.test(H.text ?? '') && /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') &&
          (H.live?.h ?? 0) >= 32 && (H.live?.w ?? 99) <= 57 && (H.stateLeftGap ?? 0) >= 5 && (H.planeToSwitch ?? 0) >= 4 && (H.groupRightPad ?? 0) >= 4 &&
          (w !== 390 || ((H.dest?.w ?? 0) >= 240 && (H.live?.right ?? 9999) <= 376)) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h}@${H.live?.left}~${H.live?.right} · label "${H.label?.text}" ${H.label?.fs}px w${H.label?.weight} w=${H.label?.w} · state "${H.state?.text}" ${H.state?.fs}px w${H.state?.weight} ${H.state?.color} · dest=${H.dest?.w} · scrollW=${H.scrollW}`,
      );
      if (w === 390) await shot(p, '01-toggle-hierarchy-390');
      if (w === 360) await shot(p, '01b-toggle-hierarchy-360');
    }
    await ctx.close();
  }

  /* ② 05-paywall CTA 고지 통합 */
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
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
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
        `②-${w} 05-paywall CTA 고지 통합(v23.126 ②) — 녹색 pro-cta-nopay 0 · 노란 상자(pro-cta-note-row) 안 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요(12px bold rgb(11,107,79) · 한 줄 h ≤ 20) · '결제 없음' 1곳 · 금액 1곳 · 베타 1곳 · 대화상자 ≤ 743 · 넘침 0`,
        Boolean(P.cta && P.row && P.chip && P.note && P.after && P.glance) && P.nopay === null &&
          P.chip?.text === '실결제 없음' && P.note?.text === '누르면 바로 켜져요' && P.after?.text === '30일 뒤 자동으로 무료 플랜으로 돌아가요' &&
          P.after?.fs === 12 && P.after?.weight === '700' && /rgb\(11, 107, 79\)/.test(P.after?.color ?? '') && (P.after?.h ?? 99) <= 20 &&
          (P.row?.t ?? 0) >= (P.cta?.b ?? 9999) - 1 && (P.row?.t ?? 9999) - (P.cta?.b ?? 0) <= 12 && (P.row?.h ?? 99) <= 50 && (P.note?.t ?? 0) === (P.chip?.t ?? -1) &&
          P.nopayPhrase === 0 && P.chipPhrase === 1 && P.money === 1 && P.beta === 1 &&
          (P.example?.h ?? 99) <= 52 && (P.free?.h ?? 0) === (P.paid?.h ?? -1) && (P.glance?.b ?? 9999) <= (P.ctaWrapT ?? 0) - 20 &&
          (P.dlgH ?? 9999) <= 743 && (P.rBottom ?? 9999) <= (P.vh ?? 844) && (P.scrollW ?? 999) <= w,
        `row "${P.row?.text}" h=${P.row?.h} @${P.row?.t} · cta b=${P.cta?.b} · chip "${P.chip?.text}" · note "${P.note?.text}" · after "${P.after?.text}" ${P.after?.fs}px w${P.after?.weight} ${P.after?.color} h=${P.after?.h} · nopay=${P.nopayPhrase} chipPhrase=${P.chipPhrase} money=${P.money} beta=${P.beta} · example h=${P.example?.h} · glance b=${P.glance?.b} ≤ ${P.ctaWrapT}−20 · dlgH=${P.dlgH} bottom=${P.rBottom} · scrollW=${P.scrollW}`,
      );
      if (w === 390) await shot(p, '03-paywall-cta-merged-390');
      if (w === 360) await shot(p, '03b-paywall-cta-merged-360');
    }
    await ctx.close();
  }

  /* ③ 로그인 화면 게스트 백업 한 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.addInitScript(() => { try { localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'u_probe_guest', at: Date.now() })); } catch { /* ignore */ } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const L = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="login-guest-backup-note"]');
        const cta = document.querySelector('[data-testid="login-guest-backup-note"]')?.nextElementSibling;
        if (!el) return null;
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const cr = cta?.getBoundingClientRect();
        const lh = parseFloat(cs.lineHeight) || 18;
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor, h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), lines: Math.round(r.height / lh), role: el.getAttribute('role'), nextTop: cr ? Math.round(cr.top) : null, bottom: Math.round(r.bottom), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 로그인 화면 게스트 백업 한 줄(v23.126 ④) — moaplan.guestImport.v1 있으면 login-guest-backup-note '게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원' 12px semibold brand-700 · 두 줄 이내 · role=note · 로그인 버튼 위 · 넘침 0`,
        Boolean(L) && L?.text === '게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원' && L?.fs === 12 && L?.weight === '600' && (L?.lines ?? 99) <= 2 && L?.role === 'note' && (L?.h ?? 99) <= 44 &&
          (L?.l ?? 0) >= 16 && (L?.r ?? 9999) <= w - 16 && (L?.bottom ?? 9999) <= (L?.nextTop ?? 0) + 1 && (L?.scrollW ?? 999) <= w,
        `note "${L?.text}" ${L?.fs}px w${L?.weight} ${L?.color} bg=${L?.bg} h=${L?.h} lines=${L?.lines} (${L?.l}~${L?.r}) ≤ 버튼 top ${L?.nextTop} · role=${L?.role} · scrollW=${L?.scrollW}`,
      );
      if (w === 390) await shot(p, '04-login-guest-backup-note-390');
      if (w === 360) await shot(p, '04b-login-guest-backup-note-360');
    }
    await ctx.close();
    /* 대조군 — 게스트 기록이 없으면 안내 0 */
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx2.addInitScript(initScript);
    const p2 = await ctx2.newPage();
    await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p2.waitForTimeout(1200);
    const none = await p2.evaluate(() => document.querySelector('[data-testid="login-guest-backup-note"]') === null);
    record('③-c 게스트 기록 없는 첫 방문에는 로그인 백업 안내 0(v23.126 ④)', none === true, `login-guest-backup-note=${none ? '없음' : '있음'}`);
    await ctx2.close();
  }

  /* ④⑤ 체험 켜기 → 마이 패스 카드 문구 + AI 한도 도달 베타 줄(유지) */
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
    await p.getByTestId('pro-trial-start').click().catch(() => undefined);
    await p.waitForTimeout(1100);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const P = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), r: Math.round(r.right), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color }; };
        const card = document.querySelector('[data-testid="me-pro-status"]');
        return {
          status: one('me-pro-status'), betaNote: one('me-pro-beta-note'),
          statusText: (card?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          playLinks: [...document.querySelectorAll('a[href*="play.google.com/store/account/subscriptions"]')].length,
          playText: /Google Play 구독 관리/.test(document.body.innerText),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `④-${w} 마이 패스 카드 결제 상태 문구 통일(v23.126 ⑤) — '실결제 없음' + me-pro-beta-note '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요'(12px semibold ink-soft) · Google Play 구독 링크 0 · 넘침 0`,
        Boolean(P.status && P.betaNote) && /실결제 없음/.test(P.statusText ?? '') && !/· 결제 없음/.test(P.statusText ?? '') &&
          P.betaNote?.text === '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요' && P.betaNote?.fs === 12 && P.betaNote?.weight === '600' && /78, 89, 104/.test(P.betaNote?.color ?? '') &&
          P.playLinks === 0 && P.playText === false && (P.betaNote?.r ?? 9999) <= w && (P.scrollW ?? 999) <= w,
        P.status ? `status "${P.statusText.slice(0, 44)}…" · betaNote "${P.betaNote?.text}" ${P.betaNote?.fs}px w${P.betaNote?.weight} ${P.betaNote?.color} · playLinks=${P.playLinks} playText=${P.playText} · scrollW=${P.scrollW}` : '패스 상태 카드 없음',
      );
      if (w === 390) await shot(p, '04-me-pro-beta-note-390');
    }
    await ctx.close();
  }

  /* ⑤ AI 무료 한도 도달 — ai-limit-beta (체험 전 게스트 상태에서 따로) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { try { localStorage.setItem('moaplan.free.ai.v1.u_demo_moa', '2'); } catch { /* ignore */ } });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    await p.getByTestId('plan-tools').click().catch(() => undefined);
    await p.waitForTimeout(800);
    await p.getByTestId('more-ai-fill').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const A = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="ai-limit-reached"]');
      const beta = document.querySelector('[data-testid="ai-limit-beta"]');
      if (!el) return null;
      const b = beta?.getBoundingClientRect();
      const cs = beta ? getComputedStyle(beta) : null;
      return { reached: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), beta: beta ? (beta.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fs: cs ? parseFloat(cs.fontSize) : null, weight: cs?.fontWeight ?? null, inReached: beta ? el.contains(beta) : false, right: b ? Math.round(b.right) : null, scrollW: document.documentElement.scrollWidth };
    });
    record(
      '⑤ AI 무료 한도 도달 베타 줄(v23.126 ⑤) — ai-limit-reached 안 ai-limit-beta "베타 · 실결제 없음 · 30일 체험" 12px bold · 영수증 한도 도달(receipt-limit-beta)과 같은 문구 · 넘침 0',
      Boolean(A) && /무료 AI 코스 2회를 다 썼어요\. 팀 패스를 켜면/.test(A?.reached ?? '') && A?.beta === '베타 · 실결제 없음 · 30일 체험' && A?.fs === 12 && A?.weight === '700' && A?.inReached === true && (A?.right ?? 9999) <= 390 && (A?.scrollW ?? 999) <= 390,
      A ? `"${A.beta}" ${A.fs}px w${A.weight} inReached=${A.inReached} right=${A.right} · scrollW=${A.scrollW}` : 'ai-limit-reached 없음',
    );
    await shot(p, '05-ai-limit-beta-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑥ '상태만' 첫 토스트 lift — 하단 액션 바 위 16px */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.liveStatusNote.v1'); localStorage.removeItem('moaplan.liveHint.v1'); } catch { /* ignore */ } });
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    /* 액션 바가 화면 아래에 닿도록 타임라인 아래로 스크롤한다. */
    await p.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); });
    await p.waitForTimeout(600);
    /* 처음 상태(solo 기본 = 꺼짐/켜짐)와 무관하게 '켜는 클릭'에서 토스트가 뜬다 — 꺼져 있으면 한 번 더 누른다. */
    await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(350);
    if ((await p.getByTestId('plan-live-toggle').first().getAttribute('aria-pressed').catch(() => null)) !== 'true') {
      await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(650);
    }
    const T = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="toast"]');
      const bar = document.querySelector('.timeline-action-bar');
      const wrap = t?.parentElement;
      const r = t?.getBoundingClientRect(); const b = bar?.getBoundingClientRect();
      return {
        toast: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) } : null,
        text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim() || null,
        place: t?.getAttribute('data-placement') ?? null, wrapBottom: wrap ? getComputedStyle(wrap).bottom : null,
        bar: b ? { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) } : null,
        gap: r && b ? Math.round(b.top - r.bottom) : null,
        overlap: r && b ? Math.round(Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)) : null,
      };
    });
    record(
      "⑥ 390 '상태만' 첫 토스트 lift(v23.126 ①) — 하단 액션 바('+ 장소 추가'·메모) 윗변 바로 위 16px(누르는 순간의 바 위치로 lift 계산 · calc 88+lift) · 겹침 0 · 문구 유지 · data-placement=bottom",
      Boolean(T.toast && T.bar) && /^상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요\.$/.test(T.text ?? '') && T.place === 'bottom' &&
        (T.overlap ?? 9) <= 0 && (T.gap ?? 0) >= 14 && (T.gap ?? 0) <= 18 && (T.toast?.bottom ?? 9999) <= (T.bar?.top ?? 0),
      `toast "${T.text}" ${T.toast?.top}~${T.toast?.bottom} h=${T.toast?.h} · bar ${T.bar?.top}~${T.bar?.bottom} h=${T.bar?.h} · gap=${T.gap} · overlap=${T.overlap} · wrapBottom=${T.wrapBottom}`,
    );
    await shot(p, '02-live-status-toast-lifted-390');
    await ctx.close();
  }


  /* ⑨ 지도 폴백 한계 근접 배치 — 폴백 상자 안 '이동시간은 추정' 칩 (v23.126 ③) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openPlanMap(p, /성수동/);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      /* 배지 줄이 바뀌지 않게 접힌 상태(기본)로 둔다 */
      if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="map-meta-body"]')))) {
        await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
      const E = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, ws: cs.whiteSpace, sw: el.scrollWidth, cw: el.clientWidth }; };
        const block = document.querySelector('[data-testid="map-fallback-block"]');
        return {
          active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
          est: one('map-fallback-estimate'), block: one('map-fallback-block'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
          inBlock: Boolean(block && block.querySelector('[data-testid="map-fallback-estimate"]')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `⑨-${w} 지도 폴백 한계 근접 배치(v23.126 ③) — 폴백 상자 안 '이동시간은 추정' 칩(12px bold ink-soft · whitespace-nowrap · 잘림 0)이 지도 안내 토글·출처 배지와 같은 줄 · 상자 h ≤ 32 · 넘침 0`,
        E.active === 'basic' && Boolean(E.est && E.block && E.toggle && E.source) && E.inBlock === true && E.est?.text === '이동시간은 추정' && E.est?.fs === 12 && E.est?.weight === '700' && /78, 89, 104/.test(E.est?.color ?? '') &&
          E.est?.ws === 'nowrap' && (E.est?.sw ?? 999) <= (E.est?.cw ?? 0) + 1 && (E.block?.h ?? 999) <= 32 && (E.est?.r ?? 9999) <= w && (E.scrollW ?? 999) <= w &&
          Math.abs(((E.est?.t ?? 0) + (E.est?.b ?? 0)) / 2 - ((E.toggle?.t ?? 0) + (E.toggle?.b ?? 0)) / 2) <= 2 && (E.est?.t ?? 0) >= (E.toggle?.r ?? 0) - 1 && (E.est?.r ?? 9999) <= (E.source?.l ?? 0) + 1,
        E.est ? `active=${E.active} · est "${E.est.text}" ${E.est.fs}px w${E.est.weight} ${E.est.color} ${E.est.w}×${E.est.h} @${E.est.l}~${E.est.r} ws=${E.est.ws} sw/cw=${E.est.sw}/${E.est.cw} inBlock=${E.inBlock} · block h=${E.block?.h} w=${E.block?.w} · toggle r=${E.toggle?.r} · source l=${E.source?.l} · scrollW=${E.scrollW}` : `map-fallback-estimate 없음(active=${E.active})`,
      );
      if (w === 390) await shot(p, '06-map-fallback-estimate-390');
      if (w === 360) await shot(p, '06b-map-fallback-estimate-360');
    }
    await ctx.close();
  }

  /* ⑩ 게스트 둘째 일정 백업 권유 — 일정이 2개가 된 순간 1회 (v23.126 ⑤) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    const makePlan = async () => {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1100);
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) {
        await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
        await p.waitForTimeout(1000);
      } else if (await p.getByTestId('newplan-manual').count()) {
        await p.getByTestId('newplan-manual').click().catch(() => undefined);
        await p.waitForTimeout(900);
      }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(900);
      return p.evaluate(() => ({ text: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), first: localStorage.getItem('moaplan.firstPlanNudge.v1'), second: localStorage.getItem('moaplan.secondPlanNudge.v1'), hash: location.hash, scrollW: document.documentElement.scrollWidth }));
    };
    const first = await makePlan();
    await p.waitForTimeout(4900);
    const second = await makePlan();
    await p.waitForTimeout(4900);
    const third = await makePlan();
    record(
      "⑩ 390 게스트 둘째 일정 백업 권유(v23.132 ① 1줄 + 상단 알약) — 1번째 '이 기기에만 저장돼요 · 1/2 백업 저장'(firstPlanNudge) → 2번째 '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원'(4600ms · secondPlanNudge=done) → 3번째는 일반 생성 토스트(재노출 0) · 넘침 0",
      /이 기기에만 저장돼요 · 1\/2 백업 저장/.test(first.text) && first.second === null &&
        second.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원' && second.second === 'done' && /#\/plan\//.test(second.hash) && (second.scrollW ?? 999) <= 390 &&
        !/일정이 쌓였어요/.test(third.text) && third.second === 'done',
      `1st "${first.text.slice(0, 44)}" second=${first.second} · 2nd "${second.text.slice(0, 60)}" second=${second.second} hash=${second.hash} · 3rd "${third.text.slice(0, 40)}"`,
    );
    await shot(p, '07-second-plan-nudge-390');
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
