/**
 * v23.43 화면 검증 (데모, 390×844)
 *   ① 홈 — 배너 한 줄은 '저장 위치'만(로그인·동기화 없음) · 첫 문장이 협업 가치 · 첫 카드 y300 이하
 *   ② 홈 하단 — 백업 행동 한 줄(32px 버튼, 스크롤 끝에서 하단 탭과 겹치지 않고 눌린다) · 화면에 저장 문구 1회
 *   ③ 마이 — 로그인 전환 안내는 노란 배너 한 곳 · 게스트 이름/배지 중복 없음
 *   ④ 페이월 — CTA '베타 무료 체험 30일 켜기' · 카드 '무료' · 한국어 화면 3,900원 1회 · 보이는 베타 문장 3곳 이하
 *   ⑤ 페이월 배치 — 비교표 4행·옵션 카드가 고정 CTA 위에서 잘리지 않고, 고지가 CTA 바로 위
 *   ⑥ 버전 표기 0.8.43 (v23.43) · pageerror 0
 *
 *   npm run build:demo && node scripts/v2343-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2343');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(280);
  await p.screenshot({ path: file });
  shots.push(file);
};
const enterGuest = async (p) => {
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
};

try {
  {
    const ctx = await newCtx();
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('moaplan.profile.skip', '1');
        localStorage.setItem('moaplan.guide.v1', '');
      } catch { /* ignore */ }
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await enterGuest(p);
    await p.waitForTimeout(900);

    /* ① 홈 — 배너·첫 문장 */
    const home = await p.evaluate(() => {
      const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) }; };
      const lines = (el) => {
        if (!el) return null;
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...new Set([...range.getClientRects()].filter((r) => r.height > 4).map((r) => Math.round(r.top)))].length;
      };
      const note = document.querySelector('[data-testid="home-store-note"]');
      const h1 = document.querySelector('main h1');
      return {
        guide: rect('[data-testid="start-guide"]'),
        noteText: note?.textContent?.trim() ?? null,
        noteTrunc: note ? note.scrollWidth > note.clientWidth + 1 : null,
        greeting: h1?.textContent?.trim() ?? null,
        greetingLines: lines(h1),
        firstCard: rect('[data-testid="home-hero"]') ?? rect('[data-testid="plan-card"]'),
        body: document.querySelector('main')?.innerText ?? '',
      };
    });
    record('① 배너 한 줄(높이 52px 이하)', home.guide !== null && home.guide.h <= 52, `${home.guide?.h}px`);
    record('① 그 한 줄은 저장 위치만 말한다(로그인·동기화 없음)', Boolean(home.noteText) && /저장/.test(home.noteText ?? '') && !/로그인|동기화/.test(home.noteText ?? ''), home.noteText ?? '없음');
    record('① 안내 문구가 잘리지 않는다', home.noteTrunc === false, `잘림 ${home.noteTrunc}`);
    record('① 첫 문장이 협업 가치(링크·함께)', /링크/.test(home.greeting ?? '') && /함께 짜는/.test(home.greeting ?? ''), home.greeting ?? '없음');
    record('① 첫 문장이 한 줄', home.greetingLines === 1, `${home.greetingLines}줄`);
    record('① 첫 카드가 y300 위로 올라온다', home.firstCard !== null && home.firstCard.top <= 300, `y${home.firstCard?.top}`);
    const saveMentions = (home.body.match(/저장/g) ?? []).length;
    record('① 홈 화면에 "저장" 문구가 2회 이하(중복 정리)', saveMentions <= 2, `${saveMentions}회`);
    await shot(p, 'c01-home');

    /* ② 홈 하단 — 백업 행동 한 줄 */
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(600);
    const foot = await p.evaluate(() => {
      const btn = document.querySelector('[data-testid="home-store-footer"]');
      const nav = document.querySelector('nav');
      if (!btn) return null;
      const b = btn.getBoundingClientRect();
      const n = nav?.getBoundingClientRect() ?? null;
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return {
        tag: btn.tagName,
        text: (btn.textContent ?? '').trim(),
        h: Math.round(b.height),
        overlapsNav: Boolean(n && b.bottom > n.top),
        hitIsBtn: Boolean(hit && (btn === hit || btn.contains(hit))),
      };
    });
    record('② 하단이 백업 행동 버튼 한 줄(문장 아님)', Boolean(foot) && foot.tag === 'BUTTON' && /백업/.test(foot.text ?? ''), foot ? `${foot.tag} "${foot.text}"` : '없음');
    record('② 하단 버튼 높이 32px 이상(터치)', Boolean(foot) && foot.h >= 32, `${foot?.h}px`);
    record('② 스크롤 끝에서 하단 탭에 가리지 않고 눌린다', Boolean(foot) && !foot.overlapsNav && foot.hitIsBtn, `겹침 ${foot?.overlapsNav} · 탭 가능 ${foot?.hitIsBtn}`);
    await shot(p, 'c02-home-bottom');

    /* ③ 마이 — 로그인 안내 한 곳 · 게스트 표기 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    /* v23.47 ① — 마이 배너는 기본 1줄이다. 본문·버튼을 읽는 검사는 먼저 펼친다(계약 갱신). */
    const warnToggle = p.getByTestId('guest-warning-toggle');
    if ((await warnToggle.count()) && (await warnToggle.getAttribute('aria-expanded')) === 'false') {
      await warnToggle.click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
    const me = await p.evaluate(() => {
      const warn = document.querySelector('[data-testid="guest-save-warning"]');
      const body = document.body.innerText;
      /* v23.126 ① 계약 갱신 — 마이 백업·복원 카드 첫 줄 '게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원'은
         반복 라벨이 아니라 옮기는 순서 안내다. 이 줄을 뺀 나머지 게스트 표기만 센다(중복 라벨 ≤3 유지). */
      const clone = document.body.cloneNode(true);
      clone.querySelector('[data-testid="me-backup-guest-line"]')?.remove();
      const bodyNoGuide = clone.textContent ?? body;
      return {
        warn: warn?.innerText?.trim().replace(/\s+/g, ' ') ?? null,
        guestCount: (bodyNoGuide.match(/게스트/g) ?? []).length,
        providerLine: /게스트 \(둘러보기\)/.test(body),
      };
    });
    /* v23.177 ② — 배너 버튼이 절차를 말한다(데모는 2단계). */
    record('③ 노란 배너가 로그인 전환을 안내한다', Boolean(me.warn) && /1 백업 파일 저장 → 2 (로그인\(Google 유지 · 카카오 새 계정\) → 3 )?복원/.test(me.warn ?? ''), (me.warn ?? '없음').slice(0, 70));
    record('③ 게스트 표기가 4회 이하(이름·배지·임시 게스트 계정 안내)', me.guestCount <= 4, `${me.guestCount}회 · 제공자 줄 ${me.providerLine}`); /* v23.177 ④ — 배너 본문 첫 문장을 시트와 맞춰 '임시 게스트 계정'이 한 번 더 나온다(설명 문장) */
    await shot(p, 'c03-mypage');
    /* 버전은 '고급' 안에 있다(v2342 와 같은 경로) */
    const adv = p.getByTestId('me-advanced-toggle');
    if (await adv.count()) { await adv.scrollIntoViewIfNeeded().catch(() => undefined); await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
    const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
    /* 버전은 회차마다 올라간다 — '모양 + package.json 일치'로 본다(v23.41 회차와 같은 방식). */
    const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
    record('⑥ 마이 버전 표기가 package.json 과 같다', ver === `${pkgVersion} (v23.${pkgVersion.split('.')[2]})`, String(ver));

    /* ④⑤ 페이월 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1100);
    await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
    /* v23.47 ② — 비교표는 기본 접힘. 행 배치를 보는 이 검사는 먼저 펼친다(계약 갱신). */
    const cmpSummary = p.getByTestId('pro-compare-summary');
    if (await cmpSummary.count()) {
      await cmpSummary.click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    const pay = await p.evaluate(() => {
      const dlg0 = document.querySelector('[role="dialog"]');
      if (dlg0) dlg0.scrollTop = dlg0.scrollHeight;
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const q = (sel) => dlg.querySelector(sel);
      const top = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
      const bottom = (el) => (el ? Math.round(el.getBoundingClientRect().bottom) : null);
      const leaves = [...dlg.querySelectorAll('*')]
        .filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? ''))
        .filter((el) => !el.closest('details:not([open])'))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < 830 && r.bottom > 0; })
        .map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '));
      const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').includes('무제한'));
      const wrap = grid?.parentElement;
      const cta = q('[data-testid="pro-trial-start"]');
      const note = q('[data-testid="pro-beta-note"]');
      const option = q('[data-testid="pro-option-team"]');
      return {
        headline: dlg.querySelector('h2')?.textContent?.trim() ?? null,
        card: option?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        cta: cta?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        ctaTop: top(cta),
        ctaBottom: bottom(cta),
        note: note?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        noteBottom: bottom(note),
        noteTop: top(note),
        optionBottom: bottom(option),
        tableRows: wrap ? [...wrap.children].filter((c) => (c.className ?? '').includes('grid-cols-')).length : 0,
        tableBottom: wrap ? bottom(wrap) : null,
        unlocksBottom: bottom(document.querySelector('[data-testid="pro-pass-unlocks"]')),
        visibleBeta: [...new Set(leaves)],
        betaCount: leaves.length,
        koMoney: (dlg.innerText.match(/3,900원/g) ?? []).length,
      };
    });
    record('④ CTA가 "베타 기간 무료로 써 보기" 한 뜻', /(베타 무료 체험 30일 켜기|베타 기간 무료로 써 보기|결제 없이 30일 체험 켜기)/.test(pay?.cta ?? ''), pay?.cta ?? '없음');
    record('④ 헤드라인이 팀 패스를 이름으로 말한다(v23.82 ④ 무료 반복 제거)', /팀\s*패스/.test(pay?.headline ?? '') && !/3,900/.test(pay?.headline ?? ''), pay?.headline ?? '없음');
    record('④ 카드 가격이 무료(v23.82 ④ 옵션 부제 제거 · 금액은 위 기준 줄 한 곳)', /무료/.test(pay?.card ?? '') && !/정식 출시 후 유료(?! 전환 예정)/.test(pay?.card ?? '') && /출시 후 3,900원/.test(pay?.card ?? ''), (pay?.card ?? '없음').slice(0, 80));
    record('④ 화면에 3,900원 표기 1회', pay?.koMoney === 1, `${pay?.koMoney}회`);
    record('④ 보이는 베타 문장 3곳 이하', Boolean(pay) && pay.betaCount <= 3, `${pay?.betaCount}곳 · ${JSON.stringify(pay?.visibleBeta ?? [])}`);
    record('⑤ 경계 격자와 옵션 카드가 CTA 위에서 잘리지 않는다(v23.84 ④ 격자로 통합)', Boolean(pay) && pay.unlocksBottom !== null && pay.unlocksBottom <= pay.ctaTop && pay.optionBottom <= pay.ctaTop, `행 ${pay?.tableRows} · 표 ${pay?.tableBottom} · 카드 ${pay?.optionBottom} < CTA ${pay?.ctaTop}`);
    /* v23.62 계약 갱신 — v23.62 ② 에서 고지(칩+한 줄)를 자동 결제 오해를 없애려고 CTA **아래**로 내렸다.
       뜻은 그대로: 고지는 버튼에 붙어 한 덩어리로 읽히고, 비교표·옵션 카드는 여전히 CTA 위에 다 보인다. */
    record(
      '⑤ 고지가 CTA 바로 아래에 붙어 있다',
      Boolean(pay) && pay.noteTop !== null && pay.ctaBottom !== null && pay.noteTop >= pay.ctaBottom - 2 && pay.noteBottom - pay.ctaBottom <= 88,
      `CTA ${pay?.ctaTop}~${pay?.ctaBottom} · 고지 ${pay?.noteTop}~${pay?.noteBottom}`,
    );
    await shot(p, 'c04-paywall');

    record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
    await ctx.close();
  }
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.43 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
