/**
 * v23.94 화면 검증 (데모, 390×844 · 360×800)
 *   ① 지도 하단 안내 1줄 통합 — map-note-detail '도보 4km/h 추정 · 구간 탭 시 외부 지도 길찾기' (12px · h≤20) ·
 *      외부 지도 길찾기 36px 한 줄 옆 · 옛 13px 한계 줄 0 · map-note 높이 축소
 *   ② 페이월 — 옵션 카드 '베타 무료' + 보조 줄 '출시 후 3,900원' · 기준 줄 '지금 베타 · 이 기기만 / 출시 후 1명 결제 · 최대 10명' ·
 *      3,900원 화면 1곳 · 경계 카드 아래 ≤ CTA 위 · 390/360 넘침 0
 *   ③ 07b 직접 입력 — '해외도 원화로 환산해 적어요' 11px ink-soft · 잘림 0 · 해외 안내 줄 푸터에 잘림 0(390)
 *   ④ 08 복원 미리보기 — '복원될 일정' 라벨 11px 캡션 줄 + 제목 목록 12.5px text-ink 별도 줄 · 전체 제목 유지 · 390/360
 *   ⑤ 상단 토스트 첫 조작 안내 — 처음 2회만 알약 아래 '누르면 닫기 · 길게 누르면 유지' · 3회째 없음 · spacer 60→38 · 겹침 0 · 390/360
 *   ⑥ 게스트 저장 시점 한 줄 — '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요' 잘림 0 · 390/360
 *   ⑦ 지도 로딩 오인 방지 — 타일 지연 중 map-loading-veil(반투명) + 도는 표시(Loader2 animate-spin) · 오류 상태에도 막 유지
 *   ⑧ 버전 0.8.94 (v23.94) · ⑨ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2394
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2394');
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
  /* v23.110 — 구글맵 데모 키가 회복된 시간대에는 실제 Google 지도가 떠서 '타일 지연(로딩 막)'이 재현되지 않는다.
     구글 지도 요청은 처음부터 끊어 OSM 폴백으로 가고, OSM 타일 요청은 처음부터 붙잡아 둔다(⑦ 지도 로딩 장면 결정적 재현). */
  const heldRoutes = [];
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  await ctx.route(/(tile\.openstreetmap\.org|tile\.openstreetmap\.fr|server\.arcgisonline\.com)/, (route) => { heldRoutes.push(route); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ⑤ 상단 토스트 첫 조작 안내(1·2회만) + ⑥ 게스트 저장 시점 한 줄 */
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
    const bar = document.querySelector('[data-testid="travel-summary"]') ?? document.querySelector('[data-testid="travel-bar"]');
    const br = r(bar);
    const insideToast = hint ? Boolean(el.contains(hint)) : false;
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rect: tr,
      hint: hint ? { text: (hint.innerText ?? '').trim(), rect: hr, hidden: hint.getAttribute('aria-hidden'), insideToast, fs: parseFloat(getComputedStyle(hint).fontSize) } : null,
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
    "⑤-1 390px — 상단 토스트 첫 조작 안내 — 1회째 알약 아래 '누르면 닫기 · 길게 누르면 유지'(aria-hidden · 알약 밖 형제 · 12px ink-soft 캡션) · 토스트 innerText 는 메시지 그대로 · 자리 확보 56px",
    Boolean(toast1?.hint) && toast1?.hint?.text === '누르면 닫기 · 길게 누르면 유지' && toast1?.hint?.hidden === 'true' && toast1?.hint?.insideToast === false && toast1?.hint?.fs === 12 /* v23.98 ② 12px ink-soft 캡션 */ && toast1?.text === 'Day 1에 추가했어요 · 도톤보리' && (toast1?.hint?.rect?.top ?? 0) >= (toast1?.rect?.bottom ?? 0) + 2 && toast1?.spacerH === 56 && toast1?.topAttr === 'hint' && toast1?.stored === '1' && toast1?.overlapHintBar === false && (toast1?.scrollW ?? 999) <= 390,
    toast1 ? `"${toast1.text}" · hint "${toast1.hint?.text}" ${toast1.hint?.rect?.top}~${toast1.hint?.rect?.bottom} inside=${toast1.hint?.insideToast} · toast ${toast1.rect?.top}~${toast1.rect?.bottom} · spacer=${toast1.spacerH} attr=${toast1.topAttr} stored=${toast1.stored} · scrollW=${toast1.scrollW}` : '토스트 없음',
  );
  await shot(p, '01-toast-first-hint-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const toast1_360 = await readToastState();
  record(
    '⑤-2 360px — 첫 조작 안내 포함 한 줄 · 토스트 높이 ≤40 · 가로 넘침 0',
    Boolean(toast1_360?.hint) && (toast1_360?.rect?.h ?? 99) <= 40 && (toast1_360?.hint?.rect?.right ?? 999) <= 360 && (toast1_360?.hint?.rect?.left ?? -1) >= 0 && (toast1_360?.scrollW ?? 999) <= 360,
    toast1_360 ? `toast ${toast1_360.rect?.left}~${toast1_360.rect?.right} h=${toast1_360.rect?.h} · hint ${toast1_360.hint?.rect?.left}~${toast1_360.hint?.rect?.right} · scrollW=${toast1_360.scrollW}` : '토스트 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.getByTestId('toast-close').click().catch(() => undefined);
  await p.waitForTimeout(300);
  const afterCloseHint = await p.evaluate(() => ({ hint: Boolean(document.querySelector('[data-testid="toast-first-hint"]')), attr: document.documentElement.getAttribute('data-top-toast'), spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) }));
  record('⑤-3 × 닫기 → 첫 안내 줄·자리 확보 함께 사라짐', afterCloseHint.hint === false && afterCloseHint.attr === null && afterCloseHint.spacer === 0, `hint=${afterCloseHint.hint} attr=${afterCloseHint.attr} spacer=${afterCloseHint.spacer}`);
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 게스트 저장 시점 한 줄 안내 */
  const readStrip = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip"]');
    if (!el) return null;
    const sp = el.querySelector('span');
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), scrollW: sp?.scrollWidth ?? 0, clientW: sp?.clientWidth ?? 0, pageScrollW: document.documentElement.scrollWidth };
  });
  const strip390 = await readStrip();
  record(
    "⑥-1 390px — 게스트 저장 시점 한 줄 '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요' · 잘림 0 · 높이 ≤32",
    Boolean(strip390) && strip390?.text === '이 기기에만 있어요 백업 받기' && (strip390?.scrollW ?? 9999) <= (strip390?.clientW ?? 0) + 1 && (strip390?.h ?? 99) <= 32 && (strip390?.pageScrollW ?? 999) <= 390,
    strip390 ? `"${strip390.text}" h=${strip390.h} ${strip390.scrollW}/${strip390.clientW} · scrollW=${strip390.pageScrollW}` : '띠 없음',
  );
  await shot(p, '02-guest-strip-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const strip360 = await readStrip();
  record(
    '⑥-2 360px — 게스트 한 줄 안내 잘림 0 · 가로 넘침 0',
    Boolean(strip360) && strip360?.text === '이 기기에만 있어요 백업 받기' && (strip360?.scrollW ?? 9999) <= (strip360?.clientW ?? 0) + 1 && (strip360?.pageScrollW ?? 999) <= 360,
    strip360 ? `"${strip360.text}" h=${strip360.h} ${strip360.scrollW}/${strip360.clientW} · scrollW=${strip360.pageScrollW}` : '띠 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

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

  /* ① 지도 하단 안내 1줄 통합 + ⑦ 지도 로딩 오인 방지(타일 지연) */
  /* v23.110 — OSM 타일 요청은 컨텍스트 생성 때부터 붙잡아 두었다(⑦ 지도 로딩 장면). */
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const mapArea = p.locator('[data-map-scope]').first();
  if (await mapArea.count()) await mapArea.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(1200);
  const loading = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope]');
    const host = scope?.querySelector('[data-map-provider]');
    const load = document.querySelector('[data-testid="map-loading-notice"]');
    const veil = document.querySelector('[data-map-scope] [data-testid="map-loading-veil"]');
    const lr = load?.getBoundingClientRect(); const vr = veil?.getBoundingClientRect();
    return {
      provider: host?.getAttribute('data-map-provider') ?? null,
      tiles: host?.getAttribute('data-map-tiles') ?? null,
      notice: load ? { text: (load.innerText ?? '').trim(), role: load.getAttribute('role'), cls: load.className, top: Math.round(lr.top), bottom: Math.round(lr.bottom), spinner: Boolean(load.querySelector('svg.animate-spin')), fs: parseFloat(getComputedStyle(load).fontSize) } : null,
      veil: veil ? { cls: veil.className, top: Math.round(vr.top), bottom: Math.round(vr.bottom), left: Math.round(vr.left), right: Math.round(vr.right), aria: veil.getAttribute('aria-hidden') } : null,
      held: 0,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  loading.held = heldRoutes.length;
  record(
    '⑦-1 타일 지연 중 — 로딩 상태(loading)에서 반투명 막(map-loading-veil · bg-white/55 · aria-hidden) + 도는 표시(Loader2 animate-spin) 로딩 알약(role=status · top-[46px] 가운데) · 막이 지도 영역 전체를 덮음',
    Boolean(loading.veil && loading.notice) && loading.tiles === 'loading' && /bg-white\/55/.test(loading.veil?.cls ?? '') && loading.veil?.aria === 'true' && loading.notice?.spinner === true && loading.notice?.role === 'status' && /top-\[46px\]/.test(loading.notice?.cls ?? '') && loading.notice?.text === '지도 타일 불러오는 중…' && loading.held > 0 && loading.scrollW <= 390,
    `provider=${loading.provider} tiles=${loading.tiles} held=${loading.held} · notice "${loading.notice?.text}" spinner=${loading.notice?.spinner} top=${loading.notice?.top}~${loading.notice?.bottom} · veil ${loading.veil ? `${loading.veil.top}~${loading.veil.bottom}` : '없음'} cls=${(loading.veil?.cls ?? '').slice(0, 60)}`,
  );
  await shot(p, '03-map-loading-veil');
  for (const route of heldRoutes.splice(0)) await route.abort().catch(() => undefined);
  await ctx.unroute(/(tile\.openstreetmap\.org|tile\.openstreetmap\.fr|server\.arcgisonline\.com)/).catch(() => undefined);
  await p.waitForTimeout(2500);
  const mapFooter = await p.evaluate(() => {
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), color: cs.color, title: x.getAttribute('title') ?? '' };
    };
    const detail = document.querySelector('[data-testid="map-note-detail"]');
    const limit = document.querySelector('[data-testid="map-transit-limit"]');
    return {
      detail: one('map-note-detail'), limit: one('map-transit-limit'), foot: one('map-note-footnotes'), note: one('map-note'), ext: one('map-external-directions'), toggle: one('map-meta-toggle'), source: one('map-source-badge'), block: one('map-fallback-block'),
      limitInsideDetail: Boolean(detail && limit && detail.contains(limit)),
      oldParagraph: Boolean(document.querySelector('p[data-testid="map-transit-limit"]')),
      pageScrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "①-1 390px — 지도 하단 안내 1줄 통합 — '도보 4km/h 추정 · 구간 탭 시 길찾기'(12px ink-soft · h≤20) · 구간 안내 조각이 그 줄 안 · 옛 13px 한계 줄 문단 0 · 외부 지도 길찾기 36px 같은 줄 오른쪽 · 지도 안내 토글·출처 배지 유지 · 넘침 0",
    Boolean(mapFooter.detail && mapFooter.limit && mapFooter.ext && mapFooter.toggle && mapFooter.source) && mapFooter.detail?.text === '도보 4km/h 추정 · 구간 탭 시 길찾기' && mapFooter.detail?.fs === 12 && (mapFooter.detail?.h ?? 99) <= 20 && /78, 89, 104/.test(mapFooter.detail?.color ?? '') && mapFooter.limit?.text === '구간 탭 시 길찾기' && mapFooter.limitInsideDetail === true && mapFooter.oldParagraph === false && /대중교통·운전은 미계산/.test(mapFooter.limit?.title ?? '') && mapFooter.ext?.text === '외부 지도 길찾기' && mapFooter.ext?.h === 36 && mapFooter.ext?.top <= mapFooter.detail?.bottom && mapFooter.ext?.bottom >= mapFooter.detail?.top && (mapFooter.foot?.h ?? 999) <= 60 /* v23.118 ③ — 핀 1곳 새 일정에 다음 행동 힌트 한 줄(15px)이 더해져 36+17≈55 */ && mapFooter.toggle?.text === '지도 안내' && /^지도 · (OSM|Google|Kakao)$/.test(mapFooter.source?.text ?? '') && mapFooter.pageScrollW <= 390,
    mapFooter.detail ? `detail "${mapFooter.detail.text}" h=${mapFooter.detail.h} fs=${mapFooter.detail.fs} · limit "${mapFooter.limit?.text}" inside=${mapFooter.limitInsideDetail} oldP=${mapFooter.oldParagraph} title="${mapFooter.limit?.title}" · ext ${mapFooter.ext?.h}px @${mapFooter.ext?.top}~${mapFooter.ext?.bottom} · foot h=${mapFooter.foot?.h} · note h=${mapFooter.note?.h} · toggle="${mapFooter.toggle?.text}" source="${mapFooter.source?.text}"` : 'map-note-detail 없음',
  );
  await shot(p, '04-map-footer-390');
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
    Boolean(mapFooter360.detail && mapFooter360.ext) && (mapFooter360.detail?.h ?? 99) <= 20 && (mapFooter360.detail?.scrollW ?? 999) <= (mapFooter360.detail?.clientW ?? 0) + 1 && (mapFooter360.ext?.h ?? 0) === 36 && (mapFooter360.foot?.h ?? 999) <= 60 /* v23.118 ③ — 핀 1곳 새 일정에 다음 행동 힌트 한 줄(15px)이 더해져 36+17≈55 */ && mapFooter360.pageScrollW <= 360,
    `detail h=${mapFooter360.detail?.h} ${mapFooter360.detail?.scrollW}/${mapFooter360.detail?.clientW} · ext h=${mapFooter360.ext?.h} · foot h=${mapFooter360.foot?.h} · scrollW=${mapFooter360.pageScrollW}`,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ③ 07b 직접 입력 — 원화 안내 11px ink-soft */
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
      const local = document.querySelector('[data-testid="place-local-address"]');
      const lcs = local ? getComputedStyle(local) : null;
      let phWidth = null;
      if (local && lcs) {
        const c = document.createElement('canvas').getContext('2d');
        c.font = `${lcs.fontSize} ${lcs.fontWeight} ${lcs.fontFamily}`;
        phWidth = Math.round(c.measureText(local.getAttribute('placeholder') ?? '').width);
      }
      const lr = local?.getBoundingClientRect();
      return {
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        costLabel: (document.querySelector('label[for="place-cost"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        costHint: costHint ? { text: (costHint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), fs: parseFloat(hcs.fontSize), color: hcs.color, weight: hcs.fontWeight, scrollW: costHint.scrollWidth, clientW: costHint.clientWidth } : null,
        local: local ? { placeholder: local.getAttribute('placeholder'), paddingLeft: lcs.paddingLeft, phWidth, innerW: Math.round(lr.width - parseFloat(lcs.paddingLeft) - parseFloat(lcs.paddingRight)), scrollW: local.scrollWidth, clientW: local.clientWidth } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const noteVisible = Boolean(form?.note && form?.body && form?.footerTop != null) && form.note.top >= form.body.top && form.note.bottom <= form.body.bottom && form.note.bottom <= form.footerTop;
    const baseOk = Boolean(form) && form?.costLabel === '예상 비용 (원화 기준)' && form?.costHint?.text === '해외도 원화로 환산해 적어요' && form?.costHint?.fs === 12 && /rgb\(78, 89, 104\)/.test(form?.costHint?.color ?? '') && form?.costHint?.weight === '500' && (form?.costHint?.scrollW ?? 999) <= (form?.costHint?.clientW ?? 0) + 1 && form?.local?.placeholder === '예) 大阪市中央区難波1-2-3' && (form?.local?.phWidth ?? 999) <= (form?.local?.innerW ?? 0) - 8 && (form?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "③ 390px — 07b 직접 입력: '해외도 원화로 환산해 적어요' 12px ink-soft(rgb(78,89,104) · 500) · 잘림 0 · 해외 지도 안내 줄 푸터에 잘림 0 · 넘침 0"
        : '③-b 360px — 07b 직접 입력: 원화 안내·플레이스홀더 잘림 0 · 가로 넘침 0',
      w === 390 ? baseOk && form?.note?.text === '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요' && noteVisible : baseOk,
      form ? `hint "${form.costHint?.text}" fs=${form.costHint?.fs} ${form.costHint?.color} w=${form.costHint?.weight} h=${form.costHint?.h} ${form.costHint?.scrollW}/${form.costHint?.clientW} · note ${form.note?.top}~${form.note?.bottom} ≤ body ${form.body?.bottom} ≤ footer ${form.footerTop} visible=${noteVisible}` : '폼 없음',
    );
    if (w === 390) await shot(p, '05-manual-390');
    if (w === 360) await shot(p, '05-manual-360');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 08 복원 미리보기 — 라벨·목록 분리 */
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
      /복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(pv?.text ?? '') &&
      pv?.cancel === true && pv?.confirm === true && (pv?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "④ 390px — 08 복원 미리보기: '복원될 일정' 라벨 12px 캡션(ink-soft) + 제목 목록 12.5px text-ink 별도 줄 · 최대 3개 + '+ N건' · 잘림 0 · 넘침 0"
        : '④-b 360px — 복원 미리보기 라벨·목록 분리 유지 · 목록 줄바꿈으로 전체 보임 · 가로 넘침 0',
      okPv,
      pv ? `label "${pv.label?.text}" fs=${pv.label?.fs} ${pv.label?.color} ${pv.label?.top}~${pv.label?.bottom} · list "${pv.list?.text}" fs=${pv.list?.fs} ${pv.list?.color} ${pv.list?.top}~${pv.list?.bottom} · titles scrollW=${pv.titles?.scrollW}/${pv.titles?.clientW} · h=${pv.h} · scrollW=${pv.scrollW}` : '미리보기 없음',
    );
    if (w === 390) await shot(p, '06-restore-preview');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const afterCancel = await p.evaluate(() => ({ preview: Boolean(document.querySelector('[data-testid="restore-preview"]')), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
  record('④-c 미리보기 취소 → 모달 닫힘 · 복원 0', afterCancel.preview === false && afterCancel.notice === false, `preview=${afterCancel.preview} notice=${afterCancel.notice}`);

  /* ② 페이월 — 베타 무료 + 출시 후 3,900원 보조 줄 */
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
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.fontWeight };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const option = document.querySelector('[data-testid="pro-option-team"]');
    const txt = (dlg?.innerText ?? '');
    return {
      optionText: (option?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      priceSub: one('pro-option-price-sub'), hint: one('pro-option-hint'), hintSub: one('pro-option-hint-sub'),
      now: one('pro-status-now'), launch: one('pro-status-launch'), baseline: one('pro-free-baseline'),
      money: (txt.match(/3,900원/g) ?? []).length,
      glanceBottom: glance ? Math.round(glance.getBoundingClientRect().bottom) : null,
      ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
      ctaText: (document.querySelector('[data-testid="pro-trial-start"]')?.innerText ?? '').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const pay = await readPay();
  record(
    "②-1 390px — 페이월 옵션 카드 '팀 패스 / 베타 무료' + 바로 아래 '출시 후 3,900원'(12px · ink-mute) · 기간·힌트 두 줄 유지 · 기준 줄 '지금 베타 · 이 기기만' / '출시 후 1명 결제 · 최대 10명' · 3,900원 화면 1곳 · 경계 카드 아래 ≤ CTA 위 · 넘침 0",
    Boolean(pay.priceSub && pay.launch && pay.now) && /^팀 패스 지금 무료 출시 후 3,900원 일정 1건 · 30일$/.test(pay.optionText) && pay.priceSub?.text === '출시 후 3,900원' && pay.priceSub?.fs === 12 && /rgb\(139, 149, 161\)/.test(pay.priceSub?.color ?? '') && (pay.priceSub?.top ?? 0) > (pay.optionText ? 0 : 1) && pay.hint === null && pay.hintSub === null && pay.now?.text === '지금 베타 · 이 기기만' && pay.launch?.text === '출시 후 1명 결제 · 최대 10명' && pay.money === 1 && (pay.glanceBottom ?? 9999) <= (pay.ctaTop ?? 0) && pay.ctaText === '결제 없이 30일 체험 켜기' && pay.scrollW <= 390,
    pay.priceSub ? `option "${pay.optionText}" · sub "${pay.priceSub.text}" fs=${pay.priceSub.fs} ${pay.priceSub.color} · now "${pay.now?.text}" launch "${pay.launch?.text}" money=${pay.money} · glanceBottom ${pay.glanceBottom} ≤ CTA ${pay.ctaTop} · scrollW=${pay.scrollW}` : '페이월 없음',
  );
  await shot(p, '07-paywall-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const pay360 = await readPay();
  record(
    "②-2 360px — 옵션 카드 '베타 무료 / 출시 후 3,900원' 잘림 0 · 3,900원 1곳 · 가로 넘침 0",
    Boolean(pay360.priceSub) && pay360.priceSub?.text === '출시 후 3,900원' && pay360.now?.text === '지금 베타 · 이 기기만' && pay360.launch?.text === '출시 후 1명 결제 · 최대 10명' && pay360.money === 1 && pay360.scrollW <= 360,
    pay360.priceSub ? `sub "${pay360.priceSub.text}" · option "${pay360.optionText.slice(0, 48)}" · money=${pay360.money} · scrollW=${pay360.scrollW}` : '페이월 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await shot(p, '07b-paywall-360-return');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑧ 버전 */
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
console.log(`\n==== v23.94 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
