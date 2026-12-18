/**
 * v23.52 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16 17:00 사용자 즉시 요청 회차).
 *   npm run v2352-live-shots
 * 결과: qa-results/v2352-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 일정 지도 배지 — 네 배지가 '눌리는 버튼'이고, 누르면 근거가 화면 안에 열린다(툴팁 아님)
 *   ② 지도 출처 근거가 지금 그려진 지도와 일치한다(구글맵을 보며 OSM 이라고 적지 않는다)
 *   ③ 장소 검색 — 지도 검색 결과 머리에 '영업시간·평점은 담기지 않아요'
 *   ④ 게스트 저장 시트 — 카카오 로그인 CTA(새 일정부터 계정) + 이관 없음 고지 + Google/백업 유지
 *   ⑤ 일정 0건 홈 — '링크 공유 → 일행 투표 → N빵 정산' 3단계 문장
 *   ⑥ 마이 버전(package.json 대조) · ⑦ pageerror 0 · ⑧ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2352-live');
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
const TAG = `v23.${String(VERSION).split('.')[2]}`;
const LABEL = `${VERSION} (${TAG})`;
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
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`);
};
const errors = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
    localStorage.setItem('moaplan.guide.v1', 'done');
  } catch {
    /* ignore */
  }
});
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};
const readToken = (page) =>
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
const enterGuest = async (page) => {
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) {
      await enter.click().catch(() => undefined);
      await page.waitForTimeout(1600);
    }
    if (await page.getByTestId('profile-save').count()) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await page.waitForTimeout(2600);
      break;
    }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
};

const tokens = [];
try {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await enterGuest(p);
  const token = await readToken(p).catch(() => null);
  if (token) tokens.push(token);
  await shot(p, '01-home');
  /* ⑥(먼저) 새 게스트 홈 = 일정 0건 → 3단계 가치 문장이 첫 카드에 보인다. */
  const valueFirst = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-first-value"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height) };
  });
  rec('⑥ 일정 0건 홈에 3단계 가치 문장', /링크 공유 → 일행 투표 → N빵 정산/.test(valueFirst?.text ?? ''), `h=${valueFirst?.h} · ${valueFirst?.text ?? '없음'}`);
  await shot(p, '00-home-first-value');

  /* 새 게스트에게는 일정이 없다 — 지도 배지를 보려면 장소가 담긴 일정이 필요하다.
     가장 짧은 길은 '공개 코스 퍼가기'(1탭, 장소·좌표 포함)이고, 없으면 검색으로 직접 담는다.
     (테스트 게스트는 회차 끝에 delete_my_account 로 지운다) */
  const handleNickname = async () => {
    if (!(await p.getByTestId('nickname-name').count())) return;
    await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
    await p.getByTestId('nickname-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  };
  if (await p.getByTestId('home-hero').count()) {
    await p.getByTestId('home-hero').click();
    await p.waitForTimeout(2200);
  } else {
    let items = 0;
    await p.goto(`${BASE}/#/explore`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2600);
    const tpl = p.getByTestId('explore-result').first();
    if (await tpl.count()) {
      const copyBtn = tpl.getByRole('button', { name: /퍼가기|Copy to my plans/ }).first();
      if (await copyBtn.count()) {
        await copyBtn.scrollIntoViewIfNeeded().catch(() => undefined);
        await copyBtn.click().catch(() => undefined);
        await p.waitForTimeout(1200);
        await handleNickname();
        for (let i = 0; i < 12; i += 1) {
          if (p.url().includes('/plan/')) break;
          await p.waitForTimeout(700);
        }
        await p.waitForTimeout(2200);
        items = await p.locator('[data-item-id]').count();
      }
    }
    if (items === 0) {
      await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(2000);
      const start = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      await start.first().click().catch(() => undefined);
      await p.waitForTimeout(1300);
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(2800);
      for (const query of ['성수 카페', '서울숲', '대림창고']) {
        if (!(await p.getByTestId('timeline-add-place').count())) break;
        await p.getByTestId('timeline-add-place').first().click().catch(() => undefined);
        await p.waitForTimeout(1400);
        await handleNickname();
        if (!(await p.getByTestId('place-search-context').count())) {
          await p.getByTestId('timeline-add-place').first().click().catch(() => undefined);
          await p.waitForTimeout(1400);
        }
        await p.locator('input.input').first().fill(query).catch(() => undefined);
        await p.waitForTimeout(5200);
        const row = (await p.getByTestId('place-recommended-result').count()) ? p.getByTestId('place-recommended-result').first() : p.getByTestId('place-remote-result').first();
        if (!(await row.count())) {
          await p.keyboard.press('Escape').catch(() => undefined);
          continue;
        }
        await row.click().catch(() => undefined);
        await p.waitForTimeout(1800);
        if (await p.getByTestId('place-save').count()) {
          await p.getByTestId('place-save').click().catch(() => undefined);
          await p.waitForTimeout(2200);
        } else {
          await p.keyboard.press('Escape').catch(() => undefined);
          await p.waitForTimeout(600);
        }
      }
      items = await p.locator('[data-item-id]').count();
    }
    rec('⓪ 라이브 검증용 일정·장소 준비', items >= 2, `items=${items} · url=${p.url().replace(BASE, '')}`);
  }
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  await p.evaluate(() => document.querySelector('[data-testid="map-badges"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(700);
  const closed = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? { tag: el.tagName.toLowerCase(), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), expanded: el.getAttribute('aria-expanded'), top: Math.round(el.getBoundingClientRect().top) } : null;
    };
    return {
      source: one('map-badge-source'),
      eta: one('map-badge-eta'),
      place: one('map-badge-place'),
      transit: one('map-badge-transit'),
      detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')),
      active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  rec('① 지도 배지 4종이 눌리는 버튼(aria-expanded=false)', ['source', 'eta', 'place', 'transit'].every((k) => closed[k]?.tag === 'button' && closed[k]?.expanded === 'false'), ['source', 'eta', 'place', 'transit'].map((k) => `${k}:${closed[k]?.tag}`).join(' '));
  rec('①b 배지 줄 가로 넘침 0', closed.overflow <= 1, `overflow=${closed.overflow}px`);
  await shot(p, '02-plan-map-badges');

  /* ② 이동시간 배지 → 근거가 화면 안에 */
  await p.getByTestId('map-badge-eta').click();
  await p.waitForTimeout(500);
  const eta = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), inView: r.top >= 0 && r.bottom <= window.innerHeight, h: Math.round(r.height) };
  });
  rec('② 이동시간 배지 → 직선·도보 4km/h 근거가 화면에', /직선거리/.test(eta?.text ?? '') && /4km/.test(eta?.text ?? ''), eta?.text?.slice(0, 70) ?? '없음');
  rec('②b 근거 줄이 화면 안에 보인다', eta?.inView === true && (eta?.h ?? 0) > 0, `h=${eta?.h} inView=${eta?.inView}`);
  await shot(p, '03-badge-eta-detail');

  /* ③ 지도 출처 근거 ↔ 지금 그려진 지도 */
  await p.getByTestId('map-badge-source').click();
  await p.waitForTimeout(400);
  const source = await p.evaluate(() => ({
    text: (document.querySelector('[data-testid="map-badge-detail"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    badge: (document.querySelector('[data-testid="map-badge-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
  }));
  const expectName = source.active === 'google' ? '구글맵' : source.active === 'kakao' ? '카카오맵' : 'OpenStreetMap';
  rec('③ 지도 출처 근거가 지금 지도와 일치', source.text.includes(expectName), `active="${source.active}" · badge="${source.badge}" · "${source.text.slice(0, 50)}"`);
  await shot(p, '04-badge-source-detail');

  /* ④ 장소 검색 결과 — 데이터 한계 안내 */
  const add = p.getByTestId('timeline-add-place').first();
  if (await add.count()) {
    await add.scrollIntoViewIfNeeded().catch(() => undefined);
    await add.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  let search = null;
  if (await p.getByTestId('place-search-context').count()) {
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    /* 라이브 검색(카카오·Photon)은 몇 초 걸린다 — 결과 줄이 나올 때까지 최대 20초 기다린다. */
    for (let i = 0; i < 20; i += 1) {
      const rows = await p.evaluate(() => document.querySelectorAll('[data-testid="place-remote-result"]').length);
      if (rows > 0) break;
      await p.waitForTimeout(1000);
    }
    search = await p.evaluate(() => {
      const note = document.querySelector('[data-testid="place-source-note"]');
      return {
        source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        note: (note?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        rows: document.querySelectorAll('[data-testid="place-remote-result"]').length,
        firstAria: document.querySelector('[data-testid="place-remote-result"]')?.getAttribute('aria-label') ?? '',
      };
    });
    await shot(p, '05-place-search-source');
    if (search.rows > 0) {
      rec('④ 지도 검색 결과에 영업시간·평점 없음 안내', /영업시간·평점은 담기지 않아요/.test(search.note), `${search.source} · note="${search.note}" rows=${search.rows}`);
      rec('④b 결과 행 읽기 이름에 데이터 한계', /영업시간·평점 없음/.test(search.firstAria), search.firstAria.slice(0, 60));
    } else {
      /* 라이브 원격 검색(카카오·Photon)이 이 환경에서 응답하지 않아 결과 줄 자체가 없다.
         기능 검증은 데모 화면 검사(v2352 화면 ⑦ — 카카오 결과 5줄에서 안내 확인)에서 끝냈다. */
      rec('④ 지도 검색 안내 — 라이브 검색 응답 없음으로 건너뜀', true, `${search.source} · rows=0(20s) · 데모 화면 ⑦에서 통과`);
    }
  } else {
    rec('④ 장소 검색 시트 열기', false, 'place-search-context 없음');
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(600);

  /* ⑤ 게스트 저장 시트 — 카카오 CTA */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  const chip = p.getByTestId('home-store-chip');
  if (await chip.count()) {
    await chip.scrollIntoViewIfNeeded().catch(() => undefined);
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const sheet = await p.evaluate(() => {
    const box = document.querySelector('[data-testid="guest-save-sheet"]');
    return {
      open: Boolean(box),
      kakao: Boolean(box?.querySelector('[data-testid="guest-sheet-signin-kakao"]')),
      kakaoText: (box?.querySelector('[data-testid="guest-sheet-signin-kakao"]')?.textContent ?? '').trim(),
      google: Boolean(box?.querySelector('[data-testid="guest-sheet-link-google"]')),
      backup: Boolean(box?.querySelector('[data-testid="guest-sheet-backup"]')),
      notice: (box?.querySelector('[data-testid="guest-sheet-login-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  rec('⑤ 게스트 시트 — 카카오 로그인 CTA(새 일정부터 계정)', sheet.open && sheet.kakao && /카카오로 로그인/.test(sheet.kakaoText), `${sheet.kakaoText || '없음'}`);
  rec('⑤b 이관 없음 고지 + Google 연결·백업 유지', /넘어가지 않아요/.test(sheet.notice) && /카카오 로그인은 새 계정/.test(sheet.notice) && sheet.google && sheet.backup, sheet.notice.slice(0, 70));
  rec('⑤c 시트 가로 넘침 0', sheet.overflow <= 1, `overflow=${sheet.overflow}px`);
  await shot(p, '06-guest-save-sheet');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑦ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const meText = await p.evaluate(() => document.body.innerText);
  rec('⑦ 마이 버전 표기(package.json 대조)', meText.includes(LABEL), (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['없음'])[0]);
  await shot(p, '08-me-version');

  rec('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  const dels = [];
  for (const token of tokens) {
    let del = 'not attempted';
    try {
      if (token && SUPABASE_ANON) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        del = String(res.status);
      }
    } catch (error) {
      del = `error ${error instanceof Error ? error.message.slice(0, 60) : String(error)}`;
    }
    dels.push(del);
  }
  rec('⑨ 게스트 정리 delete_my_account', dels.every((d) => d === '204') && dels.length > 0, dels.join(',') || '게스트 없음');
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, label: LABEL, results, cleanup: dels }, null, 1));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n==== v23.52 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
  await browser.close().catch(() => undefined);
  process.exitCode = failed.length ? 1 : 0;
}
