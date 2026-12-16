/**
 * v23.56 라이브 대표 화면 — 390×844, Vercel 기준.
 *   npm run v2356-live-shots
 * 결과: qa-results/v2356-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ⓪ 홈 — 게스트 백업 유도 한 줄의 **권유 톤** 문구 → 저장·백업 시트
 *   ① 일정 헤더 — '위치 공유'(4자) · 목적지 ≥ 240px · 여행 모드 스위치 유지 · 넘침 0
 *   ② 해외 이름 변환 대기 — 2단계 카드가 뜬 동안 **출처 줄이 같은 말을 되풀이하지 않는다**(v23.56 ① 핵심)
 *      · '기다리지 않기' 뒤에도 중복 안내가 다시 튀지 않는다
 *   ③ 지도 — data-map-active 사실대로 기록 · OSM 폴백이면 이유·한계 한 줄(map-*-fallback-why)
 *   ④ 페이월 — 한눈 비교 3행(무료 2회·3장 / 팀 패스 출시 후 3,900원·30일·최대 10명)
 *   ⑤ 마이 버전 · ⑥ pageerror 0 · ⑦ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2356-live');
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
const LABEL = `${VERSION} (v23.56)`;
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
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
const net = [];
p.on('response', (res) => {
  const url = res.url();
  if (/resolve-place-query|photon\.komoot|nominatim|wikidata/.test(url)) net.push({ url: url.replace(/\?.*$/, ''), status: res.status() });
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

  /* ⓪ 홈 — 게스트 백업 유도 한 줄(권유 톤) → 저장·백업 시트 */
  const nudge = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⓪ 게스트 백업 유도 한 줄 — 경고가 아니라 권유 톤(백업해 두면 안심)',
    Boolean(nudge) && /게스트 일정, 백업해 두면 안심이에요/.test(nudge?.text ?? '') && /기기를 바꾸거나 앱을 지워도/.test(nudge?.text ?? '') && (nudge?.w ?? 999) <= 390,
    nudge ? `h=${nudge.h} w=${nudge.w} · ${nudge.text.slice(0, 80)}` : '없음(일정 0건이면 안 뜬다)',
  );
  if (nudge) {
    await p.getByTestId('home-guest-backup-nudge').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const sheetOpen = (await p.getByTestId('guest-save-sheet').count()) > 0;
    rec('⓪ 한 줄을 누르면 저장·백업 안내 시트가 열린다', sheetOpen, `sheet=${sheetOpen}`);
    if (sheetOpen) {
      await shot('00b-guest-backup-sheet');
      await p.locator('[data-testid="guest-save-sheet"] button[aria-label="닫기"]').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }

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
  await p.waitForTimeout(900);

  /* ① 헤더 — '위치 공유' + 목적지 폭 */
  const head = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    const group = document.querySelector('[data-testid="plan-top-controls"]');
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
    return {
      hasGroup: Boolean(group),
      dest: box(dest),
      live: box(live),
      sw: box(sw),
      liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      liveAria: live?.getAttribute('aria-label') ?? '',
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "① 헤더 — '위치 공유'(4자) · 읽기 이름 유지 · 여행 모드 스위치",
    head.hasGroup && Boolean(head.live) && Boolean(head.sw) && head.liveText === '위치 공유' && /^위치 공유 \(/.test(head.liveAria),
    `text="${head.liveText}" aria="${head.liveAria}" live=${head.live?.w}px switch=${head.sw?.w}px`,
  );
  rec('① 목적지 폭 ≥ 240px · 390 넘침 0', (head.dest?.w ?? 0) >= 240 && head.scrollW <= 390, `dest=${head.dest?.w}px scrollW=${head.scrollW}`);
  await shot('01-plan-header');

  /* ② 해외 이름 변환 대기 — 2단계 카드와 출처 줄의 중복 제거 */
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
  const opened = await openPlace();
  rec('② 장소 검색 시트 열림', opened, `open=${opened}`);
  let nameStage = null;
  if (opened) {
    const tryNameStage = async (query) => {
      net.length = 0;
      const t1 = Date.now();
      await p.locator('input.input').first().fill(query).catch(() => undefined);
      let seen = null;
      for (let i = 0; i < 110; i += 1) {
        await p.waitForTimeout(250);
        const st = await p.evaluate(() => {
          const el = document.querySelector('[data-testid="place-name-resolving"]');
          return {
            resolving: Boolean(el),
            text: el ? (el.textContent ?? '').replace(/\s+/g, ' ').trim() : '',
            note: (document.querySelector('[data-testid="place-name-resolving-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
            skip: document.querySelectorAll('[data-testid="place-name-wait-skip"]').length,
            other: document.querySelectorAll('[data-testid="place-name-other-way"]').length,
            sourceLines: document.querySelectorAll('[data-testid="place-remote-source"]').length,
            sourceText: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
            searchingBox: document.querySelectorAll('[data-testid="place-searching"]').length,
            rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
            scrollW: document.documentElement.scrollWidth,
          };
        });
        if (st.resolving) {
          seen = { ...st, at: Date.now() - t1 };
          break;
        }
        if (Date.now() - t1 > 26000) break;
      }
      return seen;
    };
    nameStage = await tryNameStage('쿠라스시');
    if (!nameStage) nameStage = await tryNameStage('오사카 라멘');
    if (nameStage) {
      await shot('05-name-resolving');
      rec(
        "② AI 이름 변환 대기 카드가 뜬다('해외 장소 이름 찾는 중…' · 2단계 · 최대 18초)",
        /해외 장소 이름 찾는 중/.test(nameStage.text) && /최대 18초/.test(nameStage.note) && nameStage.skip === 1 && nameStage.other === 1,
        `+${nameStage.at}ms · ${nameStage.text.slice(0, 80)}`,
      );
      rec(
        '② 카드가 떠 있는 동안 출처 줄이 같은 말을 되풀이하지 않는다(중복 스피너 0)',
        nameStage.sourceLines === 0 && nameStage.searchingBox === 0,
        `sourceLines=${nameStage.sourceLines} searchingBox=${nameStage.searchingBox} sourceText="${nameStage.sourceText.slice(0, 40)}"`,
      );
      await p.getByTestId('place-name-wait-skip').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const skipped = await p.evaluate(() => ({
        resolving: document.querySelectorAll('[data-testid="place-name-resolving"]').length,
        searchingBox: document.querySelectorAll('[data-testid="place-searching"]').length,
        sourceLines: document.querySelectorAll('[data-testid="place-remote-source"]').length,
        sourceText: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        broaden: document.querySelectorAll('[data-testid="place-search-broaden"]').length,
        toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      }));
      rec(
        "'기다리지 않기' 뒤 안내가 사라지고 '찾는 중' 상자·출처 줄이 다시 튀지 않는다",
        skipped.resolving === 0 && skipped.searchingBox === 0 && !/이름 찾는 중|전세계 장소 검색 중/.test(skipped.sourceText),
        `resolving=${skipped.resolving} searching=${skipped.searchingBox} source="${skipped.sourceText.slice(0, 40)}" broaden=${skipped.broaden}`,
      );
      await shot('06-name-skipped');
    } else {
      rec("② AI 이름 변환 대기 카드를 관찰하지 못함", false, '무료 소스가 먼저 찾았거나 26초 초과 — 다음 회차에 재시도');
    }

    /* ③ 지도 — data-map-active + 폴백 이유 한 줄 */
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
    rec('③ 장소 하나 담기(지도 화면용)', added, `rows=${rows} added=${added}`);
    await closeOverlays();
    await p.waitForTimeout(600);
    if (added) {
      const openMap = p.locator('[aria-label="지도 열기"]').first();
      if (await openMap.count()) {
        await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
        await openMap.click().catch(() => undefined);
        await p.waitForTimeout(2600);
      }
      await p.evaluate(() => document.querySelector('[data-testid="map-badges"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(800);
      const mapInfo = await p.evaluate(() => ({
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
        badges: (document.querySelector('[data-testid="map-badges"]')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
        fallbackNotice: (document.querySelector('[data-testid="map-route-fallback-notice"], [data-testid="map-picker-fallback-notice"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        whyCount: document.querySelectorAll('[data-testid="map-route-fallback-why"], [data-testid="map-picker-fallback-why"]').length,
        why: (document.querySelector('[data-testid="map-route-fallback-why"], [data-testid="map-picker-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      }));
      await shot('03-map');
      rec('③ 지도 — data-map-active 를 사실대로 기록', ['google', 'kakao', 'basic'].includes(mapInfo.active), `active="${mapInfo.active}" · ${mapInfo.badges}`);
      if (mapInfo.fallbackNotice) {
        rec(
          '③ OSM 폴백 배지 — 왜 기본 지도인지·한계가 한 줄로 붙는다',
          mapInfo.whyCount === 1 && /구글맵이 지금 안 떠서예요/.test(mapInfo.why) && /영업시간·평점은 담기지 않아요/.test(mapInfo.why),
          `why="${mapInfo.why}" · notice="${mapInfo.fallbackNotice.slice(0, 60)}"`,
        );
      } else {
        rec('③ (참고) 폴백 배지 없음 — 구글맵/기본 지도로 정상 표시', mapInfo.active !== '', `active="${mapInfo.active}" (폴백 아님)`);
      }
      rec('③ 지도 화면 가로 넘침 0', mapInfo.scrollW <= 390, `scrollWidth ${mapInfo.scrollW}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  }

  /* ④ 페이월 — 한눈 비교(라이브) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const proChip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await proChip.count()) {
    await proChip.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const paywall = await p.evaluate(() => {
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const r = glance?.getBoundingClientRect();
    return {
      open: Boolean(glance),
      text: (glance?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      w: r ? Math.round(r.width) : null,
      baseline: (document.querySelector('[data-testid="pro-free-baseline"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '④ 라이브 페이월 — 무료 2회·3장 vs 팀 패스(출시 후 유료·30일·최대 10명, 금액 3,900원)가 한 화면',
    paywall.open && /2회/.test(paywall.text) && /3장/.test(paywall.text) && /출시 후 유료 · 30일 · 최대 10명/.test(paywall.text) && /3,900원/.test(paywall.baseline) && (paywall.w ?? 999) <= 390,
    paywall.text.slice(0, 150) || '없음',
  );
  await shot('04-paywall-glance');
  const dlgClose = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await dlgClose.count()) await dlgClose.click().catch(() => undefined);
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
  if (!bodyText.includes('v23.56') && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑤ 마이 버전 표기(라이브 번들)', bodyText.includes(LABEL), bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '없음');
  await shot('07-me-version');

  /* ⑥ pageerror */
  rec('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  /* ⑦ 게스트 정리 — delete_my_account(204) */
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
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, results, shots, net: net.slice(0, 20), cleanup }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.56 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
