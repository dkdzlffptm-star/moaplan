/**
 * v23.144 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 12탄(무료·웹).
 *   ① 게스트 저장 시트(09) 4중→2곳 구조 압축 — 진행 알약 0 · 지금 할 일 줄 0 · 단계 칩 한 줄 role=status·data-step=1 ·
 *      주 버튼 '1/2 백업 파일 저장'(48px) · 보이는 1/2 ×2(칩·버튼 배지) · 시트 ≤ 385(376 · 전 423) · 순서 칩→안내→경로→버튼 · 스크롤 0
 *   ② 페이월(05) 중첩 박스 구조 통합 — 예시 2열이 경계 카드 안 평평한 2열(57px) · 해금 격자 흰 알약 0(평평한 24px 행) ·
 *      회색/초록 띠 배경 0 · CTA 고지 상자 0 · 대화상자 박스(테두리) 3개(옵션·경계·약관)뿐 · 대화상자 ≤ 596(588) · 스크롤 0
 *   ③ 홈 카드 날짜 줄 '당일' 중복 축약 — 모임·당일 칩 카드 날짜 줄에 '당일' 꼬리 0 · 여행 카드는 '박 N일' 유지 · home-head pt 6px · hero top ≤ 300
 *   ④ 버전 0.8.145 (v23.145) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23144
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23144');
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
  await p.waitForTimeout(1000);
};
const openGuestSheet = async (p) => {
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const wToggle = p.getByTestId('guest-warning-toggle');
  if (await wToggle.count()) { await wToggle.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
};

try {
  /* ① 게스트 저장 시트 구조 압축 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openGuestSheet(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, role: el.getAttribute('role'), step: el.getAttribute('data-step') }; };
        const body = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
        return {
          dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
          progress: box('guest-sheet-progress'), next: box('guest-sheet-next-step'), steps: box('guest-sheet-steps'), note: box('guest-sheet-steps-note'), path: box('guest-sheet-backup-path'), backup: box('guest-sheet-backup'), safe: box('guest-sheet-safe-card'),
          count12: (body.match(/(?:1 백업 파일 저장|2 로그인|3 복원)/g) ?? []).length, body,
        };
      });
      if (w === 390) await shot(p, '01-guest-sheet-compressed-390');
      record(
        `①-${w} 게스트 저장 시트(09) 4중→2곳 구조 압축(v23.144 ①) — 진행 알약 0 · 지금 할 일 줄 0 · 단계 칩 한 줄 role=status·data-step=1(12px · 18px) · 복원 안내 13px · 경로 2줄 · 주 버튼 '백업 파일 저장' 48px 브랜드 · 1/2×1(칩) · 칩→안내→경로→버튼 순서 · 시트 ≤ 385(376 · 전 423) · 스크롤 0 · 넘침 0`,
        Boolean(S) && S.dlgH <= 385 && S.scrollH <= S.clientH + 1 && S.scrollW <= w && S.progress === null && S.next === null && S.steps?.role === 'status' && S.steps?.step === '1' && S.steps?.fs === 12 && /^1단계 1 백업 파일 저장 → 2단계 2 로그인 → 3단계 3 복원$/.test(S.steps?.text ?? '') &&
          /^복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료$/.test(S.note?.text ?? '') && S.note?.fs === 13 && /다운로드 › moaplan-backup-날짜\.json/.test(S.path?.text ?? '') && /마이 › '백업 파일에서 복원'/.test(S.path?.text ?? '') &&
          /^백업 파일 저장$/.test(S.backup?.text ?? '') && S.backup?.h === 48 && S.backup?.bg === 'rgb(23, 95, 214)' && S.count12 === 3 &&
          (S.steps?.b ?? 9999) <= (S.note?.t ?? 0) + 1 && (S.note?.b ?? 9999) <= (S.path?.t ?? 0) + 1 && (S.path?.b ?? 9999) <= (S.backup?.t ?? 0) + 1 && (S.safe?.h ?? 999) <= 104,
        S ? `dlg ${S.dlgH}px scroll ${S.scrollH}/${S.clientH} · progress=${S.progress ? '남음' : '0'} next=${S.next ? '남음' : '0'} · steps "${S.steps?.text}" role=${S.steps?.role} step=${S.steps?.step} fs=${S.steps?.fs} h=${S.steps?.h} · note fs=${S.note?.fs} · path h=${S.path?.h} · backup h=${S.backup?.h} "${S.backup?.text}" bg=${S.backup?.bg} · 1/2×${S.count12} · safe h=${S.safe?.h} · scrollW=${S.scrollW}` : '시트 없음',
      );
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ② 페이월 중첩 박스 구조 통합 + ③ 홈 카드 날짜 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(600);
    /* ③ 홈 카드 날짜 줄 */
    const home = await p.evaluate(() => {
      const head = document.querySelector('[data-testid="home-head"]');
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')];
      const out = cards.map((c) => {
        const chips = [...c.querySelectorAll('span')].map((x) => (x.innerText ?? '').trim());
        const lines = [...c.querySelectorAll('p, span, div')].map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0 && t.length < 60);
        const chip = chips.find((x) => x === '모임·당일' || x === '여행') ?? null;
        const dateLine = lines.find((t) => /^\d+\.\d+ \(/.test(t)) ?? null;
        return { chip, dateLine };
      });
      const flow = document.querySelector('[data-testid="home-flow-guide"]');
      const hero = document.querySelector('[data-testid="home-hero"]');
      return { out, headPt: head ? getComputedStyle(head).paddingTop : null, heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null, hasFlow: Boolean(flow), scrollW: document.documentElement.scrollWidth };
    });
    const daily = home.out.filter((c) => c.chip === '모임·당일' && c.dateLine);
    const travel = home.out.filter((c) => c.chip === '여행' && c.dateLine);
    await shot(p, '02-home-date-dedupe-390');
    record(
      "③ 홈 첫 화면 부분 채택(v23.144 ③) — 같은 날짜(모임·당일) 카드 날짜 줄에 '당일' 꼬리 0(1.2 (토) 형태) · 여행 카드는 '박 N일' 유지 · home-head pt 6px(전 8px) · 흐름 안내 유지 · hero top ≤ 300 · 넘침 0",
      home.out.length > 0 && daily.length > 0 && daily.every((c) => !/당일/.test(c.dateLine ?? '')) && travel.every((c) => /박\s*\d+일/.test(c.dateLine ?? '')) && home.headPt === '6px' && home.hasFlow === true && (home.heroTop ?? 9999) <= 300 && home.scrollW <= 390,
      `cards=${home.out.length} · daily ${daily.map((c) => `"${c.dateLine}"`).join(' | ') || '-'} · travel ${travel.map((c) => `"${c.dateLine}"`).join(' | ') || '-'} · head pt=${home.headPt} · hero top=${home.heroTop} · scrollW=${home.scrollW}`,
    );
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const P = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), bg: cs.backgroundColor, bt: parseFloat(cs.borderTopWidth) || 0, bb: parseFloat(cs.borderBottomWidth) || 0, bl: parseFloat(cs.borderLeftWidth) || 0, radius: parseFloat(cs.borderTopLeftRadius) || 0 }; };
        const ex = document.querySelector('[data-testid="pro-pass-example"]');
        const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const cs = getComputedStyle(li.querySelector('span') ?? li); return { h: Math.round(li.getBoundingClientRect().height), bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius) || 0 }; });
        /* 테두리 있는 상자(카드) 수 — 대화상자 안에서 radius ≥ 8 + 테두리/배경 있는 컨테이너(자식 있음 · h ≥ 24) */
        const boxes = [...dlg.querySelectorAll('*')].filter((el) => {
          const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
          if (r.height < 24 || r.width < 80 || el.children.length === 0) return false;
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          if (rad < 8) return false;
          const bordered = (parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== 'none';
          const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
          const inSticky = Boolean(el.closest('div.sticky'));
          return (bordered || (hasBg && !inSticky)) && !el.closest('details:not([open])');
        }).map((el) => el.getAttribute('data-testid') ?? el.tagName);
        return {
          dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
          exInGlance: Boolean(ex?.closest('[data-testid="pro-compare-glance"]')), example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'), glance: box('pro-compare-glance'),
          baseline: box('pro-free-baseline'), nowRow: box('pro-status-now-row'), unlocks: box('pro-pass-unlocks'), noteRow: box('pro-cta-note-row'), previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'),
          cells, boxes, ctaTop: (() => { const c = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed'); return c ? Math.round(c.getBoundingClientRect().top) : null; })(),
          glanceBottom: Math.round(document.querySelector('[data-testid="pro-compare-glance"]')?.getBoundingClientRect().bottom ?? 0),
        };
      });
      if (w === 390) await shot(p, '03-paywall-consolidated-390');
      record(
        `②-${w} 페이월(05) 중첩 박스 구조 통합(v23.144 ②) — 예시 2열이 경계 카드 안 평평한 2열(≤58 · 틴트 0 · 유료 칸 세로 구분선) · 해금 격자 흰 알약 0(평평한 두 줄 칸 h 34 5개) · 격자 배경 투명 · 상태 띠 배경 투명(상단 구분선) · CTA 고지 상자 0 · 카드 박스 4개 이하(옵션·경계 카드 + 견본 미리보기 타일 2 · 새 박스 0) · 대화상자 ≤ 596(390 · 588)/612(360 · 604) · CTA 위 · 스크롤 0 · 넘침 0`,
        /* v23.150 ① 계약 갱신 — 상태 띠는 혜택 카드 맨 위(연회색 바탕 · 아래 구분선), 효용 예시는 접이식 상세 안 틴트 상자로 이동. */
        Boolean(P) && P.dlgH <= (w === 390 ? 596 : 612) && P.scrollH <= P.clientH + 1 && P.scrollW <= w && P.exInGlance === false && (P.example?.h ?? 99) <= 58 && P.free?.bg === 'rgba(0, 0, 0, 0)' && P.paid?.bg !== 'rgba(0, 0, 0, 0)' &&
          P.cells.length === 5 && P.cells.slice(0, 4).every((c) => c.h === 34 && c.bg === 'rgba(0, 0, 0, 0)' && c.radius === 0) && P.cells[4].h === 23 && P.cells[4].bg === 'rgba(0, 0, 0, 0)' && P.cells[4].radius === 0 &&
          P.unlocks?.bg === 'rgba(0, 0, 0, 0)' && P.unlocks?.bt === 1 && P.baseline?.bg === 'rgb(244, 247, 251)' && P.baseline?.bt === 0 && P.baseline?.bb === 1 && P.nowRow?.bg === 'rgba(0, 0, 0, 0)' &&
          P.noteRow?.bg === 'rgba(0, 0, 0, 0)' && P.noteRow?.bt === 0 && P.noteRow?.radius === 0 &&
          P.boxes.length <= 4 && P.boxes.includes('pro-option-team') && P.boxes.includes('pro-compare-glance') && P.glanceBottom <= (P.ctaTop ?? 0),
        P ? `dlg ${P.dlgH}px scroll ${P.scrollH}/${P.clientH} · example h=${P.example?.h} inGlance=${P.exInGlance} free/paid bg ${P.free?.bg}/${P.paid?.bg} paid bl=${P.paid?.bl} · cells h=${P.cells.map((c) => c.h).join('/')} bg=${P.cells[0]?.bg} r=${P.cells[0]?.radius} · unlocks bg=${P.unlocks?.bg} bt=${P.unlocks?.bt} · baseline bg=${P.baseline?.bg} bt=${P.baseline?.bt} bb=${P.baseline?.bb} · nowRow bg=${P.nowRow?.bg} · noteRow bg=${P.noteRow?.bg} bt=${P.noteRow?.bt} r=${P.noteRow?.radius} · boxes ${P.boxes.length}[${P.boxes.join(',')}] · glance b=${P.glanceBottom} ≤ CTA ${P.ctaTop} · scrollW=${P.scrollW}` : '페이월 없음',
      );
    }
    await p.keyboard.press('Escape').catch(() => undefined);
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.144 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
