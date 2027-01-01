/**
 * v23.90 화면 검증 (데모, 390×844 · 360×800)
 *   ① 마이 배너 슬림화 — 3줄(≤66px) · '1 백업 파일 저장 → 2/2 Google 로그인 → 복원' · 카카오 한 줄 ·
 *      '저장·백업 안내 다시 보기' 시트에 복원 경로('마이 › 백업 파일에서 복원') 유지 · 접힘 ≤ 80px
 *   ② 랜드마크 1탭 직후 — 완료 토스트가 상단(헤더 아래 104px) 컴팩트 알약(≤40px) · 헤더·후속 안내·지도와 겹침 0 · 눌러서 닫기
 *      · 후속 안내 중 '이 기기에만 저장' 미니 칩(guest-device-chip ≤22px) 유지 · 위치 공유 말풍선은 비켜남 · 닫으면 복귀
 *   ③ 지도 안내(성수동) — 외부 지도 길찾기 보이는 36px · after ±4px = 누름 44px · 메타 토글과 겹침 0 ·
 *      note h ≤ 165/185(접힘) ≤ 200/230(펼침) · 첫 구간 칩 하단 탭 위 · 넘침 0
 *   ④ 07b 직접 입력 폼 — 390×844 첫 화면에서 '지도 앱에서 찾기' 해외 안내 줄이 푸터 경계에 잘리지 않는다(완전 노출) ·
 *      장소명·주소 예시 placeholder 유지 · 360px 넘침 0
 *   ⑤ 버전 0.8.90 (v23.90) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2390
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2390');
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

  /* ① 마이 배너 — 슬림화(3줄) + 상세는 시트로 위임 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const collapsed = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-save-warning"]');
    return el ? { h: Math.round(el.getBoundingClientRect().height), collapsed: el.getAttribute('data-collapsed') } : null;
  });
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const meBanner = await p.evaluate(() => {
    const bodyEl = document.querySelector('[data-testid="guest-warning-body"] p');
    const el = document.querySelector('[data-testid="guest-save-warning"]');
    const pr = bodyEl?.getBoundingClientRect();
    const br = el?.getBoundingClientRect();
    const cs = bodyEl ? getComputedStyle(bodyEl) : null;
    const lh = cs ? parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5 : 0;
    const infoBtn = document.querySelector('[data-testid="me-guest-save-info"]');
    const ir = infoBtn?.getBoundingClientRect();
    return {
      body: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      bodyH: Math.round(pr?.height ?? 0),
      bodyLines: pr && lh ? Math.round(pr.height / lh) : null,
      bannerH: Math.round(br?.height ?? 0),
      bannerBottom: Math.round(br?.bottom ?? 0),
      info: infoBtn ? { text: (infoBtn.innerText ?? '').trim(), h: Math.round(ir.height), bottom: Math.round(ir.bottom) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "①-1 390px — 마이 배너 슬림화 — 본문 3줄(≤66px) · '1 백업 파일 저장 → 2/2 Google 로그인 → 복원' · 카카오 한 줄 · 옛 상세 문장 0 · 접힘 ≤ 80px · 넘침 0",
    Boolean(meBanner) && meBanner.bodyLines >= 2 && meBanner.bodyLines <= 3 && meBanner.bodyH <= 66 &&
      /* v23.185 ② — 본문은 경고 한 문장만(1→2→3·카카오는 배너 버튼·카드 구분선). */
      (meBanner.body.match(/이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요\./g) ?? []).length === 1 && /1 백업 파일 저장 → 2 복원/.test(meBanner.body) && !/1 백업 파일 저장 → 2 로그인/.test(meBanner.body) &&
      !/게스트 일정이 사라질/.test(meBanner.body) && !/불러오면 이어져요/.test(meBanner.body) && meBanner.bannerH <= 285 && /* v23.98 ① 펼친 본문 '1 백업 파일 저장' 버튼 행(+44px) 반영 */
      Boolean(collapsed) && collapsed.collapsed === 'true' && (collapsed.h ?? 999) <= 80 &&
      Boolean(meBanner.info) && meBanner.info?.text === '저장·백업 안내 다시 보기' && meBanner.scrollW <= 390,
    meBanner ? `본문 ${meBanner.bodyLines}줄 h=${meBanner.bodyH} · 배너 h=${meBanner.bannerH} · 접힘 h=${collapsed?.h} · "${meBanner.body.slice(0, 80)}" · 정보버튼 "${meBanner.info?.text}"` : '배너 없음',
  );
  await shot(p, '01-me-banner-slim');
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const infoSheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const text = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
    const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    return { open: true, text, path: (path?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
  });
  record(
    "①-2 390px — '저장·백업 안내 다시 보기' 시트에 상세 절차 유지 — 백업 저장 경로(다운로드 › moaplan-backup-날짜.json) · 마이 › '백업 파일에서 복원' · 넘침 0",
    Boolean(infoSheet) && /다운로드 › moaplan-backup-날짜\.json/.test(infoSheet.path ?? '') && /마이 › '백업 파일에서 복원'/.test(infoSheet.path ?? '') && infoSheet.scrollW <= 390,
    infoSheet ? `시트 열림 · 경로 "${infoSheet.path?.slice(0, 70)}"` : '시트가 열리지 않음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ② 랜드마크 1탭 직후 — 상단 컴팩트 토스트 + 기기 저장 미니 칩 */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const beforeFollow = await p.evaluate(() => ({
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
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
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), aria: el.getAttribute('aria-label') ?? '' };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const tr = rect(toastEl);
    const hr = rect(document.querySelector('header'));
    const fr = rect(document.querySelector('[data-testid="landmark-next-action"]'));
    const bar = rect(document.querySelector('[data-testid="travelbar"]'));
    const chipEl = document.querySelector('[data-testid="guest-device-chip"]');
    const cr = rect(chipEl);
    const mr = rect(document.querySelector('[data-map-scope]'));
    return {
      liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
      guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
      deviceChip: one('guest-device-chip'),
      follow: one('landmark-next-action'),
      toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      toastRect: tr,
      toastPlacement: toastEl?.getAttribute('data-placement') ?? null,
      toastRadius: toastEl ? parseFloat(getComputedStyle(toastEl).borderTopLeftRadius) : null,
      toastFs: toastEl ? parseFloat(getComputedStyle(toastEl).fontSize) : null,
      headerRect: hr,
      travelRect: bar,
      mapRect: mr,
      overlapHeader: overlap(tr, hr),
      overlapTravel: overlap(tr, bar),
      overlapFollow: overlap(tr, fr),
      overlapMap: overlap(tr, mr),
      overlapChipFollow: overlap(cr, fr),
      overlapChipMap: overlap(cr, mr),
      chipHit: chipEl ? (() => { const a = getComputedStyle(chipEl, '::after'); const r = chipEl.getBoundingClientRect(); return { top: Math.round(r.top + (parseFloat(a.top) || 0)), bottom: Math.round(r.bottom - (parseFloat(a.bottom) || 0)), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height - (parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0)) }; })() : null,
      chipHitOverlaps: chipEl ? (() => { const a = getComputedStyle(chipEl, '::after'); const r = chipEl.getBoundingClientRect(); const hr = { top: r.top + (parseFloat(a.top) || 0), bottom: r.bottom - (parseFloat(a.bottom) || 0), left: r.left, right: r.right }; return [...document.querySelectorAll('button, a, input, textarea, [role="button"]')].filter((el) => el.getAttribute('data-testid') !== 'guest-device-chip').filter((el) => { const er = el.getBoundingClientRect(); if (er.width === 0 || er.height === 0) return false; return !(hr.right <= er.left || hr.left >= er.right || hr.bottom <= er.top || hr.top >= er.bottom); }).map((el) => el.getAttribute('data-testid') || (el.innerText ?? '').trim().slice(0, 12)).slice(0, 4); })() : [],
      scrollW: document.documentElement.scrollWidth,
    };
  });
  /* v23.98 ④ — 토스트 동안은 후속 배너를 미룬다. ②-1 은 토스트가 떠 있는 순간(followToast), ②-2 는 토스트가 사라진 뒤(follow)를 읽는다. */
  const followToast = await readFollow();
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(200); }
  await p.waitForTimeout(350);
  const follow = await readFollow();
  const chipName = (beforeFollow.chips[0] ?? '').replace(/^\+?\s*/, '').trim();
  record(
    "②-1 390px — 랜드마크 1탭 직후 상단 완료 토스트 — 헤더 안 자리 확보(40px) 13px 알약(h ≤ 40) · 여행 정보 카드·후속 안내·지도 겹침 0 · 'Day 1에 추가했어요 · 장소'",
    Boolean(followToast.toastRect) && followToast.toast === `Day 1에 추가했어요 · ${chipName}` && followToast.toastPlacement === 'top' &&
      (followToast.toastRect?.top ?? 0) >= 104 && (followToast.toastRect?.top ?? 99) <= 112 &&
      (followToast.toastRect?.bottom ?? 999) <= (followToast.headerRect?.bottom ?? 0) &&
      (followToast.toastRect?.h ?? 99) <= 40 && followToast.toastFs === 13 && (followToast.toastRadius ?? 0) >= 16 &&
      followToast.overlapTravel === false && followToast.overlapMap === false && followToast.scrollW <= 390,
    followToast.toastRect ? `toast ${followToast.toastRect.left}~${followToast.toastRect.right} × ${followToast.toastRect.top}~${followToast.toastRect.bottom}(h=${followToast.toastRect.h}) r=${followToast.toastRadius} fs=${followToast.toastFs} · headerBottom=${followToast.headerRect?.bottom} · mapTop=${followToast.mapRect?.top} · overlaps travel/map ${followToast.overlapTravel}/${followToast.overlapMap}` : '토스트 없음',
  );
  record(
    "②-2 390px — 랜드마크 후속 안내 중 '이 기기에만 저장' 미니 칩 유지 — 20px 이하 알약 · 후속 안내·지도 겹침 0 · 위치 공유 말풍선은 비켜남 · 전체 띠는 숨김",
    beforeFollow.liveHint === true && beforeFollow.guestStrip === false && beforeFollow.deviceChip === false &&
      Boolean(follow.deviceChip) && follow.deviceChip?.text === '이 기기에만 저장' && (follow.deviceChip?.h ?? 99) <= 22 &&
      (follow.deviceChip?.right ?? 999) <= 390 && (follow.deviceChip?.bottom ?? 9999) <= (follow.follow?.top ?? 0) &&
      follow.liveHint === false && follow.guestStrip === false && follow.overlapChipFollow === false && follow.overlapChipMap === false &&
      (follow.chipHit?.h ?? 0) >= 44 && (follow.chipHitOverlaps ?? []).length === 0 &&
      /이 기기에만 저장/.test(follow.deviceChip?.aria ?? '') && follow.scrollW <= 390,
    follow.deviceChip ? `chip "${follow.deviceChip.text}" ${follow.deviceChip.w}×${follow.deviceChip.h}@${follow.deviceChip.top}~${follow.deviceChip.bottom} · 누름 ${follow.chipHit?.top}~${follow.chipHit?.bottom}(h=${follow.chipHit?.h}) · overlaps=[${(follow.chipHitOverlaps ?? []).join(',')}] · follow top=${follow.follow?.top} · before live=${beforeFollow.liveHint} strip=${beforeFollow.guestStrip} · after live=${follow.liveHint} strip=${follow.guestStrip}` : '미니 칩 없음',
  );
  await shot(p, '02-landmark-top-toast-chip');
  /* 토스트를 누르면 닫힌다 */
  await p.getByTestId('toast').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const toastGone = await p.evaluate(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  record('②-3 390px — 상단 완료 토스트를 누르면 바로 닫힌다(터치 닫기)', toastGone === true, `gone=${toastGone}`);
  /* 미니 칩을 누르면 저장·백업 안내 시트가 열린다 */
  await p.getByTestId('guest-device-chip').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const chipOpens = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-sheet-safe-card"]')) || Boolean(document.querySelector('[role="dialog"]')));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(450);
  record('②-4 390px — 미니 칩을 누르면 저장·백업 안내 시트가 열린다 · 닫아도 후속 안내는 유지', chipOpens === true && Boolean(await p.getByTestId('landmark-next-action').count()), `열림=${chipOpens}`);
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const afterClose = await p.evaluate(() => ({
    follow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
    deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    stripText: (document.querySelector('[data-testid="guest-first-save-strip"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    scrollW: document.documentElement.scrollWidth,
  }));
  record(
    "②-5 390px — 후속 안내를 닫으면 미니 칩은 사라지고 '이 기기에만 있어요' 띠가 먼저 돌아온다(위치 공유 말풍선은 띠와 동시 노출 0 — 미룸 · v23.110 ③)",
    afterClose.follow === false && afterClose.deviceChip === false && afterClose.liveHint === false && afterClose.guestStrip === true && /이 기기에만 있어요/.test(afterClose.stripText) && /백업 받기/.test(afterClose.stripText) && afterClose.scrollW <= 390,
    `follow=${afterClose.follow} chip=${afterClose.deviceChip} live=${afterClose.liveHint} strip=${afterClose.guestStrip} "${afterClose.stripText.slice(0, 40)}"`,
  );

  /* ③ 지도 안내 — 성수동 */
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
      return { toggleOverlap: inter(hitOf('map-meta-toggle'), hitOf('map-external-directions')) };
    });
    record(
      `③-c ${w}px — 외부 지도 길찾기 누름 띠(44px)가 메타 토글 누름 띠와 겹치지 않는다(가로 분리)`,
      hitCheck.toggleOverlap === false,
      `overlap=${hitCheck.toggleOverlap}`,
    );
    const okClosed =
      Boolean(closed.toggle && closed.source && closed.detail && closed.ext && closed.limit) &&
      closed.toggle.text === '지도 안내' && closed.toggle.fs === 12 && closed.toggle.h <= 30 &&
      /^지도 · (OSM|Google|Kakao|구글|카카오)$/.test(closed.source.text ?? '') /* v23.91: 데모 키 한도 회복 시 Google */ && closed.source.fs === 12 && closed.source.h <= 26 && closed.source.right <= w &&
      closed.detail.text === '구간 탭 시 길찾기' && closed.detail.fs === 12 && closed.detail.h <= 20 &&
      closed.ext.text === '외부 지도 길찾기' && /^https:\/\/www\.google\.com\/maps\/dir\/\?/.test(closed.ext.href) && closed.ext.target === '_blank' &&
      closed.ext.h === 36 && closed.ext.fs === 12 && closed.ext.right <= w && closed.ext.afterTop === -4 && closed.ext.afterBottom === -4 && closed.ext.touchH === 44 && sameRow &&
      closed.limit.text === '구간 탭 시 길찾기' && closed.limit.fs === 12 && closed.limit.h <= 20 &&
      closed.line === null && closed.metaBody === false && closed.badges.length === 0 &&
      closed.noteH <= (w === 390 ? 165 : 185) && closed.scrollW <= w;
    record(
      `③ ${w}px — 지도 안내 기본(접힘): 외부 지도 길찾기 보이는 36px(누름 44px) · 4km/h 각주 1줄 + 한계 줄 1줄 · note h ≤ ${w === 390 ? 165 : 185} · 넘침 0`,
      okClosed,
      closed.toggle ? `note ${closed.noteH}px · ext ${closed.ext?.w}×${closed.ext?.h} after ${closed.ext?.afterTop}/${closed.ext?.afterBottom} touch=${closed.ext?.touchH} sameRow=${sameRow} · limit h=${closed.limit?.h} fs=${closed.limit?.fs} · scrollW=${closed.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '03-map-note-closed');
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
      `③-b ${w}px — 지도 안내 펼침: 배지 4개 한 줄 · 기본 줄 + 각주·외부 길찾기(36px)·한계 줄 유지 · note h ≤ ${w === 390 ? 200 : 230} · 첫 구간 칩 하단 탭 위 · 넘침 0`,
      okOpen,
      opened.toggle ? `note ${closed.noteH}→${opened.noteH}px · badges oneRow=${badgesOneRow} · ext touch=${opened.ext?.touchH} · seg ${opened.seg?.bottom} ≤ nav ${opened.seg?.navTop} · scrollW=${opened.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '04-map-note-open');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ④ 07b 직접 입력 폼 — 하단 안내 줄이 푸터 경계에 잘리지 않는다 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const form = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const body = dlg.querySelector('.overflow-y-auto');
      const note = document.querySelector('[data-testid="place-map-abroad-note"]');
      const footer = dlg.querySelector(':scope > div:last-child');
      const br = body?.getBoundingClientRect();
      const nr = note?.getBoundingClientRect();
      const fr = footer?.getBoundingClientRect();
      return {
        title: document.querySelector('[data-testid="place-title"]')?.getAttribute('placeholder') ?? document.querySelector('#place-title')?.getAttribute('placeholder') ?? null,
        address: document.querySelector('[data-testid="place-address"]')?.getAttribute('placeholder') ?? document.querySelector('#place-address')?.getAttribute('placeholder') ?? null,
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom), scrollTop: Math.round(body.scrollTop), scrollH: body.scrollHeight, clientH: body.clientHeight } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const visible = Boolean(form?.note && form?.body && form?.footerTop != null) && form.note.top >= form.body.top && form.note.bottom <= form.body.bottom && form.note.bottom <= form.footerTop;
    record(
      w === 390
        ? "④ 390px — 07b 직접 입력 첫 화면: '지도 앱에서 찾기' 해외 안내 줄이 푸터에 걸쳐 잘리지 않고 전부 보인다(노트 bottom ≤ 본문 bottom ≤ 푸터 top) · 예시 placeholder 유지 · 넘침 0"
        : '④-b 360px — 07b 직접 입력 폼 가로 넘침 0 · 예시 placeholder 유지',
      w === 390
        ? Boolean(form) && form?.note !== null && form?.note?.text === '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요' && visible && form?.title === '예) 도톤보리' && form?.address === '예) Dotonbori, Chuo-ku, Osaka' && (form?.scrollW ?? 999) <= 390
        : Boolean(form) && form?.title === '예) 도톤보리' && form?.address === '예) Dotonbori, Chuo-ku, Osaka' && (form?.scrollW ?? 999) <= 360,
      form ? `note ${form.note?.top}~${form.note?.bottom}(h=${form.note?.h}) · body ${form.body?.top}~${form.body?.bottom} · footerTop ${form.footerTop} · visible=${visible} · scrollW=${form.scrollW}` : '폼 없음',
    );
    if (w === 390) await shot(p, '05-place-manual-390');
    if (w === 360) await shot(p, '05-place-manual-360');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑤ 버전 */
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
  record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.90 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
