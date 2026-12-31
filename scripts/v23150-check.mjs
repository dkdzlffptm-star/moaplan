/**
 * v23.150 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 18탄(무료·웹).
 *   ① 05 페이월 기본 모달 정보 과밀 다이어트
 *      · 기본(접힘): 대화상자 390 h ≤ 560(전 588 → 536) · 360 h ≤ 580 · 가시 글자 ≤ 430자(전 454 → 397) · details 2개 모두 닫힘
 *      · 상태 띠(pro-free-baseline) 연회색 바탕 · 아래 구분선 · h ≤ 24 · 혜택 격자 5칸 h 24 · 계속 무료 한 줄 h ≤ 22
 *      · 가시 '베타' 1곳 · 가시 3,900원 1곳 · 넘침 0
 *      · 펼침(pro-more-details): 기준 문단 '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' 12px · '마지막 날 정산' · 견본 버튼 2개 보임
 *      · 견본 버튼 tap → sample-preview-sheet 열림(예시 데이터) → 닫기
 *   ② 05h 해외 상세(오사카 · 랜드마크 1탭 직후) 상단 적재 완화
 *      · travelbar data-compact="1" · h ≤ 40 · 랜드마크 후속 배너 존재 · 첫 장소 카드 top ≤ 290(전 333 → 275) · 지도 카드 top ≤ 560(전 598 → 540)
 *      · 헤더 101px 계약(98~106) · 가로 넘침 0
 *   ③ 홈 게스트 백업 띠 다음 행동 — 데모 모드에서는 guestLive=false 로 띠가 숨는 설계(v23.110 ④) · 상태 분기는 라이브 검사(v23150-live-shots)에서 실측
 *   ④ 마이 버전 0.8.151 (v23.151) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23150
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23150');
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
  /* ① 05 페이월 기본 모달(접힘 → 펼침 → 견본) */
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
    const readPay = () => p.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const box = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, bt: cs.borderTopWidth, bb: cs.borderBottomWidth, fs: parseFloat(cs.fontSize), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      let betaVisible = null;
      if (dialog) {
        const clone = dialog.cloneNode(true);
        clone.querySelectorAll('details:not([open])').forEach((d) => d.remove());
        betaVisible = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length;
      }
      const details = [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(d.getBoundingClientRect().height) }));
      return {
        dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), scrollH: dialog.scrollHeight, clientH: dialog.clientHeight } : null,
        visTextLen: visText.length,
        betaVisible,
        money: (visText.match(/3,900원/g) ?? []).length,
        details,
        baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'), free: box('pro-pass-free-box'), glance: box('pro-compare-glance'),
        basis: box('pro-free-basis'), paid: box('pro-pass-paid-box'), report: box('pro-sample-report'), offline: box('pro-sample-offline'),
        cta: box('pro-trial-start'),
        cells: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => ({ h: Math.round(li.getBoundingClientRect().height), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim() })),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await readPay();
      await shot(p, `01-paywall-folded-${w}`);
      const more = P.details.find((d) => d.id === 'pro-more-details');
      const terms = P.details.find((d) => d.id === 'pro-terms-accordion');
      /* v23.151 ① 계약 갱신 — 접이식 두 줄이 한 줄(pro-terms-accordion · '견본 · 무료 비교 · 이용 안내')로 합쳐졌다. */
      record(
        `①-${w} 05 페이월 기본(접힘) — 대화상자 h ≤ ${w === 390 ? 560 : 580}(v23.179 두 줄 칸 → ${P.dialog?.h}) · 가시 글자 ≤ 430자(v23.150 397 → ${P.visTextLen}) · 접이식 1개 닫힘 · 상태 띠 연회색·아래 구분선 h ≤ 24 · 격자 5칸 두 줄 h 34 · 계속 무료 한 줄 h ≤ 22 · 가시 베타 1곳 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.dialog) && (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 580) && P.visTextLen <= 430 && P.details.length === 1 && P.details.every((d) => d.open === false) &&
          /견본 · 무료 비교 · 이용 안내/.test(terms?.summary ?? '') && more === undefined &&
          P.baseline?.bg === 'rgb(244, 247, 251)' && P.baseline?.bb === '1px' && P.baseline?.bt === '0px' && (P.baseline?.h ?? 99) <= 24 &&
          P.cells.length === 5 && P.cells.slice(0, 4).every((c) => c.h === 34) && P.cells[4].h === 23 && (P.free?.h ?? 99) <= 22 && /계속 무료/.test(P.free?.text ?? '') &&
          P.betaVisible === 1 && P.money === 1 && P.baseline?.b && P.cta?.t && (P.baseline?.b ?? 9999) <= (P.cta?.t ?? 0) && P.scrollW <= w,
        P.dialog ? `dlg h=${P.dialog.h} (${P.dialog.t}~${P.dialog.b}) · 글자 ${P.visTextLen}자 · details=${P.details.map((d) => `${d.id.replace('pro-', '')}:${d.open ? 'open' : 'closed'}`).join(',')} · 띠 ${P.baseline?.h}px ${P.baseline?.bg} · 칸 ${P.cells.map((c) => c.h).join('/')} · 무료줄 ${P.free?.h}px · 베타 ${P.betaVisible} · 3,900원 ${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
    }
    /* 펼침 — 기준 문단·마지막 날 정산·견본 버튼 보임 → 견본 열림 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(450);
    const O = await readPay();
    await shot(p, '02-paywall-more-open-390');
    record(
      '①-390 펼침(pro-terms-accordion 한 줄) — 견본 버튼 2개(28px) 보임 · 기준 문단 12px \'무료 한도는 이 기기 기준 · 항목별 한도는 위 표\' · 마지막 날 정산 · 약관 12사실 함께 펼침 · 넘침 0',
      O.details.find((d) => d.id === 'pro-terms-accordion')?.open === true &&
        O.basis?.text === '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' && O.basis?.fs === 12 && /마지막 날 정산/.test(O.paid?.text ?? '') && /총무 정산을 파일로 남겨요/.test(O.paid?.text ?? '') &&
        /정산 리포트/.test(O.report?.text ?? '') && /오프라인 팩/.test(O.offline?.text ?? '') && (O.report?.h ?? 0) >= 26 && (O.report?.h ?? 0) <= 32 && O.scrollW <= 390,
      `basis "${(O.basis?.text ?? '').slice(0, 40)}" ${O.basis?.fs}px · paid "${(O.paid?.text ?? '').slice(0, 34)}" · report ${O.report?.w}×${O.report?.h} · offline ${O.offline?.w}×${O.offline?.h}`,
    );
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(300);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(800);
    const sample = await p.evaluate(() => ({ sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), page: Boolean(document.querySelector('[data-testid="sample-report-page"]')), badge: Boolean(document.querySelector('[data-testid="sample-preview-badge"]')) }));
    record('① 견본 버튼 tap → 샘플 미리보기 시트(정산 리포트 견본) 열림', sample.sheet && sample.page && sample.badge, `sheet=${sample.sheet} page=${sample.page} badge=${sample.badge}`);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 05h 해외 상세(오사카) — 랜드마크 1탭 직후 상단 적재 높이 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1200);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3000);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    for (let i = 0; i < 24; i += 1) {
      if (await p.getByTestId('timeline-add-first').count()) break;
      await p.waitForTimeout(400);
    }
    await p.waitForTimeout(500);
    if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) {
        if (await p.getByTestId('landmark-next-action').count()) break;
        await p.waitForTimeout(250);
      }
      await p.waitForTimeout(500);
    }
    const readFollow = () => p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
      const item = document.querySelector('[data-item-id]');
      const map = document.querySelector('[data-map-scope]');
      const tbarEl = document.querySelector('[data-testid="travelbar"]');
      const tbr = document.querySelector('[data-testid="travelbar-row"]');
      const bannerEl = document.querySelector('[data-testid="landmark-next-action"]');
      const bcs = bannerEl ? getComputedStyle(bannerEl) : null;
      return {
        header: bx('header'), tbar: bx('[data-testid="travelbar"]'), tbarCompact: tbarEl?.getAttribute('data-compact') ?? null,
        tbarRowH: tbr ? Math.round(tbr.getBoundingClientRect().height) : null,
        tbarHasTime: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="plan-local-time"]')),
        tbarHasFx: Boolean(document.querySelector('[data-testid="travelbar"] [data-testid="travelbar-rate"]')),
        chip: bx('[data-testid="guest-device-chip"]'), banner: bx('[data-testid="landmark-next-action"]'), bannerMb: bcs?.marginBottom ?? null, bannerPy: bcs?.paddingTop ?? null,
        item: item ? { t: Math.round(item.getBoundingClientRect().top), text: (item.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) } : null,
        map: map ? { t: Math.round(map.getBoundingClientRect().top) } : null,
        vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await readFollow();
      await shot(p, `03-follow-${w}`);
      record(
        `②-${w} 05h 해외 상세(랜드마크 1탭 직후) 상단 적재 완화 — travelbar 한 줄 슬림 띠(data-compact=1 · h ≤ 40 · 현지시간·환율 유지) · 헤더 98~106px(계약 101) · 첫 장소 카드 top ≤ 290(전 333 → ${F.item?.t}) · 지도 카드 top ≤ 560(전 598 → ${F.map?.t}) · 랜드마크 후속 배너 · 넘침 0`,
        F.tbarCompact === '1' && (F.tbar?.h ?? 999) <= 40 && F.tbarHasTime && F.tbarHasFx && (F.tbarRowH ?? 999) <= 28 &&
          (F.header?.h ?? 0) >= 98 && (F.header?.h ?? 0) <= 106 && Boolean(F.banner) && (F.item?.t ?? 9999) <= 290 && (F.map?.t ?? 9999) <= 560 && F.scrollW <= w,
        `header ${F.header?.h}px · tbar ${F.tbar?.h}px compact=${F.tbarCompact} row=${F.tbarRowH}px · chip ${F.chip?.h}px · banner ${F.banner?.h}px mb=${F.bannerMb} · 첫 카드 top=${F.item?.t} · 지도 top=${F.map?.t} · scrollW=${F.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ③ 홈 게스트 백업 띠 다음 행동 — 데모 모드에서는 guestLive=false(설계) · 상태 분기는 라이브 실측(v23150-live-shots) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(700);
    const src = readFileSync(path.join(ROOT, 'src/components/HomeScreen.tsx'), 'utf8');
    const demoNudge = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-guest-backup-nudge"]')));
    const srcOk = /data-next=\{lastBackupConfirmed \? 'login' : 'backup'\}/.test(src) && /lastBackupConfirmed \? tr\('로그인 · 복원', 'Sign in · restore'\) : tr\('백업 파일 저장', 'Save backup file'\)/.test(src) && /const guestLive = dataMode !== 'demo' && user\.is_guest;/.test(src);
    record('③ 홈 게스트 백업 띠 다음 행동 — 데모 모드 띠 숨김(guestLive=false 설계) · 상태 분기 소스 계약(data-next login/backup · 라벨 로그인·복원/백업 저장) · 실동작은 라이브 검사에서', demoNudge === false && srcOk, `demoNudge=${demoNudge} · srcOk=${srcOk}`);
    await ctx.close();
  }

  /* ④ 버전 */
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.179' && PKG_TAG === 'v23.179' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.150 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
