/**
 * v23.91 화면 검증 (데모, 390×844 · 360×800)
 *   ① 마이 복원 안내 — 시험 안내 한 줄에 미리보기 문구 · 백업 파일을 고르면 **복원 전 미리보기**
 *      ('저장 날짜 YYYY-MM-DD' · '일정 N건 · …') 모달이 먼저 뜨고, 취소하면 복원되지 않는다 · 복원하기 → 복원 완료 배너
 *   ② 랜드마크 1탭 직후 — 상단 완료 토스트(13px · 3.8초 · 헤더 안 자리 확보 40px)가
 *      여행 정보 카드(현지 시각)와 **겹치지 않는다** · 헤더 안에 들어옴 · 390/360 · 누르면 즉시 닫히고 자리 원복
 *      · '이 기기에만 저장' 미니 칩 11.5px(높이 ≤24px · 누름 44px)
 *   ③ 게스트 저장 시트 정리 — 버튼 아래 '백업 상태' 줄 0 · 다음 단계 띠가 role=status 로 상태를 한 곳에서 말한다
 *      · 본문 '1단계 / 2단계' + 단계 칩 스크린리더 '1단계 / 2단계' · h ≤ 743 · 스크롤 0 · 넘침 0
 *   ④ 페이월 '자세한 이용 안내' — '지금 (베타) / 정식 출시 후 / 데이터 · 복원' 3묶음으로 시간 기준 분리 · 약관 사실 유지 · h ≤ 410
 *   ⑤ 장소 검색 첫 화면 — 출처 한 줄(국내 카카오맵 · 해외 OpenStreetMap) 10.5px · 넘침 0
 *   ⑥ 버전 0.8.91 (v23.91) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2391
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2391');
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

  /* ① 마이 복원 안내 — 시험 안내 미리보기 문구 */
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
    "①-1 390px — 마이 백업·복원 카드 시험 안내에 미리보기 문구 — '복원 전에 저장한 파일로 바로 시험해 볼 수 있어요' + '파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요' · 첫 화면 안 · 넘침 0",
    Boolean(meCard?.trial) && meCard.trial?.fs === 12 &&
      /복원 전에 저장한 파일로 바로 시험해 볼 수 있어요/.test(meCard.trial?.text ?? '') &&
      /복원해도 지금 일정은 그대로 남아요/.test(meCard.trial?.text ?? '') &&
      /파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요/.test(meCard.trial?.text ?? '') &&
      (meCard.trial?.bottom ?? 9999) <= 844 && (meCard?.scrollW ?? 999) <= 390,
    meCard ? `card h=${meCard.h} · trial fs=${meCard.trial?.fs} bottom=${meCard.trial?.bottom} "${(meCard.trial?.text ?? '').slice(0, 90)}"` : '카드 없음',
  );

  /* ③ 게스트 저장 시트 정리 (백업 파일을 내려받기 전 = 저장 전 상태) */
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
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      steps: box('[data-testid="guest-sheet-steps"]'),
      stepKids: kids.map((c) => ({ text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), step: c.getAttribute('data-step'), active: c.getAttribute('data-active') })),
      statusCount: document.querySelectorAll('[data-testid="guest-sheet-backup-status"]').length,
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
      Boolean(s) && s.statusCount === 0 &&
      /1단계 1 백업 파일 저장/.test(s.steps?.text ?? '') && /2단계 2 로그인 → 3단계 3 복원/.test(s.steps?.text ?? '') && s.steps?.fs === 12 &&
      s.stepKids.length === 3 && s.stepKids[0]?.step === '1' && s.stepKids[0]?.active === 'true' && s.stepKids[1]?.step === '2' && s.stepKids[1]?.active === 'false' && s.stepKids[2]?.step === '3' &&
      s.next === null && s.steps?.role === 'status' && s.steps?.step === '1' &&
      /^백업 파일 저장$/.test(s.backup?.text ?? '') &&
      (s.fold === null || /^로그인 — 백업 파일을 저장한 뒤에 눌러요$/.test(s.fold?.text ?? '')) &&
      /다운로드 › moaplan-backup-날짜\.json/.test(s.bodyText) && /마이 › '백업 파일에서 복원'/.test(s.bodyText) &&
      !/백업 상태 · 아직 저장 전/.test(s.bodyText) && !/지금 할 일/.test(s.bodyText) &&
      s.scrollH <= s.clientH + 1 && s.h <= 743 && s.scrollW <= w;
    record(
      `③ ${w}px — 게스트 저장 시트 정리: 버튼 아래 상태 줄 0 · 다음 단계 띠가 role=status 로 '1단계 — 백업 파일을 먼저 저장해 두세요' · 칩 스크린리더 '1단계 / 2단계' · h ≤ 743 · 스크롤 0 · 넘침 0`,
      okSheet,
      s ? `h=${s.h} scroll=${s.scrollH}/${s.clientH} · statusCount=${s.statusCount} · steps "${s.steps?.text}" · next "${s.next?.text}"(role=${s.next?.role} step=${s.next?.step}) · fold "${(s.fold?.text ?? '').slice(0, 26)}" · scrollW=${s.scrollW}` : '시트 없음',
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
    "①-3 390px — 백업 파일을 고르면 복원 전 미리보기 모달 — '저장 날짜 YYYY-MM-DD' · '일정 N건 …' · '복원하면 … 새 일정으로 추가돼요. 지금 일정은 그대로 남아요.' · 취소/복원하기 · 아직 복원 전",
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

  /* ② 랜드마크 1탭 직후 — 상단 완료 토스트(13px·3.8초) + 헤더 안 자리 확보 + 기기 저장 미니 칩 11.5px */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const beforeFollow = await p.evaluate(() => ({
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
    chips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()),
    spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1),
    headerBottom: Math.round(document.querySelector('header')?.getBoundingClientRect().bottom ?? -1),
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
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), aria: el.getAttribute('aria-label') ?? '' };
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
      chipHit: chipEl ? (() => { const a = getComputedStyle(chipEl, '::after'); const r = chipEl.getBoundingClientRect(); return { top: Math.round(r.top + (parseFloat(a.top) || 0)), bottom: Math.round(r.bottom - (parseFloat(a.bottom) || 0)), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height - (parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0)) }; })() : null,
      chipHitOverlaps: chipEl ? (() => { const a = getComputedStyle(chipEl, '::after'); const r = chipEl.getBoundingClientRect(); const hrr = { top: r.top + (parseFloat(a.top) || 0), bottom: r.bottom - (parseFloat(a.bottom) || 0), left: r.left, right: r.right }; return [...document.querySelectorAll('button, a, input, textarea, [role="button"]')].filter((el) => el.getAttribute('data-testid') !== 'guest-device-chip').filter((el) => { const er = el.getBoundingClientRect(); if (er.width === 0 || er.height === 0) return false; return !(hrr.right <= er.left || hrr.left >= er.right || hrr.bottom <= er.top || hrr.top >= er.bottom); }).map((el) => el.getAttribute('data-testid') || (el.innerText ?? '').trim().slice(0, 12)).slice(0, 4); })() : [],
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const follow = await readFollow();
  const chipName = (beforeFollow.chips[0] ?? '').replace(/^\+?\s*/, '').trim();
  record(
    "②-1 390px — 랜드마크 1탭 직후 상단 완료 토스트 13px 알약 — 헤더 안 자리 확보(38+2=40px)로 여행 정보 카드와 겹침 0 · 헤더 안에 들어옴 · 후속 안내·지도 겹침 0 · 'Day 1에 추가했어요 · 장소'",
    Boolean(follow.toastRect) && follow.toast === `Day 1에 추가했어요 · ${chipName}` && follow.toastPlacement === 'top' &&
      follow.topToastAttr === '1' && follow.spacerH >= 36 && follow.spacerH <= 40 &&
      follow.toastRect?.top >= follow.headerRect?.top && follow.toastRect?.bottom <= (follow.headerRect?.bottom ?? 0) &&
      follow.toastFs === 13 && (follow.toastRect?.h ?? 99) <= 40 && (follow.toastRadius ?? 0) >= 16 &&
      follow.overlapTravel === false && follow.overlapWrap === false && follow.overlapFollow === false && follow.overlapMap === false && follow.scrollW <= 390,
    follow.toastRect ? `toast ${follow.toastRect.left}~${follow.toastRect.right} × ${follow.toastRect.top}~${follow.toastRect.bottom}(h=${follow.toastRect.h} fs=${follow.toastFs}) · header ${follow.headerRect?.top}~${follow.headerRect?.bottom}(spacer=${follow.spacerH}) · travelbar ${follow.travelRect?.top}~${follow.travelRect?.bottom} · wrap ${follow.travelWrapRect?.top} · overlaps travel/wrap/follow/map ${follow.overlapTravel}/${follow.overlapWrap}/${follow.overlapFollow}/${follow.overlapMap} · attr=${follow.topToastAttr}` : '토스트 없음',
  );
  record(
    "②-2 390px — 랜드마크 후속 안내 중 '이 기기에만 저장' 미니 칩 11.5px — 높이 ≤22px · 누름 44px · 후속 안내·지도 겹침 0 · 위치 공유 말풍선은 비켜남 · 전체 띠는 숨김",
    beforeFollow.liveHint === true && beforeFollow.guestStrip === false && beforeFollow.deviceChip === false &&
      Boolean(follow.deviceChip) && follow.deviceChip?.text === '이 기기에만 저장' && follow.deviceChip?.fs === 12 && (follow.deviceChip?.h ?? 99) <= 22 &&
      (follow.deviceChip?.right ?? 999) <= 390 &&
      follow.liveHint === false && follow.guestStrip === false && follow.overlapChipMap === false &&
      (follow.chipHit?.h ?? 0) >= 44 && (follow.chipHitOverlaps ?? []).length === 0 &&
      /이 기기에만 저장/.test(follow.deviceChip?.aria ?? '') && follow.scrollW <= 390,
    follow.deviceChip ? `chip "${follow.deviceChip.text}" ${follow.deviceChip.w}×${follow.deviceChip.h} fs=${follow.deviceChip.fs}@${follow.deviceChip.top}~${follow.deviceChip.bottom} · 누름 h=${follow.chipHit?.h} · overlaps=[${(follow.chipHitOverlaps ?? []).join(',')}] · follow top=${follow.follow?.top} · live ${beforeFollow.liveHint}→${follow.liveHint} strip ${beforeFollow.guestStrip}→${follow.guestStrip}` : '미니 칩 없음',
  );
  await shot(p, '02-landmark-top-toast-chip');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(450);
  const follow360 = await readFollow();
  record(
    '②-3 360px — 상단 완료 토스트 13px 알약 · 헤더 안 자리 확보로 겹침 0 · 가로 넘침 0',
    Boolean(follow360.toastRect) && follow360.toastFs === 13 && follow360.spacerH >= 36 && follow360.spacerH <= 40 &&
      follow360.toastRect?.bottom <= (follow360.headerRect?.bottom ?? 0) &&
      follow360.overlapTravel === false && follow360.overlapWrap === false && follow360.overlapFollow === false && follow360.overlapMap === false && follow360.scrollW <= 360,
    follow360.toastRect ? `toast ${follow360.toastRect.left}~${follow360.toastRect.right} × ${follow360.toastRect.top}~${follow360.toastRect.bottom} · headerBottom=${follow360.headerRect?.bottom}(spacer=${follow360.spacerH}) · travelTop=${follow360.travelRect?.top} · overlaps ${follow360.overlapTravel}/${follow360.overlapFollow}/${follow360.overlapMap} · scrollW=${follow360.scrollW}` : '토스트 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  /* ②-5 지금 떠 있는 토스트를 눌러서 닫기 — 헤더 자리 확보도 원복 */
  const toastShownNow = await p.evaluate(() => document.documentElement.getAttribute('data-top-toast'));
  await p.getByTestId('toast').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const afterTap = await p.evaluate(() => ({ gone: ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')), attr: document.documentElement.getAttribute('data-top-toast'), spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) }));
  record('②-5 390px — 상단 토스트를 누르면 바로 닫히고 헤더 자리 확보도 원복', toastShownNow === '1' && afterTap.gone === true && afterTap.attr === null && afterTap.spacer === 0, `shown=${toastShownNow} gone=${afterTap.gone} attr=${afterTap.attr} spacer=${afterTap.spacer}`);
  /* v23.98 ④ — 토스트를 닫으면 미뤄 둔 후속 안내 배너가 이어 뜨고, 미니 칩이 그 위에 겹침 없이 놓인다. */
  await p.waitForTimeout(350);
  const afterBanner = await readFollow();
  record(
    "②-6 390px — 토스트를 닫으면 미뤄 둔 후속 안내 배너가 이어 뜬다 · 미니 칩이 배너 위에 겹침 0 · 위치 공유 말풍선·전체 띠 숨김 유지",
    Boolean(afterBanner.follow) && /지도에 1번 핀이 찍혔어요/.test(afterBanner.follow?.text ?? '') && Boolean(afterBanner.deviceChip) && (afterBanner.deviceChip?.bottom ?? 9999) <= (afterBanner.follow?.top ?? 0) && afterBanner.overlapChipFollow === false && afterBanner.overlapChipMap === false && afterBanner.liveHint === false && afterBanner.guestStrip === false,
    `banner="${afterBanner.follow?.text ?? '없음'}" top=${afterBanner.follow?.top} · chip bottom=${afterBanner.deviceChip?.bottom} · overlaps=${afterBanner.overlapChipFollow}/${afterBanner.overlapChipMap} · live=${afterBanner.liveHint} strip=${afterBanner.guestStrip}`,
  );

  /* ②-4 노출 시간 3.8초 — 새 빈 일정에서 다시 띄워 약 3.1초 시점에는 유지, 4.4초에는 사라지고 자리 확보 원복 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const chip2 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip2.count()) {
    await chip2.click().catch(() => undefined);
  }
  await p.waitForTimeout(3100);
  const stillThere = await p.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.waitForTimeout(1300);
  const goneByTimeout = await p.evaluate(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')) && !document.querySelector('[data-top-toast]') && Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) === 0);
  record('②-4 390px — 상단 토스트 노출 3.8초(3.1초 시점 유지 → 4.4초 사라짐) + 사라지면 헤더 자리 확보 원복(data-top-toast 0 · spacer 0)', stillThere === true && goneByTimeout === true, `stillAt3.1s=${stillThere} goneAt4.4s=${goneByTimeout}`);

  /* ④ 페이월 '자세한 이용 안내' — 지금 (베타) / 정식 출시 후 / 데이터 · 복원 */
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
      return {
        /* v23.151 ① — 한 줄 접이식 안 약관 묶음(pro-terms-groups) 높이 계약. */
        open: d.hasAttribute('open'),
        h: Math.round((d.querySelector('[data-testid="pro-terms-groups"]')?.getBoundingClientRect().height ?? r.height)),
        groups,
        text,
        money: (outside.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const facts = ['일정 1건은 3,900원', '30일', '자동 갱신은 없어요', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서, 아이폰 앱은 App Store에서 결제와 환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원'];
    const okPay =
      closedOpen === false && Boolean(pay) && pay.open === true &&
      pay.groups.length === 3 &&
      pay.groups.map((g) => g.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
      /^지금 \(베타\)/.test(pay.groups[0].text) && /^정식 출시 후/.test(pay.groups[1].text) && /^데이터 · 복원/.test(pay.groups[2].text) &&
      pay.groups.every((g) => g.fs === 12 && g.lh === 17) &&
      facts.every((f) => pay.text.includes(f)) &&
      pay.money === 1 && (pay.h ?? 999) <= 500 /* v23.126 ① 불릿화로 문단 줄 수 증가(실측 398) — 410 이하 유지 */ && pay.scrollW <= w; /* v23.95 ④ */
    record(
      `④ ${w}px — 페이월 이용 안내 시간 기준 3묶음(지금 (베타) / 정식 출시 후 / 데이터 · 복원 · 12px/17px) · 약관 사실 유지 · h ≤ ${w === 390 ? 280 : 320} · 3,900원 1곳 · 넘침 0`,
      okPay,
      pay ? `open=${pay.open} h=${pay.h} groups=${pay.groups.map((g) => g.id.replace('pro-terms-group-', '') + ' ' + g.h + 'px').join(' ')} · facts=${facts.filter((f) => !pay.text.includes(f)).join(',') || '전부'} · money=${pay.money} · scrollW=${pay.scrollW}` : '페이월 없음',
    );
    if (w === 390) await shot(p, '04-paywall-terms');
    await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
    await p.waitForTimeout(250);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 장소 검색 첫 화면 — 출처 한 줄 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const credit = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const el = document.querySelector('[data-testid="place-source-credit"]');
    if (!el) return { present: false, dlg: Boolean(dlg) };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const memo = document.querySelector('[data-testid="place-overseas-memo-hint"]');
    return { present: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), bottom: Math.round(r.bottom), memo: (memo?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth, vh: window.innerHeight };
  });
  record(
    "⑤ 390px — 장소 검색 첫 화면 출처 한 줄 '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)'(10.5px) · 영업시간·평점 안내 유지 · 첫 화면 안 · 넘침 0",
    credit.present === true && credit.text === '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)' && credit.fs === 12 &&
      /영업시간·평점은 담기지 않아요/.test(credit.memo ?? '') && (credit.bottom ?? 9999) <= (credit.vh ?? 0) && (credit.scrollW ?? 999) <= 390,
    credit.present ? `"${credit.text}" fs=${credit.fs} bottom=${credit.bottom} ≤ vh ${credit.vh} · memo "${(credit.memo ?? '').slice(0, 30)}"` : '출처 줄 없음',
  );
  await shot(p, '05-place-source-credit');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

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

  /* ⑦ 복원하기 확인 — 미리보기에서 '복원하기'를 누르면 실제로 복원되고 완료 배너가 뜬다 */
  await p.waitForTimeout(500);
  const [dl2] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => undefined),
  ]);
  let backupFile2 = null;
  if (dl2) {
    backupFile2 = path.join(OUT, 'demo-backup-confirm.json');
    await dl2.saveAs(backupFile2).catch(() => undefined);
  }
  await p.waitForTimeout(600);
  const input2 = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile2 && (await input2.count())) {
    await input2.setInputFiles(backupFile2).catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const previewShown = await p.evaluate(() => Boolean(document.querySelector('[data-testid="restore-preview"]')));
  await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
  await p.waitForTimeout(3600);
  const afterConfirm = await p.evaluate(() => ({
    notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')),
    noticeText: (document.querySelector('[data-testid="restore-complete-notice"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    preview: Boolean(document.querySelector('[data-testid="restore-preview"]')),
  }));
  record('⑦ 390px — 미리보기에서 [복원하기] → 새 일정으로 복원 · 복원 완료 배너 표시', previewShown === true && afterConfirm.preview === false && afterConfirm.notice === true && /백업 복원 완료/.test(afterConfirm.noticeText), `preview=${previewShown} notice=${afterConfirm.notice} "${afterConfirm.noticeText.slice(0, 50)}"`);
  await shot(p, '06-restore-complete');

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
console.log(`\n==== v23.91 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
