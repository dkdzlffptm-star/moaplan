/**
 * v23.44 화면 검증 (데모, 390×844)
 *   ① 홈(데모) — '데모' 저장 표시 한 줄은 그대로(게스트 토스트는 라이브에서 검사) · 첫 카드 y282 유지
 *   ② 타임라인 — 요약 상자가 한 줄(≤56px), 칩·꺾쇠가 첫 줄, 상세는 접힘 → 꺾쇠로 펼치면 총 예산·기록된 지출
 *   ③ 페이월 — 기준 줄이 비교표 머리 바로 위, 3,900원은 '출시 후' 맥락에서만, 표·카드가 CTA 위에서 안 잘림
 *   ④ 마이 › 고급 — 백업·복원 사이 '가져오기 위치' 한 줄(높이 ≤26px, 잘림 없음)
 *   ⑤ 버전 표기 0.8.44 (v23.44) · pageerror 0
 *
 *   npm run build:demo && node scripts/v2344-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2344');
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
  const ctx = await newCtx();
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', '');
      /* 회귀 검사는 '이미 쓰던 사용자'로 — 초보자 투어 딤이 클릭을 가로채지 않게(v2341 과 같은 방식). */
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
      pwa: rect('[data-testid="home-pwa-hint"]'),
      hero: rect('[data-testid="home-hero"]') ?? rect('[data-testid="plan-card"]'),
      footer: rect('[data-testid="home-store-footer"]'),
      body: document.querySelector('main')?.innerText ?? '',
    };
  });
  record('① 데모 빌드는 저장 표시를 유지한다', Boolean(home.guide) && /데모/.test(home.noteText ?? ''), `${home.guide?.h}px · ${home.noteText ?? '없음'}`);
  record('① 배너 한 줄 높이 52px 이하', Boolean(home.guide) && home.guide.h <= 52, `${home.guide?.h}px`);
  record('① 데모 화면에 게스트 토스트가 끼어들지 않는다', !/이 브라우저에 저장돼요/.test(home.body), '토스트 문구 없음');
  record('① 첫 카드 y282 유지(밀림 없음)', Boolean(home.hero) && home.hero.top <= 300, `y${home.hero?.top}`);
  record('① 데모 PWA 안내는 배너 안(32px)', Boolean(home.pwa) && home.pwa.w >= 32 && home.pwa.h >= 32, `${home.pwa?.w}×${home.pwa?.h}`);
  await shot(p, 'c01-home');

  /* ② 타임라인 — 예산 접이식 */
  await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
  await p.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await p.waitForTimeout(900);
  const collapsed = await p.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const sum = document.querySelector('[data-testid="timeline-summary"]');
    return {
      summary: rect('[data-testid="timeline-summary"]'),
      rows: sum ? sum.children.length : 0,
      chip: rect('[data-testid="budget-chip"]'),
      chipText: document.querySelector('[data-testid="budget-chip"]')?.textContent?.trim() ?? null,
      toggle: rect('[data-testid="timeline-budget-toggle"]'),
      detail: rect('[data-testid="timeline-budget-total"]'),
      estimate: rect('[data-testid="timeline-estimate"]'),
      edit: rect('[data-testid="timeline-edit-toggle"]'),
      liveBarTop: rect('[data-testid="live-bar"]')?.top ?? null,
    };
  });
  record('② 요약 상자가 한 줄(56px 이하)', Boolean(collapsed.summary) && collapsed.summary.h <= 56, `${collapsed.summary?.h}px · 자식 ${collapsed.rows}개`);
  record('② 칩이 첫 줄에 있고 32px(터치)', Boolean(collapsed.chip) && collapsed.chip.h >= 32 && collapsed.chip.top <= (collapsed.summary?.top ?? 0) + 12, `${collapsed.chip?.h}px top${collapsed.chip?.top}`);
  record('② 상세는 기본으로 접혀 있다', collapsed.detail === null, collapsed.detail ? `${collapsed.detail.h}px 보임` : '없음');
  record('② 예상 지출·편집 버튼이 같은 줄', Boolean(collapsed.estimate) && Boolean(collapsed.edit) && Math.abs((collapsed.estimate?.top ?? 0) - (collapsed.edit?.top ?? 0)) < 24, `예상 ${collapsed.estimate?.top} · 편집 ${collapsed.edit?.top}`);
  /* 칩과 꺾쇠 사이 간격 0 이상, 서로 겹치지 않는다 */
  record('② 칩·꺾쇠·편집 버튼이 겹치지 않는다', Boolean(collapsed.chip && collapsed.toggle && collapsed.edit) && collapsed.toggle.right <= collapsed.chip.left + 1 && collapsed.chip.right <= collapsed.edit.left + 1, `꺾쇠 ${collapsed.toggle?.right} ≤ 칩 ${collapsed.chip?.left} · 칩 ${collapsed.chip?.right} ≤ 편집 ${collapsed.edit?.left}`);
  await shot(p, 'c02-plan-budget-collapsed');

  let clickError = null;
  const expanded = await p
    .getByTestId('timeline-budget-toggle')
    .click({ timeout: 8000 })
    .catch((e) => {
      clickError = String(e?.message ?? e).slice(0, 160);
    })
    .then(async () => {
      await p.waitForTimeout(500);
      return p.evaluate(() => {
        const el = document.querySelector('[data-testid="timeline-budget-total"]');
        const sum = document.querySelector('[data-testid="timeline-summary"]');
        return {
          text: el?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
          h: el ? Math.round(el.getBoundingClientRect().height) : null,
          summaryH: sum ? Math.round(sum.getBoundingClientRect().height) : null,
          toggleHit: (() => {
            const t = document.querySelector('[data-testid="timeline-budget-toggle"]');
            if (!t) return null;
            const r = t.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return Boolean(hit && (t === hit || t.contains(hit)));
          })(),
        };
      });
    })
    .catch(() => null);
  record('② 꺾쇠를 누르면 총 예산·기록된 지출이 보인다', Boolean(expanded?.text) && /총 예산/.test(expanded.text) && /기록된 지출/.test(expanded.text), (expanded?.text ?? '없음') + (clickError ? ` · 클릭 오류: ${clickError}` : ''));
  record('② 꺾쇠 터치 영역이 눌린다(오터치 없음)', expanded?.toggleHit === true, `hit ${expanded?.toggleHit}`);
  await shot(p, 'c03-plan-budget-expanded');
  await p.getByTestId('timeline-budget-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ③ 페이월 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1100);
  await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  /* v23.47 ② — 비교표(5행)는 기본 접힘이라, 행 배치를 보는 이 검사는 먼저 펼친다(계약 갱신). */
  const compareToggle = p.getByTestId('pro-compare-summary');
  if (await compareToggle.count()) {
    await compareToggle.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const pay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const q = (sel) => dlg.querySelector(sel);
    const box = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null);
    const base = q('[data-testid="pro-free-baseline"]');
    const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && /^혜택/.test((d.innerText ?? '').replace(/\s+/g, '')));
    const wrap = grid?.parentElement;
    const cta = q('[data-testid="pro-trial-start"]');
    const option = q('[data-testid="pro-option-team"]');
    const note = q('[data-testid="pro-beta-note"]');
    const lines = [...dlg.querySelectorAll('*')]
      .filter((el) => el.children.length === 0 && /3,900원/.test(el.textContent ?? ''))
      .filter((el) => !el.closest('details:not([open])'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top < 830 && r.bottom > 0;
      })
      .map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '));
    return {
      baseline: { ...box(base), text: base?.textContent?.trim().replace(/\s+/g, ' ') ?? null },
      summary: box(q('[data-testid="pro-compare-summary"]')),
      head: box(grid),
      cta: box(cta),
      option: box(option),
      note: box(note),
      tableBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
      tableRows: wrap ? [...wrap.children].filter((c) => (c.className ?? '').includes('grid-cols-')).length : 0,
      moneyLines: lines,
      koMoney: (dlg.innerText.match(/3,900원/g) ?? []).length,
    };
  });
  /* v23.47 ② — 기준 줄은 비교표 토글보다 위에 있다(표를 접어도 가격 기준은 보인다).
     v23.59 ① 계약 갱신 — 기준 줄과 토글 사이에 팀 패스 명분 예시 한 줄(pro-pass-example)이 들어갔다.
     v23.64 ① 계약 갱신 — 기준 줄을 경계 카드(pro-compare-glance) **맨 위**로 옮겼다(고정 CTA 에
     반쯤 가려지던 것을 없앰). 그래서 기준→토글 사이는 '예시 한 줄'이 아니라 **경계 카드 한 장**이고,
     기준 줄은 여전히 토글·접힘 표보다 위에서 먼저 읽힌다. */
  const cardBox = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-compare-glance"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
  });
  const exampleBox = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-pass-example"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
  });
  record(
    '③ 기준 줄이 비교표 토글 위(경계 카드 맨 위)에 있다',
    Boolean(pay?.baseline?.text) && (pay?.baseline?.bottom ?? 9999) <= (pay?.summary?.top ?? 0) + 2 && (pay?.summary?.top ?? 0) - (pay?.baseline?.bottom ?? 0) <= (Number(cardBox?.h ?? 0) + Number(exampleBox?.h ?? 0) + 16) && (cardBox?.h ?? 999) <= 260 && (exampleBox?.h ?? 0) <= 70,
    `기준 ${pay?.baseline?.bottom} → 카드 ${cardBox?.h ?? 0}px + 예시 ${exampleBox?.h ?? 0}px → 토글 ${pay?.summary?.top}`,
  );
  record('③ 기준 줄이 "지금은 전부 무료 · 정식 출시 후 … 3,900원"', /지금은 전부 무료/.test(pay?.baseline?.text ?? '') && /정식 출시 후/.test(pay?.baseline?.text ?? '') && /3,900원/.test(pay?.baseline?.text ?? ''), pay?.baseline?.text ?? '없음');
  record('③ 한 쪽으로 삐져나오지 않는다(한 줄)', Boolean(pay?.baseline) && pay.baseline.h <= 32 && pay.baseline.w <= 358, `h ${pay?.baseline?.h} · w ${pay?.baseline?.w}`);
  record('③ 보이는 3,900원은 모두 출시 후 맥락', Boolean(pay) && pay.moneyLines.every((line) => /출시 후|정식 출시/.test(line)), `${pay?.koMoney}회 · ${JSON.stringify(pay?.moneyLines ?? [])}`);
  /* 펼친 표·옵션 카드는 모달 본문 스크롤로 끝까지 닿는다 — 맨 아래로 내려 잘림이 없는지 본다(v23.47 ②). */
  const clip = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    dlg.scrollTop = dlg.scrollHeight;
    const q = (sel) => dlg.querySelector(sel);
    const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && /^혜택/.test((d.innerText ?? '').replace(/\s+/g, '')));
    const wrap = grid?.parentElement;
    const ctaBar = q('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const r = (el) => (el ? Math.round(el.getBoundingClientRect().bottom) : null);
    return {
      tableBottom: r(wrap),
      tableRows: wrap ? [...wrap.children].filter((c) => (c.className ?? '').includes('grid-cols-')).length : 0,
      optionBottom: r(q('[data-testid="pro-option-team"]')),
      ctaTop: ctaBar ? Math.round(ctaBar.getBoundingClientRect().top) : null,
    };
  });
  record('③ 비교표 5행·옵션 카드가 CTA 위에서 안 잘림(끝까지 스크롤)', Boolean(clip) && clip.tableRows >= 6 && clip.tableBottom <= (clip.ctaTop ?? 0) && (clip.optionBottom ?? 9e9) <= (clip.ctaTop ?? 0), `행 ${clip?.tableRows} · 표 ${clip?.tableBottom} · 카드 ${clip?.optionBottom} ≤ CTA ${clip?.ctaTop}`);
  /* v23.62 계약 갱신 — v23.62 ② 에서 고지를 CTA **아래**로 내렸다(자동 결제 오해 제거). */
  record(
    '③ 고지가 CTA 바로 아래에 붙어 있다',
    Boolean(pay) && (pay?.note?.top ?? -9e9) >= ((pay?.cta?.bottom ?? 9e9) - 2) && ((pay?.note?.bottom ?? 9e9) - (pay?.cta?.bottom ?? 0)) <= 60,
    `CTA ${pay?.cta?.top}~${pay?.cta?.bottom} · 고지 ${pay?.note?.top}~${pay?.note?.bottom}`,
  );
  await shot(p, 'c04-paywall');

  /* ④ 마이 › 고급 — 백업 안내 한 줄 */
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
  const adv = await p.evaluate(() => {
    const hint = document.querySelector('[data-testid="me-backup-hint"]');
    if (!hint) return null;
    hint.scrollIntoView({ block: 'center' });
    const r = hint.getBoundingClientRect();
    const rows = [...document.querySelectorAll('[data-testid="me-advanced-body"] > button, [data-testid="me-advanced-body"] > div')].map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40));
    return {
      text: hint.textContent?.trim().replace(/\s+/g, ' ') ?? null,
      h: Math.round(r.height),
      lines: (() => {
        const range = document.createRange();
        range.selectNodeContents(hint);
        return [...new Set([...range.getClientRects()].filter((x) => x.height > 4).map((x) => Math.round(x.top)))].length;
      })(),
      overflowX: hint.scrollWidth > hint.clientWidth + 1,
      order: rows,
      ver: (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null,
    };
  });
  record('④ 백업 안내가 있어요(가져오기 위치)', Boolean(adv?.text) && /백업 파일에서 복원/.test(adv.text ?? ''), adv?.text ?? '없음');
  record('④ 안내가 한 줄이고 넘치지 않는다', Boolean(adv) && adv.lines === 1 && adv.overflowX === false, `${adv?.lines}줄 · h${adv?.h} · 넘침 ${adv?.overflowX}`);
  record('④ 안내가 백업 줄과 복원 줄 사이', Boolean(adv) && adv.order.findIndex((t) => /백업 파일 저장/.test(t)) < adv.order.findIndex((t) => /백업 파일에서 복원/.test(t)), (adv?.order ?? []).join(' | '));
  await shot(p, 'c05-mypage-advanced');
  /* v23.45 — 버전 리터럴 계약을 'package.json 과 일치'로 바꾼다(회차마다 이 줄만 고치던 것). */
  const pkgVer = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record('⑤ 마이 버전 표기 = package.json', new RegExp(`^${pkgVer.replace(/\./g, '\\.')} \\(v23\\.\\d+\\)$`).test(adv?.ver ?? ''), String(adv?.ver));
  record('⑤ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  await ctx.close();
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.44 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
