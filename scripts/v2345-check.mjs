/**
 * v23.45 화면 검증 (데모, 390×844)
 *   ① 홈(데모) — 저장 표시 한 줄 유지 · 게스트 전용 '이 기기에 저장 중' 칩은 데모에 없다 · 첫 카드 y300 이내
 *   ② 타임라인 — 예산 칩이 '약 … 남음'(예상 지출 반영), 펼치면 '예상 반영'과 총 예산·기록된 지출, 한 줄 안에 들어온다
 *   ③ 페이월 — 비교표에 '포토북 사진 담기 30장 → 무제한' 행, 표가 CTA 위에서 안 잘림(5행)
 *   ④ 마이 — 버전 0.8.45 (v23.45)
 *   ⑤ pageerror 0
 *
 *   npm run build:demo && node scripts/v2345-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2345');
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
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  await enterGuest(p);
  await p.waitForTimeout(900);

  /* ① 홈(데모) */
  const home = await p.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const note = document.querySelector('[data-testid="home-store-note"]');
    return {
      guide: rect('[data-testid="start-guide"]'),
      noteText: note?.textContent?.trim() ?? null,
      chip: rect('[data-testid="home-store-chip"]'),
      hero: rect('[data-testid="home-hero"]') ?? rect('[data-testid="plan-card"]'),
      body: document.querySelector('main')?.innerText ?? '',
    };
  });
  record('① 데모 저장 표시는 그대로', Boolean(home.guide) && /데모/.test(home.noteText ?? ''), `${home.guide?.h}px · ${home.noteText ?? '없음'}`);
  record('① 데모에는 게스트 저장 칩이 없다', home.chip === null && !/이 기기에 저장 중/.test(home.body), home.chip ? `칩 ${home.chip.w}×${home.chip.h}` : '칩 없음');
  record('① 첫 카드가 밀리지 않는다(y300 이내)', Boolean(home.hero) && home.hero.top <= 300, `y${home.hero?.top}`);
  await shot(p, 'c01-home');

  /* ② 타임라인 — 예산 칩이 예상 지출을 반영 (예상 > 기록 인 일정) */
  const openPlan = async (re) => {
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: re }).first().click();
    await p.getByText('Day 1').first().waitFor({ timeout: 12000 });
    await p.waitForTimeout(900);
  };
  const readBudget = () =>
    p.evaluate(() => {
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) };
      };
      const sum = document.querySelector('[data-testid="timeline-summary"]');
      return {
        summary: rect('[data-testid="timeline-summary"]'),
        chip: rect('[data-testid="budget-chip"]'),
        chipText: document.querySelector('[data-testid="budget-chip"]')?.textContent?.trim() ?? null,
        chipLabel: document.querySelector('[data-testid="budget-chip"]')?.getAttribute('aria-label') ?? null,
        chipOverflow: (() => {
          const el = document.querySelector('[data-testid="budget-chip"]');
          return el ? el.scrollWidth > el.clientWidth + 1 : null;
        })(),
        estimate: document.querySelector('[data-testid="timeline-estimate"]')?.textContent?.trim() ?? null,
        detail: rect('[data-testid="timeline-budget-total"]'),
        rowRight: sum ? Math.round(sum.getBoundingClientRect().right) : null,
      };
    });

  await openPlan(/성수동/);
  const planned = await readBudget();
  record('② 요약 상자는 한 줄(58px 이하)', Boolean(planned.summary) && planned.summary.h <= 58, `${planned.summary?.h}px`);
  record('② 예상 지출이 보인다', /예상 지출/.test(planned.estimate ?? ''), planned.estimate ?? '없음');
  record('② 예상>기록 일정: 칩이 "약 … 남음"', /^약 .*남음$/.test((planned.chipText ?? '').replace(/\s+/g, ' ')), planned.chipText ?? '없음');
  record('② 칩 aria-label 이 "예상 지출 …을 뺀" 설명을 준다', /예상 지출/.test(planned.chipLabel ?? '') && /뺀/.test(planned.chipLabel ?? ''), planned.chipLabel ?? '없음');
  record('② 칩이 잘리지 않고 한 줄 안에 있다', planned.chipOverflow === false && Boolean(planned.chip) && planned.chip.right <= (planned.rowRight ?? 0), `넘침 ${planned.chipOverflow} · 칩 ${planned.chip?.right} ≤ 줄 ${planned.rowRight}`);
  record('② 기본은 접힘(상세 없음)', planned.detail === null, planned.detail ? `${planned.detail.h}px` : '접힘');
  await shot(p, 'c02-plan-budget-collapsed');

  await p.getByTestId('timeline-budget-toggle').click();
  await p.waitForTimeout(450);
  const expanded = await p.evaluate(() => {
    const detail = document.querySelector('[data-testid="timeline-budget-total"]');
    const line = document.querySelector('[data-testid="timeline-budget-planned"]');
    return {
      detailText: detail?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
      plannedText: line?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
    };
  });
  record('② 펼치면 총 예산·기록된 지출', /총 예산/.test(expanded.detailText ?? '') && /기록된 지출/.test(expanded.detailText ?? ''), expanded.detailText ?? '없음');
  record('② 펼친 상세가 "예상 반영" 남은 금액을 밝힌다', /예상 반영/.test(expanded.plannedText ?? ''), expanded.plannedText ?? '없음');
  await shot(p, 'c03-plan-budget-expanded');

  /* 기록된 지출이 예상보다 큰 일정은 기존 문구 그대로(정산 탭과 같은 기준) */
  await openPlan(/오사카/);
  const recorded = await readBudget();
  record('② 기록>예상 일정: 칩은 기존 "… 남음"', /^[^약].*남음$/.test((recorded.chipText ?? '').replace(/\s+/g, ' ')), recorded.chipText ?? '없음');
  record('② 기록>예상 일정: 예상 반영 줄 없음', recorded.detail === null, recorded.detail ? '상세 펼침' : '접힘');

  /* ③ 페이월 — 포토북 행 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1100);
  await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  /* v23.47 ② — 비교표는 기본 접힘. 행 내용을 보는 이 검사는 먼저 펼친다(계약 갱신). */
  const compareToggle = p.getByTestId('pro-compare-summary');
  if (await compareToggle.count()) {
    await compareToggle.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const pay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const q = (sel) => dlg.querySelector(sel);
    const box = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height) } : null);
    const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && /^혜택/.test((d.innerText ?? '').replace(/\s+/g, '')));
    const wrap = grid?.parentElement;
    const rows = wrap ? [...wrap.children].filter((c) => (c.className ?? '').includes('grid-cols-')) : [];
    const photo = rows.find((r) => /포토북/.test(r.innerText ?? ''));
    const cta = q('[data-testid="pro-trial-start"]');
    return {
      rows: rows.length,
      rowTexts: rows.map((r) => (r.innerText ?? '').replace(/\s+/g, ' ').trim()),
      photo: photo ? { text: (photo.innerText ?? '').replace(/\s+/g, ' ').trim(), ...box(photo) } : null,
      tableBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
      cta: box(cta),
      baseline: (q('[data-testid="pro-free-baseline"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  record('③ 비교표에 포토북 행이 있다', Boolean(pay?.photo), pay?.photo?.text ?? '없음');
  record('③ 포토북 행: 무료 30장 → 패스 무제한', /30장/.test(pay?.photo?.text ?? '') && /무제한/.test(pay?.photo?.text ?? ''), pay?.photo?.text ?? '없음');
  record('③ 비교표 5행(머리 포함 6)', (pay?.rows ?? 0) === 6, `${pay?.rows}행`);
  /* 펼친 표는 모달 본문 스크롤로 끝까지 닿는다 — 맨 아래로 내려 잘림이 없는지 본다(v23.47 ②). */
  const clip = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    dlg.scrollTop = dlg.scrollHeight;
    const q = (sel) => dlg.querySelector(sel);
    const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && /^혜택/.test((d.innerText ?? '').replace(/\s+/g, '')));
    const wrap = grid?.parentElement;
    const ctaBar = q('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    return {
      tableBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
      ctaTop: ctaBar ? Math.round(ctaBar.getBoundingClientRect().top) : null,
    };
  });
  record('③ 표 하단이 CTA 위에서 잘리지 않는다(끝까지 스크롤)', Boolean(clip) && (clip.tableBottom ?? 9e9) <= (clip.ctaTop ?? 0), `표 ${clip?.tableBottom} ≤ CTA ${clip?.ctaTop}`);
  record('③ 기준 줄은 그대로', /지금은 전부 무료/.test(pay?.baseline ?? '') && /3,900원/.test(pay?.baseline ?? ''), pay?.baseline ?? '없음');
  await shot(p, 'c04-paywall');

  /* ④ 마이 — 버전 */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  const advToggle = p.getByTestId('me-advanced-toggle');
  if (await advToggle.count()) {
    await advToggle.scrollIntoViewIfNeeded().catch(() => undefined);
    await advToggle.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
  /* v23.46: 회차마다 이 줄을 고치지 않게 package.json 과 대조한다(v23.44 ① 과 같은 방식). */
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record(`④ 마이 버전 표기 = package.json ${pkgVersion}`, String(ver).startsWith(`${pkgVersion} (`), String(ver));
  await shot(p, 'c05-mypage');
  record('⑤ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  await ctx.close();
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.45 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
