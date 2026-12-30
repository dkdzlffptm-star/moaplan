/**
 * v23.55 화면 검증 (데모, 390×844)
 *   ① 상단 밀도 3차 — '도착' 축약·간격 축소로 목적지 폭이 더 넓어진다(v2351/v2353 계약 유지 · 390/360 넘침 0)
 *   ② 0건 화면 버튼 정리 — 1차 버튼은 '지역 필터 끄고 전체 검색' 하나만, 닫힘 상태에서
 *      구글맵 검색·지도 앱·지도 링크·직접 입력은 렌더되지 않는다
 *   ③ '기타 입력 방식' 접기를 열면 네 가지 보조 수단이 나오고, 다시 누르면 접힌다
 *   ④ 결과가 있는 화면('성수 카페')은 종전대로 보조 입력이 보이고 접기 토글은 없다
 *   ⑤ 다른 검색어를 치면 접기는 닫히고, '지역 필터 끄고 전체 검색' 1탭은 그대로 동작한다(v2353 계약)
 *   ⑥ 게스트 → 로그아웃 → 다른 계정으로 로그인(데모 Google) 직후 홈에 '게스트 일정 가져오기' 카드
 *   ⑦ 카드를 누르면 마이 › 고급이 펼쳐지고 '백업 파일에서 복원' 줄이 화면 안에 온다 · 기록 삭제
 *   ⑧ 닫기를 누르면 카드가 사라지고 다시 뜨지 않는다
 *   ⑨ 마이 버전 표기(package.json 대조) · ⑩ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2354
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2354');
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

  /* ① 상단 밀도 3차 — 해외(오사카) 데모 일정의 헤더 */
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
  const measureHead = () =>
    p.evaluate(() => {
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
        dest: box(dest),
        group: box(group),
        live: box(live),
        sw: box(sw),
        liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        liveAria: live?.getAttribute('aria-label') ?? '',
        livePressed: live?.getAttribute('aria-pressed') ?? '',
        inHeader: Boolean(header && group && header.contains(group)),
        labelText: (label?.textContent ?? '').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  const head390 = await measureHead();
  record('① 상단 컨트롤 한 띠 안에 도착·여행 모드(계약 testid 유지)', head390.hasGroup && head390.inHeader && Boolean(head390.liveAria) && Boolean(head390.sw), `group=${head390.group?.w}px live=${head390.live?.w}px switch=${head390.sw?.w}px`);
  /* v23.56 ② 계약 갱신 — 2자 '도착' → 4자 '위치 공유'(목적지 ≥ 240px 유지, 390 실측) */
  record("① 보이는 글자는 '위치 공유'(4자) — 읽기 이름도 '위치 공유'", /^위치 공유\s*상태만$/.test(head390.liveText) && /^위치 공유 \(/.test(head390.liveAria), `text=\"${head390.liveText}\" aria=\"${head390.liveAria}\"`);
  record('① 목적지 폭 ≥ 240px(v23.53 222px에서 더 넓어짐)', (head390.dest?.w ?? 0) >= 240, `dest ${head390.dest?.w}px`);
  record('① 도착 토글·여행 모드 라벨 높이 ≥ 32px(터치 타깃 계약)', (head390.live?.h ?? 0) >= 32 && (head390.sw?.h ?? 0) >= 26, `live ${head390.live?.h}px · switch ${head390.sw?.h}px`);
  record('① 여행 모드 라벨이 읽기 도구에 남아 있다(sr-only)', /여행 모드/.test(head390.labelText), `label=\"${head390.labelText}\"`);
  record('① 390px 가로 넘침 0', head390.scrollW <= 390, `scrollWidth ${head390.scrollW}`);
  await shot(p, '01-plan-header-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const head360 = await measureHead();
  record('① 360px 가로 넘침 0', head360.scrollW <= 360, `scrollWidth ${head360.scrollW} · dest ${head360.dest?.w}px`);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ②③④⑤ 0건 화면 — 목적지 없는 새 일정에서 장소 검색 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(1100);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(500);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
    }
  }
  const openPlace = async () => {
    if (await p.getByTestId('place-search-context').count()) return true;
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
  const snapCounts = () =>
    p.evaluate(() => ({
      broaden: document.querySelectorAll('[data-testid="place-search-broaden"]').length,
      toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
      google: document.querySelectorAll('[data-testid="place-google-maps-search"]').length,
      linkOpen: document.querySelectorAll('[data-testid="place-link-open"]').length,
      customOpen: document.querySelectorAll('[data-testid="place-custom-open"]').length,
      mapRow: document.querySelectorAll('[data-testid^="place-search-map"]').length,
      rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      scrollW: document.documentElement.scrollWidth,
    }));
  const placeOpen = await openPlace();
  let zero0 = null;
  let zeroOpen = null;
  let zeroClosed = null;
  let zeroBroaden = null;
  if (placeOpen) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let visible = false;
    for (let i = 0; i < 24; i += 1) {
      await p.waitForTimeout(500);
      visible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (visible) break;
    }
    zero0 = await snapCounts();
    record('② 0건 화면 — 1차 버튼(지역 필터 끄고 전체 검색)이 보인다', visible && zero0.broaden === 1, `broaden=${zero0.broaden} visible=${visible}`);
    record("② 0건 화면 닫힘 상태 — 보조 수단(구글맵·지도 앱·지도 링크·직접 입력)이 렌더되지 않는다", zero0.google === 0 && zero0.linkOpen === 0 && zero0.customOpen === 0 && zero0.mapRow === 0, `google=${zero0.google} link=${zero0.linkOpen} custom=${zero0.customOpen} map=${zero0.mapRow}`);
    record("② '기타 입력 방식' 접기 토글이 닫혀 있다(aria-expanded=false)", zero0.toggle === 1 && zero0.expanded === 'false', `toggle=${zero0.toggle} expanded=${zero0.expanded}`);
    await shot(p, '02-zero-primary-only');

    if (zero0.toggle === 1) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      zeroOpen = await snapCounts();
      record("③ '기타 입력 방식'을 열면 구글맵 검색·지도 링크·직접 입력·지도 앱이 나온다", zeroOpen.expanded === 'true' && zeroOpen.google === 1 && zeroOpen.linkOpen === 1 && zeroOpen.customOpen === 1 && zeroOpen.mapRow >= 1, `expanded=${zeroOpen.expanded} google=${zeroOpen.google} link=${zeroOpen.linkOpen} custom=${zeroOpen.customOpen} map=${zeroOpen.mapRow}`);
      record('③ 1차 버튼(지역 필터 끄기)은 접기를 열어도 그대로 보인다', zeroOpen.broaden === 1, `broaden=${zeroOpen.broaden}`);
      record('③ 접기를 연 화면 가로 넘침 0', zeroOpen.scrollW <= 390, `scrollWidth ${zeroOpen.scrollW}`);
      await shot(p, '03-zero-more-input-open');
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(400);
      zeroClosed = await snapCounts();
      record('③ 다시 누르면 접히고 보조 수단이 사라진다', zeroClosed.expanded === 'false' && zeroClosed.google === 0 && zeroClosed.linkOpen === 0 && zeroClosed.customOpen === 0 && zeroClosed.mapRow === 0, `expanded=${zeroClosed.expanded} google=${zeroClosed.google}`);
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(300);
    }

    /* ⑤ '지역 필터 끄고 전체 검색' 1탭 (v2353 계약) — 접기를 연 상태에서 눌러도 동작해야 한다 */
    await p.getByTestId('place-search-broaden').click().catch(() => undefined);
    await p.waitForTimeout(1400);
    zeroBroaden = await p.evaluate(() => ({
      basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
      noButton: !document.querySelector('[data-testid="place-search-broaden"]'),
      toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
    }));
    record('⑤ 지역 필터 끄고 전체 검색 — 1탭으로 필터가 풀린다(버튼 사라지고 안내 문구)', zeroBroaden.basis === true && zeroBroaden.noButton === true, `basis=${zeroBroaden.basis} noButton=${zeroBroaden.noButton}`);

    /* ④ 결과가 있는 화면('성수 카페') — 종전대로 보조 입력이 보이고 접기 토글은 없다 */
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    let resultsAt = null;
    const t0 = Date.now();
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(400);
      const c = await p.locator('[data-testid="place-remote-result"]').count();
      if (c >= 3) { resultsAt = Date.now() - t0; break; }
    }
    await p.waitForTimeout(700);
    const withResults = await snapCounts();
    record('④ 결과가 있는 화면 — 보조 입력은 종전대로 보이고 접기 토글은 없다', withResults.rows >= 3 && withResults.toggle === 0 && withResults.linkOpen === 1 && withResults.customOpen === 1 && withResults.mapRow >= 1, `rows=${withResults.rows} toggle=${withResults.toggle} link=${withResults.linkOpen} custom=${withResults.customOpen} map=${withResults.mapRow} · ${resultsAt ?? '∞'}ms`);
    await shot(p, '04-results-secondary-visible');

    /* 다른 검색어 — 0건으로 돌아가면 접기는 닫힌 상태로 시작한다 */
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let again = false;
    for (let i = 0; i < 20; i += 1) {
      await p.waitForTimeout(500);
      again = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (again) break;
    }
    const afterAgain = await snapCounts();
    record('⑤ 다른 검색어를 치면 접기는 닫힌 상태로 돌아온다', again && afterAgain.toggle === 1 && afterAgain.expanded === 'false' && afterAgain.google === 0, `toggle=${afterAgain.toggle} expanded=${afterAgain.expanded}`);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(600);
  } else {
    record('② 장소 검색 시트를 열지 못함', false, 'place-search-context 없음');
  }

  /* ⑥⑦ 게스트 import 안내 — 게스트 → 로그아웃 → 다른 계정(데모 Google) 로그인 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const logout = p.getByRole('button', { name: /^로그아웃$/ }).first();
  if (await logout.count()) {
    await logout.scrollIntoViewIfNeeded().catch(() => undefined);
    await logout.click().catch(() => undefined);
    await p.waitForTimeout(900);
    /* v23.143 ③ — 게스트 + 일정 있음 + 백업 파일 저장 전이면 확인 모달(guest-logout-guard)이 먼저 뜬다 → '그냥 로그아웃'을 눌러 계속한다. */
    const anyway = p.getByTestId('guest-logout-anyway');
    if (await anyway.count()) {
      await anyway.click().catch(() => undefined);
      await p.waitForTimeout(1800);
    } else {
      await p.waitForTimeout(900);
    }
  }
  const onLogin = (await p.getByRole('button', { name: /Google로 계속하기/ }).count()) > 0;
  record('⑥ 게스트 로그아웃 → 로그인 화면', onLogin, `onLogin=${onLogin}`);
  let imported = null;
  if (onLogin) {
    /*
     * 데모 빌드는 소셜 로그인 버튼이 '준비 중'이므로(providerReady=false), 다른 계정으로 로그인한 상태를
     * 데모 세션(localStorage)으로 만든다: provider='google' → is_guest=false, id=u_demo_moa.
     * 그리고 게스트 때 쓰던 **다른** 계정 id 를 기기에 적어 둔 상태를 만든다
     * (실제 앱에서는 App.tsx 가 게스트 동안 rememberGuestSession(user.id) 로 기록한다).
     */
    await p.evaluate(() => {
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem(
        'moaplan.demo.session.v1',
        JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }),
      );
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) {
      await p.getByTestId('profile-save').click().catch(() => undefined);
      await p.waitForTimeout(1600);
    }
    await p.waitForTimeout(900);
    const card = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-guest-import"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width) };
    });
    imported = { card };
    record('⑥ 다른 계정으로 로그인 직후 홈에 게스트 일정 가져오기 안내', Boolean(card) && /게스트 때 만든 일정이 있나요/.test(card?.text ?? '') && /게스트 일정 가져오기/.test(card?.text ?? '') && /백업 파일에서 복원/.test(card?.text ?? ''), card ? `h=${card.h} · ${card.text.slice(0, 80)}` : '없음');
    record('⑥ 안내 카드 가로 넘침 0(폭 390 이내)', Boolean(card) && (card?.w ?? 0) <= 390, `w=${card?.w}px`);
    await shot(p, '05-home-guest-import');

    if (card) {
      await p.getByTestId('guest-import-go').click().catch(() => undefined);
      await p.waitForTimeout(1400);
      const meState = await p.evaluate(() => {
        const adv = document.querySelector('[data-testid="me-advanced-body"]');
        const row = document.querySelector('[data-testid="me-restore-file"]');
        const r = row?.getBoundingClientRect();
        const vh = window.innerHeight;
        return {
          url: location.hash,
          advanced: Boolean(adv),
          row: Boolean(row),
          rowInView: r ? r.top >= 0 && r.bottom <= vh : false,
          rowText: (row?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          hint: localStorage.getItem('moaplan.guestImport.v1'),
        };
      });
      imported.me = meState;
      record('⑦ 가져오기 → 마이 › 고급 펼침 + 백업 파일에서 복원 줄이 화면 안에', /\/me/.test(meState.url) && meState.advanced && meState.row && meState.rowInView, `${meState.url} · advanced=${meState.advanced} row=${meState.row} inView=${meState.rowInView} · ${meState.rowText}`);
      record('⑦ 가져오기 기록은 한 번 쓰고 지운다', meState.hint === null, `hint=${meState.hint}`);
      await shot(p, '06-me-restore-focused');
    }

    /* ⑧ 닫기 — 다시 띄우지 않는다 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() })));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const cardAgain = (await p.getByTestId('home-guest-import').count()) > 0;
    if (cardAgain) {
      await p.getByTestId('guest-import-dismiss').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    const afterDismiss = await p.evaluate(() => ({
      card: document.querySelectorAll('[data-testid="home-guest-import"]').length,
      hint: localStorage.getItem('moaplan.guestImport.v1'),
    }));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const afterReload = (await p.getByTestId('home-guest-import').count()) > 0;
    record('⑧ 닫으면 카드가 사라지고 다시 떠도 뜨지 않는다', cardAgain && afterDismiss.card === 0 && afterDismiss.hint === null && afterReload === false, `cardAgain=${cardAgain} after=${afterDismiss.card} hint=${afterDismiss.hint} reload=${afterReload}`);
    await shot(p, '07-home-after-dismiss');
  } else {
    record('⑥⑦⑧ 게스트 import 안내 흐름을 시작하지 못함', false, '로그아웃/로그인 화면 없음');
  }

  /* ⑨ 마이 버전 */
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
  /* v23.56 계약 갱신 — 버전 리터럴 */
  record('⑨ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.57)`);
  await shot(p, '08-me-version');

  /* ⑩ pageerror */
  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, results, shots }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.55 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
