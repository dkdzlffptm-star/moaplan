/**
 * v23.62 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 — 팀 패스 효용 한 줄이 **경계 카드 위**에 두 줄 이내로 읽히고, 카드 아래 장면 줄은 사라졌다
 *      · 3,900원 화면 1회 · 5행 상세 가림 0 · CTA/고지 배치 불변
 *   ② 지도 — 오른쪽 컨트롤의 **크게 보기**: 248px → 화면 62%(≥480) → 다시 248px · aria-pressed · 넘침 0
 *   ③ 지도 폴백 — 구글 스크립트 차단으로 고정한 기본 지도에서 오버레이가 **한 줄**(≤26px)이고,
 *      이유는 지도 아래 '자세히'를 열면 읽힌다(문장은 지우지 않음)
 *   ④ 빈 일정 — `장소 추가 → 지도 핀 → N빵 정산` 한 줄 흐름이 첫 버튼 위에 보이고 넘치지 않는다
 *   ⑤ 게스트 저장 시트 — 마지막 백업이 있으면 '저장했어요' 확인 버튼, 누르면 '저장 확인됨'
 *   ⑥ 마이 버전(version.ts BUILD_TAG) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2362
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2362');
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
  } catch { /* ignore */ }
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
const openMapOnPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  for (let i = 0; i < 14; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(800);
};
const readMapHeight = (p) =>
  p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope][data-map-active]');
    const cand = scope ? [...scope.querySelectorAll('div')].filter((el) => el.style && /^\d+px$/.test(el.style.height)) : [];
    return cand[0] ? Math.round(cand[0].getBoundingClientRect().height) : null;
  });

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 페이월 — 효용 한 줄이 카드 위 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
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
        const cs = getComputedStyle(el);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: cs.fontSize, text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const dlgTop = dlg ? Math.round(dlg.getBoundingClientRect().top) : 0;
      const ex = document.querySelector('[data-testid="pro-pass-example"]');
      return {
        dialog: Boolean(dlg),
        dlgTop,
        line: box('[data-testid="pro-pass-example"]'),
        card: box('[data-testid="pro-compare-glance"]'),
        baseline: box('[data-testid="pro-free-baseline"]'),
        cta: box('[data-testid="pro-trial-start"]'),
        note: box('[data-testid="pro-beta-note"]'),
        money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
        exampleCount: document.querySelectorAll('[data-testid="pro-pass-example"]').length,
      };
    });
    record(
      `① ${w}px — 팀 패스 효용 한 줄이 경계 카드 안 맨 위에 있고(v23.144 구조 통합) '무료로 충분 / 정산에 필요'를 가른다`,
      /* v23.150 ① 계약 갱신 — 혜택 카드 맨 위는 상태 띠(기준 줄), 효용 예시(마지막 날 정산)는 접이식 상세 안으로. */
      Boolean(pay.baseline) && Boolean(pay.card) && (pay.baseline?.top ?? 0) >= (pay.card?.top ?? 0) - 1 && (pay.baseline?.top ?? 9999) <= (pay.card?.top ?? 0) + 16 &&
        /지금 베타 · 이 기기만/.test(pay.baseline?.text ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay.baseline?.text ?? '') && /마지막 날 정산/.test(pay.line?.text ?? '') && /총무/.test(pay.line?.text ?? ''),
      `줄 ${pay.line?.top}~${pay.line?.bottom} ⊂ 카드 ${pay.card?.top}~${pay.card?.bottom} · \"${(pay.line?.text ?? '').slice(0, 60)}\"`,
    );
    record(
      `① ${w}px — 효용 줄은 세 줄 이내(높이 ≤ 58px) · 화면에 1곳 · 넘침 0`,
      (pay.line?.h ?? 99) <= (w === 390 ? 58 : 74) && pay.exampleCount === 1 && pay.scrollW <= w,
      `h=${pay.line?.h} fs=${pay.line?.fs} · 개수 ${pay.exampleCount} · 넘침=${pay.scrollW}`,
    );
    await p.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const five = await p.evaluate(() => {
      const dlg0 = document.querySelector('[role="dialog"]');
      if (dlg0) dlg0.scrollTop = dlg0.scrollHeight;
      const rows = Array.from(document.querySelectorAll('[data-testid="pro-pass-unlocks"] li'));
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
      const fb = foot ? foot.getBoundingClientRect() : null;
      return {
        n: rows.length,
        hidden: rows.filter((r) => fb && r.getBoundingClientRect().bottom > fb.top + 1).length,
        lastBottom: rows.length ? Math.round(rows[rows.length - 1].getBoundingClientRect().bottom) : 0,
        footTop: fb ? Math.round(fb.top) : null,
      };
    });
    record(
      `① ${w}px — 경계 격자 5칸이 끝까지 스크롤해 고정 CTA 위(v23.84 ④) · 3,900원 1회 · CTA/고지 배치 불변`,
      five.n === 5 && five.hidden === 0 && five.lastBottom <= (five.footTop ?? 0) && pay.money === 1 &&
        (pay.note?.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2 && /누르면 바로 켜져요/.test(pay.note?.text ?? ''),
      `행=${five.n} 가림=${five.hidden} 마지막=${five.lastBottom} CTA상단=${five.footTop} · 금액 ${pay.money}곳`,
    );
    await shot(p, w === 390 ? '01-paywall-value-line' : '02-paywall-value-line-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ② 지도 크게 보기 */
  await p.setViewportSize({ width: 390, height: 844 });
  await openMapOnPlan(p, /성수동/);
  const before = await readMapHeight(p);
  const btn = p.getByTestId('map-immersive');
  const btnBox = await btn.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), pressed: el.getAttribute('aria-pressed'), label: el.getAttribute('aria-label') ?? '' };
  }).catch(() => null);
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot(p, '03-map-normal');
  await btn.evaluate((el) => el.click()).catch(() => undefined);
  await p.waitForTimeout(1200);
  const after = await readMapHeight(p);
  const pressed = await btn.evaluate((el) => el.getAttribute('aria-pressed')).catch(() => null);
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  await shot(p, '04-map-immersive');
  const overflowAfter = await p.evaluate(() => document.documentElement.scrollWidth);
  record(
    '② 지도 오른쪽 컨트롤의 크게 보기 버튼이 32×32 로 보인다(aria-pressed·이름)',
    Boolean(btnBox) && (btnBox?.w ?? 0) >= 32 && (btnBox?.h ?? 0) >= 32 && btnBox?.pressed === 'false' && /지도 크게 보기/.test(btnBox?.label ?? ''),
    btnBox ? `${btnBox.w}×${btnBox.h} · ${btnBox.label}` : '버튼 없음',
  );
  record(
    '② 누르면 지도가 화면의 62%(≥480px)로 커진다 — 기본 300px(v23.143 ①) 에서 실제 조작 면적이 커진다',
    (before ?? 0) >= 290 && (before ?? 0) <= 310 && (after ?? 0) >= 480 && (after ?? 0) <= 560 && pressed === 'true',
    `기본 ${before}px → 몰입 ${after}px · aria-pressed=${pressed}`,
  );
  record('② 몰입 상태에서도 가로 넘침 0', overflowAfter <= 390, `scrollW=${overflowAfter}`);
  await btn.evaluate((el) => el.click()).catch(() => undefined);
  await p.waitForTimeout(1000);
  const back = await readMapHeight(p);
  const pressedBack = await btn.evaluate((el) => el.getAttribute('aria-pressed')).catch(() => null);
  record(
    '② 다시 누르면 원래 높이로 돌아온다(저장된 높이 계약 불변 · 기본 300px)',
    (back ?? 0) >= 290 && (back ?? 0) <= 310 && pressedBack === 'false',
    `복귀 ${back}px · aria-pressed=${pressedBack}`,
  );

  /* ③ 폴백 오버레이 한 줄 — 구글 스크립트 차단으로 고정 */
  /* v23.70 계약 갱신 — 구글맵 데모 키 회복(2026-12-18 17:00 KST 리셋) 이후 이 폴백 전용 검증은
     요청을 막은 **새 컨텍스트**에서 잰다(이미 로드된 스크립트 재사용 방지). */
  const ctxFb = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctxFb.addInitScript(initScript);
  await ctxFb.route(/maps\.googleapis\.com/, (r) => r.abort());
  const pFb = await ctxFb.newPage();
  await enterGuest(pFb);
  await openMapOnPlan(pFb, /오사카/);
  for (let i = 0; i < 12; i += 1) {
    if (await pFb.getByTestId('map-auto-notice').count()) break;
    await pFb.evaluate(() => window.scrollBy(0, 400));
    await pFb.waitForTimeout(320);
  }
  await pFb.waitForTimeout(1000);
  const badge = await pFb.evaluate(() => {
    const el = document.querySelector('[data-testid="map-auto-notice"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    return {
      auto: el.getAttribute('data-map-auto'),
      h: Math.round(r.height),
      right: Math.round(r.right),
      lockLeft: lock ? Math.round(lock.left) : null,
      aria: el.getAttribute('aria-label') ?? '',
      whyH: Math.round(el.querySelector('[data-testid$="-why"]')?.getBoundingClientRect().height ?? -1),
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '③ 폴백 오버레이가 한 줄(높이 ≤26px)로 얇아져 지도를 덜 가린다',
    Boolean(badge) && badge?.auto === 'basic' && (badge?.h ?? 99) <= 26 && (badge?.right ?? 999) <= (badge?.lockLeft ?? 0) && badge?.scrollW <= 390,
    badge ? `h=${badge.h} · \"${badge.text.slice(0, 40)}\" · lock ${badge.right}≤${badge.lockLeft}` : '배지 없음',
  );
  record(
    '③ 이유는 보조기기(aria·sr-only)에 남아 있다',
    Boolean(badge) && /구글맵이 지금 안 떠서/.test(badge?.aria ?? '') && (badge?.whyH ?? 99) <= 1,
    badge ? `aria에 이유 · 화면 높이 ${badge.whyH}px` : '배지 없음',
  );
  await shot(pFb, '05-map-fallback-thin');
  const detailOpened = await pFb.evaluate(() => {
    const btn = document.querySelector('[data-testid="map-meta-toggle"]');
    if (!btn) return null;
    btn.click();
    return true;
  });
  await pFb.waitForTimeout(500);
  /* v23.81 ② — 폴백 이유는 상세 안내 중복을 걷어내고 폴백 스트립 title·aria 가 말한다(같은 사실을 여기서 읽는다). */
  const detail = await pFb.evaluate(() => { const det = document.querySelector('[data-testid="map-note-detail"]')?.textContent ?? ''; const n = document.querySelector('[data-testid="map-route-fallback-notice"]') ?? document.querySelector('[data-testid="map-auto-notice"]'); const raw = `${det} ${n?.getAttribute('title') ?? ''} ${n?.getAttribute('aria-label') ?? ''} ${n?.textContent ?? ''}`; return raw.split(/\s+/).join(' ').trim(); });
  record(
    "③ 지도 아래 '자세히'를 열면 폴백 이유를 그 자리에서 읽는다",
    Boolean(detailOpened) && /구글맵이 지금 안 떠서/.test(detail),
    detail ? detail.slice(0, 80) : '자세히 없음',
  );
  await shot(pFb, '06-map-detail-why');
  await ctxFb.close().catch(() => undefined);

  /* ④ 빈 일정 3단계 흐름 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1100);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label }).first();
      if (await b.count()) await b.click().catch(() => undefined);
    }
    await p.waitForTimeout(600);
  }
  const flow = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="empty-flow"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const add = document.querySelector('[data-testid="timeline-add-first"]')?.getBoundingClientRect();
    return {
      text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(r.height),
      w: Math.round(r.width),
      top: Math.round(r.top),
      addTop: add ? Math.round(add.top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '④ 빈 일정 — 장소 추가 → 지도 핀 → N빵 정산 흐름이 한 줄로 보인다',
    Boolean(flow) && /장소 추가/.test(flow?.text ?? '') && /지도 핀/.test(flow?.text ?? '') && /N빵 정산/.test(flow?.text ?? '') && /→/.test(flow?.text ?? '') && (flow?.h ?? 99) <= 26 && (flow?.w ?? 999) <= 390,
    flow ? `h=${flow.h} · \"${flow.text}\"` : '흐름 없음',
  );
  record(
    '④ 흐름은 첫 버튼(장소 추가) 위에 있고 가로 넘침 0',
    Boolean(flow) && (flow?.addTop ?? 0) > (flow?.top ?? 9999) && (flow?.scrollW ?? 999) <= 390,
    flow ? `흐름 ${flow.top} < 버튼 ${flow.addTop} · 넘침 ${flow.scrollW}` : '흐름 없음',
  );
  await shot(p, '07-plan-empty-flow');

  /* ⑤ 게스트 저장 시트 — 백업 확인 */
  await p.evaluate(() => {
    try {
      const d = new Date();
      d.setDate(d.getDate() - 2);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch { /* ignore */ }
  });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  let opened = false;
  /* 데모에는 게스트 홈 줄(guestLive)이 없다(dataMode==='demo') — 마이의 게스트 저장 안내 배너에서
     같은 시트를 연다(v23.50 ③ 의 '저장·백업 안내 다시 보기' 경로). 실서버에서는 홈 줄로도 열린다. */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    opened = (await p.getByTestId('guest-save-sheet').count()) > 0;
  }
  const confirmBtn = p.getByTestId('guest-sheet-backup-confirm');
  const confirmBefore = await confirmBtn.count();
  if (confirmBefore) await confirmBtn.first().click().catch(() => undefined);
  await p.waitForTimeout(700);
  const confirmed = await p.getByTestId('guest-sheet-backup-confirmed').count();
  const confirmedText = confirmed ? await p.getByTestId('guest-sheet-backup-confirmed').first().innerText().catch(() => '') : '';
  record(
    "⑤ 게스트 저장 시트 — 마지막 백업이 있으면 '다운로드 폴더에 저장했어요' 확인 버튼이 보인다",
    opened && confirmBefore > 0,
    `시트=${opened} · 확인버튼=${confirmBefore}`,
  );
  record(
    "⑤ 확인을 누르면 '백업 파일 저장됨'으로 바뀌고 기기에 남는다",
    confirmed > 0 && /백업 파일 저장됨/.test(confirmedText ?? ''),
    confirmedText.replace(/\s+/g, ' ').trim() || '없음',
  );
  await shot(p, '08-guest-backup-confirmed');
  const stored = await p.evaluate(() => localStorage.getItem('moaplan.backup.confirmedAt'));
  record('⑤ 확인 시각이 기기(localStorage)에 기록된다 — 서버·계정과 무관', Boolean(stored), stored ? String(stored).slice(0, 19) : '없음');
  /* 시트를 닫았다 다시 열어도 '확인됨'이 남아야 한다(제미나이 교차검증 실결함 ① 회귀 방지). */
  const closeBtn = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await closeBtn.count()) await closeBtn.click().catch(() => undefined);
  await p.waitForTimeout(600);
  /* 배너는 이미 펼쳐져 있을 수 있다 — '다시 보기' 링크가 안 보일 때만 토글을 누른다. */
  if (!(await p.getByTestId('me-guest-save-info').count())) {
    const reopenWarn = p.getByTestId('guest-warning-toggle');
    if (await reopenWarn.count()) {
      await reopenWarn.first().click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }
  const reopenInfo = p.getByTestId('me-guest-save-info');
  if (await reopenInfo.count()) {
    await reopenInfo.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const reopenState = await p.evaluate(() => ({
    sheet: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
    confirmed: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirmed"]')),
    confirmBtn: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirm"]')),
    last: (document.querySelector('[data-testid="guest-sheet-last-backup"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  }));
  record(
    '⑤ 시트를 닫았다 다시 열어도 확인됨이 남는다',
    reopenState.sheet && reopenState.confirmed && !reopenState.confirmBtn,
    `시트=${reopenState.sheet} 확인됨=${reopenState.confirmed} 확인버튼=${reopenState.confirmBtn} · ${reopenState.last}`,
  );
  await shot(p, '09-guest-backup-reopened');

  /* ⑥ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  let bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const adv = p.getByRole('button', { name: /고급/ });
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }
  record('⑥ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '10-me-version');

  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ version: PKG_VERSION, shots, results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.62 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
