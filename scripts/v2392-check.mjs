/**
 * v23.92 화면 검증 (데모, 390×844 · 360×800)
 *   ① 마이 복원 안내 — 백업 파일을 고르면 복원 전 미리보기 모달 → 취소 시 복원 안 됨(회귀 유지)
 *   ② 랜드마크 1탭 직후 — 상단 완료 토스트(13px · 3.8초 · 헤더 안 자리 확보 40px) 겹침 0 +
 *      길게 누르면(≥400ms) 사라지지 않고 손을 떼면 남은 시간+1.6초 유지 · 짧게 누르면 바로 닫힘 · 360px
 *   ③ 게스트 시트 녹색 박스 축약 — 칩 '1/2 백업 저장'(전 없음) · '아직 백업 파일을 받은 적이 없어요' 0 ·
 *      경로 상자·복원 안내 유지 · h ≤ 743 · 스크롤 0 · 390/360
 *   ④ 페이월 옵션 카드 두 줄 — '베타 기간: 이 기기 1대 무료 체험' / '출시 후: 1명 결제·최대 10명' ·
 *      CTA 위에 안 가림 · 경계 카드 아래 ≤ CTA 위 · 이용 안내 3묶음 유지 · 390/360
 *   ⑤ 장소 검색 — '지도 링크 붙여넣기' 설명 말줄임 0(두 줄 허용 · 전체 문장 보임) · 출처 한 줄 유지
 *   ⑥ 장소 상세 — 출처가 읽기 쉬운 이름('추천 장소' / '앱 추천 목록')으로 보임 · 원시 코드 0
 *   ⑦ 버전 0.8.92 (v23.92) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2392
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2392');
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

  /* ① 마이 복원 안내 — 시험 안내 미리보기 문구 (회귀) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const meCard = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const trial = document.querySelector('[data-testid="me-backup-trial-hint"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    const trr = trial?.getBoundingClientRect();
    return {
      h: Math.round(r.height),
      bottom: Math.round(r.bottom),
      trial: trial ? { text: (trial.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(trial).fontSize), bottom: Math.round(trr.bottom) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "①-1 390px — 마이 백업·복원 카드 시험 안내에 미리보기 문구 — '파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요' · 첫 화면 안 · 넘침 0",
    Boolean(meCard?.trial) && meCard.trial?.fs === 12 &&
      /파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요/.test(meCard.trial?.text ?? '') &&
      (meCard.trial?.bottom ?? 9999) <= 844 && (meCard?.scrollW ?? 999) <= 390,
    meCard ? `card h=${meCard.h} · trial bottom=${meCard.trial?.bottom} "${(meCard.trial?.text ?? '').slice(0, 60)}"` : '카드 없음',
  );

  /* ③ 게스트 저장 시트 녹색 박스 축약 (백업 파일을 내려받기 전 = 저장 전 상태) */
  const warnToggle = p.getByTestId('guest-warning-toggle');
  if (await warnToggle.count()) {
    await warnToggle.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const infoBtn = p.getByTestId('me-guest-save-info');
  if (await infoBtn.count()) {
    await infoBtn.first().click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), role: el.getAttribute('role'), step: el.getAttribute('data-step') };
    };
    const stepsEl = document.querySelector('[data-testid="guest-sheet-steps"]');
    const kids = [...(stepsEl?.children ?? [])].filter((c) => c.getAttribute('data-step'));
    const safe = document.querySelector('[data-testid="guest-sheet-safe-card"]');
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      safeH: safe ? Math.round(safe.getBoundingClientRect().height) : null,
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      steps: box('[data-testid="guest-sheet-steps"]'),
      stepKids: kids.map((c) => ({ text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), step: c.getAttribute('data-step'), active: c.getAttribute('data-active') })),
      lastBackup: box('[data-testid="guest-sheet-last-backup"]'),
      next: box('[data-testid="guest-sheet-next-step"]'),
      backup: box('[data-testid="guest-sheet-backup"]'),
      fold: box('[data-testid="guest-sheet-login-fold-summary"]'),
      bodyText: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const s = await readSheet();
    const okSheet =
      Boolean(s) && s.stepKids.length === 2 && s.stepKids[0]?.step === '1' && s.stepKids[0]?.active === 'true' && s.stepKids[1]?.step === '2' && s.stepKids[1]?.active === 'false' &&
      /1단계 1\/2 백업 저장(?! 전)/.test(s.steps?.text ?? '') && /2단계 2\/2 로그인 → 복원/.test(s.steps?.text ?? '') && s.steps?.fs === 12 &&
      !/1\/2 백업 저장 전/.test(s.bodyText) && !/아직 백업 파일을 받은 적이 없어요/.test(s.bodyText) && s.lastBackup === null &&
      s.next?.role === 'status' && s.next?.step === '1' && s.next?.fs === 13 &&
      /^1단계 — 백업 파일을 먼저 저장해 두세요$/.test(s.next?.text ?? '') &&
      /^1\/2\s*백업 파일로 저장하러 가기$/.test(s.backup?.text ?? '') &&
      /로그인 → 복원까지 해야 이 계정에 남아요/.test(s.bodyText) &&
      /백업 저장 → 다운로드 › moaplan-backup-날짜\.json/.test(s.bodyText) && /로그인 → 마이 › '백업 파일에서 복원'/.test(s.bodyText) &&
      s.scrollH <= s.clientH + 1 && s.h <= 743 && s.scrollW <= w;
    record(
      `③ ${w}px — 게스트 시트 녹색 박스 축약: 칩 '1/2 백업 저장'(전 없음) · '아직 백업 파일을 받은 적이 없어요' 0 · 마지막 백업 줄 0(백업 전) · 경로·복원 안내·다음 단계 띠 role=status 유지 · h ≤ 743 · 스크롤 0`,
      okSheet,
      s ? `h=${s.h} safeH=${s.safeH} scroll=${s.scrollH}/${s.clientH} · steps "${s.steps?.text}" · lastBackup=${s.lastBackup ? '있음' : '없음'} · next step=${s.next?.step}/${s.next?.role} · scrollW=${s.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '03-guest-sheet-clean');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ①-2 백업 파일 내려받기 → 같은 파일 고르기 → 미리보기 모달 */
  await p.waitForTimeout(400);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => undefined),
  ]);
  let backupFile = null;
  if (dl) {
    backupFile = path.join(OUT, 'demo-backup.json');
    await dl.saveAs(backupFile).catch(() => undefined);
  }
  record('①-2 390px — 백업 파일 저장 버튼으로 moaplan-backup-YYYY-MM-DD.json 내려받기', Boolean(dl && backupFile && existsSync(backupFile)), dl ? `download=${dl.suggestedFilename()}` : '다운로드 없음');
  await p.waitForTimeout(600);
  const fileInput = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile && (await fileInput.count())) {
    await fileInput.setInputFiles(backupFile).catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const preview = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-preview"]');
    if (!el) return null;
    const date = document.querySelector('[data-testid="restore-preview-date"]');
    const count = document.querySelector('[data-testid="restore-preview-count"]');
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      date: (date?.innerText ?? '').trim(),
      count: (count?.innerText ?? '').trim(),
      cancel: Boolean(document.querySelector('[data-testid="restore-preview-cancel"]')),
      confirm: Boolean(document.querySelector('[data-testid="restore-preview-confirm"]')),
      h: Math.round(r.height),
      scrollW: document.documentElement.scrollWidth,
      restoredNotice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')),
    };
  });
  record(
    "①-3 390px — 백업 파일을 고르면 복원 전 미리보기 모달 — '저장 날짜 YYYY-MM-DD' · '일정 N건' · 취소/복원하기 · 아직 복원 전",
    Boolean(preview) && /^저장 날짜 \d{4}-\d{2}-\d{2}$/.test(preview?.date ?? '') && /일정 \d+건/.test(preview?.count ?? '') &&
      /복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(preview?.text ?? '') &&
      preview?.cancel === true && preview?.confirm === true && preview?.restoredNotice === false && (preview?.scrollW ?? 999) <= 390,
    preview ? `date "${preview.date}" · count "${preview.count}" · h=${preview.h}` : '미리보기 모달 없음',
  );
  await shot(p, '01-restore-preview');
  await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const afterCancel = await p.evaluate(() => ({ preview: Boolean(document.querySelector('[data-testid="restore-preview"]')), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
  record('①-4 390px — 미리보기에서 취소 → 모달 닫힘 · 복원되지 않음(복원 완료 배너 0)', afterCancel.preview === false && afterCancel.notice === false, `preview=${afterCancel.preview} notice=${afterCancel.notice}`);

  /* ② 랜드마크 1탭 직후 — 상단 완료 토스트 + 길게 누르면 유지 */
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
    await p.waitForTimeout(700);
  }
  const readFollow = () => p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), aria: el.getAttribute('aria-label') ?? '' };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const tr = rect(toastEl);
    const hr = rect(document.querySelector('header'));
    const bar = rect(document.querySelector('[data-testid="travelbar"]'));
    const wrap = rect(document.querySelector('[data-testid="plan-travelbar-wrap"]'));
    const fr = rect(document.querySelector('[data-testid="landmark-next-action"]'));
    const chipEl = document.querySelector('[data-testid="guest-device-chip"]');
    const cr = rect(chipEl);
    const mr = rect(document.querySelector('[data-map-scope]'));
    const spacerEl = document.querySelector('[data-plan-toast-spacer]');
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
      travelWrapRect: wrap,
      mapRect: mr,
      spacerH: Math.round(spacerEl?.getBoundingClientRect().height ?? -1),
      topToastAttr: document.documentElement.getAttribute('data-top-toast'),
      overlapTravel: overlap(tr, bar),
      overlapWrap: overlap(tr, wrap),
      overlapFollow: overlap(tr, fr),
      overlapMap: overlap(tr, mr),
      overlapChipFollow: overlap(cr, fr),
      overlapChipMap: overlap(cr, mr),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const follow = await readFollow();
  const chipName = (beforeFollow.chips[0] ?? '').replace(/^\+?\s*/, '').trim();
  record(
    "②-1 390px — 랜드마크 1탭 직후 상단 완료 토스트 13px 알약 — 헤더 안 자리 확보(38+2=40px)로 여행 정보 카드와 겹침 0 · 후속 안내·지도 겹침 0",
    Boolean(follow.toastRect) && follow.toast === `Day 1에 추가했어요 · ${chipName}` && follow.toastPlacement === 'top' &&
      follow.topToastAttr === '1' && follow.spacerH >= 36 && follow.spacerH <= 40 &&
      follow.toastRect?.top >= follow.headerRect?.top && follow.toastRect?.bottom <= (follow.headerRect?.bottom ?? 0) &&
      follow.toastFs === 13 && (follow.toastRect?.h ?? 99) <= 40 && (follow.toastRadius ?? 0) >= 16 &&
      follow.overlapTravel === false && follow.overlapWrap === false && follow.overlapFollow === false && follow.overlapMap === false && follow.scrollW <= 390,
    follow.toastRect ? `toast ${follow.toastRect.left}~${follow.toastRect.right} × ${follow.toastRect.top}~${follow.toastRect.bottom}(h=${follow.toastRect.h} fs=${follow.toastFs}) · header ${follow.headerRect?.top}~${follow.headerRect?.bottom}(spacer=${follow.spacerH}) · overlaps travel/wrap/follow/map ${follow.overlapTravel}/${follow.overlapWrap}/${follow.overlapFollow}/${follow.overlapMap}` : '토스트 없음',
  );
  await shot(p, '02-landmark-top-toast-chip');
  /* ②-3 길게 누르면 유지 — 표시 후 약 1.6초 시점부터 2.6초 눌러(총 4.2초 > 3.8초) 손을 떼도 사라지지 않는다 */
  await p.waitForTimeout(600);
  const toastLoc = p.getByTestId('toast');
  const holdShown = await toastLoc.count();
  if (holdShown) await toastLoc.click({ delay: 2600 }).catch(() => undefined);
  await p.waitForTimeout(400);
  const afterHold = await p.evaluate(() => ({
    there: [...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')),
    attr: document.documentElement.getAttribute('data-top-toast'),
    spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1),
  }));
  record(
    '②-3 390px — 상단 토스트를 길게 누르면(2.6초 눌러 총 4.2초 경과) 사라지지 않고 그대로 유지된다(길게 누른 뒤 click 1회는 닫기로 쓰지 않음)',
    holdShown > 0 && afterHold.there === true && afterHold.attr === '1' && afterHold.spacer >= 36,
    `shown=${holdShown} thereAfter4.2s=${afterHold.there} attr=${afterHold.attr} spacer=${afterHold.spacer}`,
  );
  /* 손을 뗀 뒤 남은 시간+1.6초(≈3.8초) 동안은 보이고, 그 뒤에는 사라져 자리 확보 원복 */
  await p.waitForTimeout(2100);
  const stillAfterRelease = await p.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.waitForTimeout(2300);
  const goneAfterRelease = await p.evaluate(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')) && !document.querySelector('[data-top-toast]') && Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) === 0);
  record(
    '②-4 390px — 길게 누른 손을 뗀 뒤에도 남은 시간+1.6초 동안 보이고(2.5초 시점 유지) 그 뒤 사라지며 헤더 자리 확보 원복',
    stillAfterRelease === true && goneAfterRelease === true,
    `stillAtRelease+2.5s=${stillAfterRelease} goneAtRelease+4.4s=${goneAfterRelease}`,
  );
  /* ②-2 360px — 새 빈 일정에서 다시 띄워 확인 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const chip360 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip360.count()) await chip360.click().catch(() => undefined);
  await p.waitForTimeout(650);
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(400);
  const follow360 = await readFollow();
  record(
    '②-2 360px — 상단 완료 토스트 13px 알약 · 헤더 안 자리 확보로 겹침 0 · 가로 넘침 0',
    Boolean(follow360.toastRect) && follow360.toastFs === 13 && follow360.spacerH >= 36 && follow360.spacerH <= 40 &&
      follow360.toastRect?.bottom <= (follow360.headerRect?.bottom ?? 0) &&
      follow360.overlapTravel === false && follow360.overlapWrap === false && follow360.overlapFollow === false && follow360.overlapMap === false && follow360.scrollW <= 360,
    follow360.toastRect ? `toast ${follow360.toastRect.left}~${follow360.toastRect.right} × ${follow360.toastRect.top}~${follow360.toastRect.bottom} · headerBottom=${follow360.headerRect?.bottom}(spacer=${follow360.spacerH}) · scrollW=${follow360.scrollW}` : '토스트 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.getByTestId('toast').click().catch(() => undefined);
  await p.waitForTimeout(250);
  /* ②-5 짧게 누르면 바로 닫힘 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const chip2 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip2.count()) await chip2.click().catch(() => undefined);
  await p.waitForTimeout(350);
  const shownBeforeTap = await p.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.getByTestId('toast').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const afterTap = await p.evaluate(() => ({ gone: ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')), attr: document.documentElement.getAttribute('data-top-toast'), spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) }));
  record('②-5 390px — 상단 토스트를 짧게 누르면 바로 닫히고 헤더 자리 확보도 원복', shownBeforeTap === true && afterTap.gone === true && afterTap.attr === null && afterTap.spacer === 0, `shown=${shownBeforeTap} gone=${afterTap.gone} attr=${afterTap.attr} spacer=${afterTap.spacer}`);
  /* ②-6 누르지 않으면 3.8초에 사라짐(회귀) */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const chip3 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip3.count()) await chip3.click().catch(() => undefined);
  await p.waitForTimeout(3100);
  const stillThere = await p.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.waitForTimeout(1300);
  const goneByTimeout = await p.evaluate(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')) && !document.querySelector('[data-top-toast]') && Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) === 0);
  record('②-6 390px — 누르지 않으면 상단 토스트 노출 3.8초(3.1초 유지 → 4.4초 사라짐) + 헤더 자리 확보 원복', stillThere === true && goneByTimeout === true, `stillAt3.1s=${stillThere} goneAt4.4s=${goneByTimeout}`);

  /* ④ 페이월 — 옵션 카드 두 줄 · 이용 안내 3묶음 유지 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1300);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const payView = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), color: cs.color };
      };
      const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
      const glance = document.querySelector('[data-testid="pro-compare-glance"]');
      const option = document.querySelector('[data-testid="pro-option-team"]');
      const cr = cta?.getBoundingClientRect();
      const gr = glance?.getBoundingClientRect();
      const or = option?.getBoundingClientRect();
      return {
        hint: one('pro-option-hint'),
        hintSub: one('pro-option-hint-sub'),
        optionBottom: or ? Math.round(or.bottom) : null,
        glanceBottom: gr ? Math.round(gr.bottom) : null,
        ctaTop: cr ? Math.round(cr.top) : null,
        ctaInView: cr ? cr.top < window.innerHeight : null,
        scrollW: document.documentElement.scrollWidth,
        dlgText: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    const okHint =
      Boolean(payView.hint && payView.hintSub) &&
      payView.hint?.text === '베타 기간: 이 기기 1대 무료 체험' && payView.hintSub?.text === '출시 후: 1명 결제·최대 10명' &&
      payView.hint?.fs === 12 && payView.hintSub?.fs === 12 &&
      (payView.hint?.bottom ?? 9999) <= (payView.hintSub?.top ?? 0) + 1 &&
      (payView.optionBottom ?? 9999) <= (payView.ctaTop ?? 0) &&
      (w !== 390 || (payView.glanceBottom ?? 9999) <= (payView.ctaTop ?? 0)) && payView.scrollW <= w &&
      /베타 기간: 이 기기 1대 무료 체험/.test(payView.dlgText) && /출시 후: 1명 결제·최대 10명/.test(payView.dlgText);
    record(
      `④-1 ${w}px — 페이월 옵션 카드 두 줄 명료화 — '베타 기간: 이 기기 1대 무료 체험'(브랜드) / '출시 후: 1명 결제·최대 10명'(보조) 12px · 카드·경계 카드가 CTA 위 · 넘침 0`,
      okHint,
      payView.hint ? `hint "${payView.hint.text}" ${payView.hint.top}~${payView.hint.bottom}(${payView.hint.fs}px ${payView.hint.color}) · sub "${payView.hintSub?.text}" ${payView.hintSub?.top}~${payView.hintSub?.bottom} · optionBottom=${payView.optionBottom} glanceBottom=${payView.glanceBottom} ctaTop=${payView.ctaTop} scrollW=${payView.scrollW}` : '힌트 없음',
    );
    const closedOpen = await p.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"]')?.hasAttribute('open') ?? null);
    await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
    await p.waitForTimeout(400);
    const pay = await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      const dlg = document.querySelector('[role="dialog"]');
      if (!d) return null;
      const r = d.getBoundingClientRect();
      const groups = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
        const gr = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { id: el.getAttribute('data-testid'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(gr.height), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight) };
      });
      const text = (d.innerText ?? '').replace(/\s+/g, ' ').trim();
      const outside = (dlg?.innerText ?? '').replace(d.innerText ?? '', '');
      return { open: d.hasAttribute('open'), h: Math.round(r.height), groups, text, money: (outside.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
    });
    const facts = ['일정 1건 3,900원', '30일', '자동 갱신 없음', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서 결제·해지·환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원'];
    const okPay =
      closedOpen === false && Boolean(pay) && pay.open === true && pay.groups.length === 3 &&
      pay.groups.map((g) => g.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
      /^지금 \(베타\)/.test(pay.groups[0].text) && /^정식 출시 후/.test(pay.groups[1].text) && /^데이터 · 복원/.test(pay.groups[2].text) &&
      pay.groups.every((g) => g.fs === 12 && g.lh === 18) && facts.every((f) => pay.text.includes(f)) &&
      pay.money === 1 && (pay.h ?? 999) <= (w === 390 ? 280 : 320) && pay.scrollW <= w; /* v23.95 ④ */
    record(
      `④-2 ${w}px — 페이월 이용 안내 시간 기준 3묶음(지금 (베타) / 정식 출시 후 / 데이터 · 복원 · 12px/18px) · 약관 사실 유지 · h ≤ ${w === 390 ? 280 : 320} · 3,900원 1곳 · 넘침 0`,
      okPay,
      pay ? `open=${pay.open} h=${pay.h} groups=${pay.groups.map((g) => g.id.replace('pro-terms-group-', '') + ' ' + g.h + 'px').join(' ')} · money=${pay.money} · scrollW=${pay.scrollW}` : '페이월 없음',
    );
    if (w === 390) await shot(p, '04-paywall-hint');
    await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
    await p.waitForTimeout(250);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 장소 검색 첫 화면 — 지도 링크 설명 말줄임 제거 + 출처 한 줄 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const placeView = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="place-source-credit"]');
    const desc = document.querySelector('[data-testid="place-link-desc"]');
    const card = document.querySelector('[data-testid="place-link-open"]');
    if (!el) return { present: false };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const dr = desc?.getBoundingClientRect();
    const dcs = desc ? getComputedStyle(desc) : null;
    const cr = card?.getBoundingClientRect();
    return {
      present: true,
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      fs: parseFloat(cs.fontSize),
      bottom: Math.round(r.bottom),
      vh: window.innerHeight,
      desc: desc ? {
        text: (desc.innerText ?? '').replace(/\s+/g, ' ').trim(),
        textOverflow: dcs?.textOverflow ?? null,
        whiteSpace: dcs?.whiteSpace ?? null,
        scrollW: desc.scrollWidth,
        clientW: desc.clientWidth,
        h: Math.round(dr.height),
        lines: dcs ? Math.round(dr.height / (parseFloat(dcs.lineHeight) || parseFloat(dcs.fontSize) * 1.3)) : null,
        bottom: Math.round(dr.bottom),
      } : null,
      cardBottom: cr ? Math.round(cr.bottom) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const descFull = '네이버지도·카카오맵·구글맵 링크를 넣으면 장소 정보가 자동으로 채워져요';
  record(
    "⑤ 390px — 장소 검색 첫 화면 — '지도 링크 붙여넣기' 설명 말줄임(…) 0 · 줄바꿈으로 전체 문장 보임(overflow ≠ ellipsis · scrollW ≤ clientW) · 출처 한 줄(10.5px) 유지 · 첫 화면 안 · 넘침 0",
    placeView.present === true && placeView.text === '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)' && placeView.fs === 10.5 &&
      Boolean(placeView.desc) && placeView.desc?.text === descFull && placeView.desc?.textOverflow !== 'ellipsis' && placeView.desc?.whiteSpace !== 'nowrap' &&
      (placeView.desc?.scrollW ?? 999) <= (placeView.desc?.clientW ?? 0) + 1 && (placeView.desc?.h ?? 0) >= 24 &&
      (placeView.bottom ?? 9999) <= (placeView.vh ?? 0) && (placeView.scrollW ?? 999) <= 390,
    placeView.present ? `desc "${placeView.desc?.text}" ${(placeView.desc?.clientW)}×${placeView.desc?.h} l=${placeView.desc?.lines} overflow=${placeView.desc?.textOverflow}/${placeView.desc?.whiteSpace} scrollW=${placeView.desc?.scrollW} · credit bottom=${placeView.bottom} ≤ vh ${placeView.vh} · cardBottom=${placeView.cardBottom}` : '출처 줄 없음',
  );
  await shot(p, '05-place-link-desc');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑥ 장소 상세 출처 — 보관함 장소 담기에서 추천 장소를 눌러 상세 시트 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const addOpen = p.getByTestId('stash-add-open');
  if (await addOpen.count()) {
    await addOpen.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    const search = p.getByTestId('stash-add-search');
    if (await search.count()) await search.fill('오사카').catch(() => undefined);
    await p.waitForTimeout(900);
    const body = p.getByTestId('stash-add-result-body').first();
    if (await body.count()) {
      await body.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
  }
  const detail = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="place-detail-sheet"]');
    const src = document.querySelector('[data-testid="place-detail-source"]');
    const pill = document.querySelector('[data-testid="place-detail-source-pill"]');
    const name = document.querySelector('[data-testid="place-detail-name"]');
    if (!sheet) return null;
    return {
      name: (name?.innerText ?? '').trim(),
      source: (src?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      pill: (pill?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      sourceRowLabel: src ? (src.parentElement?.querySelector('span')?.innerText ?? '').trim() : null,
      bodyText: (sheet.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
      h: Math.round(sheet.getBoundingClientRect().height),
    };
  });
  record(
    "⑥ 390px — 장소 상세 출처 표기 확장 — 출처 행 '출처 | 앱 추천 목록' · 배지 '추천 장소' (원시 코드 '추천' 그대로 0) · 가로 넘침 0",
    Boolean(detail) && detail?.source === '앱 추천 목록' && detail?.pill === '추천 장소' && detail?.sourceRowLabel === '출처' && !/data-testid|undefined/.test(detail?.bodyText ?? '') && (detail?.scrollW ?? 999) <= 390,
    detail ? `name "${detail.name}" · pill "${detail.pill}" · row "${detail.sourceRowLabel} | ${detail.source}" · h=${detail.h} · scrollW=${detail.scrollW}` : '상세 시트 없음',
  );
  if (detail) await shot(p, '06-place-detail-source');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑦ 버전 */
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
  record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ⑧ pageerror */
  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.92 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
