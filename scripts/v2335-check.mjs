/**
 * v23.35 데모(390×844) 화면 검증 — 해외 지도 문구·UX 마감(옵션 A)
 *
 *   ① 해외 일정 자동 전환 배지: 기본 지도일 때 '보는 중 + 핀·동선·길찾기 그대로' 톤,
 *      aria-label 에 같은 뜻이 있고, 배지가 잘리거나 지도 조작 버튼과 겹치지 않는다
 *   ② 동선 지도 하단 한 줄: 해외 기본 지도에서 '핀 위치 기준'(개발 설명) 대신 안내 문구
 *   ③ ⋯ 메뉴 aria-label 이 실제 메뉴 항목만 읽는다(이동·공항 카드에 '대안' 없음)
 *   ④ 해외 '길 찾기'는 버튼 이름·툴팁·토스트가 구글맵으로 열린다는 사실을 말한다
 *   ⑤ 해외 장소 검색 결과: 출처 배지가 Photon/Wikidata/OSM 같은 약어가 아니라 '현지 지도'
 *   ⑥ 390px 가로 넘침 없음 · 타임라인/지도/검색/길찾기 화면의 터치 타깃 32px 이상
 *
 *   node scripts/v2335-check.mjs
 * 결과: qa-results/v2335/probe.json · 스크린샷 qa-results/v2335/*.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2335');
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

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 900) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${String(detail ?? '').slice(0, 300)}`);
};

const launch = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
const browser = await chromium.launch(launch);

/** 해외 일정을 열고, 구글맵 스크립트를 막아 '기본 지도 폴백'을 실제로 만든다. */
async function openOsaka({ blockGoogle }) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.profile.skip', '1');
    } catch {
      /* ignore */
    }
  });
  if (blockGoogle) {
    // 구글맵 스크립트·타일 요청만 끊는다 — 일정·타일 지도(OSM)는 그대로 둔다.
    await context.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  }
  const page = await context.newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await wait(900);
  await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(1600);
  /* 샘플 코스('…먹방 & 감성 여행')를 고른다 — 같은 이름으로 시작하는 AI 코스가 홈에 있을 수 있고,
     공항(이동) 카드가 들어 있는 것은 샘플 쪽이다. */
  const sample = page.getByText(/오사카 2박 3일 먹방 &/).first();
  if (await sample.count()) await sample.click({ timeout: 20000 }).catch(() => undefined);
  else await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(2200);
  return { context, page, wait };
}

/* ------------------------------------------------------------------ *
 * A. 폴백을 강제한 화면 (구글맵 스크립트 차단)
 * ------------------------------------------------------------------ */
{
  const { context, page, wait } = await openOsaka({ blockGoogle: true });
  await wait(900);
  await page.screenshot({ path: path.join(OUT, '01-overseas-fallback.png') });

  const badge = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="map-auto-notice"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const lock = document.querySelector('[data-testid="map-drag-toggle"]');
    const lockRect = lock?.getBoundingClientRect();
    return {
      text: (el.textContent ?? '').trim(),
      aria: el.getAttribute('aria-label') ?? '',
      auto: el.getAttribute('data-map-auto'),
      w: Math.round(r.width),
      h: Math.round(r.height),
      right: Math.round(r.right),
      lockLeft: lockRect ? Math.round(lockRect.left) : null,
      truncated: el.scrollWidth > el.clientWidth + 1,
    };
  });
  record(
    'M1 해외 기본 지도 배지가 "보는 중" 톤이다',
    Boolean(badge) && badge.auto === 'basic' && /기본 지도로 보는 중/.test(badge.text),
    JSON.stringify(badge),
  );
  record(
    'M2 배지 aria-label 이 핀·동선 유지와 구글맵 길찾기를 알린다',
    Boolean(badge) && /핀과 동선/.test(badge.aria) && /그대로/.test(badge.aria) && /구글맵/.test(badge.aria),
    badge?.aria ?? 'none',
  );
  record(
    'M3 배지가 잘리지 않고 지도 조작 버튼과 겹치지 않는다',
    Boolean(badge) && !badge.truncated && badge.lockLeft !== null && badge.right <= badge.lockLeft,
    JSON.stringify({ truncated: badge?.truncated, right: badge?.right, lockLeft: badge?.lockLeft }),
  );

  /* v23.73 ① 계약 갱신 — 기본 안내 줄은 접이식 메타 아코디언 안으로. 펼쳐서 하단 안내문을 읽는다. */
  if (await page.getByTestId('map-meta-toggle').count()) {
    await page.getByTestId('map-meta-toggle').first().click({ force: true }).catch(() => undefined);
    await wait(450);
  }
  const note = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="map-note"]');
    return el ? el.innerText.replace(/\s+/g, ' ').trim() : null;
  });
  /* v23.37: '핀·동선은 그대로'는 지도 위 배지가 말한다 — 하단에서 되풀이하지 않는 것이 정상이다
     (한 화면에 폴백 문구가 세 번 나온다는 외부 평가 지적). 하단은 핀 읽는 법만 남는다. */
  record(
    'M4 동선 지도 하단이 "핀 위치 기준"(개발 설명)·폴백 반복 없이 안내 문구다',
    Boolean(note) && !/핀 위치 기준/.test(note) && !/기본 지도에서도 핀·동선/.test(note) && /번호 핀을 누르면/.test(note),
    note ?? 'none',
  );
  record(
    'M5 390px 가로 넘침 없음(해외 타임라인·동선 지도)',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`),
  );

  /* 지도 위 조작 버튼(이동 잠금·확대/축소·추가) 터치 타깃 */
  const mapTargets = await page.evaluate(() => {
    const ids = ['map-drag-toggle', 'map-add-place', 'map-zoom-in', 'map-zoom-out'];
    return ids.map((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return { id, missing: true };
      const r = el.getBoundingClientRect();
      return { id, w: Math.round(r.width), h: Math.round(r.height) };
    });
  });
  const smallMapTargets = mapTargets.filter((t) => !t.missing && (t.w < 32 || t.h < 32));
  record(
    'M6 지도 조작 버튼 터치 타깃 32px 이상',
    smallMapTargets.length === 0,
    JSON.stringify(mapTargets),
  );
  await context.close();
}

/* ------------------------------------------------------------------ *
 * B. 해외 일정 — 카드·⋯ 메뉴·길 찾기·장소 검색
 * ------------------------------------------------------------------ */
{
  const { context, page, wait } = await openOsaka({ blockGoogle: false });
  await wait(900);
  await page.screenshot({ path: path.join(OUT, '02-overseas-timeline.png') });

  /* ③ ⋯ 버튼 이름 = 실제 메뉴 항목 */
  /* 공항 카드는 Day 1에 없을 수 있다 — Day 탭을 돌며 카드 목록을 모은다(
     '전체' 탭은 홈의 '전체 3개' 같은 다른 버튼과 이름이 겹쳐 쓰지 않는다). */
  const collectCards = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-item-id]')].map((card) => ({
        title: (card.querySelector('h4')?.textContent ?? '').trim(),
        moreAria: card.querySelector('[data-testid="item-more"]')?.getAttribute('aria-label') ?? '',
        moreTitle: card.querySelector('[data-testid="item-more"]')?.getAttribute('title') ?? '',
        dirAria: card.querySelector('[data-testid="item-directions"]')?.getAttribute('aria-label') ?? '',
        dirTitle: card.querySelector('[data-testid="item-directions"]')?.getAttribute('title') ?? '',
        heights: ['item-more', 'item-map-open', 'item-directions']
          .map((id) => card.querySelector(`[data-testid="${id}"]`))
          .filter(Boolean)
          .map((b) => Math.round(b.getBoundingClientRect().height)),
      })),
    );
  let moreLabels = await collectCards();
  if (!moreLabels.some((c) => /공항/.test(c.title))) {
    for (const day of ['Day 2', 'Day 3']) {
      const tab = page.getByRole('button', { name: new RegExp(`^${day}\\b`) }).first();
      if (!(await tab.count())) continue;
      await tab.click().catch(() => undefined);
      await wait(1500);
      const rows = await collectCards();
      if (rows.some((c) => /공항/.test(c.title))) {
        moreLabels = rows;
        break;
      }
    }
  }
  const airport = moreLabels.find((c) => /공항/.test(c.title));
  const normal = moreLabels.find((c) => /호텔|도톤보리|우메다|구로몬/.test(c.title));
  record(
    'C1 이동·공항 카드 ⋯ 이름은 짧고, 툴팁 목록에도 "대안"이 없다',
    Boolean(airport) && /더보기$/.test(airport.moreAria.trim()) && !/대안/.test(airport.moreTitle) && /코멘트/.test(airport.moreTitle),
    JSON.stringify(airport),
  );
  record(
    'C2 일반 장소 카드 툴팁에는 대안·다른 날이 그대로 있다',
    Boolean(normal) && /대안/.test(normal.moreTitle) && /다른 날/.test(normal.moreTitle) && !/[()]/.test(normal.moreAria),
    JSON.stringify(normal),
  );
  record(
    'C3 카드 액션 터치 타깃 32px 이상',
    moreLabels.length > 0 && moreLabels.every((c) => c.heights.every((h) => h >= 32)),
    JSON.stringify(moreLabels.map((c) => c.heights)),
  );
  record(
    'C4 해외 카드 "길 찾기"가 구글맵으로 열린다고 알린다(aria·tooltip)',
    Boolean(normal) && /구글맵/.test(normal.dirAria) && /구글맵/.test(normal.dirTitle),
    JSON.stringify({ aria: normal?.dirAria, title: normal?.dirTitle }),
  );

  /* ⋯ 메뉴 실제 항목과 이름이 일치하는지 — 공항 카드를 펼쳐 라벨과 대조 */
  const airportCard = page.locator('[data-item-id]').filter({ hasText: '공항' }).first();
  await airportCard.locator('[data-testid="item-more"]').click().catch(() => undefined);
  await wait(500);
  const airportMenu = await page.evaluate(() => {
    const box = document.querySelector('[data-testid="item-more-actions"]');
    if (!box) return null;
    return {
      testids: [...box.querySelectorAll('button')].map((b) => b.getAttribute('data-testid')),
      labels: [...box.querySelectorAll('button')].map((b) => b.innerText.trim()),
    };
  });
  record(
    'C5 공항 카드 ⋯ 메뉴에 대안(item-plan-b)이 실제로 없다',
    Boolean(airportMenu) && !airportMenu.testids.includes('item-plan-b'),
    JSON.stringify(airportMenu),
  );
  await page.screenshot({ path: path.join(OUT, '03-airport-more-menu.png') });
  await airportCard.locator('[data-testid="item-more"]').click().catch(() => undefined);
  await wait(300);

  /* 뒤 단계(호텔 카드·구간 링크·장소 검색)는 Day 1 기준 — 공항 카드를 다른 날에서 봤다면 돌아온다. */
  if (/공항/.test(moreLabels.find((c) => /공항/.test(c.title))?.title ?? '') && !(await page.evaluate(() => [...document.querySelectorAll('[data-item-id] h4')].some((h) => /호텔/.test(h.textContent ?? ''))))) {
    await page.getByRole('button', { name: /^Day 1\b/ }).first().click().catch(() => undefined);
    await wait(1500);
  }

  /* ④ 구간 길찾기 링크도 어느 앱인지 알린다 */
  const leg = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="route-go"]');
    return el ? { href: el.getAttribute('href') ?? '', aria: el.getAttribute('aria-label') ?? '', title: el.getAttribute('title') ?? '' } : null;
  });
  record(
    'C6 구간 길찾기 링크가 구글맵·출발/도착 이름을 알린다',
    /* v23.48 ① — 툴팁이 '추정 근거 + 구글맵'을 함께 말한다(앱 이름은 그대로 남는다). */
    Boolean(leg) && /구글맵/.test(leg.aria) && leg.href.includes('google.com/maps') && /구글맵/.test(leg.title) && /추정/.test(leg.title),
    JSON.stringify(leg),
  );

  /* ④ 카드 길 찾기 → 새 탭 구글맵 + 토스트 문구 */
  const normalCard = page.locator('[data-item-id]').filter({ hasText: '호텔' }).first();
  const dirBtn = normalCard.locator('[data-testid="item-directions"]').first();
  const hasDir = await dirBtn.count();
  if (hasDir) {
    const popupPromise = context.waitForEvent('page', { timeout: 8000 }).catch(() => null);
    await dirBtn.click().catch(() => undefined);
    const popup = await popupPromise;
    const url = popup ? popup.url() : '';
    await popup?.close().catch(() => undefined);
    await wait(500);
    const toast = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="toast"]') ?? document.querySelector('.toast, [role="status"]');
      const elText = (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (elText) return elText;
      return document.body.innerText.includes('구글맵에서') ? document.body.innerText.match(/구글맵에서[^\n]*/)?.[0] ?? '' : '';
    });
    record('C7 카드 길 찾기가 구글맵 길안내 주소로 열린다', /google\.com\/maps\/dir/.test(url), url || 'no popup');
    record('C8 해외 길찾기 토스트가 실제로 열린 화면을 말한다', /구글맵에서 길 안내를 열었어요/.test(toast), toast || 'no toast');
  } else {
    record('C7 카드 길 찾기가 구글맵 길안내 주소로 열린다', false, 'item-directions 없음');
    record('C8 해외 길찾기 토스트가 실제로 열린 화면을 말한다', false, 'item-directions 없음');
  }
  await page.screenshot({ path: path.join(OUT, '04-card-directions.png') });

  /* ⑤ 해외 장소 검색 — 출처 배지·터치 타깃·넘침 */
  await page.getByTestId('map-add-place').click().catch(() => undefined);
  await wait(1200);
  await page.getByTestId('map-picker-search').fill('도톤보리').catch(() => undefined);
  await wait(3500);
  const picker = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="map-picker-result"]')];
    const badges = [...document.querySelectorAll('[data-testid="map-picker-result"] ~ *, [data-testid="map-picker-result"] span')]
      .map((el) => (el.textContent ?? '').trim())
      .filter(Boolean);
    const pickerRoot = document.querySelector('[data-testid="map-picker"]');
    const all = (pickerRoot ?? document.body).innerText;
    return {
      count: rows.length,
      minH: rows.length ? Math.min(...rows.map((r) => Math.round(r.getBoundingClientRect().height))) : null,
      names: rows.slice(0, 5).map((r) => r.getAttribute('data-name') ?? ''),
      /* v23.67 ② 계약 갱신 — 지도 카드 출처 배지가 '지도 · OSM' 으로 줄어(다른 배지와 한 줄) body 전역에는 OSM 이 보인다.
         이 검사의 의도는 '장소 검색 결과 출처 배지'가 약어가 아니라는 것이므로 검색 시트(map-picker) 안만 본다. */
      jargon: /Photon|Wikidata|(^|\s)OSM(\s|$)/.test(all),
      localBadge: all.includes('오픈지도') || all.includes('명소'),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  record('S1 해외 장소 검색 결과가 나온다', picker.count > 0, JSON.stringify({ count: picker.count, names: picker.names }));
  record('S2 결과 행 높이 32px 이상', picker.minH !== null && picker.minH >= 32, String(picker.minH));
  record('S3 출처 배지에 Photon/Wikidata/OSM 약어가 없다', !picker.jargon && picker.localBadge, JSON.stringify({ jargon: picker.jargon, localBadge: picker.localBadge }));
  record('S4 장소 검색 화면 가로 넘침 없음', !picker.overflow, String(picker.overflow));
  await page.screenshot({ path: path.join(OUT, '05-overseas-place-search.png') });

  /* 검색 결과 터치 타깃(＋ 버튼 포함) */
  const searchTargets = await page.evaluate(() => {
    const plus = [...document.querySelectorAll('[data-testid="map-picker-quick-add"]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    return plus;
  });
  record(
    'S5 검색 결과 ＋ 버튼 32px 이상',
    searchTargets.length > 0 && searchTargets.every((t) => t.w >= 32 && t.h >= 32),
    JSON.stringify(searchTargets.slice(0, 5)),
  );

  await context.close();
}

/* ------------------------------------------------------------------ *
 * C. 영어(en) 화면 — 문구가 길어져도 배지·하단 줄이 390px 안에 들어오는지
 * ------------------------------------------------------------------ */
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
    timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'en');
      localStorage.setItem('moaplan.profile.skip', '1');
    } catch {
      /* ignore */
    }
  });
  await context.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const page = await context.newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await wait(900);
  await page.getByRole('button', { name: /Try it without signing in/ }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(1600);
  await page.getByText(/Osaka/, { exact: false }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(2200);
  await page.evaluate(() => window.scrollTo(0, 1100));
  await wait(1200);
  /*
   * v23.56 ⑤ — 고정 대기(2.2s + 1.2s)만으로는 기기·번들 로드가 밀린 회차에 동선 하단(map-note)이
   * 아직 안 그려져 E3 이 '일시 플레이크'로 떨어졌다(재실행하면 23/23). 문구가 실제로 나타날 때까지
   * 최대 10초 기다리고, 그래도 없을 때만 실패로 남긴다 — 앱 결함이 아니라 하네스 대기 문제다.
   */
  for (let i = 0; i < 20; i += 1) {
    const noteReady = await page
      .evaluate(() => Boolean(document.querySelector('[data-testid="map-note"]')?.innerText.trim()))
      .catch(() => false);
    if (noteReady) break;
    await wait(500);
  }
  /* v23.73 ① 계약 갱신 — 배지·기본 안내 줄은 접이식 메타 아코디언 안. 펼쳐서 읽는다. */
  if (await page.getByTestId('map-meta-toggle').count()) {
    await page.getByTestId('map-meta-toggle').first().click({ force: true }).catch(() => undefined);
    await wait(450);
  }
  const en = await page.evaluate(() => {
    const badge = document.querySelector('[data-testid="map-auto-notice"]');
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const b = badge?.getBoundingClientRect();
    const note = document.querySelector('[data-testid="map-note"]')?.innerText.replace(/\s+/g, ' ').trim() ?? '';
    return {
      text: badge?.textContent?.trim() ?? null,
      truncated: badge ? badge.scrollWidth > badge.clientWidth + 1 : null,
      overlap: b && lock ? b.right > lock.left : null,
      note,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  record('E1 EN 배지가 잘리지 않고 조작 버튼과 겹치지 않는다', en.truncated === false && en.overlap === false, JSON.stringify(en));
  record('E2 EN 화면 가로 넘침 없음', !en.overflow, String(en.overflow));
  record(
    'E3 EN 동선 하단이 폴백 문구를 되풀이하지 않고 핀 읽는 법을 적는다',
    /Tap a pin for details/.test(en.note) && !/pins and routes stay/.test(en.note) && !/Google map for overseas/.test(en.note),
    en.note.slice(0, 200),
  );
  await page.screenshot({ path: path.join(OUT, '07-en-fallback.png') });
  await context.close();
}

/* ------------------------------------------------------------------ *
 * D. 360px 폭 — 작은 화면에서도 배지가 조작 버튼과 겹치지 않는지(폭 가드)
 * ------------------------------------------------------------------ */
{
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.profile.skip', '1');
    } catch {
      /* ignore */
    }
  });
  await context.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const page = await context.newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await wait(900);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(1600);
  await page.getByText(/오사카 2박 3일 먹방 &/).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(2200);
  await page.evaluate(() => window.scrollTo(0, 1100));
  await wait(1200);
  const small = await page.evaluate(() => {
    const badge = document.querySelector('[data-testid="map-auto-notice"]');
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const b = badge?.getBoundingClientRect();
    return {
      text: badge?.textContent?.trim() ?? null,
      overlap: b && lock ? b.right > lock.left : null,
      truncated: badge ? badge.scrollWidth > badge.clientWidth + 1 : null,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  record('W1 360px 배지가 잘리되 겹치지 않는다', small.overlap === false && !small.overflow, JSON.stringify(small));
  await page.screenshot({ path: path.join(OUT, '08-360px-fallback.png') });
  await context.close();
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
if (server) await server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.35 화면 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
