/**
 * v23.194 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 61탄.
 *   ① 06a 마이 첫 화면 — 복원 불릿 3개 직하 · 줄높이 16px · 불릿↔Google 구분선 간격 8px(390) · 카드 bottom ≤ 탭바 top(390·360) · 파란 부제 유지 · 회색 설명 새 문구(중복 0 · 2줄) · 넘침 0
 *   ② 06a 게스트 경고 배너 펼침 — 데모 알약 문구 유지 · 44px 이상 · ★360·390 불릿 3개 탭바 위 온전(경계 걸친 글줄 0) · 넘침 0
 *   ③ 05 게스트 저장 시트(데모) — 3단계 칩 유지 · 1→2→3 범위 한 줄('카카오·새 계정으로 옮길 때의 순서예요') · 시트 열림 · 로그인 묶음 없음 · 넘침 0
 *   ④ 마이 버전 0.8.194 (v23.194) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23194
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23194');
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
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}

try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await shot(p, `01-me-top-${vp.width}`);
    const M = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const restore = document.querySelector('[data-testid="me-restore-file"]');
      const guestLine = document.querySelector('[data-testid="me-backup-guest-line"]');
      const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      return {
        ul: rr(ul), card: rr(card), restore: rr(restore), guestLine: rr(guestLine), alt: rr(alt),
        guestLineText: guestLine ? (guestLine.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        guestLineLines: guestLine ? guestLine.getClientRects().length : null,
        nav: nav ? { t: Math.round(nav.getBoundingClientRect().top) } : null,
        lis: [...(ul?.querySelectorAll('li') ?? [])].map((li) => rr(li)),
        borderTop: ul ? getComputedStyle(ul).borderTopWidth : null, listStyle: ul ? getComputedStyle(ul).listStyleType : null,
        ulLeading: ul ? getComputedStyle(ul).lineHeight : null,
        subHasScope: (card?.innerText ?? '').includes('그 이동에 쓰여요'),
        subText: (card?.querySelector('p.text-ink-soft')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        sub: (() => { const sp = card?.querySelector('p.text-ink-soft'); if (!sp) return null; const r = sp.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; })(),
        scopeCount: ((card?.innerText ?? '').match(/카카오·새 계정/g) ?? []).length,
        cardPad: card ? getComputedStyle(card).paddingTop : null,
        flowMt: document.querySelector('[data-testid="me-backup-flow"]') ? getComputedStyle(document.querySelector('[data-testid="me-backup-flow"]')).marginTop : null,
        ulPadTop: ul ? getComputedStyle(ul).paddingTop : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    /* v23.194 ② — 구분선('또는 · Google은…')은 실서버(supabase) 모드에만 있다. 데모면 없는 것이 정상. */
    const gap = (M.alt && M.ul) ? M.alt.t - M.ul.b : null;
    const narrow = vp.width <= 380;
    record(`① 06a 마이 상단 ${vp.width} — 복원 불릿 3개(줄높이 16px)가 복원 버튼 직하(0~8px) · border-top 1px · list-disc · 불릿↔Google 구분선 8px(실서버 모드) · 카드 bottom ≤ 탭바 top(390·360) · ≤380 압축(p-2.5·mt-1·pt-0) · 파란 부제 유지 · 회색 설명 새 문구(카카오·새 계정 1회 · 2줄) · 넘침 0`,
      Boolean(M.ul && M.card && M.restore && M.nav) && M.lis.length === 3 && M.lis.every((l) => l.h === 16) && M.ul.t >= M.restore.b && M.ul.t - M.restore.b <= 8 && M.borderTop === '1px' && M.listStyle === 'disc' && M.ulLeading === '16px' &&
        (M.alt ? gap === 8 : true) && (M.card.b ?? 9999) <= (M.nav.t ?? 0) && M.subHasScope === true &&
        (narrow ? (M.cardPad === '10px' && M.flowMt === '4px' && M.ulPadTop === '0px') : (M.cardPad === '14px' && M.flowMt === '8px' && M.ulPadTop === '2px')) &&
        M.guestLineText === '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' && M.guestLineLines === 1 &&
        /* v23.194 ② — 회색 설명이 파란 부제의 '카카오·새 계정'을 되풀이하지 않는다(카드 안 그 표현은 파란 부제 1회뿐) · 새 문구 · 2줄(390 33px · 360 30px) */
        M.subText === '백업 파일(JSON)이 그 이동에 쓰여요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요.' && M.scopeCount === 1 && (M.sub?.h ?? 0) === (narrow ? 30 : 33) && M.scrollW <= vp.width,
      JSON.stringify({ ...M, gap }));

    const warn = p.getByTestId('guest-warning-toggle').first();
    if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
    const B = await p.evaluate((width) => {
      const b = document.querySelector('[data-testid="guest-save-warning"]');
      const next = document.querySelector('[data-testid="guest-warn-next"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const navTop = nav ? nav.getBoundingClientRect().top : null;
      const note = document.querySelector('[data-testid="me-storage-note"]');
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const crossing = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && navTop != null && !nav.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.top < navTop - 1 && rc.bottom > navTop + 1) crossing.push(t.slice(0, 24));
          rg.detach?.();
        }
        n = walker.nextNode();
      }
      return {
        h: b ? Math.round(b.getBoundingClientRect().height) : null,
        next: next ? (next.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        nextH: next ? Math.round(next.getBoundingClientRect().height) : null,
        noteHidden: !note,
        ulB: ul ? Math.round(ul.getBoundingClientRect().bottom) : null,
        navTop: navTop != null ? Math.round(navTop) : null,
        crossing,
        scrollW: document.documentElement.scrollWidth,
      };
    }, vp.width);
    await shot(p, `02-me-banner-open-${vp.width}`);
    record(`② 06a 게스트 배너 펼침 ${vp.width} — 알약 '아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원'(데모) · 높이 ≥44 · 보관 요약 숨김(me-storage-note 없음) · ★${vp.width} 불릿 3개 탭바 위 온전(경계에 걸친 글줄 0 · ulB ≤ navTop) · 넘침 0`,
      B.next === "아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원" && (B.nextH ?? 0) >= 44 && B.noteHidden === true && Array.isArray(B.crossing) && B.crossing.length === 0 && (B.ulB ?? 9999) <= (B.navTop ?? 0) && B.scrollW <= vp.width,
      JSON.stringify(B));

    if (vp.width === 390) {
      const info = p.getByTestId('me-guest-save-info');
      if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const sc = dlg?.querySelector('[data-testid="guest-sheet-steps-scope"]');
        const scR = sc?.getBoundingClientRect();
        const stepsEl = dlg?.querySelector('[data-testid="guest-sheet-steps"]');
        const stR = stepsEl?.getBoundingClientRect();
        return {
          open: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')), h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          steps: txt(document.querySelector('[data-testid="guest-sheet-steps"]')),
          scope: txt(sc), scopeInStepsWrap: Boolean(dlg?.querySelector('[data-testid="guest-sheet-steps-wrap"] [data-testid="guest-sheet-steps-scope"]')),
          scopeBelowChips: Boolean(scR && stR && scR.top >= stR.bottom - 1 && scR.height <= 20),
          groups: document.querySelectorAll('[data-testid="guest-sheet-login-group"]').length,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '03-guest-save-sheet');
      record("③ 05 게스트 저장 시트(데모) — 열림 · 3단계 칩('1 백업 파일 저장 → 2 로그인 → 3 복원') · 칩 직하 범위 한 줄 '카카오·새 계정으로 옮길 때의 순서예요' · 데모는 로그인 묶음 없음 · 넘침 0",
        S.open && /1 백업 파일 저장.*2 로그인.*3 복원/.test(S.steps ?? '') && S.scope === '카카오·새 계정으로 옮길 때의 순서예요' && S.scopeInStepsWrap === true && S.scopeBelowChips === true && S.groups === 0 && S.scrollW <= 390,
        JSON.stringify(S));
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
      await p.waitForTimeout(400);
      let bodyText = await p.evaluate(() => document.body.innerText);
      if (!bodyText.includes(LABEL)) {
        const adv = p.getByTestId('me-advanced-toggle').first();
        if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
      }
      await shot(p, '04-me-version');
      record(`④ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
    }
    await ctx.close();
  }
  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.194 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length > 0) process.exit(1);
