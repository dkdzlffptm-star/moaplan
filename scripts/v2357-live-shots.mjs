/**
 * v23.57 라이브 대표 화면 — 390×844, Vercel 기준.
 *   npm run v2357-live-shots
 * 결과: qa-results/v2357-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ⓪ 홈 · ① 일정 헤더(빈 일정) — 헤더 말풍선이 떠 있는 동안 빈 화면 한 줄(live-hint-empty)이 겹치지 않는다
 *   ② 지도 — 실제 지도(data-map-active)와 전환 탭이 일치(폴백이면 '기본 지도' 활성 + '대체') · 구글맵 데모 키 회복 여부 실측
 *   ③ 0건 '기다리지 않기' → '기타 입력 방식' 메뉴가 그 자리에서 펼쳐진다
 *   ④ 페이월 5행 상세표를 펼친 실제 화면(고정 CTA에 가리지 않음)
 *   ⑤ 마이 버전(v23.57) · ⑥ pageerror 0 · ⑦ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2357-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;
const LABEL = `${VERSION} (v23.57)`;
const envText = readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const SUPABASE_ANON = process.env.MOA_ANON ?? env('VITE_SUPABASE_ANON_KEY');

const results = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`);
};
const shots = [];
const errors = [];
const consoleErrors = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan:tour:optout': '1',
      'moaplan.profile.skip': '1',
      'moaplan.lang.v1': 'ko',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.guide.v1': 'done',
    }))
      localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
p.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = String(m.text() ?? '');
  if (/Maps Demo Key|map.*quota|Google Maps JavaScript API error|RefererNotAllowed/i.test(t)) consoleErrors.push(t.slice(0, 160));
});
const shot = async (name, page = p) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(320);
  const file = path.join(OUT, `${name}_390x844.png`);
  await page.screenshot({ path: file });
  shots.push(file);
};
const readToken = () =>
  p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (found) return found;
      } catch { /* ignore */ }
    }
    return null;
  });
const closeOverlays = async () => {
  for (const label of ['나중에', '닫기', '건너뛰기']) {
    const btn = p.getByRole('button', { name: label, exact: true }).first();
    if (await btn.count()) {
      await btn.click({ timeout: 2500 }).catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }
};
const handleNickname = async () => {
  if (!(await p.getByTestId('nickname-name').count())) return;
  await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
  await p.getByTestId('nickname-save').click().catch(() => undefined);
  await p.waitForTimeout(2200);
};

let token = null;
let cleanup = null;
const mapRead = () =>
  p.evaluate(() => {
    const sw = document.querySelector('[data-testid="map-provider-switch"]');
    const host = document.querySelector('[data-map-scope][data-map-active]');
    const fb = document.querySelector('[data-testid="map-route-fallback-notice"], [data-testid="map-picker-fallback-notice"]');
    return {
      mapActive: host?.getAttribute('data-map-active') ?? '',
      drawn: sw?.getAttribute('data-map-drawn') ?? null,
      substituted: sw?.getAttribute('data-map-substituted') ?? null,
      tabs: sw
        ? [...sw.querySelectorAll('button')].map((b) => ({
            label: (b.textContent ?? '').replace(/\s+/g, ' ').trim(),
            pressed: b.getAttribute('aria-pressed'),
            state: b.getAttribute('data-map-tab-state'),
          }))
        : [],
      fallback: (fb?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      why: (document.querySelector('[data-testid="map-route-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      notice: document.querySelector('[data-testid="map-route-fallback-notice"]') ? 'map-route-fallback-notice' : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });

try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  if (await p.getByText('로그인 없이 둘러보기').count()) {
    await p.getByText('로그인 없이 둘러보기').first().click().catch(() => undefined);
    await p.waitForTimeout(6500);
  }
  await handleNickname();
  await closeOverlays();
  token = await readToken();
  for (let i = 0; i < 30; i += 1) {
    const state = await p.evaluate(() => ({
      cards: document.querySelectorAll('[data-testid="plan-card"]').length,
      loading: /일정을 불러오는 중/.test(document.body.innerText),
    }));
    if (state.cards > 0 && !state.loading) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(700);
  rec('⓪ 실서버 게스트 시작', Boolean(token), `token=${Boolean(token)} · ${p.url().replace(BASE, '')}`);
  await shot('00-home');

  /* 오사카 일정 만들기 (빈 일정 → 말풍선/빈 화면 안내 중복 확인) */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1600);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1400);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1100);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    await handleNickname();
    await closeOverlays();
  }
  const destNow = await p.getByTestId('plan-destination-open').innerText().catch(() => '');
  rec('⓪ 오사카 목적지 일정 생성', p.url().includes('/plan/') && /오사카/.test(destNow), `${p.url().replace(BASE, '')} · dest=${destNow.trim()}`);
  await p.locator('[data-testid="plan-destination-open"]').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => undefined);
  await p.waitForTimeout(1100);

  /* ① 빈 일정 — 말풍선과 빈 화면 한 줄이 겹치지 않는다 */
  const empty1 = await p.evaluate(() => ({
    bubble: document.querySelectorAll('[data-testid="live-hint"]').length,
    empty: document.querySelectorAll('[data-testid="live-hint-empty"]').length,
    emptyText: (document.querySelector('[data-testid="live-hint-empty"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    body: (document.body.innerText ?? '').replace(/\s+/g, ' '),
    scrollW: document.documentElement.scrollWidth,
  }));
  rec(
    '① 빈 일정 — 말풍선이 떠 있는 동안 같은 안내(위치 공유)를 두 번 그리지 않는다',
    empty1.bubble === 1 && empty1.empty === 0 && !/위치 공유'를 켜면 일행과/.test(empty1.body),
    `말풍선=${empty1.bubble} 빈화면한줄=${empty1.empty}`,
  );
  await shot('01-plan-header');
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const empty2 = await p.evaluate(() => ({
    bubble: document.querySelectorAll('[data-testid="live-hint"]').length,
    empty: document.querySelectorAll('[data-testid="live-hint-empty"]').length,
    emptyText: (document.querySelector('[data-testid="live-hint-empty"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  }));
  rec(
    "① 말풍선을 닫으면 빈 화면 안내가 다시 보인다('위치 공유' 낱말)",
    empty2.bubble === 0 && empty2.empty === 1 && /'위치 공유'를 켜면/.test(empty2.emptyText),
    `말풍선=${empty2.bubble} 빈화면한줄=${empty2.empty} · "${empty2.emptyText.slice(0, 40)}"`,
  );
  await shot('02-empty-after-close');

  /* 장소 하나 담기 — 지도·검색 화면용 */
  const openPlace = async () => {
    if (await p.getByTestId('place-search-context').count()) return true;
    const add = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
    if (await add.count()) {
      await add.scrollIntoViewIfNeeded().catch(() => undefined);
      await add.click({ timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(1500);
    }
    return (await p.getByTestId('place-search-context').count()) > 0;
  };
  let opened = await openPlace();
  rec('② 장소 검색 시트 열림', opened, `open=${opened}`);
  if (opened) {
    await p.locator('input.input').first().fill('이치란').catch(() => undefined);
    let rows = 0;
    for (let i = 0; i < 60; i += 1) {
      await p.waitForTimeout(400);
      rows = await p.locator('[data-testid="place-remote-result"]').count();
      if (rows > 0) break;
    }
    let added = false;
    if (rows > 0) {
      await p.locator('[data-testid="place-remote-result"]').first().click({ timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(1300);
      if (await p.getByTestId('place-save').count()) {
        await p.getByTestId('place-save').click({ timeout: 5000 }).catch(() => undefined);
        await p.waitForTimeout(2400);
        added = true;
      }
    }
    rec('② 장소 하나 담기(지도 화면용)', added, `rows=${rows} added=${added}`);
    await closeOverlays();
    await p.waitForTimeout(700);

    /* ③ 지도 — 실제 지도와 전환 탭이 일치 · 구글맵 데모 키 회복 여부 */
    const openMap = p.locator('[aria-label="지도 열기"]').first();
    if (await openMap.count()) {
      await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
      await openMap.click().catch(() => undefined);
      await p.waitForTimeout(2800);
    }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-provider-switch').count()) break;
      await p.waitForTimeout(600);
    }
    const map0 = await mapRead();
    rec(
      '③ 지도 — 실제 지도(data-map-active)를 사실대로 기록',
      ['google', 'kakao', 'basic'].includes(map0.mapActive),
      `active="${map0.mapActive}" drawn="${map0.drawn}" substituted="${map0.substituted}"`,
    );
    /* 해외 일정은 설계상 전환 탭을 그리지 않는다(구글맵 자동 고정) — 이유는 자동 안내 배지가 말한다. */
    const autoNotice = await p.evaluate(() => ({
      text: (document.querySelector('[data-testid="map-auto-notice"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      auto: document.querySelector('[data-testid="map-auto-notice"]')?.getAttribute('data-map-auto') ?? '',
    }));
    rec(
      '③ 해외 일정 — 전환 탭 없이 자동 고정(설계) · 자동 안내 배지가 실제 지도를 말한다',
      map0.tabs.length === 0 && autoNotice.text.length > 0 && (autoNotice.auto !== 'google' || map0.mapActive === 'google'),
      `tabs=${map0.tabs.length} active="${map0.mapActive}" 자동배지="${autoNotice.text}"(${autoNotice.auto})`,
    );
    rec('③ 지도 화면 가로 넘침 0', map0.scrollW <= 390, `scrollWidth ${map0.scrollW}`);
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    await shot('03-map-overseas');

    /* ④ 0건 '기다리지 않기' → '기타 입력 방식' 메뉴 자동 펼침 */
    opened = await openPlace();
    if (!opened) {
      const add = p.getByTestId('timeline-add-first').first();
      if (await add.count()) {
        await add.click().catch(() => undefined);
        await p.waitForTimeout(1500);
        opened = (await p.getByTestId('place-search-context').count()) > 0;
      }
    }
    let skipSeen = null;
    if (opened) {
      for (const q of ['쿠라스시', '오사카 라멘', '우메다 라멘']) {
        await p.locator('input.input').first().fill(q).catch(() => undefined);
        for (let i = 0; i < 90; i += 1) {
          await p.waitForTimeout(250);
          const st = await p.evaluate(() => {
            const el = document.querySelector('[data-testid="place-name-resolving"]');
            return { resolving: Boolean(el), rows: document.querySelectorAll('[data-testid="place-remote-result"]').length };
          });
          if (st.resolving) {
            skipSeen = q;
            break;
          }
          if (st.rows > 0) break;
        }
        if (skipSeen) break;
      }
      if (skipSeen) {
        await shot('05-name-resolving');
        await p.getByTestId('place-name-wait-skip').click().catch(() => undefined);
        await p.waitForTimeout(900);
        const afterSkip = await p.evaluate(() => ({
          resolving: document.querySelectorAll('[data-testid="place-name-resolving"]').length,
          menu: document.querySelectorAll('[data-testid="place-more-input-menu"]').length,
          toggleExpanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
          menuText: (document.querySelector('[data-testid="place-more-input-menu"]')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
          menuVisible: (() => {
            const el = document.querySelector('[data-testid="place-more-input-menu"]');
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return r.height > 20 && r.top < window.innerHeight && r.bottom > 0;
          })(),
          placeSearching: document.querySelectorAll('[data-testid="place-searching"]').length,
          scrollW: document.documentElement.scrollWidth,
        }));
        rec(
          "④ '기다리지 않기'를 누르면 카드가 사라지고 '기타 입력 방식' 메뉴가 그 자리에서 펼쳐진다",
          afterSkip.resolving === 0 && afterSkip.menu === 1 && afterSkip.toggleExpanded === 'true' && afterSkip.menuVisible,
          `resolving=${afterSkip.resolving} menu=${afterSkip.menu} expanded=${afterSkip.toggleExpanded} visible=${afterSkip.menuVisible}`,
        );
        rec(
          '④ 펼쳐진 메뉴에 대안 4가지가 줄로 보인다(구글맵·지도 링크·직접 입력·지도 앱)',
          /구글맵에서/.test(afterSkip.menuText) && /지도 링크로 추가/.test(afterSkip.menuText) && /내 장소로 직접 입력/.test(afterSkip.menuText) && /지도 앱에서 찾기/.test(afterSkip.menuText),
          afterSkip.menuText.slice(0, 100),
        );
        rec("④ '찾는 중' 상자가 다시 튀지 않고 가로 넘침 0", afterSkip.placeSearching === 0 && afterSkip.scrollW <= 390, `searching=${afterSkip.placeSearching} scrollW=${afterSkip.scrollW}`);
        await p.evaluate(() => document.querySelector('[data-testid="place-more-input-menu"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
        await p.waitForTimeout(400);
        await shot('06-name-skipped-menu');
      } else {
        rec("④ 0건 '기다리지 않기' → 메뉴 자동 펼침", false, '이름 변환 대기 카드를 관찰하지 못함(무료 소스가 먼저 찾음)');
      }
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(600);
  }

  /* ③b 국내 일정 — 전환 탭 ↔ 실제 지도 일치 · 구글맵 데모 키 회복 실측 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const startDomestic = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startDomestic.count()) {
    await startDomestic.first().click().catch(() => undefined);
    await p.waitForTimeout(1600);
    if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-dest-skip-domestic').count()) {
      await p.getByTestId('newplan-dest-skip-domestic').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    await handleNickname();
    await closeOverlays();
  }
  const domDest = await p.getByTestId('plan-destination-open').innerText().catch(() => '');
  rec('③b 국내 일정 생성(전환 탭 확인용)', p.url().includes('/plan/'), `${p.url().replace(BASE, '')} · dest="${domDest.trim()}"`);
  /* 빈 일정에는 동선 지도 카드가 없다 → 장소 하나를 담아 지도를 띄운다. */
  if (await openPlace()) {
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    let domRows = 0;
    for (let i = 0; i < 60; i += 1) {
      await p.waitForTimeout(400);
      domRows = await p.locator('[data-testid="place-remote-result"]').count();
      if (domRows > 0) break;
    }
    if (domRows > 0) {
      await p.locator('[data-testid="place-remote-result"]').first().click({ timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(1200);
      if (await p.getByTestId('place-save').count()) {
        await p.getByTestId('place-save').click({ timeout: 5000 }).catch(() => undefined);
        await p.waitForTimeout(2400);
      }
    }
    rec('③b 국내 장소 담기(지도 카드 띄우기)', domRows > 0, `rows=${domRows}`);
    await closeOverlays();
    /* 시트 닫힘 전환·'장소를 담았어요' 토스트(최대 5.2초)가 끝난 뒤에 찍는다. */
    for (let i = 0; i < 14; i += 1) {
      const toastUp = await p.evaluate(() => Boolean(document.querySelector('[role="status"] [class*="bg-ink"], .fixed.bottom-4')));
      if (!toastUp && i > 3) break;
      await p.waitForTimeout(600);
    }
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-provider-switch').count()) break;
    const openMap2 = p.locator('[aria-label="지도 열기"]').first();
    if (await openMap2.count()) {
      await openMap2.scrollIntoViewIfNeeded().catch(() => undefined);
      await openMap2.click().catch(() => undefined);
      await p.waitForTimeout(1200);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(1600);
  const dom = await mapRead();
  const domBasic = dom.tabs.find((t) => t.label === '기본 지도');
  const domGoogle = dom.tabs.find((t) => t.label?.startsWith('구글맵'));
  rec(
    '③b 국내 지도 — 탭 3개 · 실제 지도(data-map-active)를 사실대로 기록',
    dom.tabs.length === 3 && ['google', 'kakao', 'basic'].includes(dom.mapActive),
    `active="${dom.mapActive}" drawn="${dom.drawn}" substituted="${dom.substituted}" · ${dom.tabs.map((t) => `${t.label}[${t.state}]`).join(' · ')}`,
  );
  if (dom.mapActive === 'basic' && dom.substituted === '1') {
    rec(
      "③b 폴백 — 활성 탭이 '기본 지도'이고 고른 지도(구글맵)에는 '대체' 표시(구글맵 파란 활성 잔존 0)",
      domBasic?.pressed === 'true' && domGoogle?.state === 'fallback' && /대체/.test(domGoogle?.label ?? ''),
      `기본=${domBasic?.pressed}/${domBasic?.state} 구글=${domGoogle?.label}/${domGoogle?.state}`,
    );
    rec('③b 폴백 이유·한계 줄이 함께 남는다', /구글맵이 지금 안 떠서예요/.test(dom.why), `why="${dom.why.slice(0, 60)}"`);
  } else if (dom.mapActive === 'google') {
    rec('③b 구글맵 실화면 — 탭도 구글맵 활성(폴백 아님)', domGoogle?.pressed === 'true' && dom.substituted === '0', `구글=${domGoogle?.label}/${domGoogle?.state}`);
  }
  rec('③b 국내 지도 가로 넘침 0', dom.scrollW <= 390, `scrollWidth ${dom.scrollW}`);
  /* 지도 카드만 잘라 찍는다 — 스크롤된 다른 줄의 잔상 없이 탭 상태가 한눈에 보이게. */
  await p.evaluate(() => document.querySelector('[data-testid="map-provider-switch"]')?.closest('.card')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(1100);
  await shot('04-map-tab-match');
  try {
    const cardBox = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="map-provider-switch"]')?.closest('.card');
      if (!card) return null;
      const r = card.getBoundingClientRect();
      const top = Math.max(0, Math.round(r.top));
      return { x: Math.max(0, Math.round(r.left)), y: top, width: Math.round(r.width), height: Math.max(80, Math.min(Math.round(r.bottom), window.innerHeight) - top) };
    });
    if (cardBox) {
      const file = path.join(OUT, '04b-map-card_390x844.png');
      await p.screenshot({ path: file, clip: cardBox });
      shots.push(file);
    }
  } catch { /* 잘라 찍기 실패해도 전체 화면은 남는다 */ }

  /* 구글맵 데모 키 회복 여부 — 탭을 눌러 실제로 그려지는지 */
  if (await p.getByTestId('map-provider-google').count()) {
    await p.getByTestId('map-provider-google').click().catch(() => undefined);
    let recovered = null;
    for (let i = 0; i < 20; i += 1) {
      await p.waitForTimeout(700);
      const now = await mapRead();
      recovered = now;
      if (now.mapActive === 'google') break;
    }
    if (recovered?.mapActive === 'google') {
      await p.waitForTimeout(900);
      await p.evaluate(() => document.querySelector('[data-testid="map-provider-switch"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await shot('05-google-map');
      rec('③b 구글맵 데모 키 회복 — 실화면 촬영 · 탭도 구글맵 활성', recovered.substituted === '0' && recovered.drawn === 'google', `active=google drawn=${recovered.drawn}`);
    } else {
      rec(
        '③b 구글맵 데모 키 미회복 — OSM 폴백 유지 · 탭 일치 상태 그대로',
        recovered?.mapActive === 'basic' && recovered?.drawn === 'basic' && recovered?.substituted === '1',
        `active="${recovered?.mapActive}" substituted="${recovered?.substituted}" · 콘솔 ${consoleErrors.slice(0, 1).join('').slice(0, 90) || '오류 없음'}`,
      );
    }
  }

  /* ⑤ 페이월 5행 상세표 펼침 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const proChip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await proChip.count()) {
    await proChip.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  if (await p.getByTestId('pro-compare-summary').count()) {
    await p.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const pay = await p.evaluate(() => {
    const det = document.querySelector('[data-testid="pro-compare-toggle"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const footer = det?.closest('[role="dialog"]')?.querySelector('.sticky') ?? null;
    const footerBox = box(footer);
    const rows = det ? [...det.querySelectorAll('.grid')].slice(1) : [];
    return {
      open: det?.hasAttribute('open') ?? null,
      footer: footerBox,
      rows: rows.map((g) => {
        const r = g.getBoundingClientRect();
        return {
          covered: footerBox ? r.bottom > footerBox.top + 1 && r.top < footerBox.bottom : false,
          text: (g.textContent ?? '').replace(/\s+/g, ' ').trim(),
        };
      }),
      glance: (document.querySelector('[data-testid="pro-compare-glance"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      baseline: (document.querySelector('[data-testid="pro-free-baseline"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '⑤ 라이브 페이월 — 5행 상세표가 펼쳐지고 어느 행도 고정 CTA에 가리지 않는다',
    pay.open === true && pay.rows.length === 5 && pay.rows.every((r) => !r.covered),
    `open=${pay.open} 행=${pay.rows.length} 가림=${pay.rows.map((r) => (r.covered ? 'Y' : 'n')).join('')} CTA위=${pay.footer?.top}`,
  );
  rec(
    '⑤ 한눈에 3행(무료 2회·3장 / 출시 후 유료·30일·최대 10명) + 기준 줄(3,900원) 유지 · 넘침 0',
    /2회/.test(pay.glance) && /3장/.test(pay.glance) && /출시 후 유료 · 30일 · 최대 10명/.test(pay.glance) && /3,900원/.test(pay.baseline) && pay.scrollW <= 390,
    `${pay.glance.slice(0, 90)} · 넘침=${pay.scrollW}`,
  );
  const det = p.getByTestId('pro-compare-toggle');
  if (await det.count()) await det.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot('07-paywall-5row');
  const dlgClose = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await dlgClose.count()) await dlgClose.click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes('v23.57') && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑥ 마이 버전 표기(라이브 번들)', bodyText.includes(LABEL), bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '없음');
  await shot('08-me-version');

  /* ⑦ pageerror */
  rec('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && SUPABASE_URL && SUPABASE_ANON) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑧ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑧ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(
    path.join(OUT, 'shots.json'),
    JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, consoleErrors: consoleErrors.slice(0, 6), cleanup }, null, 1),
  );
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.57 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
