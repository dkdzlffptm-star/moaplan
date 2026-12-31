/**
 * v23.63 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 — 팀 패스 효용이 **무료 / 팀 패스 2열 칩**으로 나뉘어 한눈에 대비된다
 *      (왼쪽·오른쪽 나란히 · 두 칸 높이 ≤ 60px · 3,900원 화면 1회 · 5행 상세 가림 0)
 *   ② 정산 — 실제 인원수로 `이번 일정 N명 · 1인당 약 N원꼴 · 일정 1건에 한 번 · 자동 결제 없음`
 *   ③ 게스트 저장 시트 — '백업 파일 저장됨' 뒤에도 '파일이 없으면 다시 저장' 길이 남는다
 *   ④ 지도 — 크게 보기 첫 1회 라벨 힌트(누르면 사라지고 기기에 기록) · 이동 잠금↔크게 보기 **8px** 간격
 *   ⑤ 지도 폴백 — 지도 아래 `구글맵 앱에서 이 동선 보기` 원클릭 링크(무료, 새 창, 좌표 있는 장소만)
 *   ⑥ 일정 상단 — 스크롤하면 날씨·환율 칩과 1회 안내가 함께 접힌다(헤더 z-[600]·여행 모드 스위치 불변)
 *   ⑦ 마이 — 임시 저장 안내에 보관 기간·삭제 경로 한 줄
 *   ⑧ 버전 · ⑨ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2363
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2363');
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
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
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
  } catch { /* ignore */ }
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
    await p.waitForTimeout(2600);
  }
};
const openMapOnPlan = async (p, nameRe) => {
  await openPlan(p, nameRe);
  for (let i = 0; i < 14; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(800);
};

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 페이월 — 무료 / 팀 패스 2열 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const pay = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dlg = document.querySelector('[role="dialog"]');
      return {
        example: box('[data-testid="pro-pass-example"]'),
        free: box('[data-testid="pro-pass-free-box"]'),
        paid: box('[data-testid="pro-pass-paid-box"]'),
        card: box('[data-testid="pro-compare-glance"]'),
        cta: box('[data-testid="pro-trial-start"]'),
        note: box('[data-testid="pro-beta-note"]'),
        money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
        count: document.querySelectorAll('[data-testid="pro-pass-example"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 효용이 무료/팀 패스 2열 칩으로 나란히 선다(왼쪽 무료 · 오른쪽 팀 패스)`,
      /* v23.150 ① 계약 갱신 — 2열 칩 대신 '계속 무료' 한 줄(혜택 카드) + '마지막 날 정산'(접이식 상세)로 분리. */
      Boolean(pay.free) && Boolean(pay.paid) && (pay.free.top ?? 0) >= (pay.card?.top ?? 0) - 1 &&
        /계속 무료/.test(pay.free?.text ?? '') && /라이브/.test(pay.free?.text ?? '') && /투표/.test(pay.free?.text ?? '') && /준비물/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? '') &&
        /마지막 날 정산/.test(pay.paid?.text ?? '') && /총무/.test(pay.paid?.text ?? ''),
      `무료 ${pay.free?.left}~${pay.free?.w}px · 팀 패스 ${pay.paid?.left}~${pay.paid?.w}px`,
    );
    record(
      `① ${w}px — 2열 칩이 경계 카드 안 맨 위(v23.144 구조 통합) · 한 곳 · 넘침 0`,
      Boolean(pay.free) && (pay.free.top ?? 0) >= (pay.card?.top ?? 0) - 1 && (pay.free.bottom ?? 0) <= (pay.card?.bottom ?? 0) && (pay.free.h ?? 99) <= 24 && pay.count === 1 && pay.scrollW <= w,
      `h=${pay.example?.h} · 카드 상단 ${pay.card?.top} · 넘침 ${pay.scrollW}`,
    );
    record(
      `① ${w}px — 3,900원 1회 · CTA 아래 고지 불변`,
      pay.money === 1 && (pay.note?.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2 && /누르면 바로 켜져요/.test(pay.note?.text ?? ''),
      `금액 ${pay.money}곳 · 고지 ${pay.note?.top} ≥ CTA ${pay.cta?.bottom}`,
    );
    await shot(p, w === 390 ? '01-paywall-tworow' : '02-paywall-tworow-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ② 정산 — 실제 인원수 기반 가격 근거 */
  await p.setViewportSize({ width: 390, height: 844 });
  await openPlan(p, /성수동/);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1500);
  const basis2 = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="split-pass-basis"]');
    if (!el) return null;
    const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')].length;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), chips, scrollW: document.documentElement.scrollWidth };
  });
  record(
    '② 정산 — 실제 인원수와 1인당 부담을 숫자로 보여 준다',
    /*
     * v23.65 ② 계약 갱신 — '자동 결제 없음'을 '일정 1건에 한 번(30일)'과 같은 사실이라 지웠다
     * (3자 지적: 가격 문장이 정산·페이월·마이에 흘어져 피곤). 지금은 '베타에는 결제 없음'이 그 자리를 지킨다.
     */
    Boolean(basis2) && /이번 일정 2명/.test(basis2?.text ?? '') && /1인당 약 1,950원/.test(basis2?.text ?? '') && /일정 1건에 한 번/.test(basis2?.text ?? ''),
    basis2 ? `"${basis2.text.slice(0, 80)}"` : '없음',
  );
  record(
    '② 한 줄 반(≤44px) · 넘침 0 · 구독 아님(일정 1건에 한 번)',
    Boolean(basis2) && (basis2?.h ?? 99) <= 44 && (basis2?.scrollW ?? 999) <= 390 && /일정 1건에 한 번|30일/.test(basis2?.text ?? ''),
    basis2 ? `h=${basis2.h} · 넘침 ${basis2.scrollW}` : '없음',
  );
  /* 고정 액션 바(영수증·지출 추가)에 가리지 않게 조금 더 내려 줄을 화면 안에 둔다. */
  await p.getByTestId('split-pass-basis').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 90));
  await p.waitForTimeout(350);
  await shot(p, '03-split-pass-basis');
  /* 멤버를 한 명 더해도 숫자가 따라오는가 */
  const addBtn = p.getByTestId('split-member-add').first();
  if (await addBtn.count()) {
    await addBtn.click().catch(() => undefined);
    await p.waitForTimeout(800);
    const nameInput = p.getByTestId('split-member-name');
    if (await nameInput.count()) {
      await nameInput.fill('수민').catch(() => undefined);
      const save = p.getByTestId('split-member-add-save');
      if (await save.count()) await save.first().click().catch(() => undefined);
      await p.waitForTimeout(1600);
    }
  }
  const basis3 = await p.evaluate(() => (document.querySelector('[data-testid="split-pass-basis"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  record(
    '② 참여자가 늘면 같은 줄이 새 인원수·1인당 금액으로 다시 계산된다',
    /이번 일정 3명/.test(basis3) && /1인당 약 1,300원/.test(basis3),
    basis3 ? basis3.slice(0, 80) : '없음',
  );

  /* ③ 게스트 백업 — '확인됨' 뒤에도 다시 저장 길 */
  await p.evaluate(() => {
    try {
      const d = new Date();
      d.setDate(d.getDate() - 2);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch { /* ignore */ }
  });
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
  const confirmBtn = p.getByTestId('guest-sheet-backup-confirm');
  if (await confirmBtn.count()) await confirmBtn.first().click().catch(() => undefined);
  await p.waitForTimeout(700);
  const again = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-sheet-backup-again"]');
    const conf = document.querySelector('[data-testid="guest-sheet-backup-confirmed"]');
    const btn = document.querySelector('[data-testid="guest-sheet-backup"]');
    return {
      again: Boolean(el),
      confirmed: conf ? (conf.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      btn: btn ? (btn.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      btnH: btn ? Math.round(btn.getBoundingClientRect().height) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "③ 확인 뒤 다시 저장 입구 하나(v23.179 ④ 계약 갱신) — '파일이 없으면 다시 저장' 링크 0 · '백업 파일 저장됨' 유지 · 주 버튼 '백업 파일 다시 저장' ≥44px · 넘침 0",
    Boolean(again.confirmed) && /백업 파일 저장됨/.test(again.confirmed ?? '') && again.again === false && /백업 파일 다시 저장/.test(again.btn ?? '') && (again.btnH ?? 0) >= 44 && again.scrollW <= 390,
    `confirmed "${again.confirmed}" · again=${again.again} · btn "${again.btn}" ${again.btnH}px · scrollW=${again.scrollW}`,
  );
  await shot(p, '04-guest-backup-again');
  const closeSheet = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await closeSheet.count()) await closeSheet.click().catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑦ 마이 — 임시 저장 보관 기간·삭제 경로 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const storageNote = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="me-storage-note"]');
    if (!el) return null;
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth };
  });
  record(
    '⑦ 마이 — 임시 저장 안내에 보관 기간과 삭제 경로가 있다(v23.126 ① 13px · 2줄 h ≤ 40)',
    Boolean(storageNote) && /보관: 앱 삭제 전까지/.test(storageNote?.text ?? '') && /지우기|삭제/.test(storageNote?.text ?? '') && (storageNote?.h ?? 99) <= 40 && (storageNote?.scrollW ?? 999) <= 390,
    storageNote ? `"${storageNote.text.slice(0, 90)}" · h=${storageNote.h}` : '없음',
  );
  await shot(p, '05-me-storage-note');

  /* ④ 지도 크게 보기 힌트 + 8px 간격 */
  await p.evaluate(() => localStorage.removeItem('moaplan.mapImmersiveHint.v1')).catch(() => undefined);
  await openMapOnPlan(p, /성수동/);
  const geom = await p.evaluate(() => {
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const imm = document.querySelector('[data-testid="map-immersive"]')?.getBoundingClientRect();
    /* v23.77 ① 계약 갱신 — 제공자 탭과 한 줄이 되며 탭이 있는 화면에서는 1회 힌트 칩 대신 짧은 라벨('크게')을 둔다(either-or). */
    const hint = document.querySelector('[data-testid="map-immersive-hint"]') ?? document.querySelector('[data-testid="map-immersive-label"]');
    const hr = hint?.getBoundingClientRect();
    return {
      /* v23.72 ② 계약 갱신 — 두 버튼이 지도 밖 상단 바에서 **한 줄**로 나란히(오른쪽 정렬: 크게 → 잠금). 간격은 가로 8px. */
      gap: lock && imm ? Math.round(lock.left - imm.right) : null,
      lockH: lock ? Math.round(lock.height) : null,
      imm: imm ? { w: Math.round(imm.width), h: Math.round(imm.height) } : null,
      hint: hint ? { text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(hr.height), w: Math.round(hr.width), right: Math.round(hr.right) } : null,
      immLeft: imm ? Math.round(imm.left) : null,
    };
  });
  record(
    '④ 이동 잠금 버튼과 크게 보기 버튼 사이가 8px 이상이다',
    (geom.gap ?? 0) >= 8,    `간격 ${geom.gap}px · 잠금 ${geom.lockH}px · 크게 보기 ${geom.imm?.w}×${geom.imm?.h}`,
  );
  record(
    "④ 처음 한 번은 '지도 크게 보기' 힌트/라벨('크게')이 버튼 왼쪽에 붙는다(지도 가림 없음)",
    Boolean(geom.hint) && (/지도 크게 보기/.test(geom.hint?.text ?? '') || geom.hint?.text === '크게') && (geom.hint?.h ?? 99) <= 28 && (geom.hint?.right ?? 999) <= (geom.immLeft ?? 0) - 4,
    geom.hint ? `"${geom.hint.text}" ${geom.hint.w}×${geom.hint.h} · 오른쪽 ${geom.hint.right} ≤ 버튼 왼쪽 ${geom.immLeft}` : '힌트 없음',
  );
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(320);
  await shot(p, '06-map-immersive-hint');
  if (geom.hint) {
    await p.getByTestId('map-immersive-hint').click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  /* 탭 줄에서는 힌트 칩 대신 라벨뿐이라 — 크게 보기 버튼을 직접 눌러 같은 상태(1회 안내 종료)를 만든다. */
  if (!(await p.getByTestId('map-immersive').getAttribute('aria-pressed').catch(() => ''))?.includes('true')) {
    await p.getByTestId('map-immersive').click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const hintAfter = await p.evaluate(() => ({
    hint: Boolean(document.querySelector('[data-testid="map-immersive-hint"]')),
    pressed: document.querySelector('[data-testid="map-immersive"]')?.getAttribute('aria-pressed'),
    stored: localStorage.getItem('moaplan.mapImmersiveHint.v1'),
  }));
  record(
    '④ 크게 보기를 켜면 힌트는 사라져 기기에 남는다(다시 안 뜸)',
    !hintAfter.hint && hintAfter.pressed === 'true' && hintAfter.stored === 'done',
    `힌트=${hintAfter.hint} · pressed=${hintAfter.pressed} · 저장=${hintAfter.stored}`,
  );
  await p.getByTestId('map-immersive').click().catch(() => undefined);
  await p.waitForTimeout(900);

  /* ⑤ 폴백 — 지도 아래 '구글맵 앱에서 이 동선 보기' */
  /* v23.70 계약 갱신 — 2026-12-18 17:00 KST 리셋으로 구글맵 데모 키가 회복돼, 같은 컨텍스트에서는
     이미 로드된 구글맵 스크립트로 그려진다. 폴백 전용 검증은 요청을 막은 **새 컨텍스트**에서 잰다. */
  const ctxFb = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxFb.addInitScript(initScript);
  await ctxFb.route(/maps\.googleapis\.com/, (r) => r.abort());
  const pFb = await ctxFb.newPage();
  await enterGuest(pFb);
  await openMapOnPlan(pFb, /오사카/);
  await pFb.waitForTimeout(900);
  /* v23.179 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기'(map-google-route)와 단일 구글 '지도 앱으로' 줄을 걷고,
     동선 전체 길찾기는 도크의 '외부 지도 길찾기' 알약(map-external-directions · googleRoute · 경유지 포함) 하나가 맡는다. */
  const fb = await pFb.evaluate(() => {
    const a = document.querySelector('[data-testid="map-external-directions"]');
    const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
    const scope = document.querySelector('[data-map-scope][data-map-active]');
    if (!a) return { exists: false, active: scope?.getAttribute('data-map-active') ?? null, google: document.querySelectorAll('[data-testid="map-google-route"]').length, apps: document.querySelectorAll('[data-testid="map-directions-apps"]').length };
    const r = a.getBoundingClientRect();
    return {
      exists: true,
      active: scope?.getAttribute('data-map-active') ?? null,
      href: a.getAttribute('href') ?? '',
      target: a.getAttribute('target') ?? '',
      rel: a.getAttribute('rel') ?? '',
      text: (a.innerText ?? '').replace(/\s+/g, ' ').trim(),
      aria: a.getAttribute('aria-label') ?? '',
      title: a.getAttribute('title') ?? '',
      h: Math.round(r.height),
      belowMap: note ? r.top >= note.top - 1 : null,
      google: document.querySelectorAll('[data-testid="map-google-route"]').length,
      apps: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
      ext: document.querySelectorAll('[data-testid="map-external-directions"]').length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  let hrefOk = false;
  try {
    const u = new URL(fb.href ?? '');
    hrefOk = u.hostname.endsWith('google.com') && u.pathname.startsWith('/maps/dir') && u.searchParams.get('api') === '1' && Boolean(u.searchParams.get('destination')) && (u.searchParams.get('waypoints') ?? '').split('|').filter(Boolean).length >= 1;
  } catch { hrefOk = false; }
  record(
    '⑤ 해외 OSM 폴백 — 동선 전체 길찾기 진입은 도크 알약 하나(map-external-directions) · 풀폭 구글맵 동선 버튼 0 · 지도 앱으로 줄 0 · 중복 0',
    Boolean(fb.exists) && fb.active === 'basic' && fb.google === 0 && fb.apps === 0 && fb.ext === 1 && fb.text === '하루 전체 구글맵' && (fb.h ?? 0) >= 34 && Boolean(fb.belowMap) && (fb.scrollW ?? 999) <= 390,
    fb.exists ? `"${fb.text}" · h=${fb.h} · active=${fb.active} · google=${fb.google} · apps=${fb.apps} · ext=${fb.ext}` : `알약 없음(active=${fb.active} · google=${fb.google})`,
  );
  record(
    '⑤ 알약 링크는 API 키 없는 구글맵 길찾기 주소(경유지 포함) · 새 창 · 무료 표기',
    hrefOk && fb.target === '_blank' && /noreferrer/.test(fb.rel ?? '') && /무료/.test(`${fb.aria ?? ''} ${fb.title ?? ''}`),
    fb.exists ? `${(fb.href ?? '').slice(0, 120)} · target=${fb.target}` : '없음',
  );
  await shot(pFb, '07-map-google-route');
  await ctxFb.close().catch(() => undefined);

  /* ⑥ 일정 상단 접기 — 날씨·환율 칩 + 1회 안내 */
  await openPlan(p, /오사카/);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(600);
  /* v23.110 ③ — 게스트 백업 띠가 먼저 뜨면 접어 말풍선을 돌아오게 한 뒤 접힘을 잰다 */
  if ((await p.getByTestId('guest-first-save-strip').count()) && !(await p.getByTestId('live-hint').count())) {
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const topBefore = await p.evaluate(() => {
    const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
    const hint = document.querySelector('[data-testid="live-hint"]');
    const header = document.querySelector('header');
    return {
      compact: wrap?.getAttribute('data-compact') ?? null,
      wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : null,
      hintH: hint ? Math.round(hint.getBoundingClientRect().height) : 0,
      headerZ: header ? getComputedStyle(header).zIndex : null,
      headerH: header ? Math.round(header.getBoundingClientRect().height) : null,
    };
  });
  await shot(p, '08-plan-top-expanded');
  await p.evaluate(() => window.scrollTo(0, 420));
  await p.waitForTimeout(900);
  const topAfter = await p.evaluate(() => {
    const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
    const hint = document.querySelector('[data-testid="live-hint"]');
    const sw = document.querySelector('[data-testid="plan-top-controls"]');
    return {
      compact: wrap?.getAttribute('data-compact') ?? null,
      wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : 0,
      hint: Boolean(hint),
      controlsH: sw ? Math.round(sw.getBoundingClientRect().height) : null,
      switchHit: (() => {
        const s = document.querySelector('[role="switch"]');
        if (!s) return null;
        const r = s.getBoundingClientRect();
        const mid = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        return s.contains(mid) || mid === s;
      })(),
    };
  });
  record(
    '⑥ 스크롤하면 날씨·환율 칩이 접힌다(높이 0 · data-compact=1)',
    topBefore.compact === '0' && (topBefore.wrapH ?? 0) > 20 && topAfter.compact === '1' && (topAfter.wrapH ?? 99) === 0,
    `${topBefore.compact}(${topBefore.wrapH}px) → ${topAfter.compact}(${topAfter.wrapH}px)`,
  );
  record(
    '⑥ 첫 1회 위치 공유 안내도 함께 비켜 준다(닫지는 않음 — 맨 위에서 다시 보임)',
    topBefore.hintH > 10 && topAfter.hint === false,
    `안내 ${topBefore.hintH}px → ${topAfter.hint ? '남음' : '접힘'}`,
  );
  record(
    '⑥ 고정 헤더 z-[600] · 여행 모드 스위치가 눌리는 자리에 그대로 있다',
    topBefore.headerZ === '600' && topAfter.switchHit === true,
    `z=${topBefore.headerZ} · 스위치 히트=${topAfter.switchHit}`,
  );
  await shot(p, '09-plan-top-collapsed');

  /* ⑧ 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  let bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const adv = p.getByRole('button', { name: /고급/ });
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }
  record(
    '⑧ 마이 버전 표기가 package.json 과 같다',
    bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );
  await shot(p, '10-me-version');
  record('⑨ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 2).join(' / ') : '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) server.httpServer.close();
}

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, shots, results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.63 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
