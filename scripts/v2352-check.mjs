/**
 * v23.52 화면 검증 (데모, 390×844)
 *   ① 홈 첫 화면 — '링크 공유 → 일행 투표 → N빵 정산' 3단계 가치 문장이 문장 하나로 읽힌다
 *   ② 지도 배지 — 네 배지가 눌리는 버튼(aria-expanded)이고, 누르면 근거 줄이 열린다
 *   ③ 배지 근거 — 이동시간 근거(직선·도보 4km/h)가 화면에 실제로 보인다(툴팁 아님)
 *   ④ 배지 근거 — 장소 데이터 한계(영업시간·평점 없음)가 화면에 보인다
 *   ⑤ 근거 줄은 지도 카드를 늘리지 않는다(열었을 때 높이 증가 ≤ 40px) · 390px 넘침 0
 *   ⑥ 같은 배지를 다시 누르면 닫힌다(누를 때만 보이는 문장)
 *   ⑦ 장소 검색 — OSM/Photon 결과 목록에 '영업시간·평점은 담기지 않아요'(데모에서 원격 결과가 없으면 건너뜀)
 *   ⑧ 게스트 저장 시트 — 데모에서는 카카오 로그인 버튼을 숨긴다(계정 연결이 꺼진 화면에서 깨진 버튼 금지)
 *   ⑨ 마이 버전 표기(package.json 대조) · ⑩ pageerror 0
 *
 *   npm run verify:v2352
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2352');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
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
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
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
    await p.waitForTimeout(1400);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
const clearPlans = (p) =>
  p.evaluate(() => {
    const k = 'moaplan.demo.state.v2';
    const raw = localStorage.getItem(k);
    if (!raw) return;
    const s = JSON.parse(raw);
    s.plans = [];
    s.items = [];
    s.members = [];
    s.expenses = [];
    s.invites = [];
    localStorage.setItem(k, JSON.stringify(s));
  });

const errors = [];
try {
  /* ---------- A. 일정이 없는 새 사용자 — 홈 가치 문장 ---------- */
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxA.addInitScript(initScript);
  const pA = await ctxA.newPage();
  pA.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(pA);
  await clearPlans(pA);
  await pA.reload({ waitUntil: 'networkidle' });
  await pA.waitForTimeout(1600);

  const value = await pA.evaluate(() => {
    const el = document.querySelector('[data-testid="home-first-value"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.round(r.height / 18) };
  });
  record('① 홈 첫 화면 3단계 가치 문장', Boolean(value) && /링크 공유 → 일행 투표 → N빵 정산/.test(value.text), value?.text ?? '없음');
  record('① 문장이 3줄을 넘지 않는다', (value?.h ?? 99) <= 58, `${value?.h}px (${value?.lines}줄)`);
  await shot(pA, '01-home-first-value');
  await ctxA.close();

  /* ---------- B. 데모 시드 일정 — 지도 배지 근거 ---------- */
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxB.addInitScript(initScript);
  const pB = await ctxB.newPage();
  pB.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(pB);
  if (await pB.getByTestId('home-hero').count()) {
    await pB.getByTestId('home-hero').click();
    await pB.waitForTimeout(1800);
  }
  const openMap = pB.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await pB.waitForTimeout(1600);
  }
  /* v23.73 ① 계약 갱신 — 배지 4개는 접이식 메타 아코디언(map-meta-toggle) 안에 있다. 먼저 펼친다. */
  { const more = pB.getByTestId('map-meta-toggle'); if (await more.count()) { await more.first().click({ force: true }).catch(() => undefined); await pB.waitForTimeout(400); } }
  const badgeInfo = await pB.evaluate(() => {
    const tag = (id) => document.querySelector(`[data-testid="${id}"]`);
    const one = (id) => {
      const el = tag(id);
      return el
        ? { tag: el.tagName.toLowerCase(), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), expanded: el.getAttribute('aria-expanded'), title: el.getAttribute('title') ?? '', h: Math.round(el.getBoundingClientRect().height) }
        : null;
    };
    return {
      source: one('map-badge-source'),
      eta: one('map-badge-eta'),
      place: one('map-badge-place'),
      transit: one('map-badge-transit'),
      detail: Boolean(tag('map-badge-detail')),
      noteText: (tag('map-note')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      cardH: Math.round(tag('map-note')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '② 배지 4종이 눌리는 버튼 + aria-expanded',
    ['source', 'eta', 'place', 'transit'].every((k) => badgeInfo[k]?.tag === 'button' && badgeInfo[k]?.expanded === 'false'),
    ['source', 'eta', 'place', 'transit'].map((k) => `${k}:${badgeInfo[k]?.tag}/${badgeInfo[k]?.expanded}`).join(' '),
  );
  record('② 열린 근거 없음(기본 상태)', badgeInfo.detail === false, `detail=${badgeInfo.detail}`);
  record("② 상시 줄에 '배지를 누르면 근거' 안내", /배지를 누르면 근거/.test(badgeInfo.noteText), badgeInfo.noteText.slice(0, 60));
  await shot(pB, '02-map-badges-closed');

  /* ③ 이동시간 배지를 눌러 근거가 화면에 나오는지 */
  await pB.getByTestId('map-badge-eta').click();
  await pB.waitForTimeout(320);
  const etaDetail = await pB.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    const badge = document.querySelector('[data-testid="map-badge-eta"]');
    return el
      ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), badgeVisible: Boolean(badge) && badge.getBoundingClientRect().height > 0, expanded: badge?.getAttribute('aria-expanded'), cardH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0), scrollW: document.documentElement.scrollWidth }
      : null;
  });
  record('③ 이동시간 배지 → 직선·도보 4km/h 근거가 화면에', /직선거리/.test(etaDetail?.text ?? '') && /4km/.test(etaDetail?.text ?? ''), etaDetail?.text ?? '없음');
  record('③ 근거가 실제로 화면 안에 있다(높이 > 0)', (etaDetail?.h ?? 0) > 0 && etaDetail?.badgeVisible === true, `detail ${etaDetail?.h}px · aria-expanded=${etaDetail?.expanded}`);
  record('⑤ 근거 줄이 지도 카드를 과하게 늘리지 않는다(≤40px)', (etaDetail?.cardH ?? 999) - badgeInfo.cardH <= 40, `${badgeInfo.cardH} → ${etaDetail?.cardH}px`);
  record('⑤ 390px 가로 넘침 0', (etaDetail?.scrollW ?? 999) <= 390, `scrollWidth ${etaDetail?.scrollW}`);
  await shot(pB, '03-badge-eta-detail');

  /* ④ 장소 데이터 배지 */
  await pB.getByTestId('map-badge-place').click({ force: true });
  await pB.waitForTimeout(300);
  const placeDetail = await pB.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), badge: el.getAttribute('data-badge'), etaExpanded: document.querySelector('[data-testid="map-badge-eta"]')?.getAttribute('aria-expanded') } : null;
  });
  record('④ 장소 배지 → 영업시간·평점 없음 근거', /영업시간/.test(placeDetail?.text ?? '') && /평점/.test(placeDetail?.text ?? ''), placeDetail?.text ?? '없음');
  record('④ 다른 배지를 누르면 그 배지 근거로 바뀐다(한 줄 유지)', placeDetail?.badge === 'place' && placeDetail?.etaExpanded === 'false', `data-badge=${placeDetail?.badge}`);
  await shot(pB, '04-badge-place-detail');

  /* ⑥ 같은 배지를 다시 누르면 닫힘 */
  await pB.getByTestId('map-badge-place').click({ force: true });
  await pB.waitForTimeout(300);
  const closed = await pB.evaluate(() => ({
    detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')),
    expanded: document.querySelector('[data-testid="map-badge-place"]')?.getAttribute('aria-expanded'),
  }));
  record('⑥ 같은 배지를 다시 누르면 닫힌다', closed.detail === false && closed.expanded === 'false', `detail=${closed.detail} aria-expanded=${closed.expanded}`);

  /* ⑦ 장소 검색 결과 출처 안내 */
  const openPlace = async () => {
    if (await pB.getByTestId('place-search-context').count()) return true;
    const add = pB.getByTestId('timeline-add-place').first();
    if (await add.count()) {
      await add.scrollIntoViewIfNeeded().catch(() => undefined);
      await add.click().catch(() => undefined);
      await pB.waitForTimeout(1200);
    }
    return (await pB.getByTestId('place-search-context').count()) > 0;
  };
  const placeOpen = await openPlace();
  let searchInfo = null;
  if (placeOpen) {
    const anyInput = pB.locator('input.input').first();
    await anyInput.fill('성수 카페').catch(() => undefined);
    await pB.waitForTimeout(6000);
    searchInfo = await pB.evaluate(() => {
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
    await shot(pB, '05-place-search-source');
    if (searchInfo.rows > 0) {
      record('⑦ 원격 결과 목록에 데이터 한계 안내', /영업시간·평점은 담기지 않아요/.test(searchInfo.note), `${searchInfo.sourceText} · note="${searchInfo.note}"`);
      record('⑦ 결과 행 읽기 이름에 데이터 한계', /영업시간·평점 없음/.test(searchInfo.firstAria), searchInfo.firstAria.slice(0, 70));
      record('⑦ 검색 시트 가로 넘침 0', searchInfo.scrollW <= 390, `scrollWidth ${searchInfo.scrollW}`);
    } else {
      record('⑦ 원격 결과 없음 — 안내 줄 검사 건너뜀(데모 오프라인)', false, `rows=0 source="${searchInfo.sourceText}"`);
    }
  } else {
    record('⑦ 장소 검색 시트를 열지 못함', false, 'place-search-context 없음');
  }

  /* ⑧ 데모에서는 카카오 로그인 CTA 를 숨긴다 — 데모는 계정 연결이 꺼져 있어 시트를 마이에서 연다. */
  await pB.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await pB.waitForTimeout(1500);
  const warn = pB.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.click().catch(() => undefined);
    await pB.waitForTimeout(400);
  }
  const infoBtn = pB.getByTestId('me-guest-save-info');
  if (await infoBtn.count()) {
    await infoBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await infoBtn.click().catch(() => undefined);
    await pB.waitForTimeout(800);
  }
  const sheet = await pB.evaluate(() => {
    const box = document.querySelector('[data-testid="guest-save-sheet"]');
    return {
      open: Boolean(box),
      kakao: Boolean(box?.querySelector('[data-testid="guest-sheet-signin-kakao"]')),
      google: Boolean(box?.querySelector('[data-testid="guest-sheet-link-google"]')),
      demoNote: Boolean(box?.querySelector('[data-testid="guest-sheet-demo-note"]')),
      backup: Boolean(box?.querySelector('[data-testid="guest-sheet-backup"]')),
      /* v23.74 ② — 하단 카카오 고지 상자(guest-sheet-kakao) 제거. 데모에는 로그인 버튼이 없으므로 이관 없음 고지는 3단계 아래 안내(steps-note)가 맡는다. */
      kakaoText: (box?.querySelector('[data-testid="guest-sheet-steps-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  record('⑧ 게스트 시트 열림', sheet.open === true, `open=${sheet.open}`);
  record('⑧ 데모에서는 카카오 CTA 숨김(깨진 버튼 금지)', sheet.kakao === false && sheet.demoNote === true, `kakao=${sheet.kakao} demoNote=${sheet.demoNote}`);
  record('⑧ 이관 없음 고지(복원까지 해야 계정에 남음) + 백업 버튼 유지', /2\/2 로그인 → 복원까지 해야 이 계정에 남아요/.test(sheet.kakaoText) && sheet.backup === true, sheet.kakaoText.slice(0, 70));
  await shot(pB, '06-guest-save-sheet-demo');
  await pB.keyboard.press('Escape').catch(() => undefined);
  await pB.waitForTimeout(400);

  /* ⑨ 마이 버전 */
  await pB.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await pB.waitForTimeout(1400);
  const adv = pB.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await pB.waitForTimeout(600);
  }
  const bodyText = await pB.evaluate(() => document.body.innerText);
  const verMatch = bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/);
  record('⑨ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && /v23\.\d+\)/.test(bodyText), verMatch?.[0] ?? '없음');
  await shot(pB, '07-me-version');

  /* ⑩ pageerror */
  record('⑩ pageerror 0', errors.length === 0, errors.join(' | ') || 'none');

  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), shots, results }, null, 1));
  await ctxB.close().catch(() => undefined);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.52 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
