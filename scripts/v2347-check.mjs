/**
 * v23.47 화면 검증 (데모, 390×844)
 *   ① 마이 — 게스트 배너가 기본 1줄(≤80px, 토글 32px), 펼치면 본문·버튼, 다시 접으면 1줄
 *   ② 페이월 — 옵션 카드 → 기준 줄 → 접힌 비교표 순서, 비교표 기본 접힘(보이는 행 0), 펼치면 6행,
 *      힌트가 고정 CTA 에 가리지 않고 접힌 채로도 3,900원 기준 줄은 1곳
 *   ③ 지도 — 국내 일정 전환 탭의 선택 상태가 채움색(흰 글자)·비활성은 회색 글자, 둘 다 4.5:1 이상
 *   ④ 로그인 — 카카오 버튼 안 '새 계정으로 시작' 라벨이 버튼 밖으로 넘치지 않는다
 *   ⑤ 마이 버전 = package.json (0.8.x / v23.x) · ⑥ pageerror 0
 *
 *   npm run build:demo && node scripts/v2347-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2347');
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
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};
const expandWarn = async (p) => {
  const t = p.getByTestId('guest-warning-toggle');
  if ((await t.count()) && (await t.getAttribute('aria-expanded')) === 'false') {
    await t.click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
};
const expandCompare = async (p) => {
  const s = p.getByTestId('pro-compare-summary');
  if ((await s.count()) && !(await p.getByTestId('pro-compare-toggle').evaluate((el) => el.hasAttribute('open')))) {
    await s.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', '');
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));

  /* ④ 로그인 — 카카오 '새 계정으로 시작' 라벨 (게스트 진입 전 첫 화면) */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const login = await p.evaluate(() => {
    const tag = document.querySelector('[data-testid="login-kakao-newaccount"]');
    if (!tag) return null;
    const btn = tag.closest('button');
    const b = btn?.getBoundingClientRect();
    const t = tag.getBoundingClientRect();
    return {
      text: (tag.textContent ?? '').trim(),
      inButton: Boolean(btn),
      overflow: b ? Math.max(0, Math.round(t.right - (b.right - 4))) + Math.max(0, Math.round(b.left + 4 - t.left)) : null,
      buttonText: (btn?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      buttonH: b ? Math.round(b.height) : null,
      kakao: /카카오/.test(btn?.innerText ?? ''),
    };
  });
  /* 데모는 카카오가 '출시 예정'(ready=false)이라 라벨을 붙이지 않는다 — 실제로 누를 수 있을 때만 고지(라이브 검사가 확인). */
  record('④ 데모(출시 예정)에는 "새 계정" 라벨을 붙이지 않는다', login === null, login ? `라벨 ${login.text} · 버튼 ${login.buttonText}` : '라벨 없음(정상)');
  await shot(p, 'c06-login');

  /* ① 마이 — 배너 1줄 / 펼침 / 다시 접힘 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await enterGuest(p);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1300);
  const readBanner = () =>
    p.evaluate(() => {
      const b = document.querySelector('[data-testid="guest-save-warning"]');
      const t = document.querySelector('[data-testid="guest-warning-toggle"]');
      const card = document.querySelector('main section.card');
      const body = document.querySelector('[data-testid="guest-warning-body"]');
      const r = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height) } : null);
      return {
        banner: r(b),
        toggle: r(t),
        card: r(card),
        expanded: t?.getAttribute('aria-expanded') ?? null,
        body: Boolean(body),
        bodyText: (body?.innerText ?? '').replace(/\s+/g, ' ').trim() || null,
        demoNote: (document.querySelector('[data-testid="guest-link-demo-note"]')?.textContent ?? '').trim() || null,
        label: (t?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
  const folded = await readBanner();
  record('① 배너가 기본 1줄(≤80px)', folded.banner !== null && folded.banner.h <= 80, `배너 ${folded.banner?.h}px · 접힘 ${folded.expanded}`);
  record('① 접힌 상태에서 본문은 숨김', folded.body === false && folded.expanded === 'false', `본문 ${folded.body} · aria ${folded.expanded}`);
  record('① 토글 터치 높이 32px 이상', (folded.toggle?.h ?? 0) >= 32, `${folded.toggle?.h}px`);
  record('① 1줄에 제목 + "자세히"가 함께 보인다', /지금은 이 기기에만 저장돼요/.test(folded.label ?? '') && /자세히/.test(folded.label ?? ''), folded.label ?? '없음');
  record('① 내 정보 카드가 첫 화면 안(≤200px)', (folded.card?.top ?? 9e9) <= 200, `카드 ${folded.card?.top}px`);
  await shot(p, 'c01-me-folded');

  await expandWarn(p);
  const open = await readBanner();
  /* v23.178 ② — 본문은 경고 한 문장, 1→2→3 문장은 배너 버튼(데모 2단계) 한 곳. */
  record('① 펼치면 본문·버튼이 나온다', open.body === true && /이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요\./.test(open.bodyText ?? '') && /1 백업 파일 저장 → 2 (로그인\(Google·카카오\) → 3 )?복원/.test(open.bodyText ?? ''), (open.bodyText ?? '없음').slice(0, 60));
  record('① 펼친 본문이 경고 한 문장(절차 반복 0)', !/1 백업 파일 저장 → 2 로그인/.test((open.bodyText ?? '').split('아래')[0] ?? ''), (open.bodyText ?? '').slice(0, 40));
  record('① 펼친 데모 안내 한 줄', /데모에서는 계정 연결이 꺼져 있어요/.test(open.demoNote ?? ''), open.demoNote ?? '없음');
  /* v23.98 ① 계약 갱신 — 펼친 본문에 '1 백업 파일 저장' 주 버튼(44px) 행이 생겨 265px → 285px 이하 */
  record('① 펼친 배너도 285px 이하(v23.84 ③ 본문 13px 상향 · v23.89 ① 흐름 문구 · v23.98 ① 1/2 백업 버튼 행)', (open.banner?.h ?? 9e9) <= 285, `${open.banner?.h}px`);
  await shot(p, 'c02-me-expanded');

  await p.getByTestId('guest-warning-toggle').click().catch(() => undefined);
  await p.waitForTimeout(350);
  const again = await readBanner();
  record('① 다시 누르면 1줄로 접힌다', again.body === false && (again.banner?.h ?? 9e9) <= 80, `${again.banner?.h}px · 본문 ${again.body}`);

  /* 버전 */
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
  /* v23.48 — 버전 리터럴 대신 package.json 과 대조(회차마다 올라간다). */
  const pkgVer = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record('⑤ 마이 버전 = package.json', ver === `${pkgVer} (v23.${pkgVer.split('.')[2]})`, `${ver} / pkg ${pkgVer}`);

  /* ② 페이월 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const readPay = () =>
    p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const q = (sel) => dlg.querySelector(sel);
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
      };
      /* v23.84 ④ — 접힌 비교표 제거, 경계 격자('패스에서 열려요')가 비교를 맡는다. */
      const det = q('[data-testid="pro-compare-toggle"]');
      const grid = q('[data-testid="pro-pass-unlocks"]');
      const cells = grid ? [...grid.querySelectorAll('li')] : [];
      const visibleRows = cells.filter((c) => c.getBoundingClientRect().height > 4).length;
      return {
        open: det?.hasAttribute('open') ?? null,
        card: box(q('[data-testid="pro-option-team"]')),
        hint: box(q('[data-testid="pro-free-baseline"]')),
        baseline: box(q('[data-testid="pro-free-baseline"]')),
        summary: box(grid),
        cta: box(q('[data-testid="pro-trial-start"]')?.closest('div.sticky')),
        rows: cells.length,
        visibleRows,
        summaryText: (q('[data-testid="pro-pass-unlocks"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        money: (dlg.innerText.match(/3,900원/g) ?? []).length,
        baselineText: (q('[data-testid="pro-free-baseline"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
  const payFolded = await readPay();
  record('② 중복 5행 비교표 없음(v23.84 ④ 격자로 통합)', payFolded?.open === null && payFolded?.rows === 5, `open ${payFolded?.open} · 격자 칸 ${payFolded?.rows}`);
  record('② 경계 격자 "패스에서 열려요"가 접힘 없이 보인다', payFolded?.visibleRows === 5 && /패스에서 열려요/.test(payFolded?.summaryText ?? ''), `${payFolded?.visibleRows}칸 · ${(payFolded?.summaryText ?? '').slice(0, 30)}`);
  record('② 옵션 카드가 기준 줄·비교표보다 위', (payFolded?.card?.bottom ?? 9e9) <= (payFolded?.baseline?.top ?? 0) && (payFolded?.baseline?.bottom ?? 9e9) <= (payFolded?.summary?.top ?? 0), `카드 ${payFolded?.card?.bottom} ≤ 기준 ${payFolded?.baseline?.top} ≤ 토글 ${payFolded?.summary?.top}`);
  const overlapFolded = payFolded?.hint && payFolded?.cta ? Math.max(0, payFolded.hint.bottom - payFolded.cta.top) : null;
  record('② 옵션 카드 힌트가 고정 CTA에 가리지 않는다', overlapFolded === 0, `힌트 아래 ${payFolded?.hint?.bottom} · CTA 위 ${payFolded?.cta?.top} · 겹침 ${overlapFolded}px`);
  record('② 접힌 채로도 3,900원 기준 줄 한 곳', payFolded?.money === 1 && /지금 베타 · 이 기기만/.test(payFolded?.baselineText ?? '') && /출시 후 1명 결제 · 최대 10명/.test(payFolded?.baselineText ?? ''), `${payFolded?.money}곳 · ${payFolded?.baselineText ?? '없음'}`);
  await shot(p, 'c03-paywall-folded');

  await expandCompare(p);
  const payOpen = await readPay();
  record('② 격자는 펼침 상태와 무관하게 5칸이 모두 보인다', payOpen?.open === null && payOpen?.rows === 5 && payOpen?.visibleRows === 5, `open ${payOpen?.open} · 칸 ${payOpen?.rows}/${payOpen?.visibleRows}`);
  await shot(p, 'c04-paywall-open');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ③ 지도 전환 탭 선택 상태 (국내 일정) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(900);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  await p.waitForTimeout(900);
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-provider-switch').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(1100);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(400);
  }
  const sw = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-provider-switch"]');
    if (!el) return null;
    const parse = (c) => {
      const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
      return m ? m.slice(1, 4).map(Number) : null;
    };
    const lum = ([r, g, b]) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const contrast = (a, b) => {
      const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    };
    const bgOf = (node) => {
      let cur = node;
      while (cur) {
        const c = getComputedStyle(cur).backgroundColor;
        if (c && !/rgba\(0, 0, 0, 0\)/.test(c)) return c;
        cur = cur.parentElement;
      }
      return 'rgb(255, 255, 255)';
    };
    const btns = [...el.querySelectorAll('button')].map((b) => {
      const cs = getComputedStyle(b);
      const bg = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)/.test(cs.backgroundColor) ? cs.backgroundColor : bgOf(b.parentElement);
      return {
        label: (b.textContent ?? '').trim(),
        pressed: b.getAttribute('aria-pressed'),
        bg,
        color: cs.color,
        contrast: Math.round(contrast(parse(cs.color), parse(bg)) * 10) / 10,
        h: Math.round(b.getBoundingClientRect().height),
      };
    });
    return { btns, h: Math.round(el.getBoundingClientRect().height), containerBg: getComputedStyle(el).backgroundColor, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  const active = sw?.btns?.find((b) => b.pressed === 'true');
  const inactive = sw?.btns?.find((b) => b.pressed === 'false');
  record('③ 지도 탭이 3개(기본·구글·카카오) 보인다', (sw?.btns?.length ?? 0) === 3, sw?.text ?? '없음');
  record('③ 선택 탭이 채움색 + 흰 글자', Boolean(active) && /rgb\(255, 255, 255\)/.test(active.color) && !/rgba\(0, 0, 0, 0\)/.test(active.bg), `${active?.label} bg ${active?.bg} · 글자 ${active?.color}`);
  record('③ 선택/비활성 배경이 서로 다르다', Boolean(active && inactive) && active.bg !== inactive.bg, `${active?.bg} ≠ ${inactive?.bg}`);
  record('③ 두 상태 모두 글자 대비 4.5:1 이상', (active?.contrast ?? 0) >= 4.5 && (inactive?.contrast ?? 0) >= 4.5, `선택 ${active?.contrast}:1 · 비활성 ${inactive?.contrast}:1`);
  record('③ 탭 높이 32px 이상', (sw?.btns?.[0]?.h ?? 0) >= 32, `${sw?.btns?.[0]?.h}px`);
  await shot(p, 'c05-map-switch');

  record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  await ctx.close();
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.47 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
