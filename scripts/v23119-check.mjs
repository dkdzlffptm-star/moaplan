/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.118 3자 평가(평균 8.3) 후보 6건의 실제 화면.
 *   ① 05h 핀 1곳 힌트를 카드 헤더 바로 아래로 — 첫 뷰포트 안(스크롤 0) · 지도 조작 바 위 · map-note 밖 (v23.126 ①)
 *   ② 03c 배지 줄 간격(gap 4px) · 배지 근거 상자 여백 · 핵심 제약 굵게(font-weight 600 · innerText 유지) (v23.126 ③)
 *   ③ 05-paywall-boundary 상단 요약 다이어트 — 배지 22px · 옵션 카드 h ≤ 64 · 예시 2열 h ≤ 52/68 · 격자 행 24px 유지 · 경계 카드 아래 ≤ CTA 위 − 20 (v23.126 ②)
 *   ④ 05-guest-save-sheet 단계별 안내 — 경로 두 줄 앞 그림 번호(1·2) · '다운로드 폴더에 남고 파일 선택 창에서 골라요' 한 줄 · 시트 h ≤ 743 · 스크롤 0 (v23.126 ④)
 *   ⑤ 06b-guest-restore-prompt 단계별 안내 — guest-restore-howto 2단계(번호 1·2) · dlg h ≤ 640 · 순서 단계→확인→파일→노트→안내→버튼 (v23.126 ④)
 *   ⑥ 06 영수증 무료 스캔 1장 남음 경고(receipt-limit-soon · 2/3 → 보임 · 0/3 → 없음 · 3/3 → 한도 도달 유지) (v23.126 ⑤)
 *   ⑦ AI 코스 1회 남음 경고(ai-limit-soon · 1/2 → 보임 · 0/2 → 없음) (v23.126 ⑤)
 *   ⑧ 지도 폴백 힌트 '기본 지도(OSM)' 표기 · 360 한 줄(v23.126 ⑥)
 *   ⑨ 버전 0.8.126 (v23.126) · ⑩ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23119
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23119');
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
  /* ① 05h 핀 1곳 힌트 — 카드 헤더 바로 아래 · 첫 뷰포트 안(스크롤 0) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) {
      await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1500);
      if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
      if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
      await p.waitForTimeout(300);
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1800); }
    await p.waitForTimeout(800);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-single-place-hint"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const bar = document.querySelector('[data-testid="map-controls-bar"]')?.getBoundingClientRect();
        const head = document.querySelector('[data-testid="route-map-title"]')?.closest('div.flex.items-center.justify-between')?.getBoundingClientRect();
        return {
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: window.innerHeight,
          fs: parseFloat(cs.fontSize), color: cs.color, role: el.getAttribute('role'), inNote: Boolean(el.closest('[data-testid="map-note"]')),
          barTop: bar ? Math.round(bar.top) : null, headBottom: head ? Math.round(head.bottom) : null, right: Math.round(r.right), scrollW: document.documentElement.scrollWidth, scrollY: Math.round(window.scrollY),
        };
      });
      record(
        `①-${w} 05h 핀 1곳 힌트를 카드 헤더 바로 아래로(v23.126 ①) — 첫 뷰포트 안(스크롤 0 · bottom ≤ 뷰포트) · 헤더 아래·지도 조작 바 위 · map-note 밖 · 12px brand-700 · role=note · 넘침 0`,
        Boolean(H) && H?.text === '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' && H?.fs === 12 && H?.color === 'rgb(22, 85, 186)' && H?.role === 'note' &&
          H?.inNote === false && H?.top >= H?.headBottom - 1 && H?.bottom <= (H?.barTop ?? 0) + 1 && (H?.bottom ?? 9999) <= (H?.vh ?? 844) && (H?.bottom ?? 9999) - (H?.top ?? 0) <= 36 &&
          (H?.right ?? 9999) <= w && (H?.scrollW ?? 999) <= w,
        H ? `"${H.text.slice(0, 28)}…" ${H.top}~${H.bottom} (헤더 ${H.headBottom} / 바 ${H.barTop} / 뷰포트 ${H.vh}) · 12px ${H.color} · inNote=${H.inNote} · scrollW=${H.scrollW}` : '1곳 힌트 없음',
      );
      if (w === 390) await shot(p, '01-single-place-hint-top-390');
      if (w === 360) await shot(p, '01b-single-place-hint-top-360');
    }
    await ctx.close();
  }

  /* ② 03c 배지 간격 + 근거 상자·핵심 제약 굵게 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await openPlanMap(p, /성수동/);
      const toggle = p.getByTestId('map-meta-toggle').first();
      if (await toggle.count()) {
        const expanded = await toggle.getAttribute('aria-expanded');
        if (expanded !== 'true') { await toggle.click().catch(() => undefined); await p.waitForTimeout(900); }
      }
      await p.waitForTimeout(300);
      const B0 = await p.evaluate(() => {
        const row = document.querySelector('[data-testid="map-badges"]');
        const badges = [...(row?.querySelectorAll('button') ?? [])].map((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), padL: parseFloat(cs.paddingLeft) }; });
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        return { n: badges.length, rows: badges.length ? [...new Set(badges.map((b) => b.t))].length : 0, gap: badges.length > 1 ? badges[1].l - badges[0].r : null, badges, noteH: note ? Math.round(note.height) : null, scrollW: document.documentElement.scrollWidth };
      });
      const src = p.getByTestId('map-badge-source').first();
      if (await src.count()) {
        await src.scrollIntoViewIfNeeded().catch(() => undefined);
        await src.click().catch(() => undefined);
        await p.waitForTimeout(500);
        if (!(await p.getByTestId('map-badge-detail').count())) {
          await p.evaluate(() => document.querySelector('[data-testid="map-badge-source"]')?.click());
          await p.waitForTimeout(500);
        }
      }
      /* Gemini 코드 교차검증 [중] 반영 — 네 배지 모두 strong 이 실제 detail 원문 안에 있는지(en 포함) 확인한다. */
      const allStrong = [];
      for (const key of ['source', 'eta', 'place', 'transit']) {
        const btn = p.getByTestId(`map-badge-${key}`).first();
        if (await btn.count()) {
          await p.evaluate((k) => { const el = document.querySelector(`[data-testid="map-badge-${k}"]`); if (el?.getAttribute('aria-expanded') !== 'true') el?.click(); }, key);
          await p.waitForTimeout(250);
          allStrong.push(await p.evaluate(() => {
            const d = document.querySelector('[data-testid="map-badge-detail"]');
            const st = d?.querySelector('strong');
            const t = (d?.innerText ?? '').replace(/\s+/g, ' ').trim();
            const s = (st?.innerText ?? '').replace(/\s+/g, ' ').trim();
            return { badge: d?.getAttribute('data-badge') ?? null, strong: s, inText: Boolean(s) && t.includes(s), w: st ? getComputedStyle(st).fontWeight : null };
          }));
        }
      }
      const strongOk = allStrong.length === 4 && allStrong.every((x) => x.badge && x.strong && x.inText && x.w === '600');
      /* 다시 source 배지로 돌아와 상세 계약(아래)을 잰다. */
      await p.evaluate(() => { const el = document.querySelector('[data-testid="map-badge-source"]'); if (el?.getAttribute('aria-expanded') !== 'true') el?.click(); });
      await p.waitForTimeout(250);
      const B1 = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="map-badge-detail"]');
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        if (!d) return { detail: null, noteH: note ? Math.round(note.height) : null };
        const cs = getComputedStyle(d);
        const strong = d.querySelector('strong');
        return {
          detail: { text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), mt: cs.marginTop, py: cs.paddingTop, lh: cs.lineHeight, fs: parseFloat(cs.fontSize), strong: strong ? (strong.innerText ?? '').trim() : null, sw: strong ? getComputedStyle(strong).fontWeight : null, right: Math.round(d.getBoundingClientRect().right) },
          noteH: note ? Math.round(note.height) : null, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `②-${w} 03c 배지·설명 간격과 핵심 제약 굵게(v23.126 ② 통일) — 배지 4개(390 한 줄 · 360 두 줄 유지) · 간격 2px(제공자 무관) · 좌우 여백 6px(390 · v23.127 ④)/4px(360) · 근거 상자 mt 2px(v23.143 ②)·py 2px·행간 17px · strong 600 '거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.' · 배지 4종 모두 strong 이 원문 안(en 포함) · innerText 원문 유지 · map-note ≤ 200 · 넘침 0`,
        B0.n === 4 && B0.rows === (w === 390 ? 1 : 2) && B0.gap === 2 && B0.badges.every((b) => b.fs === 12 && b.padL === (w === 390 ? 6 : 4)) &&
          Boolean(B1.detail) && B1.detail?.text === 'OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.' &&
          B1.detail?.mt === '2px' && B1.detail?.py === '2px' && B1.detail?.lh === '17px' && B1.detail?.fs === 12 &&
          B1.detail?.strong === '거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.' && B1.detail?.sw === '600' && strongOk && (B1.detail?.right ?? 9999) <= w &&
          (B1.noteH ?? 999) <= (w === 390 ? 200 : 215) /* v23.134: 360 배지 2줄 + 길찾기 도크로 3px 여유 */ && (B0.scrollW ?? 999) <= w && (B1.scrollW ?? 999) <= w,
        `badges ${B0.n}개 rows=${B0.rows} gap=${B0.gap}px padL=${B0.badges[0]?.padL}px · detail mt=${B1.detail?.mt} py=${B1.detail?.py} lh=${B1.detail?.lh} strong="${B1.detail?.strong}" w=${B1.detail?.sw} · 4종strong=${allStrong.map((x) => `${x.badge}:${x.inText ? 'ok' : 'MISS'}`).join(',')} · noteH=${B1.noteH} · scrollW=${B1.scrollW}`,
      );
      if (w === 390) await shot(p, '02-badge-detail-spacing-390');
      if (w === 360) await shot(p, '02b-badge-detail-spacing-360');
    }
    await ctx.close();
  }

  /* ③ 05-paywall-boundary 상단 요약 다이어트 */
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
        const badge = dlg?.querySelector('span.rounded-full');
        const cta = dlg?.querySelector('.sticky.-bottom-5');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          badgeH: badge ? Math.round(badge.getBoundingClientRect().height) : null,
          option: box('pro-option-team'), example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'),
          glance: box('pro-compare-glance'), baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'),
          ctaWrap: cta ? { t: Math.round(cta.getBoundingClientRect().top) } : null,
          lis: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => Math.round(li.getBoundingClientRect().height)),
          money: (txt.match(/3,900원/g) ?? []).length, freeText: (document.querySelector('[data-testid="pro-pass-free-box"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          optionText: (document.querySelector('[data-testid="pro-option-team"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const exLimit = w === 390 ? 58 : 68;
      record(
        `③-${w} 05-paywall-boundary 상단 요약 다이어트(v23.126 ②) — 배지 h 22 · 옵션 카드 h ≤ 64 · 예시 2열 h ≤ ${exLimit} · 무료/유료 같은 높이 · 격자 2줄 칸 h 34(v23.193) 유지 · 경계 카드 아래 ≤ CTA 위 − 20 · 문구·금액 그대로 · 넘침 0`,
        Boolean(P.option && P.example && P.free && P.paid && P.glance && P.baseline && P.unlocks && P.previews && P.terms && P.ctaWrap) &&
          /* v23.150 ① 계약 갱신 — 무료/유료 2열(같은 높이·같은 줄)은 '계속 무료' 한 줄(≤22px) + 접이식 상세 안 효용 예시로 분리. */
          P.badgeH === 22 && (P.option?.h ?? 99) <= 64 && (P.example?.h ?? 99) <= exLimit && (P.free?.h ?? 99) <= 22 && (P.free?.t ?? 0) >= (P.glance?.t ?? 0) &&
          P.lis.length === 5 && P.lis.slice(0, 4).every((x) => x === 34) && P.lis[4] === 23 && (P.glance?.b ?? 9999) <= (P.ctaWrap?.t ?? 0) - 20 &&
          (P.baseline?.b ?? 9999) <= (P.unlocks?.t ?? 0) + 1 && (P.unlocks?.b ?? 9999) <= (P.previews?.t ?? 0) + 1 && (P.terms?.b ?? 9999) <= (P.ctaWrap?.t ?? 0) &&
          P.money === 1 && P.freeText === '계속 무료 라이브·공유·투표·준비물·지도·N빵 정산' && /팀 패스 지금 무료 출시 후 3,900원 일정 1건 · 30일/.test(P.optionText ?? '') && (P.scrollW ?? 999) <= w,
        `dlg h=${P.dlgH} · badge=${P.badgeH} · option=${P.option?.h} · example=${P.example?.h} · free/paid=${P.free?.h}/${P.paid?.h} · glance bottom=${P.glance?.b} ≤ CTAwrap ${P.ctaWrap?.t}−20=${(P.ctaWrap?.t ?? 0) - 20} · lis=${P.lis.join(',')} · money=${P.money} · scrollW=${P.scrollW}`,
      );
      if (w === 390) await shot(p, '03-paywall-diet-390');
      if (w === 360) await shot(p, '03b-paywall-diet-360');
    }
    await ctx.close();
  }

  /* ④ 05-guest-save-sheet 단계별 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
        const spans = [...document.querySelectorAll('[data-testid="guest-sheet-backup-path"] > span')].map((s) => { const b = getComputedStyle(s, '::before'); return { text: (s.innerText ?? '').replace(/\s+/g, ' ').trim(), content: b.content, w: b.width, h: b.height, bg: b.backgroundColor }; });
        return { h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, path: one('guest-sheet-backup-path'), help: one('guest-sheet-path-help'), steps: one('guest-sheet-steps'), next: one('guest-sheet-next-step'), backup: one('guest-sheet-backup'), spans, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 05-guest-save-sheet 단계별 안내(v23.193 ② — 경로 줄 번호 배지 0 · 아이콘 두 줄 · ::before 1·2 없음) — help 줄 0(자세히 보기로 이동) · 다음 단계 아래 · 시트 h ≤ 743 · 스크롤 0 · 넘침 0`,
        Boolean(S.path && !S.help && !S.next && S.backup) && S.spans.length === 2 &&
          /* v23.193 ④ — ::before 1·2 그림 번호 → 경로 줄 1/2·2/2 통일 배지 */
          S.spans[0].content === 'none' && S.spans[1].content === 'none' &&
          S.spans[0].text === '다운로드 › moaplan-backup-날짜.json' && S.spans[1].text === "마이 › '백업 파일에서 복원'" &&
          S.path?.text === "다운로드 › moaplan-backup-날짜.json 마이 › '백업 파일에서 복원'" &&
          S.path?.h === 38 &&
          (S.backup?.t ?? 0) >= (S.path?.b ?? 9999) - 1 &&
          (S.path?.t ?? 0) >= (S.steps?.b ?? 9999) - 1 &&
          (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        S.path ? `h=${S.h} scroll=${S.scrollH}/${S.clientH} · path h=${S.path.h} "${S.path.text.slice(0, 40)}…" · before0=${S.spans[0].content} ${S.spans[0].w} · before1=${S.spans[1].content} · help=${S.help ? '남음' : '0'} · scrollW=${S.scrollW}` : '시트 없음',
      );
      if (w === 390) await shot(p, '04-guest-sheet-path-steps-390');
      if (w === 360) await shot(p, '04b-guest-sheet-path-steps-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 06b-guest-restore-prompt 단계별 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const G = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
      const items = [...document.querySelectorAll('[data-testid="guest-restore-howto"] li')].map((li) => ({ text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), num: (li.querySelector('span')?.innerText ?? '').trim(), numBg: li.querySelector('span') ? getComputedStyle(li.querySelector('span')).backgroundColor : null }));
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, steps: one('guest-restore-steps'), check: one('guest-restore-check'), file: one('guest-restore-file'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), items, scrollW: document.documentElement.scrollWidth };
    });
    record(
      '⑤ 06b-guest-restore-prompt 단계별 안내(v23.146 ②) — guest-restore-howto 2단계(번호 1·2 원 · 12px) · "안 열리면 복원 버튼 → 위 백업 파일을 고르면 불러와요 + 홈에 새 일정이 보이면 완료" · 별도 확인 상자 0 · 순서 단계→파일→노트→안내→버튼 · dlg h ≤ 640 · 넘침 0',
      Boolean(G && G.howto && G.go && G.note) && G.check === null && G.items.length === 2 && G.items[0].num === '1' && G.items[1].num === '2' && G.items[0].numBg === 'rgb(23, 95, 214)' &&
        /창이 안 열리면 마이 맨 위 '백업 파일에서 복원'을 누르세요\./.test(G.items[0].text ?? '') && /위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요\./.test(G.items[1].text ?? '') &&
        G.howto?.fs === 12 && (G.howto?.t ?? 0) >= (G.note?.b ?? 9999) - 1 && (G.go?.t ?? 0) >= (G.howto?.b ?? 9999) - 1 &&
        (G.note?.t ?? 0) >= (G.file?.b ?? 9999) - 1 && (G.file?.t ?? 0) >= (G.steps?.b ?? 9999) - 1 &&
        (G.dlgH ?? 9999) <= 640 && /복원하러 가기/.test(G.go?.text ?? '') && (G.scrollW ?? 999) <= 390,
      G?.howto ? `dlgH=${G.dlgH} · howto h=${G.howto.h} fs=${G.howto.fs} 2단계 "${G.items[0].text.slice(0, 26)}…" / "${G.items[1].text.slice(0, 24)}…" · go top=${G.go?.t} · scrollW=${G.scrollW}` : '복원 안내 시트 없음',
    );
    await shot(p, '05-restore-prompt-howto-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑥ 06 영수증 무료 스캔 1장 남음 경고 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const planId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
    const openReceipt = async (used) => {
      await p.evaluate(({ id, n }) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, String(n)); } catch { /* ignore */ } }, { id: planId, n: used });
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1900);
      const splitTab = p.getByTestId('plan-subtab-split');
      if (await splitTab.count()) { await splitTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
      const cta = p.getByTestId('receipt-scan-cta').first();
      if (await cta.count()) { await cta.click().catch(() => undefined); await p.waitForTimeout(1100); }
      return p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), right: Math.round(r.right), role: el.getAttribute('role') }; };
        return { soon: one('receipt-limit-soon'), reached: one('receipt-limit-reached'), free: one('receipt-free-limit'), btn: one('receipt-photo-button'), scrollW: document.documentElement.scrollWidth };
      });
    };
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(300);
      const R = await openReceipt(2);
      record(
        `⑥-${w} 06 영수증 무료 스캔 1장 남음 경고(v23.126 ⑤) — receipt-limit-soon(role=status · 12px) '무료 스캔이 1장 남았어요 … 마이 › 백업 파일로 받아 둘 수 있어요' · 한도 도달 안내 0 · 사진 버튼 활성 · 넘침 0`,
        Boolean(R.soon && R.free && R.btn) && /무료 스캔이 1장 남았어요/.test(R.soon?.text ?? '') && /마이 › 백업 파일로 받아 둘 수 있어요/.test(R.soon?.text ?? '') &&
          R.soon?.fs === 12 && R.soon?.role === 'status' && R.reached === null && /영수증 사진 선택하기/.test(R.btn?.text ?? '') && (R.soon?.right ?? 9999) <= w && (R.scrollW ?? 999) <= w,
        R.soon ? `"${R.soon.text.slice(0, 34)}…" fs=${R.soon.fs} h=${R.soon.h} role=${R.soon.role} · reached=${R.reached ? '있음' : '0'} · btn "${R.btn?.text}" · scrollW=${R.scrollW}` : '1장 남음 경고 없음',
      );
      if (w === 390) await shot(p, '06-receipt-limit-soon-390');
      if (w === 360) await shot(p, '06b-receipt-limit-soon-360');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const R0 = await openReceipt(0);
    record(
      '⑥-c 06 영수증 0/3 — 1장 남음 경고 없음(receipt-limit-soon 0) · 한도 도달 안내 0',
      R0.soon === null && R0.reached === null,
      `soon=${R0.soon ? '있음' : '0'} · reached=${R0.reached ? '있음' : '0'} · free "${R0.free?.text.slice(0, 30)}…"`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑦ AI 코스 1회 남음 경고 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const openAi = async (used) => {
      await p.evaluate((n) => { try { localStorage.setItem('moaplan.free.ai.v1.u_demo_moa', String(n)); } catch { /* ignore */ } }, used);
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1900);
      await p.getByTestId('plan-tools').click().catch(() => undefined);
      await p.waitForTimeout(800);
      await p.getByTestId('more-ai-fill').click().catch(() => undefined);
      await p.waitForTimeout(1300);
      return p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), right: Math.round(r.right), role: el.getAttribute('role') }; };
        return { soon: one('ai-limit-soon'), reached: one('ai-limit-reached'), free: one('ai-free-limit'), run: Boolean(document.querySelector('[data-testid="ai-run"]')), scrollW: document.documentElement.scrollWidth };
      });
    };
    const A1 = await openAi(1);
    record(
      '⑦ AI 코스 1회 남음 경고(v23.126 ⑤) — ai-limit-soon(role=status · 12px) "무료 AI 코스가 1회 남았어요 … 마이 › 백업 파일로 받아 둘 수 있어요" · 한도 도달 안내 0 · 만들기 버튼 유지 · 넘침 0',
      Boolean(A1.soon && A1.free) && /무료 AI 코스가 1회 남았어요/.test(A1.soon?.text ?? '') && /마이 › 백업 파일로 받아 둘 수 있어요/.test(A1.soon?.text ?? '') &&
        A1.soon?.fs === 12 && A1.soon?.role === 'status' && A1.reached === null && A1.run === true && (A1.soon?.right ?? 9999) <= 390 && (A1.scrollW ?? 999) <= 390,
      A1.soon ? `"${A1.soon.text.slice(0, 34)}…" fs=${A1.soon.fs} h=${A1.soon.h} role=${A1.soon.role} · free "${A1.free?.text.slice(0, 30)}…" · run=${A1.run} · scrollW=${A1.scrollW}` : 'AI 1회 남음 경고 없음',
    );
    await shot(p, '07-ai-limit-soon-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    const A0 = await openAi(0);
    record('⑦-b AI 코스 0/2 — 1회 남음 경고 없음(ai-limit-soon 0) · 한도 도달 안내 0', A0.soon === null && A0.reached === null, `soon=${A0.soon ? '있음' : '0'} · reached=${A0.reached ? '있음' : '0'}`);
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑧ 지도 폴백 힌트 '기본 지도(OSM)' 표기 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await openPlanMap(p, /성수동/);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const M = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const sp = el.querySelector('span');
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), right: Math.round(r.right), sw: sp?.scrollWidth ?? null, cw: sp?.clientWidth ?? null, truncated: sp ? sp.scrollWidth > sp.clientWidth + 1 : null, role: el.getAttribute('role'), active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑧-${w} 지도 폴백 힌트 '기본 지도(OSM)' 표기(v23.126 ⑥) — "지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요" · 13px · role=status · 잘림 0(한 줄) · 넘침 0`,
        Boolean(M) && M?.text === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' && M?.fs === 13 && M?.role === 'status' && M?.truncated === false && (M?.h ?? 99) <= 28 && (M?.right ?? 9999) <= w && (M?.scrollW ?? 999) <= w,
        M ? `"${M.text}" fs=${M.fs} h=${M.h} sw/cw=${M.sw}/${M.cw} truncated=${M.truncated} active=${M.active} · scrollW=${M.scrollW}` : '폴백 힌트 없음(지도 연결 가능 상태)',
      );
      if (w === 390) await shot(p, '08-fallback-osm-hint-390');
      if (w === 360) await shot(p, '08b-fallback-osm-hint-360');
    }
    await ctx.close();
  }

  /* ⑨ 버전 */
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
    record(`⑨ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑩ pageerror */
  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
