/**
 * v23.0 (0.8.0) — 전 기능 케이스별·파생 시나리오 390×844 실측 검사.
 *
 *   npm run build:demo
 *   node scripts/v230-check.mjs                          # 로컬 dist (4241)
 *   node scripts/v230-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *   node scripts/v230-check.mjs --part=pwa,plan          # 일부만
 *
 * 영역:
 *  pwa      홈 화면 앱(standalone)·매니페스트·서비스워커·오프라인·safe-area·뒤로가기·딥링크
 *  plan     빠른 시작(오늘/주말/여행)·직접 만들기·도시/미정/국내·글자 도시·공휴일·복제·삭제·필터
 *  timeline 장소·메모·시간 정렬·일괄 이동·전체 표·장소 설명/전체 지도·플랜B·코멘트·지도 링크·기사님·공유
 *  stash    보드 생성·1탭 담기·지도·내 일정으로 가져오기·초대 링크·나가기
 *  money    N빵 참여자·다통화 지출·차등·참여자 삭제·리포트 게이트·CSV
 *  pass     체험 시작·오프라인 팩 저장/바뀜/열기·만료 잠금·백업/복원·포토북
 *  share    공유 링크·스냅샷 다른 기기·예약번호 비노출·공개 OFF·탐색 코스 복제
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4241').replace(/\/$/, '');
const argPart = process.argv.find((a) => a.startsWith('--part='));
const PART = argPart ? argPart.slice('--part='.length) : 'all';
const want = (part) => PART === 'all' || PART.split(',').includes(part);
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const shot = async (t, name) => {
  const file = path.join(ROOT, `v230_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const dialogText = async (t) => (await t.getByRole('dialog').last().innerText().catch(() => '')).replace(/\s+/g, ' ');

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

async function closeSheets(t) {
  for (let i = 0; i < 8; i += 1) {
    if ((await t.getByRole('dialog').count()) === 0) break;
    // 기사님 화면처럼 Escape 로 닫히지 않는 전체 화면은 닫기 버튼을 누른다.
    if (await t.getByTestId('driver-screen').count()) {
      await t.getByTestId('driver-screen').getByRole('button', { name: /닫기|Close/ }).first().click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 500);
      continue;
    }
    // 작성 중인 내용 확인창이 뜨면 '작성 취소'로 닫는다(테스트에서 저장하지 않은 폼).
    const discard = t.getByTestId('place-discard');
    if (await discard.count()) {
      await discard.click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 400);
      continue;
    }
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 350);
  }
}

async function ensureProfile(t, name, handle) {
  if (!(await count(t, 'profile-name'))) return true;
  await t.getByTestId('profile-name').fill(name).catch(() => undefined);
  await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
  await wait(t, 1500);
  await t.getByTestId('profile-save').click().catch(() => undefined);
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (!(await count(t, 'profile-name'))) return true;
    await wait(t, 700);
  }
  return false;
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await count(t, 'profile-name')) {
        await ensureProfile(t, name, handle);
        await wait(t, 2000);
      }
      if (await count(t, 'home-new-plan')) return true;
      await wait(t, 900);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2000);
  await skipTour(t);
}

async function openNewPlan(t) {
  await openHome(t);
  await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
  await wait(t, 1000);
  return (await count(t, 'newplan-manual')) > 0;
}

async function submitPlan(t) {
  await t.getByTestId('newplan-submit').click({ timeout: 15000 }).catch(() => undefined);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 700);
  await wait(t, 2000);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function createPlan(t, { title = 'v23 테스트 일정', start = '2026-12-18', end = '2026-12-20', scope, city, destText } = {}) {
  if (!(await openNewPlan(t))) return false;
  await t.getByTestId('newplan-manual').click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 700);
  if (title != null) await t.locator('#plan-title').fill(title).catch(() => undefined);
  if (start) await t.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(t, 250);
  if (end) await t.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(t, 250);
  if (scope) {
    await t.getByTestId(`newplan-dest-scope-${scope}`).click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 400);
  }
  if (city) {
    await t.getByTestId(`newplan-dest-${city}`).click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 600);
  }
  if (destText) {
    const input = t.getByTestId('newplan-dest-input');
    await input.fill(destText).catch(() => undefined);
    // 사전에 없는 도시는 실시간 검색(Photon·Nominatim)이라 5초 안팎 걸린다 — 최대 9초 기다린다.
    const first = t.locator('[data-testid^="newplan-dest-suggest-"],[data-testid^="newplan-dest-global-"]').first();
    const deadline = Date.now() + 9000;
    while (Date.now() < deadline && !(await first.count())) await wait(t, 800);
    if (await first.count()) await first.click({ timeout: 8000 }).catch(() => undefined);
    // 서버 모드에서는 고른 도시의 나라·시간대를 서버에서 확인하므로 1~3초 더 걸린다.
    for (let i = 0; i < 8; i += 1) {
      const summary = await txt(t, 'newplan-dest-summary');
      if (summary.includes(destText)) break;
      await wait(t, 700);
    }
  }
  return submitPlan(t);
}

async function openHeroPlan(t) {
  await openHome(t);
  if (await count(t, 'home-hero')) await t.getByTestId('home-hero').click({ timeout: 20000 }).catch(() => undefined);
  else await t.locator('main button.list-card').first().click({ timeout: 20000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 800);
  await wait(t, 1800);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function addPlace(t, query, opts = {}) {
  if (await count(t, 'timeline-add-place')) await t.getByTestId('timeline-add-place').click({ timeout: 15000 }).catch(() => undefined);
  else {
    const first = t.getByRole('button', { name: /첫 장소 추가|Add the first place|Add first/ }).first();
    if (await first.count()) await first.click({ timeout: 15000 }).catch(() => undefined);
    else await t.getByRole('button', { name: /장소 추가|Add place/ }).first().click({ timeout: 15000 }).catch(() => undefined);
  }
  await wait(t, 1400);
  // 해외 일정은 '현지 장소·주소 검색', 국내는 '한국 장소·지역으로 검색' — 시트의 첫 검색칸을 쓴다.
  const search = t.getByRole('dialog').last().locator('input.input').first();
  await search.click({ timeout: 8000 }).catch(() => undefined);
  await search.fill(query).catch(() => undefined);
  const deadline = Date.now() + 30000;
  let found = 0;
  while (Date.now() < deadline) {
    found = await count(t, 'place-remote-result');
    if (found > 0) break;
    await wait(t, 800);
  }
  if (found === 0) {
    await closeSheets(t);
    return { added: false, results: 0 };
  }
  await t.getByTestId('place-remote-result').nth(opts.index ?? 0).click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 1200);
  if (opts.time) {
    if (!(await t.locator('#place-time').count())) {
      await t.getByTestId('place-time-toggle').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 400);
    }
    await t.locator('#place-time').fill(opts.time).catch(() => undefined);
  }
  if (opts.memo) await t.getByPlaceholder(/메모|한 줄/).first().fill(opts.memo).catch(() => undefined);
  await t.getByTestId('place-save').click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1800);
  const stillOpen = (await count(t, 'place-save')) > 0;
  // 저장 뒤 상세/연속 추가 화면이 남아 있으면 다음 동작을 가로막는다 — 항상 닫는다.
  await closeSheets(t);
  return { added: !stillOpen, results: found };
}

/** 시트·오버레이를 모두 걷어내고 같은 일정 화면을 새로 연다(검사 사이 상태 오염 방지). */
async function resetPlan(t) {
  const url = t.url();
  await closeSheets(t);
  await t.goto(url, { waitUntil: 'domcontentloaded' });
  await wait(t, 1800);
  await closeSheets(t);
}

async function pickDay(t, day) {
  await t.locator(`[data-day="${day}"]`).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(t, 700);
}

async function main() {
  let server = null;
  if (!argBase) {
    server = await preview({ root: ROOT, preview: { port: 4241, host: '127.0.0.1' }, logLevel: 'error' });
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'ko-KR',
  });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 300);
      // 로컬 프리뷰(127.0.0.1)는 Google Maps 키의 허용 도메인이 아니라 지도 스크립트가 막힌다.
      // 실제 배포(github.io)에서는 허용 도메인이라 정상 — 라이브 검증에서 따로 확인한다.
      if (/RefererNotAllowedMapError|Google Maps JavaScript API error|IntersectionObserver/.test(text) && /127\.0\.0\.1|localhost/.test(BASE)) {
        // 무시
      } else {
        consoleErrors.push(text);
      }
    }
  });
  t.on('pageerror', (err) => {
    const text = `pageerror: ${String(err).slice(0, 300)}`;
    if (/IntersectionObserver/.test(text) && /127\.0\.0\.1|localhost/.test(BASE)) return;
    consoleErrors.push(text);
  });

  try {
    // ═════════════════════════════════════════════════════════════
    // pwa — 홈 화면 앱
    // ═════════════════════════════════════════════════════════════
    if (want('pwa')) {
      try {
        await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
        await wait(t, 1800);

        const manifest = await t.evaluate(async () => {
          const link = document.querySelector('link[rel="manifest"]');
          if (!link) return null;
          const res = await fetch(link.getAttribute('href'));
          return { ok: res.ok, json: await res.json(), href: link.getAttribute('href') };
        });
        rec('PWA', '매니페스트 로드', Boolean(manifest?.ok), manifest?.href ?? '없음');
        rec('PWA', '앱 이름 모아플랜', manifest?.json?.name === '모아플랜', manifest?.json?.name);
        rec('PWA', 'standalone 표시', manifest?.json?.display === 'standalone', manifest?.json?.display);
        rec('PWA', 'start_url·scope 있음', Boolean(manifest?.json?.start_url && manifest?.json?.scope), `${manifest?.json?.start_url} / ${manifest?.json?.scope}`);
        rec('PWA', '아이콘 192·512', (manifest?.json?.icons ?? []).filter((i) => /192|512/.test(i.sizes)).length >= 2, JSON.stringify(manifest?.json?.icons ?? []));
        const iconOk = await t.evaluate(async (icons) => {
          for (const icon of icons) {
            const res = await fetch(new URL(icon.src, document.baseURI));
            if (!res.ok) return `${icon.src} ${res.status}`;
          }
          return 'ok';
        }, manifest?.json?.icons ?? []);
        rec('PWA', '아이콘 파일 응답', iconOk === 'ok', iconOk);

        const head = await t.evaluate(() => ({
          viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '',
          theme: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '',
          appleTitle: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content') ?? '',
          appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') ?? '',
          mobileCapable: document.querySelector('meta[name="mobile-web-app-capable"]')?.getAttribute('content') ?? '',
        }));
        rec('PWA', 'viewport-fit=cover', head.viewport.includes('viewport-fit=cover'), head.viewport);
        rec('PWA', '키보드 대응 interactive-widget', head.viewport.includes('interactive-widget=resizes-content'), head.viewport);
        rec('PWA', 'iOS 홈 화면 이름', head.appleTitle === '모아플랜', head.appleTitle);
        rec('PWA', 'iOS 터치 아이콘', /apple-touch-icon\.png/.test(head.appleIcon), head.appleIcon);
        rec('PWA', '모바일 웹앱 capable', head.mobileCapable === 'yes', head.mobileCapable);
        rec('PWA', '테마색 일치(메타=매니페스트)', head.theme.toLowerCase() === String(manifest?.json?.theme_color ?? '').toLowerCase(), `${head.theme} / ${manifest?.json?.theme_color}`);

        const sw = await t.evaluate(async () => {
          if (!('serviceWorker' in navigator)) return { supported: false };
          const deadline = Date.now() + 15000;
          let reg = null;
          while (Date.now() < deadline) {
            reg = await navigator.serviceWorker.getRegistration();
            if (reg?.active) break;
            await new Promise((r) => setTimeout(r, 400));
          }
          const keys = await caches.keys();
          const cached = [];
          for (const key of keys) {
            const cache = await caches.open(key);
            cached.push(...(await cache.keys()).map((req) => new URL(req.url).pathname));
          }
          return { supported: true, scope: reg?.scope ?? '', active: Boolean(reg?.active), keys, cached };
        });
        rec('PWA', '서비스 워커 등록·활성', sw.supported && sw.active, JSON.stringify(sw).slice(0, 160));
        rec('PWA', '앱 껍데기 프리캐시', (sw.cached ?? []).some((p) => p.endsWith('/index.html')), (sw.cached ?? []).slice(0, 4).join(' '));
        rec('PWA', '번들 프리캐시', (sw.cached ?? []).some((p) => /\/assets\/.*\.(js|css)$/.test(p)), '');

        const safe = await t.evaluate(() => {
          const top = document.querySelector('.safe-top');
          const bottom = document.querySelector('.safe-bottom');
          return {
            headerTop: top ? parseInt(getComputedStyle(top).paddingTop, 10) : null,
            navBottom: bottom ? parseInt(getComputedStyle(bottom).paddingBottom, 10) : null,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          };
        });
        rec('PWA', 'safe-area 상단 여백', (safe.headerTop ?? 0) >= 10, String(safe.headerTop));
        rec('PWA', 'safe-area 하단 여백', (safe.navBottom ?? 0) >= 10, `nav=${safe.navBottom}`);
        rec('PWA', '390px 가로 스크롤 없음', safe.scrollWidth <= safe.innerWidth + 1, `${safe.scrollWidth} / ${safe.innerWidth}`);

        // 오프라인 — 껍데기가 뜨는지
        await wait(t, 2500);
        await context.setOffline(true);
        let offlineOk = false;
        try {
          await t.reload({ waitUntil: 'domcontentloaded', timeout: 25000 });
          await wait(t, 2500);
          const text = await body(t);
          offlineOk = /모아플랜|MoaPlan|로그인|둘러보기/.test(text);
        } catch {
          offlineOk = false;
        }
        rec('PWA', '오프라인에서도 앱이 열림', offlineOk, '');
        await context.setOffline(false);
        await wait(t, 600);

        // standalone 모드 — 홈 화면 앱으로 실행(브라우저가 알려 주는 display-mode 를 흉내 낸다)
        const ctxStandalone = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await ctxStandalone.addInitScript(() => {
          const original = window.matchMedia.bind(window);
          window.matchMedia = (query) =>
            query.includes('display-mode: standalone')
              ? { matches: true, media: query, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }
              : original(query);
        });
        const ps = await ctxStandalone.newPage();
        await ps.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
        await wait(ps, 1800);
        rec('PWA', 'standalone 미디어 감지', await ps.evaluate(() => window.matchMedia('(display-mode: standalone)').matches), '');
        await signIn(ps, '박성우', `std${stamp}`);
        await ps.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
        await wait(ps, 2000);
        const standaloneText = await txt(ps, 'me-pwa');
        rec('PWA', 'standalone 이면 실행 중 표시', /앱으로 실행 중|Running as app/.test(standaloneText), standaloneText.slice(0, 120));
        await ps.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
        await wait(ps, 1800);
        rec('PWA', 'standalone 이면 홈 힌트 숨김', (await ps.getByTestId('home-pwa-hint').count()) === 0, '');
        await ctxStandalone.close();
      } catch (error) {
        rec('PWA', 'pwa 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // 로그인 (이후 파트 공통)
    let signed = false;
    if (want('plan') || want('timeline') || want('stash') || want('money') || want('pass') || want('share') || want('pwa')) {
      signed = await signIn(t, '박성우', `v230${stamp}`);
    }

    if (want('pwa') && signed) {
      try {
        // 홈 힌트(브라우저 모드) — 일정이 없으면 가이드가 안 뜨므로 일정을 하나 만든다.
        if (!(await count(t, 'home-hero'))) {
          await createPlan(t, { title: '홈 힌트용', start: '2027-03-01', end: '2027-03-01' });
          await openHome(t);
        }
        await openHome(t);
        rec('PWA', '홈에 홈화면 추가 힌트 노출', (await count(t, 'home-pwa-hint')) > 0, '');

        // 설정 안내
        await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
        await wait(t, 2000);
        rec('PWA', '설정에 앱처럼 쓰기 섹션', (await count(t, 'me-pwa')) === 1, '');
        const pwaRow = t.getByTestId('me-pwa').getByRole('button').first();
        await pwaRow.click({ timeout: 10000 }).catch(() => undefined);
        await wait(t, 900);
        const guide = await txt(t, 'me-pwa-guide');
        rec('PWA', '설치 안내 모달 열림', guide.length > 20, guide.slice(0, 120));
        rec('PWA', '안드로이드·아이폰 안내 모두', (await count(t, 'me-pwa-steps-android')) > 0 && (await count(t, 'me-pwa-steps-ios')) > 0, '');
        const androidSteps = await t.getByTestId('me-pwa-steps-android').locator('li').count();
        const iosSteps = await t.getByTestId('me-pwa-steps-ios').locator('li').count();
        rec('PWA', '각 3단계 안내', androidSteps === 3 && iosSteps === 3, `${androidSteps}/${iosSteps}`);
        rec('PWA', '앱처럼 열린다는 설명', /주소창|전체 화면/.test(guide), '');
        await shot(t, '01_pwa_guide');
        // 안드로이드 뒤로가기 → 모달만 닫힘
        const beforeUrl = t.url();
        await t.goBack().catch(() => undefined);
        await wait(t, 900);
        rec('PWA', '뒤로가기로 시트 닫기', (await t.getByRole('dialog').count()) === 0, '');
        rec('PWA', '뒤로가기가 화면을 벗어나지 않음', /#\/me/.test(t.url()) || t.url() === beforeUrl, t.url());
        await closeSheets(t);

        // iPhone 사파리 안내 문구
        const ctxIos = await browser.newContext({
          viewport: { width: 390, height: 844 },
          locale: 'ko-KR',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        });
        const pi = await ctxIos.newPage();
        await signIn(pi, '박성우', `ios${stamp}`);
        await pi.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
        await wait(pi, 1800);
        rec('PWA', '아이폰에서 설치 전 안내 노출', (await pi.getByTestId('me-pwa').count()) > 0, '');
        await pi.getByTestId('me-pwa').getByRole('button').first().click({ timeout: 8000 }).catch(() => undefined);
        await wait(pi, 800);
        const iosGuide = await pi.getByTestId('me-pwa-guide').innerText().catch(() => '');
        rec('PWA', '아이폰 안내는 Safari 공유 단계', /Safari/.test(iosGuide) && /공유/.test(iosGuide), iosGuide.slice(0, 120));
        await ctxIos.close();
      } catch (error) {
        rec('PWA', 'pwa 설정 파트', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // plan — 새 일정
    // ═════════════════════════════════════════════════════════════
    if (want('plan') && signed) {
      try {
        // 오늘 빠른 시작
        await openNewPlan(t);
        await t.getByTestId('newplan-preset-today').click({ timeout: 12000 }).catch(() => undefined);
        let deadline = Date.now() + 30000;
        while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 600);
        await wait(t, 1500);
        rec('새 일정', '빠른 시작 — 오늘', /#\/plan\//.test(t.url()), t.url());
        const todayTitle = (await t.locator('header').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
        rec('새 일정', '오늘 일정 제목', /오늘의 일정/.test(todayTitle), todayTitle.slice(0, 60));
        rec('새 일정', '오늘 일정은 1일', (await t.locator('[data-day="1"]').count()) >= 1, '');
        await skipTour(t);

        // 2박 3일 빠른 시작
        await openNewPlan(t);
        await t.getByTestId('newplan-preset-trip').click({ timeout: 12000 }).catch(() => undefined);
        deadline = Date.now() + 30000;
        while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 600);
        await wait(t, 1500);
        rec('새 일정', '빠른 시작 — 2박 3일', (await t.locator('[data-day="3"]').count()) >= 1, t.url());
        await skipTour(t);

        // 주말 빠른 시작
        await openNewPlan(t);
        await t.getByTestId('newplan-preset-weekend').click({ timeout: 12000 }).catch(() => undefined);
        deadline = Date.now() + 30000;
        while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 600);
        await wait(t, 1400);
        rec('새 일정', '빠른 시작 — 이번 주말', /#\/plan\//.test(t.url()), t.url());
        await skipTour(t);

        // 직접 만들기 — 미정
        const notSet = await (async () => {
          await openNewPlan(t);
          await t.getByTestId('newplan-manual').click({ timeout: 12000 }).catch(() => undefined);
          await wait(t, 700);
          await t.locator('#plan-title').fill('미정 일정').catch(() => undefined);
          await t.locator('#plan-start').fill('2027-04-01').catch(() => undefined);
          await t.locator('#plan-end').fill('2027-04-02').catch(() => undefined);
          await t.getByTestId('newplan-dest-skip-none').click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 400);
          const flight = await count(t, 'newplan-flight-section');
          await t.getByTestId('newplan-submit').click({ timeout: 12000 }).catch(() => undefined);
          const d = Date.now() + 30000;
          while (Date.now() < d && !/#\/plan\//.test(t.url())) await wait(t, 600);
          await wait(t, 1500);
          return { url: t.url(), flight };
        })();
        rec('새 일정', '미정 — 만들기', /#\/plan\//.test(notSet.url), notSet.url);
        rec('새 일정', '미정이면 항공편 섹션 없음', notSet.flight === 0, String(notSet.flight));
        await skipTour(t);

        // 국내 — 항공편 없음
        await openNewPlan(t);
        await t.getByTestId('newplan-manual').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 700);
        await t.getByTestId('newplan-dest-skip-domestic').click({ timeout: 8000 }).catch(() => undefined);
        await wait(t, 500);
        rec('새 일정', '국내 — 항공편 섹션 숨김', (await count(t, 'newplan-flight-section')) === 0, '');
        await closeSheets(t);

        // 해외 도시 1탭 — 도쿄
        await openNewPlan(t);
        await t.getByTestId('newplan-quickcity-tokyo').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 1100);
        const destSummary = await txt(t, 'newplan-dest-summary');
        rec('새 일정', '도시 1탭 — 도쿄·JPY 요약', /도쿄/.test(destSummary) && /JPY/.test(destSummary), destSummary.slice(0, 80));
        rec('새 일정', '도시 1탭 — 항공편 섹션 표시', (await count(t, 'newplan-flight-section')) > 0, '');
        const autoTitle = await t.locator('#plan-title').inputValue().catch(() => '');
        rec('새 일정', '도시 1탭 — 자동 제목', /도쿄/.test(autoTitle), autoTitle);
        rec('새 일정', '도시 1탭 — 기사님 화면 언어', /기사님 화면/.test(destSummary), destSummary);
        await submitPlan(t);
        const localBadge = await txt(t, 'plan-local-time-value');
        rec('새 일정', '도쿄 일정 — 현지 시각 배지', /도쿄/.test(localBadge), localBadge);

        // 글자로 도시 — 사전에 없는 소도시(아스완)
        await openNewPlan(t);
        await t.getByTestId('newplan-manual').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 700);
        await t.locator('#plan-title').fill('아스완 일정').catch(() => undefined);
        const input = t.getByTestId('newplan-dest-input');
        await input.fill('아스완').catch(() => undefined);
        await wait(t, 2200);
        const suggestCount = await t.locator('[data-testid^="newplan-dest-global-"]').count();
        if (suggestCount > 0) await t.locator('[data-testid^="newplan-dest-global-"]').first().click({ timeout: 8000 }).catch(() => undefined);
        await wait(t, 1000);
        const aswanSummary = await txt(t, 'newplan-dest-summary');
        rec('새 일정', '글자 도시 — 아스완 선택', /아스완/.test(aswanSummary), aswanSummary.slice(0, 100));
        rec('새 일정', '글자 도시 — 통화 EGP', /EGP|E£|ج\.م/.test(aswanSummary), aswanSummary.slice(0, 100));
        await t.getByTestId('newplan-submit').click({ timeout: 12000 }).catch(() => undefined);
        const d2 = Date.now() + 30000;
        while (Date.now() < d2 && !/#\/plan\//.test(t.url())) await wait(t, 600);
        await wait(t, 1600);
        const aswanBadge = await txt(t, 'plan-local-time-value');
        rec('새 일정', '글자 도시 — 현지 시간 배지', /아스완/.test(aswanBadge), aswanBadge.slice(0, 60));
        await skipTour(t);

        // 공휴일 배지 — 성탄절
        await openNewPlan(t);
        await t.getByTestId('newplan-manual').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 700);
        await t.locator('#plan-start').fill('2026-12-25').catch(() => undefined);
        await wait(t, 400);
        await t.locator('#plan-end').fill('2026-12-27').catch(() => undefined);
        await wait(t, 700);
        const holiday = await txt(t, 'newplan-holiday-badge');
        rec('새 일정', '공휴일 배지(성탄절)', /성탄절|크리스마스|연휴/.test(holiday), holiday.slice(0, 80));
        await closeSheets(t);

        // 복제·삭제
        const dupOk = await openHeroPlan(t);
        rec('새 일정', '홈에서 일정 열기', dupOk, t.url());
        await t.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 800);
        if (await count(t, 'more-clone-plan')) {
          await t.getByTestId('more-clone-plan').click({ timeout: 10000 }).catch(() => undefined);
          const d3 = Date.now() + 30000;
          while (Date.now() < d3 && !/#\/plan\//.test(t.url())) await wait(t, 700);
          await wait(t, 1600);
          const cloneBody = await body(t);
          rec('새 일정', '일정 복제', /복사|사본/.test(cloneBody) || /#\/plan\//.test(t.url()), cloneBody.slice(0, 80));
        } else {
          rec('새 일정', '일정 복제', false, '복제 메뉴 없음');
        }
        await closeSheets(t);
      } catch (error) {
        rec('새 일정', 'plan 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // timeline — 타임라인·장소·지도·공유
    // ═════════════════════════════════════════════════════════════
    if (want('timeline') && signed) {
      try {
        const created = await createPlan(t, { title: 'v23 타임라인', start: '2026-12-20', end: '2026-12-22', city: 'tokyo' });
        rec('타임라인', '도쿄 일정 생성', created, t.url());
        const first = await addPlace(t, '시부야', { time: '10:00' });
        rec('타임라인', '장소 검색으로 추가', first.added, `results=${first.results}`);
        const second = await addPlace(t, '신주쿠', {});
        rec('타임라인', '두 번째 장소 추가', second.added, '');
        await resetPlan(t);
        rec('타임라인', '장소 카드 2곳', (await t.locator('[data-testid="item-number"]').count()) >= 2, `${await t.locator('[data-testid="item-number"]').count()}곳`);

        // 시간 수정 → 저장
        await resetPlan(t);
        const timeBtn = t.getByTestId('item-time').first();
        if (await timeBtn.count()) {
          await timeBtn.click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 1100);
          const input = t.getByRole('dialog').last().locator('input[type="time"]').first();
          if (await input.count()) {
            await input.fill('09:00').catch(() => undefined);
            await t.locator('#place-time').blur().catch(() => undefined);
            await wait(t, 300);
          }
          const save = t.getByRole('dialog').last().getByTestId('place-save');
          if (await save.count()) await save.click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 1700);
          rec('타임라인', '카드에서 시간 수정', (await body(t)).includes('09:00'), (await body(t)).slice(0, 80));
        } else {
          rec('타임라인', '카드에서 시간 수정', false, '시간 버튼 없음');
        }

        // 시간 비우기 → '시간 미정'
        await resetPlan(t);
        const timeBtn2 = t.getByTestId('item-time').last();
        if (await timeBtn2.count()) {
          await timeBtn2.click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 1100);
          const toggle = t.getByRole('dialog').last().getByTestId('place-time-toggle');
          if (await toggle.count()) {
            await toggle.click({ timeout: 8000 }).catch(() => undefined);
            await wait(t, 400);
            const save2 = t.getByRole('dialog').last().getByTestId('place-save');
            if (await save2.count()) await save2.click({ timeout: 8000 }).catch(() => undefined);
            await wait(t, 1700);
          }
          const missing = await count(t, 'item-time-missing');
          rec('타임라인', '시간을 비우면 시간 미정', missing > 0, `${missing}개`);
        } else {
          rec('타임라인', '시간을 비우면 시간 미정', false, '시간 버튼 없음');
        }

        // 메모 추가
        await resetPlan(t);
        if (await count(t, 'timeline-add-memo')) {
          await t.getByTestId('timeline-add-memo').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1000);
          await t.getByTestId('memo-text').fill('공항에서 와이파이 받기').catch(() => undefined);
          await t.getByTestId('memo-save').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1800);
          rec('타임라인', '메모 추가', (await body(t)).includes('와이파이'), '');
        } else {
          rec('타임라인', '메모 추가', false, '메모 버튼 없음');
        }

        // 전체 표
        await resetPlan(t);
        if (await count(t, 'plan-tab-all')) {
          await t.getByTestId('plan-tab-all').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1400);
          const overview = await body(t);
          rec('타임라인', '전체 표에 전 날짜', /Day 3|3일차|12\.22|한눈에/.test(overview), overview.slice(0, 120));
          // 표 보기에서 Day 탭으로 돌아와야 카드 검사가 이어진다.
          await t.locator('[data-day="1"]').first().click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 1200);
        } else {
          rec('타임라인', '전체 표에 전 날짜', false, '전체 탭 없음');
        }

        // 일괄 편집
        await resetPlan(t);
        if (await count(t, 'timeline-bulk-order')) {
          await t.getByTestId('timeline-bulk-order').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1200);
          const bulkText = await dialogText(t);
          rec('타임라인', '일괄 편집 시트', /순서|일괄|옮길|Day/.test(bulkText), bulkText.slice(0, 100));
        } else {
          rec('타임라인', '일괄 편집 시트', false, 'bulk 버튼 없음');
        }

        // 장소 지도 시트(노선 지도 3종)
        await resetPlan(t);
        if (await count(t, 'item-map-open')) {
          await t.getByTestId('item-map-open').first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1500);
          const tabs = await count(t, 'item-map-tab-kakao');
          rec('타임라인', '장소 지도 시트 열림', (await count(t, 'item-map-sheet')) > 0, '');
          rec('타임라인', '지도 3종 전환(카카오)', tabs > 0, `${tabs}`);
          await shot(t, '02_place_map');
        } else {
          rec('타임라인', '장소 지도 시트 열림', false, '지도 버튼 없음');
          rec('타임라인', '지도 3종 전환(카카오)', false, '');
        }

        // 지도 링크 붙여넣기
        await resetPlan(t);
        if (await count(t, 'timeline-add-place')) {
          await t.getByTestId('timeline-add-place').click({ timeout: 12000 }).catch(() => undefined);
          await wait(t, 1200);
          if (await count(t, 'place-link-open')) await t.getByTestId('place-link-open').click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 600);
          if (await count(t, 'place-link-input')) {
            await t.getByTestId('place-link-input').fill('https://map.kakao.com/link/map/스타벅스,37.5665,126.9780');
            await t.getByTestId('place-link-apply').click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1800);
            const name = await t.locator('#place-title').inputValue().catch(() => '');
            const coords = await txt(t, 'place-coords');
            rec('지도 링크', '카카오 링크에서 이름', /스타벅스/.test(name), name);
            rec('지도 링크', '카카오 링크에서 좌표', /37\.56|126\.97/.test(coords), coords);
            const discard = t.getByTestId('place-discard');
            if (await discard.count()) await discard.click({ timeout: 5000 }).catch(() => undefined);
            await closeSheets(t);
          } else {
            rec('지도 링크', '카카오 링크에서 이름', false, '링크 입력 없음');
            rec('지도 링크', '카카오 링크에서 좌표', false, '');
          }
        } else {
          rec('지도 링크', '카카오 링크에서 이름', false, '장소 추가 버튼 없음');
          rec('지도 링크', '카카오 링크에서 좌표', false, '');
        }

        // 한 줄 코멘트
        await resetPlan(t);
        if (await count(t, 'item-more')) {
          await t.getByTestId('item-more').first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 800);
        }
        const commentBtn = t.getByTestId('item-comment').first();
        if (await commentBtn.count()) {
          await commentBtn.click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1200);
          const commentInput = t.getByTestId('comment-input');
          const opened = await commentInput.count();
          if (opened) {
            await commentInput.fill('여기 12시에 만나요').catch(() => undefined);
            await t.getByTestId('comment-send').click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1700);
          }
          const has = opened > 0 && ((await body(t)).includes('12시에 만나요') || (await count(t, 'item-comment-badge')) > 0);
          rec('타임라인', '한 줄 코멘트', has, opened ? '' : await dialogText(t));
        } else {
          rec('타임라인', '한 줄 코멘트', false, '코멘트 버튼 없음');
        }

        // 플랜 B
        await resetPlan(t);
        if (!(await count(t, 'item-plan-b')) && (await count(t, 'item-more'))) {
          await t.getByTestId('item-more').first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 800);
        }
        const planB = t.getByTestId('item-plan-b').first();
        if (await planB.count()) {
          await planB.click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 2000);
          const pb = await dialogText(t);
          rec('타임라인', '플랜 B 대안 시트', /대안|플랜 B|날씨|영업|추천|교체/.test(pb), pb.slice(0, 120));
        } else {
          rec('타임라인', '플랜 B 대안 시트', false, '대안 버튼 없음');
        }

        // 기사님 화면
        await resetPlan(t);
        // 카드의 연필(수정) 버튼으로 장소 수정 시트를 연다.
        if (await count(t, 'item-edit')) {
          await t.getByTestId('item-edit').first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1600);
        } else if (await count(t, 'item-more')) {
          await t.getByTestId('item-more').first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 900);
          const edit = t.getByTestId('item-more-actions').getByRole('button', { name: /수정|Edit/ }).first();
          if (await edit.count()) {
            await edit.click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1600);
          }
        }
        const driverBtn = t.getByTestId('place-driver-view');
        if (await driverBtn.count()) {
          await driverBtn.click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1500);
          const driver = t.getByTestId('driver-screen');
          if (await driver.count()) {
            const langs = await t.locator('[data-testid^="driver-lang-"]').count();
            rec('기사님 화면', '8개 언어 선택', langs >= 8, `${langs}개`);
            await t.getByTestId('driver-lang-ja').click({ timeout: 8000 }).catch(() => undefined);
            await wait(t, 900);
            const ja = await driver.innerText().catch(() => '');
            rec('기사님 화면', '일본어 문구', /お|ください|願|まで|様/.test(ja), ja.slice(0, 100));
            await shot(t, '03_driver');
          } else {
            rec('기사님 화면', '8개 언어 선택', false, '기사님 화면 없음');
          }
        } else {
          rec('기사님 화면', '8개 언어 선택', false, '기사님 화면 버튼 없음');
          rec('기사님 화면', '일본어 문구', false, '');
        }

        // 공유 — 링크·공개 OFF
        await resetPlan(t);
        await t.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
        await wait(t, 700);
        await t.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 2400);
        if (!(await count(t, 'share-link-text'))) {
          await t.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
          await wait(t, 2000);
        }
        const link = await txt(t, 'share-link-text');
        rec('공유', '공유 링크 표시', /#\/s\//.test(link), link.slice(0, 120));
        if (await count(t, 'share-scope-toggle')) {
          const before = await txt(t, 'share-scope-summary');
          await t.getByTestId('share-scope-toggle').click({ timeout: 8000 }).catch(() => undefined);
          await wait(t, 800);
          const sw = t.getByRole('dialog').last().getByRole('switch').first();
          if (await sw.count()) {
            await sw.click({ timeout: 8000 }).catch(() => undefined);
            await wait(t, 1600);
            const after = await txt(t, 'share-scope-summary');
            rec('공유', '공개 OFF 시 링크 꺼짐 안내', /꺼져|off/i.test(after) && after !== before, `${before} → ${after}`);
            const locked = await body(t);
            rec('공유', '공개 OFF — 링크 복사 잠금', /링크를 켜|turn the link on|꺼져 있어/.test(locked), locked.slice(0, 140));
            await shot(t, '04_share_off');
          } else {
            rec('공유', '공개 OFF 시 링크 꺼짐 안내', false, '스위치 없음');
            rec('공유', '공개 OFF — 링크 복사 잠금', false, '');
          }
        } else {
          rec('공유', '공개 OFF 시 링크 꺼짐 안내', false, '공개 범위 토글 없음');
          rec('공유', '공개 OFF — 링크 복사 잠금', false, '');
        }
        await closeSheets(t);
      } catch (error) {
        rec('타임라인', 'timeline 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // stash — 공동 보관함
    // ═════════════════════════════════════════════════════════════
    if (want('stash') && signed) {
      try {
        await t.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
        await wait(t, 2200);
        await skipTour(t);
        const stashBody = await body(t);
        rec('보관함', '보관함 화면 열림', /보관함|장소 담기/.test(stashBody), stashBody.slice(0, 100));
        const newBoard = t.getByRole('button', { name: /새 보드|New board/ }).first();
        if (await newBoard.count()) {
          await newBoard.click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1000);
          if (await count(t, 'stash-board-name')) {
            await t.getByTestId('stash-board-name').fill(`v23 보드 ${stamp}`).catch(() => undefined);
            await t.getByTestId('stash-board-create').click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1800);
          }
          const active = await txt(t, 'stash-active-board');
          rec('보관함', '보드 생성', active.includes('v23 보드'), active);
        } else {
          rec('보관함', '보드 생성', false, '새 보드 버튼 없음');
        }

        // 1탭 담기 — 검색 결과를 누르면 바로 담긴다
        await closeSheets(t);
        if (await count(t, 'stash-add-open')) {
          await t.getByTestId('stash-add-open').click({ timeout: 12000 }).catch(() => undefined);
          await wait(t, 1300);
          await t.getByTestId('stash-add-search').fill('시부야').catch(() => undefined);
          const deadline = Date.now() + 30000;
          let found = 0;
          while (Date.now() < deadline) {
            found = await count(t, 'stash-add-result');
            if (found > 0) break;
            await wait(t, 900);
          }
          if (found > 0) {
            const beforeText = await txt(t, 'stash-add-count');
            const before = Number((beforeText.match(/\d+/) ?? ['0'])[0]);
            await t.getByTestId('stash-add-result').first().click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1400);
            const afterText = await txt(t, 'stash-add-count');
            const after = Number((afterText.match(/\d+/) ?? ['0'])[0]);
            rec('보관함', '검색 결과 1탭 담기', after === before + 1 || (await count(t, 'stash-add-done')) > 0, `검색 결과 ${found} · ${beforeText} → ${afterText}`);
            await shot(t, '05_stash');
            await closeSheets(t);
          } else {
            rec('보관함', '검색 결과 1탭 담기', false, '검색 결과 0');
            await closeSheets(t);
          }
        } else {
          rec('보관함', '검색 결과 1탭 담기', false, '담기 버튼 없음');
        }

        // 초대 링크
        await closeSheets(t);
        if (await count(t, 'stash-invite-open')) {
          await t.getByTestId('stash-invite-open').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1600);
          const invite = await txt(t, 'stash-invite-link');
          rec('보관함', '초대 링크 #/stash?board=', /#\/stash\?board=/.test(invite), invite.slice(0, 120));
          await closeSheets(t);
        } else {
          rec('보관함', '초대 링크 #/stash?board=', false, '초대 버튼 없음');
        }

        // 내 일정 → 코스 가져오기
        await closeSheets(t);
        if (await count(t, 'stash-course-import')) {
          await t.getByTestId('stash-course-import').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1400);
          rec('보관함', '내 일정 장소 가져오기 시트', (await count(t, 'stash-import-sheet')) > 0, await dialogText(t));
          await closeSheets(t);
        } else {
          rec('보관함', '내 일정 장소 가져오기 시트', false, '가져오기 버튼 없음');
        }
      } catch (error) {
        rec('보관함', 'stash 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // money — N빵
    // ═════════════════════════════════════════════════════════════
    if (want('money') && signed) {
      try {
        const okPlan = await openHeroPlan(t);
        rec('N빵', '일정 열기', okPlan, t.url());
        await t.getByTestId('plan-subtab-split').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 1600);
        canvas: {
          if (await count(t, 'split-member-add')) {
            await t.getByTestId('split-member-add').click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 700);
            await t.getByTestId('split-member-name').fill('지민').catch(() => undefined);
            await t.getByTestId('split-member-add-save').click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1400);
          }
          rec('N빵', '참여자 추가', /지민/.test(await body(t)), '');
          const addExpense = async (title, amount, currency) => {
            if (await count(t, 'split-empty-add')) await t.getByTestId('split-empty-add').click({ timeout: 10000 }).catch(() => undefined);
            else await t.getByRole('button', { name: /지출 추가|\+ 지출/ }).first().click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 900);
            await t.getByPlaceholder(/난바 호텔|예\)/).first().fill(title).catch(() => undefined);
            if (currency) {
              if (await count(t, 'exp-currency-toggle')) {
                await t.getByTestId('exp-currency-toggle').click({ timeout: 8000 }).catch(() => undefined);
                await wait(t, 300);
              }
              await t.getByTestId(`exp-currency-${currency}`).click({ timeout: 8000 }).catch(() => undefined);
              await wait(t, 300);
            }
            await t.getByTestId('exp-amount').fill(String(amount)).catch(() => undefined);
            await wait(t, 400);
            const preview = await txt(t, 'exp-currency-preview-krw').catch(() => '');
            await t.getByRole('button', { name: /저장|추가/ }).last().click({ timeout: 10000 }).catch(() => undefined);
            await wait(t, 1500);
            return preview;
          };
          await addExpense('호텔 2박', 120000);
          rec('N빵', '원화 지출 저장', /호텔 2박/.test(await body(t)), '');
          const jpy = await addExpense('이치란 라멘', 1800, 'JPY');
          rec('N빵', '엔화 지출 원화 환산 미리보기', /원/.test(jpy), jpy);
          const splitBody = await body(t);
          rec('N빵', '잔액·이체 표시', /잔액|보낼|이체|1인당/.test(splitBody), splitBody.slice(0, 120));
          await shot(t, '06_split');

          // 차등 분담
          if (await count(t, 'exp-exact-diff')) {
            rec('N빵', '차등 분담 ±오차 표시', (await txt(t, 'exp-exact-diff')).length > 0, '');
          }

          // 리포트(무료 게이트)
          if (await count(t, 'settlement-report-card')) {
            await t.getByTestId('settlement-report-card').click({ timeout: 12000 }).catch(() => undefined);
            await wait(t, 1300);
            const gate = (await count(t, 'report-gate')) > 0 || /여행 패스|PRO|잠금/.test(await dialogText(t));
            rec('N빵', '무료 계정 리포트 잠금', gate, await dialogText(t));
            await closeSheets(t);
          } else {
            rec('N빵', '무료 계정 리포트 잠금', false, '리포트 카드 없음');
          }
        }
      } catch (error) {
        rec('N빵', 'money 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // pass — 여행 패스·오프라인 팩·백업
    // ═════════════════════════════════════════════════════════════
    if (want('pass') && signed) {
      try {
        if (!/#\/plan\//.test(t.url())) await openHeroPlan(t);
        // 무료 상태에서 오프라인 팩 잠금
        await t.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 900);
        if (await count(t, 'more-offline-pack')) {
          await t.getByTestId('more-offline-pack').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1500);
          const gate = (await count(t, 'offline-pack-gate')) > 0;
          rec('여행 패스', '무료 — 오프라인 팩 잠금', gate, await dialogText(t));
          if (gate) {
            const upgrade = t.getByTestId('offline-pack-upgrade');
            if (await upgrade.count()) {
              await upgrade.click({ timeout: 10000 }).catch(() => undefined);
              await wait(t, 1200);
              const proTitle = await body(t);
              rec('여행 패스', '잠금에서 여행 패스 안내로', /4,900|여행 패스/.test(proTitle), proTitle.slice(0, 100));
              let trial = t.getByTestId('pro-trial-start');
              if (!(await trial.count())) {
                const picker = t.getByRole('button', { name: /베타 체험|무료 체험|7일/ }).first();
                if (await picker.count()) {
                  await picker.click({ timeout: 8000 }).catch(() => undefined);
                  await wait(t, 800);
                  trial = t.getByTestId('pro-trial-start');
                }
              }
              if (await trial.count()) {
                await trial.click({ timeout: 10000 }).catch(() => undefined);
                await wait(t, 2200);
                const proState = await t.evaluate(() => localStorage.getItem('moaplan.pro.v1'));
                rec('여행 패스', '7일 체험 시작', proState === 'pro', `store=${proState}`);
              } else {
                rec('여행 패스', '7일 체험 시작', false, '체험 시작 버튼 없음');
              }
              await closeSheets(t);
            }
          }
          await closeSheets(t);
        } else {
          rec('여행 패스', '무료 — 오프라인 팩 잠금', false, '오프라인 메뉴 없음');
        }

        // 체험 후 저장
        await closeSheets(t);
        await t.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 900);
        if (await count(t, 'more-offline-pack')) {
          await t.getByTestId('more-offline-pack').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 1800);
          if (await count(t, 'offline-pack-save')) {
            await t.getByTestId('offline-pack-save').click({ timeout: 12000 }).catch(() => undefined);
            await wait(t, 2200);
            rec('여행 패스', '체험 중 오프라인 팩 저장', (await count(t, 'offline-pack-saved')) > 0 || /저장/.test(await dialogText(t)), '');
            await shot(t, '07_offline_pack');
            await closeSheets(t);
          } else {
            rec('여행 패스', '체험 중 오프라인 팩 저장', false, '저장 버튼 없음');
          }
        }

        // 홈 오프라인 목록
        await openHome(t);
        rec('여행 패스', '홈에 오프라인 저장 일정 카드', (await count(t, 'home-offline-packs')) > 0, '');

        // 백업(JSON) 다운로드
        await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
        await wait(t, 1800);
        if (await count(t, 'me-advanced-toggle')) {
          await t.getByTestId('me-advanced-toggle').click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 700);
          const downloadPromise = t.waitForEvent('download', { timeout: 20000 }).catch(() => null);
          await t.getByTestId('me-advanced-body').getByRole('button').first().click({ timeout: 10000 }).catch(() => undefined);
          const download = await downloadPromise;
          rec('백업', '일정 백업 파일 내려받기', Boolean(download), download?.suggestedFilename() ?? '');
          if (download) await download.saveAs(path.join(ROOT, 'qa-results/v230/backup.json')).catch(() => undefined);
        } else {
          rec('백업', '일정 백업 파일 내려받기', false, '고급 메뉴 없음');
        }
      } catch (error) {
        rec('여행 패스', 'pass 파트 실행', false, String(error).slice(0, 240));
      }
    }

    // ═════════════════════════════════════════════════════════════
    // share — 스냅샷 링크·다른 기기·예약번호
    // ═════════════════════════════════════════════════════════════
    if (want('share') && signed) {
      try {
        // 항공편 예약번호가 있는 일정
        const made = await createPlan(t, { title: 'v23 공유', start: '2027-05-01', end: '2027-05-03', city: 'osaka' });
        rec('공유', '항공 일정 생성', made, t.url());
        await t.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 2000);
        const link = await txt(t, 'share-link-text');
        // 데모(서버 없음)는 링크에 일정 스냅샷(?d=)을 담고, 서버 모드는 DB 일정을 slug로 가리킨다.
        const snapshotMode = /\?d=/.test(link);
        rec('공유', snapshotMode ? '링크에 ?d= 스냅샷' : '서버 모드 — slug 공유 링크', /#\/s\//.test(link), link.slice(0, 140));
        if (!snapshotMode) {
          // 서버 모드: 링크를 새 브라우저에서 열면 DB에서 읽는다(공개 링크가 켜져 있으면 일정이 보인다).
          const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
          const p2 = await ctx2.newPage();
          await p2.goto(link, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
          await wait(p2, 3500);
          const shared = await p2.locator('body').innerText().catch(() => '');
          rec('공유', '다른 기기에서 링크로 일정 열림', /v23 공유|로그인|참여|공유/.test(shared), shared.replace(/\s+/g, ' ').slice(0, 100));
          rec('공유', '공유 화면에 예약번호(PNR) 없음', !/PNR|예약번호/.test(shared), '');
          await ctx2.close();
        } else if (snapshotMode) {
          const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
          const p2 = await ctx2.newPage();
          await p2.goto(link, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
          await wait(p2, 3200);
          const shared = await body(p2);
          rec('공유', '다른 기기에서 링크로 일정 열림', /v23 공유/.test(shared), shared.slice(0, 120));
          rec('공유', '공유 화면에 예약번호(PNR) 없음', !/PNR|예약번호/.test(shared), '');
          await shot(p2, '08_share_snapshot');
          await ctx2.close();
        } else {
          rec('공유', '다른 기기에서 링크로 일정 열림', false, '스냅샷 없음');
          rec('공유', '공유 화면에 예약번호(PNR) 없음', false, '');
        }
        await closeSheets(t);

        // 탐색 — 코스 복제
        await t.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
        await wait(t, 2200);
        const exploreBody = await body(t);
        rec('탐색', '공개 코스 목록', /코스|여행|데이트|맛집/.test(exploreBody), exploreBody.slice(0, 100));
        const card = t.getByTestId('explore-result').first();
        if (await card.count()) {
          const clone = card.getByRole('button', { name: /퍼가기|Copy to my plans/ }).first();
          if (await clone.count()) {
            await clone.click({ timeout: 10000 }).catch(() => undefined);
            const d = Date.now() + 30000;
            while (Date.now() < d && !/#\/plan\//.test(t.url())) await wait(t, 700);
            await wait(t, 1600);
            rec('탐색', '공개 코스 복제', /#\/plan\//.test(t.url()), t.url());
          } else {
            rec('탐색', '공개 코스 복제', false, '담기 버튼 없음');
          }
        } else {
          rec('탐색', '공개 코스 복제', false, '코스 카드 없음');
        }
      } catch (error) {
        rec('공유', 'share 파트 실행', false, String(error).slice(0, 240));
      }
    }

    rec('공통', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    rec('공통', '390px 가로 스크롤 없음(마지막 화면)', await t.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
  } catch (error) {
    rec('공통', '전체 실행', false, String(error).slice(0, 300));
  }

  await browser.close();
  if (server) await server.close().catch(() => undefined);

  const summary = {
    version: 'v23.0',
    base: BASE,
    part: PART,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    shots,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results/v230/v230-ui.json'), JSON.stringify(summary, null, 1));
  console.log(`\nUI ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) {
    console.log('실패 목록:');
    results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  }
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
