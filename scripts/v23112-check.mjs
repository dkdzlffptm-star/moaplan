/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.111 제3자 외부 평가 후보(무료·웹 범위)의 실제 화면
 *   ① 00-home 예시 카드 협업 수치 보강 — 데모 시드의 예시(성수동·오사카)는 실제 수치 그대로(투표 2/일행 2 ·
 *      투표 1/일행 2 · data-example 0) · 제주(투표 0·일행 1)는 실제 0 그대로 · '예시' 배지 유지.
 *      (서버 시드 0/0 예시의 예시 수치 3/2 표시는 라이브 검사 ⑮-4 와 단위 ②에서 확인)
 *   ② 05b-paywall-example 아코디언 불릿화 — 3묶음(지금 (베타) / 정식 출시 후 / 데이터 · 복원) ·
 *      각 묶음 ul>li(list-disc) · 불릿 3/6/2개 · 사실 문장 유지 · 12px/18px · 아코디언 h ≤ 410 · 넘침 0
 *   ③ 00-home-360 기본 뷰포트(scroll 0) 하단 버튼 ↔ 탭바 간격 — 380px 이하 home-footer-row mt 12px ·
 *      '홈 화면에 추가' 아래 → 탭바 위 간격 ≥ 10px · FAB 겹침 0 · 390px 가운데 한 줄 유지
 *   ④ 03-map-basic 폴백 힌트 담백화 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 13px · 360px 한 줄 ·
 *      하단 상자 한 줄(≤32px) 유지
 *   ⑤ 버전 0.8.126 (v23.126) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23112
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23112');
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
const HINT = '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요';

try {
  /* ① 홈 예시 카드 — 데모는 실제 수치 그대로 · '예시' 배지 유지 · data-example 0 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1100);
      const H = await p.evaluate(() => {
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() || el.innerText?.replace(/\s+/g, ' ').trim() || '', w: Math.round(r.width), right: Math.round(r.right), top: Math.round(r.top) };
        };
        const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => ({
          title: c.querySelector('h3')?.textContent ?? '',
          pollBadge: box(c.querySelector('[data-testid="plan-card-poll-badge"]')),
          pollZero: box(c.querySelector('[data-testid="plan-card-poll-zero"]')),
          peopleBadge: box(c.querySelector('[data-testid="plan-card-people-badge"]')),
          peopleZero: box(c.querySelector('[data-testid="plan-card-people-zero"]')),
          badge: Boolean(c.querySelector('[data-testid="plan-example-badge"]')),
          exampleAttr: c.querySelector('[data-example="1"]') !== null,
        }));
        const hero = document.querySelector('[data-testid="home-hero"]');
        return {
          heroPoll: box(hero?.querySelector('[data-testid="hero-poll-badge"]') ?? null),
          heroPeople: box(hero?.querySelector('[data-testid="hero-people-badge"]') ?? null),
          heroState: hero?.querySelector('[data-testid="hero-poll-badge"]')?.getAttribute('data-state') ?? null,
          heroExample: hero?.querySelector('[data-example="1"]') !== null,
          heroBadge: Boolean(hero?.querySelector('[data-testid="plan-example-badge"]')),
          cards,
          exampleAttrs: document.querySelectorAll('[data-example="1"]').length,
          exampleBadges: document.querySelectorAll('[data-testid="plan-example-badge"]').length,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const osaka = H.cards.find((c) => /오사카/.test(c.title));
      const jeju = H.cards.find((c) => /제주/.test(c.title));
      record(
        `①-${w} 홈 예시 카드(데모) — 실제 수치 그대로: 히어로 '${H.heroPoll?.text}/${H.heroPeople?.text}'(${H.heroState}) · 오사카 '${osaka?.pollBadge?.text}/${osaka?.peopleBadge?.text}' · 제주 '${jeju?.pollZero?.text}/${jeju?.peopleBadge?.text}' · '예시' 배지 ${H.exampleBadges} · data-example ${H.exampleAttrs} · 넘침 0`,
        Boolean(jeju && osaka) && H.heroPoll?.text === '투표 2' && H.heroPeople?.text === '일행 2' && H.heroState === 'active' &&
          osaka?.pollBadge?.text === '투표 1' && osaka?.peopleBadge?.text === '일행 2' && osaka?.badge === true &&
          jeju?.pollZero?.text === '투표 전' && jeju?.peopleBadge?.text === '일행 1' && jeju?.badge === true &&
          H.heroExample === false && H.exampleAttrs === 0 && H.exampleBadges >= 2 && H.scrollW <= w,
        `hero "${H.heroPoll?.text}/${H.heroPeople?.text}" state=${H.heroState} badge=${H.heroBadge} · 오사카 "${osaka?.pollBadge?.text}/${osaka?.peopleBadge?.text}" badge=${osaka?.badge} · 제주 "${jeju?.pollZero?.text}/${jeju?.peopleBadge?.text}" badge=${jeju?.badge} · 예시배지 ${H.exampleBadges} · data-example ${H.exampleAttrs} · scrollW=${H.scrollW}`,
      );
      if (w === 360) await shot(p, '01-home-example-real-counts-360');
    }
    await ctx.close();
  }

  /* ② 05b-paywall-example 아코디언 불릿화 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const pass = p.getByText(/팀 패스/).first();
    if (await pass.count()) {
      await pass.click().catch(() => undefined);
      await p.waitForTimeout(1300);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const isOpen = await p.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"]')?.hasAttribute('open') ?? null);
      if (isOpen === false) {
        await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
        await p.waitForTimeout(450);
      }
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; }).catch(() => undefined);
      await p.waitForTimeout(350);
      const T = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!d) return null;
        const groups = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
          const cs = getComputedStyle(el);
          const lis = [...el.querySelectorAll('li')].map((li) => {
            const lcs = getComputedStyle(li);
            const r = li.getBoundingClientRect();
            return { text: (li.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), listStyle: lcs.listStyleType, display: lcs.display, fs: parseFloat(lcs.fontSize), lh: parseFloat(lcs.lineHeight) };
          });
          const ul = el.querySelector('ul');
          const ulcs = ul ? getComputedStyle(ul) : null;
          return { id: el.getAttribute('data-testid'), text: el.innerText.replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), h: Math.round(el.getBoundingClientRect().height), liCount: lis.length, lis, ulStyle: ulcs?.listStyleType ?? null };
        });
        return {
          /* v23.151 ① 계약 갱신 — 한 줄 접이식 안에 견본·기준 문단이 함께 들어가 바깥 높이 대신 약관 묶음(pro-terms-groups) 높이를 잰다. */
          open: d.hasAttribute('open'), h: Math.round((d.querySelector('[data-testid="pro-terms-groups"]')?.getBoundingClientRect().height ?? d.getBoundingClientRect().height)),
          text: d.innerText.replace(/\s+/g, ' ').trim(),
          groups, scrollW: document.documentElement.scrollWidth,
        };
      });
      const facts = ['일정 1건은 3,900원', '30일', '자동 갱신은 없어요', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서, 아이폰 앱은 App Store에서 결제와 환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원'];
      const g = T?.groups ?? [];
      const okT =
        Boolean(T) && T?.open === true && g.length === 3 &&
        g.map((x) => x.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
        /^지금 \(베타\)/.test(g[0]?.text ?? '') && /^정식 출시 후/.test(g[1]?.text ?? '') && /^데이터 · 복원/.test(g[2]?.text ?? '') &&
        g[0]?.liCount === 5 && g[1]?.liCount === 5 && g[2]?.liCount === 2 &&
        g.every((x) => x.fs === 12 && x.lh === 17 && x.ulStyle === 'disc' && x.lis.every((li) => li.listStyle === 'disc' && li.fs === 12 && li.h <= 90)) &&
        facts.every((f) => T?.text.includes(f)) &&
        (T?.h ?? 9999) <= 500 && (T?.scrollW ?? 9999) <= w;
      record(
        `②-${w} 페이월 아코디언 불릿화 — 3묶음 ul>li(5/5/2 · list-disc) · 문장 9사실 유지 · 12px/17px(v23.143 구분 카드) · h=${T?.h} ≤ 500 · 넘침 0`,
        okT,
        T ? `open=${T.open} h=${T.h} groups=${g.map((x) => x.id.replace('pro-terms-group-', '') + ' li' + x.liCount + ' ' + x.h + 'px/' + x.fs + '/' + x.lh + ' ' + x.ulStyle).join(' · ')} · 누락 facts=${facts.filter((f) => !T.text.includes(f)).join(',') || '없음'} · scrollW=${T.scrollW}` : '아코디언 없음',
      );
      await shot(p, `02-paywall-bullets-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await ctx.close();
  }

  /* ③ 00-home-360 기본 뷰포트(scroll 0) 하단 버튼 ↔ 탭바 간격 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(350);
      const F = await p.evaluate(() => {
        const box = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
        };
        const row = document.querySelector('[data-testid="home-footer-row"]');
        const nav = document.querySelector('nav');
        const navR = nav ? nav.getBoundingClientRect() : null;
        const pwa = box('[data-testid="home-pwa-hint"]');
        const ft = box('[data-testid="home-store-footer"]');
        const fab = box('[data-testid="home-new-plan"]');
        const overlap = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
        const lastBottom = Math.max(ft ? ft.b : 0, pwa ? pwa.b : 0);
        return {
          pwa, ft, fab, navTop: navR ? Math.round(navR.top) : null, lastBottom,
          mt: row ? getComputedStyle(row).marginTop : null, dir: row ? getComputedStyle(row).flexDirection : null,
          gap: navR ? Math.round(navR.top) - lastBottom : null,
          overlapPwa: overlap(fab, pwa), overlapFt: overlap(fab, ft),
          scrollY: Math.round(window.scrollY), scrollW: document.documentElement.scrollWidth,
        };
      });
      const small = w <= 380;
      /* 데모 빌드는 guestLive=false 라 '홈 화면에 추가'(home-pwa-hint)가 없다 — 있는 버튼 중 맨 아래(ft) 기준으로 탭바와의 간격을 잰다. */
      record(
        `③-${w} 홈 하단 버튼 여백(기본 뷰포트 scroll 0 · 데모) — ${small ? 'mt 4px · 한 줄(start 정렬)' : 'mt 20px · 가운데 한 줄'} · FAB 겹침 0 · 넘침 0 (v23.126 ⑤ · 탭바 간격은 라이브 ⑮-3 에서 실측)`,
        Boolean(F.ft && F.fab) && F.scrollY === 0 && F.overlapPwa === 0 && F.overlapFt === 0 &&
          (small ? F.mt === '4px' && F.dir === 'row' : F.mt === '20px' && F.dir === 'row') &&
          F.scrollW <= w,
        `맨 아래 버튼 bottom=${F.lastBottom} · nav top=${F.navTop} (간격 ${F.gap}px) · mt=${F.mt} dir=${F.dir} · fab ${F.fab?.l}~${F.fab?.r}@${F.fab?.t} · 겹침 ${F.overlapPwa}/${F.overlapFt} · scrollW=${F.scrollW}`,
      );
      if (small) await shot(p, '03-home-360-footer-gap');
    }
    await ctx.close();
  }

  /* ④ 03-map-basic 폴백 힌트 담백화 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      const M = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: el.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(r.height), r: Math.round(r.right), fs: parseFloat(cs.fontSize) };
        };
        const hintEl = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        const span = hintEl?.querySelector('span');
        return {
          active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
          hint: one('map-switch-fallback-hint'), spanSW: span ? span.scrollWidth : null, spanCW: span ? span.clientWidth : null,
          block: one('map-fallback-block'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `④-${w} 03-map-basic 폴백 힌트 — "${HINT}" · 13px · 힌트 한 줄(잘림 0) · 하단 상자 ≤ 32px · 넘침 0`,
        M.active === 'basic' && M.hint?.text === HINT && M.hint?.fs === 13 && (M.spanSW ?? 999) <= (M.spanCW ?? 0) + 1 && (M.hint?.r ?? 9999) <= w &&
          Boolean(M.block && M.toggle && M.source) && (M.block?.h ?? 999) <= 32 && M.scrollW <= w,
        `active=${M.active} · hint "${M.hint?.text}" fs=${M.hint?.fs} ${M.spanSW}/${M.spanCW} right=${M.hint?.r} · 상자 h=${M.block?.h} · scrollW=${M.scrollW}`,
      );
      if (w === 360) await shot(p, '04-map-hint-360');
    }
    await ctx.close();
  }

  /* ⑤ 버전 */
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
