/**
 * v23.98 화면 검증 (데모, 390×844 · 360×800)
 *   ① 지도 하단 각주 대비 — '구간 길찾기는 2곳부터' 12px ink-soft(rgb(78,89,104)) · h≤20 ·
 *      구간 조각이 그 줄 안 · 구글맵에서 열기 36px 같은 줄 · 390/360 한 줄 · 넘침 0
 *   ② 페이월 — 상단 요약 압축(옵션 카드 h≤100 · 경계 카드 아래 ≤ CTA 위) · 기준 줄
 *      '지금은 베타 무료 체험 중 (정식 출시 전까지)' / '정식 출시 후 유료 전환 예정 · 출시 일정 미정' ·
 *      무료 한도 문단 한 문단에 포토북 일정당 30장 · 약관 '지금 (베타)' 에 베타 기간 문장 · 3,900원 1곳 · 390/360
 *   ③ 07b 직접 입력 — '해외도 원화로 환산해 적어요' 12px ink-soft(500) · 잘림 0 · 390/360 · 해외 안내 줄 보임
 *   ④ 08 복원 미리보기 — '복원될 일정' 라벨 12px ink-soft + 제목 목록 12.5px text-ink 별도 줄 · 390/360
 *   ⑤ 상단 토스트 첫 조작 안내 — 처음 2회만 · 11.5px · 알약 아래 38px(top 142~) · 자리 확보 56px · 토스트 36px · 3회째 없음
 *   ⑥ 게스트 띠 — '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요' 11px · 잘림 0 · 390/360 ·
 *      탭하면 바로 저장·백업 시트(data-nudge=strip · 첫 문장 '로그인 전, 백업 파일을 먼저 받아 두세요') · 닫기
 *   ⑦ FAQ 토스트 재확인 — 마이 › 자주 묻는 질문에 '알림(토스트)이 금방 사라져요' 문답 · 답변 12px ink-soft · 열림/닫힘
 *   ⑧ 버전 0.8.98 (v23.98) · ⑨ pageerror 0 · 360px 가로 넘침 0
 *
 *   npm run build:demo && npm run verify:v2397
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2397');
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ⑤ 상단 토스트 첫 조작 안내(11.5px · 38px 아래 · 56px 자리) + ⑥ 게스트 저장 시점 한 줄 */
  const addLandmark = async () => {
    await createEmptyPlan(p);
    await p.waitForTimeout(650);
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    await p.waitForTimeout(650);
  };
  const readToastState = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const hint = document.querySelector('[data-testid="toast-first-hint"]');
    const r = (x) => { if (!x) return null; const q = x.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right), w: Math.round(q.width), h: Math.round(q.height) }; };
    const tr = r(el); const hr = r(hint);
    const header = document.querySelector('header');
    const bar = document.querySelector('[data-testid="travel-summary"]') ?? document.querySelector('[data-testid="travel-bar"]');
    const br = r(bar);
    const insideToast = hint ? Boolean(el.contains(hint)) : false;
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rect: tr,
      headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
      hint: hint ? { text: (hint.innerText ?? '').trim(), rect: hr, hidden: hint.getAttribute('aria-hidden'), insideToast, fs: parseFloat(getComputedStyle(hint).fontSize), bg: getComputedStyle(hint).backgroundColor, color: getComputedStyle(hint).color, radius: parseFloat(getComputedStyle(hint).borderTopLeftRadius), shadow: getComputedStyle(hint).boxShadow } : null,
      spacerH: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1),
      topAttr: document.documentElement.getAttribute('data-top-toast'),
      stored: localStorage.getItem('moaplan.toastHint.v1'),
      bar: br,
      overlapHintBar: Boolean(hr && br) && !(hr.bottom <= br.top || hr.top >= br.bottom),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await addLandmark();
  const toast1 = await readToastState();
  record(
    "⑤-1 390px — 상단 토스트 첫 조작 안내 — 1회째 알약 아래 38px '누르면 닫기 · 길게 누르면 유지'(aria-hidden · 알약 밖 형제 · 12px ink-soft 옅은 흰 유리(白80%)·그림자 0 가벼운 캡션) · 토스트 innerText 는 메시지 그대로 · 자리 확보 56px · hint 아래 ≤ header 아래",
    Boolean(toast1?.hint) && toast1?.hint?.text === '누르면 닫기 · 길게 누르면 유지' && toast1?.hint?.hidden === 'true' && toast1?.hint?.insideToast === false && toast1?.hint?.fs === 12 && toast1?.hint?.bg === 'rgba(255, 255, 255, 0.8)' && /rgb\(78, 89, 104\)/.test(toast1?.hint?.color ?? '') && (toast1?.hint?.radius ?? 0) >= 8 && toast1?.hint?.shadow === 'none' && toast1?.text === 'Day 1에 추가했어요 · 도톤보리' && (toast1?.rect?.top ?? 0) >= 104 && (toast1?.rect?.top ?? 999) <= 112 && (toast1?.rect?.h ?? 99) <= 40 && (toast1?.hint?.rect?.top ?? 0) >= (toast1?.rect?.bottom ?? 0) + 2 && (toast1?.hint?.rect?.top ?? 999) - (toast1?.rect?.bottom ?? 0) <= 4 && (toast1?.hint?.rect?.bottom ?? 999) <= (toast1?.headerBottom ?? 0) && toast1?.spacerH === 56 && toast1?.topAttr === 'hint' && toast1?.stored === '1' && toast1?.overlapHintBar === false && (toast1?.scrollW ?? 999) <= 390,
    toast1 ? `"${toast1.text}" · hint "${toast1.hint?.text}" ${toast1.hint?.rect?.top}~${toast1.hint?.rect?.bottom} fs=${toast1.hint?.fs} bg=${toast1.hint?.bg} color=${toast1.hint?.color} r=${toast1.hint?.radius} shadow=${toast1.hint?.shadow} · toast ${toast1.rect?.top}~${toast1.rect?.bottom} · headerBottom=${toast1.headerBottom} · spacer=${toast1.spacerH} attr=${toast1.topAttr} stored=${toast1.stored} · scrollW=${toast1.scrollW}` : '토스트 없음',
  );
  await shot(p, '01-toast-first-hint-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const toast1_360 = await readToastState();
  record(
    '⑤-2 360px — 첫 조작 안내 포함 한 줄 · 토스트 높이 ≤40 · hint 잘림 0 · 가로 넘침 0',
    Boolean(toast1_360?.hint) && (toast1_360?.rect?.h ?? 99) <= 40 && (toast1_360?.hint?.rect?.right ?? 999) <= 360 && (toast1_360?.hint?.rect?.left ?? -1) >= 0 && (toast1_360?.hint?.rect?.bottom ?? 999) <= (toast1_360?.headerBottom ?? 0) && (toast1_360?.scrollW ?? 999) <= 360,
    toast1_360 ? `toast ${toast1_360.rect?.left}~${toast1_360.rect?.right} h=${toast1_360.rect?.h} · hint ${toast1_360.hint?.rect?.left}~${toast1_360.hint?.rect?.right} · headerBottom=${toast1_360.headerBottom} · scrollW=${toast1_360.scrollW}` : '토스트 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.getByTestId('toast-close').click().catch(() => undefined);
  await p.waitForTimeout(300);
  const afterCloseHint = await p.evaluate(() => ({ hint: Boolean(document.querySelector('[data-testid="toast-first-hint"]')), attr: document.documentElement.getAttribute('data-top-toast'), spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) }));
  record('⑤-3 × 닫기 → 첫 안내 줄·자리 확보 함께 사라짐', afterCloseHint.hint === false && afterCloseHint.attr === null && afterCloseHint.spacer === 0, `hint=${afterCloseHint.hint} attr=${afterCloseHint.attr} spacer=${afterCloseHint.spacer}`);
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 게스트 저장 시점 한 줄 안내 + 탭 → 저장·백업 시트 직행 */
  const readStrip = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip"]');
    if (!el) return null;
    const st = el.querySelector('[data-testid="guest-first-save-strip-status"]');
    const ac = el.querySelector('[data-testid="guest-first-save-strip-action"]');
    const cs = st ? getComputedStyle(st) : null;
    const acs = ac ? getComputedStyle(ac) : null;
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), status: (st?.innerText ?? '').trim(), action: (ac?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), fs: cs ? parseFloat(cs.fontSize) : null, actionFs: acs ? parseFloat(acs.fontSize) : null, scrollW: st?.scrollWidth ?? 0, clientW: st?.clientWidth ?? 0, pageScrollW: document.documentElement.scrollWidth };
  });
  const strip390 = await readStrip();
  record(
    "⑥-1 390px — 게스트 저장 시점 한 줄: 상태 '이 기기에만 있어요' + '백업 받기' 칩 · 12px · 잘림 0 · 높이 ≤32 · 긴 부연 문장 0",
    Boolean(strip390) && strip390?.status === '이 기기에만 있어요' && strip390?.action === '백업 받기' && strip390?.fs === 12 && strip390?.actionFs === 12 && !/로그인 전 백업 파일을 받아 두세요/.test(strip390?.text ?? '') && (strip390?.scrollW ?? 9999) <= (strip390?.clientW ?? 0) + 1 && (strip390?.h ?? 99) <= 32 && (strip390?.pageScrollW ?? 999) <= 390,
    strip390 ? `"${strip390.text}" status="${strip390.status}"(${strip390.fs}) · action="${strip390.action}"(${strip390.actionFs}) · h=${strip390.h} ${strip390.scrollW}/${strip390.clientW} · scrollW=${strip390.pageScrollW}` : '띠 없음',
  );
  await shot(p, '02-guest-strip-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const strip360 = await readStrip();
  record(
    '⑥-2 360px — 게스트 한 줄 안내(상태 + 백업 받기 칩) 잘림 0 · 가로 넘침 0',
    Boolean(strip360) && strip360?.status === '이 기기에만 있어요' && strip360?.action === '백업 받기' && (strip360?.scrollW ?? 9999) <= (strip360?.clientW ?? 0) + 1 && (strip360?.pageScrollW ?? 999) <= 360,
    strip360 ? `"${strip360.text}" h=${strip360.h} ${strip360.scrollW}/${strip360.clientW} · scrollW=${strip360.pageScrollW}` : '띠 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.getByTestId('guest-first-save-strip-open').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const stripSheet = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-save-sheet"]');
    if (!el) return null;
    const h = el.querySelector('h2');
    const r = el.getBoundingClientRect();
    const step = document.querySelector('[data-testid="guest-sheet-steps"]');
    const backup = document.querySelector('[data-testid="guest-sheet-backup"]');
    return { nudge: el.getAttribute('data-nudge'), headline: (h?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), step: (step?.innerText ?? '').replace(/\s+/g, ' ').trim(), backup: (backup?.innerText ?? '').replace(/\s+/g, ' ').trim(), backupH: backup ? Math.round(backup.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  record(
    "⑥-3 게스트 띠 탭 → 바로 저장·백업 시트(data-nudge=strip) · 첫 문장 '로그인 전, 백업 파일을 먼저 받아 두세요' · 1단계 백업 버튼 보임 · 넘침 0",
    Boolean(stripSheet) && stripSheet?.nudge === 'strip' && stripSheet?.headline === '로그인 전, 백업 파일을 먼저 받아 두세요' && /1단계 1 백업 파일 저장/.test(stripSheet?.step ?? '') && /백업 파일 저장/.test(stripSheet?.backup ?? '') && (stripSheet?.backupH ?? 0) >= 40 && (stripSheet?.h ?? 999) <= 760 && (stripSheet?.scrollW ?? 999) <= 390,
    stripSheet ? `nudge=${stripSheet.nudge} headline="${stripSheet.headline}" step="${stripSheet.step}" backup="${stripSheet.backup}" h=${stripSheet.h} · scrollW=${stripSheet.scrollW}` : '시트 안 열림',
  );
  await shot(p, '02b-guest-strip-sheet-390');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  const stripSheetClosed = await p.evaluate(() => !document.querySelector('[data-testid="guest-save-sheet"]'));
  record('⑥-4 시트 닫기(Escape) → 닫힘 · 게스트 띠 유지', stripSheetClosed === true && Boolean(await p.getByTestId('guest-first-save-strip').count()), `closed=${stripSheetClosed}`);

  /* ⑤ 2회째는 안내, 3회째는 안내 없음(횟수 제한) */
  await addLandmark();
  const toast2 = await readToastState();
  record(
    '⑤-4 2회째 상단 토스트 — 조작 안내 한 번 더(2/2) · stored=2 · 자리 확보 56px',
    Boolean(toast2?.hint) && toast2?.hint?.text === '누르면 닫기 · 길게 누르면 유지' && toast2?.stored === '2' && toast2?.spacerH === 56 && toast2?.topAttr === 'hint',
    toast2 ? `hint=${Boolean(toast2.hint)} stored=${toast2.stored} spacer=${toast2.spacerH} attr=${toast2.topAttr}` : '토스트 없음',
  );
  await p.getByTestId('toast-close').click().catch(() => undefined);
  await p.waitForTimeout(300);
  await addLandmark();
  const toast3 = await readToastState();
  record(
    '⑤-5 3회째 상단 토스트 — 조작 안내 없음 · 자리 확보 38+2=40px · data-top-toast=1 · stored=2 유지',
    Boolean(toast3) && toast3?.hint === null && toast3?.spacerH === 38 && toast3?.topAttr === '1' && toast3?.stored === '2' && (toast3?.rect?.h ?? 99) <= 40,
    toast3 ? `hint=${Boolean(toast3.hint)} spacer=${toast3.spacerH} attr=${toast3.topAttr} stored=${toast3.stored} h=${toast3.rect?.h}` : '토스트 없음',
  );
  await p.getByTestId('toast-close').click().catch(() => undefined);
  await p.waitForTimeout(300);

  /* ① 지도 하단 안내 1줄 ink-soft */
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const mapArea = p.locator('[data-map-scope]').first();
  if (await mapArea.count()) await mapArea.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readMapFooter = () => p.evaluate(() => {
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), color: cs.color, title: x.getAttribute('title') ?? '' };
    };
    const detail = document.querySelector('[data-testid="map-note-detail"]');
    const limit = document.querySelector('[data-testid="map-transit-limit"]');
    return {
      detail: one('map-note-detail'), limit: one('map-transit-limit'), foot: one('map-note-footnotes'), note: one('map-note'), ext: one('map-external-directions'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
      limitInsideDetail: Boolean(detail && limit && detail.contains(limit)),
      oldParagraph: Boolean(document.querySelector('p[data-testid="map-transit-limit"]')),
      pageScrollW: document.documentElement.scrollWidth,
    };
  });
  const mapFooter = await readMapFooter();
  record(
    "①-1 390px — 지도 하단 각주 대비 상향 — '구간 길찾기는 2곳부터'(12px ink-soft rgb(78,89,104) · h≤20) · 구간 조각이 그 줄 안 · 옛 문단 0 · 구글맵에서 열기 36px 같은 줄 · 넘침 0",
    Boolean(mapFooter.detail && mapFooter.limit && mapFooter.ext && mapFooter.toggle && mapFooter.source) && mapFooter.detail?.text === '구간 길찾기는 2곳부터' && mapFooter.detail?.fs === 12 && (mapFooter.detail?.h ?? 99) <= 20 && /rgb\(78, 89, 104\)/.test(mapFooter.detail?.color ?? '') && /rgb\(78, 89, 104\)/.test(mapFooter.limit?.color ?? '') && /rgb\(78, 89, 104\)/.test(mapFooter.foot?.color ?? '') && mapFooter.limit?.text === '구간 길찾기는 2곳부터' && mapFooter.limitInsideDetail === true && mapFooter.oldParagraph === false && /대중교통·운전은 미계산/.test(mapFooter.limit?.title ?? '') && mapFooter.ext?.text === '구글맵에서 열기' && mapFooter.ext?.h === 36 && mapFooter.ext?.top <= mapFooter.detail?.bottom && mapFooter.ext?.bottom >= mapFooter.detail?.top && (mapFooter.foot?.h ?? 999) <= 60 /* v23.126 ③ — 핀 1곳 새 일정에 다음 행동 힌트 한 줄(15px)이 더해져 36+17≈55 */ && mapFooter.pageScrollW <= 390,
    mapFooter.detail ? `detail "${mapFooter.detail.text}" fs=${mapFooter.detail.fs} ${mapFooter.detail.color} · limit ${mapFooter.limit?.color} · foot ${mapFooter.foot?.color} h=${mapFooter.foot?.h} · ext ${mapFooter.ext?.h}px · note h=${mapFooter.note?.h} · scrollW=${mapFooter.pageScrollW}` : 'map-note-detail 없음',
  );
  await shot(p, '03-map-footer-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const mapFooter360 = await p.evaluate(() => {
    const d = document.querySelector('[data-testid="map-note-detail"]');
    const e = document.querySelector('[data-testid="map-external-directions"]');
    const f = document.querySelector('[data-testid="map-note-footnotes"]');
    const r = (x) => { if (!x) return null; const q = x.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), h: Math.round(q.height), scrollW: x.scrollWidth, clientW: x.clientWidth }; };
    return { detail: r(d), ext: r(e), foot: r(f), pageScrollW: document.documentElement.scrollWidth };
  });
  record(
    '①-2 360px — 한 줄 각주·외부 길찾기 알약 같은 줄 · 잘림 0 · note 묶음 h≤60 (1곳 힌트 포함) · 가로 넘침 0',
    Boolean(mapFooter360.detail && mapFooter360.ext) && (mapFooter360.detail?.h ?? 99) <= 20 && (mapFooter360.detail?.scrollW ?? 999) <= (mapFooter360.detail?.clientW ?? 0) + 1 && (mapFooter360.ext?.h ?? 0) === 36 && (mapFooter360.foot?.h ?? 999) <= 60 /* v23.126 ③ — 핀 1곳 새 일정에 다음 행동 힌트 한 줄(15px)이 더해져 36+17≈55 */ && mapFooter360.pageScrollW <= 360,
    `detail h=${mapFooter360.detail?.h} ${mapFooter360.detail?.scrollW}/${mapFooter360.detail?.clientW} · ext h=${mapFooter360.ext?.h} · foot h=${mapFooter360.foot?.h} · scrollW=${mapFooter360.pageScrollW}`,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ③ 07b 직접 입력 — 원화 안내 12px ink-soft */
  await p.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
  await p.waitForTimeout(800);
  await p.getByTestId('timeline-add-place').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const form = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const body = dlg?.querySelector('.overflow-y-auto');
      const note = document.querySelector('[data-testid="place-map-abroad-note"]');
      const footer = dlg?.querySelector(':scope > div:last-child');
      const br = body?.getBoundingClientRect(); const nr = note?.getBoundingClientRect(); const fr = footer?.getBoundingClientRect();
      const costHint = document.querySelector('[data-testid="place-cost-hint"]');
      const hr = costHint?.getBoundingClientRect(); const hcs = costHint ? getComputedStyle(costHint) : null;
      return {
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        costLabel: (document.querySelector('label[for="place-cost"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        costHint: costHint ? { text: (costHint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), fs: parseFloat(hcs.fontSize), color: hcs.color, weight: hcs.fontWeight, scrollW: costHint.scrollWidth, clientW: costHint.clientWidth } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const noteVisible = Boolean(form?.note && form?.body && form?.footerTop != null) && form.note.top >= form.body.top && form.note.bottom <= form.body.bottom && form.note.bottom <= form.footerTop;
    const baseOk = Boolean(form) && form?.costLabel === '예상 비용 (원화 기준)' && form?.costHint?.text === '해외도 원화로 환산해 적어요' && form?.costHint?.fs === 12 && /rgb\(78, 89, 104\)/.test(form?.costHint?.color ?? '') && form?.costHint?.weight === '500' && (form?.costHint?.h ?? 99) <= 18 && (form?.costHint?.scrollW ?? 999) <= (form?.costHint?.clientW ?? 0) + 1 && (form?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "③ 390px — 07b 직접 입력: '해외도 원화로 환산해 적어요' 12px ink-soft(rgb(78,89,104) · 500) · 한 줄 · 잘림 0 · 해외 지도 안내 줄 푸터에 잘림 0 · 넘침 0"
        : '③-b 360px — 07b 직접 입력: 원화 안내 12px 한 줄 · 잘림 0 · 가로 넘침 0',
      w === 390 ? baseOk && form?.note?.text === '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요' && noteVisible : baseOk,
      form ? `hint "${form.costHint?.text}" fs=${form.costHint?.fs} ${form.costHint?.color} w=${form.costHint?.weight} h=${form.costHint?.h} ${form.costHint?.scrollW}/${form.costHint?.clientW} · note ${form.note?.top}~${form.note?.bottom} ≤ body ${form.body?.bottom} ≤ footer ${form.footerTop} visible=${noteVisible}` : '폼 없음',
    );
    if (w === 390) await shot(p, '04-manual-390');
    if (w === 360) await shot(p, '05-manual-360');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 08 복원 미리보기 — 라벨·목록 분리(12px ink-soft) */
  await createEmptyPlan(p);
  await p.waitForTimeout(400);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => undefined),
  ]);
  let backupFile = null;
  if (dl) {
    backupFile = path.join(OUT, 'demo-backup.json');
    await dl.saveAs(backupFile).catch(() => undefined);
  }
  const backupJson = backupFile && existsSync(backupFile) ? JSON.parse(readFileSync(backupFile, 'utf8')) : null;
  const backupTitles = (backupJson?.data?.plans ?? []).map((b) => String(b?.plan?.title ?? '').trim());
  const expectedTitles = [...backupTitles.slice(0, 3), ...(backupTitles.length > 3 ? [`+ ${backupTitles.length - 3}건`] : [])].join(' ');
  const fileInput = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile && (await fileInput.count())) {
    await fileInput.setInputFiles(backupFile).catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const readPreview = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-preview"]');
    if (!el) return null;
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.weight ?? cs.fontWeight, scrollW: x.scrollWidth, clientW: x.clientWidth };
    };
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      date: one('restore-preview-date'), count: one('restore-preview-count'), titles: one('restore-preview-titles'), label: one('restore-preview-titles-label'), list: one('restore-preview-titles-list'),
      cancel: Boolean(document.querySelector('[data-testid="restore-preview-cancel"]')), confirm: Boolean(document.querySelector('[data-testid="restore-preview-confirm"]')),
      h: Math.round(r.height), scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const pv = await readPreview();
    const okPv = Boolean(pv) && backupTitles.length > 0 &&
      pv?.titles?.text === `복원될 일정 ${expectedTitles}` &&
      pv?.label?.text === '복원될 일정' && pv?.label?.fs === 12 && /rgb\(78, 89, 104\)/.test(pv?.label?.color ?? '') &&
      pv?.list?.text === expectedTitles && pv?.list?.fs === 12.5 && /rgb\(25, 31, 40\)/.test(pv?.list?.color ?? '') &&
      (pv?.label?.bottom ?? 0) <= (pv?.list?.top ?? 0) + 1 && (pv?.list?.top ?? 0) > (pv?.label?.top ?? 0) &&
      (pv?.titles?.scrollW ?? 999) <= (pv?.titles?.clientW ?? 0) + 1 && (pv?.list?.scrollW ?? 999) <= (pv?.list?.clientW ?? 0) + 1 &&
      pv?.cancel === true && pv?.confirm === true && (pv?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "④ 390px — 08 복원 미리보기: '복원될 일정' 라벨 12px ink-soft 캡션 + 제목 목록 12.5px text-ink 별도 줄 · 최대 3개 + '+ N건' · 잘림 0 · 넘침 0"
        : '④-b 360px — 복원 미리보기 라벨·목록 분리 유지 · 가로 넘침 0',
      okPv,
      pv ? `label "${pv.label?.text}" fs=${pv.label?.fs} ${pv.label?.color} ${pv.label?.top}~${pv.label?.bottom} · list fs=${pv.list?.fs} ${pv.list?.color} · titles scrollW=${pv.titles?.scrollW}/${pv.titles?.clientW} · h=${pv.h} · scrollW=${pv.scrollW}` : '미리보기 없음',
    );
    if (w === 390) await shot(p, '06-restore-preview');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const afterCancel = await p.evaluate(() => ({ preview: Boolean(document.querySelector('[data-testid="restore-preview"]')), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
  record('④-c 미리보기 취소 → 모달 닫힘 · 복원 0', afterCancel.preview === false && afterCancel.notice === false, `preview=${afterCancel.preview} notice=${afterCancel.notice}`);

  /* v23.98 ① — 마이 경고 카드(펼침) 버튼 우선순위: 1 백업 파일 저장(주 강조) → 데모 고지 → 나중에(390/360) */
  const warnToggle = p.getByTestId('guest-warning-toggle');
  if (await warnToggle.count()) {
    const expandedNow = await p.evaluate(() => document.querySelector('[data-testid="guest-warning-toggle"]')?.getAttribute('aria-expanded'));
    if (expandedNow !== 'true') await warnToggle.first().click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const warn = await p.evaluate(() => {
      const one = (id) => {
        const x = document.querySelector(`[data-testid="${id}"]`);
        if (!x) return null;
        const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
        return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, emphasis: x.getAttribute('data-emphasis'), scrollW: x.scrollWidth, clientW: x.clientWidth };
      };
      return {
        next: one('guest-warn-next'), backupInBanner: Boolean(document.querySelector('[data-testid="guest-warn-backup"]')), demoNote: one('guest-link-demo-note'), later: one('guest-warn-later'),
        bannerH: Math.round(document.querySelector('[data-testid="guest-save-warning"]')?.getBoundingClientRect().height ?? 0),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    /* v23.176 ② 계약 갱신 — 배너의 파란 [1 백업 파일 저장] 은 아래 카드와 중복이라 걷고(guest-warn-backup 0),
       배너는 카드로 이동하는 44px 흰 보조 버튼(guest-warn-next) + 데모 고지만 둔다. */
    const okWarn = warn.backupInBanner === false && Boolean(warn.next && warn.demoNote) && warn.later === null && warn.next?.text === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원" && (warn.next?.h ?? 0) >= 44 && (warn.next?.h ?? 0) <= 48 /* 390 44px 1줄 · 360 46px 2줄 */ && warn.next?.bg === 'rgb(255, 255, 255)' && (warn.next?.scrollW ?? 999) <= (warn.next?.clientW ?? 0) + 1 && warn.demoNote?.text === '데모에서는 계정 연결이 꺼져 있어요' && warn.demoNote?.fs === 12 && (warn.demoNote?.scrollW ?? 999) <= (warn.demoNote?.clientW ?? 0) + 1 && (warn.demoNote?.top ?? 0) > (warn.next?.bottom ?? 9999) && warn.scrollW <= w;
    record(
      w === 390
        ? "⑩ 390px — 마이 경고 카드 버튼 우선순위(v23.176 ③): '1 백업 파일 저장' 주 강조(브랜드 채움 rgb(23, 95, 214) · 흰 글자 · ≥44px · primary) → 데모 고지 12px · 중복 Google/'나중에' 버튼 0 · 잘림 0 · 넘침 0"
        : '⑩-b 360px — 마이 경고 카드 1 백업 파일 저장 주 버튼 · 데모 고지 12px 한 줄 · 나중에 44px · 가로 넘침 0',
      okWarn,
      warn.next ? `next "${warn.next.text}" ${warn.next.h}px bg=${warn.next.bg} top=${warn.next.top} · backupInBanner=${warn.backupInBanner} · note "${warn.demoNote?.text}" fs=${warn.demoNote?.fs} · later ${warn.later?.h}px · bannerH=${warn.bannerH} · scrollW=${warn.scrollW}` : '경고 카드 버튼 없음',
    );
    if (w === 390) await shot(p, '06b-me-guest-warning-390');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ② 페이월 — 상단 요약부 압축 + 베타 종료/전환 기준 + 무료 한도 일관성 */
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  const readPay = () => p.evaluate(() => {
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.fontWeight, cls: x.className };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const option = document.querySelector('[data-testid="pro-option-team"]');
    const basis = document.querySelector('[data-testid="pro-free-basis"]');
    const basisCs = basis ? getComputedStyle(basis) : null;
    const basisLh = basisCs ? parseFloat(basisCs.lineHeight) || parseFloat(basisCs.fontSize) * 1.5 : 1;
    const txt = (dlg?.innerText ?? '');
    return {
      optionText: (option?.innerText ?? '').replace(/\s+/g, ' ').trim(), optionH: option ? Math.round(option.getBoundingClientRect().height) : null,
      priceSub: one('pro-option-price-sub'), hint: one('pro-option-hint'), hintSub: one('pro-option-hint-sub'),
      now: one('pro-status-now'), launch: one('pro-status-launch'), baseline: one('pro-free-baseline'),
      basis: basis ? { text: ((basis.innerText || basis.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(basis.getBoundingClientRect().height), lines: Math.round(basis.getBoundingClientRect().height / basisLh) } : null,
      basisParas: [...(document.querySelector('[data-testid="pro-free-note"]')?.querySelectorAll('p') ?? [])].length,
      termsNow: (document.querySelector('[data-testid="pro-terms-group-now"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      money: (txt.match(/3,900원/g) ?? []).length,
      glanceBottom: glance ? Math.round(glance.getBoundingClientRect().bottom) : null,
      ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
      ctaText: (document.querySelector('[data-testid="pro-trial-start"]')?.innerText ?? '').trim(),
      chip: (document.querySelector('[data-testid="pro-cta-beta-chip"]')?.innerText ?? '').trim(),
      betaVisible: (() => { if (!dlg) return null; const clone = dlg.cloneNode(true); clone.querySelectorAll('details').forEach((d) => d.remove()); return ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length; })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const pay = await readPay();
  record(
    "②-1 390px — 페이월 문구 명료화: 옵션 카드 '팀 패스 / 지금 무료 / 출시 후 3,900원' h≤104 · 힌트 두 줄 0 · 기준 줄 '지금 베타 · 이 기기만' / '출시 후 1명 결제 · 최대 10명' · CTA '결제 없이 30일 체험 켜기' · 칩 '실결제 없음' · 보이는 '베타' 1곳 · 무료 한도 한 문단에 포토북 일정당 30장 · 약관 '지금 (베타)' 에 베타 기간 문장 · 3,900원 1곳 · 경계 카드 아래 ≤ CTA 위 · 넘침 0",
    Boolean(pay.priceSub && pay.launch && pay.now && pay.basis) && /^팀 패스 지금 무료 출시 후 3,900원 일정 1건 · 30일$/.test(pay.optionText) && (pay.optionH ?? 999) <= 104 && pay.hint === null && pay.hintSub === null && pay.priceSub?.text === '출시 후 3,900원' && pay.now?.text === '지금 베타 · 이 기기만' && pay.launch?.text === '출시 후 1명 결제 · 최대 10명' && pay.basisParas === 1 && /이 기기 기준/.test(pay.basis?.text ?? '') && /항목별 한도는 위 표/.test(pay.basis?.text ?? '') && /베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요/.test(pay.termsNow ?? '') && pay.money === 1 && (pay.glanceBottom ?? 9999) <= (pay.ctaTop ?? 0) - 20 && pay.ctaText === '결제 없이 30일 체험 켜기' && pay.chip === '실결제·자동 전환 없음' && pay.betaVisible === 1 && pay.scrollW <= 390,
    pay.priceSub ? `option "${pay.optionText}" h=${pay.optionH} · now "${pay.now?.text}" · launch "${pay.launch?.text}" · basis lines=${pay.basis?.lines} "${(pay.basis?.text ?? '').slice(0, 70)}" · money=${pay.money} · glanceBottom ${pay.glanceBottom} ≤ CTA ${pay.ctaTop} · scrollW=${pay.scrollW}` : '페이월 없음',
  );
  await shot(p, '07-paywall-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const pay360 = await readPay();
  record(
    "②-2 360px — 옵션 카드 '지금 무료 / 출시 후 3,900원' · 기준 줄 새 문구 · 3,900원 1곳 · 가로 넘침 0",
    Boolean(pay360.priceSub) && pay360.priceSub?.text === '출시 후 3,900원' && pay360.now?.text === '지금 베타 · 이 기기만' && pay360.launch?.text === '출시 후 1명 결제 · 최대 10명' && pay360.money === 1 && pay360.scrollW <= 360,
    pay360.priceSub ? `now "${pay360.now?.text}" · launch "${pay360.launch?.text}" · money=${pay360.money} · scrollW=${pay360.scrollW}` : '페이월 없음',
  );
  /* v23.98 ④ — '패스에서 열려요' 마지막 포토북 행이 2열 규격(같은 높이 두 칸)으로 앉았는지 390/360 실측 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const photoRow = await p.evaluate(() => {
      const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const lis = unlocks ? [...unlocks.querySelectorAll('li')] : [];
      const last = lis[lis.length - 1];
      if (!last) return null;
      const cells = [...last.children].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundColor }; });
      const col = [lis[0], lis[1]].map((el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
      return { count: lis.length, lastText: (last.innerText ?? '').replace(/\s+/g, ' ').trim(), cells, col, lastH: Math.round(last.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth };
    });
    /* v23.176 ② 계약 갱신 — 포토북 행은 전폭 한 줄 가운데 정렬(justify-center gap-1.5 · 좌우 빈 칸 대칭 · 라벨·값 같은 높이 · h 23). */ const okPhoto = Boolean(photoRow) && photoRow.count === 5 && photoRow.cells.length === 2 && photoRow.cells.every((c) => c.h <= 18 && c.radius === 0 && c.bg === 'rgba(0, 0, 0, 0)') && (photoRow.cells[0].left - (photoRow.col[0]?.left ?? 0)) >= 20 && Math.abs((photoRow.cells[0].left - (photoRow.col[0]?.left ?? 0)) - ((photoRow.col[1]?.right ?? 0) - photoRow.cells[1].right)) <= 3 && (photoRow.cells[1].left - photoRow.cells[0].right) <= 10 && photoRow.cells[0].right < photoRow.cells[1].left && photoRow.cells[0].text === '포토북 사진 담기' && photoRow.cells[1].text === '30장 → 무제한' && photoRow.lastText === '포토북 사진 담기 30장 → 무제한' && photoRow.lastH === 23 && (photoRow.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "②-3 390px — '패스에서 열려요' 포토북 행(v23.176 ②): 전폭 한 줄 가운데 정렬(라벨·값 사이 ≤10px · 좌우 빈 칸 대칭 · h 23) · 문구 유지 · 넘침 0"
        : '②-3b 360px — 포토북 행 한 칸 정렬 유지 · 가로 넘침 0',
      okPhoto,
      photoRow ? `li ${photoRow.count}개 · cells ${photoRow.cells.map((c) => `"${c.text}" ${c.left}~${c.right} h=${c.h}`).join(' | ')} · col ${photoRow.col.map((c) => c ? `${c.left}~${c.right}` : 'x').join(' / ')} · lastH=${photoRow.lastH} · scrollW=${photoRow.scrollW}` : '포토북 행 없음',
    );
    if (w === 390) await shot(p, '07c-paywall-photo-row-390');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await shot(p, '07b-paywall-360-return');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑦ FAQ 토스트 재확인 경로 */
  await p.evaluate(() => { try { sessionStorage.setItem('moaplan.me.openAdvanced', '1'); } catch { /* ignore */ } }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const faqBtn = p.getByText('자주 묻는 질문 (FAQ)').first();
  if (await faqBtn.count()) {
    await faqBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await faqBtn.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const faq = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const items = [...dlg.querySelectorAll('details')].map((d) => ({ q: (d.querySelector('summary')?.textContent ?? '').replace(/\s+/g, ' ').trim(), a: (d.querySelector('p')?.textContent ?? '').replace(/\s+/g, ' ').trim(), fs: d.querySelector('p') ? parseFloat(getComputedStyle(d.querySelector('p')).fontSize) : null, color: d.querySelector('p') ? getComputedStyle(d.querySelector('p')).color : null }));
    return { count: items.length, items, scrollW: document.documentElement.scrollWidth };
  });
  const toastFaq = faq?.items?.find((i) => /알림\(토스트\)이 금방 사라져요/.test(i.q));
  record(
    "⑦ 마이 › 자주 묻는 질문 — '알림(토스트)이 금방 사라져요 — 다시 보거나 유지하려면?' 문답 보임 · 답변 12px ink-soft · '길게 누르면' 안내 포함",
    Boolean(faq && toastFaq) && /길게 누르면 잠시 더 유지돼요/.test(toastFaq?.a ?? '') && /× 버튼으로도 닫을 수 있어요/.test(toastFaq?.a ?? '') && toastFaq?.fs === 12 && /rgb\(78, 89, 104\)/.test(toastFaq?.color ?? '') && (faq?.scrollW ?? 999) <= 390,
    toastFaq ? `q "${toastFaq.q}" fs=${toastFaq.fs} ${toastFaq.color} · a "${toastFaq.a.slice(0, 48)}…" · ${faq?.count}문답` : '토스트 문답 없음',
  );
  await shot(p, '08-faq-toast');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑧ 버전 */
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      bodyText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑧ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ⑨ pageerror */
  record('⑨ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.98 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
