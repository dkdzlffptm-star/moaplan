/**
 * v23.51 화면 검증 (데모, 390×844)
 *   ① 홈 로딩 — 회색 뼈대 카드 대신 한 줄 로딩 + '샘플 일정 둘러보기' 카드
 *   ② 빈 홈 — '샘플 일정 둘러보기' 진입점 → 같은 시트
 *   ③ 샘플 시트 — '저장되지 않아요' 배지 · Day 타임라인 3곳 + 이동 '추정' 2줄
 *   ④ 투표 — 누르면 이 화면에서만 득표/비율이 바뀌고, 다시 누르면 취소된다
 *   ⑤ 정산 — 앱과 같은 함수로 22,000원×2 (DB·저장소에 쓰지 않는다)
 *   ⑥ 샘플 → '이대로 내 일정 시작하기' 는 실제 새 일정 시트로 이어진다
 *   ⑦ 일정 상단 컨트롤 밀도 — 목적지 폭 ≥100px, 주최자 중복 배지 없음, 도착 현황·여행 모드 유지, 넘침 0
 *   ⑧ 지도 배지 4종(지도 출처·이동시간 추정·장소 데이터·대중교통) + 근거 title
 *   ⑨ 길찾기 시트 — 도보/대중교통 주체 구분 고지
 *   ⑩ 마이 버전 0.8.51 (v23.51) · ⑪ pageerror 0
 *
 *   npm run verify:v2351
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2351');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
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
  /*
   * v23.51 ① — 로딩 상태는 한 프레임만 스쳐 지나간다(데모는 저장소에서 즉시 읽는다).
   * 화면을 '나중에' 보면 이미 지나가 있으므로, 앱이 뜨는 동안의 DOM 을 MutationObserver 로
   * 지켜보며 **스쳐 간 순간까지** 기록한다. 3장 이상의 회색 뼈대(.animate-pulse)가 한 번이라도
   * 그려졌으면 예전 화면, '샘플 일정 둘러보기' 카드가 한 번이라도 그려졌으면 새 화면이다.
   */
  const v2351 = { sawLoading: false, sawBones: 0 };
  Object.defineProperty(window, '__v2351', { value: v2351, writable: false });
  const scan = () => {
    try {
      if (document.querySelector('[data-testid="home-loading-sample"]')) v2351.sawLoading = true;
      v2351.sawBones = Math.max(v2351.sawBones, document.querySelectorAll('.animate-pulse').length);
    } catch {
      /* ignore */
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    scan();
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  });
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2000);
  }
};
/** 현재 데모 상태 문자열 — '샘플 체험이 아무것도 저장하지 않는다'를 같은 값으로 확인한다. */
const demoState = (p) =>
  p.evaluate(() => {
    try {
      return localStorage.getItem('moaplan.demo.state.v2') ?? '';
    } catch {
      return 'ERR';
    }
  });

const errors = [];
try {
  /* ---------- A. 일정이 없는 새 사용자 ---------- */
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxA.addInitScript(initScript);
  const pA = await ctxA.newPage();
  pA.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));

  /* ① 로딩 순간 — 데이터가 도착하기 전 화면을 잡는다(스크립트를 늦춰 첫 페인트를 붙잡음). */
  await pA.route('**/assets/*.js', async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  await pA.goto(`${BASE}/`, { waitUntil: 'commit' });
  await pA.waitForTimeout(1500);
  const loading = await pA.evaluate(() => window.__v2351 ?? { sawLoading: false, sawBones: 999 });
  /*
   * ① 데모는 저장소에서 즉시 읽어 로딩 화면이 한 프레임도 그려지지 않을 수 있다(실서버 라이브에서는
   *    네트워크 지연만큼 보인다 — 라이브 캡처 `v2351-live-shots` 가 그 순간을 잡는다).
   *    여기서는 '스쳐 간 프레임까지' 회색 뼈대 3장이 다시 그려지지 않았는지를 본다.
   */
  record('① 회색 뼈대 3장이 한 번도 그려지지 않는다', loading.sawBones <= 1, `최대 animate-pulse ${loading.sawBones}개(로딩 점 1개 허용) · 샘플 카드 노출 ${loading.sawLoading}`);
  await shot(pA, '01-home-loading');
  await pA.unroute('**/assets/*.js');
  await pA.waitForTimeout(1200);
  if (await pA.getByTestId('home-start-new').count()) {
    /* 이미 게스트 화면이면 그대로 진행 */
  }
  if (await pA.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).count()) {
    await pA.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first().click().catch(() => undefined);
    await pA.waitForTimeout(1300);
  }
  if (await pA.getByTestId('profile-save').count()) {
    await pA.getByTestId('profile-save').click().catch(() => undefined);
    await pA.waitForTimeout(2000);
  }
  /* 빈 홈 만들기 — 데모 시드 일정을 걷어낸다(사용자 데이터가 아니라 시드). */
  await pA.evaluate(() => {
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
  await pA.reload({ waitUntil: 'networkidle' });
  await pA.waitForTimeout(1600);

  /* ② 빈 홈 — 진입점 */
  const emptyCount = await pA.getByTestId('home-empty-sample').count();
  record('② 빈 홈에 샘플 둘러보기 버튼', emptyCount === 1, `count=${emptyCount}`);
  await shot(pA, '02-home-empty');

  const before = await demoState(pA);
  await pA.getByTestId('home-empty-sample').click();
  await pA.waitForTimeout(700);

  /* ③ 시트 내용 */
  record('③ 샘플 시트 열림', (await pA.getByTestId('sample-sheet').count()) === 1, 'sheet');
  const badge = ((await pA.getByTestId('sample-badge').innerText().catch(() => '')) ?? '').trim();
  record('③ "예시 · 저장되지 않아요" 배지', /저장되지 않아요/.test(badge), badge);
  const items = await pA.getByTestId('sample-item').count();
  const gaps = await pA.getByTestId('sample-gap').count();
  record('③ Day 타임라인 3곳 + 이동 2줄', items === 3 && gaps === 2, `items=${items} gaps=${gaps}`);
  const gapTags = await pA.getByTestId('sample-gap').allInnerTexts();
  record("③ 이동 줄에 '추정' 표기", gapTags.every((t) => /추정/.test(t)), gapTags.map((t) => t.replace(/\n/g, ' ')).join(' / ').slice(0, 70));
  await shot(pA, '03-sample-sheet');

  /* ④ 투표 — 로컬 반응 + 재탭 취소 */
  const readPoll = async () =>
    pA.evaluate(() => {
      const first = document.querySelectorAll('[data-testid="sample-poll-option"]')[0];
      const bar = first?.querySelector('span[style*="width"]');
      return {
        a: (first?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        mine: document.querySelectorAll('[data-testid="sample-poll"] [data-mine="1"]').length,
        bar: bar ? bar.getAttribute('style') : '',
      };
    });
  await pA.getByTestId('sample-poll-option').first().click();
  await pA.waitForTimeout(220);
  const voted = await readPoll();
  record('④ 투표를 누르면 그 자리에서 득표가 는다(3표·75%)', /3표/.test(voted.a) && /75%/.test(voted.a) && voted.mine === 1, voted.a || '없음');
  record('④ 득표 막대가 갱신된다', /width/.test(voted.bar), voted.bar || '없음');
  await shot(pA, '04-sample-poll-voted');
  await pA.getByTestId('sample-poll-option').first().click();
  await pA.waitForTimeout(220);
  const unvoted = await readPoll();
  record('④ 다시 누르면 내 표가 취소된다(2표·67%)', /2표/.test(unvoted.a) && /67%/.test(unvoted.a) && unvoted.mine === 0, unvoted.a || '없음');

  /* ⑤ 정산 */
  const transfers = await pA.getByTestId('sample-split-transfer').allInnerTexts();
  record('⑤ 정산 송금 2건 · 각 22,000원', transfers.length === 2 && transfers.every((t) => /22,000원/.test(t)), transfers.map((t) => t.replace(/\n/g, ' ')).join(' / '));
  const splitText = ((await pA.getByTestId('sample-split').innerText()) ?? '').replace(/\n/g, ' | ');
  record('⑤ 총 66,000원 · 1인 22,000원 표기', /66,000원/.test(splitText) && /22,000원/.test(splitText), splitText.slice(0, 80));

  /* ⑤-2 체험 중 저장소가 그대로인지 */
  const during = await demoState(pA);
  record('⑤ 샘플 체험이 저장소를 바꾸지 않는다', during === before, `${before.length} → ${during.length} bytes`);

  /* ⑥ 시작하기 → 새 일정 시트 */
  await pA.getByTestId('sample-start').click();
  await pA.waitForTimeout(900);
  const newPlan = await pA.evaluate(() =>
    Boolean(document.querySelector('[data-testid="newplan-quick"], [data-testid="newplan-manual"], [data-testid="newplan-submit"]')),
  );
  record('⑥ "이대로 내 일정 시작하기" → 새 일정 시트', newPlan === true, `newplan=${newPlan}`);
  await shot(pA, '05-sample-start-newplan');
  await pA.keyboard.press('Escape');
  await pA.waitForTimeout(500);
  record('⑥ 시트 닫기', (await pA.getByTestId('sample-sheet').count()) === 0, 'closed');
  await ctxA.close();

  /* ---------- B. 데모 시드 일정의 상단·지도 ---------- */
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxB.addInitScript(initScript);
  const pB = await ctxB.newPage();
  pB.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(pB);
  if (await pB.getByTestId('home-hero').count()) {
    await pB.getByTestId('home-hero').click();
    await pB.waitForTimeout(1700);
  }

  /* ⑦ 상단 컨트롤 */
  const head = await pB.evaluate(() => {
    const box = (el) => (el ? { x: Math.round(el.getBoundingClientRect().x), y: Math.round(el.getBoundingClientRect().y), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } : null);
    return {
      dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
      badge: box(document.querySelector('[data-testid="plan-owner-badge"]')),
      live: box(document.querySelector('[data-testid="plan-live-toggle"]')),
      travel: box(document.querySelector('[role="switch"][aria-label="여행 모드"]')?.closest('label')),
      travelKnob: box(document.querySelector('[role="switch"][aria-label="여행 모드"]')),
      rowH: Math.round(document.querySelector('[data-plan-destination]')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
      rowText: (document.querySelector('[data-plan-destination]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  record('⑦ 목적지가 남는 폭을 쓴다(≥100px, v23.50 63px)', (head.dest?.w ?? 0) >= 100, `${head.dest?.w}px`);
  record('⑦ 주최자에게 중복 배지(내 일정)가 없다', head.badge === null, `badge=${JSON.stringify(head.badge)} · row="${head.rowText}"`);
  record('⑦ 도착 현황 토글 유지(높이 32px 이상)', (head.live?.h ?? 0) >= 32, `${head.live?.w}×${head.live?.h}`);
  record('⑦ 여행 모드 스위치 유지(누르는 라벨 높이 32px 이상)', (head.travel?.h ?? 0) >= 32 && Boolean(head.travelKnob), `label ${head.travel?.w}×${head.travel?.h} · 스위치 ${head.travelKnob?.w}×${head.travelKnob?.h}`);
  record('⑦ 상단 두 줄이 한 줄에 들어간다(행 높이 44px 이하)', head.rowH > 0 && head.rowH <= 44, `row ${head.rowH}px`);
  record('⑦ 390px 가로 넘침 없음', head.scrollW <= 390, `scrollWidth ${head.scrollW}`);
  await shot(pB, '06-plan-header');

  /* ⑧ 지도 배지 */
  const openMap = pB.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await pB.waitForTimeout(1500);
  }
  /* v23.59 ② — 장소 정보·대중교통 배지는 '기준 +2' 그룹으로 접혀 있다. 계약 검사를 위해 펼친다. */
  /* v23.73 ① 계약 갱신 — 배지 4개는 접이식 메타 아코디언(map-meta-toggle) 안. 펼쳐서 읽는다. */
  { const more = pB.getByTestId('map-meta-toggle'); if (await more.count()) { await more.first().click({ force: true }).catch(() => undefined); await pB.waitForTimeout(400); } }
  const badges = await pB.evaluate(() => {
    /* v23.59 ② 계약 갱신 — 장소 정보·대중교통 배지는 '기준 +2'로 묶여 기본 화면에는 접혀 있다.
       검사는 그 그룹을 펼친 뒤 네 배지를 모두 읽는다(각 배지의 근거 클릭 계약은 그대로). */
    const wrap = document.querySelector('[data-testid="map-badges"]');
    if (!wrap) return null;
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), title: el.getAttribute('title') ?? '', w: Math.round(el.getBoundingClientRect().width) } : null;
    };
    return { source: one('map-badge-source'), eta: one('map-badge-eta'), place: one('map-badge-place'), transit: one('map-badge-transit'), scrollW: document.documentElement.scrollWidth };
  });
  /* v23.52 — 어떤 지도가 실제로 그려지는지는 환경(구글 데모 키 일일 한도)에 따라 달라진다.
     계약은 '지금 그려진 지도'와 배지가 일치하는 것이므로, data-map-active 와 대조한다. */
  const active = await pB.evaluate(() => document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '');
  /* v23.67 ② — 펼짐 배지가 한 줄에 들어가도록 출처 배지 표기를 'OSM' 으로 줄였다(전체 이름은 title·근거 상자). */
  const expectSource = active === 'google' ? 'Google' : active === 'kakao' ? 'Kakao' : 'OSM';
  record('⑧ 지도 출처 배지(지금 그려진 지도와 일치)', Boolean(badges?.source) && badges.source.text.includes(expectSource), `${badges?.source?.text ?? '없음'} · data-map-active="${active}"`);
  record('⑧ 이동시간 추정 배지 + 근거 title', Boolean(badges?.eta) && /추정/.test(badges.eta.text) && /4km/.test(badges.eta.title), `${badges?.eta?.text} · ${badges?.eta?.title?.slice(0, 40)}`);
  record('⑧ 장소 데이터 한계 배지', Boolean(badges?.place) && /이름·좌표/.test(badges.place.text) && /영업시간/.test(badges.place.title), badges?.place?.text ?? '없음');
  record('⑧ 대중교통 미지원 배지 + 안내 title', Boolean(badges?.transit) && /대중교통/.test(badges.transit.text) && /대중교통 길안내/.test(badges.transit.title), badges?.transit?.text ?? '없음');
  record('⑧ 배지가 390px 를 넘치지 않는다', (badges?.scrollW ?? 999) <= 390, `scrollWidth ${badges?.scrollW}`);
  await shot(pB, '07-plan-map-badges');

  /* ⑨ 길찾기 시트 고지 */
  const dirBtn = pB.getByTestId('item-directions').first();
  if (await dirBtn.count()) {
    await dirBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await dirBtn.click().catch(() => undefined);
    await pB.waitForTimeout(900);
  }
  const dirNote = ((await pB.getByTestId('directions-transit-note').innerText().catch(() => '')) ?? '').replace(/\n/g, ' ');
  record('⑨ 길찾기 시트 — 도보는 앱 추정·대중교통은 지도 앱', /도보 거리만 어림해요/.test(dirNote) && /대중교통/.test(dirNote), dirNote.slice(0, 70));
  await shot(pB, '08-directions-transit-note');
  await pB.keyboard.press('Escape');
  await pB.waitForTimeout(400);

  /* ⑩ 마이 버전 */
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
  /* v23.52 — 리터럴 대신 package.json 대조(회차마다 이 줄을 고치지 않게). */
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record('⑩ 마이 버전 표기(package.json 대조)', bodyText.includes(pkgVersion) && /v23\.\d+\)/.test(bodyText), verMatch?.[0] ?? '없음');
  await shot(pB, '09-me-version');

  /* ⑪ pageerror */
  record('⑪ pageerror 0', errors.length === 0, errors.join(' | ') || 'none');

  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), shots, results }, null, 1));
  await ctxB.close().catch(() => undefined);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.51 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
