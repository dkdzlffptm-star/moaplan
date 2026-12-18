/**
 * v23.68 라이브 검사 (Vercel 390×844) — 배포본이 v23.68 인지 실측하고, 평가용 화면을 촬영한다.
 *   ① 번들·SW 버전(Vercel · Pages) ② 지도 폴백 카드(고지+36px 브랜드 동선 링크) ③ 배지 근거 전체 이름
 *   ④ 해외 장소 메모 힌트 ⑤ 게스트 시트 3단계+안내 줄 · 시트 화면 안 ⑥ 마이 버전
 *   평가용 9장: 00-home · 01-plan-empty · 03-map-basic · 03c-map-badges-open · 04b-home-density ·
 *              05-paywall-boundary · 05b-paywall-example · 05-guest-save-sheet(9번째 보조 컷 교체) · 06-me-version
 *     (v23.67 9번째 컷 09b-me-storage-note → 05-guest-save-sheet 로 교체 — Gemini 가 3단계 줄을 화면으로 못 봤다)
 *
 *   npm run v2368-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2368-live');
mkdirSync(OUT, { recursive: true });
const ONE = path.join(ROOT, 'qa-results', 'v2368-live-1x');
mkdirSync(ONE, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
const rec = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const SRC = path.join(OUT, 'raw');
mkdirSync(SRC, { recursive: true });
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  const file = path.join(SRC, `${name}.png`);
  await p.screenshot({ path: file });
  shots.push(name);
};


/** 샘플 일정이 늦게 붙는 경우가 있어, 목록이 뜰 때까지 기다린다(없으면 '샘플 일정 둘러보기' 보기). */
const waitHome = async (p) => {
  for (let i = 0; i < 12; i += 1) {
    const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cards > 0) return true;
    await p.waitForTimeout(700);
  }
  const sample = p.getByRole('button', { name: /^보기$/ }).first();
  if (await sample.count()) {
    await sample.click().catch(() => undefined);
    await p.waitForTimeout(2500);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const again = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    return again > 0;
  }
  return false;
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
let cleanup = 'skip';
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({
        'moaplan.profile.skip': '1',
        'moaplan.guide.v1': 'done',
        'moaplan:tour:optout': '1',
        'moaplan.storeNotice.v1': 'done',
        'moaplan.lang.v1': 'ko',
        'moaplan.guestSaveNudge.v1': 'done',
      })) localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));

  /* ① 배포본 버전 — HTML 이 가리키는 번들 이름 · SW */
  for (const [label, url] of [['Vercel', `${BASE}/`], ['Pages', PAGES]]) {
    const html = await fetch(url).then((r) => r.text()).catch(() => '');
    const bundle = (html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/) ?? [])[1] ?? null;
    const sw = await fetch(new URL('sw.js', url)).then((r) => r.text()).catch(() => '');
    const ver = (sw.match(/const VERSION = '([^']+)'/) ?? [])[1] ?? null;
    rec(`① ${label} 번들·SW — ${LABEL}`, Boolean(bundle) && ver === `moaplan-${PKG_TAG}`, `bundle=${bundle} · sw=${ver}`);
  }

  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
  token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch {
      return null;
    }
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, '00-home');

  /* ② 지도 폴백 카드 (성수동 예시 → 지도) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const homeReady = await waitHome(p);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  rec('①b 홈 — 샘플 일정 목록이 떴다', homeReady, `cards=${homeReady ? '있음' : '없음'}`);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(1000);
  await shot(p, '03-map-basic');
  const liveCard = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color };
    };
    return {
      block: box(document.querySelector('[data-testid="map-fallback-block"]')),
      notice: box(document.querySelector('[data-testid="map-route-fallback-notice"]')),
      link: box(document.querySelector('[data-testid="map-google-route"]')),
      hint: box(document.querySelector('[data-testid="map-immersive-hint"]')),
      label: box(document.querySelector('[data-testid="map-immersive-label"]')),
      overlays: Array.from(document.querySelectorAll('[data-map-scope] [data-testid="map-auto-notice"], [data-map-scope] [data-testid="map-drag-toggle"], [data-map-scope] [data-testid="map-immersive"], [data-map-scope] [data-testid="map-immersive-hint"], [data-map-scope] [data-testid="map-immersive-label"], [data-map-scope] [data-testid="map-route-fallback-notice"]')).filter((el) => el.getBoundingClientRect().width > 0).length,
      linkCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
      mapActive: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '② 라이브 — 폴백 고지와 36px 브랜드 동선 링크가 한 카드 안',
    Boolean(liveCard.block) && Boolean(liveCard.notice) && Boolean(liveCard.link) && (liveCard.notice?.top ?? 0) < (liveCard.link?.top ?? 0) && (liveCard.link?.h ?? 0) >= 34 && /rgb\(49, 134, 255\)/.test(liveCard.link?.bg ?? '') && /255, 255, 255/.test(liveCard.link?.color ?? '') && liveCard.scrollW <= 390,
    `map-active=${liveCard.mapActive} · 카드 ${liveCard.block?.h ?? '-'}px · 링크 ${liveCard.link?.h ?? '-'}px ${liveCard.link?.bg ?? ''}`,
  );
  rec('② 라이브 — 지도 위 오버레이 요소 ≤ 4', (liveCard.overlays ?? 9) <= 4, `overlay=${liveCard.overlays}`);
  rec('② 라이브 — 동선 링크는 화면에 하나만(중복 렌더 0)', liveCard.linkCount === 1, `map-google-route ${liveCard.linkCount}개`);

  /* ③ 배지 근거 — 전체 이름 */
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const detail = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  });
  rec("③ 라이브 — 출처 근거가 'OpenStreetMap' 전체 이름으로 시작", /^OpenStreetMap/.test(detail ?? ''), detail ? `"${detail.slice(0, 48)}"` : '없음');
  await shot(p, '03c-map-badges-open');
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 해외 장소 메모 힌트 (오사카) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await waitHome(p);
  const osaka = p.getByRole('button', { name: /오사카/ }).first();
  if (await osaka.count()) {
    await osaka.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  const addPlace = p.getByTestId('timeline-add-place').first();
  if (await addPlace.count()) {
    await addPlace.scrollIntoViewIfNeeded().catch(() => undefined);
    await addPlace.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  const memo = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="place-overseas-memo-hint"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  });
  rec('④ 라이브 — 해외 장소 카드에 영업시간·평점은 메모로 한 줄', /영업시간·평점은 담기지 않아요/.test(memo ?? '') && /메모/.test(memo ?? ''), memo ? `"${memo}"` : '없음');
  await shot(p, '04-overseas-memo-hint');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 빈 일정(새 일정) 화면 — 평가 고정 컷 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newBtn = p.getByTestId('new-plan').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await shot(p, '01-plan-empty');

  /* ⑥ 홈 밀도 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollBy(0, 420));
  await p.waitForTimeout(500);
  await shot(p, '04b-home-density');

  /* ⑦ 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  await shot(p, '05-paywall-boundary');
  await p.evaluate(() => window.scrollBy(0, 300));
  await p.waitForTimeout(400);
  await shot(p, '05b-paywall-example');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑧ 게스트 저장 시트 — 9번째 보조 컷(교체) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    if (!dlg || !steps) return { dlg: false };
    return {
      dlg: true,
      steps: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
    };
  });
  rec("⑧ 라이브 — 게스트 시트 3단계 + '복원까지 해야 계정에 남아요' · 내부 스크롤 0", Boolean(sheet.dlg) && /백업 저장/.test(sheet.steps ?? '') && /복원까지 해야 계정에 남아요/.test(sheet.note ?? '') && (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 && (sheet.h ?? 9999) <= 743, sheet.dlg ? `3단계 "${sheet.steps}" · 안내 "${sheet.note?.slice(0, 40)}" · h=${sheet.h}` : '시트 없음');
  await shot(p, '05-guest-save-sheet');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑨ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes(LABEL)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  rec('⑨ 라이브 마이 — 화면 버전 = 빌드 버전', meText.includes(LABEL), LABEL);
  await shot(p, '06-me-version');

  rec('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑪ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑪ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, cleanup }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.68 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
console.log(`원본(2x): ${SRC}`);
if (failed.length) process.exitCode = 1;
