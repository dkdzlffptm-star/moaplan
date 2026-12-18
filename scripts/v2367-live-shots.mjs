/**
 * v23.66 라이브 대표 화면 — 390×844, Vercel 기준.
 *   npm run v2367-live-shots
 * 결과: qa-results/v2367-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * v23.67 변경점 실측: ① 지도 조작 버튼 히트 44px(시각 32px·간격 8px 유지) ② '근거 더 보기' 펼침 배지 한 줄(문구 축약) ③ 빈 일정 CTA 위계(1차 2개·보조 3개) ④ 팀 패스 상태 문구(칩 한 곳: 베타·실결제 없이 30일) ⑤ 게스트 백업 3단계 한 줄 · 구글맵 데모 키 한도 재실측
 *   (이전 v23.66:  ① 지도 오버레이(폴백 고지는 지도 밖·배경 실칠) ② 게스트 스트립 ×(세션 접기)
 * ③ 무료 한도 차감 시점 한 줄 ④ 홈 백업 안내 톤(그림자 0) ⑤ 구글맵 데모 키 한도 재실측
 *
 * 보는 것 (v23.64 변경점 중심 · 8장 고정 세트는 v23.59~62와 같은 이름)
 *   ⓪ 홈(00-home) — 목적 한 줄·첫 카드 · 번들/서비스워커 버전 실측(0.8.64 · moaplan-v23.64)
 *   ① 빈 일정(01-plan-empty) — 3단계 흐름 유지 · 스크롤 전 상단(날씨·환율·1회 안내) 높이 기록
 *   ② 지도(03-map-basic·03c-map-badges-open) — 첫 1회 '지도 크게 보기' 라벨 힌트 · 잠금↔크게 보기 8px
 *      · 힌트를 누르면 몰입(03b-map-immersive) · **구글맵 데모 키 한도 실측**
 *   ③ 폴백일 때 지도 아래 '구글맵 앱에서 이 동선 보기'(07-map-google-route)
 *   ④ 정산 — 실제 인원수·1인당 부담·일정 1건에 한 번(04-split-pass-basis)
 *   ⑤ 페이월 — 무료/팀 패스 2열(05b-paywall-example) · 맨 위에서 헤더 잘림 0(05-paywall-boundary)
 *   ⑥ 게스트 백업 확인 뒤 '파일이 없으면 다시 저장'(05c-guest-backup-again) · 마이 보관 기간 한 줄(06-me-version)
 *   ⑦ 일정 스크롤 — 날씨·환율·1회 안내 접힘(08-plan-top-expanded → 09-plan-top-collapsed) · 헤더 z-600
 *   ⑧ pageerror 0 · 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2367-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;
const TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${VERSION} (${TAG})`;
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
const measureTop = () =>
  p.evaluate(() => {
    const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
    const hint = document.querySelector('[data-testid="live-hint"]');
    const header = document.querySelector('header');
    return {
      compact: wrap?.getAttribute('data-compact') ?? null,
      wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : null,
      hintH: hint ? Math.round(hint.getBoundingClientRect().height) : 0,
      headerZ: header ? getComputedStyle(header).zIndex : null,
    };
  });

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
  await p.waitForTimeout(1600);
  rec('⓪ 실서버 게스트 시작', Boolean(token), `token=${Boolean(token)} · ${p.url().replace(BASE, '')}`);

  /* ⓪ 라이브 번들·서비스워커 버전 실측 */
  const live = await p.evaluate(async () => {
    const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src') ?? '');
    const bundle = scripts.find((s) => /assets\/index-.*\.js$/.test(s)) ?? '';
    let sw = '';
    try {
      const res = await fetch('/sw.js', { cache: 'no-store' });
      const text = await res.text();
      sw = (text.match(/moaplan-v23\.\d+/) ?? [''])[0];
    } catch { /* ignore */ }
    return { bundle, sw };
  });
  rec(
    '⓪ 라이브 번들·서비스워커가 v23.67 이다',
    /assets\/index-/.test(live.bundle) && live.sw === `moaplan-${TAG}`,
    `bundle=${live.bundle} · sw=${live.sw}`,
  );
  await shot('00-home');
  const homePurpose = await p.evaluate(() => (document.querySelector('[data-testid="home-purpose"]')?.textContent ?? '').replace(/\s+/g, ' ').trim());
  rec('⓪ 홈 목적 한 줄 유지', /한 화면에/.test(homePurpose), homePurpose || '없음');

  /* 오사카 일정 만들기 (빈 일정) */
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
    await p.waitForTimeout(3800);
    await handleNickname();
    await closeOverlays();
  }
  const destNow = await p.getByTestId('plan-destination-open').innerText().catch(() => '');
  rec('⓪ 오사카 목적지 일정 생성', p.url().includes('/plan/') && /오사카/.test(destNow), `${p.url().replace(BASE, '')} · dest=${destNow.trim()}`);
  await p.waitForTimeout(1200);
  const topExpanded = await measureTop();
  rec('⑦ 스크롤 전 — 날씨·환율 칩과 1회 안내가 펼쳐져 있다(높이 기록)', (topExpanded.wrapH ?? 0) >= 20, `칩 ${topExpanded.wrapH}px · 안내 ${topExpanded.hintH}px · z=${topExpanded.headerZ}`);
  await shot('08-plan-top-expanded');
  /* v23.67 ③ — 빈 일정 첫 화면 CTA 위계(라이브): 1차 2개(브랜드 채움) + 보조 3개(흰 칩) */
  const emptyCta = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight) };
    };
    return { add: one('timeline-add-first'), ai: one('empty-ai-fill'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), scrollW: document.documentElement.scrollWidth };
  });
  const emptyPrimary = [emptyCta.add, emptyCta.ai].filter(Boolean);
  const emptySecondary = [emptyCta.memo, emptyCta.map, emptyCta.course].filter(Boolean);
  rec(
    '③ 라이브 빈 일정 — 1차 행동 2개(첫 장소 추가 · AI 10초 코스)가 같은 줄 브랜드 채움',
    emptyPrimary.length === 2 && emptyPrimary.every((b) => b.bg === 'rgb(49, 134, 255)' && b.color === 'rgb(255, 255, 255)' && b.h >= 44) && Math.abs(emptyCta.add.top - emptyCta.ai.top) <= 1 && emptyCta.ai.left > emptyCta.add.left,
    emptyPrimary.map((b) => `${b.text} ${b.w}×${b.h} bg=${b.bg}`).join(' · ') || '없음',
  );
  rec(
    '③ 라이브 빈 일정 — 메모·지도·공개 코스는 흰 보조 칩 한 줄(ink-soft · 36px 이하)',
    emptySecondary.length === 3 && emptySecondary.every((b) => b.bg === 'rgb(255, 255, 255)' && b.color === 'rgb(78, 89, 104)' && b.h <= 36 && b.fs <= 11) && Math.abs(emptyCta.memo.top - emptyCta.course.top) <= 1 && emptyCta.scrollW <= 390,
    emptySecondary.map((b) => `${b.text} ${b.w}×${b.h}`).join(' · ') || '없음',
  );
  await shot('01-plan-empty');

  /* 장소 하나 담기 */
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
  let rows = 0;
  if (opened) {
    await p.locator('input.input').first().fill('이치란').catch(() => undefined);
    for (let i = 0; i < 60; i += 1) {
      await p.waitForTimeout(400);
      rows = await p.locator('[data-testid="place-remote-result"]').count();
      if (rows > 0) break;
    }
    if (rows > 0) {
      await p.locator('[data-testid="place-remote-result"]').first().click({ timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(1300);
      if (await p.getByTestId('place-save').count()) {
        await p.getByTestId('place-save').click({ timeout: 5000 }).catch(() => undefined);
        await p.waitForTimeout(2400);
      }
    }
    await closeOverlays();
    await p.waitForTimeout(700);
  }
  rec('① 장소 하나 담기', rows > 0 && (await p.getByTestId('map-note').count()) >= 0, `rows=${rows}`);

  /* v23.65 ① — 게스트가 장소를 하나 담은 순간부터 상주 스트립(백업/Google)이 보인다. */
  const strip = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(r.height),
      w: Math.round(r.width),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '① 라이브 — 게스트가 첫 장소를 담으면 일정 화면에 상주 스트립(이 기기에만 · 백업/Google)이 보인다',
    Boolean(strip) && /이 기기에만 있어요/.test(strip?.text ?? '') && /백업|Google/.test(strip?.text ?? '') && (strip?.h ?? 99) <= 28 && (strip?.scrollW ?? 9999) <= 390,
    strip ? `h=${strip.h} · "${strip.text}"` : '없음',
  );
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  await shot('01b-guest-first-save-strip');
  /* v23.66 ② — 스트립 본문을 누르면 시트, × 를 누르면 이번 세션 동안 숨김. */
  const stripClose = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip-close"]');
    const strip = document.querySelector('[data-testid="guest-first-save-strip"]');
    const cs = strip ? getComputedStyle(strip) : null;
    return { has: Boolean(el), bg: cs?.backgroundColor ?? null, h: strip ? Math.round(strip.getBoundingClientRect().height) : null };
  });
  rec(
    '② 라이브 — 스트립에 접기(×)가 있고 차분한 톤(배경 #F7F8FA · 높이 32px 이내)',
    stripClose.has && stripClose.bg === 'rgb(247, 248, 250)' && (stripClose.h ?? 99) <= 32,
    `close=${stripClose.has} · bg=${stripClose.bg} · h=${stripClose.h}`,
  );
  if (stripClose.has) {
    await p.getByTestId('guest-first-save-strip-open').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    const sheetOpen = (await p.getByTestId('guest-save-sheet').count()) > 0;
    const closeStrip = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await closeStrip.count()) await closeStrip.click().catch(() => undefined);
    await p.waitForTimeout(700);
    const still = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')));
    rec(
      '① 라이브 — 스트립 본문을 누르면 저장·백업 시트가 열리고, 닫아도 스트립은 남는다',
      sheetOpen && still,
      `시트=${sheetOpen} · 남음=${still}`,
    );
    /* × — 이번 세션 동안 숨김(새로고침해도 유지 · 세션 저장소를 비우면 다시 보임) */
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const closed = await p.evaluate(() => ({
      gone: !document.querySelector('[data-testid="guest-first-save-strip"]'),
      stored: sessionStorage.getItem('moaplan.guestFirstSaveStrip.closed.v1'),
    }));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    const afterReload = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')));
    await p.evaluate(() => sessionStorage.removeItem('moaplan.guestFirstSaveStrip.closed.v1'));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2400);
    const afterClear = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')));
    rec(
      '② 라이브 — × 를 누르면 세션 동안 숨고(새로고침 유지) · 세션이 바뀌면 다시 보인다',
      closed.gone === true && closed.stored === '1' && afterReload === false && afterClear === true,
      `즉시=${closed.gone}(${closed.stored}) · 새로고침 뒤=${afterReload} · 세션 비운 뒤=${afterClear}`,
    );
    await shot('02b-guest-strip-closed');
  }

  /* 지도 — 지도 열기 + 폴백 기록 */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(1600);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 380));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(900);
  const mapState = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope][data-map-active]');
    return { active: scope?.getAttribute('data-map-active') ?? null, scope: scope?.getAttribute('data-map-scope') ?? null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '② 지도 상태 실측(구글맵 데모 키 한도 여부)',
    ['google', 'kakao', 'basic'].includes(mapState.active),
    `active="${mapState.active}" · scope=${mapState.scope} · console=${consoleErrors.length ? consoleErrors[0].slice(0, 80) : '한도 메시지 없음'}`,
  );
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(500);
  await shot('03-map-basic');

  /* v23.66 ① — 지도 오버레이 정리 실측(라이브) */
  await shot('02-map-overlay-clean');
  const overlay = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const scope = document.querySelector('[data-map-scope][data-map-active]');
    const canvas = box('.leaflet-container') ?? box('[data-map-scope] .relative');
    const notice = box('[data-testid="map-route-fallback-notice"]');
    const note = document.querySelector('[data-testid="map-note"]');
    const inside = note?.contains(document.querySelector('[data-testid="map-route-fallback-notice"]')) ?? false;
    const overlays = scope
      ? Array.from(scope.querySelectorAll('*'))
          .filter((el) => {
            const cs = getComputedStyle(el);
            if (cs.position !== 'absolute') return false;
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            if (/leaflet/.test(String(el.className || ''))) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && Number(cs.zIndex || 0) >= 400;
          })
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { id: el.getAttribute('data-testid') ?? el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height) };
          })
      : [];
    const alphaOf = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1].split(',').map((v) => Number(v.trim()));
      return parts.length === 4 ? parts[3] : 1;
    };
    return {
      active: scope?.getAttribute('data-map-active') ?? null,
      canvas,
      notice,
      inside,
      overlays,
      noticeAlpha: alphaOf('[data-testid="map-route-fallback-notice"]'),
      autoAlpha: alphaOf('[data-testid="map-auto-notice"]'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '① 라이브 지도 — 폴백 고지가 지도 위가 아니라 안내문 안에 있고, 배경이 실제로 칠해진다',
    (overlay.notice ? overlay.inside === true && (overlay.notice?.top ?? 0) >= (overlay.canvas?.bottom ?? 9999) - 1 : true) &&
      (overlay.notice ? (overlay.noticeAlpha ?? 0) >= 0.99 : true) &&
      (overlay.autoAlpha === null || overlay.autoAlpha >= 0.9),
    `active=${overlay.active} · 고지=${overlay.notice ? `${overlay.notice.top}~${overlay.notice.bottom}` : '없음'} · 지도 ${overlay.canvas?.top}~${overlay.canvas?.bottom} · 안내문 내부=${overlay.inside} · alpha=${overlay.noticeAlpha}`,
  );
  /* 해외 자동 안내(map-auto-notice)는 누를 수 없는 상태 문구(한 줄 22px)라 폭을 허용하고,
     **조작 요소**는 120px 을 넘지 않아야 한다 — 핀·동선을 가리는 띠가 없다는 뜻. */
  const wideControls = overlay.overlays.filter((o) => o.w > 120 && o.id !== 'map-auto-notice');
  const tallStatus = overlay.overlays.filter((o) => o.id === 'map-auto-notice' && o.h > 26);
  rec(
    '① 라이브 지도 — 지도 위 오버레이는 조작 기둥뿐(조작 폭 120px 초과 0개 · 넘침 0)',
    wideControls.length === 0 && tallStatus.length === 0 && overlay.scrollW <= 390,
    `${overlay.overlays.map((o) => `${o.id} ${o.w}×${o.h}`).join(' / ') || '없음'} · scrollW=${overlay.scrollW}`,
  );

  /* v23.65 ③ — 폴백(OSM)이면 핀 팝업에 방문 순서·카테고리·직선거리가 적힌다. */
  const popup = await p.evaluate(async () => {
    const pins = Array.from(document.querySelectorAll('.mp-pin-wrap'));
    if (pins.length < 1) return { pins: pins.length, text: null };
    pins[pins.length > 1 ? 1 : 0].click();
    await new Promise((r) => setTimeout(r, 800));
    const el = document.querySelector('.mp-popup');
    return { pins: pins.length, text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null };
  });
  rec(
    '③ 라이브 폴백 — 핀 팝업이 방문 순서·카테고리·직선거리를 적는다(평점 없음 대신)',
    mapState.active === 'basic'
      ? /번째/.test(popup.text ?? '') && (popup.pins >= 2 ? /직선/.test(popup.text ?? '') : true)
      : true,
    `active=${mapState.active} · pins=${popup.pins} · "${(popup.text ?? '').slice(0, 70)}"`,
  );
  await shot('03d-map-pin-popup');

  /* ② 크게 보기 첫 1회 힌트 + 8px 간격 (라이브) */
  const geom = await p.evaluate(() => {
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const imm = document.querySelector('[data-testid="map-immersive"]')?.getBoundingClientRect();
    const hint = document.querySelector('[data-testid="map-immersive-hint"]');
    const hr = hint?.getBoundingClientRect();
    return {
      gap: lock && imm ? Math.round(imm.top - lock.bottom) : null,
      hint: hint ? { text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(hr.width), h: Math.round(hr.height), right: Math.round(hr.right) } : null,
      immLeft: imm ? Math.round(imm.left) : null,
    };
  });
  rec(
    '② 라이브 — 잠금↔크게 보기 8px · 첫 1회 라벨 힌트가 버튼 왼쪽에 붙는다',
    (geom.gap ?? 0) >= 8 && Boolean(geom.hint) && /지도 크게 보기/.test(geom.hint?.text ?? '') && (geom.hint?.right ?? 999) <= (geom.immLeft ?? 0) - 4,
    `간격 ${geom.gap}px · 힌트 ${geom.hint ? `${geom.hint.w}×${geom.hint.h}@${geom.hint.right}` : '없음'} ≤ 버튼 ${geom.immLeft}`,
  );
  /* v23.67 ① — 지도 조작 버튼 히트 띠 44px 실측(elementFromPoint 스캔) · 두 띠 겹침 0 */
  const hitBands = await p.evaluate(() => {
    const scan = (testid) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cx = Math.round(r.left + r.width / 2);
      const cy = Math.round(r.top + r.height / 2);
      const hit = (x, y) => {
        const h = document.elementFromPoint(x, y);
        return Boolean(h && (h === el || el.contains(h)));
      };
      let top = cy;
      let bottom = cy;
      let left = cx;
      let right = cx;
      while (top - 1 >= 0 && hit(cx, top - 1)) top -= 1;
      while (bottom + 1 < innerHeight && hit(cx, bottom + 1)) bottom += 1;
      while (left - 1 >= 0 && hit(left - 1, cy)) left -= 1;
      while (right + 1 < innerWidth && hit(right + 1, cy)) right += 1;
      return { rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }, band: { top, bottom, left, right, w: right - left + 1, h: bottom - top + 1 } };
    };
    const hint = document.querySelector('[data-testid="map-immersive-hint"]');
    return { lock: scan('map-drag-toggle'), imm: scan('map-immersive'), hintRight: hint ? Math.round(hint.getBoundingClientRect().right) : null };
  });
  rec(
    '① 라이브 지도 — 보이는 32px 유지 · 히트 띠 실측 44px · 두 띠 겹침 0 · 힌트와도 안 겹침',
    Boolean(hitBands.lock) && Boolean(hitBands.imm) && hitBands.lock.rect.h === 32 && hitBands.imm.rect.w === 32 && hitBands.imm.rect.h === 32 &&
      hitBands.lock.band.h >= 44 && hitBands.imm.band.h >= 44 && hitBands.imm.band.w >= 44 &&
      hitBands.lock.band.bottom < hitBands.imm.band.top && (hitBands.hintRight === null || hitBands.hintRight <= hitBands.imm.band.left),
    `잠금 띠 h=${hitBands.lock?.band.h}(${hitBands.lock?.band.top}~${hitBands.lock?.band.bottom}) · 크게 띠 ${hitBands.imm?.band.w}×${hitBands.imm?.band.h}(${hitBands.imm?.band.top}~${hitBands.imm?.band.bottom}) · 힌트 ${hitBands.hintRight}`,
  );
  await shot('03a-map-immersive-hint');
  if (geom.hint) {
    await p.getByTestId('map-immersive-hint').click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  const immState = await p.evaluate(() => ({
    pressed: document.querySelector('[data-testid="map-immersive"]')?.getAttribute('aria-pressed'),
    stored: localStorage.getItem('moaplan.mapImmersiveHint.v1'),
    height: (() => {
      const scope = document.querySelector('[data-map-scope][data-map-active]');
      const cand = scope ? [...scope.querySelectorAll('div')].filter((el) => el.style && /^\d+px$/.test(el.style.height)) : [];
      return cand[0] ? Math.round(cand[0].getBoundingClientRect().height) : null;
    })(),
  }));
  rec('② 힌트를 누르면 몰입(화면 62%)이 켜지고 힌트는 기기에 1회 기록된다', immState.pressed === 'true' && immState.stored === 'done' && (immState.height ?? 0) >= 480, `pressed=${immState.pressed} · h=${immState.height} · 저장=${immState.stored}`);
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot('03b-map-immersive');
  await p.getByTestId('map-immersive').click().catch(() => undefined);
  await p.waitForTimeout(900);

  /* 배지 근거 펼침 */
  const badges = p.getByTestId('map-badges-more');
  if (await badges.count()) {
    await badges.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  /* v23.67 ② — 펼침 배지가 한 줄(문구 축약) */
  const badgesOpen = await p.evaluate(() => {
    const wrap = document.querySelector('[data-testid="map-badges"]');
    if (!wrap) return null;
    return { h: Math.round(wrap.getBoundingClientRect().height), text: (wrap.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '② 라이브 — 펼친 배지 4개가 한 줄(h≤24) · 축약 문구(지도·OSM / 장소·이름·좌표 / 대중교통·앱에서)',
    Boolean(badgesOpen) && badgesOpen.h <= 24 && /지도 · OSM/.test(badgesOpen.text) && /장소 · 이름·좌표/.test(badgesOpen.text) && /대중교통 · 앱에서/.test(badgesOpen.text) && /접기/.test(badgesOpen.text) && badgesOpen.scrollW <= 390,
    badgesOpen ? `h=${badgesOpen.h} · "${badgesOpen.text}"` : '없음',
  );
  await shot('03c-map-badges-open');

  /* ③ 폴백 — '구글맵 앱에서 이 동선 보기' */
  let fbActive = mapState.active;
  let fb = null;
  const readFallback = () =>
    p.evaluate(() => {
      const a = document.querySelector('[data-testid="map-google-route"]');
      const scope = document.querySelector('[data-map-scope][data-map-active]');
      if (!a) return { exists: false, active: scope?.getAttribute('data-map-active') ?? null };
      const r = a.getBoundingClientRect();
      return {
        exists: true,
        active: scope?.getAttribute('data-map-active') ?? null,
        href: a.getAttribute('href') ?? '',
        target: a.getAttribute('target') ?? '',
        text: (a.innerText ?? '').replace(/\s+/g, ' ').trim(),
        h: Math.round(r.height),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  if (fbActive !== 'basic') {
    await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const card = p.getByRole('button', { name: /오사카/ }).first();
    if (await card.count()) {
      await card.click().catch(() => undefined);
      await p.waitForTimeout(3000);
    }
    for (let i = 0; i < 14; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) {
        await ob.click().catch(() => undefined);
        await p.waitForTimeout(800);
      }
      await p.evaluate(() => window.scrollBy(0, 380));
      await p.waitForTimeout(320);
    }
    await p.waitForTimeout(900);
    await ctx.unroute(/maps\.googleapis\.com/).catch(() => undefined);
  }
  fb = await readFallback();
  let hrefOk = false;
  try {
    const u = new URL(fb.href ?? '');
    hrefOk = u.hostname.endsWith('google.com') && u.pathname.startsWith('/maps/dir') && u.searchParams.get('api') === '1' && Boolean(u.searchParams.get('destination'));
  } catch { hrefOk = false; }
  rec(
    "③ 라이브 폴백 — 지도 아래 '구글맵 앱에서 이 동선 보기' 원클릭(무료·새 창·키 없음)",
    Boolean(fb.exists) && hrefOk && fb.target === '_blank' && /구글맵 앱에서 이 동선 보기/.test(fb.text ?? ''),
    fb.exists ? `${(fb.href ?? '').slice(0, 110)} · active=${fb.active} · h=${fb.h}` : `링크 없음(active=${fb.active})`,
  );
  /* v23.64 ③ — 링크가 안내문 첫 줄(배지·근거 위)에 있고, 펼쳐도 같은 자리다. */
  const routeRow = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    return { link: box('[data-testid="map-google-route"]'), badges: box('[data-testid="map-badges"]') };
  });
  rec(
    '③ 라이브 — 폴백 링크가 안내문 첫 줄(배지 위)에 있다',
    Boolean(routeRow.link) && Boolean(routeRow.badges) && (routeRow.link?.bottom ?? 9999) <= (routeRow.badges?.top ?? 0) + 1,
    `링크 ${routeRow.link?.top}~${routeRow.link?.bottom} < 배지 ${routeRow.badges?.top} · h=${routeRow.link?.h}`,
  );
  const moreBtn = p.getByTestId('map-badges-more').first();
  if (await moreBtn.count()) {
    await moreBtn.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const routeRowOpen = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    return { link: box('[data-testid="map-google-route"]'), badges: box('[data-testid="map-badges"]') };
  });
  rec(
    "③ 라이브 — '근거 더 보기'를 펼쳐도 폴백 링크가 같은 자리에 남는다",
    Boolean(routeRowOpen.link) && (routeRowOpen.link?.bottom ?? 9999) <= (routeRowOpen.badges?.top ?? 0) + 1,
    `펼침 뒤 링크 ${routeRowOpen.link?.top}~${routeRowOpen.link?.bottom} < 배지 ${routeRowOpen.badges?.top}`,
  );
  if (await moreBtn.count()) {
    await moreBtn.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  await p.getByTestId('map-google-route').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot('07-map-google-route');

  /* v23.64 ④ — ⤢ 아이콘 아래 상시 라벨(1회 힌트가 닫힌 뒤에도 남는다). */
  const immLabel = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-immersive-label"]');
    const btn = document.querySelector('[data-testid="map-immersive"]');
    if (!el || !btn) return null;
    const r = el.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    return { text: (el.innerText ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), btnBottom: Math.round(b.bottom), pe: getComputedStyle(el).pointerEvents };
  });
  rec(
    '④ 라이브 — 크게 보기 힌트가 닫힌 뒤에도 아이콘 아래 상시 라벨(32px)이 남는다',
    Boolean(immLabel) && (immLabel?.w ?? 0) === 32 && (immLabel?.h ?? 0) >= 10 && (immLabel?.top ?? 0) >= (immLabel?.btnBottom ?? 9999) - 2 && immLabel?.pe === 'none',
    immLabel ? `"${immLabel.text}" ${immLabel.w}×${immLabel.h}@${immLabel.top} ≥ 버튼 ${immLabel.btnBottom}` : '없음',
  );
  await shot('07b-map-immersive-label');

  /* ④ 정산 — 실제 인원수 기반 가격 근거 */
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1600);
  }
  const addMember = p.getByTestId('split-member-add').first();
  if (await addMember.count()) {
    await addMember.click().catch(() => undefined);
    await p.waitForTimeout(900);
    const nameInput = p.getByTestId('split-member-name');
    if (await nameInput.count()) {
      await nameInput.fill('수민').catch(() => undefined);
      const save = p.getByTestId('split-member-add-save');
      if (await save.count()) await save.first().click().catch(() => undefined);
      await p.waitForTimeout(1800);
    }
  }
  const basis = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="split-pass-basis"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '④ 라이브 정산 — 실제 인원수·1인당 부담·일정 1건에 한 번(자동 결제 없음 중복 제거)',
    Boolean(basis) && /이번 일정 \d+명/.test(basis?.text ?? '') && /1인당 약 [\d,]+원/.test(basis?.text ?? '') && /일정 1건에 한 번/.test(basis?.text ?? '') && /베타에는 결제 없음/.test(basis?.text ?? '') && (basis?.h ?? 99) <= 50,
    basis ? `"${basis.text.slice(0, 88)}" · h=${basis.h}` : '없음(참여자 1명일 수 있음)',
  );
  const cmp = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="split-pass-compare"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '④ 라이브 정산 — 무료 정산 vs 패스 리포트(CSV·PDF)의 차이를 비교 기준으로 보여 준다',
    Boolean(cmp) && /무료 정산은 화면에서 바로/.test(cmp?.text ?? '') && /CSV·PDF/.test(cmp?.text ?? '') && /통화 3종·지출 10건/.test(cmp?.text ?? '') && !/엑셀/.test(cmp?.text ?? '') && (cmp?.h ?? 99) <= 40 && (cmp?.scrollW ?? 9999) <= 390,
    cmp ? `"${cmp.text.slice(0, 76)}" · h=${cmp.h}` : '없음',
  );
  /* v23.65 ④ — 영수증 스캔 시트가 '남은 N장'을 같은 줄에 적는다(참여자 1명 이상일 때). */
  const receiptCta = p.getByTestId('receipt-scan-cta').first();
  if (await receiptCta.count()) {
    await receiptCta.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const receiptLimit = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="receipt-free-limit"]');
      return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
    });
    rec(
      "④ 라이브 영수증 — '남은 N장'을 사용 장수와 같은 줄에 적는다",
      /남은 \d+장/.test(receiptLimit ?? '') && /\/3장/.test(receiptLimit ?? ''),
      receiptLimit ? `"${receiptLimit.slice(0, 80)}"` : '없음',
    );
    const receiptWhen = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="receipt-free-limit-when"]');
      return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), right: Math.round(el.getBoundingClientRect().right) } : null;
    });
    rec(
      '③ 라이브 영수증 — 차감 시점(인식이 끝나면 1장)을 한 줄로 적는다',
      Boolean(receiptWhen) && /인식이 끝나면 1장/.test(receiptWhen?.text ?? '') && (receiptWhen?.right ?? 999) <= 390,
      receiptWhen ? `"${receiptWhen.text}"` : '없음',
    );
    await shot('04a-receipt-deduct-when');
    await shot('04a-receipt-free-left');
    const closeR = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await closeR.count()) await closeR.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  await p.getByTestId('split-pass-basis').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 90));
  await p.waitForTimeout(400);
  await shot('04-split-pass-basis');

  /* ⑤ 페이월 — 무료/팀 패스 2열 · 맨 위 촬영 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(1100);
  }
  const pay = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), text: (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim() };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
    if (sc) sc.scrollTop = 0;
    const h = dlg?.querySelector('h2');
    return {
      free: box('[data-testid="pro-pass-free-box"]'),
      paid: box('[data-testid="pro-pass-paid-box"]'),
      example: box('[data-testid="pro-pass-example"]'),
      card: box('[data-testid="pro-compare-glance"]'),
      baseline: box('[data-testid="pro-free-baseline"]'),
      ctaWrap: box('[role="dialog"] .sticky'),
      cta: box('[data-testid="pro-trial-start"]'),
      chip2: box('[data-testid="pro-cta-beta-chip"]'),
      note2: box('[data-testid="pro-beta-note"]'),
      money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
      headTop: h ? Math.round(h.getBoundingClientRect().top) : null,
      dlgTop: dlg ? Math.round(dlg.getBoundingClientRect().top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '⑤ 라이브 페이월 — 무료/팀 패스 2열이 나란히 · 경계 카드 위 · 60px 이내 · 3,900원 1회',
    Boolean(pay.free) && Boolean(pay.paid) && pay.free.left < pay.paid.left && Math.abs((pay.free.top ?? 0) - (pay.paid.top ?? 0)) <= 2 &&
      /무료로 충분한 것/.test(pay.free?.text ?? '') && /총무/.test(pay.paid?.text ?? '') &&
      (pay.example?.bottom ?? 9999) <= (pay.card?.top ?? 0) + 1 && (pay.example?.h ?? 99) <= 60 && pay.money === 1 && (pay.scrollW ?? 999) <= 390,
    `무료 ${pay.free?.w}px · 팀 패스 ${pay.paid?.w}px · h=${pay.example?.h} · 금액 ${pay.money}곳`,
  );
  rec(
    '⑤ 라이브 — 기준 줄이 시트 맨 위에서 고정 CTA 위에 온전히 보인다(카드 맨 위)',
    Boolean(pay.baseline) && (pay.baseline?.bottom ?? 9999) <= (pay.ctaWrap?.top ?? 0) && (pay.baseline?.top ?? 0) >= (pay.dlgTop ?? 0),
    `기준 ${pay.baseline?.top}~${pay.baseline?.bottom} ≤ CTA ${pay.ctaWrap?.top} · 카드 ${pay.card?.top}~${pay.card?.bottom}`,
  );
  /* v23.67 ④ — 팀 패스 상태 문구: '베타 · 실결제 없이 30일' 한 곳 + 고지는 금액 안내만 */
  const payClauses = {
    hasChip: Boolean(pay.chip2),
    chipText: /베타 · 실결제 없이 30일/.test(pay.chip2?.text ?? ''),
    hasNote: Boolean(pay.note2),
    noteText: /정식 요금은 출시 때 따로 안내/.test(pay.note2?.text ?? ''),
    noteNoPay: !/결제 없/.test(pay.note2?.text ?? ''),
    noteNoBeta: !/베타/.test(pay.note2?.text ?? ''),
    sameRow: Math.abs((pay.chip2?.top ?? -99) - (pay.note2?.top ?? -1)) <= 4,
    belowCta: (pay.chip2?.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2,
    rightOk: (pay.chip2?.left ?? 999) + (pay.chip2?.w ?? 0) <= 390,
  };
  rec(
    "④ 라이브 페이월 — 칩 '베타 · 실결제 없이 30일' + 고지 '정식 요금은 출시 때 따로 안내' 한 줄 · 결제 없음 1곳",
    Object.values(payClauses).every(Boolean),
    `칩 "${pay.chip2?.text}" ${pay.chip2?.w}×${pay.chip2?.h}@${pay.chip2?.top}~${(pay.chip2?.left ?? 0) + (pay.chip2?.w ?? 0)} · 고지 "${pay.note2?.text}"@${pay.note2?.top}~${(pay.note2?.left ?? 0) + (pay.note2?.w ?? 0)} · CTA ${pay.cta?.bottom} · ${JSON.stringify(payClauses)}`,
  );
  await p.waitForTimeout(500);
  await shot('05b-paywall-example');
  await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
    if (sc) sc.scrollTop = 0;
  }).catch(() => undefined);
  await p.waitForTimeout(500);
  rec('⑤ 페이월 컷은 시트 맨 위 — 헤더 잘림 0', (pay.headTop ?? 0) >= (pay.dlgTop ?? 0) && /이 일정 하나/.test(await p.evaluate(() => document.querySelector('[role="dialog"] h2')?.textContent ?? '')), `h2@${pay.headTop} ≥ 시트 ${pay.dlgTop}`);
  await shot('05-paywall-boundary');
  const close = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await close.count()) await close.click().catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑥ 홈 밀도(일정이 생긴 뒤) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const homeTone = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const icon = el.querySelector('span');
    const ics = icon ? getComputedStyle(icon) : null;
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), shadow: cs.boxShadow, bg: cs.backgroundColor, iconBg: ics?.backgroundColor ?? null, right: Math.round(el.getBoundingClientRect().right) };
  });
  rec(
    '④ 라이브 홈 — 백업 안내가 그림자 없는 차분한 톤이다(문구 계약 유지)',
    Boolean(homeTone) && /백업해 두면 안심이에요/.test(homeTone?.text ?? '') && homeTone?.shadow === 'none' && homeTone?.bg === 'rgb(251, 252, 253)' && (homeTone?.right ?? 999) <= 390,
    homeTone ? `shadow=${homeTone.shadow} · bg=${homeTone.bg} · icon=${homeTone.iconBg}` : '없음(일정이 없으면 안 뜬다)',
  );
  await shot('04b-home-density');

  /* ⑥ 게스트 백업 확인 + '파일이 없으면 다시 저장' */
  await p.evaluate(() => {
    try {
      const d = new Date();
      d.setDate(d.getDate() - 2);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch { /* ignore */ }
  });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  /* v23.67 ⑤ — '1 백업 저장 → 2 로그인 → 3 복원' 한 줄 · 시트가 화면 안에 들어온다 */
  const sheetSteps = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return null;
    const r = steps.getBoundingClientRect();
    return { text: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), dialogH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑤ 라이브 게스트 시트 — '1 백업 저장 → 2 로그인 → 3 복원' 한 줄 · 시트가 화면 안(내부 스크롤 0)",
    Boolean(sheetSteps) && /백업 저장/.test(sheetSteps?.text ?? '') && /로그인/.test(sheetSteps?.text ?? '') && /복원/.test(sheetSteps?.text ?? '') && /→/.test(sheetSteps?.text ?? '') && (sheetSteps?.h ?? 99) <= 26 &&
      (sheetSteps?.dialogH ?? 999) <= 743 && (sheetSteps?.scrollH ?? 9999) <= (sheetSteps?.clientH ?? 0) + 1 && (sheetSteps?.scrollW ?? 999) <= 390,
    sheetSteps ? `"${sheetSteps.text}" ${sheetSteps.w}×${sheetSteps.h} · 시트 h=${sheetSteps.dialogH} scrollH=${sheetSteps.scrollH}/clientH=${sheetSteps.clientH}` : '없음',
  );
  await shot('05-guest-save-sheet');
  const confirmBtn = p.getByTestId('guest-sheet-backup-confirm');
  if (await confirmBtn.count()) await confirmBtn.first().click().catch(() => undefined);
  await p.waitForTimeout(800);
  const again = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-sheet-backup-again"]');
    const conf = document.querySelector('[data-testid="guest-sheet-backup-confirmed"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), confirmed: Boolean(conf), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥ 게스트 백업 — 확인됨 뒤에도 '파일이 없으면 다시 저장' 길이 있다(라이브)",
    Boolean(again) && again?.confirmed && /파일이 없으면 다시 저장/.test(again?.text ?? '') && (again?.h ?? 0) >= 22,
    again ? `"${again.text}" · h=${again.h}` : '없음',
  );
  await shot('05c-guest-backup-again');
  /* v23.64 ⑤ — 백업 횟수 3번째면 '이번엔 계정으로 옮겨 두기'를 한 번 권한다. */
  await p.evaluate(() => {
    try {
      localStorage.setItem('moaplan.backup.count', '3');
      const d = new Date();
      d.setDate(d.getDate() - 1);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      localStorage.setItem('moaplan.backup.confirmedAt', new Date().toISOString());
    } catch { /* ignore */ }
  });
  /* 시트를 먼저 닫고(횟수를 바꾼 뒤 새로 열어야 다시 읽는다) 다시 연다. */
  const preClose = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await preClose.count()) await preClose.click().catch(() => undefined);
  await p.waitForTimeout(600);
  let countLine = null;
  for (let i = 0; i < 3; i += 1) {
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const reInfo = p.getByTestId('me-guest-save-info');
    if (await reInfo.count()) {
      await reInfo.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    countLine = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-sheet-backup-count"]');
      return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height) } : null;
    });
    if (countLine) break;
  }
  rec(
    "⑤ 라이브 — 백업 3번째에 '계정으로 옮겨 두기'를 한 번 권한다(자동 이관 없음)",
    Boolean(countLine) && /백업 3번째/.test(countLine?.text ?? '') && /계정으로 옮겨 두면/.test(countLine?.text ?? ''),
    countLine ? `"${countLine.text}" · h=${countLine.h}` : '없음',
  );
  await shot('05d-guest-backup-third');
  const closeSheet = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await closeSheet.count()) await closeSheet.click().catch(() => undefined);
  await p.waitForTimeout(600);

  /* ⑥ 마이 — 보관 기간 한 줄 + 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const me = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-storage-note"]');
    return { note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: note ? Math.round(note.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec('⑥ 마이 — 보관 기간·삭제 경로 한 줄(라이브)', /보관 기간/.test(me.note) && /지우기/.test(me.note) && (me.scrollW ?? 999) <= 390, me.note ? `"${me.note.slice(0, 80)}" · h=${me.h}` : '없음');
  /* v23.65 — 9번째 보조 컷: 마이 보관 안내(8장 세트는 그대로 두고 따로 남긴다). */
  await p.getByTestId('me-storage-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(500);
  await shot('09b-me-storage-note');
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(TAG)) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  rec('⑥ 마이 버전 표기(라이브 번들)', bodyText.includes(LABEL), bodyText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '없음');
  await shot('06-me-version');

  /* ⑦ 일정 스크롤 — 상단 접힘 */
  /* 앞 단계에서 열린 시트가 남아 있으면 카드 누름을 가로챈다 — 먼저 모두 닫는다. */
  for (let i = 0; i < 3; i += 1) {
    const open = await p.evaluate(() => Boolean(document.querySelector('[role="dialog"]')));
    if (!open) break;
    const closeDlg = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await closeDlg.count()) await closeDlg.click().catch(() => undefined);
    else await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  }
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  for (let i = 0; i < 3; i += 1) {
    if (/#\/plan\//.test(p.url())) break;
    const card = p.getByRole('button', { name: /오사카/ }).first();
    if (await card.count()) {
      await card.click().catch(() => undefined);
      await p.waitForTimeout(2500);
    }
    if (!/#\/plan\//.test(p.url())) {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1200);
    }
  }
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(700);
  const before = await measureTop();
  await p.evaluate(() => window.scrollTo(0, 420));
  await p.waitForTimeout(900);
  const after = await measureTop();
  const switchHit = await p.evaluate(() => {
    const s = document.querySelector('[role="switch"]');
    if (!s) return null;
    const r = s.getBoundingClientRect();
    const mid = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    return s.contains(mid) || mid === s;
  });
  rec(
    '⑦ 라이브 — 스크롤하면 날씨·환율 칩이 접힌다(data-compact=1 · 높이 0)',
    before.compact === '0' && (before.wrapH ?? 0) > 20 && after.compact === '1' && (after.wrapH ?? 99) === 0,
    `${before.compact}(${before.wrapH}px) → ${after.compact}(${after.wrapH}px)`,
  );
  rec('⑦ 라이브 — 첫 1회 안내도 함께 비켜 준다', before.hintH > 8 && after.hintH === 0, `안내 ${before.hintH}px → ${after.hintH}px`);
  rec('⑦ 라이브 — 헤더 z-[600] · 여행 모드 스위치 히트 유지', before.headerZ === '600' && switchHit === true, `z=${before.headerZ} · 스위치=${switchHit}`);
  await shot('09-plan-top-collapsed');

  /* v23.65 ④ — AI 모달이 '남은 N회'를 같은 줄에 적는다. */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(500);
  const tools = p.getByTestId('plan-tools').first();
  if (await tools.count()) {
    await tools.click().catch(() => undefined);
    await p.waitForTimeout(900);
    const aiFill = p.getByTestId('more-ai-fill').first();
    if (await aiFill.count()) {
      await aiFill.click().catch(() => undefined);
      await p.waitForTimeout(1400);
      const aiLimit = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="ai-free-limit"]');
        return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
      });
      const aiWhen = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="ai-free-limit-when"]');
        return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), right: Math.round(el.getBoundingClientRect().right) } : null;
      });
      rec(
        '③ 라이브 AI 모달 — 차감 시점(코스를 만들면 1회)을 한 줄로 적는다',
        Boolean(aiWhen) && /코스를 만들면 1회/.test(aiWhen?.text ?? '') && (aiWhen?.right ?? 999) <= 390,
        aiWhen ? `"${aiWhen.text}"` : '없음',
      );
      await shot('06c-ai-deduct-when');
      rec(
        "④ 라이브 AI 모달 — '남은 N회'를 사용 횟수와 같은 줄에 적는다",
        /남은 \d+회/.test(aiLimit ?? '') && /\/2회 사용/.test(aiLimit ?? ''),
        aiLimit ? `"${aiLimit.slice(0, 80)}"` : '없음',
      );
      await shot('06b-ai-free-left');
      const closeAi = p.getByRole('button', { name: '닫기', exact: true }).first();
      if (await closeAi.count()) await closeAi.click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }

  rec('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
    rec('⑨ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑨ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(
    path.join(OUT, 'shots.json'),
    JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, consoleErrors: consoleErrors.slice(0, 8), cleanup }, null, 1),
  );
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.67 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
