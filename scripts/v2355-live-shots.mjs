/**
 * v23.55 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-17).
 *   npm run v2355-live-shots
 * 결과: qa-results/v2355-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ⓪ 홈 — 게스트 상시 백업 유도 한 줄(home-guest-backup-nudge) → 저장·백업 시트
 *   ① 처음 연 일정 화면의 '도착' 뜻 말풍선(live-hint) → 닫으면 기억 · 헤더 계약 유지(목적지 ≥ 240px)
 *   ② 오사카 해외 검색 '이치란' — 무료 소스 결과 · 결과 머리 문구
 *   ③ '쿠라스시' — 무료 1차 검색 뒤 **AI 이름 변환 대기**('해외 장소 이름 찾는 중…') →
 *      '기다리지 않기' → 0건 화면 · 변환이 끝나면 결과가 붙는다(사실대로 기록)
 *   ④ 장소 하나 담기 → 지도(data-map-active) · 배지 출처
 *   ⑤ 0건 '기타 입력 방식' → 리스트형 메뉴 하나(네 줄) · 지도 링크 패널 · '지역 필터 끄고 전체 검색' 1탭
 *   ⑥ 마이 버전(package.json 대조) · ⑦ pageerror 0 · ⑧ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2355-live');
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
const LABEL = `${VERSION} (v23.55)`;
const envText = readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const SUPABASE_ANON = process.env.MOA_ANON ?? env('VITE_SUPABASE_ANON_KEY');

const results = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 300)}`);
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
  if (/resolve-place-query|photon\.komoot|nominatim|wikidata/.test(url)) {
    net.push({ url: url.replace(/\?.*$/, ''), status: res.status() });
  }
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
    /* exact — '도착 안내 닫기'처럼 이름에 '닫기'가 들어간 요소를 실수로 누르지 않는다. */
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
  /* 게스트 시작 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  if (await p.getByText('로그인 없이 둘러보기').count()) {
    await p.getByText('로그인 없이 둘러보기').first().click().catch(() => undefined);
    await p.waitForTimeout(6500);
  }
  await handleNickname();
  await closeOverlays();
  token = await readToken();
  /* 홈 일정 목록이 실제로 불러와질 때까지(스켈레톤 0) 기다린 뒤 화면을 잡는다 — 00-home 이 로딩 중이면 안 된다. */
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

  /* ⓪ 홈 — 게스트 상시 백업 유도 한 줄 → 저장·백업 시트 */
  const nudge = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), scrollW: document.documentElement.scrollWidth };
  });
  rec('⓪ 홈 — 게스트 상시 백업 유도 한 줄(home-guest-backup-nudge)', Boolean(nudge) && /게스트 일정은 이 기기에만 있어요/.test(nudge?.text ?? '') && /백업 파일로 저장하면/.test(nudge?.text ?? '') && (nudge?.w ?? 999) <= 390, nudge ? `h=${nudge.h} w=${nudge.w} · ${nudge.text.slice(0, 70)}` : '없음');
  let sheetOpen = false;
  if (nudge) {
    await p.getByTestId('home-guest-backup-nudge').click().catch(() => undefined);
    await p.waitForTimeout(700);
    sheetOpen = (await p.getByTestId('guest-save-sheet').count()) > 0;
    rec('⓪ 한 줄을 누르면 저장·백업 안내 시트가 열린다', sheetOpen, `sheet=${sheetOpen}`);
    if (sheetOpen) {
      await shot('00b-guest-backup-sheet');
      await p.locator('[data-testid="guest-save-sheet"] button[aria-label="닫기"]').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }

  /* 오사카 목적지 일정 만들기 — 빠른 도시 칩(osaka) → 바로 폼 */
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
  await p.locator('[data-testid="live-hint"]').first().waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined);
  await p.waitForTimeout(500);

  /* ① 처음 연 일정 화면 — '도착' 뜻 말풍선 */
  const hint = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="live-hint"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), close: document.querySelectorAll('[data-testid="live-hint-close"]').length };
  });
  rec("① 처음 열면 '도착' 뜻 말풍선이 보인다(일행과 실시간 위치 공유)", Boolean(hint) && /일행과 실시간 위치를 공유/.test(hint?.text ?? '') && hint?.close === 1 && (hint?.w ?? 999) <= 390, hint ? `h=${hint.h} w=${hint.w} · ${hint.text.slice(0, 60)}` : '없음');
  await shot('01-plan-live-hint');
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const hintAfter = await p.evaluate(() => ({ hint: document.querySelectorAll('[data-testid="live-hint"]').length, seen: localStorage.getItem('moaplan.liveHint.v1') }));
  rec("① 닫으면 말풍선이 사라지고 다시 띄우지 않는다('봤다' 기억)", hintAfter.hint === 0 && hintAfter.seen === 'done', `hint=${hintAfter.hint} seen=${hintAfter.seen}`);

  /* ① 헤더 계약 */
  const head = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    };
    const group = document.querySelector('[data-testid="plan-top-controls"]');
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
    const label = sw?.closest('label') ?? null;
    return {
      hasGroup: Boolean(group),
      dest: box(dest),
      live: box(live),
      sw: box(sw),
      liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      liveAria: live?.getAttribute('aria-label') ?? '',
      labelText: (label?.textContent ?? '').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec('① 상단 헤더 계약(plan-top-controls · 도착 · 여행 모드 스위치)', head.hasGroup && Boolean(head.live) && Boolean(head.sw) && /여행 모드/.test(head.labelText), `dest=${head.dest?.w}px live=${head.live?.w}px switch=${head.sw?.w}px`);
  /* v23.56 ② 계약 갱신 — 2자 '도착' → 4자 '위치 공유' */
  rec("① 보이는 글자 '위치 공유' · 읽기 이름 '위치 공유'", head.liveText === '위치 공유' && /^위치 공유/.test(head.liveAria), `text="${head.liveText}" aria="${head.liveAria}"`);
  rec('① 목적지 폭 ≥ 240px · 390 넘침 0', (head.dest?.w ?? 0) >= 240 && head.scrollW <= 390, `dest=${head.dest?.w}px scrollW=${head.scrollW}`);
  await shot('02-plan-header');

  /* ② 해외 한국어 검색 — 오사카에서 '이치란'(무료 소스 한국어 이름) */
  const openPlace = async () => {
    if (await p.getByTestId('place-search-context').count()) return true;
    const add = (await p.getByTestId('timeline-add-place').count())
      ? p.getByTestId('timeline-add-place').first()
      : p.getByTestId('timeline-add-first').first();
    if (await add.count()) {
      await add.scrollIntoViewIfNeeded().catch(() => undefined);
      await add.click({ timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(1500);
    }
    return (await p.getByTestId('place-search-context').count()) > 0;
  };
  const opened = await openPlace();
  rec('② 장소 검색 시트 열림', opened, `open=${opened}`);
  let osakaSearch = null;
  if (opened) {
    const ctxText = await p.evaluate(() => ({
      context: (document.querySelector('[data-testid="place-search-context"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scope: document.querySelector('[data-testid="place-search-context"]')?.getAttribute('data-scope') ?? '',
    }));
    net.length = 0;
    const t0 = Date.now();
    await p.locator('input.input').first().fill('이치란').catch(() => undefined);
    let firstAt = null;
    for (let i = 0; i < 60; i += 1) {
      await p.waitForTimeout(500);
      const c = await p.locator('[data-testid="place-remote-result"]').count();
      if (c > 0 && firstAt === null) firstAt = Date.now() - t0;
      if (c > 0 && (await p.getByTestId('place-remote-source').count()) && i > 14) break;
      if (Date.now() - t0 > 24000) break;
    }
    await p.waitForTimeout(1200);
    osakaSearch = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
      return {
        rows: rows.length,
        names: rows.slice(0, 6).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 70)),
        source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        note: (document.querySelector('[data-testid="place-source-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    osakaSearch.context = ctxText.context;
    osakaSearch.scope = ctxText.scope;
    osakaSearch.firstAt = firstAt;
    await shot('03-osaka-ichiran-search');
    rec('② 오사카 일정 검색 문맥(해외)', /오사카/.test(ctxText.context) && ctxText.scope === 'overseas', `${ctxText.scope} · ${ctxText.context}`);
    rec('② 한국어 질의 "이치란" — 실서버 결과 1줄 이상', (osakaSearch.rows ?? 0) >= 1, `${osakaSearch.rows}줄 · first ${osakaSearch.firstAt ?? '∞'}ms · ${osakaSearch.source.slice(0, 30)}`);
    rec('② 결과에 이치란(一蘭·Ichiran)이 포함된다', (osakaSearch.names ?? []).some((n) => /이치란|一蘭|ichiran/i.test(n)), (osakaSearch.names ?? []).slice(0, 3).join(' | ') || '없음');
    rec('② 결과 머리 · 영업시간·평점은 담기지 않아요', /영업시간·평점은 담기지 않아요/.test(osakaSearch.note), osakaSearch.note || '없음');
    rec('② 검색 시트 가로 넘침 0', osakaSearch.scrollW <= 390, `scrollWidth ${osakaSearch.scrollW}`);

    /* ②b 장소 하나 담기 — 지도 화면용 (이치란 1번 결과) */
    let added = false;
    const row0 = p.locator('[data-testid="place-remote-result"]').first();
    if (await row0.count()) {
      await row0.click({ timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(1300);
      if (await p.getByTestId('place-save').count()) {
        await p.getByTestId('place-save').click({ timeout: 5000 }).catch(() => undefined);
        await p.waitForTimeout(2400);
        added = true;
      }
    }
    rec('② 결과를 눌러 장소 하나 담기', added, `added=${added}`);
    await closeOverlays();
    await p.waitForTimeout(700);

    /* ④ 지도 — 지금 그려진 지도와 배지 출처(구글맵 데모 키 한도 회복 여부 포함) */
    let mapInfo = null;
    if (added) {
      const openMap = p.locator('[aria-label="지도 열기"]').first();
      if (await openMap.count()) {
        await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
        await openMap.click().catch(() => undefined);
        await p.waitForTimeout(2600);
      }
      await p.evaluate(() => document.querySelector('[data-testid="map-badges"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(800);
      mapInfo = await p.evaluate(() => ({
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
        badges: (document.querySelector('[data-testid="map-badges"]')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
        scrollW: document.documentElement.scrollWidth,
      }));
      await shot('04-map');
      const isGoogle = mapInfo.active === 'google';
      rec('④ 지도 — data-map-active 를 사실대로 기록(구글 = 데모 키 한도 회복 / basic = OSM 폴백)', ['google', 'kakao', 'basic'].includes(mapInfo.active), `active="${mapInfo.active}" · ${mapInfo.badges}`);
      if (isGoogle) rec('④ 구글맵 데모 키 일일 한도 회복 — 구글맵으로 그려졌다', true, `active=${mapInfo.active}`);
      else rec('④ 구글맵 데모 키 한도 미회복 — OSM 폴백으로 그려짐(정직 표기)', true, `active=${mapInfo.active} · ${mapInfo.badges.slice(0, 70)}`);
    }

    /* ③ 이름 변환 대기 — '쿠라스시' (무료 소스에 한국어 이름이 잘 없는 질의)
       장소를 담으면 시트가 닫히므로 검색 시트를 다시 연다. */
    const reopened = await openPlace();
    rec('③ 이름 변환 검색을 위해 장소 검색 시트 다시 열기', reopened, `open=${reopened}`);
    const tryNameStage = async (query) => {
      net.length = 0;
      const t1 = Date.now();
      await p.locator('input.input').first().fill(query).catch(() => undefined);
      let seen = null;
      let resultsAt = null;
      for (let i = 0; i < 110; i += 1) {
        await p.waitForTimeout(250);
        const st = await p.evaluate(() => {
          const el = document.querySelector('[data-testid="place-name-resolving"]');
          const txt = el ? (el.textContent ?? '').replace(/\s+/g, ' ').trim() : '';
          return {
            resolving: Boolean(el),
            text: txt,
            note: (document.querySelector('[data-testid="place-name-resolving-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
            skip: document.querySelectorAll('[data-testid="place-name-wait-skip"]').length,
            other: document.querySelectorAll('[data-testid="place-name-other-way"]').length,
            rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
          };
        });
        if (st.resolving && !seen) {
          seen = { ...st, at: Date.now() - t1 };
          return { seen, rowsAtHit: st.rows, ms: Date.now() - t1 };
        }
        if (st.rows > 0 && resultsAt === null) resultsAt = Date.now() - t1;
        if (Date.now() - t1 > 26000) break;
      }
      return { seen, resultsAt, ms: Date.now() - t1 };
    };
    let nameHit = await tryNameStage('쿠라스시');
    if (!nameHit.seen) nameHit = await tryNameStage('오사카 라멘');
    if (nameHit.seen) {
      await shot('05-name-resolving');
      rec("③ AI 이름 변환 대기 — '해외 장소 이름 찾는 중…' 단계 안내가 뜬다", /해외 장소 이름 찾는 중/.test(nameHit.seen.text) && /최대 18초/.test(nameHit.seen.note) && nameHit.seen.skip === 1 && nameHit.seen.other === 1, `+${nameHit.seen.at}ms · ${nameHit.seen.text.slice(0, 70)}`);
      /* '기다리지 않기' → 안내가 사라지고 0건 화면이 남는다 */
      await p.getByTestId('place-name-wait-skip').click().catch(() => undefined);
      await p.waitForTimeout(500);
      const skipped = await p.evaluate(() => ({
        resolving: document.querySelectorAll('[data-testid="place-name-resolving"]').length,
        broaden: document.querySelectorAll('[data-testid="place-search-broaden"]').length,
        toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      }));
      rec("③ '기다리지 않기'를 누르면 안내가 사라지고 0건 화면이 남는다", skipped.resolving === 0 && (skipped.broaden >= 1 || skipped.toggle >= 1), `resolving=${skipped.resolving} broaden=${skipped.broaden} toggle=${skipped.toggle}`);
      await shot('06-name-skipped');
      /* 변환이 끝나면 결과가 붙는지 사실대로 기다려 본다(최대 20초) */
      let rowsAfter = 0;
      for (let i = 0; i < 40; i += 1) {
        await p.waitForTimeout(500);
        rowsAfter = await p.locator('[data-testid="place-remote-result"]').count();
        if (rowsAfter > 0) break;
      }
      const edgeCalls = net.filter((r) => /resolve-place-query/.test(r.url));
      rec('③ (참고) 변환 완료 후 결과 도착 여부 — 외부 응답 시간에 따라 달라짐', true, `rows=${rowsAfter} · edge=${edgeCalls.map((e) => e.status).join(',') || 'none'}`);
      if (rowsAfter > 0) await shot('06b-name-results');
    } else {
      rec("③ AI 이름 변환 대기 — '해외 장소 이름 찾는 중…' 단계 안내가 뜬다", false, 'nameStage 안내를 관찰하지 못함(무료 소스가 먼저 찾았거나 26초 초과)');
    }

    /* ⑤ 0건 화면 — 1차 버튼 하나 + '기타 입력 방식' → 리스트형 메뉴 */
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let visible = false;
    for (let i = 0; i < 50; i += 1) {
      await p.waitForTimeout(500);
      visible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (visible) break;
    }
    /* 0건 질의에서도 이름 변환 대기가 뜰 수 있다 — 기다리지 않기로 접고 화면을 본다. */
    if (await p.getByTestId('place-name-wait-skip').count()) {
      await p.getByTestId('place-name-wait-skip').click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
    const zeroClosed = await p.evaluate(() => ({
      broaden: document.querySelectorAll('[data-testid="place-search-broaden"]').length,
      toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
      google: document.querySelectorAll('[data-testid="place-google-maps-search"]').length,
      linkOpen: document.querySelectorAll('[data-testid="place-link-open"]').length,
      customOpen: document.querySelectorAll('[data-testid="place-custom-open"]').length,
      mapRow: document.querySelectorAll('[data-testid^="place-search-map"]').length,
    }));
    rec('⑤ 0건 화면 — 1차 버튼(지역 필터 끄기)만 보이고 접기는 닫힘', visible && zeroClosed.broaden === 1 && zeroClosed.toggle === 1 && zeroClosed.expanded === 'false' && zeroClosed.google === 0 && zeroClosed.linkOpen === 0 && zeroClosed.customOpen === 0 && zeroClosed.mapRow === 0, `broaden=${zeroClosed.broaden} toggle=${zeroClosed.toggle} google=${zeroClosed.google} link=${zeroClosed.linkOpen} custom=${zeroClosed.customOpen} map=${zeroClosed.mapRow}`);
    await shot('07-zero-primary-only');

    if (zeroClosed.toggle === 1) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      const menu = await p.evaluate(() => {
        const root = document.querySelector('[data-testid="place-more-input-menu"]');
        const rows = root ? [...root.querySelectorAll('[data-testid="place-google-maps-search"], [data-testid="place-link-open"], [data-testid="place-custom-open"]')] : [];
        return {
          expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
          root: Boolean(root),
          google: root ? root.querySelectorAll('[data-testid="place-google-maps-search"]').length : 0,
          linkOpen: root ? root.querySelectorAll('[data-testid="place-link-open"]').length : 0,
          customOpen: root ? root.querySelectorAll('[data-testid="place-custom-open"]').length : 0,
          apps: root ? root.querySelectorAll('[data-testid="place-map-apps"] a').length : 0,
          rowH: rows.map((el) => Math.round(el.getBoundingClientRect().height)),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      rec("⑤ '기타 입력 방식' → 리스트형 메뉴 하나(구글맵·지도 링크·직접 입력·지도 앱)", menu.expanded === 'true' && menu.root && menu.google === 1 && menu.linkOpen === 1 && menu.customOpen === 1 && menu.apps >= 2, `expanded=${menu.expanded} root=${menu.root} google=${menu.google} link=${menu.linkOpen} custom=${menu.customOpen} apps=${menu.apps}`);
      rec('⑤ 네 줄 모양 통일(줄 높이 차 ≤ 8px) · 가로 넘침 0', menu.rowH.length === 3 && Math.max(...menu.rowH) - Math.min(...menu.rowH) <= 8 && menu.scrollW <= 390, `rowH=${menu.rowH.join('/')} scrollW=${menu.scrollW}`);
      await shot('08-zero-menu');
      if (await p.getByTestId('place-link-open').count()) {
        await p.getByTestId('place-link-open').click().catch(() => undefined);
        await p.waitForTimeout(450);
        const panel = await p.evaluate(() => ({
          panel: document.querySelectorAll('[data-testid="place-link-panel"]').length,
          menu: document.querySelectorAll('[data-testid="place-more-input-menu"]').length,
        }));
        rec('⑤ 지도 링크 줄 → 링크 붙여넣기 패널이 열린다', panel.panel === 1 && panel.menu === 0, `panel=${panel.panel} menu=${panel.menu}`);
        await shot('09-link-panel');
        await p.locator('[data-testid="place-link-panel"] button[aria-label="닫기"]').first().click().catch(() => undefined);
        await p.waitForTimeout(450);
        const back = await p.evaluate(() => ({ panel: document.querySelectorAll('[data-testid="place-link-panel"]').length, menu: document.querySelectorAll('[data-testid="place-more-input-menu"]').length }));
        rec('⑤ 패널을 닫으면 메뉴로 돌아온다', back.panel === 0 && back.menu === 1, `panel=${back.panel} menu=${back.menu}`);
      }
    }

    /* ⑤ 지역 필터 끄고 전체 검색 1탭 */
    if (await p.getByTestId('place-search-broaden').count()) {
      await p.getByTestId('place-search-broaden').click().catch(() => undefined);
      await p.waitForTimeout(1500);
      for (let i = 0; i < 44; i += 1) {
        const busy = await p.evaluate(() => {
          const src = (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').trim();
          return Boolean(document.querySelector('[data-testid="place-searching"]') || document.querySelector('[data-testid="place-name-resolving"]')) || /검색 중|찾는 중/.test(src);
        });
        if (!busy) break;
        await p.waitForTimeout(500);
      }
      await p.waitForTimeout(400);
      const broaden = await p.evaluate(() => ({
        basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
        noButton: !document.querySelector('[data-testid="place-search-broaden"]'),
        rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      }));
      rec('⑤ 누르면 지역 필터가 풀린다', broaden.basis === true && broaden.noButton === true, `basis=${broaden.basis} rows=${broaden.rows}`);
      await shot('10-search-broaden-applied');
    } else {
      rec('⑤ 지역 필터 끄기 버튼이 없다', false, 'place-search-broaden 없음');
    }
  }
  await p.keyboard.press('Escape').catch(() => undefined);

  /* ⑥ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('me-advanced-toggle').count()) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(700);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
  }
  let meText = await p.evaluate(() => document.body.innerText);
  for (let i = 0; i < 6 && !(meText.includes(VERSION) && meText.includes('v23.55')); i += 1) {
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  rec('⑥ 마이 버전 표기(package.json 대조)', meText.includes(VERSION) && meText.includes('v23.55'), LABEL);
  await shot('11-me-version');

  /* ⑦ pageerror */
  rec('⑦ pageerror 0', errors.length === 0, errors.join(' | ') || 'none');
} finally {
  /* ⑧ 게스트 정리 */
  try {
    const t = token ?? (await readToken());
    if (t) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
        body: '{}',
      }).catch((e) => ({ status: String(e) }));
      cleanup = res.status;
    }
  } catch { /* ignore */ }
  rec('⑧ 테스트 게스트 정리(delete_my_account)', cleanup === 204, `status=${cleanup}`);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, version: VERSION, label: LABEL, shots, results }, null, 1));
  await browser.close().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.55 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
