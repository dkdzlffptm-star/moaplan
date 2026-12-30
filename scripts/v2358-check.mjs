/**
 * v23.58 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 — '계속 무료'(라이브·공유·투표·준비물·지도·N빵 정산)와 '패스에서 열려요'(다섯 경계)가
 *      접지 않은 한 카드에서 바로 읽힌다(390·360) · 가로 넘침 0 · 옵션 힌트가 고정 CTA에 가리지 않는다
 *   ② 페이월 — 3,900원 표기 1회 · 5행 상세는 기본 접힘(v23.47 ② 계약)
 *   ③ 지도 카드 하단 — 닫힌 상태는 한 줄(≤58px)이고 '자세히'를 누르면 4km 기준이 그 자리에서 열린다(390·360)
 *   ④ 배지 근거 계약 — '이동시간 · 추정' 배지를 누르면 근거가 열리고 하단 기본 줄은 감춰진다(v23.53 ②)
 *   ⑤ 0건 화면 — '다른 방법으로 추가' 라벨 · 누르면 리스트형 메뉴 4줄 · 0건 안내도 새 낱말
 *   ⑥ 지도 폴백 고지 — 폴백이면 10.5px·아이콘·두 줄, 구글맵이 떠 있으면 배지 없음(사실대로 기록)
 *   ⑦ 마이 버전(v23.58) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2358
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2358');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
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

const readPaywall = (p) =>
  p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        h: Math.round(r.height),
        w: Math.round(r.width),
        fs: cs.fontSize,
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky.-bottom-5');
    const fb = foot ? foot.getBoundingClientRect() : null;
    const hint = document.querySelector('[data-testid="pro-free-baseline"]');
    const det = document.querySelector('[data-testid="pro-compare-toggle"]');
    return {
      dialog: Boolean(dlg),
      free: box('[data-testid="pro-pass-free-box"]'),
      unlocks: box('[data-testid="pro-pass-unlocks"]'),
      glance: box('[data-testid="pro-compare-glance"]'),
      baseline: box('[data-testid="pro-free-baseline"]'),
      hint: hint ? { bottom: Math.round(hint.getBoundingClientRect().bottom), text: (hint.textContent ?? '').replace(/\s+/g, ' ').trim() } : null,
      footTop: fb ? Math.round(fb.top) : null,
      hintOverlap: hint && fb ? Math.max(0, Math.round(hint.getBoundingClientRect().bottom - fb.top)) : null,
      money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
      compareOpen: det?.hasAttribute('open') ?? null,
      insideDetails: Boolean(det?.querySelector('[data-testid="pro-pass-free-box"], [data-testid="pro-pass-unlocks"]')),
      scrollW: document.documentElement.scrollWidth,
      bodyText: (dlg?.innerText ?? '').replace(/\s+/g, ' '),
    };
  });

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  /* v23.150 — 이 환경에서 photon.komoot.io 가 응답하지 않아(000) 검색이 '실패' 상태로 떨어진다.
     0건 화면 계약을 외부 네트워크와 무관하게 재도록 빈 결과를 돌려주는 스텁을 둔다. */
  await ctx.route('**://photon.komoot.io/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ features: [] }) }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ①·② 페이월 — 390 / 360 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const pay = await readPaywall(p);
    record(
      `① ${w}px — '계속 무료' 여섯 가지가 접히지 않고 한 카드에 보인다`,
      Boolean(pay.free) && (pay.free?.h ?? 0) > 0 && /라이브/.test(pay.free?.text ?? '') && /공유/.test(pay.free?.text ?? '') && /투표/.test(pay.free?.text ?? '') && /준비물/.test(pay.free?.text ?? '') && /지도/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? '') && pay.insideDetails === false,
      pay.free ? `h=${pay.free.h} fs=${pay.free.fs} · ${pay.free.text.slice(0, 70)}` : '없음',
    );
    record(
      `① ${w}px — '패스에서 열려요' 다섯 경계가 보인다`,
      Boolean(pay.unlocks) && (pay.unlocks?.h ?? 0) > 0 &&
        ['AI 코스', '2회 → 무제한', '영수증', '3장 → 무제한', '정산 리포트', '오프라인 팩', '포토북'].every((t) => (pay.unlocks?.text ?? '').includes(t)),
      pay.unlocks ? `h=${pay.unlocks.h} · ${pay.unlocks.text.slice(0, 120)}` : '없음',
    );
    record(
      `① ${w}px — 옵션 카드 힌트가 고정 CTA에 가리지 않고 가로 넘침 0`,
      pay.hintOverlap === 0 && pay.scrollW <= w && (pay.glance?.w ?? 999) <= w,
      `힌트겹침=${pay.hintOverlap} scrollW=${pay.scrollW} glanceW=${pay.glance?.w}`,
    );
    record(
      `② ${w}px — 3,900원 1회 · 기준 줄 보이고 · 중복 비교표 없음(v23.84 ④)`,
      pay.money === 1 && /지금 베타 · 이 기기만/.test(pay.baseline?.text ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay.baseline?.text ?? '') && pay.compareOpen === null,
      `금액 ${pay.money}곳 · 접힘 open=${pay.compareOpen}`,
    );
    await shot(p, w === 390 ? '01-paywall-boundary' : '02-paywall-boundary-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ③·④ 지도 카드 하단 문구 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2600);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-meta-toggle').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1200);
  /* v23.73 ① 계약 갱신 — 배지·기본 줄은 접이식 메타 아코디언 안. 펼쳐서 검사한다. */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const readNote = () =>
    p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || 0;
        return {
          h: Math.round(r.height),
          w: Math.round(r.width),
          lines: lh ? Math.round(r.height / lh) : null,
          text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
        };
      };
      const more = document.querySelector('[data-testid="map-note-more"]');
      const toggle = document.querySelector('[data-testid="map-meta-toggle"]');
      const r = toggle?.getBoundingClientRect();
      return {
        note: box('[data-testid="map-note"]'),
        line: box('[data-testid="map-note-default-line"]'),
        est: box('[data-testid="map-note-estimate"]'),
        toggle: r ? { w: Math.round(r.width), h: Math.round(r.height), expanded: toggle.getAttribute('aria-expanded') } : null,
        more: more ? Boolean(more) : null,
        detail: box('[data-testid="map-note-detail"]'),
        badgeDetail: box('[data-testid="map-badge-detail"]'),
        emptyArea: box('.leaflet-container'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  const noteClosed = await readNote();
  /* v23.49·v23.50 의 '번호 핀을 누르면' 낱말을 지키느라 390px에서 2줄(28px)까지 허용한다 —
     바꾸기 전 4줄(약 56px)보다 절반이다. 출처·4km 기준은 '자세히'로 내려 기본 줄에서 뺐다. */
  const lineMax = 30;
  record(
    "③ 지도 카드 하단 — 1탭 펼침에 기본 줄과 상세 안내(4km·OSM)가 함께 열리고 '자세히' 별도 버튼은 없다(v23.80 ②)",
    Boolean(noteClosed.toggle) && noteClosed.toggle?.expanded === 'true' && Boolean(noteClosed.line) && Boolean(noteClosed.detail) && /^구간 탭 시 길찾기$/.test(noteClosed.detail?.text ?? '') && Boolean(noteClosed.est) && /시속 4km 기준 어림값/.test(noteClosed.est?.text ?? '') && noteClosed.more === null,
    `toggle=${noteClosed.toggle?.w}×${noteClosed.toggle?.h} expanded=${noteClosed.toggle?.expanded} · line=${noteClosed.line ? '있음' : '숨김'} · detail=${noteClosed.detail ? '있음' : '숨김'} · 자세히버튼=${noteClosed.more}`,
  );
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const noteCollapsed = await readNote();
  record('③ 접으면 기본 줄·추정 안내는 사라지고 도크 힌트·외부 길찾기는 상시 보인다(v23.148 ①)', Boolean(noteCollapsed.detail) && !noteCollapsed.line && !noteCollapsed.est && /구간 탭 시 길찾기/.test(noteCollapsed.note?.text ?? '') && !/4km/.test(noteCollapsed.note?.text ?? '') && (noteCollapsed.toggle?.h ?? 99) <= 30, noteCollapsed.note?.text?.slice(0, 90) ?? '없음');
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot(p, '03-map-note-collapsed');
  const noteOpen = await readNote();
  record(
    "③ 토글 1탭으로 기본 줄과 4km 상세 안내가 함께 열린다(v23.80 ②)",
    Boolean(noteOpen.detail) && Boolean(noteOpen.est) && /시속 4km 기준 어림값/.test(noteOpen.est?.text ?? '') && noteOpen.toggle?.expanded === 'true' && noteOpen.scrollW <= 390,
    `detail h=${noteOpen.detail?.h} · ${noteOpen.detail?.text?.slice(0, 70)}`,
  );
  await shot(p, '04-map-note-open');
  /* ④ 배지 근거 — 근거가 열리면 하단 기본 줄이 감춰진다(v23.53 ②) */
  const etaBadge = p.getByTestId('map-badge-eta');
  if (await etaBadge.count()) {
    await etaBadge.click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const badgeState = await readNote();
  record(
    "④ '이동시간 · 추정' 배지를 누르면 근거가 열리고 하단 기본 줄은 감춰진다",
    Boolean(badgeState.badgeDetail) && !badgeState.line && /도보 시속 4km/.test(badgeState.badgeDetail?.text ?? ''),
    `근거 h=${badgeState.badgeDetail?.h} · 기본줄=${badgeState.line ? '있음' : '없음'}`,
  );
  if (await etaBadge.count()) {
    await etaBadge.click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(400);
  }
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑤ 0건 화면 — '다른 방법으로 추가' */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(900);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(400);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
    }
  }
  const add = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
  if (await add.count()) {
    await add.scrollIntoViewIfNeeded().catch(() => undefined);
    await add.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('place-search-context').count()) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(500);
      if (await p.getByTestId('place-more-input-toggle').count()) break;
    }
    const toggleState = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="place-more-input-toggle"]');
      const src = document.querySelector('[data-testid="place-remote-source"]');
      const r = el?.getBoundingClientRect();
      return {
        exists: Boolean(el),
        label: (el?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        expanded: el?.getAttribute('aria-expanded') ?? null,
        h: r ? Math.round(r.height) : null,
        source: (src?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        oldLabel: /기타 입력 방식/.test(document.body.innerText),
      };
    });
    record(
      "⑤ 0건 화면 접기 라벨이 '다른 방법으로 추가' 이고 옛 라벨은 화면에 없다",
      toggleState.exists && /다른 방법으로 추가/.test(toggleState.label) && toggleState.oldLabel === false && (toggleState.h ?? 0) >= 32,
      `label="${toggleState.label}" h=${toggleState.h} 옛라벨=${toggleState.oldLabel}`,
    );
    record(
      "⑤ 0건 안내도 새 낱말('다른 방법으로 추가')을 가리킨다",
      /'다른 방법으로 추가'에서 고를 수 있어요/.test(toggleState.source),
      toggleState.source.slice(0, 80) || '출처 줄 없음',
    );
    if (await p.getByTestId('place-more-input-toggle').count()) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    const menu = await p.evaluate(() => ({
      root: Boolean(document.querySelector('[data-testid="place-more-input-menu"]')),
      google: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-google-maps-search"]').length,
      link: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-link-open"]').length,
      custom: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-custom-open"]').length,
      apps: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-map-apps"]').length,
      expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
      scrollW: document.documentElement.scrollWidth,
    }));
    record(
      '⑤ 펼치면 리스트형 메뉴 4줄(구글맵·지도 링크·직접 입력·지도 앱) · 넘침 0',
      menu.root && menu.expanded === 'true' && menu.google === 1 && menu.link === 1 && menu.custom === 1 && menu.apps >= 1 && menu.scrollW <= 390,
      `google=${menu.google} link=${menu.link} custom=${menu.custom} apps=${menu.apps} scrollW=${menu.scrollW}`,
    );
    await shot(p, '05-zero-other-way');
  } else {
    record('⑤ 0건 화면 접기 라벨이 다른 방법으로 추가 이고 옛 라벨은 화면에 없다', false, '장소 검색 시트를 열지 못함');
  }

  /* ⑥ 지도 폴백 고지 — 사실대로 기록 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  /* v23.100 — 내 일정이 있으면 예시(성수동)는 접힘 묶음으로 내려가므로 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1400);
  const fallback = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-route-fallback-notice"], [data-testid="map-picker-fallback-notice"]');
    const host = document.querySelector('[data-map-scope][data-map-active]');
    if (!el) return { present: false, mapActive: host?.getAttribute('data-map-active') ?? null };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      present: true,
      mapActive: host?.getAttribute('data-map-active') ?? null,
      w: Math.round(r.width),
      h: Math.round(r.height),
      fs: cs.fontSize,
      weight: cs.fontWeight,
      role: el.getAttribute('role'),
      lines: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      why: (el.querySelector('[data-testid="map-route-fallback-why"], [data-testid="map-picker-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  if (fallback.present) {
    record(
      '⑥ 폴백 고지 — 10.5~13px 굵은 글자·role=status 로 지도 위에서 눈에 띈다',
      /* v23.75 ②·v23.84 ③ — RouteMap 고지는 13px 한 줄 스트립 · MapPickerSheet 배지는 10.5px. */
      /* v23.126 ② 계약 갱신 — RouteMap 폴백 고지는 sr-only(w ≤ 1) 로 가고 보이는 이유는 탭 직하단 힌트(13px)가 맡는다. MapPickerSheet 배지는 종전 그대로. */
      ((fallback.w <= 1 && fallback.h <= 1 && fallback.role !== 'status') || (['10.5px', '11.5px', '12px', '13px'].includes(fallback.fs) && Number(fallback.weight) >= 700 && fallback.role === 'status')) && /구글맵이 지금 안 떠서/.test(fallback.why ?? '') && fallback.scrollW <= 390,
      `fs=${fallback.fs} weight=${fallback.weight} w=${fallback.w} h=${fallback.h} · ${fallback.lines?.slice(0, 70)}`,
    );
  } else {
    record(
      '⑥ 폴백 고지 — 지도가 정상(구글·카카오)이면 배지를 그리지 않는다(사실대로 기록)',
      ['google', 'kakao'].includes(fallback.mapActive ?? ''),
      `mapActive=${fallback.mapActive} · 배지 없음`,
    );
  }
  await shot(p, '06-map-fallback-or-google');

  /* ⑦ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  record('⑦ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.58)`);
  await shot(p, '07-me-version');

  /* ⑧ pageerror */
  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, results, shots }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.58 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
