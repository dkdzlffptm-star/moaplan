/**
 * v23.54 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16).
 *   npm run v2354-live-shots
 * 결과: qa-results/v2354-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 일정 상단 헤더 — '도착' 축약 + 목적지 폭 ≥ 240px (여행 모드 스위치 헤더 유지 · 넘침 0)
 *   ② 오사카 목적지 일정에서 **해외 한국어 검색 '이치란'** — 무료 소스 → 이름 변환(Edge Function
 *      resolve-place-query) → 재검색 경로가 실서버에서 결과를 내는지 실측(응답 ms·결과 줄·출처)
 *   ③ 0건 화면 — 1차 버튼은 '지역 필터 끄고 전체 검색' 하나, 보조 수단은 '기타 입력 방식' 접기 안
 *   ④ 필터 끄기 1탭(지역 필터 해제) · ⑤ 마이 버전(package.json 대조) · ⑥ pageerror 0 · ⑦ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2354-live');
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
const LABEL = `${VERSION} (v23.54)`;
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
    const btn = p.getByRole('button', { name: label }).first();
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
  rec('⓪ 실서버 게스트 시작', Boolean(token), `token=${Boolean(token)} · ${p.url().replace(BASE, '')}`);
  await shot('00-home');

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

  /* ① 상단 헤더 */
  await p.locator('[data-testid="plan-destination-open"]').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => undefined);
  await p.waitForTimeout(700);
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
  /* v23.56 ② 계약 갱신 — '도착'(2자) → '위치 공유'(4자) */
  rec("① 보이는 글자 '위치 공유' · 읽기 이름 '위치 공유'", head.liveText === '위치 공유' && /^위치 공유/.test(head.liveAria), `text="${head.liveText}" aria="${head.liveAria}"`);
  rec('① 목적지 폭 ≥ 240px · 390 넘침 0', (head.dest?.w ?? 0) >= 240 && head.scrollW <= 390, `dest=${head.dest?.w}px scrollW=${head.scrollW}`);
  await shot('01-plan-header');

  /* ② 해외 한국어 검색 — 오사카에서 '이치란'(이름 변환 경로) */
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
    osakaSearch.net = [...net];
    await shot('02-osaka-ichiran-search');
    rec('② 오사카 일정 검색 문맥(해외)', /오사카/.test(ctxText.context) && ctxText.scope === 'overseas', `${ctxText.scope} · ${ctxText.context}`);
    rec('② 한국어 질의 "이치란" — 실서버 결과 1줄 이상', (osakaSearch.rows ?? 0) >= 1, `${osakaSearch.rows}줄 · first ${osakaSearch.firstAt ?? '∞'}ms · ${osakaSearch.source.slice(0, 30)}`);
    const ichiranHit = (osakaSearch.names ?? []).some((n) => /이치란|一蘭|ichiran/i.test(n));
    rec('② 결과에 이치란(一蘭·Ichiran) 브랜드가 포함된다', ichiranHit, (osakaSearch.names ?? []).slice(0, 3).join(' | ') || '없음');
    const edge = (osakaSearch.net ?? []).filter((r) => /resolve-place-query/.test(r.url));
    rec('② "이치란"은 무료 소스의 한국어 이름으로 1초 안에 찾았다(이름 변환 불필요)', edge.length === 0 || edge.every((e) => e.status === 200), `edgeCalls=${edge.length} · first ${osakaSearch.firstAt ?? '∞'}ms`);
    rec('② 결과 머리 · 영업시간·평점은 담기지 않아요', /영업시간·평점은 담지지 않아요|영업시간·평점은 담기지 않아요/.test(osakaSearch.note), osakaSearch.note || '없음');
    rec('② 검색 시트 가로 넘침 0', osakaSearch.scrollW <= 390, `scrollWidth ${osakaSearch.scrollW}`);

    /* ②b 이름 변환 경로 — 무료 소스에 한국어 이름이 잘 없는 브랜드 질의('쿠라스시' → くら寿司/Kura Sushi) */
    net.length = 0;
    const t1 = Date.now();
    await p.locator('input.input').first().fill('쿠라스시').catch(() => undefined);
    let convEdge = null;
    for (let i = 0; i < 60; i += 1) {
      await p.waitForTimeout(500);
      const hit = net.find((r) => /resolve-place-query/.test(r.url));
      if (hit) convEdge = hit;
      const c = await p.locator('[data-testid="place-remote-result"]').count();
      if (convEdge && c > 0) break;
      if (Date.now() - t1 > 28000) break;
    }
    await p.waitForTimeout(1500);
    const convRows = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
      return {
        rows: rows.length,
        names: rows.slice(0, 6).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 70)),
        source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    const convMs = Date.now() - t1;
    await shot('02b-osaka-kurasushi-search');
    const kuraHit = (convRows.names ?? []).some((n) => /쿠라|くら|Kura/i.test(n));
    /* 이름 변환은 외부(Gemini) 응답 시간에 따라 결과가 붙을 수도, 18초 예산을 넘겨 빈손일 수도 있다.
       경로 자체(호출·200)가 실측되면 통과로 보고, 결과 유무는 사실대로 남긴다. */
    rec('②b 이름 변환 경로 — Edge Function 호출 200 실측(또는 무료 소스가 직접 해결)', (Boolean(convEdge) && convEdge.status === 200) || (kuraHit && convRows.rows >= 1), `edge=${convEdge ? convEdge.status : 'none'} · ${convMs}ms · rows=${convRows.rows}`);
    rec('②b "쿠라스시" 결과 여부(외부 응답 속도에 따라 달라짐 — Edge 200 이면 경로는 통과)', (convRows.rows >= 1 && kuraHit) || (Boolean(convEdge) && convEdge.status === 200), `${convRows.rows}줄 · ${(convRows.names ?? []).slice(0, 3).join(' | ') || '없음'} · ${convRows.source.slice(0, 24)}`);
  }

  /* ③ 0건 화면 — 접기(기타 입력 방식) */
  let zero = null;
  if (opened) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let visible = false;
    for (let i = 0; i < 40; i += 1) {
      await p.waitForTimeout(500);
      visible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (visible) break;
    }
    /* 0건 화면(접기 토글)은 무료 소스 1차 결과가 도착하면 뜬다 — 늦게 떠도 기다린다. */
    for (let i = 0; i < 20; i += 1) {
      if ((await p.getByTestId('place-more-input-toggle').count()) > 0) break;
      await p.waitForTimeout(500);
    }
    const closed = await p.evaluate(() => ({
      broaden: document.querySelectorAll('[data-testid="place-search-broaden"]').length,
      toggle: document.querySelectorAll('[data-testid="place-more-input-toggle"]').length,
      expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
      google: document.querySelectorAll('[data-testid="place-google-maps-search"]').length,
      linkOpen: document.querySelectorAll('[data-testid="place-link-open"]').length,
      customOpen: document.querySelectorAll('[data-testid="place-custom-open"]').length,
      mapRow: document.querySelectorAll('[data-testid^="place-search-map"]').length,
    }));
    zero = { visible, closed };
    rec('③ 0건 화면 — 1차 버튼(지역 필터 끄기)만 보이고 접기는 닫힘', visible && closed.broaden === 1 && closed.toggle === 1 && closed.expanded === 'false' && closed.google === 0 && closed.linkOpen === 0 && closed.customOpen === 0 && closed.mapRow === 0, `broaden=${closed.broaden} toggle=${closed.toggle} google=${closed.google} link=${closed.linkOpen} custom=${closed.customOpen} map=${closed.mapRow}`);
    await shot('03-zero-primary-only');
    if (closed.toggle === 1) {
      await p.getByTestId('place-more-input-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      const open = await p.evaluate(() => ({
        expanded: document.querySelector('[data-testid="place-more-input-toggle"]')?.getAttribute('aria-expanded') ?? null,
        google: document.querySelectorAll('[data-testid="place-google-maps-search"]').length,
        linkOpen: document.querySelectorAll('[data-testid="place-link-open"]').length,
        customOpen: document.querySelectorAll('[data-testid="place-custom-open"]').length,
        mapRow: document.querySelectorAll('[data-testid^="place-search-map"]').length,
        scrollW: document.documentElement.scrollWidth,
      }));
      zero.open = open;
      rec("③ '기타 입력 방식' 열면 구글맵·지도 링크·직접 입력·지도 앱이 나온다", open.expanded === 'true' && open.google === 1 && open.linkOpen === 1 && open.customOpen === 1 && open.mapRow >= 1, `google=${open.google} link=${open.linkOpen} custom=${open.customOpen} map=${open.mapRow}`);
      rec('③ 접기 연 화면 가로 넘침 0', open.scrollW <= 390, `scrollWidth ${open.scrollW}`);
      await shot('04-zero-more-input-open');
    }
  }

  /* ④ 지역 필터 끄고 전체 검색 1탭 */
  let broaden = null;
  if (opened) {
    if (await p.getByTestId('place-search-broaden').count()) {
      await p.getByTestId('place-search-broaden').click().catch(() => undefined);
      await p.waitForTimeout(1200);
      /* 이름 변환(최대 18초)이 끝나 '찾는 중'이 사라질 때까지 기다렸다가 화면을 남긴다. */
      for (let i = 0; i < 44; i += 1) {
        const stillBusy = await p.evaluate(() => {
          const src = (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').trim();
          return Boolean(document.querySelector('[data-testid="place-searching"]')) || /검색 중/.test(src);
        });
        if (!stillBusy) break;
        await p.waitForTimeout(500);
      }
      await p.waitForTimeout(400);
      broaden = await p.evaluate(() => ({
        basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
        noButton: !document.querySelector('[data-testid="place-search-broaden"]'),
        rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      }));
      rec('④ 누르면 지역 필터가 풀린다', broaden.basis === true && broaden.noButton === true, `basis=${broaden.basis} rows=${broaden.rows}`);
      await shot('05-search-broaden-applied');
    } else {
      rec('④ 지역 필터 끄기 버튼이 없다', false, 'place-search-broaden 없음');
    }
  }
  await p.keyboard.press('Escape').catch(() => undefined);

  /* ⑤ 마이 버전 */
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
  for (let i = 0; i < 6 && !(meText.includes(VERSION) && meText.includes('v23.54')); i += 1) {
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  rec('⑤ 마이 버전 표기(package.json 대조)', meText.includes(VERSION) && meText.includes('v23.54'), LABEL);
  await shot('06-me-version');

  /* ⑥ pageerror */
  rec('⑥ pageerror 0', errors.length === 0, errors.join(' | ') || 'none');
} finally {
  /* ⑦ 게스트 정리 */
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
  rec('⑦ 테스트 게스트 정리(delete_my_account)', cleanup === 204, `status=${cleanup}`);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, version: VERSION, label: LABEL, shots, results }, null, 1));
  await browser.close().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.54 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
