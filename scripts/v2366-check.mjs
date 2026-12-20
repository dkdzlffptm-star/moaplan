/**
 * v23.66 화면 검증 (데모, 390×844 · 360×800)
 *   ① 지도 카드 오버레이 — 폴백 고지가 **지도 위를 떠나 안내문 첫 줄**로 내려오고, 지도 위 오버레이는
 *      오른쪽 조작 기둥(폭 120px 이내)뿐이다. 안내 배경이 실제로 칠해진다(투명 0).
 *   ② 게스트 스트립 — `×` 로 접으면 이번 세션 동안 사라지고(새 세션에 다시 보임) · 높이 32px 이내 · 넘침 0
 *   ③ 무료 한도 차감 시점 — AI 모달·영수증 시트에 한 줄로 실제 차감 시점이 적힌다
 *   ④ 홈 백업 안내 톤 — 카드 그림자 0 · 아이콘 중립색(문구 계약 유지)
 *   ⑤ 버전 · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2366
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2366');
mkdirSync(OUT, { recursive: true });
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
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};
const openMap = async (p) => {
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(700);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 지도 오버레이 — 폴백 고지는 지도 밖(안내문), 지도 위에는 조작 기둥만 */
  /* v23.70 계약 갱신 — 구글맵 데모 키 회복(2026-12-18 17:00 KST 리셋) 이후 이 폴백 전용 검증은
     구글맵 요청을 막아 폴백 상태를 만든 뒤 잰다(v2363 ⑤ 와 같은 방식). */
  await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await openPlan(p, /성수동/);
    await openMap(p);
    const geo = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
      };
      const canvas = box('.leaflet-container');
      const notice = box('[data-testid="map-route-fallback-notice"]');
      const note = document.querySelector('[data-testid="map-note"]');
      const inside = note?.contains(document.querySelector('[data-testid="map-route-fallback-notice"]')) ?? false;
      /* 지도 위에 얹힌 **앱** 오버레이(Leaflet 자체 컨트롤 제외) — 폭과 높이를 잰다. */
      const scope = document.querySelector('[data-map-scope]');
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
              return { id: el.getAttribute('data-testid') ?? el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) };
            })
        : [];
      const alpha = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const parts = m[1].split(',').map((s) => Number(s.trim()));
        return parts.length === 4 ? parts[3] : 1;
      };
      return {
        canvas,
        notice,
        inside,
        overlays,
        noticeAlpha: alpha('[data-testid="map-route-fallback-notice"]'),
        /* v23.68 ③ 계약 갱신 — 고지는 '폴백 카드'(bg-[#F7FAFF]) 안 첫 줄이라 배경은 카드가 칠한다. */
        cardAlpha: alpha('[data-testid="map-fallback-block"]'),
        active: scope?.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? scope?.getAttribute('data-map-active') ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 폴백 고지가 지도 캔버스 위가 아니라 안내문 안에 있다`,
      Boolean(geo.canvas) &&
        (geo.active === 'basic'
          ? Boolean(geo.notice) && geo.inside === true && (geo.notice?.top ?? 0) >= (geo.canvas?.bottom ?? 9999) - 1
          : Boolean(geo.notice) === false),
      `active=${geo.active} · 고지=${geo.notice ? `${geo.notice.top}~${geo.notice.bottom} (지도 ${geo.canvas?.top}~${geo.canvas?.bottom})` : '없음'} · 안내문 내부=${geo.inside}`,
    );
    /* 해외 자동 안내는 누를 수 없는 상태 문구(한 줄)라 폭을 허용하고, 조작 요소만 120px 로 묶는다. */
    const wide = geo.overlays.filter((o) => o.w > 120 && o.id !== 'map-auto-notice');
    record(
      `① ${w}px — 지도 위 오버레이는 조작 기둥뿐(폭 120px 초과 0개 · 넘침 0)`,
      wide.length === 0 && geo.overlays.length <= 4 && (geo.scrollW ?? 9999) <= w,
      `오버레이 ${geo.overlays.map((o) => `${o.id} ${o.w}×${o.h}`).join(' / ') || '없음'}`,
    );
    record(
      `① ${w}px — 안내 배경이 실제로 칠해진다(투명도 ≥ 0.99)`,
      geo.active === 'basic' ? Math.max(geo.noticeAlpha ?? 0, geo.cardAlpha ?? 0) >= 0.99 : true,
      `고지 alpha=${geo.noticeAlpha} · 카드 alpha=${geo.cardAlpha}`,
    );
    if (w === 390) {
      await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(300);
      await shot(p, '01-map-overlay-clean');
    }
  }

  await ctx.unroute(/maps\.googleapis\.com/).catch(() => undefined);

  /* ② 게스트 스트립 — × 로 이번 세션 동안 접기 */
  await p.setViewportSize({ width: 390, height: 844 });
  await openPlan(p, /성수동/);
  const strip = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), bg: cs.backgroundColor, hasClose: Boolean(el.querySelector('[data-testid="guest-first-save-strip-close"]')) };
  });
  record(
    '② 390px — 스트립 한 줄 · 접기(×) 버튼이 있고 차분한 톤이다(주황 강조 0)',
    Boolean(strip) && strip.hasClose === true && (strip.h ?? 99) <= 32 && strip.bg !== 'rgb(255, 251, 242)',
    strip ? `h=${strip.h} · bg=${strip.bg} · "${strip.text.slice(0, 50)}"` : '없음',
  );
  await shot(p, '02-strip-with-close');
  if (strip?.hasClose) {
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const closed = await p.evaluate(() => ({
      gone: !document.querySelector('[data-testid="guest-first-save-strip"]'),
      stored: sessionStorage.getItem('moaplan.guestFirstSaveStrip.closed.v1'),
    }));
    record('② × 를 누르면 스트립이 즉시 사라지고 세션에 기록된다', closed.gone === true && closed.stored === '1', `gone=${closed.gone} · 세션=${closed.stored}`);
    /* 같은 세션에서 일정을 다시 열어도 접힌 채(페이지 이동에도 유지). */
    await openPlan(p, /성수동/);
    const still = await p.evaluate(() => !document.querySelector('[data-testid="guest-first-save-strip"]'));
    record('② 같은 세션에서 다른 화면에 다녀와도 접힌 채다', still === true, `gone=${still}`);
    /* 새 세션(세션 저장소 비움)이면 다시 보인다. */
    await p.evaluate(() => sessionStorage.removeItem('moaplan.guestFirstSaveStrip.closed.v1'));
    await openPlan(p, /성수동/);
    const back = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')));
    record('② 새 세션에서는 다시 보인다(영구히 끄지 않는다)', back === true, `back=${back}`);
    await shot(p, '03-strip-session-back');
    /* 다크 테마 — 임의색 배경(#F7F8FA)이 그대로면 밝은 글자가 밝은 배경에 깔린다(교차검증 보강). */
    /* 해시만 바뀌는 이동은 문서를 다시 읽지 않아 initTheme 이 다시 돌지 않는다 — 반드시 reload. */
    await p.evaluate(() => localStorage.setItem('moaplan.theme.v1', 'dark'));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2400);
    if (!(await p.getByTestId('guest-first-save-strip').count())) await openPlan(p, /성수동/);
    const darkBg = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-first-save-strip"]');
      if (!el) return null;
      const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
      const parts = m ? m[1].split(',').map((v) => Number(v.trim())) : [];
      return { bg: parts.length ? `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})` : null, r: parts[0] ?? 255, hasDark: document.documentElement.classList.contains('dark') };
    });
    record('② 다크 테마에서 스트립 배경이 어두워진다(밝은 배경 위 밝은 글자 0)', darkBg?.hasDark === true && (darkBg?.r ?? 255) < 120, `dark=${darkBg?.hasDark} · bg=${darkBg?.bg}`);
    await shot(p, '03b-strip-dark');
    await p.evaluate(() => localStorage.removeItem('moaplan.theme.v1'));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2000);
  }

  /* ③ 차감 시점 — AI 모달 · 영수증 시트 */
  await openPlan(p, /성수동/);
  await p.getByTestId('plan-tools').click().catch(() => undefined);
  await p.waitForTimeout(800);
  await p.getByTestId('more-ai-fill').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const aiWhen = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="ai-free-limit-when"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right) };
  });
  record(
    '③ AI 모달 — 차감 시점을 한 줄로 적는다(코스를 만들면 1회)',
    Boolean(aiWhen) && /코스를 만들면 1회/.test(aiWhen?.text ?? '') && (aiWhen?.right ?? 999) <= 390,
    aiWhen ? `h=${aiWhen.h} · "${aiWhen.text}"` : '없음',
  );
  await shot(p, '04-ai-deduct-when');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(700);

  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const cta = p.getByTestId('receipt-scan-cta').first();
  if (await cta.count()) {
    await cta.click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const rcWhen = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="receipt-free-limit-when"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right) };
  });
  record(
    '③ 영수증 시트 — 차감 시점을 한 줄로 적는다(인식이 끝나면 1장)',
    Boolean(rcWhen) && /인식이 끝나면 1장/.test(rcWhen?.text ?? '') && (rcWhen?.right ?? 999) <= 390,
    rcWhen ? `h=${rcWhen.h} · "${rcWhen.text}"` : '없음',
  );
  await shot(p, '05-receipt-deduct-when');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(600);

  /* ④ 홈 백업 안내 톤 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const home = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const icon = el.querySelector('span');
    const ics = icon ? getComputedStyle(icon) : null;
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      shadow: cs.boxShadow,
      bg: cs.backgroundColor,
      iconBg: ics?.backgroundColor ?? null,
      iconColor: ics?.color ?? null,
      right: Math.round(el.getBoundingClientRect().right),
    };
  });
  record(
    '④ 홈 백업 안내 — 그림자 없이 차분한 톤(데모에는 없다 · 실서버 게스트 전용)',
    home === null
      ? true
      : /백업해 두면 안심이에요/.test(home?.text ?? '') && home?.shadow === 'none' && home?.bg === 'rgb(251, 252, 253)' && (home?.right ?? 999) <= 390,
    home ? `shadow=${home.shadow} · bg=${home.bg} · icon ${home.iconBg}/${home.iconColor}` : '데모 없음(라이브 검사 v2366-live-shots ⑨ 에서 잼)',
  );
  await shot(p, '06-home-backup-calm');

  /* ⑤ 버전 */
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
  if (!meText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  record('⑤ 마이 — 화면 버전이 빌드 버전과 같다', meText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '07-me-version');

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots }, null, 1));
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.66 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
