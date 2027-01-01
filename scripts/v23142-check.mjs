/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 10탄(무료·웹).
 *   ① 잔여 저대비 캡션 토큰 — 홈·일정 타임라인·지도·마이·페이월에서 text-ink-faint(#5F6B7A) · text-ink-mute(#576372) 를 쓰는 보이는 텍스트의
 *      계산 색·배경 대비가 모두 ≥ 4.5:1 · 옛 rgb(176,184,193)/rgb(139,149,161) 0
 *   ② 구간 칩 가로 스크롤 발견성 — 첫 방문 힌트 '옆으로 넘겨 보기' · 오른쪽 페이드(더 넘길 때만) · 누르면 넘김·기록 · 끝에서 페이드 사라짐 ·
 *      재방문 힌트 0 · 행 45px·카드 ≤ 620·가로 넘침 0
 *   ③ 지도 높이 300px 절대 높이 — 저장값 변형(200/420/9999/50/abc → 200/420/640/140/300) · 드래그 상한 640 · 키보드 ↑/↓ · 더블클릭 초기화 300 ·
 *      '크게 보기' 라벨·버튼 브랜드 강조 · 몰입 523px(844×0.62)
 *   ④ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23142
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23142');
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
  await p.waitForTimeout(900);
};
const openSampleMap = async (p) => {
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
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
};

/* 토큰 텍스트의 계산 대비 — 모든 보이는 직접 텍스트 노드 */
const tokenContrast = (p) => p.evaluate(() => {
  const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); if (!m) return null; const v = m[1].split(',').map((x) => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const cr = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const rows = [];
  let oldColor = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.sr-only')) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    if (/rgb\(176, 184, 193\)|rgb\(139, 149, 161\)/.test(cs.color)) oldColor += 1;
    /* 토큰 판정은 계산 색으로 — 조건부 클래스(`x ? 'text-ink-soft' : 'text-ink-faint'`)에서 실제 적용 색만 센다. */
    const tok = cs.color === 'rgb(95, 107, 122)' ? 'faint' : cs.color === 'rgb(87, 99, 114)' ? 'mute' : null;
    if (!tok) continue;
    const fgRaw = parse(cs.color); if (!fgRaw) continue;
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    let node = el;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { bg = c.a >= 0.999 ? c : over(c, bg); if (c.a >= 0.999) break; }
      node = node.parentElement;
    }
    const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
    rows.push({ tok, ratio: +cr(fg, bg).toFixed(2), color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) });
  }
  const pick = (t) => {
    const rs = rows.filter((x) => x.tok === t).sort((a, b) => a.ratio - b.ratio);
    return rs.length ? { n: rs.length, min: rs[0].ratio, worst: rs[0], colors: [...new Set(rs.map((x) => x.color))] } : { n: 0, min: null, worst: null, colors: [] };
  };
  return { faint: pick('faint'), mute: pick('mute'), oldColor, scrollW: document.documentElement.scrollWidth };
});

const mapMeasure = (p) => p.evaluate(() => {
  const box = (sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  const segs = document.querySelector('[data-testid="route-map-segments"]');
  const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
  const hint = document.querySelector('[data-testid="route-map-segments-hint"]');
  const handle = document.querySelector('[data-testid="route-map-resize"]');
  const mapEl = document.querySelector('[data-map-scope] .leaflet-container') ?? document.querySelector('[data-map-scope] [class*="rounded-none"]');
  const scope = document.querySelector('[data-map-scope]');
  const card = scope?.closest('.card');
  const fcs = fade ? getComputedStyle(fade) : null;
  const immBtn = document.querySelector('[data-testid="map-immersive"]');
  const immLabel = document.querySelector('[data-testid="map-immersive-label"]');
  return {
    cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
    segs: segs ? { ...box(segs), sw: segs.scrollWidth, cw: segs.clientWidth, sl: Math.round(segs.scrollLeft), more: segs.getAttribute('data-seg-more') } : null,
    chips: [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; }),
    fade: fade ? { ...box(fade), opacity: fcs?.opacity, visible: fade.getAttribute('data-visible'), pe: fcs?.pointerEvents } : null,
    hint: hint ? { ...box(hint), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: hint.getAttribute('aria-label') ?? '', color: getComputedStyle(hint).color } : null,
    badgeR: (() => { const b = document.querySelector('[data-testid="route-map-seg"] span.border-dashed'); return b ? Math.round(b.getBoundingClientRect().right) : null; })(),
    handle: handle ? { attr: handle.getAttribute('data-map-height'), vmin: handle.getAttribute('aria-valuemin'), vmax: handle.getAttribute('aria-valuemax'), vnow: handle.getAttribute('aria-valuenow') } : null,
    mapH: mapEl ? Math.round(mapEl.getBoundingClientRect().height) : null,
    imm: immBtn ? { w: box(immBtn).w, h: box(immBtn).h, bg: getComputedStyle(immBtn).backgroundColor, color: getComputedStyle(immBtn).color, border: getComputedStyle(immBtn).borderColor, pressed: immBtn.getAttribute('aria-pressed') } : null,
    immLabel: immLabel ? { text: (immLabel.innerText ?? '').trim(), color: getComputedStyle(immLabel).color, visible: box(immLabel).w > 0 } : null,
    scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
  };
});

try {
  /* ① 색 토큰 대비 — 5개 화면 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    const home = await tokenContrast(p);
    await shot(p, '01-home-tokens-390');
    const card = p.getByRole('button', { name: /성수동/ }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2200); }
    const timeline = await tokenContrast(p);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(600);
    const map = await tokenContrast(p);
    await shot(p, '03-map-tokens-390');
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const me = await tokenContrast(p);
    await shot(p, '06a-me-tokens-390');
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const paywall = await tokenContrast(p);
    await shot(p, '05b-paywall-tokens-390');
    const all = { home, timeline, map, me, paywall };
    const bad = [];
    for (const [name, r] of Object.entries(all)) {
      if (r.faint.n && r.faint.min < 4.5) bad.push(`${name}:faint ${r.faint.min} (${r.faint.worst.text})`);
      if (r.mute.n && r.mute.min < 4.5) bad.push(`${name}:mute ${r.mute.min} (${r.mute.worst.text})`);
      if (r.faint.colors.some((c) => c !== 'rgb(95, 107, 122)')) bad.push(`${name}:faint색 ${r.faint.colors.join('/')}`);
      if (r.mute.colors.some((c) => c !== 'rgb(87, 99, 114)')) bad.push(`${name}:mute색 ${r.mute.colors.join('/')}`);
      if (r.oldColor) bad.push(`${name}:옛 색 ${r.oldColor}개`);
      if (r.scrollW > 390) bad.push(`${name}:넘침 ${r.scrollW}`);
    }
    const desc = Object.entries(all).map(([n, r]) => `${n} faint ${r.faint.min ?? '-'}:1(${r.faint.n}) mute ${r.mute.min ?? '-'}:1(${r.mute.n})`).join(' · ');
    record(
      '① 잔여 저대비 캡션 토큰(v23.143 ①) — 홈·타임라인·지도·마이·페이월의 text-ink-faint rgb(95,107,122) #5F6B7A · text-ink-mute rgb(87,99,114) #576372 직접 텍스트 전부 계산 대비 ≥ 4.5:1 · 옛 rgb(176,184,193)/rgb(139,149,161) 0 · 넘침 0',
      bad.length === 0 && all.home.faint.n > 0 && all.timeline.mute.n > 0,
      bad.length ? `실패: ${bad.slice(0, 6).join(' | ')}` : desc,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ② 구간 칩 페이드·힌트 (390 / 360) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openSampleMap(p);
    await p.waitForTimeout(400);
    const first = await mapMeasure(p);
    await shot(p, `03-map-segs-hint-${w}`);
    const firstOk = Boolean(first.segs && first.fade && first.hint) && first.segs.h === (w <= 380 ? 51 : 55) && (first.segs.h ?? 99) >= 38 && first.segs.sw > first.segs.cw && first.segs.more === 'true' &&
      first.fade.visible === 'true' && Number(first.fade.opacity) === 1 && first.fade.pe === 'none' && /gradient/.test((await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="route-map-segments-fade"]')).backgroundImage))) &&
      first.hint.text === '' && /옆으로 넘겨 보기/.test(first.hint.aria ?? '') && first.hint.r <= w && first.hint.l >= 0 && first.hint.h <= 45 && first.hint.w <= 40 && first.hint.l >= (first.badgeR ?? 0) - 1 && first.chips[0].l >= 0 && first.chips[0].r <= w && first.chips.some((c) => c.r > w) && (first.cardH ?? 9999) <= 620 && first.scrollW <= w;
    record(
      `②-a-${w} 구간 칩 발견성(v23.143 ② · 첫 방문) — 행 45px 유지(≤380 py-1.5 → 51px · v23.192 ①) · 오른쪽 페이드 data-visible=true opacity 1 pointer-events none · 화살표 힌트(32×28 · ≤40px · aria '옆으로 넘겨 보기')가 페이드 안에 들어가 첫 칩의 4km/h 배지를 가리지 않는다(hint.l ≥ 배지 r) · 첫 칩 뷰포트 안·다음 칩 살짝 걸침 · 카드 ≤ 620 · 넘침 0`,
      firstOk,
      `segs h=${first.segs?.h} sw/cw=${first.segs?.sw}/${first.segs?.cw} more=${first.segs?.more} · fade ${first.fade?.visible}/op ${first.fade?.opacity}/${first.fade?.pe} · hint ${JSON.stringify(first.hint && { l: first.hint.l, r: first.hint.r, w: first.hint.w, h: first.hint.h, text: first.hint.text })} badgeR=${first.badgeR} · chips ${first.chips.length} first ${first.chips[0]?.l}~${first.chips[0]?.r} secondR=${first.chips[1]?.r} · card ${first.cardH} · scrollW=${first.scrollW}`,
    );
    /* 누르면 넘겨 주고 기기에 남긴다 */
    await p.getByTestId('route-map-segments-hint').click().catch(() => undefined);
    await p.waitForTimeout(800);
    const afterTap = await mapMeasure(p);
    const stored = await p.evaluate(() => localStorage.getItem('moaplan.routeSegHint.v1'));
    await shot(p, `03-map-segs-after-tap-${w}`);
    record(
      `②-b-${w} 힌트 누르면 오른쪽으로 넘김 — scrollLeft > 100 · 힌트 사라짐 · moaplan.routeSegHint.v1 = done · 페이드 유지(더 남음)`,
      Boolean(afterTap.segs) && afterTap.segs.sl > 100 && afterTap.hint === null && stored === 'done' && (afterTap.fade?.visible === 'true' || afterTap.segs?.more === 'false'),
      `scrollLeft=${afterTap.segs?.sl} · hint=${afterTap.hint ? '남음' : '없음'} · stored=${stored} · fade=${afterTap.fade?.visible} more=${afterTap.segs?.more}`,
    );
    /* 맨 끝까지 밀면 페이드가 사라진다 */
    await p.evaluate(() => { const s = document.querySelector('[data-testid="route-map-segments"]'); if (s) s.scrollLeft = 9999; });
    await p.waitForTimeout(450);
    const atEnd = await mapMeasure(p);
    await shot(p, `03-map-segs-end-${w}`);
    record(
      `②-c-${w} 맨 끝까지 밀면 페이드 숨김 — data-visible=false · opacity 0 · data-seg-more=false · 마지막 칩 오른쪽 ≤ ${w}`,
      atEnd.fade?.visible === 'false' && Number(atEnd.fade?.opacity) === 0 && atEnd.segs?.more === 'false' && (atEnd.chips[atEnd.chips.length - 1]?.r ?? 9999) <= w + 1,
      `fade ${atEnd.fade?.visible}/op ${atEnd.fade?.opacity} · more=${atEnd.segs?.more} · last ${atEnd.chips[atEnd.chips.length - 1]?.l}~${atEnd.chips[atEnd.chips.length - 1]?.r} · sl=${atEnd.segs?.sl}/${(atEnd.segs?.sw ?? 0) - (atEnd.segs?.cw ?? 0)}`,
    );
    /* 재방문 — 힌트 없이 페이드만 */
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    await openSampleMap(p);
    await p.waitForTimeout(400);
    const revisit = await mapMeasure(p);
    record(
      `②-d-${w} 재방문 — 1회 힌트는 다시 뜨지 않고 페이드·넘김 신호만 남는다(힌트 0 · 페이드 1 · 행 45/51px v23.192 ①)`,
      revisit.hint === null && revisit.fade?.visible === 'true' && revisit.segs?.h === (w <= 380 ? 51 : 55) && revisit.scrollW <= w,
      `hint=${revisit.hint ? '있음' : '없음'} · fade=${revisit.fade?.visible} · h=${revisit.segs?.h} · more=${revisit.segs?.more}`,
    );
    await ctx.close();
  }

  /* ③ 지도 높이 저장값 변형 + 드래그/키보드 + 크게 보기 강조 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openSampleMap(p);
    const variants = [];
    for (const [saved, expect] of [['200', 200], ['420', 420], ['9999', 640], ['50', 140], ['abc', 300]]) {
      await p.evaluate((v) => localStorage.setItem('moaplan.mapHeight.route', v), saved);
      await p.reload({ waitUntil: 'networkidle' });
      await p.waitForTimeout(1500);
      await openSampleMap(p);
      const m = await mapMeasure(p);
      variants.push({ saved, expect, attr: m.handle?.attr, mapH: m.mapH, ok: m.handle?.attr === String(expect) && m.mapH === expect });
    }
    record(
      '③-a 지도 높이 저장값 변형(moaplan.mapHeight.route) — 200→200 · 420→420 · 9999→640(상한) · 50→140(하한) · abc→300(기본) · 지도 캔버스 실측 일치 · 넘침 0',
      variants.every((v) => v.ok),
      variants.map((v) => `${v.saved}→${v.attr}/${v.mapH}px`).join(' · '),
    );
    /* 초기화 300 에서 드래그로 상한까지 */
    await p.evaluate(() => localStorage.setItem('moaplan.mapHeight.route', '300'));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    await openSampleMap(p);
    const before = await mapMeasure(p);
    await p.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    const hb = await p.getByTestId('route-map-resize').boundingBox();
    if (hb) { await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down(); await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + 600, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(400); }
    const dragged = await mapMeasure(p);
    const storedDrag = await p.evaluate(() => localStorage.getItem('moaplan.mapHeight.route'));
    await p.getByTestId('route-map-resize').focus().catch(() => undefined);
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(220);
    const keyDownAtMax = await mapMeasure(p);
    await p.keyboard.press('ArrowUp'); await p.waitForTimeout(220);
    const keyUp = await mapMeasure(p);
    await p.getByTestId('route-map-resize').dblclick({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(450);
    const reset = await mapMeasure(p);
    const storedReset = await p.evaluate(() => localStorage.getItem('moaplan.mapHeight.route'));
    record(
      '③-b 지도 높이 핸들 — 기본 300 → 아래로 크게 끌면 640 상한(더 못 넘음 · 실측 844×0.82=692 보다 640) · 640 에서 ↓ 그대로 640 · ↑ 616(−24) · 더블클릭 초기화 300 · 저장값 300 · aria-valuemin 140/valuemax 640',
      before.handle?.attr === '300' && dragged.handle?.attr === '640' && dragged.mapH === 640 && storedDrag === '640' && keyDownAtMax.handle?.attr === '640' && keyUp.handle?.attr === '616' && reset.handle?.attr === '300' && storedReset === '300' && before.handle?.vmin === '140' && before.handle?.vmax === '640',
      `300 → drag 640(${dragged.mapH}px, stored ${storedDrag}) → ↓ ${keyDownAtMax.handle?.attr} → ↑ ${keyUp.handle?.attr} → reset ${reset.handle?.attr}(stored ${storedReset}) · aria ${before.handle?.vmin}~${before.handle?.vmax}`,
    );
    /* 크게 보기 진입 강조 */
    const beforeImm = reset;
    await p.getByTestId('map-immersive').click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    const onImm = await mapMeasure(p);
    await shot(p, '03-map-immersive-on-390');
    await p.getByTestId('map-immersive').click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(700);
    const offImm = await mapMeasure(p);
    record(
      "③-c '크게 보기' 진입 강조(v23.143 ③) — 보통 때 라벨 '크게' rgb(22,85,186) #1655BA · 버튼 브랜드 테두리 rgb(185,214,255)·브랜드 글자 · 켜면 브랜드 채움 rgb(27,107,232)·흰 아이콘 pressed=true · 지도 300→523px(844×0.62) → 끄면 300",
      beforeImm.immLabel?.visible === true && beforeImm.immLabel?.text === '크게' && beforeImm.immLabel?.color === 'rgb(22, 85, 186)' && beforeImm.imm?.border === 'rgb(185, 214, 255)' && beforeImm.imm?.color === 'rgb(22, 85, 186)' && beforeImm.imm?.bg === 'rgb(255, 255, 255)' &&
        onImm.imm?.pressed === 'true' && onImm.imm?.bg === 'rgb(27, 107, 232)' && onImm.imm?.color === 'rgb(255, 255, 255)' && onImm.mapH === Math.round(844 * 0.62) && onImm.immLabel?.text === '원래' && offImm.mapH === 300 && offImm.imm?.pressed === 'false',
      `before label "${beforeImm.immLabel?.text}" ${beforeImm.immLabel?.color} · btn border ${beforeImm.imm?.border} color ${beforeImm.imm?.color} bg ${beforeImm.imm?.bg} · on pressed=${onImm.imm?.pressed} bg ${onImm.imm?.bg} color ${onImm.imm?.color} mapH ${onImm.mapH} label "${onImm.immLabel?.text}" · off mapH ${offImm.mapH}`,
    );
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
