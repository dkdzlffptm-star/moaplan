/**
 * v23.59 라이브 대표 화면 — 390×844, Vercel 기준.
 *   npm run v2358-live-shots
 * 결과: qa-results/v2358-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ⓪ 홈 · ⓪ 오사카 일정(빈 일정)
 *   ① 장소 담기 → 지도 — 실제 지도(data-map-active)와 폴백 고지 · **구글맵 데모 키 일일 한도 회복 여부 실측**
 *   ② 지도 카드 하단 — 닫힌 한 줄 · '자세히' → 4km 기준
 *   ③ 0건 화면 — '다른 방법으로 추가' 라벨 · 펼치면 리스트형 메뉴
 *   ④ 페이월 — '계속 무료' 4가지 + '패스에서 열려요' 5경계 · 3,900원 1회 · 가림 0
 *   ⑤ 마이 버전(v23.58) · ⑥ pageerror 0 · ⑦ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2359-live');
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
const LABEL = `${VERSION} (v23.61)`;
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
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec('① 지도 — 실제 지도(data-map-active)를 사실대로 기록', ['google', 'kakao', 'basic'].includes(mapState.mapActive), `active="${mapState.mapActive}"`);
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
  await shot(`03-map-${mapState.mapActive || 'unknown'}`);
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
  }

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
      return {
        h: Math.round(r.height),
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
        inDetails: Boolean(det?.querySelector('[data-testid="pro-pass-example"]')),
      };
    })
    .catch(() => null);
  rec(
    "④ 페이월 — 팀 패스 명분 '이럴 때 써요' 장면 한 줄이 접힌 표 밖에 있다",
    Boolean(example) && (example?.h ?? 0) > 0 && /이럴 때 써요/.test(example?.text ?? '') && /총무/.test(example?.text ?? '') && example?.inDetails === false,
    example ? `h=${example.h} · ${example.text.slice(0, 80)}` : '없음',
  );
  await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"] .overflow-y-auto, [role="dialog"]');
    if (dlg) dlg.scrollTop = dlg.scrollHeight;
  }).catch(() => undefined);
  await p.waitForTimeout(400);
  await shot('05b-paywall-example');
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
  if (!bodyText.includes('v23.61') && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑤ 마이 버전 표기(라이브 번들)', bodyText.includes(LABEL), bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '없음');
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
console.log(`\n==== v23.59 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
