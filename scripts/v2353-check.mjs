/**
 * v23.53 화면 검증 (데모, 390×844)
 *   ① 상단 컨트롤 2차 정리 — 도착 현황·여행 모드가 **한 띠**로 묶이고 목적지 이름이 넓어진다
 *      (계약: `plan-live-toggle`·`role=switch[aria-label=여행 모드]` 유지 · 390/360 넘침 0)
 *   ② 도착 현황 토글 · 여행 모드 스위치가 실제로 눌린다
 *   ③ 배지 근거가 열리면 하단 기본 안내가 접힌다(`map-note-default` 사라짐 · 닫힘 안내 한 줄)
 *   ④ 근거가 열린 동안 지도 카드 높이 증가 ≤ 40px
 *   ⑤ 같은 배지를 다시 누르면 근거가 닫히고 기본 안내가 돌아온다(v23.52 계약)
 *   ⑥ 장소 검색 '성수 카페' — 카카오 결과 5줄 이상이 5초 안에 + '영업시간·평점은 담기지 않아요'
 *
 *   npm run build:demo && npm run verify:v2353
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2353');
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

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* 해외(오사카) 예시 일정이 있는 화면으로 — 여행 모드·지도가 함께 있는 기본 데모 */
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  for (let i = 0; i < n; i += 1) {
    const text = (await cards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카/.test(text)) {
      await cards.nth(i).click().catch(() => undefined);
      await p.waitForTimeout(2600);
      break;
    }
  }
  if (!p.url().includes('/plan/') && n > 0) {
    await cards.first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }

  /* ① 상단 컨트롤 */
  const head = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    };
    const header = document.querySelector('header');
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const group = document.querySelector('[data-testid="plan-top-controls"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
    const label = sw?.closest('label') ?? null;
    return {
      hasGroup: Boolean(group),
      groupBorders: group ? getComputedStyle(group).borderTopWidth : '',
      dest: box(dest),
      group: box(group),
      live: box(live),
      sw: box(sw),
      labelText: (label?.textContent ?? '').trim(),
      inHeader: Boolean(header && group && header.contains(group)),
      scrollW: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    };
  });
  record('① 상단 컨트롤 한 띠(plan-top-controls) 안에 도착 현황·여행 모드', head.hasGroup && head.inHeader && Boolean(head.live) && Boolean(head.sw), `group=${head.group?.w}px live=${head.live?.w}px switch=${head.sw?.w}px`);
  record('① 목적지 이름 폭 ≥ 210px(390px, v23.52 195px)', (head.dest?.w ?? 0) >= 210, `dest ${head.dest?.w}px`);
  record('① 여행 모드 라벨이 읽기 도구에 남아 있다(sr-only)', /여행 모드/.test(head.labelText), `label="${head.labelText}"`);
  record('① 390px 가로 넘침 0', head.scrollW <= 390, `scrollWidth ${head.scrollW}`);
  await shot(p, '01-plan-header-controls');

  /* ② 토글·스위치 동작 — 도착 현황은 일행이 있는 일정에서 기본으로 켜져 있을 수 있으므로 **바뀌는지**를 본다. */
  const pressedBefore = await p.getByTestId('plan-live-toggle').getAttribute('aria-pressed');
  await p.getByTestId('plan-live-toggle').click();
  await p.waitForTimeout(500);
  const pressedAfter = await p.getByTestId('plan-live-toggle').getAttribute('aria-pressed');
  record('② 도착 현황 토글이 눌린다(aria-pressed 변화)', pressedBefore !== pressedAfter, `${pressedBefore} → ${pressedAfter}`);
  await p.getByTestId('plan-live-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const travelSwitch = p.getByRole('switch', { name: '여행 모드' });
  const before = await travelSwitch.getAttribute('aria-checked');
  await travelSwitch.click().catch(() => undefined);
  await p.waitForTimeout(700);
  const after = await travelSwitch.getAttribute('aria-checked');
  record('② 여행 모드 스위치가 눌린다(aria-checked 변화)', before !== after, `${before} → ${after}`);
  if (before !== after) {
    await travelSwitch.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }

  /* ③④⑤ 지도 배지 근거 + 하단 안내 접기 */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  await p.evaluate(() => document.querySelector('[data-testid="map-meta-toggle"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(500);
  /* v23.73 ① 계약 갱신 — 배지·기본 줄·근거는 접이식 메타 아코디언(map-meta-toggle) 안. 펼쳐서 검사한다. */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const closedState = await p.evaluate(() => {
    const tag = (id) => document.querySelector(`[data-testid="${id}"]`);
    const line = tag('map-note-default-line');
    return {
      detail: Boolean(tag('map-badge-detail')),
      defaultLine: Boolean(line),
      defaultText: (line?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      cardH: Math.round(tag('map-note')?.getBoundingClientRect().height ?? 0),
    };
  });
  record("③ 닫힌 상태 — 기본 안내 줄에 '배지를 누르면 근거'", closedState.defaultLine && /배지를 누르면 근거/.test(closedState.defaultText), `default=${closedState.defaultLine} · ${closedState.defaultText.slice(0, 50)}`);
  record('③ 닫힌 상태 — 근거 줄 없음', closedState.detail === false, `detail=${closedState.detail}`);
  await shot(p, '02-map-badge-closed');

  await p.getByTestId('map-badge-eta').click();
  await p.waitForTimeout(400);
  const openState = await p.evaluate(() => {
    const tag = (id) => document.querySelector(`[data-testid="${id}"]`);
    const detail = tag('map-badge-detail');
    const d = detail?.getBoundingClientRect();
    const vh = window.innerHeight;
    return {
      detailText: (detail?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      detailH: Math.round(d?.height ?? 0),
      inView: d ? d.top >= 0 && d.bottom <= vh : false,
      defaultLine: Boolean(tag('map-note-default-line')),
      collapsed: (tag('map-note-collapsed')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      cardH: Math.round(tag('map-note')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record('③ 근거가 열리면 하단 기본 안내가 접힌다', openState.defaultLine === false, `defaultLine=${openState.defaultLine}`);
  record('③ 근거 문장이 화면 안에 보인다(직선·도보 4km/h)', /직선거리/.test(openState.detailText) && /4km/.test(openState.detailText) && openState.inView, `${openState.detailH}px · ${openState.detailText.slice(0, 44)}`);
  /* v23.73 ① 계약 갱신 — 메타 아코디언 펼침 상태 기준: 기본 줄(1줄)이 접히고 근거(2줄)가 그 자리에 열린다. */
  record('④ 근거가 열려도 지도 카드 높이 증가 ≤ 28px(기본 줄을 접었으므로)', (openState.cardH ?? 999) - closedState.cardH <= 28, `${closedState.cardH} → ${openState.cardH}px`);
  record('④ 390px 가로 넘침 0', openState.scrollW <= 390, `scrollWidth ${openState.scrollW}`);
  await shot(p, '03-map-badge-detail-collapsed-note');

  await p.getByTestId('map-badge-eta').click();
  await p.waitForTimeout(400);
  const backState = await p.evaluate(() => ({
    detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')),
    defaultLine: Boolean(document.querySelector('[data-testid="map-note-default-line"]')),
    collapsed: Boolean(document.querySelector('[data-testid="map-note-collapsed"]')),
  }));
  record('⑤ 다시 누르면 근거가 닫히고 기본 안내가 돌아온다', backState.detail === false && backState.defaultLine === true, `detail=${backState.detail} default=${backState.defaultLine}`);

  /* ⑥ 장소 검색 — 라이브에서 0건이던 '성수 카페'가 5줄 이상 (목적지 없는 새 일정 = 국내 검색 경로) */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    /* 목적지 없는 새 일정 — 국내(한국 위주) 검색 경로를 그대로 탄다. */
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(600);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2200);
    }
  }
  const openPlace = async () => {
    if (await p.getByTestId('place-search-context').count()) return true;
    /* 빈 일정에는 '첫 장소 추가'(timeline-add-first)가, 장소가 있으면 '장소 추가'가 있다. */
    const add = (await p.getByTestId('timeline-add-place').count())
      ? p.getByTestId('timeline-add-place').first()
      : p.getByTestId('timeline-add-first').first();
    if (await add.count()) {
      await add.scrollIntoViewIfNeeded().catch(() => undefined);
      await add.click().catch(() => undefined);
      await p.waitForTimeout(1500);
    }
    return (await p.getByTestId('place-search-context').count()) > 0;
  };
  const placeOpen = await openPlace();
  let searchInfo = null;
  if (placeOpen) {
    const t0 = Date.now();
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    let firstAt = null;
    for (let i = 0; i < 24; i += 1) {
      await p.waitForTimeout(400);
      const count = await p.locator('[data-testid="place-remote-result"]').count();
      if (count >= 5 && firstAt === null) { firstAt = Date.now() - t0; break; }
    }
    await p.waitForTimeout(800);
    searchInfo = await p.evaluate(() => {
      const src = document.querySelector('[data-testid="place-remote-source"]');
      const note = document.querySelector('[data-testid="place-source-note"]');
      const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
      return {
        sourceText: (src?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        note: (note?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        rows: rows.length,
        firstAria: rows[0]?.getAttribute('aria-label') ?? '',
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '04-place-search-8rows');
    record('⑥ 검색 결과 5줄 이상(카카오 직접 호출)', (searchInfo.rows ?? 0) >= 5, `${searchInfo.rows}줄 · ${searchInfo.sourceText.slice(0, 30)}`);
    record('⑥ 첫 결과가 5초 안에 뜬다', firstAt !== null && firstAt <= 5000, `${firstAt ?? '∞'}ms`);
    record('⑥ 결과 머리에 영업시간·평점 없음 안내', /영업시간·평점은 담기지 않아요/.test(searchInfo.note), searchInfo.note || '없음');
    record('⑥ 결과 행 읽기 이름에도 같은 한계', /영업시간·평점 없음/.test(searchInfo.firstAria), searchInfo.firstAria.slice(0, 60));
    record('⑥ 검색 시트 가로 넘침 0', searchInfo.scrollW <= 390, `scrollWidth ${searchInfo.scrollW}`);
  } else {
    record('⑥ 장소 검색 시트를 열지 못함', false, 'place-search-context 없음');
  }

  /* ⑦ 0건 → '지역 필터 끄고 전체 검색' 1탭 */
  if (placeOpen) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let broadenVisible = false;
    for (let i = 0; i < 20; i += 1) {
      await p.waitForTimeout(500);
      broadenVisible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (broadenVisible) break;
    }
    record('⑦ 0건 화면에 지역 필터 끄기 1탭', broadenVisible, `visible=${broadenVisible}`);
    if (broadenVisible) {
      await shot(p, '05-search-broaden');
      await p.getByTestId('place-search-broaden').click().catch(() => undefined);
      await p.waitForTimeout(1200);
      const broadenState = await p.evaluate(() => ({
        basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
        noButton: !document.querySelector('[data-testid="place-search-broaden"]'),
        rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
        scrollW: document.documentElement.scrollWidth,
      }));
      record('⑦ 누르면 필터가 풀린다(버튼 사라지고 안내 문구)', broadenState.basis === true && broadenState.noButton === true, `basis=${broadenState.basis} rows=${broadenState.rows}`);
      record('⑦ 필터를 꺼도 가로 넘침 0', broadenState.scrollW <= 390, `scrollWidth ${broadenState.scrollW}`);
      await shot(p, '06-search-broaden-applied');
      /* 다른 말을 치면 필터가 다시 켜진다 */
      await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
      await p.waitForTimeout(1500);
      const resetState = await p.evaluate(() => ({
        basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
        context: (document.querySelector('[data-testid="place-search-context"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }));
      record('⑦ 다른 말을 치면 지역 기준으로 돌아온다', resetState.basis === false, `basis=${resetState.basis} · ${resetState.context.slice(0, 40)}`);
    }
  }

  /* ⑧ 마이 버전 · ⑨ pageerror */
  await p.keyboard.press('Escape').catch(() => undefined);
  /* v23.55 하네스 보정: 시트를 Escape 로 닫으면 오버레이 정리(history.back)가 한 틱 뒤에 돌아,
     곹바로 p.goto('#/me') 하면 두 내이게이션이 경합해 goto 가 끊길 수 있다(앱 결손 아님).
     한 박자 기다렸다가 가고, 주소가 /me 가 아니면 한 번 더 간다. */
  await p.waitForTimeout(400);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(300);
  if (!(await p.evaluate(() => location.hash.startsWith('#/me')))) {
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  }
  await p.waitForTimeout(1500);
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
  /* v23.56 계약 갱신 — 버전 리터럴 */
  record('⑧ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.57)`);
  await shot(p, '07-me-version');
  record('⑨ pageerror 0', errors.length === 0, errors.join(' | ') || 'none');

  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, shots, results }, null, 1));
  await ctx.close().catch(() => undefined);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.53 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
