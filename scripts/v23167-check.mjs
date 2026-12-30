/** v23.173 화면 검증 (데모, 390×844 · 360×800 · 320×568 · 341×700) — 디자인·UI 개편 35탄(무료·웹).
 *   ① 05b 390/360 — 5째 칸(포토북) 2열 전폭 가운데 정렬(justify-center gap-1.5 · h23 · >340 머리줄) 유지 · 대화상자 538
 *   ② 05b 320 — 1열 5행 모두 좌우 분할(space-between · 위 4행과 같은 왼/오른쪽 끝) · h18 · 대화상자 544
 *   ③ 05b 341 — 2열 전폭(≥341) 가운데 정렬 유지
 *   ④ 06a(데모) 펼침 배너 — '1 백업 파일 저장'(44px) · 고아 줄 '이어서 해요' 0 · 높이 ≤ 270 · 넘침 0 · 로그인 전 안내 자리에 데모 고지
 *   ⑤ 05 게스트 저장 시트 칩 — '1 백업 파일 저장'(완료 표기 0) · 3칸 막대 유지
 *   ⑥ 03d 빈 일정 — 'AI 코스' 버튼 무료 한도 배지 '무료 2/2회' · 44px · 넘침 0
 *   ⑦ 05c 견본 리포트 — '(1 JPY = 9.27원)'(띄어쓰기 0) · 390 넘침 0
 *   ⑧ 04d 가져오기 띠(데모 합성 로그인 + 복원 완료) — 3칸 모두 초록 · '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' · 복원 완료 칩
 *   ⑨ 마이 버전 0.8.173 (v23.173) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23167
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23167');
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
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};
const helpers = `(() => {
  window.__lines = (el) => {
    if (!el) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const map = new Map(); let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i]; if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect(); if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch; map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  };
})()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.evaluate(helpers);

  /* ① ② ③ 05b paywall */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')];
    const rows = lis.map((li) => {
      const r = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const kids = [...li.children].map((c) => { const cr = c.getBoundingClientRect(); return { text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), b: Math.round(cr.bottom) }; });
      return { h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), jc: cs.justifyContent, kids };
    });
    return { dlg: dr ? { top: Math.round(dr.top), h: Math.round(dr.height), sw: dlg.scrollWidth, cw: dlg.clientWidth } : null, rows, scrollW: document.documentElement.scrollWidth };
  });
  for (const [w, h, tag] of [[390, 844, '390'], [360, 800, '360']]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const P = await readPay();
    if (w === 390) await shot(p, '01-paywall-390');
    const r5 = P.rows[4];
    record(
      `① 05b ${w} — 대화상자 538 · 5째 칸 2열 전폭 가운데 정렬(justify-center · 라벨·값 사이 ≤8px · 좌우 대칭 · h23) · >340 머리줄 · 넘침 0`,
      P.dlg?.h === 538 && P.rows.length === 5 && P.rows.slice(0, 4).every((r) => r.h === 34) && r5?.h === 23 && r5?.jc === 'center' && r5?.w === P.rows[0]?.w * 2 + 8 &&
        r5?.kids?.length === 2 && Math.abs((r5.kids[0].l - r5.l) - (r5.r - r5.kids[1].r)) <= 3 && (r5.kids[1].l - r5.kids[0].r) <= 8 && P.scrollW <= w,
      `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} jc=${P.rows.map((r) => r.jc).join(',')} · r5 ${JSON.stringify(r5)} · scrollW=${P.scrollW}`,
    );
  }
  /* ② 320 — 1열 5행 좌우 분할 정렬 통일 */
  for (const [w, h, tag] of [[320, 568, '320'], [341, 700, '341']]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    const P = await readPay();
    if (w === 320) await shot(p, '02-paywall-320');
    const r0 = P.rows[0];
    const r5 = P.rows[4];
    if (w === 320) {
      record(
        "② 05b 320 — 1열 5행 모두 좌우 분할(space-between) · 5째 칸 라벨 왼쪽 끝 = 위 4행 라벨 왼쪽 끝 · 값 오른쪽 끝 = 위 4행 값 오른쪽 끝 · 행 h18 · 대화상자 544 · 넘침 0",
        P.dlg?.h === 544 && P.dlg?.top === 12 && P.rows.length === 5 && P.rows.every((r) => r.h === 18) && P.rows.every((r) => r.jc === 'space-between') &&
          P.rows.every((r) => r.w === r0?.w) && r5?.kids?.length === 2 && r5.kids[0].l === r0.kids[0].l && r5.kids[1].r === r0.kids[1].r && r5.kids[0].l < r5.kids[1].l && P.scrollW <= 320 && (P.dlg?.sw ?? 9) <= (P.dlg?.cw ?? 0),
        `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} jc=${P.rows.map((r) => r.jc).join(',')} · r0 kids=${JSON.stringify(r0?.kids?.map((k) => [k.l, k.r]))} · r5 kids=${JSON.stringify(r5?.kids?.map((k) => [k.l, k.r]))} · scrollW=${P.scrollW}`,
      );
    } else {
      record(
        '③ 05b 341 — 2열 전폭(≥341) 5째 칸 가운데 정렬(justify-center gap-1.5 · h23) 유지 · 머리줄 1px · 넘침 0',
        (P.dlg?.h ?? 0) >= 538 && r5?.h === 23 && r5?.jc === 'center' && Math.abs(r5?.w - (r0?.w * 2 + 8)) <= 1 && r5?.kids?.length === 2 && r5.kids[0].l < r5.kids[1].l && P.scrollW <= 341,
        `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} w=${P.rows.map((r) => r.w).join(',')} jc=${P.rows.map((r) => r.jc).join(',')} · r5 w=${r5?.w} kids=${JSON.stringify(r5?.kids?.map((k) => [k.l, k.r]))} · scrollW=${P.scrollW}`,
      );
    }
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);

  /* ⑦ 05c 견본 리포트 1 JPY 표기 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
  await p.waitForTimeout(350);
  await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
  await p.waitForTimeout(300);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(800);
  const JPY = await p.evaluate(() => {
    const txt = document.body.innerText ?? '';
    const m = txt.match(/\(1 ?JPY = 9\.27원\)/);
    return { text: m?.[0] ?? null, old: txt.includes('1JPY'), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '03-sample-report-jpy-390');
  record("⑦ 05c 견본 리포트 — '(1 JPY = 9.27원)' 띄어쓰기 · '1JPY' 0 · 넘침 0", JPY.text === '(1 JPY = 9.27원)' && JPY.old === false && JPY.scrollW <= 390, `match=${JSON.stringify(JPY.text)} old=${JPY.old} scrollW=${JPY.scrollW}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ④ 06a 데모 펼침 배너 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const BANNER = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const bk = document.querySelector('[data-testid="guest-warn-backup"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const nextCs = next ? getComputedStyle(next) : null;
    const body = (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return {
      h: b ? Math.round(b.getBoundingClientRect().height) : null,
      backup: bk ? { text: (bk.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(bk.getBoundingClientRect().height), badge: bk.querySelector('span')?.innerText?.trim() ?? '' } : null,
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(note.getBoundingClientRect().height) } : null,
      next: next ? { text: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(next.getBoundingClientRect().height), bg: nextCs.backgroundColor } : null, body, orphan: body.includes('이어서 해요'), scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04-me-guest-banner-open-390');
  record(
    "④ 06a(데모) 펼침 배너(v23.173 ② 계약 갱신) — 배너 주 버튼 중복 0(guest-warn-backup 없음) → 카드 이동 보조 버튼(44px 흰 바탕 · '아래 백업·복원 카드에서 — 1 백업 파일 저장 → 2 복원') → '데모에서는 계정 연결이 꺼져 있어요' · '이어서 해요' 0 · 높이 ≤ 270 · 넘침 0 · 본문 '1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원'",
    BANNER.backup === null && BANNER.next?.text === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원" && BANNER.next?.h === 44 && BANNER.next?.bg === 'rgb(255, 255, 255)' && BANNER.note?.text === '데모에서는 계정 연결이 꺼져 있어요' &&
      /* v23.173 ② — 데모 본문은 경고 한 문장 + 배너 버튼(2단계) 한 곳에만 절차. */
      BANNER.orphan === false && (BANNER.body.match(/이 휴대폰의 임시 게스트 계정에만 저장돼요/g) ?? []).length === 1 && /1 백업 파일 저장 → 2 복원/.test(BANNER.body) && !/1 백업 파일 저장 → 2 로그인/.test(BANNER.body) && BANNER.h <= 270 && BANNER.scrollW <= 390,
    BANNER ? `h=${BANNER.h} backup=${JSON.stringify(BANNER.backup)} note=${JSON.stringify(BANNER.note)} next=${BANNER.next} orphan=${BANNER.orphan} · body "${BANNER.body.slice(0, 90)}"` : '배너 없음',
  );

  /* ⑤ 05 게스트 저장 시트 칩 */
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  const SHEET = await p.evaluate(() => {
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    if (!steps) return null;
    return {
      text: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      step: steps.getAttribute('data-step'),
      segs: bar ? bar.querySelectorAll('[data-seg]').length : 0,
      oldWord: /백업 저장(?! 파일)|완료/.test(steps.innerText ?? ''),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '05-guest-save-sheet-390');
  record(
    "⑤ 05 게스트 저장 시트(데모 · 백업 전) — 단계 칩 '1 백업 파일 저장 → 2 로그인 → 3 복원'(완료·옛 표기 0) · 3칸 막대 · 넘침 0",
    Boolean(SHEET) && SHEET.step === '1' && SHEET.segs === 3 && SHEET.text.includes('1 백업 파일 저장') && SHEET.text.includes('2 로그인') && SHEET.text.includes('3 복원') && SHEET.oldWord === false && SHEET.scrollW <= 390,
    SHEET ? `text "${SHEET.text.slice(0, 80)}" step=${SHEET.step} segs=${SHEET.segs} old=${SHEET.oldWord} scrollW=${SHEET.scrollW}` : '시트 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 03d 빈 일정 — AI 코스 무료 배지 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  await p.waitForTimeout(1200);
  const AIB = await p.evaluate(() => {
    const ai = document.querySelector('[data-testid="empty-ai-fill"]');
    const badge = document.querySelector('[data-testid="empty-ai-free-badge"]');
    if (!ai) return null;
    const r = ai.getBoundingClientRect();
    return { text: (ai.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), badge: badge ? (badge.innerText ?? '').trim() : null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '06-empty-plan-ai-badge-390');
  record(
    "⑥ 03d 빈 일정 — 'AI 코스' 버튼 44px + 무료 한도 배지 '무료 2/2회'(홈 '무료 2/2회'와 같은 숫자) · 버튼 한 줄 · 넘침 0",
    Boolean(AIB) && AIB.badge === '무료 2/2회' && AIB.text === '✨ AI 코스 무료 2/2회' && AIB.h >= 44 && AIB.h <= 48 && AIB.scrollW <= 390,
    AIB ? `text "${AIB.text}" h=${AIB.h} w=${AIB.w} badge=${JSON.stringify(AIB.badge)} scrollW=${AIB.scrollW}` : '빈 일정 AI 버튼 없음',
  );

  /* ⑧ 04d 가져오기 띠 — 데모 합성 로그인(google) + 게스트 힌트 + 복원 완료 기억 */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'demo-google-user', handle: 'seongu' }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-demo-0001', at: Date.now() }));
    localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 9곳', plans: 2, titles: ['오사카 2박 3일', '성수동 데이트 5시간'] }));
    localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
  });
  await p.goto(`${BASE}/?r=167#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const IMPORT = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid="home-guest-import"]');
    if (!sec) return null;
    const bar = document.querySelector('[data-testid="home-guest-import-bar"]');
    const segs = bar ? [...bar.querySelectorAll('[data-seg]')].map((s) => ({ seg: s.getAttribute('data-seg'), bg: getComputedStyle(s).backgroundColor })) : [];
    const steps = (document.querySelector('[data-testid="home-guest-import-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const restored = (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const r = sec.getBoundingClientRect();
    try { sec.scrollIntoView({ block: 'center' }); } catch { /* ignore */ }
    return { segs, steps, restored, h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
  });
  await p.waitForTimeout(400);
  await shot(p, '07-home-guest-import-restored-390');
  const GREEN = 'rgb(46, 158, 107)';
  record(
    "⑧ 04d 가져오기 띠(데모 로그인 + 복원 완료) — 3칸 모두 초록 · '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' · '복원 완료 · 일정 2개를 이 계정에 불러왔어요' 칩 · 넘침 0",
    Boolean(IMPORT) && IMPORT.segs.length === 3 && IMPORT.segs.every((s) => s.bg === GREEN) && IMPORT.steps === '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' && /복원 완료 · 일정 2개를 이 계정에 불러왔어요/.test(IMPORT.restored) && IMPORT.scrollW <= 390,
    IMPORT ? `segs=${JSON.stringify(IMPORT.segs)} steps "${IMPORT.steps}" restored "${IMPORT.restored}" scrollW=${IMPORT.scrollW}` : '가져오기 띠 없음',
  );

  /* ⑨ version */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.173 (v23.173)'));
  record('⑨ 마이 버전 0.8.173 (v23.173) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.173 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
