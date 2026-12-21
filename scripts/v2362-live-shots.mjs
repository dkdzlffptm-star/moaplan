/**
 * v23.62 라이브 대표 화면 — 390×844, Vercel 기준.
 *   npm run v2362-live-shots
 * 결과: qa-results/v2361-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것 (v23.60 변경점 중심)
 *   ⓪ 홈 — 일정 0건이면 저장 칩이 보이고(안내할 일정이 없다), 일정이 생기면 **칩 대신 백업 한 줄**만
 *      남아 첫 화면 밀도가 겹치지 않는다
 *   ① 지도 — 해외 일정 자동 안내 배지가 기본 지도일 때 **한 줄**로 얇다(이유는 aria·sr-only·'자세히') ·
 *      **구글맵 데모 키 일일 한도 회복 여부 실측**(회복 시 구글맵 실화면 촬영)
 *   ② 지도 카드 하단 — 8px 여백·줄 사이 6px · 닫힌 한 줄 + '자세히' 계약 유지
 *   ③ 홈 백업 한 줄 — 둘째 줄이 잘리지 않고 끝까지 읽힌다(말줄임 0) · 저장 시트 사실 한 줄
 *   ④ 페이월 — CTA 옆 `지금 무료 · 실결제 없음` 칩 · '계속 무료' 4 + '패스에서 열려요' 5 · 3,900원 1회 · 5행 가림 0
 *   ⑤ 마이 버전(v23.60) · ⑥ pageerror 0 · ⑦ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2362-live');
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
const LABEL = `${VERSION} (v23.62)`;
const envText = readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const SUPABASE_ANON = process.env.MOA_ANON ?? env('VITE_SUPABASE_ANON_KEY');

const results = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 340)}`);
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
  if (/Maps Demo Key|quota|Google Maps JavaScript API error|RefererNotAllowed/i.test(t)) consoleErrors.push(t.slice(0, 180));
});
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(320);
  const file = path.join(OUT, `${name}_390x844.png`);
  await p.screenshot({ path: file });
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
  /* ⓪ v23.62 ③ — 홈 인사말 아래 앱 목적 한 줄(일정·지도·정산) · 첫 카드가 화면 안에 남는다 */
  const purpose = await p
    .evaluate(() => {
      const el = document.querySelector('[data-testid="home-purpose"]');
      const box = (sel) => {
        const n = document.querySelector(sel);
        if (!n) return null;
        const r = n.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
      };
      return {
        text: (el?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        fs: el ? getComputedStyle(el).fontSize : null,
        h: el ? Math.round(el.getBoundingClientRect().height) : null,
        greeting: box('h1'),
        card: box('[data-testid="plan-card"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    })
    .catch(() => null);
  rec(
    '⓪ 홈 — 인사말 아래 앱 목적 한 줄(일정·지도·N빵 정산)이 12px급으로 보인다',
    Boolean(purpose?.text) && /일정/.test(purpose?.text ?? '') && /지도/.test(purpose?.text ?? '') && /정산/.test(purpose?.text ?? '') &&
      (parseFloat(purpose?.fs ?? '99') <= 12.5) && purpose?.greeting !== null && (purpose?.greeting?.bottom ?? 9999) <= (purpose?.card?.top ?? 0),
    `"${purpose?.text}" · fs=${purpose?.fs} h=${purpose?.h} · 첫카드 y${purpose?.card?.top}`,
  );
  /* ⓪ v23.60 ② — 일정이 하나도 없을 때는 저장 칩이 보인다(안내할 일정이 없으니 백업 카드도 없다). */
  const emptyHome = await p.evaluate(() => ({
    chip: document.querySelectorAll('[data-testid="home-store-chip"]').length,
    nudge: document.querySelectorAll('[data-testid="home-guest-backup-nudge"]').length,
    passChip: (() => {
      const el = Array.from(document.querySelectorAll('button')).find((b) => /팀 패스|패스 사용 중/.test(b.textContent ?? ''));
      const r = el?.getBoundingClientRect();
      return el ? { top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) } : null;
    })(),
    scrollW: document.documentElement.scrollWidth,
  }));
  /* 새 게스트는 샘플 일정이 함께 생겨 '일정 0건'이 아닐 수 있다 → 두 상태 모두 사실대로 본다.
     칩과 백업 카드가 **동시에** 뜨지 않는 것(밀도 계약)이 핵심이다. */
  rec(
    '⓪ 홈(첫 진입) — 저장 칩과 백업 카드가 겹치지 않는다(둘 중 하나만)',
    (emptyHome.chip === 1 && emptyHome.nudge === 0) || (emptyHome.chip === 0 && emptyHome.nudge === 1) ? emptyHome.scrollW <= 390 && emptyHome.chip + emptyHome.nudge === 1 : false,
    `chip=${emptyHome.chip} nudge=${emptyHome.nudge} 넘침=${emptyHome.scrollW}`,
  );

  /* 오사카 일정 만들기 */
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
  /* v23.62 ④ — 빈 일정 화면의 3단계 흐름 안내(라이브) */
  const emptyFlow = await p
    .evaluate(() => {
      const el = document.querySelector('[data-testid="empty-flow"]');
      const add = document.querySelector('[data-testid="timeline-add-first"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
        h: Math.round(r.height),
        top: Math.round(r.top),
        addTop: add ? Math.round(add.getBoundingClientRect().top) : null,
      };
    })
    .catch(() => null);
  rec(
    '⓪ 빈 일정 — 장소 추가 → 지도 핀 → N빵 정산 흐름이 첫 버튼 위에 한 줄로 있다',
    Boolean(emptyFlow) && /장소 추가/.test(emptyFlow?.text ?? '') && /지도 핀/.test(emptyFlow?.text ?? '') && /N빵 정산/.test(emptyFlow?.text ?? '') && (emptyFlow?.h ?? 99) <= 26 && (emptyFlow?.top ?? 9999) < (emptyFlow?.addTop ?? 0),
    emptyFlow ? `h=${emptyFlow.h} 흐름 ${emptyFlow.top} < 버튼 ${emptyFlow.addTop} · "${emptyFlow.text}"` : '흐름 없음',
  );
  await shot('01-plan-empty');

  /* 장소 하나 담기 → 0건 화면 확인(같은 시트) → 지도 */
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
  rec('① 장소 검색 시트 열림', opened, `open=${opened}`);

  /* ③ 0건 화면 — '다른 방법으로 추가' */
  if (opened) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let zero = null;
    for (let i = 0; i < 40; i += 1) {
      await p.waitForTimeout(500);
      zero = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="place-more-input-toggle"]');
        const src = document.querySelector('[data-testid="place-remote-source"]');
        const r = el?.getBoundingClientRect();
        return {
          exists: Boolean(el),
          label: (el?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          h: r ? Math.round(r.height) : null,
          source: (src?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          oldLabel: /기타 입력 방식/.test(document.body.innerText),
        };
      });
      if (zero?.exists) break;
    }
    rec(
      "③ 0건 화면 접기 라벨 '다른 방법으로 추가' · 옛 라벨 0 · 32px 이상",
      Boolean(zero?.exists) && /다른 방법으로 추가/.test(zero?.label ?? '') && zero?.oldLabel === false && (zero?.h ?? 0) >= 32,
      `label="${zero?.label}" h=${zero?.h} 옛라벨=${zero?.oldLabel}`,
    );
    rec("③ 0건 안내가 새 낱말을 가리킨다", /'다른 방법으로 추가'에서 고를 수 있어요/.test(zero?.source ?? ''), (zero?.source ?? '').slice(0, 80));
    await shot('02-zero-other-way');
    if (await p.getByTestId('place-more-input-toggle').count()) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(600);
    }
    const menu = await p.evaluate(() => ({
      root: Boolean(document.querySelector('[data-testid="place-more-input-menu"]')),
      google: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-google-maps-search"]').length,
      link: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-link-open"]').length,
      custom: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-custom-open"]').length,
      apps: document.querySelectorAll('[data-testid="place-more-input-menu"] [data-testid="place-map-apps"]').length,
      scrollW: document.documentElement.scrollWidth,
    }));
    rec(
      '③ 펼치면 리스트형 메뉴 4줄 · 넘침 0',
      menu.root && menu.google === 1 && menu.link === 1 && menu.custom === 1 && menu.apps >= 1 && menu.scrollW <= 390,
      `google=${menu.google} link=${menu.link} custom=${menu.custom} apps=${menu.apps} scrollW=${menu.scrollW}`,
    );

    /* 장소 담기 */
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
    rec('① 장소 하나 담기', added, `rows=${rows} added=${added}`);
    await closeOverlays();
    await p.waitForTimeout(700);
  }

  /* ①·② 지도 — 실제 지도 / 폴백 고지 / 하단 문구 */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await p.waitForTimeout(3200);
  }
  for (let i = 0; i < 14; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 420));
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(1400);
  const mapState = await p.evaluate(() => {
    const host = document.querySelector('[data-map-scope][data-map-active]');
    const fb = document.querySelector('[data-testid="map-route-fallback-notice"], [data-testid="map-picker-fallback-notice"]');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, weight: cs.fontWeight, role: el.getAttribute('role') };
    };
    const line = document.querySelector('[data-testid="map-note-default-line"]');
    return {
      mapActive: host?.getAttribute('data-map-active') ?? '',
      fallback: fb
        ? {
            ...box(fb),
            text: (fb.textContent ?? '').replace(/\s+/g, ' ').trim(),
            why: (fb.querySelector('[data-testid="map-route-fallback-why"], [data-testid="map-picker-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
          }
        : null,
      line: line ? { h: Math.round(line.getBoundingClientRect().height), text: (line.textContent ?? '').replace(/\s+/g, ' ').trim() } : null,
      note: (document.querySelector('[data-testid="map-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      mapH: (() => {
        const scope = document.querySelector('[data-map-scope][data-map-active]');
        if (!scope) return null;
        /* 지도 제공자(Leaflet/Google/Kakao)는 모두 인라인 style height 로 같은 값을 쓴다. */
        const cand = [...scope.querySelectorAll('div')].filter((el) => el.style && /^\d+px$/.test(el.style.height));
        const r = cand[0]?.getBoundingClientRect();
        return r ? Math.round(r.height) : null;
      })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec('① 지도 — 실제 지도(data-map-active)를 사실대로 기록', ['google', 'kakao', 'basic'].includes(mapState.mapActive), `active="${mapState.mapActive}"`);
  /* v23.62 ⑤ — 기본 지도 높이 226→248(지도 가시 면적 +22px). 저장된 조절값이 없는 새 게스트에서 잰다. */
  rec(
    '⑤ 일정 화면 지도 높이 — 기본 248px(가시 면적 +22px)로 열린다',
    (mapState.mapH ?? 0) >= 240 && (mapState.mapH ?? 0) <= 260 && mapState.scrollW <= 390,
    `지도 h=${mapState.mapH}px · 넘침=${mapState.scrollW}`,
  );
  /* 해외 일정은 전환 탭·폴백 배지를 그리지 않고 '자동 안내 배지'로 실제 지도를 말한다(설계).
     회복 실측은 ① 구글맵이 실제로 떴는가 ② 안 떴으면 콘솔에 한도 메시지가 있는가로 판정한다. */
  const quotaSeen = consoleErrors.some((t) => /Maps Demo Key limit reached|daily quota/i.test(t));
  const autoNoticeText = await p
    .evaluate(() => (document.querySelector('[data-testid="map-auto-notice"]')?.textContent ?? '').replace(/\s+/g, ' ').trim())
    .catch(() => '');
  rec(
    `① 구글맵 데모 키 일일 한도 회복 실측 — ${mapState.mapActive === 'google' ? '회복(구글맵 실화면)' : quotaSeen ? '미회복(한도 메시지 확인)' : '미회복(폴백)'}`,
    mapState.mapActive === 'google' || quotaSeen || Boolean(mapState.fallback),
    { active: mapState.mapActive, fallback: mapState.fallback?.text?.slice(0, 70) ?? null, console: consoleErrors.slice(0, 2), autoNotice: autoNoticeText.slice(0, 60) },
  );
  if (mapState.fallback) {
    rec(
      '① 폴백 고지 시인성 — 10.5px 굵은 글자 · 두 줄 · role=status',
      mapState.fallback.fs === '10.5px' && Number(mapState.fallback.weight) >= 700 && mapState.fallback.role === 'status' && /구글맵이 지금 안 떠서/.test(mapState.fallback.why ?? ''),
      `fs=${mapState.fallback.fs} weight=${mapState.fallback.weight} h=${mapState.fallback.h} w=${mapState.fallback.w}`,
    );
  }
  /* ① v23.60 ① — 해외 자동 안내 배지: 기본 지도면 **이유 줄**을 함께 말한다 */
  const liveAuto = await p
    .evaluate(() => {
      const el = document.querySelector('[data-testid="map-auto-notice"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const why = el.querySelector('[data-testid$="-why"]');
      const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
      return {
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
        why: (why?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        auto: el.getAttribute('data-map-auto'),
        w: Math.round(r.width),
        h: Math.round(r.height),
        right: Math.round(r.right),
        lockLeft: lock ? Math.round(lock.left) : null,
        truncated: el.scrollWidth > el.clientWidth + 1,
        aria: el.getAttribute('aria-label') ?? '',
        whyH: Math.round(why?.getBoundingClientRect().height ?? -1),
      };
    })
    .catch(() => null);
  if (liveAuto?.auto === 'basic') {
    /* v23.62 ③ 계약 갱신 — 이유 줄을 지도 위에서 내려 배지를 한 줄(≤26px)로. 이유는 aria·sr-only·
       지도 아래 '자세히'에 남는다(문장은 지우지 않음). */
    rec(
      '① 해외 기본 지도 배지 — 한 줄(≤26px)로 얇고 이유는 보조기기·자세히에 남는다',
      /기본 지도로 보는 중/.test(liveAuto.text) && liveAuto.h <= 26 && /구글맵이 지금 안 떠서/.test(liveAuto.aria ?? '') && (liveAuto.whyH ?? 99) <= 1 && !liveAuto.truncated && liveAuto.right <= (liveAuto.lockLeft ?? 0),
      `"${liveAuto.text.slice(0, 60)}" · w=${liveAuto.w} h=${liveAuto.h} why=${liveAuto.whyH}px · aria에 이유`,
    );
  } else {
    rec(
      '① 해외 구글맵이 실제로 떴다(한도 회복) — 배지는 한 줄 필 그대로',
      liveAuto?.auto === 'google' && !/구글맵이 지금 안 떠서예요/.test(liveAuto?.text ?? ''),
      liveAuto ? `auto=${liveAuto.auto} · "${liveAuto.text.slice(0, 50)}"` : '배지 없음',
    );
  }
  await shot(`03-map-${mapState.mapActive || 'unknown'}`);
  /* v23.62 ② — 지도 크게 보기(몰입) 실화면: 248px → 화면 62% → 다시 248px */
  const readMapH = () =>
    p.evaluate(() => {
      const scope = document.querySelector('[data-map-scope][data-map-active]');
      const cand = scope ? [...scope.querySelectorAll('div')].filter((el) => el.style && /^\d+px$/.test(el.style.height)) : [];
      return cand[0] ? Math.round(cand[0].getBoundingClientRect().height) : null;
    }).catch(() => null);
  const beforeImm = await readMapH();
  const immBtn = p.getByTestId('map-immersive');
  if (await immBtn.count()) {
    await immBtn.evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(1100);
    const afterImm = await readMapH();
    const pressedOn = await immBtn.evaluate((el) => el.getAttribute('aria-pressed')).catch(() => null);
    await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(400);
    await shot('03b-map-immersive');
    rec(
      '② 지도 크게 보기 — 기본 248px → 화면 62%(≥480px)로 커지고 aria-pressed=true',
      (beforeImm ?? 0) >= 240 && (beforeImm ?? 0) <= 260 && (afterImm ?? 0) >= 480 && (afterImm ?? 0) <= 560 && pressedOn === 'true',
      `기본 ${beforeImm}px → 몰입 ${afterImm}px · pressed=${pressedOn}`,
    );
    await immBtn.evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(900);
    const backImm = await readMapH();
    const pressedOff = await immBtn.evaluate((el) => el.getAttribute('aria-pressed')).catch(() => null);
    rec(
      '② 다시 누르면 원래 높이로 돌아온다',
      (backImm ?? 0) >= 240 && (backImm ?? 0) <= 260 && pressedOff === 'false',
      `복귀 ${backImm}px · pressed=${pressedOff}`,
    );
  } else {
    rec('② 지도 크게 보기 버튼이 라이브에 있다', false, 'map-immersive 없음');
  }
  /* ②-2 v23.59 ② — 배지 2+2 묶음(기본: 지도·이동시간 / '근거 더 보기'를 누르면 장소 정보·대중교통) */
  const liveBadges = () =>
    p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        return el ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), expanded: el.getAttribute('aria-expanded') } : null;
      };
      const wrap = document.querySelector('[data-testid="map-badges"]');
      return {
        source: one('map-badge-source'),
        eta: one('map-badge-eta'),
        more: one('map-badges-more'),
        place: one('map-badge-place'),
        transit: one('map-badge-transit'),
        wrapText: (wrap?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        wrapH: Math.round(wrap?.getBoundingClientRect().height ?? 0),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  const bClosed = await liveBadges();
  rec(
    "② 배지 기본 — '지도'·'이동시간' 둘 + '근거 더 보기'만 보이고 한 줄에 들어간다",
    Boolean(bClosed.source) && Boolean(bClosed.eta) && Boolean(bClosed.more) && /근거 더 보기/.test(bClosed.more?.text ?? '') && !bClosed.place && !bClosed.transit && bClosed.wrapH <= 24 && bClosed.scrollW <= 390,
    `배지줄 h=${bClosed.wrapH} 넘침=${bClosed.scrollW} · ${bClosed.wrapText.slice(0, 70)}`,
  );
  /* 배지 줄이 화면에 실제로 보이게 지도 카드 하단을 화면 안으로 당긴 뒤 촬영한다(아래 고정 탭 바에 가리지 않게). */
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
  await p.waitForTimeout(500);
  await shot('03b-map-badges-collapsed');
  if (await p.getByTestId('map-badges-more').count()) {
    /* 하단 탭 바가 배지 줄을 덮는 위치라 force 클릭은 탭 바를 눌렀다(실측) — 요소 자체를 눌러 펼친다. */
    await p.getByTestId('map-badges-more').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.getByTestId('map-badges-more').evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(500);
    const bOpen = await liveBadges();
    rec(
      "② '근거 더 보기'를 누르면 장소 정보·대중교통 배지가 나온다",
      Boolean(bOpen.place) && Boolean(bOpen.transit) && /이름·좌표/.test(bOpen.place?.text ?? '') && /대중교통/.test(bOpen.transit?.text ?? '') && bOpen.more?.expanded === 'true' && bOpen.scrollW <= 390,
      `펼침=${bOpen.more?.expanded} · ${bOpen.wrapText.slice(0, 90)}`,
    );
    await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
    await p.waitForTimeout(500);
    await shot('03c-map-badges-open');
    await p.getByTestId('map-badges-more').evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(400);
  }
  rec(
    '② 지도 카드 하단 — 닫힌 상태는 한 줄(지도 출처가 붙어도 두 줄 이내)',
    Boolean(mapState.line) && !/직선거리와 도보 시속 4km/.test(mapState.line?.text ?? '') && (mapState.line?.h ?? 999) <= 30 && mapState.scrollW <= 390,
    `h=${mapState.line?.h} · ${mapState.line?.text?.slice(0, 60)} · 넘침=${mapState.scrollW}`,
  );
  if (await p.getByTestId('map-note-more').count()) {
    await p.getByTestId('map-note-more').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.getByTestId('map-note-more').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const detail = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note-detail"]');
      return el ? { h: Math.round(el.getBoundingClientRect().height), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), expanded: document.querySelector('[data-testid="map-note-more"]')?.getAttribute('aria-expanded') } : null;
    });
    rec(
      "② '자세히'를 누르면 4km 기준이 열린다",
      Boolean(detail) && /직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/.test(detail?.text ?? '') && detail?.expanded === 'true',
      `detail h=${detail?.h} · ${detail?.text?.slice(0, 70)}`,
    );
    await shot('04-map-note-detail');
    await p.getByTestId('map-note-more').click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  /* ② v23.60 ④ — 하단 안내 간격 */
  const liveNote = await p.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), pt: cs.paddingTop, pb: cs.paddingBottom };
    };
    const badges = rect('[data-testid="map-badges"]');
    const line = rect('[data-testid="map-note-default"]');
    const box = rect('[data-testid="map-note"]');
    return { box, gap: badges && line ? Math.round(line.top - badges.bottom) : null };
  });
  rec(
    '② 지도 하단 — 위아래 8px 여백 · 배지 줄과 기본 줄 사이 6px 이상',
    liveNote.box?.pt === '8px' && liveNote.box?.pb === '8px' && (liveNote.gap ?? 0) >= 6,
    `pt=${liveNote.box?.pt} pb=${liveNote.box?.pb} 배지↔줄=${liveNote.gap}px`,
  );

  /* ③ v23.59 ③ — 게스트 백업 안내가 실제 흐름에서 사실을 말한다(홈 한 줄 + 저장 시트) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2200);
  const nudge = await p
    .evaluate(() => {
      const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
      const state = document.querySelector('[data-testid="home-guest-backup-state"]');
      return el
        ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), state: (state?.textContent ?? '').replace(/\s+/g, ' ').trim() }
        : null;
    })
    .catch(() => null);
  rec(
    "③ 홈 — 게스트 백업 한 줄이 '아직 백업한 적 없어요'를 사실대로 말한다",
    Boolean(nudge) && /백업해 두면 안심/.test(nudge?.text ?? '') && /아직 백업한 적 없어요/.test(nudge?.state ?? ''),
    nudge?.state?.slice(0, 80) ?? '없음',
  );
  await shot('04-guest-backup-nudge');
  if (nudge) {
    await p.getByTestId('home-guest-backup-nudge').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const sheet = await p
      .evaluate(() => {
        const last = document.querySelector('[data-testid="guest-sheet-last-backup"]');
        const box = document.querySelector('[data-testid="guest-save-sheet"]');
        return box ? { last: (last?.textContent ?? '').replace(/\s+/g, ' ').trim(), text: (box.textContent ?? '').replace(/\s+/g, ' ').trim() } : null;
      })
      .catch(() => null);
    rec(
      '③ 저장 시트 — 마지막 백업 상태 한 줄 + 백업/Google 경로 유지',
      Boolean(sheet) && /아직 백업 파일을 받은 적이 없어요/.test(sheet?.last ?? '') && /백업 파일로 저장하러 가기/.test(sheet?.text ?? ''),
      sheet?.last?.slice(0, 60) ?? '없음',
    );
    await shot('05-guest-save-sheet');
    const sheetClose = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await sheetClose.count()) await sheetClose.click().catch(() => undefined);
    await p.waitForTimeout(500);
    /* v23.62 ⑤ — 백업 '확인' 한 단계(라이브). 기기에 마지막 백업 시각을 심고(사용자가 파일을 받은 상태),
       시트를 다시 열어 확인 버튼 → '저장 확인됨'까지 실제로 눌러 본다. */
    await p.evaluate(() => {
      try {
        const d = new Date();
        d.setDate(d.getDate() - 2);
        localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
        localStorage.removeItem('moaplan.backup.confirmedAt');
      } catch { /* ignore */ }
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const nudge2 = p.getByTestId('home-guest-backup-nudge');
    if (await nudge2.count()) {
      await nudge2.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const confirmBtn2 = p.getByTestId('guest-sheet-backup-confirm');
    const hasConfirm = await confirmBtn2.count();
    if (hasConfirm) await confirmBtn2.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    const confirmed2 = await p.evaluate(() => ({
      text: (document.querySelector('[data-testid="guest-sheet-backup-confirmed"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      stored: localStorage.getItem('moaplan.backup.confirmedAt'),
    }));
    rec(
      "⑤ 게스트 백업 확인 — '다운로드 폴더에 저장했어요' → '파일 저장 확인됨'(기기 기록)",
      hasConfirm > 0 && /확인됨/.test(confirmed2.text) && Boolean(confirmed2.stored),
      `버튼=${hasConfirm} · "${confirmed2.text}" · stored=${Boolean(confirmed2.stored)}`,
    );
    await shot('05b-guest-backup-confirm');
    const sheetClose2 = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await sheetClose2.count()) await sheetClose2.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ⓪·③ v23.60 ②③ — 일정이 생긴 홈: 칩은 사라지고 백업 한 줄만 · 둘째 줄은 잘리지 않는다 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const denseHome = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const state = document.querySelector('[data-testid="home-guest-backup-state"]');
    const cs = state ? getComputedStyle(state) : null;
    const passEl = Array.from(document.querySelectorAll('button')).find((b) => /팀 패스|패스 사용 중/.test(b.textContent ?? ''));
    return {
      chip: box('[data-testid="home-store-chip"]'),
      nudge: box('[data-testid="home-guest-backup-nudge"]'),
      statsLine: (document.querySelector('main section p')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      pass: passEl ? { top: Math.round(passEl.getBoundingClientRect().top), bottom: Math.round(passEl.getBoundingClientRect().bottom) } : null,
      stateText: (state?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      stateH: state ? Math.round(state.getBoundingClientRect().height) : null,
      stateClip: state ? state.scrollHeight - state.clientHeight : null,
      stateWide: state ? state.scrollWidth - state.clientWidth : null,
      ellipsis: cs ? cs.textOverflow : null,
      stateEndsWith: (state?.textContent ?? '').trim().slice(-6),
      firstCard: box('[data-testid="plan-card"]'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '⓪ 홈(일정 있음) — 저장 칩은 사라지고 백업 한 줄만 남는다(첫 화면 밀도)',
    denseHome.chip === null && Boolean(denseHome.nudge) && denseHome.scrollW <= 390,
    `chip=${denseHome.chip ? '있음' : '없음'} nudge=${Boolean(denseHome.nudge)} · 문장줄="${denseHome.statsLine.slice(0, 40)}"`,
  );
  rec(
    '⓪ 홈 상단 — 팀 패스 칩과 백업 카드가 겹치지 않고 첫 카드가 화면 안에 남는다',
    Boolean(denseHome.pass) && Boolean(denseHome.nudge) && (denseHome.pass?.bottom ?? 999) < (denseHome.nudge?.top ?? 0) && Boolean(denseHome.firstCard) && (denseHome.firstCard?.top ?? 9999) < 800,
    `패스 ${denseHome.pass?.top}~${denseHome.pass?.bottom} · 백업 ${denseHome.nudge?.top} · 첫카드 ${denseHome.firstCard?.top}`,
  );
  rec(
    '③ 홈 백업 둘째 줄이 잘리지 않는다(말줄임·클리핑 0) · 상태를 끝까지 읽을 수 있다',
    Boolean(denseHome.stateText) && (denseHome.stateClip ?? 1) <= 1 && (denseHome.stateWide ?? 1) <= 1 && denseHome.ellipsis !== 'ellipsis' && /이어가요$/.test(denseHome.stateEndsWith) && (denseHome.stateH ?? 0) <= 40,
    `"${denseHome.stateText}" · h=${denseHome.stateH} clip=${denseHome.stateClip} wide=${denseHome.stateWide} overflow=${denseHome.ellipsis}`,
  );
  await shot('04b-home-density');

  /* ④ 페이월 — 무료/유료 경계 한 화면 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const pay = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky');
    const hint = document.querySelector('[data-testid="pro-option-team"] p.text-brand-700');
    const fb = foot ? foot.getBoundingClientRect() : null;
    return {
      free: box('[data-testid="pro-free-forever"]'),
      unlocks: box('[data-testid="pro-pass-unlocks"]'),
      glance: box('[data-testid="pro-compare-glance"]'),
      baseline: box('[data-testid="pro-free-baseline"]'),
      money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
      compareOpen: document.querySelector('[data-testid="pro-compare-toggle"]')?.hasAttribute('open') ?? null,
      hintOverlap: hint && fb ? Math.max(0, Math.round(hint.getBoundingClientRect().bottom - fb.top)) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "④ 페이월 — '계속 무료' 4가지가 접히지 않고 보인다",
    Boolean(pay.free) && /실시간 위치 공유/.test(pay.free?.text ?? '') && /일정 공유/.test(pay.free?.text ?? '') && /기본 지도/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? ''),
    pay.free?.text?.slice(0, 70) ?? '없음',
  );
  rec(
    "④ 페이월 — '패스에서 열려요' 다섯 경계가 보인다",
    Boolean(pay.unlocks) && ['AI 10초 코스 2회 이후', '영수증 AI 스캔 3장 이후', '정산 CSV·PDF·복사', '오프라인 팩 저장·열람', '포토북 30장 이후'].every((t) => (pay.unlocks?.text ?? '').includes(t)),
    pay.unlocks?.text?.slice(0, 120) ?? '없음',
  );
  const betaChip = await p
    .evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky');
      const note = document.querySelector('[data-testid="pro-beta-note"]');
      return {
        chip: box('[data-testid="pro-cta-beta-chip"]'),
        note: box('[data-testid="pro-beta-note"]'),
        cta: box('[data-testid="pro-trial-start"]'),
        footTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
        noteHasBeta: /베타/.test(note?.textContent ?? ''),
      };
    })
    .catch(() => null);
  const ctaState = await p
    .evaluate(() => {
      const btn = document.querySelector('[data-testid="pro-trial-start"]');
      const note = document.querySelector('[data-testid="pro-beta-note"]');
      return {
        cta: (btn?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        note: (note?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      };
    })
    .catch(() => null);
  rec(
    "④ 페이월 CTA — 라벨 '베타 기간 무료로 써 보기' · 아래 한 줄 '지금 결제 없음 · 정식 요금은 출시 때 따로 안내'",
    /(결제 없이 30일 무료 체험 켜기|베타 기간 무료로 써 보기)/.test(ctaState?.cta ?? '') && /지금 결제 없음/.test(ctaState?.note ?? '') && /출시 때 따로 안내/.test(ctaState?.note ?? ''),
    `CTA="${ctaState?.cta}" · 고지="${ctaState?.note}"`,
  );
  rec(
    "④ 페이월 CTA — '지금 무료 · 실결제 없음' 칩이 고지와 한 줄, 버튼 아래에 있고 잘리지 않는다",
    Boolean(betaChip?.chip) && /베타/.test(betaChip?.chip?.text ?? '') && /실결제 없음/.test(betaChip?.chip?.text ?? '') &&
      Math.abs((betaChip?.chip?.top ?? -99) - (betaChip?.note?.top ?? -1)) <= 4 &&
      (betaChip?.chip?.top ?? 0) >= (betaChip?.cta?.top ?? 0) && (betaChip?.chip?.top ?? 0) >= (betaChip?.footTop ?? 0) && betaChip?.noteHasBeta === false,
    betaChip ? `칩 ${betaChip.chip?.text}@${betaChip.chip?.top} · 고지@${betaChip.note?.top} · CTA@${betaChip.cta?.top} · 고지속베타=${betaChip.noteHasBeta}` : '없음',
  );
  rec(
    '④ 3,900원 1회 · 5행 상세 기본 접힘 · 옵션 힌트 가림 0 · 넘침 0',
    pay.money === 1 && pay.compareOpen === false && pay.hintOverlap === 0 && pay.scrollW <= 390 && (pay.glance?.w ?? 999) <= 390,
    `금액 ${pay.money}곳 · open=${pay.compareOpen} 힌트겹침=${pay.hintOverlap} 넘침=${pay.scrollW}`,
  );
  /* ④-2 v23.59 ① — 페이월의 '이럴 때 써요' 장면 한 줄 */
  const example = await p
    .evaluate(() => {
      const el = document.querySelector('[data-testid="pro-pass-example"]');
      const det = document.querySelector('[data-testid="pro-compare-toggle"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const card = document.querySelector('[data-testid="pro-compare-glance"]');
      return {
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
        cardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
        inDetails: Boolean(det?.querySelector('[data-testid="pro-pass-example"]')),
      };
    })
    .catch(() => null);
  rec(
    "④ 페이월 — 팀 패스 효용 한 줄이 경계 카드 **위**에서 '무료로 충분 / 정산에 필요'를 가른다",
    Boolean(example) && (example?.h ?? 0) > 0 && /무료로 충분한 것/.test(example?.text ?? '') && /여행 마지막 날 정산에 필요한 것/.test(example?.text ?? '') && /총무/.test(example?.text ?? '') && example?.inDetails === false && (example?.bottom ?? 9999) <= (example?.cardTop ?? 0) + 1,
    example ? `h=${example.h} 줄끝=${example.bottom} < 카드 ${example.cardTop} · ${example.text.slice(0, 70)}` : '없음',
  );
  /* v23.62 촬영 함정(v23.60 Gemini 오독) 대비 — 페이월 컷은 **시트를 맨 위로 되돌린 뒤** 찍는다.
     아래로 스크롤한 컷은 헤더가 잘려 '모달이 깨진다'로 오독된다. 고정 CTA 는 sticky 라 맨 위에서도 보인다. */
  await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
    if (sc) sc.scrollTop = 0;
  }).catch(() => undefined);
  await p.waitForTimeout(500);
  await shot('05b-paywall-example');
  /* v23.62 — 페이월 촬영 함정: 시트를 아래로 스크롤한 상태로 찍으면 **헤더가 잘린 채** 남아
     '모달이 깨진다'는 오독을 만든다(v23.60 Gemini 오독). 경계 카드 컷은 시트를 **맨 위로** 되돌린 뒤 찍는다.
     고정 CTA 는 sticky 라 맨 위에서도 화면 아래에 그대로 보인다. */
  await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
    if (sc) sc.scrollTop = 0;
  }).catch(() => undefined);
  await p.waitForTimeout(500);
  const payHead = await p
    .evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const h = dlg?.querySelector('h2, [data-testid="pro-title"]');
      const btn = document.querySelector('[data-testid="pro-trial-start"]');
      return {
        title: (h?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        headTop: h ? Math.round(h.getBoundingClientRect().top) : null,
        dlgTop: dlg ? Math.round(dlg.getBoundingClientRect().top) : null,
        cta: (btn?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      };
    })
    .catch(() => null);
  rec(
    '④ 페이월 — 시트를 맨 위로 되돌린 컷에서 헤더가 잘리지 않고 CTA 도 함께 보인다(오독 방지)',
    Boolean(payHead?.title) && /이 일정 하나/.test(payHead?.title ?? '') && (payHead?.headTop ?? 0) >= (payHead?.dlgTop ?? 0) && /(결제 없이 30일 무료 체험 켜기|베타 기간 무료로 써 보기)/.test(payHead?.cta ?? ''),
    payHead ? `header="${payHead.title}"@${payHead.headTop}(시트 ${payHead.dlgTop}) · CTA="${payHead.cta}"` : '없음',
  );
  await shot('05-paywall-boundary');
  const close = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await close.count()) await close.click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 마이 버전 */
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
  if (!bodyText.includes('v23.62') && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑤ 마이 버전 표기(라이브 번들)', bodyText.includes(LABEL), bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '없음');
  /* v23.62 ④ — 게스트의 저장 방식은 '클라우드 동기화됨'이 아니라 사실대로 '이 기기와 서버에 임시 저장' */
  const storageRow = await p
    .evaluate(() => {
      const rows = [...document.querySelectorAll('button, [role="button"]')];
      const hit = rows.find((el) => /데이터 저장 방식|저장 방식/.test(el.textContent ?? ''));
      return hit ? (hit.textContent ?? '').replace(/\s+/g, ' ').trim() : null;
    })
    .catch(() => null);
  rec(
    "④ 마이 저장 방식(게스트) — '이 기기와 서버에 임시 저장' 사실 문구 · '클라우드 동기화됨' 아님",
    /임시 저장/.test(storageRow ?? '') && !/클라우드 동기화됨/.test(storageRow ?? ''),
    storageRow ?? '없음',
  );
  await shot('06-me-version');

  /* ⑥ pageerror */
  rec('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
    rec('⑦ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑦ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(
    path.join(OUT, 'shots.json'),
    JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, consoleErrors: consoleErrors.slice(0, 6), cleanup }, null, 1),
  );
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.62 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
