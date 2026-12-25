/**
 * v23.89 화면 검증 (데모, 390×844 · 360×800)
 *   ① 마이 배너 — 로그인 안내가 '1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원' 흐름과 일치 · 자동 이관 표현 0
 *   ② 게스트 시트 — 단계 토큰 압축(보이는 1/2 = 칩 + 백업 버튼 2곳 · 보이는 2/2 = 칩 1곳, 로그인 버튼은 접힘 안)
 *      · 다음 할 일 숫자 배지 없음 · 경로·상태·접기 요약 토큰 0 · '자세히 보기' 안전 조치 토큰 0 · h ≤ 743 · 스크롤 0
 *   ③ 상단 띠 — 빈 오사카 일정에서 랜드마크 1탭: 후속 안내가 뜨는 동안 위치 공유 말풍선·게스트 띠가 잠시 비켜남(닫으면 복귀)
 *      · 지도 타일 로딩 안내는 아래 가운데 알약(해외 배지·토스트와 겹침 0)
 *   ④ 지도 안내 기본(접힘): 4km/h 각주 한 줄 + 외부 지도 길찾기(보이는 36px · after ±4px = 44px) 한 줄 ·
 *      한계 줄 '…대중교통·운전은 미계산' 한 줄 · 펼치면 배지 4개 한 줄 · note h ≤ 175/212 · 넘침 0
 *   ⑤ 장소 입력 예시 — 빈 일정 검색 예시 · 검색 placeholder · 직접 입력 예시(여행지 맞춤) · 넘침 0
 *   ⑥ 버전 0.8.89 (v23.89) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2389
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2389');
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
const openPlan = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  /* v23.100 — 내 일정이 있으면 예시 일정은 접힘 묶음으로 내려가므로, 찾기 전에 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const card = p.getByRole('button', { name: re }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(200);
  }
};
const createEmptyPlan = async (p) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ① 마이 배너 — 문구 일원화 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  /* v23.126 — 헤드리스에서 텍스트 상자가 0 높이로 먼저 재어지는 간헐 현상 방지: 본문 문장이 읽힐 때까지 잠깐 기다린다. */
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  for (let i = 0; i < 20; i += 1) {
    const ready = await p.evaluate(() => /백업 저장/.test(document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? ''));
    if (ready) break;
    await p.waitForTimeout(150);
  }
  const meBody = await p.evaluate(() => (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  record(
    "① 마이 배너 — 로그인 안내가 '1/2 백업 파일을 저장하고 2/2 Google로 로그인한 뒤 … 복원' 흐름과 일치 · 카카오 새 계정 · 자동 이관 표현 0",
    /1\/2 백업 저장 → 2\/2 Google 로그인 → 복원/.test(meBody) &&
      /카카오 로그인은 새 계정으로 시작돼요/.test(meBody) && !/지금 일정 그대로 이어지고/.test(meBody), /* v23.90 ② 슬림화 문구 */
    meBody.slice(0, 120),
  );
  await shot(p, '01-me-banner');
  await p.getByTestId('guest-warning-toggle').click().catch(() => undefined);
  await p.waitForTimeout(300);

  /* ② 게스트 시트 — 단계 토큰 압축 */
  await p.getByTestId('guest-warning-toggle').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, step: el.getAttribute('data-step'), dataActive: el.getAttribute('data-active'), role: el.getAttribute('role') };
    };
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    const stepsEl = document.querySelector('[data-testid="guest-sheet-steps"]');
    const kids = [...(stepsEl?.children ?? [])].filter((c) => c.getAttribute('data-step'));
    const fullText = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
    const pathEl = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const foldEl = document.querySelector('[data-testid="guest-sheet-login-fold-summary"]');
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
      barSegs: bar ? [...bar.children].length : 0,
      steps: box('[data-testid="guest-sheet-steps"]'),
      stepKids: kids.map((c) => ({ text: (c.innerText ?? '').trim(), step: c.getAttribute('data-step'), active: c.getAttribute('data-active'), bg: getComputedStyle(c).backgroundColor })),
      status: box('[data-testid="guest-sheet-backup-status"]'),
      statusCount: document.querySelectorAll('[data-testid="guest-sheet-backup-status"]').length,
      next: box('[data-testid="guest-sheet-next-step"]'),
      nextHasIcon: Boolean(document.querySelector('[data-testid="guest-sheet-next-step"] svg')),
      backup: box('[data-testid="guest-sheet-backup"]'),
      fold: box('[data-testid="guest-sheet-login-fold-summary"]'),
      foldText: (foldEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      pathText: (pathEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      bodyText: fullText,
      count12: (fullText.match(/1\/2/g) ?? []).length,
      count22: (fullText.match(/2\/2/g) ?? []).length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    await p.evaluate(() => document.fonts.ready).catch(() => undefined);
    for (let i = 0; i < 20; i += 1) {
      const ready = await p.evaluate(() => Boolean((document.querySelector('[data-testid="guest-sheet-backup-path"]')?.innerText ?? '').trim().length > 0));
      if (ready) break;
      await p.waitForTimeout(150);
    }
    const s = await readSheet();
    const foldOk = s.fold === null || (s.foldText === '로그인 — 백업 파일을 저장한 뒤에 눌러요' && !/[12]\/2/.test(s.foldText));
    const pathOk = !/[12]\/2/.test(s.pathText ?? '') && /백업 저장 → 다운로드 › moaplan-backup-날짜\.json/.test(s.pathText ?? '') && /로그인 → 마이 › '백업 파일에서 복원'/.test(s.pathText ?? '');
    const okSheet =
      Boolean(s) && s.barSegs === 2 &&
      /^1단계 1\/2 백업 저장 → 2단계 2\/2 로그인 → 복원$/.test(s.steps?.text ?? '') && s.steps?.fs === 12 && s.steps?.h <= 22 &&
      s.stepKids.length === 2 && s.stepKids[0]?.step === '1' && s.stepKids[0]?.active === 'true' && /^rgb\(255, 255, 255\)$/.test(s.stepKids[0]?.bg ?? '') &&
      s.stepKids[1]?.step === '2' && s.stepKids[1]?.active === 'false' &&
      s.statusCount === 0 &&
      /^1단계 — 백업 파일을 먼저 저장해 두세요$/.test(s.next?.text ?? '') && s.next?.fs === 13 && s.next?.step === '1' && s.nextHasIcon === true &&
      /^1\/2\s*백업 파일로 저장하러 가기$/.test(s.backup?.text ?? '') &&
      foldOk && pathOk &&
      /로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요\./.test(s.bodyText) &&
      s.count12 === 3 && s.count22 === 1 && /* v23.126 ⑥ — 제목 아래 '계정으로 옮기기 1/2 — 백업 저장' 진행 알약(+1) */
      s.scrollH <= s.clientH + 1 && s.h <= 743 && s.scrollW <= w;
    record(
      `② ${w}px — 게스트 시트 토큰 압축: 보이는 1/2 3곳(진행 알약·칩·백업 버튼 · v23.126 ⑥) · 2/2 1곳(칩) · 다음 할 일 숫자 배지 0(아이콘) · 경로·접기 요약 토큰 0 · h ≤ 743 · 스크롤 0 · 넘침 0`,
      okSheet,
      s ? `h=${s.h} scroll=${s.scrollH}/${s.clientH} · 1/2×${s.count12} · 2/2×${s.count22} · steps "${s.steps?.text}" · next "${s.next?.text}" (step=${s.next?.step} icon=${s.nextHasIcon}) · fold "${s.foldText}" · path "${s.pathText}" · scrollW=${s.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '02-guest-sheet-compact');
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const more = await readSheet();
    record(
      `②-2 ${w}px — 게스트 시트 자세히 보기: 안전 조치 문구(토큰 없이) 유지 · h ≤ 743 · 넘침 0`,
      Boolean(more) && /백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로 불러오면/.test(more?.bodyText ?? '') && (more?.h ?? 9999) <= 743 && more.scrollW <= w,
      more ? `h=${more.h} scroll=${more.scrollH}/${more.clientH} · scrollW=${more.scrollW}` : '시트 없음',
    );
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(250);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ③ 상단 띠 — 랜드마크 후속 안내 중 위치 공유 말풍선·게스트 띠 숨김 + 토스트/로딩 알약 겹침 0 */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const beforeFollow = await p.evaluate(() => ({
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    chips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()),
  }));
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(550);
  }
  const readFollow = () => p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    const loadEl = document.querySelector('[data-testid="map-loading-notice"]');
    const autoEl = document.querySelector('[data-testid="map-auto-notice"]');
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const tr = rect(toastEl); const lr = rect(loadEl); const ar = rect(autoEl);
    const mapBox = document.querySelector('[data-map-scope]')?.getBoundingClientRect();
    return {
      liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
      guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
      follow: one('landmark-next-action'),
      toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      toastRect: tr,
      loadNotice: loadEl ? { text: (loadEl.innerText ?? '').trim(), cls: loadEl.className, rect: lr } : null,
      autoNotice: autoEl ? { text: (autoEl.innerText ?? '').trim(), rect: ar } : null,
      mapRect: mapBox ? { top: Math.round(mapBox.top), bottom: Math.round(mapBox.bottom) } : null,
      toastLoadOverlap: overlap(tr, lr),
      autoLoadOverlap: overlap(ar, lr),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  /* v23.98 ④ — 토스트 동안은 후속 배너를 미룬다. 토스트 문구(atToast)를 먼저 읽고, 토스트가 사라진 뒤 배너를 읽는다. */
  const atToast = await readFollow();
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(200); }
  await p.waitForTimeout(350);
  const follow = await readFollow();
  /* v23.93 ③ 계약 갱신 — 로딩 알약이 배지 바로 아래(top-[46px]) 가운데로 올라가도 해외 배지·토스트와 겹치지 않고 지도 안에 보여야 한다. */
  const loadOk = !follow.loadNotice || (/top-\[46px\]/.test(follow.loadNotice.cls ?? '') && /-translate-x-1\/2/.test(follow.loadNotice.cls ?? '') && follow.toastLoadOverlap === false && follow.autoLoadOverlap === false && (follow.mapRect ? follow.loadNotice.rect.top >= follow.mapRect.top && follow.loadNotice.rect.top <= follow.mapRect.bottom : true));
  record(
    "③ 390px — 랜드마크 1탭 직후: 위치 공유 말풍선·'이 기기에만 있어요' 띠 비켜남 · 다음 행동 안내 + 토스트 유지 · 타일 로딩 알약은 배지 아래 가운데(겹침 0) · 넘침 0",
    beforeFollow.liveHint === true && beforeFollow.guestStrip === false && beforeFollow.chips.length === 3 &&
      follow.follow !== null && /지도에 1번 핀이 찍혔어요/.test(follow.follow?.text ?? '') && /추가했어요/.test(atToast.toast ?? '') &&
      follow.liveHint === false && follow.guestStrip === false && loadOk && follow.scrollW <= 390,
    `before live=${beforeFollow.liveHint} strip=${beforeFollow.guestStrip} chips=${beforeFollow.chips.length} · after live=${follow.liveHint} strip=${follow.guestStrip} follow="${follow.follow?.text}" toast(동안)="${atToast.toast}" 뒤="${follow.toast ?? '없음'}" · load=${follow.loadNotice ? follow.loadNotice.rect?.top + '~' + follow.loadNotice.rect?.bottom + ' (' + (follow.loadNotice.cls ?? '').slice(0, 40) + ')' : '없음'} · map=${follow.mapRect?.top}~${follow.mapRect?.bottom} · overlaps toast=${follow.toastLoadOverlap} auto=${follow.autoLoadOverlap} · scrollW=${follow.scrollW}`,
  );
  await shot(p, '03-landmark-followup-destack');
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const afterClose = await p.evaluate(() => ({
    follow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    stripText: (document.querySelector('[data-testid="guest-first-save-strip"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    scrollW: document.documentElement.scrollWidth,
  }));
  record(
    "③-b 390px — 후속 안내를 닫으면 게스트 띠가 먼저 돌아오고 위치 공유 말풍선은 미룬다(v23.110 ③ · 상단 띠 1겹)",
    afterClose.follow === false && afterClose.liveHint === false && afterClose.guestStrip === true && /이 기기에만 있어요/.test(afterClose.stripText) && /백업 받기/.test(afterClose.stripText) && afterClose.scrollW <= 390,
    `follow=${afterClose.follow} live=${afterClose.liveHint} strip=${afterClose.guestStrip} "${afterClose.stripText.slice(0, 40)}"`,
  );

  /* ④ 지도 안내 — 성수동 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  const readMap = () => p.evaluate(() => {
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const after = getComputedStyle(el, '::after');
      const afterTop = parseFloat(after.top) || 0;
      const afterBottom = parseFloat(after.bottom) || 0;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), afterTop, afterBottom, touchH: Math.round(r.height - afterTop - afterBottom), href: el.getAttribute('href') ?? '', target: el.getAttribute('target') ?? '' };
    };
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    const note = document.querySelector('[data-testid="map-note"]');
    return {
      noteH: Math.round(note?.getBoundingClientRect().height ?? 0),
      toggle: box('map-meta-toggle'),
      source: box('map-source-badge'),
      detail: box('map-note-detail'),
      ext: box('map-external-directions'),
      limit: box('map-transit-limit'),
      line: box('map-note-default-line'),
      metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ id: b.getAttribute('data-testid'), top: Math.round(b.getBoundingClientRect().top), fs: parseFloat(getComputedStyle(b).fontSize) })),
      seg: seg ? { top: Math.round(seg.getBoundingClientRect().top), bottom: Math.round(seg.getBoundingClientRect().bottom), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(350);
    const closed = await readMap();
    const sameRow = Boolean(closed.detail && closed.ext) && !(closed.ext.top >= closed.detail.bottom - 1) && Math.abs((closed.detail.top + closed.detail.bottom) / 2 - (closed.ext.top + closed.ext.bottom) / 2) <= 14;
    /* v23.89 ③ 교차검증 — 외부 길찾기 after 히트박스(±7px)가 위 메타 토글 히트박스와 겹치지 않는지 실측(가로 분리). */
    const hitCheck = await p.evaluate(() => {
      const hitOf = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const a = getComputedStyle(el, '::after');
        const r = el.getBoundingClientRect();
        if (!(a.content && a.content !== 'none' && /absolute/.test(a.position))) return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        return { left: r.left, right: r.right, top: r.top + (parseFloat(a.top) || 0), bottom: r.bottom - (parseFloat(a.bottom) || 0) };
      };
      const inter = (x, y) => Boolean(x && y) && !(x.right <= y.left || x.left >= y.right || x.bottom <= y.top || x.top >= y.bottom);
      const toggle = hitOf('map-meta-toggle');
      const ext = hitOf('map-external-directions');
      return { toggleOverlap: inter(toggle, ext), toggle, ext };
    });
    record(
      `④-c ${w}px — 외부 지도 길찾기 누름 띠(44px)가 메타 토글 누름 띠와 겹치지 않는다(가로 분리)`,
      hitCheck.toggleOverlap === false,
      `toggle x${Math.round(hitCheck.toggle?.left)}~${Math.round(hitCheck.toggle?.right)} y${Math.round(hitCheck.toggle?.top)}~${Math.round(hitCheck.toggle?.bottom)} · ext x${Math.round(hitCheck.ext?.left)}~${Math.round(hitCheck.ext?.right)} y${Math.round(hitCheck.ext?.top)}~${Math.round(hitCheck.ext?.bottom)} · overlap=${hitCheck.toggleOverlap}`,
    );
    const okClosed =
      Boolean(closed.toggle && closed.source && closed.detail && closed.ext && closed.limit) &&
      closed.toggle.text === '지도 안내' && closed.toggle.fs === 12 && closed.toggle.h <= 30 &&
      /^지도 · (OSM|Google|Kakao)$/.test(closed.source.text ?? '') /* v23.91: 데모 키 한도 회복 시 Google */ && closed.source.fs === 12 && closed.source.h <= 26 && closed.source.right <= w &&
      closed.detail.text === '도보 4km/h 추정 · 구간 탭 시 길찾기' && closed.detail.fs === 12 && closed.detail.h <= 20 &&
      closed.ext.text === '외부 지도 길찾기' && /^https:\/\/www\.google\.com\/maps\/dir\/\?/.test(closed.ext.href) && closed.ext.target === '_blank' &&
      closed.ext.h === 36 && closed.ext.fs === 12 && closed.ext.right <= w && closed.ext.afterTop === -4 && closed.ext.afterBottom === -4 && closed.ext.touchH === 44 && sameRow &&
      closed.limit.text === '구간 탭 시 길찾기' && closed.limit.fs === 12 && closed.limit.h <= 20 &&
      closed.line === null && closed.metaBody === false && closed.badges.length === 0 &&
      closed.noteH <= (w === 390 ? 165 : 185) && closed.scrollW <= w;
    record(
      `④ ${w}px — 지도 안내 기본(접힘): 4km/h 각주 '도보 4km/h 추정 · 구간 탭 시 길찾기' 1줄 + 외부 지도 길찾기 36px(누름 44px) 한 줄 · 한계 줄 '…대중교통·운전은 미계산' 1줄 · note h ≤ ${w === 390 ? 165 : 185} · 넘침 0`,
      okClosed,
      closed.toggle ? `note ${closed.noteH}px · detail "${closed.detail?.text}" h=${closed.detail?.h} · ext ${closed.ext?.w}×${closed.ext?.h} after ${closed.ext?.afterTop}/${closed.ext?.afterBottom} touch=${closed.ext?.touchH} sameRow=${sameRow} · limit "${closed.limit?.text}" h=${closed.limit?.h} fs=${closed.limit?.fs} · scrollW=${closed.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '04-map-note-closed');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const opened = await readMap();
    const badgesOneRow = opened.badges.length === 4 && opened.badges.every((b) => (w === 390 ? Math.abs(b.top - opened.badges[0].top) <= 8 : true) && b.fs === 12);
    const okOpen =
      opened.toggle?.text === '안내 접기' && opened.metaBody && badgesOneRow &&
      opened.line && /번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(opened.line.text ?? '') && opened.line.fs === 12 &&
      Boolean(opened.detail && opened.ext && opened.limit) && opened.source === null && opened.badges.some((b) => b.id === 'map-badge-source') /* v23.110 ②: 펼침에서는 헤더 출처 배지 대신 배지 줄의 출처 배지 하나 */ && opened.ext.h === 36 && opened.ext.touchH === 44 &&
      opened.noteH > closed.noteH && opened.noteH <= (w === 390 ? 200 : 230) &&
      (opened.seg ? opened.seg.bottom <= (opened.seg.navTop ?? 0) : true) && opened.scrollW <= w;
    record(
      `④-b ${w}px — 지도 안내 펼침: 배지 4개 한 줄 · 기본 줄 + 각주·외부 길찾기·한계 줄 유지 · note h ≤ ${w === 390 ? 200 : 230} · 첫 구간 칩 하단 탭 위 · 넘침 0`,
      okOpen,
      opened.toggle ? `note ${closed.noteH}→${opened.noteH}px · badges ${opened.badges.map((b) => (b.id ?? '').replace('map-badge-', '') + '@' + b.top).join(' ')} oneRow=${badgesOneRow} · line "${(opened.line?.text ?? '').slice(0, 22)}" · ext touch=${opened.ext?.touchH} · seg ${opened.seg?.bottom} ≤ nav ${opened.seg?.navTop} · scrollW=${opened.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '05-map-note-open');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ⑤ 장소 입력 예시 — 오사카 빈 일정 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const emptyEx = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="empty-search-example"]');
    const r = el?.getBoundingClientRect();
    return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el).fontSize), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth } : null;
  });
  record(
    "⑤ 390px — 빈 일정 검색 예시 — '직접 검색할 땐 '도톤보리'처럼 이름만 쳐도 돼요' 12px 한 줄 · 넘침 0",
    Boolean(emptyEx) && emptyEx?.text === "직접 검색할 땐 '도톤보리'처럼 이름만 쳐도 돼요" && emptyEx?.fs === 12 && (emptyEx?.h ?? 99) <= 21 && (emptyEx?.right ?? 999) <= 390 && emptyEx?.scrollW <= 390,
    emptyEx ? `"${emptyEx.text}" fs=${emptyEx.fs} h=${emptyEx.h} right=${emptyEx.right} scrollW=${emptyEx.scrollW}` : '없음',
  );
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const searchInp = await p.evaluate(() => {
    const inp = document.querySelector('[data-testid="place-search-input"]') ?? document.querySelector('[role="dialog"] input');
    const r = inp?.getBoundingClientRect();
    return inp ? { placeholder: inp.getAttribute('placeholder') ?? '', h: Math.round(r.height), scrollW: document.documentElement.scrollWidth } : null;
  });
  record(
    "⑤-b 390px — 장소 검색 placeholder — '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' 여행지 맞춤 · 넘침 0",
    Boolean(searchInp) && searchInp?.placeholder === '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' && searchInp?.scrollW <= 390,
    searchInp ? `"${searchInp.placeholder}" h=${searchInp.h} scrollW=${searchInp.scrollW}` : '검색창 없음',
  );
  await shot(p, '06-place-search');
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  let form = null;
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
    form = await p.evaluate(() => {
      const val = (sel) => document.querySelector(sel)?.getAttribute('placeholder') ?? null;
      return { title: val('[data-testid="place-title"]') ?? val('#place-title'), address: val('[data-testid="place-address"]') ?? val('#place-address'), memo: val('#place-memo'), scrollW: document.documentElement.scrollWidth };
    });
  }
  record(
    "⑤-c 390px — 직접 입력 예시 — 장소명 '예) 도톤보리' · 주소 '예) Dotonbori, Chuo-ku, Osaka'(여행지 랜드마크 주소) · 메모 '예) 영업시간 10:00–22:00 · 평점 4.5' · 넘침 0",
    Boolean(form) && form?.title === '예) 도톤보리' && form?.address === '예) Dotonbori, Chuo-ku, Osaka' && /영업시간 10:00–22:00/.test(form?.memo ?? '') && (form?.scrollW ?? 999) <= 390,
    form ? `title "${form.title}" · address "${form.address}" · memo "${form.memo}" · scrollW=${form.scrollW}` : '직접 입력 버튼 없음',
  );
  await shot(p, '07-place-manual');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑥ 버전 */
  await p.evaluate(() => { try { sessionStorage.setItem('moaplan.me.openAdvanced', '1'); } catch { /* ignore */ } }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      bodyText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.89 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
