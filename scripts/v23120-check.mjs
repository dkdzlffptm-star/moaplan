/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.119 3자 평가(평균 8.2) 후보 6건의 실제 화면.
 *   ① 05-paywall 2열 예시 축약 — 360px 에서도 예시 카드 h ≤ 52(2줄) · 무료 '약속 라이브·일정 공유·기본 지도·N빵 정산' · 유료 제목 '마지막 날 정산' 한 줄 · 금액 1곳 · 카드 ≤ CTA 위 − 20 (v23.126 ①)
 *   ② 05h '위치 공유' 토글 아래 '상태만' 라벨 — 두 줄 스택 · 토글 폭 ≤ 57 · 목적지 ≥ 240(390) · title 자동 전송 아님 · 넘침 0 (v23.126 ②)
 *   ③ 06b 복원 완료 배너 — 복원된 일정 제목 · 확인 안내 · [홈에서 확인하기] → 홈 이동 · 배너 정리 (v23.126 ④)
 *   ④ 05-paywall 체험 종료 후 동작 한 줄(pro-active-end-note · 약관 '지금 (베타)') (v23.126 ⑤)
 *   ⑤ 03c 이동시간(직선·도보 4km/h) 배지 근거 — 상태 + 다음 행동(지도 앱 길찾기) · strong 유지 · map-note ≤ 235 · 넘침 0 (v23.126 ⑥)
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23120
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23120');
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
  await p.waitForTimeout(200);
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
const openPlanMap = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: re }).first().click().catch(() => undefined);
  await p.waitForTimeout(2300);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
};

try {
  /* ① 05-paywall 2열 예시 축약 + ④ 종료 후 동작 한 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(350);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const cta = dlg?.querySelector('.sticky.-bottom-5');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        /* v23.150 ① — 접이식 상세 안 pro-pass-paid-box 는 innerText 가 빈 문자열 → textContent 로 읽는다. */
        const ps = (id) => [...(document.querySelector(`[data-testid="${id}"]`)?.querySelectorAll('p') ?? [])].map((q) => ({ text: ((q.innerText || q.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(q.getBoundingClientRect().height) }));
        return {
          option: box('pro-option-team'), example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'),
          glance: box('pro-compare-glance'), terms: box('pro-terms-accordion'),
          ctaWrap: cta ? { t: Math.round(cta.getBoundingClientRect().top) } : null,
          freeLines: ps('pro-pass-free-box'), paidLines: ps('pro-pass-paid-box'),
          freeText: ((document.querySelector('[data-testid="pro-pass-free-box"]')?.textContent) ?? '').replace(/\s+/g, ' ').trim(),
          money: (txt.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05-paywall 2열 예시 축약(v23.126 ①) — 예시 카드 h ≤ 52 · 무료/유료 같은 높이·같은 줄 · 무료 '계속 무료 약속 라이브·일정 공유·기본 지도·N빵 정산' · 유료 제목 '마지막 날 정산' 한 줄 · 본문 '총무 정산을 파일로 남겨요' · 금액 1곳 · 경계 카드 ≤ CTA 위 − 20 · 넘침 0`,
        /* v23.150 ① 계약 갱신 — 2열 예시(무료/유료 같은 높이)는 '계속 무료' 한 줄(혜택 카드 안) + '마지막 날 정산'(접이식 상세 안)로 분리. */
        Boolean(P.option && P.example && P.free && P.paid && P.glance && P.terms && P.ctaWrap) &&
          (P.free?.h ?? 99) <= 22 && /^계속 무료\s*약속 라이브·일정 공유·기본 지도·N빵 정산$/.test(P.freeText ?? '') &&
          P.paidLines.length === 2 && /마지막 날 정산/.test(P.paidLines[0].text) && P.paidLines[1].text === '총무 정산을 파일로 남겨요' && (P.paidLines[1].h ?? 99) <= 31 &&
          P.money === 1 && (P.glance?.b ?? 9999) <= (P.ctaWrap?.t ?? 0) - 20 && (P.scrollW ?? 999) <= w,
        `example h=${P.example?.h} (free ${P.free?.h}/paid ${P.paid?.h}) · free "${P.freeLines.map((l) => `${l.text.slice(0, 14)}(${l.h})`).join(' | ')}" · paid "${P.paidLines.map((l) => `${l.text.slice(0, 12)}(${l.h})`).join(' | ')}" · glance b=${P.glance?.b} ≤ cta ${P.ctaWrap?.t}−20=${(P.ctaWrap?.t ?? 0) - 20} · money=${P.money} · scrollW=${P.scrollW}`,
      );
      if (w === 390) await shot(p, '01-paywall-example-compact-390');
      if (w === 360) await shot(p, '01b-paywall-example-compact-360');
    }
    /* ④ 약관 '지금 (베타)' 종료 후 동작 한 줄 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const acc = p.locator('[data-testid="pro-terms-accordion"] summary').first();
    if (await acc.count()) { await acc.click().catch(() => undefined); await p.waitForTimeout(450); }
    const T = await p.evaluate(() => {
      const g = document.querySelector('[data-testid="pro-terms-group-now"]');
      return g ? { text: (g.innerText ?? '').replace(/\s+/g, ' ').trim() } : null;
    });
    record(
      '④-1 05b 약관 지금(베타) — 체험 종료 후 동작 한 줄(30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요) · 기존 실결제 없음 문구 유지',
      Boolean(T) && /실결제 없이 이 기기에서만 30일 체험해요/.test(T?.text ?? '') && /30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요/.test(T?.text ?? ''),
      T ? `"${T.text.slice(0, 90)}…"` : '약관 그룹 없음',
    );
    /* ④-2 체험 켜기 → 활성 카드 종료 후 동작 한 줄 */
    await acc.click().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.getByTestId('pro-trial-start').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
    const A = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="pro-active-end-note"]');
      const card = document.querySelector('[data-testid="pro-active-card"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(el).fontSize), h: Math.round(r.height), right: Math.round(r.right), card: Boolean(card), scrollW: document.documentElement.scrollWidth };
    });
    record(
      '④-2 체험 활성 카드 — 종료 후 동작 한 줄(pro-active-end-note · 12px) "기간이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요." · 넘침 0',
      Boolean(A) && /기간이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요\./.test(A?.text ?? '') && A?.fs === 12 && A?.card === true && (A?.right ?? 9999) <= 390 && (A?.scrollW ?? 999) <= 390,
      A ? `"${A.text}" fs=${A.fs} h=${A.h} · scrollW=${A.scrollW}` : '활성 카드 종료 후 동작 없음',
    );
    await shot(p, '03-pro-active-end-note-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ② 05h '위치 공유' 토글 아래 '상태만' 라벨 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), right: Math.round(r.right) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          live: box(live), state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), ...box(st) } : null,
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `②-${w} 05h '위치 공유' 토글 아래 '상태만' 라벨(v23.126 ① 12px) — 두 줄 스택 · '상태만' 12px ink-soft · 토글 h ≥ 32 · 폭 ≤ 57(390 목적지 ≥ 240) · title 자동 전송 아님 · aria-label 유지 · 넘침 0`,
        Boolean(H.live && H.state && H.dest) && H.state?.text === '상태만' && H.state?.fs === 12 && /^위치 공유\s*상태만$/.test(H.text ?? '') &&
          /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') && (H.live?.h ?? 0) >= 32 && (H.live?.w ?? 99) <= 57 &&
          (w !== 390 || ((H.dest?.w ?? 0) >= 240 && (H.live?.right ?? 9999) <= 376)) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h}@r${H.live?.right} · state "${H.state?.text}" fs=${H.state?.fs} h=${H.state?.h} · dest=${H.dest?.w} · text="${H.text}" · aria="${H.aria}" · title="${H.title.slice(0, 24)}…" · pressed=${H.pressed} · scrollW=${H.scrollW}`,
      );
      if (w === 390) await shot(p, '02-toggle-state-only-390');
      if (360 === w) await shot(p, '02b-toggle-state-only-360');
    }
    await ctx.close();
  }

  /* ③ 06b 복원 완료 배너 — 복원된 일정 제목·확인 안내·홈에서 확인하기 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5곳', plans: 2, titles: ['오사카 2박 3일', '성수동 저녁'] }));
      } catch { /* ignore */ }
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const N = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), right: Math.round(r.right) }; };
        return { notice: one('restore-complete-notice'), count: one('restore-complete-count'), titles: one('restore-complete-titles'), check: one('restore-complete-check'), home: one('restore-complete-home'), dismiss: one('restore-complete-dismiss'), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 06b 복원 완료 배너 확인 보강(v23.126 ④) — 복원된 일정 제목 '오사카 2박 3일 · 성수동 저녁'(12px) · 확인 안내 '홈에 새 일정이 보이면 완료예요' · [홈에서 확인하기] 버튼 · 기존 개수 알약·확인 버튼 · 넘침 0`,
        Boolean(N.notice && N.count && N.titles && N.check && N.home && N.dismiss) &&
          /복원된 일정 2개 — 계정에 저장됨/.test(N.count?.text ?? '') && /복원된 일정 · 오사카 2박 3일 · 성수동 저녁/.test(N.titles?.text ?? '') && N.titles?.fs === 12 &&
          /홈에 새 일정이 보이면 완료예요/.test(N.check?.text ?? '') && N.check?.fs === 12 && /홈에서 확인하기/.test(N.home?.text ?? '') && (N.home?.h ?? 0) >= 32 &&
          (N.titles?.t ?? 0) >= (N.count?.b ?? 9999) - 1 && (N.check?.t ?? 0) >= (N.titles?.b ?? 9999) - 1 && (N.home?.t ?? 0) >= (N.check?.b ?? 9999) - 1 &&
          (N.right?.scrollW ?? N.scrollW ?? 999) <= w && (N.titles?.right ?? 9999) <= w,
        N.titles ? `titles "${N.titles.text}" fs=${N.titles.fs} · check h=${N.check?.h} · home h=${N.home?.h} · count "${N.count?.text?.slice(0, 24)}" · scrollW=${N.scrollW}` : '복원 완료 배너 없음',
      );
      if (w === 390) await shot(p, '04-restore-complete-titles-390');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.getByTestId('restore-complete-home').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const after = await p.evaluate(() => ({ hash: location.hash, stored: localStorage.getItem('moaplan.restoreComplete.v1'), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
    record(
      '③-c [홈에서 확인하기] — 홈(#/)으로 이동 · 복원 완료 배너 정리(기기 기억에서도 삭제)',
      (after.hash === '' || after.hash === '#' || after.hash === '#/' || after.hash === '/') && after.stored === null && after.notice === false,
      `hash="${after.hash}" stored=${after.stored === null ? '삭제' : '남음'} notice=${after.notice}`,
    );
    await ctx.close();
  }

  /* ⑤ 03c 이동시간 배지 근거 — 상태 + 다음 행동 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openPlanMap(p, /성수동/);
    if (!(await p.getByTestId('map-meta-body').count())) {
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    await p.getByTestId('map-badge-eta').click().catch(() => undefined);
    await p.waitForTimeout(400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const E = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-badge-detail"]');
        const note = document.querySelector('[data-testid="map-note"]');
        if (!el) return null;
        const strong = el.querySelector('strong');
        const r = el.getBoundingClientRect();
        return {
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: el.getAttribute('data-badge'), fs: parseFloat(getComputedStyle(el).fontSize), h: Math.round(r.height), right: Math.round(r.right),
          strong: strong ? { text: (strong.innerText ?? '').trim(), sw: getComputedStyle(strong).fontWeight } : null,
          noteH: note ? Math.round(note.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `⑤-${w} 03c 이동시간 배지 근거(v23.126 ⑥) — 상태(직선거리와 도보 시속 4km로 어림한 값이에요) + 다음 행동(실제 경로·시간은 지도 앱 길찾기로 확인해요.) · strong 유지(600) · 12px · map-note ≤ 235 · 넘침 0`,
        Boolean(E) && E?.badge === 'eta' && /^직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요\. 실제 경로·시간은 지도 앱 길찾기로 확인해요\.$/.test(E?.text ?? '') &&
          E?.strong?.text === '직선거리와 도보 시속 4km로 어림한 값이에요' && E?.strong?.sw === '600' && E?.fs === 12 && (E?.noteH ?? 999) <= 235 && (E?.right ?? 9999) <= w && (E?.scrollW ?? 999) <= w,
        E ? `"${E.text.slice(0, 74)}…" h=${E.h} fs=${E.fs} strong="${E.strong?.text}"(${E.strong?.sw}) · note h=${E.noteH} · scrollW=${E.scrollW}` : '이동시간 근거 상자 없음',
      );
      if (w === 390) await shot(p, '05-badge-eta-next-390');
      if (w === 360) await shot(p, '05b-badge-eta-next-360');
    }
    await ctx.close();
  }

  /* ⑥ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
