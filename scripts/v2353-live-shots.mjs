/**
 * v23.53 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16).
 *   npm run v2353-live-shots
 * 결과: qa-results/v2353-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 일정 상단 컨트롤 — 도착 현황·여행 모드가 한 띠(계약: plan-live-toggle·여행 모드 스위치)
 *   ② 장소 검색 '성수 카페' — 실서버 게스트에서 **카카오 직접 호출**로 5줄 이상이 즉시
 *      (v23.52 라이브 결함: Edge Function 의존으로 20초 대기 후 0건)
 *   ③ 결과 머리 '· 영업시간·평점은 담기지 않아요'
 *   ④ 지도 배지 근거가 열리면 하단 기본 안내가 접힌다
 *   ⑤ 0건 화면의 '지역 필터 끄고 전체 검색' 1탭
 *   ⑥ 마이 버전(package.json 대조) · ⑦ pageerror 0 · ⑧ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2353-live');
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
const LABEL = `${VERSION} (v23.53)`;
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

  /* 새 일정(목적지 미정) — 국내 검색 경로를 그대로 탄다 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1600);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(500);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3200);
    await handleNickname();
    await closeOverlays();
  }
  rec('⓪ 목적지 없는 새 일정 생성', p.url().includes('/plan/'), p.url().replace(BASE, ''));

  /* ① 상단 컨트롤 — 일정 화면 헤더가 실제로 그려질 때까지 기다린 뒤 잰다. */
  await p.locator('[data-testid="plan-destination-open"]').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => undefined);
  await p.waitForTimeout(600);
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
      labelText: (label?.textContent ?? '').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec('① 상단 컨트롤 한 띠 + 계약(도착 현황·여행 모드 스위치)', head.hasGroup && Boolean(head.live) && Boolean(head.sw), `dest=${head.dest?.w}px live=${head.live?.w}px switch=${head.sw?.w}px`);
  rec('① 목적지 폭 ≥ 210px · 390 넘침 0', (head.dest?.w ?? 0) >= 210 && head.scrollW <= 390, `dest=${head.dest?.w}px scrollW=${head.scrollW}`);
  await shot('01-plan-header');

  /* ② 장소 검색 — 라이브 결함 자리 */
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
  let search = null;
  let firstAt = null;
  if (opened) {
    const t0 = Date.now();
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(400);
      const count = await p.locator('[data-testid="place-remote-result"]').count();
      if (count >= 5 && firstAt === null) { firstAt = Date.now() - t0; break; }
    }
    await p.waitForTimeout(900);
    search = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
      return {
        rows: rows.length,
        names: rows.slice(0, 8).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 46)),
        source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        note: (document.querySelector('[data-testid="place-source-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        context: (document.querySelector('[data-testid="place-search-context"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot('02-place-search-kakao');
    rec('② 실서버 장소 검색 5줄 이상(v23.52 라이브 0건 복구)', (search.rows ?? 0) >= 5, `${search.rows}줄 · ${firstAt ?? '∞'}ms · ${search.source.slice(0, 26)}`);
    rec('② 결과 머리 · 영업시간·평점은 담기지 않아요', /영업시간·평점은 담기지 않아요/.test(search.note), search.note || '없음');
    rec('② 검색 시트 가로 넘침 0', search.scrollW <= 390, `scrollWidth ${search.scrollW}`);
  }

  /* 장소 2곳 담기 — 지도 카드·타임라인 화면용 */
  const addFromSearch = async (index) => {
    const rows = p.locator('[data-testid="place-remote-result"]');
    if ((await rows.count()) <= index) return false;
    await rows.nth(index).click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('place-save').count()) {
      await p.getByTestId('place-save').click({ timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(2200);
      return true;
    }
    return false;
  };
  let added = 0;
  if (opened) {
    if (await addFromSearch(0)) added += 1;
    await closeOverlays();
    if (await openPlace()) {
      await p.locator('input.input').first().fill('서울숲').catch(() => undefined);
      await p.waitForTimeout(3200);
      if (await addFromSearch(0)) added += 1;
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(600);
  }
  rec('⓪ 지도·타임라인용 장소 담기', added >= 1, `added=${added}`);

  /* 타임라인 화면 */
  await p.waitForTimeout(900);
  await shot('03-plan-timeline');

  /* ④ 지도 배지 근거 → 하단 안내 접기 */
  /* 지도 카드는 장소가 쌓이면 **이미 펼쳐진 채** 그려진다 — 접혀 있을 때만 '지도 열기'를 누른다. */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  let mapState = null;
  if ((await openMap.count()) || (await p.getByTestId('map-badges').count())) {
    if (await openMap.count()) {
      await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
      await openMap.click().catch(() => undefined);
      await p.waitForTimeout(2600);
    }
    await p.evaluate(() => document.querySelector('[data-testid="map-badges"]')?.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(700);
    const closedMap = await p.evaluate(() => ({
      defaultLine: Boolean(document.querySelector('[data-testid="map-note-default"]')),
      cardH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0),
    }));
    await shot('04-map-badges');
    await p.getByTestId('map-badge-eta').click().catch(() => undefined);
    await p.waitForTimeout(600);
    mapState = await p.evaluate(() => {
      const detail = document.querySelector('[data-testid="map-badge-detail"]');
      const r = detail?.getBoundingClientRect();
      return {
        defaultLine: Boolean(document.querySelector('[data-testid="map-note-default"]')),
        detailText: (detail?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        detailH: Math.round(r?.height ?? 0),
        inView: r ? r.top >= 0 && r.bottom <= window.innerHeight : false,
        cardH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot('05-map-badge-detail');
    rec('④ 근거가 열리면 하단 기본 안내 접힘', mapState.defaultLine === false, `defaultLine=${mapState.defaultLine} · ${closedMap.cardH}→${mapState.cardH}px`);
    rec('④ 근거 문장이 화면 안에(직선·도보 4km/h)', /직선거리/.test(mapState.detailText) && mapState.inView, `${mapState.detailH}px`);
    rec('④ 390 넘침 0', mapState.scrollW <= 390, `scrollWidth ${mapState.scrollW}`);
  } else {
    rec('④ 지도 카드를 열지 못함', false, '지도 열기 없음');
  }

  /* ⑤ 0건 → 지역 필터 끄기 1탭 */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  let broaden = null;
  if (await openPlace()) {
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    let visible = false;
    for (let i = 0; i < 24; i += 1) {
      await p.waitForTimeout(500);
      visible = (await p.getByTestId('place-search-broaden').count()) > 0;
      if (visible) break;
    }
    broaden = { visible };
    if (visible) await shot('06-search-broaden');
    rec('⑤ 0건 화면에 지역 필터 끄기 1탭', visible, `visible=${visible}`);
    if (visible) {
      await p.getByTestId('place-search-broaden').click().catch(() => undefined);
      await p.waitForTimeout(2500);
      const applied = await p.evaluate(() => ({
        basis: Boolean(document.querySelector('[data-testid="place-search-broaden-basis"]')),
        rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      }));
      broaden.applied = applied;
      await shot('07-search-broaden-applied');
      rec('⑤ 누르면 필터가 풀린다', applied.basis === true, `basis=${applied.basis} rows=${applied.rows}`);
    }
  }
  await p.keyboard.press('Escape').catch(() => undefined);

  /* ⑥ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes('v23.53') && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    meText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑥ 마이 버전 표기(package.json 대조)', meText.includes(VERSION) && meText.includes('v23.53'), LABEL);
  await shot('08-me-version');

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
console.log(`\n==== v23.53 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
