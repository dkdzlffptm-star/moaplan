/**
 * v23.35 라이브 확인 — 390×844, 2026-12-14 아침 (해외 지도 문구·UX 마감).
 *
 *   node scripts/v2335-live-check.mjs
 * 결과: qa-results/v2335-live/*.png · results.json — 게스트 1개 생성 → delete_my_account
 *
 * 보는 것(브리프 3항): 실제 라이브에서 해외 일정 화면이 정상 동작하는지
 *   ① 해외 자동 전환 배지(기본 지도로 보는 중)와 동선 하단 안내가 라이브에 있다
 *   ② 카드 ⋯ 이름이 실제 메뉴 항목만 나열한다(공항 카드에 '대안' 없음)
 *   ③ 해외 '길 찾기'가 구글맵으로 열린다고 알리고, 실제 주소가 구글맵 길안내다
 *   ④ 해외 장소 검색 출처 배지가 '현지 지도/위키'로 나온다
 *   ⑤ 390px 가로 넘침 0 · 지도 배지가 조작 버튼과 겹치지 않는다
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2335-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON =
  process.env.MOA_ANON ??
  (() => {
    try {
      const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
      return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
    } catch {
      return '';
    }
  })();

const results = [];
const rec = (name, ok, detail) => {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 800) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${String(detail ?? '').slice(0, 260)}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.profile.skip', '1');
  } catch {
    /* ignore */
  }
});
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(300);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};
const readToken = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (found) return found;
      } catch {
        /* ignore */
      }
    }
    return null;
  });

let token = null;
let version = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(1500);
  version = await page.evaluate(() => document.body.innerText.match(/\d\.\d\.\d+ \(v\d+\.\d+\)/)?.[0] ?? null);
  await shot('01-entry');

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 });
  await page.getByText(/오늘도 가볍게/).first().waitFor({ timeout: 25000 }).catch(() => undefined);
  token = await readToken();
  await wait(1200);
  await shot('02-home');

  // 라이브 버전 — 기대값은 저장소의 version.ts/package.json(버전 올릴 때 이 파일을 고치지 않게, v23.36)
  const localVersion = readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8');
  const wantApp = (localVersion.match(/APP_VERSION = '([^']+)'/) ?? [, ''])[1];
  const wantTag = (localVersion.match(/BUILD_TAG = '([^']+)'/) ?? [, ''])[1];
  // 라이브 버전 — 배포본 번들·서비스워커에서 직접 확인(화면 문구 위치에 의존하지 않는다)
  const verText = await page.evaluate(async ({ wantApp, wantTag }) => {
    const sw = await fetch('./sw.js').then((r) => r.text()).catch(() => '');
    const script = document.querySelector('script[src*="/assets/"]')?.getAttribute('src') ?? '';
    const bundle = script ? await fetch(script).then((r) => r.text()).catch(() => '') : '';
    // APP_VERSION_LABEL 은 번들에서 템플릿으로 합쳐져 두 값이 따로 들어간다 — 둘 다 있는지 본다.
    return {
      sw: sw.match(/moaplan-v\d+\.\d+/)?.[0] ?? null,
      appVersion: bundle.includes(wantApp),
      buildTag: bundle.includes(wantTag),
      bundleKB: Math.round(bundle.length / 1024),
    };
  }, { wantApp, wantTag });
  rec(
    `L1 라이브가 ${wantApp} (${wantTag})다`,
    verText.sw === `moaplan-${wantTag}` && verText.appVersion && verText.buildTag,
    JSON.stringify(verText),
  );

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await wait(1400);
  const osaka = page.getByText(/오사카 2박 3일 먹방 &/).first();
  if (await osaka.count()) await osaka.click({ timeout: 25000 });
  else await page.getByText(/오사카 2박 3일/).first().click({ timeout: 25000 });
  await page.getByText('Day 1').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  await wait(2200);
  await shot('03-overseas-plan');

  // ① 해외 지도 배지·하단 안내
  await page.evaluate(() => window.scrollTo(0, 1100));
  await wait(1400);
  await shot('04-overseas-map');
  const mapInfo = await page.evaluate(() => {
    const badge = document.querySelector('[data-testid="map-auto-notice"]');
    const note = document.querySelector('[data-testid="map-note"]')?.innerText.replace(/\s+/g, ' ').trim() ?? null;
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const b = badge?.getBoundingClientRect();
    return {
      badge: badge?.textContent?.trim() ?? null,
      badgeAria: badge?.getAttribute('aria-label') ?? null,
      auto: badge?.getAttribute('data-map-auto') ?? null,
      truncated: badge ? badge.scrollWidth > badge.clientWidth + 1 : null,
      overlap: b && lock ? b.right > lock.left : null,
      note,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      failureTone: /못 불러|불러오지 못/.test(document.body.innerText),
    };
  });
  rec(
    'L2 해외 지도 배지가 "기본 지도로 보는 중" 또는 "구글맵 자동"이고 장애 톤이 없다',
    Boolean(mapInfo.badge) && (/기본 지도로 보는 중/.test(mapInfo.badge) || /구글맵 자동/.test(mapInfo.badge)) && !mapInfo.failureTone,
    JSON.stringify({ badge: mapInfo.badge, auto: mapInfo.auto, failureTone: mapInfo.failureTone }),
  );
  rec(
    'L3 배지 잘림·조작 버튼 겹침이 없다',
    mapInfo.truncated === false && mapInfo.overlap === false,
    JSON.stringify({ truncated: mapInfo.truncated, overlap: mapInfo.overlap }),
  );
  rec(
    'L4 동선 지도 하단이 안내 톤이다(핀·동선은 그대로)',
    Boolean(mapInfo.note) && /핀·동선은 그대로|해외라 구글맵으로 표시|기본 지도에서도 핀·동선/.test(mapInfo.note),
    mapInfo.note ?? 'none',
  );
  rec('L5 390px 가로 넘침 없음', !mapInfo.overflow, String(mapInfo.overflow));

  // ② ⋯ 이름 / ③ 길찾기 표기
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(600);
  const collect = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-item-id]')].map((card) => ({
        title: (card.querySelector('h4')?.textContent ?? '').trim(),
        moreAria: card.querySelector('[data-testid="item-more"]')?.getAttribute('aria-label') ?? '',
        moreTitle: card.querySelector('[data-testid="item-more"]')?.getAttribute('title') ?? '',
        dirAria: card.querySelector('[data-testid="item-directions"]')?.getAttribute('aria-label') ?? '',
      })),
    );
  let cards = await collect();
  if (!cards.some((c) => /공항/.test(c.title))) {
    for (const day of ['Day 2', 'Day 3']) {
      const tab = page.getByRole('button', { name: new RegExp(`^${day}\\b`) }).first();
      if (!(await tab.count())) continue;
      await tab.click().catch(() => undefined);
      await wait(1500);
      const rows = await collect();
      if (rows.some((c) => /공항/.test(c.title))) {
        cards = rows;
        break;
      }
    }
  }
  const airport = cards.find((c) => /공항/.test(c.title));
  const hotel = cards.find((c) => /호텔/.test(c.title));
  /* 라이브 시드에 이동·공항 카드가 없을 수 있다 — 그때는 아무 카드나 열어
     '이름은 짧고, 툴팁 목록 = 실제 메뉴' 규칙을 확인한다(대안은 메뉴에 있을 때만 툴팁에). */
  const probeTitle = (airport ?? hotel)?.title ?? null;
  let menuSync = null;
  if (probeTitle) {
    // 위 Day 순회에서 다른 날로 넘어가 카드가 화면에 없을 수 있다 — 원래 날(Day 1)로 돌아온다.
    const visible = await page.evaluate(
      (t) => [...document.querySelectorAll('[data-item-id] h4')].some((h) => h.textContent?.includes(t)),
      probeTitle,
    );
    if (!visible) {
      await page.getByRole('button', { name: /^Day 1\b/ }).first().click().catch(() => undefined);
      await wait(1600);
    }
    const card = page.locator('[data-item-id]').filter({ hasText: probeTitle }).first();
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(400);
    await card.locator('[data-testid="item-more"]').click().catch(() => undefined);
    await wait(700);
    menuSync = await page.evaluate(() => {
      const box = document.querySelector('[data-testid="item-more-actions"]');
      return box ? { opened: true } : null;
    });
    if (!menuSync) {
      // 첫 클릭이 스크롤·포커스에 먹힐 수 있다 — 한 번만 다시 연다.
      await card.locator('[data-testid="item-more"]').click().catch(() => undefined);
      await wait(600);
    } else {
      await wait(300);
    }
    menuSync = await page.evaluate(() => {
      const box = document.querySelector('[data-testid="item-more-actions"]');
      return {
        hasPlanB: Boolean(box?.querySelector('[data-testid="item-plan-b"]')),
        menus: box ? box.querySelectorAll('button').length : 0,
      };
    });
    await card.locator('[data-testid="item-more"]').click().catch(() => undefined);
    await wait(300);
  }
  const probe = airport ?? hotel;
  rec(
    'L6 ⋯ 이름은 짧고 툴팁 목록이 실제 메뉴와 같다(공항 카드는 있을 때만 대안 없음)',
    Boolean(probe) &&
      /더보기$/.test(probe.moreAria.trim()) &&
      /코멘트/.test(probe.moreTitle) &&
      (menuSync
        ? probe.moreTitle.includes('대안') === menuSync.hasPlanB
        : false) &&
      (!airport || !/대안/.test(airport.moreTitle)),
    JSON.stringify({ probe: probe?.title, moreAria: probe?.moreAria, moreTitle: probe?.moreTitle, menuSync }),
  );
  rec(
    'L7 일반 카드 툴팁에는 대안이 있다',
    Boolean(hotel) && /대안/.test(hotel.moreTitle) && !/[()]/.test(hotel.moreAria),
    JSON.stringify(hotel),
  );
  rec(
    'L8 해외 카드 길 찾기가 구글맵으로 열린다고 알린다',
    Boolean(hotel) && /구글맵/.test(hotel.dirAria),
    hotel?.dirAria ?? 'none',
  );

  if (hotel) {
    // 공항 카드를 다른 날에서 봤다면 길찾기 확인은 Day 1로 돌아와서 한다.
    if (!(await page.evaluate((t) => [...document.querySelectorAll('[data-item-id] h4')].some((h) => h.textContent?.includes(t)), hotel.title))) {
      await page.getByRole('button', { name: /^Day 1\b/ }).first().click().catch(() => undefined);
      await wait(1500);
    }
    const card = page.locator('[data-item-id]').filter({ hasText: hotel.title }).first();
    const popupPromise = ctx.waitForEvent('page', { timeout: 9000 }).catch(() => null);
    await card.locator('[data-testid="item-directions"]').first().click();
    const popup = await popupPromise;
    const url = popup ? popup.url() : '';
    await popup?.close().catch(() => undefined);
    rec('L9 카드 길 찾기가 구글맵 길안내 주소로 열린다', /google\.com\/maps\/dir/.test(url), url || 'no popup');
    await wait(600);
    await shot('05-directions-toast');
  } else {
    rec('L9 카드 길 찾기가 구글맵 길안내 주소로 열린다', false, '호텔 카드 없음');
  }

  // ④ 해외 장소 검색 출처 배지
  await page.getByTestId('map-add-place').click().catch(() => undefined);
  await wait(1400);
  await page.getByTestId('map-picker-search').fill('도톤보리').catch(() => undefined);
  await wait(3800);
  const picker = await page.evaluate(() => {
    const text = document.body.innerText;
    const rows = [...document.querySelectorAll('[data-testid="map-picker-result"]')];
    return {
      count: rows.length,
      jargon: /Photon|Wikidata|(^|\s)OSM(\s|$)/.test(text),
      localBadge: text.includes('오픈지도') || text.includes('명소'),
      minH: rows.length ? Math.min(...rows.map((r) => Math.round(r.getBoundingClientRect().height))) : null,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  rec('L10 해외 장소 검색 결과가 나온다', picker.count > 0, JSON.stringify(picker));
  rec('L11 출처 배지에 약어가 없다(오픈지도/명소)', !picker.jargon && picker.localBadge, JSON.stringify({ jargon: picker.jargon, local: picker.localBadge }));
  rec('L12 결과 행 32px 이상 · 가로 넘침 없음', picker.minH !== null && picker.minH >= 32 && !picker.overflow, JSON.stringify({ minH: picker.minH, overflow: picker.overflow }));
  await shot('06-place-search');
} catch (error) {
  rec('예외', false, String(error).slice(0, 400));
} finally {
  let del = 'not attempted';
  try {
    token = token ?? (await readToken());
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      del = `${res.status}`;
    }
  } catch (error) {
    del = String(error).slice(0, 120);
  }
  rec('L13 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, version, results }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.35 라이브 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}
