/**
 * v23.55 화면 검증 (데모, 390×844)
 *   ① 헤더 계약 유지('도착' 2자 · 여행 모드 스위치 · 목적지 ≥ 240px) + 처음 한 번 '도착' 뜻 말풍선
 *      (live-hint → 닫기 → 다시 안 뜸 · 도착 버튼을 눌러도 닫힘 · 가로 넘침 0)
 *   ② 빈 일정 화면의 '도착' 한 줄(live-hint-empty)
 *   ③ 검색 대기 1차 상태 — 입력 직후 '장소를 찾는 중…'(place-searching)이 보이고
 *      데모(이름 변환 없음)에서는 이름 변환 안내(place-name-resolving)가 뜨지 않는다
 *   ④ 0건 '기타 입력 방식' → 하나의 리스트형 메뉴(place-more-input-menu):
 *      구글맵 검색 · 지도 링크 · 직접 입력 · 지도 앱 네 줄이 같은 모양으로 들어가고
 *      각 줄 높이가 비슷하다 · 가로 넘침 0 · 지도 링크를 누르면 패널이 열리고 닫으면 메뉴로 돌아온다
 *   ⑤ 게스트 상시 백업 유도 한 줄은 실서버 게스트 전용(데모에는 없음 — v2345 '데모에는 칩이 없다' 계약 유지)
 *   ⑥ 마이 버전 표기(package.json 대조) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2355
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2355');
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

  /* ① 오사카 데모 일정 — 헤더 계약 + 첫 '도착' 말풍선 */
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
        return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
      };
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const group = document.querySelector('[data-testid="plan-top-controls"]');
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
      const hint = document.querySelector('[data-testid="live-hint"]');
      return {
        hasGroup: Boolean(group),
        dest: box(dest),
        live: box(live),
        sw: box(sw),
        liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        liveAria: live?.getAttribute('aria-label') ?? '',
        hint: hint ? { text: (hint.textContent ?? '').replace(/\s+/g, ' ').trim(), ...box(hint) } : null,
        hintCount: document.querySelectorAll('[data-testid="live-hint-close"]').length,
        seen: localStorage.getItem('moaplan.liveHint.v1'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  /* v23.110 ③ 계약 갱신 — 게스트가 항목이 있는 일정을 열면 '이 기기에만 있어요' 띠가 먼저 보이고(상단 띠 1겹),
     '위치 공유' 말풍선은 띠를 접으면 보인다(닫지 않고 미룸). */
  const stripFirst103 = await p.evaluate(() => ({ strip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')), hint: Boolean(document.querySelector('[data-testid="live-hint"]')) }));
  if (stripFirst103.strip && !stripFirst103.hint) {
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const head0 = await measureHead();
  record('① 헤더 계약 유지 — 한 띠 안에 위치 공유·여행 모드, 보이는 글자 위치 공유(4자)', head0.hasGroup && Boolean(head0.live) && Boolean(head0.sw) && /^위치 공유\s*상태만$/.test(head0.liveText) && /^위치 공유 \(/.test(head0.liveAria), `dest=${head0.dest?.w}px live=${head0.live?.w}×${head0.live?.h}px switch=${head0.sw?.w}px`);
  record('① 목적지 폭 ≥ 240px(v2354 계약) · 390 가로 넘침 0', (head0.dest?.w ?? 0) >= 240 && head0.scrollW <= 390, `dest=${head0.dest?.w}px scrollW=${head0.scrollW}`);
  record("① 처음 열면 '도착' 뜻 말풍선이 한 번 보인다(일행과 약속 라이브)", Boolean(head0.hint) && /일행 상태\(출발·도착\)가 함께 보여요/.test(head0.hint?.text ?? '') && head0.hintCount === 1, head0.hint ? `h=${head0.hint.h} w=${head0.hint.w} · ${head0.hint.text.slice(0, 60)}` : '없음');
  record('① 말풍선이 390 안에 있고 헤더 아래에 붙는다(넘침 0)', Boolean(head0.hint) && (head0.hint?.w ?? 999) <= 390 && (head0.hint?.bottom ?? 0) > (head0.sw?.bottom ?? 0) - 40 && head0.scrollW <= 390, `w=${head0.hint?.w} bottom=${head0.hint?.bottom} scrollW=${head0.scrollW}`);
  await shot(p, '01-live-hint-first');

  /* 닫기(X) → 사라지고 기억 → 새로고침해도 안 뜬다 */
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const afterClose = await p.evaluate(() => ({
    hint: document.querySelectorAll('[data-testid="live-hint"]').length,
    seen: localStorage.getItem('moaplan.liveHint.v1'),
  }));
  record("① 닫기를 누르면 사라지고 '봤다'를 기억한다", afterClose.hint === 0 && afterClose.seen === 'done', `hint=${afterClose.hint} seen=${afterClose.seen}`);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const afterReload = await measureHead();
  record('① 새로고침해도 다시 뜨지 않는다(1회 기억)', afterReload.hint === null, `hint=${afterReload.hint ? '있음' : '없음'}`);

  /* 도착 버튼을 누르면 말풍선이 닫히고 기억된다 */
  await p.evaluate(() => localStorage.removeItem('moaplan.liveHint.v1'));
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const beforeToggle = await p.evaluate(() => Boolean(document.querySelector('[data-testid="live-hint"]')));
  const pressedBefore = await p.getByTestId('plan-live-toggle').getAttribute('aria-pressed');
  await p.getByTestId('plan-live-toggle').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const afterToggle = await p.evaluate(() => ({
    hint: document.querySelectorAll('[data-testid="live-hint"]').length,
    seen: localStorage.getItem('moaplan.liveHint.v1'),
  }));
  const pressedAfter = await p.getByTestId('plan-live-toggle').getAttribute('aria-pressed');
  record("① '도착' 버튼을 누르면 말풍선도 닫히고 기억한다(토글은 눌린다)", beforeToggle && afterToggle.hint === 0 && afterToggle.seen === 'done' && pressedBefore !== pressedAfter, `before=${beforeToggle} hint=${afterToggle.hint} seen=${afterToggle.seen} pressed ${pressedBefore}→${pressedAfter}`);
  if (pressedAfter !== pressedBefore) await p.getByTestId('plan-live-toggle').click().catch(() => undefined);

  /* ② 빈 일정 화면의 도착 안내 한 줄 + ③④ 검색 시트 */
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
  const emptyHint = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="live-hint-empty"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), inView: r.top >= 0 && r.bottom <= window.innerHeight };
  });
  record("② 빈 일정 화면에 '위치 공유' 한 줄(live-hint-empty)이 보인다", Boolean(emptyHint) && /'위치 공유'를 켜면 일행 상태\(출발·도착\)를 함께 볼 수 있어요/.test(emptyHint?.text ?? '') && (emptyHint?.w ?? 999) <= 390, emptyHint ? `h=${emptyHint.h} w=${emptyHint.w} · ${emptyHint.text}` : '없음');
  await shot(p, '02-empty-live-hint');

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
  const placeOpen = await openPlace();

  /* ③ 검색 대기 1차 상태 — 입력 직후 place-searching 이 먼저 보이고, 데모에는 이름 변환 안내가 없다 */
  let firstSearching = null;
  if (placeOpen) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let sawSearching = false;
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(60);
      if (await p.getByTestId('place-searching').count()) {
        sawSearching = true;
        break;
      }
    }
    record("③ 1차 무료 검색 중 '장소를 찾는 중…'(place-searching)이 보인다", sawSearching, `saw=${sawSearching}`);

    /* ④ 0건 → '기타 입력 방식' → 리스트형 메뉴 */
    let visible = false;
    for (let i = 0; i < 24; i += 1) {
      await p.waitForTimeout(500);
      visible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (visible) break;
    }
    if (await p.getByTestId('place-more-input-toggle').count()) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    const menu = await p.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top) };
      };
      const root = document.querySelector('[data-testid="place-more-input-menu"]');
      const rows = root
        ? [...root.querySelectorAll('[data-testid="place-google-maps-search"], [data-testid="place-link-open"], [data-testid="place-custom-open"]')]
        : [];
      const apps = document.querySelector('[data-testid="place-map-apps"]');
      return {
        root: Boolean(root),
        rootBox: box(root),
        google: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-google-maps-search"]').length,
        link: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-link-open"]').length,
        custom: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-custom-open"]').length,
        apps: apps ? { h: Math.round(apps.getBoundingClientRect().height), text: (apps.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), links: apps.querySelectorAll('a').length } : null,
        rows: rows.map((el) => box(el)),
        menuOutsideGoogle: document.querySelectorAll('[data-testid="place-google-maps-search"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const rowHs = (menu.rows ?? []).map((r) => r?.h ?? 0);
    const sameHeight = rowHs.length === 3 && Math.max(...rowHs) - Math.min(...rowHs) <= 8;
    record('④ 0건 → 기타 입력 방식 → 리스트형 메뉴(place-more-input-menu) 하나', menu.root && menu.google === 1 && menu.link === 1 && menu.custom === 1 && menu.menuOutsideGoogle === 1, `google=${menu.google} link=${menu.link} custom=${menu.custom} totalGoogle=${menu.menuOutsideGoogle}`);
    record('④ 네 줄(구글맵·지도 링크·직접 입력·지도 앱)이 같은 카드 안 같은 줄 모양', sameHeight && Boolean(menu.apps) && (menu.apps?.links ?? 0) >= 2, `rowH=${rowHs.join('/')} apps=${menu.apps?.links}개 h=${menu.apps?.h} · ${menu.apps?.text ?? ''}`);
    record('④ 메뉴 가로 넘침 0(390 이내)', menu.scrollW <= 390 && (menu.rootBox?.w ?? 999) <= 390, `scrollW=${menu.scrollW} menuW=${menu.rootBox?.w}`);
    await shot(p, '04-zero-menu');

    /* 지도 링크 줄 → 패널이 열리고, 닫으면 메뉴로 돌아온다 */
    if (await p.getByTestId('place-link-open').count()) {
      await p.getByTestId('place-link-open').click().catch(() => undefined);
      await p.waitForTimeout(450);
      const panel = await p.evaluate(() => ({
        panel: document.querySelectorAll('[data-testid="place-link-panel"]').length,
        menu: document.querySelectorAll('[data-testid="place-more-input-menu"]').length,
        input: document.querySelectorAll('[data-testid="place-link-input"]').length,
      }));
      record('④ 지도 링크 줄을 누르면 링크 붙여넣기 패널이 열린다', panel.panel === 1 && panel.menu === 0 && panel.input === 1, `panel=${panel.panel} menu=${panel.menu} input=${panel.input}`);
      await shot(p, '05-link-panel');
      if (await p.getByTestId('place-link-panel').count()) {
        await p.locator('[data-testid="place-link-panel"] button[aria-label="닫기"]').first().click().catch(() => undefined);
        await p.waitForTimeout(450);
      }
      const back = await p.evaluate(() => ({
        panel: document.querySelectorAll('[data-testid="place-link-panel"]').length,
        menu: document.querySelectorAll('[data-testid="place-more-input-menu"]').length,
      }));
      record('④ 패널을 닫으면 메뉴로 돌아온다', back.panel === 0 && back.menu === 1, `panel=${back.panel} menu=${back.menu}`);
    }

    /* ③b 결과가 있는 검색 — 검색 중 표시가 사라지고 결과가 뜬다(데모에는 이름 변환 안내 없음) */
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(400);
      if ((await p.locator('[data-testid="place-remote-result"]').count()) >= 3) break;
    }
    await p.waitForTimeout(700);
    firstSearching = await p.evaluate(() => ({
      remote: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      searchingNow: document.querySelectorAll('[data-testid="place-searching"]').length,
      nameResolving: document.querySelectorAll('[data-testid="place-name-resolving"]').length,
      source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
    }));
    record('③ 결과가 도착하면 검색 중 표시가 사라진다(데모 — 이름 변환 없음)', firstSearching.searchingNow === 0 && firstSearching.nameResolving === 0 && firstSearching.remote >= 3, `rows=${firstSearching.remote} searching=${firstSearching.searchingNow} nameResolving=${firstSearching.nameResolving} · ${firstSearching.source}`);
    await shot(p, '03-results');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  } else {
    record('③④ 장소 검색 시트를 열지 못함', false, 'place-search-context 없음');
  }

  /* ⑤ 데모에는 게스트 상시 백업 유도 한 줄이 없다(실서버 게스트 전용 — v2345 계약과 같은 결) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const homeDemo = await p.evaluate(() => ({
    nudge: document.querySelectorAll('[data-testid="home-guest-backup-nudge"]').length,
    chip: document.querySelectorAll('[data-testid="home-store-chip"]').length,
  }));
  record('⑤ 데모에는 게스트 상시 백업 유도 한 줄이 없다(실서버 게스트 전용)', homeDemo.nudge === 0 && homeDemo.chip === 0, `nudge=${homeDemo.nudge} chip=${homeDemo.chip}`);

  /* ⑥ 마이 버전 */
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
  record('⑥ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.57)`);
  await shot(p, '06-me-version');

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
