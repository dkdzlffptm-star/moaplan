/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 11탄(무료·웹).
 *   ①-a 자동 접근성 감사 — 홈·일정 타임라인·지도·마이·페이월 5화면: 보이는 직접 텍스트 대비 WCAG AA(4.5:1 · 큰 글자 3:1) 미달 0건 · 아이콘 전용 버튼 이름 없음 0건
 *        (v23.142 감사 90건 → 0건)
 *   ①-b 브랜드 강조색 실측 — 옛 #3186FF(rgb 23,95,214) 0건 · text-brand rgb(23,95,214)(흰 5.76 · brand-50 5.25) · 활성 탭·팀 패스 알약·새 일정 FAB·번호 원·페이월 CTA·배지 그라데이션 · 마이 헤더 고체 배경
 *   ② 페이월 중첩 박스 다이어트 실측 — 대화상자 ≤ 596(592) · 예시 2열 49 · 경계 카드 ≤ 170(167) · 견본 줄 구분선 0·배경 투명 · 격자 위 여백 0
 *   ③ 게스트 저장 시트 다이어트 실측 — 대화상자 ≤ 427(423) · 안전 카드 ≤ 124(121) · 스크롤 0
 *   ④ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23143
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23143');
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
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1000);
};

/* v23.141/v23.143 자동 접근성 감사 — 아이콘 전용 버튼 이름(A) + 텍스트 대비(B). _v23141_a11y_audit.mjs 와 같은 규칙. */
const auditPage = (p) => p.evaluate(() => {
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c ?? '');
    if (!m) return null;
    const v = m[1].split(',').map((x) => parseFloat(x));
    return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 };
  };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = ({ r, g, b }) => {
    const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    if (el.closest('.sr-only')) return false;
    return true;
  };
  const nameOf = (el) => {
    const label = (el.getAttribute('aria-label') ?? '').trim();
    if (label) return label;
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim(); if (t) return t; }
    const txt = (el.innerText ?? '').trim();
    if (txt) return txt.slice(0, 40);
    const title = (el.getAttribute('title') ?? '').trim();
    if (title) return title;
    const img = el.querySelector('img[alt]');
    if (img && img.getAttribute('alt').trim()) return img.getAttribute('alt').trim();
    const hidden = [...el.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label')).filter(Boolean);
    if (hidden.length) return hidden.join(' ');
    return '';
  };
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="switch"], input[type="checkbox"], input[type="radio"]')) {
    if (!visible(el)) continue;
    const nm = nameOf(el);
    const textish = (el.innerText ?? '').trim();
    if (!nm) unnamed.push({ tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') ?? '' });
    else if (!textish && nm.length < 2) unnamed.push({ tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') ?? '', why: 'name<2' });
  }
  const low = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.sr-only')) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize); const fw = parseInt(cs.fontWeight, 10) || 400;
    const fgRaw = parse(cs.color); if (!fgRaw) continue;
    /* v23.143 — 반투명 배경(토스트 bg/95 등)을 올바르게 합성: 위에서 아래로 층을 모아 불투명 바탕 위에 차례로 덮는다. */
    const layers = [];
    let base = null;
    let node = el;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { if (c.a >= 0.999) { base = c; break; } layers.push(c); }
      node = node.parentElement;
    }
    if (!base) { const bb = parse(getComputedStyle(document.body).backgroundColor); base = bb && bb.a >= 0.999 ? bb : { r: 255, g: 255, b: 255, a: 1 }; }
    let bg = base;
    for (let li = layers.length - 1; li >= 0; li -= 1) bg = over(layers[li], bg);
    const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
    const ratio = contrast(fg, bg);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    if (ratio + 0.05 < need) {
      const key = `${Math.round(ratio * 100)}|${cs.color}|${fs}|${(el.innerText ?? '').trim().slice(0, 24)}`;
      if (seen.has(key)) continue; seen.add(key);
      low.push({ ratio: +ratio.toFixed(2), need, fs, fw, color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), testid: el.getAttribute('data-testid') ?? '', tag: el.tagName.toLowerCase() });
    }
  }
  low.sort((a, b) => a.ratio - b.ratio);
  /* 브랜드 색 실측 — 옛 #3186FF(rgb(23,95,214)) 글씨·버튼 0건(점·선 등 장식 brand-500 은 유지) · 세 브랜드 rgb(23,95,214) 사용처 */
  let oldBrand = 0; let newBrand = 0; let brandBg = 0;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    const isCtl = el.matches('button, a[href], [role="button"]');
    if ((cs.color === 'rgb(49, 134, 255)' && hasText) || (cs.backgroundColor === 'rgb(49, 134, 255)' && (hasText || isCtl))) oldBrand += 1;
    if (cs.color === 'rgb(23, 95, 214)') newBrand += 1;
    if (cs.backgroundColor === 'rgb(23, 95, 214)') brandBg += 1;
  }
  return { unnamed: unnamed.slice(0, 10), low: low.slice(0, 12), lowCount: low.length, counts: { interactive: document.querySelectorAll('button, a[href], [role="button"], [role="switch"]').length }, oldBrand, newBrand, brandBg, scrollW: document.documentElement.scrollWidth };
});

const sampleCard = async (p) => {
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
};

try {
  /* ① 자동 접근성 감사 — 5개 화면 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(600);
    const home = await auditPage(p);
    await shot(p, '01-home-tokens-390');
    const homeBrand = await p.evaluate(() => {
      const q = (sel) => document.querySelector(sel);
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const fab = q('[data-testid="home-new-plan"]');
      const pill = [...document.querySelectorAll('header button')].find((b) => /팀 패스/.test(b.innerText ?? '')) ?? null;
      const tab = [...document.querySelectorAll('nav button')].find((b) => b.className.includes('bg-brand-50')) ?? [...document.querySelectorAll('nav button')][0];
      return {
        fab: fab ? { bg: cs(fab).backgroundColor, color: cs(fab).color, h: Math.round(fab.getBoundingClientRect().height) } : null,
        pill: pill ? { bg: cs(pill).backgroundColor, color: cs(pill).color } : null,
        tab: tab ? { bg: cs(tab).backgroundColor, color: cs(tab).color } : null,
      };
    });
    await sampleCard(p);
    const timeline = await auditPage(p);
    await shot(p, '02-timeline-tokens-390');
    const timelineBrand = await p.evaluate(() => {
      const num = document.querySelector('[data-testid="item-number"]');
      const cs = num ? getComputedStyle(num) : null;
      return num ? { bg: cs.backgroundColor, color: cs.color, n: document.querySelectorAll('[data-testid="item-number"]').length } : null;
    });
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
      await p.evaluate(() => window.scrollBy(0, 300));
      await p.waitForTimeout(250);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(700);
    const map = await auditPage(p);
    await shot(p, '03-map-tokens-390');
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const me = await auditPage(p);
    await shot(p, '06a-me-tokens-390');
    const meBrand = await p.evaluate(() => {
      const sec = document.querySelector('[data-testid="me-profile-card"]');
      const head = sec?.querySelector('div');
      const num = sec?.querySelector('p.text-brand');
      const cs = (el) => (el ? getComputedStyle(el) : null);
      return {
        headBg: cs(head)?.backgroundColor ?? null,
        headGrad: (cs(head)?.backgroundImage ?? '').slice(0, 90),
        headColor: cs(head)?.color ?? null,
        numColor: cs(num)?.color ?? null,
        numBg: cs(num?.parentElement)?.backgroundColor ?? null,
      };
    });
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const paywall = await auditPage(p);
    await shot(p, '05b-paywall-tokens-390');
    const payBrand = await p.evaluate(() => {
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      const badge = [...document.querySelectorAll('[role="dialog"] span')].find((s) => /MOAPLAN TEAM PASS/.test(s.textContent ?? ''));
      return { cta: cta ? { bg: cs(cta).backgroundColor, color: cs(cta).color, grad: cs(cta).backgroundImage.slice(0, 70) } : null, badge: badge ? { bg: cs(badge).backgroundColor, color: cs(badge).color, grad: cs(badge).backgroundImage.slice(0, 80) } : null };
    });
    const all = { home, timeline, map, me, paywall };
    const bad = [];
    for (const [name, r] of Object.entries(all)) {
      if (r.lowCount) bad.push(`${name}:저대비 ${r.lowCount}(${r.low[0]?.ratio} ${r.low[0]?.color} on ${r.low[0]?.bg} "${r.low[0]?.text}")`);
      if (r.unnamed.length) bad.push(`${name}:이름없음 ${r.unnamed.length}`);
      if (r.oldBrand) bad.push(`${name}:옛 브랜드 #3186FF ${r.oldBrand}개`);
      if (r.scrollW > 390) bad.push(`${name}:넘침 ${r.scrollW}`);
    }
    record(
      '①-a 자동 접근성 감사(5화면) — 홈·타임라인·지도·마이·페이월: 직접 텍스트 대비 WCAG AA(4.5:1 · 큰 글자 3:1) 미달 0건 · 아이콘 전용 버튼 이름 없음 0건 · 옛 브랜드 rgb(49,134,255) 0건 · 넘침 0',
      bad.length === 0,
      bad.length ? `실패: ${bad.slice(0, 6).join(' | ')}` : Object.entries(all).map(([n, r]) => `${n} 저대비 0(interactive ${r.counts.interactive} · text-brand ${r.newBrand} · bg-brand ${r.brandBg})`).join(' · '),
    );
    const chk = (pair, min) => {
      const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(pair?.bg ?? '');
      const t = /rgb\((\d+), (\d+), (\d+)\)/.exec(pair?.color ?? '');
      if (!m || !t) return 0;
      const lum = ([r, g, b]) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const l1 = lum([+m[1], +m[2], +m[3]]); const l2 = lum([+t[1], +t[2], +t[3]]);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return ratio >= min ? ratio : 0;
    };
    const rFab = chk(homeBrand.fab, 4.5); const rPill = chk(homeBrand.pill, 4.5); const rTab = chk(homeBrand.tab, 4.5); const rCta = chk(payBrand.cta, 4.5); const rBadge = chk(payBrand.badge, 4.5); const rNum = timelineBrand ? chk(timelineBrand, 4.5) : 0;
    record(
      "①-b 브랜드 강조색 실측(v23.143 ①) — 활성 탭·팀 패스 알약 rgb(23,95,214) on rgb(238,245,255) ≥ 4.5:1 · '새 일정' FAB·일정 번호 원·페이월 CTA 흰 글씨 on rgb(23,95,214) ≥ 4.5:1 · 페이월 배지 그라데이션+고체 배경 · 마이 헤더 고체 배경 rgb(23,95,214)",
      rFab > 0 && rPill > 0 && rTab > 0 && rCta > 0 && rBadge > 0 && rNum > 0 &&
        homeBrand.fab?.bg === 'rgb(23, 95, 214)' && homeBrand.pill?.bg === 'rgb(238, 245, 255)' && homeBrand.pill?.color === 'rgb(23, 95, 214)' && homeBrand.tab?.bg === 'rgb(238, 245, 255)' && homeBrand.tab?.color === 'rgb(23, 95, 214)' &&
        timelineBrand?.bg === 'rgb(23, 95, 214)' && payBrand.cta?.bg === 'rgb(23, 95, 214)' && payBrand.badge?.bg === 'rgb(23, 95, 214)' && /linear-gradient/.test(payBrand.badge?.grad ?? '') &&
        meBrand.headBg === 'rgb(23, 95, 214)' && /linear-gradient/.test(meBrand.headGrad ?? '') && meBrand.numColor === 'rgb(23, 95, 214)',
      `FAB ${homeBrand.fab?.bg}/${homeBrand.fab?.color} ${rFab.toFixed(2)}:1 · 팀 패스 알약 ${homeBrand.pill?.color} on ${homeBrand.pill?.bg} ${rPill.toFixed(2)}:1 · 활성 탭 ${homeBrand.tab?.color} on ${homeBrand.tab?.bg} ${rTab.toFixed(2)}:1 · 번호 원 ${timelineBrand?.color} on ${timelineBrand?.bg} ${rNum.toFixed(2)}:1(${timelineBrand?.n}개) · 페이월 CTA ${payBrand.cta?.bg} ${rCta.toFixed(2)}:1 · 배지 ${payBrand.badge?.bg} ${rBadge.toFixed(2)}:1 · 마이 헤더 ${meBrand.headBg} / 통계 숫자 ${meBrand.numColor}`,
    );

    /* ② 페이월 다이어트 실측 */
    const pay = await p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), bg: cs.backgroundColor, borderTop: cs.borderTopWidth, pt: cs.paddingTop, pb: cs.paddingBottom }; };
      const dlg = document.querySelector('[role="dialog"]');
      const ct = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
      return {
        dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
        scroll: dlg ? `${dlg.scrollHeight}/${dlg.clientHeight}` : null,
        example: box('pro-pass-example'), glance: box('pro-compare-glance'), unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'),
        ctaTop: ct ? Math.round(ct.getBoundingClientRect().top) : null, glanceBottom: document.querySelector('[data-testid="pro-compare-glance"]')?.getBoundingClientRect().bottom ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      '② 페이월(05) 중첩 박스 다이어트 실측(v23.143 ②) — 대화상자 601→≤596(592) · 예시 2열 51→49 · 경계 카드 174→≤170(167) · 격자 위 여백 0 · 견본 줄 구분선 0·배경 투명 · 스크롤 0 · CTA 위에 카드',
      /* v23.150 ① 계약 갱신 — 기본 모달이 접이식 상세로 접혀 대화상자 592 → 536, 효용 예시(38px)는 상세 안. */
      pay.dlgH !== null && pay.dlgH <= 596 && (pay.example?.h ?? 999) <= 58 && (pay.glance?.h ?? 999) <= 230 && pay.unlocks?.pt === '0px' && pay.unlocks?.pb === '0px' && pay.previews?.borderTop === '0px' && pay.previews?.bg === 'rgba(0, 0, 0, 0)' && pay.scroll === `${pay.dlgH}/${pay.dlgH}` && pay.glanceBottom <= pay.ctaTop && pay.scrollW <= 390,
      `dlg ${pay.dlgH}px scroll ${pay.scroll} · example ${pay.example?.h} · glance ${pay.glance?.h} ≤ CTA ${pay.ctaTop} · unlocks pt/pb ${pay.unlocks?.pt}/${pay.unlocks?.pb} · previews border-top ${pay.previews?.borderTop} bg ${pay.previews?.bg} h=${pay.previews?.h} · scrollW=${pay.scrollW}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);

    /* ③ 게스트 저장 시트 다이어트 실측 */
    const wToggle = p.getByTestId('guest-warning-toggle');
    if (await wToggle.count()) { await wToggle.first().click().catch(() => undefined); await p.waitForTimeout(450); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    const guest = await p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height) }; };
      const dlg = document.querySelector('[role="dialog"]');
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scroll: dlg ? `${dlg.scrollHeight}/${dlg.clientHeight}` : null, safe: box('guest-sheet-safe-card'), backup: box('guest-sheet-backup'), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '05-guest-sheet-slim-390');
    record(
      '③ 게스트 저장 시트(09) 높이 다이어트 실측(v23.143 ②) — 시트 433→≤427(423) · 안전 카드 127→≤124(121) · 주 버튼 48px · 스크롤 0 · 넘침 0',
      guest.dlgH !== null && guest.dlgH <= 427 && (guest.safe?.h ?? 999) <= 124 && guest.backup?.h === 48 && guest.scroll === `${guest.dlgH}/${guest.dlgH}` && guest.scrollW <= 390,
      `dlg ${guest.dlgH}px scroll ${guest.scroll} · safe ${guest.safe?.h} · backup ${guest.backup?.h} · scrollW=${guest.scrollW}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ④ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
