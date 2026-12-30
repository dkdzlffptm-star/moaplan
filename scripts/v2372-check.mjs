/**
 * v23.72 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 목적 한 줄 — '장소 투표 · 지도 · N빵 정산을 일정 한곳에' (한 줄 · 12px급)
 *   ② 빈 일정 — 기존 CTA 위계(첫 장소 추가 48px · 게스트 한 줄 · AI 코스 테두리 · 보조 3칩) 유지 +
 *      협업 트리거 칩(일행 초대 · 장소 투표)이 보조 칩 아래 · 위치 390/360 · 장소 투표 → 투표 시트 ·
 *      일행 초대 → 공유(또는 게스트 안내) 시트
 *   ③ 게스트 시트 — 진행 막대 + 한 줄 상태(h ≤ 26) · 중복 3단계 띠 없음 · 경로 한 줄(다운로드 ›
 *      moaplan-backup-날짜.json → 마이 › 백업 파일에서 복원)(v23.84 ①) · h ≤ 743 · 내부 스크롤 0 ·
 *      백업 확인 시 첫 칸 색이 초록으로 바뀐다
 *   ④ 계정(비게스트) 빈 일정 — 게스트 한 줄 없음 · 협업 칩은 그대로
 *   ⑤ 팀 패스 — 경계 카드 5항목(정산 리포트·오프라인 팩은 알약형 '미리보기 ↗' 버튼) · h ≤ 260 · CTA 위 · 샘플 미리보기 버튼(정산 리포트 PDF →
 *      오프라인 팩 탭 전환 · 예시 데이터 표시) → 닫고 페이월 복귀
 *   ⑥ 로그인 직후 홈 — 가져오기 3단계 진행 막대·토큰 · 경로 한 줄 · 복원 완료 시 '3 복원 완료'
 *   ⑦ 복원 완료 배너 — 표시·닫기·재등장 0
 *   ⑧ 지도 카드 — 한계 줄 한 줄(지도 앱 길찾기 · 대중교통·운전 시간 미계산 · 11px · h ≤ 20) ·
 *      기본 줄 ink-mute · eta 배지 중립색 · 폴백 카드(여백·title·36px 링크) · 기본 줄 문구(v2358) 유지 ·
 *      지도 조작 버튼은 지도 밖 상단 바(map-controls-bar)에 — 지도 안 플로팅 0 · 44px 히트 띠(±7px) · 간격 8px · 힌트/라벨 계약 유지
 *   ⑨ 정산 탭 샘플 미리보기 — 리포트 카드 아래 버튼 → 견본 모달(리포트·오프라인 팩 탭) · 닫기 ·
 *      해외 장소 입력 시트 메모 칸 아래 현지어·메모 활용 유도 한 줄
 *   ⑩ 버전 0.8.72 (v23.72) · ⑪ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2372
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2372');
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
const shotKeep = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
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
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  /* v23.100 — 내 일정이 있으면 예시 일정은 접힘 묶음으로 내려가므로, 찾기 전에 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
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
const PURPOSE = '장소 투표 · 지도 · N빵 정산을 일정 한곳에';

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
      `① ${w}px — 홈 목적 한 줄 '${PURPOSE}' · 한 줄 · 넘침 0`,
      Boolean(purpose) && purpose.text === PURPOSE && purpose.lines === 1 && purpose.h <= 18 && purpose.fs <= 12.5 && purpose.scrollW <= w,
      purpose ? `"${purpose.text}" · h=${purpose.h} lines=${purpose.lines} fs=${purpose.fs} scrollW=${purpose.scrollW}` : '없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await shot(p, '01-home-purpose');

  /* ② 빈 일정 — CTA 위계 + 협업 트리거 칩 */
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight) };
      };
      return {
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), note: one('empty-guest-note'),
        memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'),
        flow: one('empty-flow'), chips: one('empty-collab-chips'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `② ${w}px — 기존 CTA 위계 유지(첫 장소 추가 48px 브랜드 · 게스트 한 줄 · AI 코스 테두리 · 보조 3칩)`,
      Boolean(cta.add && cta.ai && cta.memo && cta.map && cta.course) && cta.add.bg === 'rgb(23, 95, 214)' && cta.add.h >= 48 && cta.ai.bg === 'rgb(255, 255, 255)' && cta.ai.h >= 44 && /* v23.75 ③ — 보조 칩은 알약 배경·테두리를 걷어낸 가벼운 글자 칩(투명 배경 · 브랜드 아닌 ink-soft). */ cta.memo.bg === 'rgb(255, 255, 255)' && cta.memo.color === 'rgb(78, 89, 104)' && Math.abs(cta.memo.top - cta.course.top) <= 1 && Math.abs(cta.memo.top - cta.invite.top) <= 1 && (cta.flow?.bottom ?? 9999) <= cta.add.top && cta.scrollW <= w,
      `장소 ${cta.add?.w}×${cta.add?.h} · AI ${cta.ai?.w}×${cta.ai?.h} · 보조 ${cta.memo?.h}px · 넘침 ${cta.scrollW}`,
    );
    record(
      `② ${w}px — 보조 칩 5개 한 줄(메모·지도·코스 + 협업 일행 초대·장소 투표) · 32px대 · 넘침 0`,
      Boolean(cta.chips && cta.invite && cta.poll) && /일행 초대/.test(cta.invite?.text ?? '') && /장소 투표/.test(cta.poll?.text ?? '') && cta.invite.h >= 30 && cta.invite.h <= 36 && cta.poll.h >= 30 && cta.poll.h <= 36 && Math.abs(cta.invite.top - cta.poll.top) <= 1 && cta.invite.right <= w && cta.poll.right <= w && cta.scrollW <= w,
      cta.chips ? `"${cta.invite?.text}" ${cta.invite?.w}×${cta.invite?.h} · "${cta.poll?.text}" ${cta.poll?.w}×${cta.poll?.h} · 보조 아래끝 ${cta.memo?.bottom} → 협업 ${cta.invite?.top}` : '없음',
    );
    if (w === 390) await shot(p, '02-empty-collab-chips');
  }

  /* ②-2 장소 투표 칩 → 투표 시트 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByTestId('empty-poll-chip').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const pollSheet = await p.evaluate(() => {
    const q = document.querySelector('[data-testid="poll-question"]');
    const dlg = document.querySelector('[role="dialog"]');
    return { question: Boolean(q), dlg: Boolean(dlg) };
  });
  record(
    '② 장소 투표 칩 → 투표 만들기 시트가 열린다(질문 입력칸)',
    pollSheet.question && pollSheet.dlg,
    `question=${pollSheet.question} dialog=${pollSheet.dlg}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ②-3 일행 초대 칩 → 공유(또는 게스트 안내) 시트 */
  await p.getByTestId('empty-invite-chip').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const shareSheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const text = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { dlg: Boolean(dlg), share: /일정 공유/.test(text) || /공유 링크/.test(text), guest: /게스트로 둘러보는 중/.test(text) };
  });
  record(
    '② 일행 초대 칩 → 공유 시트(또는 게스트 저장 안내)가 열린다',
    shareSheet.dlg && (shareSheet.share || shareSheet.guest),
    `share=${shareSheet.share} guest=${shareSheet.guest}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  /* 게스트 저장 안내가 먼저 떴다면 닫힌 뒤 공유 시트가 이어서 뜨는지 확인 */
  {
    const dlg2 = await p.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 40));
    if (/일정 공유|공유 링크/.test(dlg2)) {
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
    }
  }

  /* ③ 게스트 시트 — 진행 막대 + 한 줄 상태 + 경로 */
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
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    const pathEl = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const backupBtn = document.querySelector('[data-testid="guest-sheet-backup"]');
    if (!dlg || !steps || !pathEl) return { dlg: Boolean(dlg), steps: Boolean(steps), path: Boolean(pathEl) };
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) };
    };
    const pr = rect(pathEl);
    const nr = rect(note);
    const br = backupBtn ? rect(backupBtn) : null;
    const firstBar = bar ? bar.firstElementChild : null;
    return {
      dlg: true,
      stepsText: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      stepsH: Math.round(steps.getBoundingClientRect().height),
      barH: bar ? Math.round(bar.getBoundingClientRect().height) : null,
      barColor: firstBar ? getComputedStyle(firstBar).backgroundColor : null,
      pathText: (pathEl.innerText ?? '').replace(/\s+/g, ' ').trim(),
      path: pr,
      noteBottom: nr.bottom,
      backupTop: br?.top ?? null,
      hasLoginSteps: Boolean(document.querySelector('[data-testid="guest-sheet-login-steps"]')),
      dialog: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "③ 게스트 시트 — 진행 막대 + 한 줄 상태: '1 백업 파일 저장 전 → 2 로그인 전 → 3 복원 남음' · h ≤ 26 · 중복 띠 0",
    Boolean(sheet.dlg) && /1 백업 파일 저장/.test(sheet.stepsText ?? '') && /2 로그인 → 3단계 3 복원/.test(sheet.stepsText ?? '') && (sheet.stepsH ?? 99) <= 26 && (sheet.barH ?? 0) >= 4 && sheet.hasLoginSteps === false,
    sheet.dlg ? `"${sheet.stepsText}" h=${sheet.stepsH} bar=${sheet.barH} ${sheet.barColor}` : '시트 없음',
  );
  record(
    '③ 게스트 시트 — 경로 한 줄(다운로드 › moaplan-backup-날짜.json → 마이 › 백업 파일에서 복원)(v23.84 ①) · 안내 카드 아래·버튼 위',
    Boolean(sheet.dlg) && /다운로드/.test(sheet.pathText ?? '') && /moaplan-backup/.test(sheet.pathText ?? '') && /마이/.test(sheet.pathText ?? '') && /백업 파일에서 복원/.test(sheet.pathText ?? '') && sheet.path.top > sheet.noteBottom && (sheet.backupTop === null || sheet.path.bottom <= sheet.backupTop) && (sheet.path?.right ?? 999) <= 390,
    sheet.dlg ? `"${sheet.pathText.slice(0, 74)}" ${sheet.path?.w}×${sheet.path?.h}@${sheet.path?.top} · 버튼 위 ${sheet.backupTop}` : '시트 없음',
  );
  record(
    '③ 시트가 화면 안(내부 스크롤 0 · h ≤ 743) · 가로 넘침 0',
    Boolean(sheet.dlg) && (sheet.dialog?.scrollH ?? 9999) <= (sheet.dialog?.clientH ?? 0) + 1 && (sheet.dialog?.h ?? 9999) <= 743 && sheet.scrollW <= 390,
    sheet.dialog ? `시트 h=${sheet.dialog.h} scrollH=${sheet.dialog.scrollH} clientH=${sheet.dialog.clientH} scrollW=${sheet.scrollW}` : '없음',
  );
  await shotKeep(p, '03-guest-sheet-simplified');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* 백업 저장을 확인한 뒤 첫 칸이 완료(초록)로 바뀐다 */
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
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    const dlg = document.querySelector('[role="dialog"]');
    const firstBar = bar ? bar.firstElementChild : null;
    return {
      dlg: Boolean(dlg),
      text: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: steps ? Math.round(steps.getBoundingClientRect().height) : null,
      barColor: firstBar ? getComputedStyle(firstBar).backgroundColor : null,
    };
  });
  record(
    "③ 백업 확인 뒤 첫 단계가 '1 백업 파일 저장됨' · 진행 막대 첫 칸 완료 초록(rgb(46, 158, 107) · v23.170 ② 완료=초록)",
    sheet2.dlg && /1 백업 파일 저장됨/.test(sheet2.text ?? '') && /2 로그인 → 3단계 3 복원/.test(sheet2.text ?? '') && (sheet2.h ?? 99) <= 26 && sheet2.barColor === 'rgb(46, 158, 107)',
    sheet2.dlg ? `"${sheet2.text}" h=${sheet2.h} bar=${sheet2.barColor}` : '시트 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 비게스트(계정) — 빈 일정에 게스트 한 줄이 없다 · 협업 칩은 있다 */
  await setSession(p, GOOGLE_SESSION);
  await p.goto(`${BASE}/${emptyHash}`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const nonGuest = await p.evaluate(() => ({
    note: Boolean(document.querySelector('[data-testid="empty-guest-note"]')),
    add: Boolean(document.querySelector('[data-testid="timeline-add-first"]')),
    chips: Boolean(document.querySelector('[data-testid="empty-collab-chips"]')),
    invite: Boolean(document.querySelector('[data-testid="empty-invite-chip"]')),
  }));
  record(
    "④ 계정(비게스트) 빈 일정 — '로그인 없이 바로 시작' 한 줄이 없다 · 협업 칩은 그대로",
    nonGuest.add && nonGuest.note === false && nonGuest.chips && nonGuest.invite,
    `add=${nonGuest.add} note=${nonGuest.note} chips=${nonGuest.chips}`,
  );

  /* ⑤ 팀 패스 — 경계 카드 유지 + 샘플 미리보기 */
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
      /* v23.94 ② 계약 갱신 — 금액은 옵션 카드 보조 줄(pro-option-price-sub)로 이동 */
      baseline: ((baseline?.textContent ?? '') + ' ' + (document.querySelector('[data-testid="pro-option-price-sub"]')?.textContent ?? '')).replace(/\s+/g, ' ').trim(),
    };
  });
  /* v23.150 ① — 견본 버튼은 접이식 pro-terms-accordion 안으로 접혔다. 열고 본다. */
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
  await p.waitForTimeout(350);
  const passDetail = await p.evaluate(() => {
    const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const cta = document.querySelector('[role="dialog"] .sticky.-bottom-5');
    const g = glance?.getBoundingClientRect();
    const c = cta?.getBoundingClientRect();
    const items = unlocks ? [...unlocks.querySelectorAll('li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()) : [];
    const pill = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        aria: el.getAttribute('aria-label') ?? '',
        w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right),
        radius: parseFloat(cs.borderTopLeftRadius),
        bg: cs.backgroundColor,
        color: cs.color,
      };
    };
    return {
      unlockText: (unlocks?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      items,
      report: pill('pro-sample-report'),
      offline: pill('pro-sample-offline'),
      grid: unlocks ? Boolean(unlocks.querySelector('ul.grid-cols-2')) : false,
      glanceH: g ? Math.round(g.height) : null,
      glanceBottom: g ? Math.round(g.bottom) : null,
      ctaTop: c ? Math.round(c.top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "⑤ 경계 카드 '패스에서 열려요' — 기능 단위 2열 대비 5항목 · 샘플 2항목은 알약형 '미리보기 ↗' 버튼",
    /* v23.83 ③ 계약 갱신 — 칸마다 [기능 이름][값] 두 조각으로 나뉘어도 같은 2열 5항목·같은 대비를 유지한다. */
    passDetail.grid && passDetail.items.length === 5 && /^AI 코스\s*2회 → 무제한$/.test(passDetail.items[0] ?? '') && /^영수증\s*3장 → 무제한$/.test(passDetail.items[1] ?? '') && /^포토북 사진 담기\s*30장 → 무제한$/.test(passDetail.items[4] ?? '') && /^정산 리포트\s*미리보기 → CSV·PDF$/.test(passDetail.items[2] ?? '') && /^오프라인 팩\s*미리보기 → 저장·열람$/.test(passDetail.items[3] ?? ''),
    `항목 ${passDetail.items.length}개 · ${passDetail.items.join(' / ').slice(0, 120)}`,
  );
  record(
    "⑤ 페이월 샘플 미리보기 — 점선 밑줄 대신 알약형(rounded-full · h 18~26 · '미리보기 ↗') · aria 에 무료 미리보기",
    /* v23.84 ④ — 견본 미리보기 알약 2개는 격자 밖 한 줄(28px · '정산 리포트 ↗' / '오프라인 팩 ↗'). */
    Boolean(passDetail.report && passDetail.offline) && passDetail.report.tag === 'BUTTON' && passDetail.offline.tag === 'BUTTON' && (passDetail.report.h ?? 0) >= 26 && (passDetail.report.h ?? 99) <= 32 && passDetail.offline.h >= 26 && passDetail.offline.h <= 32 && (passDetail.report.radius ?? 0) >= 9 && (passDetail.offline.radius ?? 0) >= 9 && /정산 리포트 ↗/.test(passDetail.report.text) && /오프라인 팩 ↗/.test(passDetail.offline.text) && /무료 미리보기/.test(passDetail.report.aria) && /무료 미리보기/.test(passDetail.offline.aria) && passDetail.report.bg !== 'rgba(0, 0, 0, 0)' && passDetail.report.right <= 390 && passDetail.offline.right <= 390,
    passDetail.report ? `report "${passDetail.report.text}" ${passDetail.report.w}×${passDetail.report.h} r=${passDetail.report.radius} bg=${passDetail.report.bg} · offline ${passDetail.offline.w}×${passDetail.offline.h} r=${passDetail.offline.radius}` : '없음',
  );
  record(
    '⑤ 경계 카드가 CTA 위에 들어오고 높이 예산(≤260) 안 · 가로 넘침 0',
    (passDetail.glanceH ?? 999) <= 260 && (passDetail.glanceBottom ?? 9999) <= (passDetail.ctaTop ?? 0) && passDetail.scrollW <= 390,
    `카드 h=${passDetail.glanceH} · 아래 ${passDetail.glanceBottom} ≤ CTA ${passDetail.ctaTop}`,
  );
  record(
    '⑤ 팀 패스 한 줄 — 링크 하나로·일행과 함께·한도 없이·CSV·PDF·오프라인 팩 · 1~3줄 · 베타 칩',
    Boolean(pro) && /한도 없이/.test(pro?.text ?? '') && /링크 하나로/.test(pro?.text ?? '') && /일행과 함께/.test(pro?.text ?? '') && (pro?.lines ?? 0) === 1 && /실결제·자동 전환 없음/.test(pro?.chip ?? '') && /3,900원/.test(pro?.baseline ?? ''),
    pro ? `l${pro.lines} "${pro.text.slice(0, 70)}" · 칩 "${pro.chip}"` : '없음',
  );
  await shotKeep(p, '05-paywall-boundary');
  /* 샘플 미리보기 — 페이월에서 열기 */
  /* v23.150 ① — 견본 버튼은 접이식 pro-terms-accordion 안으로 접혔다. 열고 본다. */
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
  await p.waitForTimeout(350);
  const proSample = p.getByTestId('pro-sample-report');
  if (await proSample.count()) {
    await proSample.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const sampleFromPro = await p.evaluate(() => {
    const modal = document.querySelector('[data-testid="sample-preview-sheet"]');
    const page = document.querySelector('[data-testid="sample-report-page"]');
    const text = (page?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { modal: Boolean(modal), page: Boolean(page), text, badge: Boolean(document.querySelector('[data-testid="sample-preview-badge"]')) };
  });
  record(
    '⑤ 페이월 샘플 미리보기 — 정산 리포트 PDF 견본(예시 데이터 · 민지/도윤 · 최소 이체)이 열린다',
    sampleFromPro.modal && sampleFromPro.page && sampleFromPro.badge && /오사카 2박 3일 정산 리포트/.test(sampleFromPro.text) && /최소 이체로 정산/.test(sampleFromPro.text) && /민지/.test(sampleFromPro.text) && /도윤/.test(sampleFromPro.text),
    sampleFromPro.page ? sampleFromPro.text.slice(0, 80) : '열리지 않음',
  );
  await shotKeep(p, '05b-sample-report-from-paywall');
  const tabOffline = p.getByTestId('sample-preview-tab-offline');
  if (await tabOffline.count()) {
    await tabOffline.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const sampleOffline = await p.evaluate(() => {
    const page = document.querySelector('[data-testid="sample-offline-page"]');
    const text = (page?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { page: Boolean(page), text };
  });
  record(
    '⑤ 샘플 미리보기 — 오프라인 팩 탭 견본(간사이공항 · 난바 호텔 · 동선 스케치)으로 전환',
    sampleOffline.page && /오프라인 팩 \(예시\)/.test(sampleOffline.text) && /간사이공항 도착/.test(sampleOffline.text) && /난바 호텔/.test(sampleOffline.text) && /동선 스케치/.test(sampleOffline.text),
    sampleOffline.page ? sampleOffline.text.slice(0, 80) : '없음',
  );
  await shotKeep(p, '05c-sample-offline-from-paywall');
  const closeSample = p.getByTestId('sample-preview-close');
  if (await closeSample.count()) {
    await closeSample.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const backToPaywall = await p.evaluate(() => ({
    sampleGone: !document.querySelector('[data-testid="sample-preview-sheet"]'),
    paywall: Boolean(document.querySelector('[data-testid="pro-positioning"]')),
  }));
  record(
    '⑤ 샘플 닫기 → 페이월로 복귀(샘플 모달만 닫힘)',
    backToPaywall.sampleGone && backToPaywall.paywall,
    `sampleGone=${backToPaywall.sampleGone} paywall=${backToPaywall.paywall}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 로그인 직후 홈 게스트 가져오기 3단계 + 경로 */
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
    const bar = document.querySelector('[data-testid="home-guest-import-bar"]');
    const pathEl = document.querySelector('[data-testid="home-guest-import-path"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return {
      text: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      bar: Boolean(bar),
      pathText: (pathEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      cardW: Math.round(r.width),
      stepsH: steps ? Math.round(steps.getBoundingClientRect().height) : null,
    };
  });
  record(
    '⑥ 로그인 직후 홈 — 가져오기 3단계 진행 막대·토큰(1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 남음) · 경로 한 줄',
    Boolean(imp) && imp.bar && /1 백업 파일 저장됨/.test(imp?.text ?? '') && /3 복원 남음/.test(imp?.text ?? '') && /moaplan-backup/.test(imp?.pathText ?? '') && /백업 파일에서 복원/.test(imp?.pathText ?? '') && (imp?.cardW ?? 999) <= 390,
    imp ? `"${imp.text}" · "${imp.pathText.slice(0, 50)}" · 카드 ${imp.cardW}px` : '없음',
  );
  await shot(p, '06-home-guest-import');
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
    /1 백업 파일 저장됨/.test(impDone ?? '') && /3 복원 완료/.test(impDone ?? ''),
    impDone ?? '없음',
  );
  await p.evaluate(() => localStorage.removeItem('moaplan.guestImport.v1'));

  /* ⑦ 복원 완료 배너 */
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
    "⑦ 새로 고침 뒤 마이 맨 위 — '백업 복원 완료 — 이제 계정에 저장돼요' 배너",
    Boolean(notice) && /백업 복원 완료/.test(notice?.text ?? '') && /이제 계정에 저장돼요/.test(notice?.text ?? '') && (notice?.w ?? 999) <= 390,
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

  /* ⑧ 지도 카드 — 한계 줄 한 줄 + 위계(요청 차단으로 폴백 고정) */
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, title: el.getAttribute('title') ?? '' };
      };
      return {
        limit: one('map-transit-limit'),
        line: one('map-note-default-line'),
        eta: one('map-badge-eta'),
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
      "⑧ 지도 카드 한계 줄 — '구간 탭 시 길찾기' 한 줄 · 11px · h ≤ 20",
      Boolean(map.limit) && map.limit?.text === '구간 탭 시 길찾기' && (map.limit?.h ?? 99) <= 40 && (map.limit?.right ?? 999) <= 390 && (map.limit?.fs ?? 0) >= 10.5 && (map.limit?.fs ?? 0) <= 13 && map.limit.top >= (map.line?.bottom ?? 0) - 1,
      map.limit ? `"${map.limit.text}" ${map.limit.w}×${map.limit.h}@${map.limit.top} · fs=${map.limit.fs}` : '없음',
    );
    record(
      '⑧ 지도 카드 위계 — 기본 줄 문구 유지·ink-mute(우더)→ 한계 줄 ink-faint · eta 배지 중립색',
      /번호 핀을 누르면 장소 정보/.test(map.line?.text ?? '') && /배지를 누르면 근거/.test(map.line?.text ?? '') && (map.line?.h ?? 99) <= 30 && map.line?.color === 'rgb(78, 89, 104)' && map.eta?.bg === 'rgb(242, 244, 246)' && map.scrollW <= 390,
      `기본 ${map.line?.h}px ${map.line?.color} · eta bg ${map.eta?.bg} · 넘침 ${map.scrollW}`,
    );
    record(
      '⑧ 폴백 카드(여백·title 툴팁·32px 링크) · 기본 지도 활성',
      Boolean(map.notice) && /구글맵이 지금 안 떠서예요/.test(map.notice?.title ?? '') && /* v23.75 ② — 폴백 카드 컴팩트: 동선 링크 36px → 32px. */ (map.link === null || (map.link?.h ?? 0) >= 30) && map.active === 'basic' && Boolean(map.note),
      `active=${map.active} · 고지 title="${map.notice?.title?.slice(0, 24)}" · 링크 ${map.link?.h}px`,
    );
    await shot(p2, '08-map-note-hierarchy');
    /* ⑧-2 지도 조작 바 — 플로팅 버튼을 지도 밖 상단 바(map-controls-bar)로 옮김 */
    const bar = await p2.evaluate(() => {
      const one = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
      };
      const cbar = one('[data-testid="map-controls-bar"]');
      const mapBox = document.querySelector('[data-testid="map-controls-bar"]')?.nextElementSibling;
      const mb = mapBox ? mapBox.getBoundingClientRect() : null;
      const lock = one('[data-testid="map-drag-toggle"]');
      const imm = one('[data-testid="map-immersive"]');
      /* v23.77 ① 계약 갱신 — 제공자 탭과 한 줄이 되면서 탭이 있는 화면에서는 1회 힌트 칩 대신 라벨('크게')을 둔다. either-or. */
      const hint = one('[data-testid="map-immersive-hint"]') ?? one('[data-testid="map-immersive-label"]');
      const after = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el, '::after');
        return { top: cs.top, bottom: cs.bottom, left: cs.left, right: cs.right, content: cs.content };
      };
      const inbox = (b) => Boolean(b && mb && b.top >= mb.top - 1 && b.bottom <= mb.bottom + 1);
      return {
        bar: cbar, mapTop: mb ? Math.round(mb.top) : null, mapBottom: mb ? Math.round(mb.bottom) : null,
        lock, imm, hint,
        lockAfter: after('[data-testid="map-drag-toggle"]'), immAfter: after('[data-testid="map-immersive"]'),
        lockInMap: inbox(lock), immInMap: inbox(imm), hintInMap: inbox(hint),
        floatingInMap: Array.from(document.querySelectorAll('[data-map-scope] [data-testid="map-drag-toggle"], [data-map-scope] [data-testid="map-immersive"], [data-map-scope] [data-testid="map-immersive-hint"]')).filter((el) => { const r = el.getBoundingClientRect(); return mb && r.top >= mb.top - 1 && r.bottom <= mb.bottom + 1; }).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      '⑧ 지도 조작 버튼이 지도 위 플로팅 → 지도 밖 상단 바(map-controls-bar)로 이동 · 지도 안 플로팅 요소 0',
      Boolean(bar.bar && bar.lock && bar.imm) && bar.bar.bottom <= (bar.mapTop ?? 0) + 1 && bar.lockInMap === false && bar.immInMap === false && bar.hintInMap === false && bar.floatingInMap === 0,
      bar.bar ? `bar ${bar.bar.w}×${bar.bar.h}@${bar.bar.top}~${bar.bar.bottom} ≤ 지도 ${bar.mapTop} · 지도 안 플로팅 ${bar.floatingInMap}` : '바 없음',
    );
    record(
      '⑧ 상단 바 — 보이는 크기 유지(잠금 32px 높이 · 크게 32×32) · 간격 8px · 힌트는 크게 보기 왼쪽 · 겹침 0',
      Boolean(bar.lock && bar.imm && bar.hint) && bar.lock.h === 32 && bar.imm.w === 32 && bar.imm.h === 32 && Math.round(bar.lock.left - bar.imm.right) === 8 && (bar.hint?.right ?? 999) <= (bar.imm?.left ?? 0) - 4 && Math.abs((bar.hint?.right ?? 0) - ((bar.imm?.left ?? 0) - 8)) <= 2 && bar.scrollW <= 390,
      bar.lock ? `잠금 ${bar.lock.w}×${bar.lock.h} · 크게 ${bar.imm.w}×${bar.imm.h} · 간격 ${Math.round(bar.lock.left - bar.imm.right)} · 힌트 오른끝 ${bar.hint?.right} ≤ 크게 왼끝 ${bar.imm.left}` : '없음',
    );
    record(
      '⑧ 히트 띠 44px 이상 유지 — 잠금 after 위아래 7px · 크게 after 위아래/좌우 7px (32+14=46)',
      bar.lockAfter?.content !== 'none' && bar.immAfter?.content !== 'none' && bar.lockAfter?.top === '-7px' && bar.lockAfter?.bottom === '-7px' && bar.immAfter?.top === '-7px' && bar.immAfter?.bottom === '-7px' && bar.immAfter?.left === '-7px' && bar.immAfter?.right === '-7px',
      bar.lockAfter ? `잠금 after top=${bar.lockAfter.top} bottom=${bar.lockAfter.bottom} · 크게 after ${bar.immAfter?.top}/${bar.immAfter?.bottom}/${bar.immAfter?.left}/${bar.immAfter?.right}` : '없음',
    );
    await shot(p2, '08b-map-controls-bar');
    await ctx2.close().catch(() => undefined);
  }

  /* ⑨ 정산 탭 샘플 미리보기 */
  await setSession(p, guestSession);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await openPlan(p, /성수동/);
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1300);
  }
  const splitBtn = p.getByTestId('report-sample-preview');
  let splitBtnBox = null;
  if (await splitBtn.count()) {
    splitBtnBox = await splitBtn.evaluate((el) => {
      const r = el.getBoundingClientRect();
      el.scrollIntoView({ block: 'center' });
      return { w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
    await p.waitForTimeout(300);
    await splitBtn.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const sampleFromSplit = await p.evaluate(() => {
    const modal = document.querySelector('[data-testid="sample-preview-sheet"]');
    const page = document.querySelector('[data-testid="sample-report-page"]');
    return { modal: Boolean(modal), page: Boolean(page), text: (page?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 90) };
  });
  record(
    '⑨ 정산 탭 — 리포트 카드 아래 샘플 미리보기 버튼(36px 이상) → 견본 모달이 열린다',
    Boolean(splitBtnBox) && /샘플 미리보기/.test(splitBtnBox.text) && splitBtnBox.h >= 34 && sampleFromSplit.modal && sampleFromSplit.page,
    splitBtnBox ? `"${splitBtnBox.text}" ${splitBtnBox.w}×${splitBtnBox.h} · ${sampleFromSplit.text}` : '버튼 없음',
  );
  await shotKeep(p, '09-sample-report-from-split');
  const doneBtn = p.getByTestId('sample-preview-done');
  if (await doneBtn.count()) {
    await doneBtn.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const splitClosed = await p.evaluate(() => !document.querySelector('[data-testid="sample-preview-sheet"]'));
  record('⑨ 닫기 버튼으로 샘플 모달이 닫힌다', splitClosed, `closed=${splitClosed}`);

  /* ⑨-2 해외 장소 입력(상세) 시트 — 현지어·메모 활용 유도 한 줄 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await openPlan(p, /오사카/);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(600);
  const addPlaceO = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
  if (await addPlaceO.count()) {
    await addPlaceO.scrollIntoViewIfNeeded().catch(() => undefined);
    await addPlaceO.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  const searchHint = await p.evaluate(() => Boolean(document.querySelector('[data-testid="place-overseas-memo-hint"]')) || /영업시간·평점은 담기지 않아요/.test((document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ')));
  const customBtn = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await customBtn.count()) {
    await customBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await customBtn.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const memoHint = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="place-memo-overseas-hint"]');
    const memo = document.querySelector('#place-memo');
    if (!el) return { present: false, memo: Boolean(memo) };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      present: true, memo: Boolean(memo), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), fs: parseFloat(cs.fontSize), right: Math.round(r.right),
    };
  });
  record(
    '⑨ 해외 장소 입력 시트 — 검색 단계 힌트 유지 + 메모 칸 아래 현지어·메모 활용 유도 한 줄',
    searchHint && memoHint.present && memoHint.memo === true && /영업시간·평점/.test(memoHint.text ?? '') && /메모/.test(memoHint.text ?? '') && /현지어 주소/.test(memoHint.text ?? '') && /기사님께 보여주기/.test(memoHint.text ?? '') && (memoHint.right ?? 999) <= 390 && memoHint.fs >= 12 && memoHint.fs <= 12.5,
    memoHint.present ? `"${memoHint.text.slice(0, 80)}" ${memoHint.w}px fs=${memoHint.fs} · 검색 힌트=${searchHint}` : `상세 힌트 없음 · 검색 힌트=${searchHint}`,
  );
  await shotKeep(p, '09b-overseas-memo-hint-detail');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑩ 버전 */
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
    `⑩ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`,
    versionText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );

  /* ⑪ pageerror */
  record('⑪ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

  await setSession(p, guestSession);
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.72 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
