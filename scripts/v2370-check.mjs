/**
 * v23.70 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 목적 한 줄 — '함께 짜고 장소 투표하는 여행·모임 일정 · 지도·정산' (한 줄 · 12px급 · 협업/투표/일정/지도/정산)
 *   ② 빈 일정 CTA — 1차 '첫 장소 추가' 하나(브랜드 채움·48px·전체 폭) · 게스트 한 줄 '로그인 없이 바로 시작'
 *      이 그 아래 · AI 10초 코스는 테두리 보조(흰 배경·브랜드 글자·44px) · 보조 칩 3개 한 줄 · 넘침 0
 *   ③ 게스트 시트 — 3단계 상태(백업 저장 전/확인 전/완료 · 로그인 전 · 복원 남음) + 로그인 직전 재안내 · h ≤ 743 · 내부 스크롤 0
 *   ④ 계정(비게스트) 빈 일정에는 게스트 한 줄이 없다
 *   ⑤ 팀 패스 — pro-positioning + 기능 단위 2열 대비(2회 이후→무제한·3장 이후→무제한·정산 CSV·PDF·복사·오프라인 팩·포토북 30장 이후) · 경계 카드 CTA 위
 *   ⑥ 로그인 직후 홈 '게스트 일정 가져오기' 카드에 3단계 상태(1 백업 저장 전/완료 → 2 로그인 완료 → 3 복원 남음/완료)
 *   ⑦ 복원 완료 배너 — 새로 고침 뒤 마이 맨 위 '백업 복원 완료 — 이제 계정에 저장돼요' · 확인으로 닫힘
 *   ⑧ 지도 카드 — 길찾기 한계 한 줄('대중교통·운전 시간은 계산하지 않아요') · 폴백 안내 여백·title 툴팁(요청 차단 폴백)
 *   ⑨ 버전 0.8.70 (v23.70) · ⑩ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2370
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2370');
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
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(240);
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
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};
const GOOGLE_SESSION = { provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null };
const setSession = async (p, session) => {
  await p.evaluate((s) => {
    if (s === null) localStorage.removeItem('moaplan.demo.session.v1');
    else localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(s));
  }, session);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  const guestSession = await p.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('moaplan.demo.session.v1') ?? 'null');
    } catch {
      return null;
    }
  });

  /* ① 홈 목적 한 줄 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const purpose = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-purpose"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), fs: parseFloat(cs.fontSize), lines: Math.round(r.height / lh), scrollW: document.documentElement.scrollWidth };
    });
    record(
      `① ${w}px — 홈 목적 한 줄 '링크로 함께 짜고 장소 투표 · 여행·모임 일정·지도·N빵 정산' · 한 줄 · 넘침 0`,
      Boolean(purpose) && purpose.text === '링크로 함께 짜고 장소 투표 · 여행·모임 일정·지도·N빵 정산' && purpose.lines === 1 && purpose.h <= 18 && purpose.fs <= 12.5 && purpose.scrollW <= w,
      purpose ? `"${purpose.text}" · h=${purpose.h} lines=${purpose.lines} fs=${purpose.fs} scrollW=${purpose.scrollW}` : '없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await shot(p, '01-home-purpose');

  /* ② 빈 일정 CTA — 새 오사카 일정(빈 상태) 만들기 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  const emptyHash = await p.evaluate(() => location.hash);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(600);
    if (!(await p.getByTestId('timeline-add-first').count())) {
      await p.goto(`${BASE}/${emptyHash}`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1800);
    }
    const cta = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight) };
      };
      return {
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), note: one('empty-guest-note'),
        memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'),
        flow: one('empty-flow'), scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `② ${w}px — 1차 행동 하나(첫 장소 추가) · 브랜드 채움 · 흰 글자 · 48px 이상 · 전체 폭`,
      Boolean(cta.add) && cta.add.bg === 'rgb(49, 134, 255)' && cta.add.color === 'rgb(255, 255, 255)' && cta.add.h >= 48 && cta.add.w >= 260,
      cta.add ? `장소 ${cta.add.w}×${cta.add.h}@${cta.add.left} · bg ${cta.add.bg} · fs ${cta.add.fs}` : '없음',
    );
    record(
      `② ${w}px — 게스트 한 줄(로그인 없이 바로 시작)이 첫 버튼 바로 아래 · AI 코스 위 · 넘침 0`,
      Boolean(cta.note) && /로그인 없이 바로 시작/.test(cta.note?.text ?? '') && cta.note.top >= cta.add.bottom && cta.note.bottom <= (cta.ai?.top ?? 9999) && cta.note.right <= w && cta.note.fs <= 12,
      cta.note ? `"${cta.note.text}" ${cta.note.w}×${cta.note.h}@${cta.note.top}` : '없음',
    );
    record(
      `② ${w}px — AI 10초 코스는 테두리 보조(흰 배경·브랜드 글자·44px 이상) · 첫 버튼 아래`,
      Boolean(cta.ai) && cta.ai.bg === 'rgb(255, 255, 255)' && cta.ai.color === 'rgb(49, 134, 255)' && cta.ai.h >= 44 && cta.ai.top >= cta.add.bottom && cta.ai.w >= 260,
      cta.ai ? `AI ${cta.ai.w}×${cta.ai.h}@${cta.ai.top} · bg ${cta.ai.bg} · fg ${cta.ai.color}` : '없음',
    );
    const secondary = [cta.memo, cta.map, cta.course].filter(Boolean);
    record(
      `② ${w}px — 보조 3개(메모 추가 · 지도에서 선택 · 공개 코스)는 가벼운 글자 칩 · 한 줄 · AI 버튼 아래`,
      /* v23.75 ③ — 알약 배경 대신 가벼운 글자 칩(투명 배경) · 11.5px. */ secondary.length === 3 && secondary.every((b) => b.bg === 'rgba(0, 0, 0, 0)' && b.color === 'rgb(78, 89, 104)' && b.h <= 36 && b.fs <= 12 && b.fw <= 600) && Math.abs(cta.memo.top - cta.course.top) <= 1 && cta.memo.top >= cta.ai.bottom && cta.scrollW <= w,
      secondary.length ? secondary.map((b) => `${b.text} ${b.w}×${b.h}/${b.fs}px`).join(' · ') : '없음',
    );
    record(
      `② ${w}px — 흐름 안내가 첫 버튼 위 · 가로 넘침 0`,
      (cta.flow?.bottom ?? 9999) <= (cta.add?.top ?? 0) && cta.scrollW <= w,
      `흐름 아래 ${cta.flow?.bottom} ≤ 버튼 ${cta.add?.top} · scrollW=${cta.scrollW}`,
    );
    if (w === 390) await shot(p, '02-empty-cta');
  }

  /* ③ 게스트 시트 — 3단계 상태(백업 저장 전) + 로그인 직전 3단계 재안내 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.backup.confirmedAt');
      localStorage.removeItem('moaplan.backup.count');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const backupBtn = document.querySelector('[data-testid="guest-sheet-backup"]');
    if (!dlg || !steps || !path) return { dlg: Boolean(dlg), steps: Boolean(steps), path: Boolean(path) };
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) };
    };
    const pr = rect(path);
    const nr = rect(note);
    const br = backupBtn ? rect(backupBtn) : null;
    return {
      dlg: true,
      steps: Boolean(steps),
      stepsText: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      stepsH: steps ? Math.round(steps.getBoundingClientRect().height) : null,
      pathText: (path.innerText ?? '').replace(/\s+/g, ' ').trim(),
      path: pr,
      noteBottom: nr.bottom,
      backupTop: br?.top ?? null,
      hasBar: Boolean(document.querySelector('[data-testid="guest-sheet-steps-bar"]')),
      hasLoginSteps: Boolean(document.querySelector('[data-testid="guest-sheet-login-steps"]')),
      dialog: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "③ 게스트 시트 — 진행 막대 + 한 줄 상태: '1 백업 저장 전 → 2 로그인 전 → 3 복원 남음' · h ≤ 26",
    Boolean(sheet.dlg) && sheet.hasBar === true && /1 백업 저장 전/.test(sheet.stepsText ?? '') && /2 로그인 전/.test(sheet.stepsText ?? '') && /3 복원 남음/.test(sheet.stepsText ?? '') && (sheet.stepsH ?? 99) <= 26,
    sheet.dlg ? `"${sheet.stepsText}" h=${sheet.stepsH}` : '시트 없음',
  );
  record(
    '③ 게스트 시트 — 경로 한 줄(다운로드 › moaplan-backup-날짜.json → 마이 › 백업 파일에서 복원) · 중복 3단계 띠 없음(v23.84 ①)',
    Boolean(sheet.dlg) && sheet.hasLoginSteps === false && /다운로드/.test(sheet.pathText ?? '') && /moaplan-backup/.test(sheet.pathText ?? '') && /백업 파일에서 복원/.test(sheet.pathText ?? '') && sheet.path.top > sheet.noteBottom && (sheet.backupTop === null || sheet.path.bottom <= sheet.backupTop) && (sheet.path?.right ?? 999) <= 390,
    sheet.dlg ? `"${sheet.pathText.slice(0, 70)}" ${sheet.path?.w ?? '-'}×${sheet.path?.h ?? '-'}@${sheet.path?.top} · 안내카드 아래끝 ${sheet.noteBottom} · 버튼 위 ${sheet.backupTop}` : '시트 없음',
  );
  record(
    '③ 한 줄이 늘어도 시트가 화면 안(내부 스크롤 0 · h ≤ 743)',
    Boolean(sheet.dlg) && (sheet.dialog?.scrollH ?? 9999) <= (sheet.dialog?.clientH ?? 0) + 1 && (sheet.dialog?.h ?? 9999) <= 743 && sheet.scrollW <= 390,
    sheet.dialog ? `시트 h=${sheet.dialog.h} scrollH=${sheet.dialog.scrollH} clientH=${sheet.dialog.clientH}` : '없음',
  );
  await shot(p, '03-guest-sheet-login-steps');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* 백업 저장을 확인한 뒤에는 첫 단계가 '완료'로 바뀐다 — 상태가 실제로 갈리는지 확인 */
  await p.evaluate(() => {
    try {
      const now = new Date().toISOString();
      localStorage.setItem('moaplan.backup.lastAt', now);
      localStorage.setItem('moaplan.backup.confirmedAt', now);
    } catch {
      /* ignore */
    }
  });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  if (await p.getByTestId('guest-warning-toggle').count()) {
    await p.getByTestId('guest-warning-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  if (await p.getByTestId('me-guest-save-info').count()) {
    await p.getByTestId('me-guest-save-info').first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const sheet2 = await p.evaluate(() => {
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const dlg = document.querySelector('[role="dialog"]');
    return {
      dlg: Boolean(dlg),
      text: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: steps ? Math.round(steps.getBoundingClientRect().height) : null,
    };
  });
  record(
    "③ 백업 저장을 확인하면 첫 단계가 '1 백업 저장 완료'로 바뀐다 · 한 줄 유지",
    sheet2.dlg && /1 백업 저장 완료/.test(sheet2.text ?? '') && /2 로그인 전/.test(sheet2.text ?? '') && /3 복원 남음/.test(sheet2.text ?? '') && (sheet2.h ?? 99) <= 26,
    sheet2.dlg ? `"${sheet2.text}" h=${sheet2.h}` : '시트 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 비게스트(계정) — 빈 일정에 게스트 한 줄이 없다 */
  await setSession(p, GOOGLE_SESSION);
  await p.goto(`${BASE}/${emptyHash}`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const nonGuest = await p.evaluate(() => ({
    note: Boolean(document.querySelector('[data-testid="empty-guest-note"]')),
    add: Boolean(document.querySelector('[data-testid="timeline-add-first"]')),
  }));
  record(
    "④ 계정(비게스트) 빈 일정 — '로그인 없이 바로 시작' 한 줄이 없다 · 첫 장소 추가는 그대로",
    nonGuest.add && nonGuest.note === false,
    `add=${nonGuest.add} note=${nonGuest.note}`,
  );

  /* ⑤ 팀 패스 한 줄 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const passBtn = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await passBtn.count()) {
    await passBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  const pro = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-positioning"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    const chip = document.querySelector('[data-testid="pro-cta-beta-chip"]');
    const baseline = document.querySelector('[data-testid="pro-free-baseline"]');
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      lines: Math.round(el.getBoundingClientRect().height / lh),
      chip: (chip?.innerText ?? '').trim(),
      baseline: (baseline?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  const passDetail = await p.evaluate(() => {
    const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const cta = document.querySelector('[role="dialog"] .sticky');
    const g = glance?.getBoundingClientRect();
    const c = cta?.getBoundingClientRect();
    const items = unlocks ? [...unlocks.querySelectorAll('li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()) : [];
    return {
      unlockText: (unlocks?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      items,
      grid: unlocks ? Boolean(unlocks.querySelector('ul.grid-cols-2')) : false,
      glanceH: g ? Math.round(g.height) : null,
      glanceBottom: g ? Math.round(g.bottom) : null,
      ctaTop: c ? Math.round(c.top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "⑤ 경계 카드 '패스에서 열려요' — 기능 단위 2열 대비(무료 한도 → 팀 패스)",
    passDetail.grid && passDetail.items.length === 5 && [/^AI 코스\s*2회↑ 무제한$/, /^영수증\s*3장↑ 무제한$/, /^정산 리포트\s*CSV·PDF$/, /^오프라인팩\s*저장·열람$/, /^포토북 사진 담기\s*30장↑ 무제한$/].every((re) => passDetail.items.some((t) => re.test(t))),
    `항목 ${passDetail.items.length}개 · ${passDetail.items.join(' / ').slice(0, 120)}`,
  );
  record(
    '⑤ 경계 카드가 CTA 위에 들어오고 높이 예산(≤260) 안 · 가로 넘침 0',
    (passDetail.glanceH ?? 999) <= 260 && (passDetail.glanceBottom ?? 9999) <= (passDetail.ctaTop ?? 0) && passDetail.scrollW <= 390,
    `카드 h=${passDetail.glanceH} · 아래 ${passDetail.glanceBottom} ≤ CTA ${passDetail.ctaTop}`,
  );
  record(
    "⑤ 팀 패스 한 줄 — '한도 없이 · 정산 리포트 CSV·PDF · 오프라인 팩'까지 말한다 · 2~3줄 · 베타 칩 유지",
    Boolean(pro) && /한도 없이/.test(pro?.text ?? '') && /CSV·PDF/.test(pro?.text ?? '') && /오프라인 팩/.test(pro?.text ?? '') && /링크 하나로/.test(pro?.text ?? '') && /일행과 함께/.test(pro?.text ?? '') && (pro?.lines ?? 0) >= 1 && (pro?.lines ?? 9) <= 3 && /베타 · 실결제 없이 30일/.test(pro?.chip ?? '') && /3,900원/.test(pro?.baseline ?? ''),
    pro ? `l${pro.lines} "${pro.text.slice(0, 70)}" · 칩 "${pro.chip}"` : '없음',
  );
  await shot(p, '05-paywall-positioning');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 로그인 직후 홈 게스트 가져오기 3단계 */
  await p.evaluate(() => localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() })));
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1600);
  }
  await p.waitForTimeout(700);
  const imp = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="home-guest-import"]');
    const steps = document.querySelector('[data-testid="home-guest-import-steps"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return { text: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(), cardW: Math.round(r.width), stepsH: steps ? Math.round(steps.getBoundingClientRect().height) : null };
  });
  record(
    '⑥ 로그인 직후 홈 — 게스트 가져오기 카드 3단계 상태(1 백업 저장 완료 → 2 로그인 완료 → 3 복원 남음)',
    Boolean(imp) && /1 백업 저장 완료/.test(imp?.text ?? '') && /2 로그인 완료/.test(imp?.text ?? '') && /3 복원 남음/.test(imp?.text ?? '') && (imp?.cardW ?? 999) <= 390,
    imp ? `"${imp.text}" · 카드 ${imp.cardW}px` : '없음',
  );
  await shot(p, '06-home-guest-import-steps');
  /* 복원을 마친 뒤에는 3단계가 '복원 완료'로 바뀐다 — 같은 카드에서 상태가 갈리는지 확인 */
  await p.evaluate(() => localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 1개 · 장소 3곳' })));
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  await p.waitForTimeout(600);
  const impDone = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-import-steps"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  });
  record(
    "⑥ 복원을 마치면 3단계가 '3 복원 완료'로 바뀐다",
    /1 백업 저장 완료/.test(impDone ?? '') && /2 로그인 완료/.test(impDone ?? '') && /3 복원 완료/.test(impDone ?? ''),
    impDone ?? '없음',
  );
  await p.evaluate(() => localStorage.removeItem('moaplan.guestImport.v1'));
  await p.evaluate(() => localStorage.removeItem('moaplan.restoreComplete.v1'));

  /* ⑦ 복원 완료 배너 */
  await p.evaluate(() => localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 1개 · 장소 3곳' })));
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const notice = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-complete-notice"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), w: Math.round(r.width) };
  });
  record(
    "⑦ 새로 고침 뒤 마이 맨 위 — '백업 복원 완료 — 이제 계정에 저장돼요' 배너(요약 포함)",
    Boolean(notice) && /백업 복원 완료/.test(notice?.text ?? '') && /이제 계정에 저장돼요/.test(notice?.text ?? '') && /일정 1개 · 장소 3곳/.test(notice?.text ?? '') && (notice?.w ?? 999) <= 390,
    notice ? `"${notice.text.slice(0, 70)}" ${notice.w}×${notice.h}@${notice.top}` : '없음',
  );
  await shot(p, '07-restore-complete-notice');
  const dismiss = p.getByTestId('restore-complete-dismiss');
  if (await dismiss.count()) {
    await dismiss.first().click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const afterDismiss = await p.evaluate(() => ({
    gone: !document.querySelector('[data-testid="restore-complete-notice"]'),
    flag: localStorage.getItem('moaplan.restoreComplete.v1'),
  }));
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const afterReload = await p.evaluate(() => !document.querySelector('[data-testid="restore-complete-notice"]'));
  record(
    '⑦ 확인을 누르면 배너가 사라지고 다시 떠도 뜨지 않는다',
    afterDismiss.gone && afterDismiss.flag === null && afterReload === true,
    `gone=${afterDismiss.gone} flag=${afterDismiss.flag} reload=${afterReload}`,
  );

  /* ⑧ 지도 카드 — 길찾기 한계 한 줄 + 폴백 안내 여백·title 툴팁(요청 차단으로 폴백 고정) */
  {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx2.addInitScript(initScript);
    await ctx2.route(/maps\.googleapis\.com/, (r) => r.abort());
    const p2 = await ctx2.newPage();
    await enterGuest(p2);
    await openPlan(p2, /성수동/);
    const mapTab2 = p2.getByTestId('plan-subtab-map');
    if (await mapTab2.count()) {
      await mapTab2.click().catch(() => undefined);
      await p2.waitForTimeout(1400);
    }
    for (let i = 0; i < 10; i += 1) {
      if (await p2.getByTestId('map-note').count()) break;
      const ob = p2.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) {
        await ob.click().catch(() => undefined);
        await p2.waitForTimeout(800);
      }
      await p2.evaluate(() => window.scrollBy(0, 320));
      await p2.waitForTimeout(300);
    }
    await p2.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p2.waitForTimeout(900);
    const map = await p2.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), fs: parseFloat(cs.fontSize), title: el.getAttribute('title') ?? '' };
      };
      return {
        limit: one('map-transit-limit'),
        line: one('map-note-default-line'),
        notice: one('map-route-fallback-notice'),
        link: one('map-google-route'),
        note: one('map-note'),
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });

    /* v23.73 ① 계약 갱신 — 기본 줄·배지·근거는 접이식 메타 아코디언 안으로. 펼쳐서 기본 줄·eta 배지를 읽는다. */
    const metaBtn2 = p2.getByTestId('map-meta-toggle').first();
    if (await p2.getByTestId('map-meta-toggle').count()) {
      await metaBtn2.click().catch(() => undefined);
      await p2.waitForTimeout(450);
    }
    const metaOpenMap = await p2.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), color: cs.color, bg: cs.backgroundColor, fs: parseFloat(cs.fontSize) };
      };
      return { line: one('map-note-default-line'), eta: one('map-badge-eta'), limit: one('map-transit-limit'), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')) };
    });
    map.line = metaOpenMap.line;
    map.eta = metaOpenMap.eta;
    map.limit = metaOpenMap.limit ?? map.limit;
    map.metaBody = metaOpenMap.body;
    record(
      "⑧ 지도 카드 기본 안내 — '구간을 누르면 지도 앱 길찾기 · 대중교통·운전 시간은 계산하지 않아요' 한 줄",
      Boolean(map.limit) && /구간을 누르면 지도 앱 길찾기/.test(map.limit?.text ?? '') && /대중교통·운전 시간은 계산하지 않아요/.test(map.limit?.text ?? '') && (map.limit?.h ?? 99) <= 40 && (map.limit?.right ?? 999) <= 390 && map.limit.top >= (map.line?.bottom ?? 0) - 1,
      map.limit ? `"${map.limit.text}" ${map.limit.w}×${map.limit.h}@${map.limit.top} · fs=${map.limit.fs}` : '없음',
    );
    record(
      '⑧ 기존 하단 한 줄(번호 핀을 누르면 · 배지를 누르면 근거)과 폴백 카드(여백·title 툴팁·32px 링크)',
      /번호 핀을 누르면 장소 정보/.test(map.line?.text ?? '') && /배지를 누르면 근거/.test(map.line?.text ?? '') && (map.line?.h ?? 99) <= 30 && Boolean(map.notice) && /구글맵이 지금 안 떠서예요/.test(map.notice?.title ?? '') && (map.link?.h ?? 0) >= 30 && map.active === 'basic' && map.scrollW <= 390,
      `한 줄 h=${map.line?.h} · 폴백 active=${map.active} · 고지 title="${map.notice?.title?.slice(0, 24)}" · 링크 ${map.link?.h}px · 넘침 ${map.scrollW}`,
    );
    await shot(p2, '08-map-transit-limit');
    await ctx2.close().catch(() => undefined);
  }

  /* ⑨ 버전 */
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let versionText = await p.evaluate(() => document.body.innerText);
  if (!versionText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      versionText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(
    `⑨ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`,
    versionText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );

  /* ⑩ pageerror */
  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

  /* 게스트 세션 복원(정리) */
  await setSession(p, guestSession);
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.70 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
