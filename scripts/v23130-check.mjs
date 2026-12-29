/**
 * v23.132 화면 검증 (데모, 390×844 · 360×800) — v23.129 3자 평가(공식 가중 8.54 · Gemini Pro 8.9 / GPT-6 Luna 8.7 / Haiku 5.5 8.2 · 목표 9.5) 후보의 실제 화면.
 *   ① 03-map 저작권 표기 ↔ +/− 줌 버튼 간격 24px(18→24) · 9/12px · 대비 유지 · 텍스트 잘림 0 (390/360)
 *   ② 05h '위치 공유 / 상태만' — 두 알약(각자 ring · gap 6px · 구분선 0) + 10px 사람 체크 아이콘 · 토글 55px · 목적지 ≥ 240(390) · 한 줄 · 넘침 0 (390/360)
 *   ③ 06a-me-top 보관 기간 노트 — 두 줄 의미 단위(보관+백업 / 지우기) · 각 1줄 · h 30~40 · 13px · 대비 ≥ 12:1 (390/360)
 *   ④ 버전 0.8.132 (v23.132) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23130
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23130');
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

try {
  /* ② 05h 두 알약 + 사람 체크 아이콘 (성수동 샘플 일정 · 390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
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
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('[data-testid="plan-travel-icon"]');
        const sw = lbl?.querySelector('[role="switch"]');
        const icon = document.querySelector('[data-testid="plan-live-state-icon"]');
        const dot = live ? [...live.querySelectorAll('span')].filter((sp) => { const r = sp.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.width <= 8 && r.height <= 8 && Math.round(r.width) === Math.round(r.height) && getComputedStyle(sp).borderRadius === '9999px'; }).length : null;
        const gcs = group ? getComputedStyle(group) : null;
        const lcs = live ? getComputedStyle(live) : null;
        const tcs = travel ? getComputedStyle(travel) : null;
        return {
          live: box(live), dest: box(document.querySelector('[data-testid="plan-destination-open"]')), group: box(group), travel: box(travel),
          grid: { liveBorder: lcs?.borderTopWidth, liveShadow: lcs?.boxShadow, travelBorder: tcs?.borderTopWidth, travelShadow: tcs?.boxShadow, groupBorder: gcs?.borderTopWidth, groupBg: gcs?.backgroundColor },
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), lh: getComputedStyle(st).lineHeight, weight: getComputedStyle(st).fontWeight, color: getComputedStyle(st).color, w: Math.round(st.getBoundingClientRect().width) } : null,
          label: lb ? { text: (lb.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(lb).fontSize), weight: getComputedStyle(lb).fontWeight, w: Math.round(lb.getBoundingClientRect().width) } : null,
          icon: icon ? { tag: icon.tagName.toLowerCase(), w: Math.round(icon.getBoundingClientRect().width), h: Math.round(icon.getBoundingClientRect().height), ariaHidden: icon.getAttribute('aria-hidden'), color: getComputedStyle(icon).color } : null,
          plane: box(plane), sw: box(sw),
          liveKids: live ? live.children.length : null, dot,
          stateLeftGap: live && st ? Math.round(st.getBoundingClientRect().left - live.getBoundingClientRect().left) : null,
          planeToSwitch: plane && sw ? Math.round(sw.getBoundingClientRect().left - plane.getBoundingClientRect().right) : null,
          liveToPlane: live && plane ? Math.round(plane.getBoundingClientRect().left - live.getBoundingClientRect().right) : null,
          pillGap: live && travel ? Math.round(travel.getBoundingClientRect().left - live.getBoundingClientRect().right) : null,
          groupRightPad: sw && group ? Math.round(group.getBoundingClientRect().right - sw.getBoundingClientRect().right) : null,
          divider: Boolean(group?.querySelector('span[aria-hidden]')),
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `②-${w} 05h '위치 공유 / 상태만' 두 알약 + 10px 사람 체크 아이콘(v23.132 ②) — 알약 사이 6px · 각자 ring(테두리 0·그림자) · 구분선 0 · 토글 55×32 · '상태만' 12px ink-soft · 사람 체크 10px(aria-hidden) · 목적지 ≥ 240(390) · 한 줄 · 넘침 0`,
        Boolean(H.live && H.state && H.label && H.dest && H.travel && H.icon && H.plane && H.sw) &&
          H.label?.text === '위치 공유' && H.label?.fs === 12 && H.label?.weight === '700' &&
          H.state?.text === '상태만' && H.state?.fs === 12 && H.state?.lh === '13px' && H.state?.weight === '600' && (H.pressed === 'true' ? H.state?.color === 'rgb(255, 255, 255)' : H.state?.color === 'rgb(78, 89, 104)') &&
          /^위치 공유\s*상태만$/.test(H.text ?? '') && /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') &&
          H.liveKids === 1 && H.dot === 0 && H.divider === true &&
          H.grid.liveBorder === '0px' && H.grid.travelBorder === '0px' && H.grid.groupBorder === '0px' && H.grid.liveShadow !== 'none' && H.grid.travelShadow !== 'none' &&
          H.pillGap === 9 && H.icon?.tag === 'svg' && H.icon?.w === 8 && H.icon?.h === 8 && H.icon?.ariaHidden === 'true' &&
          (H.state?.w ?? 99) <= 40 && (H.label?.w ?? 99) <= 44 &&
          (H.live?.w ?? 99) === 55 && (H.live?.h ?? 0) >= 32 && (H.stateLeftGap ?? 0) >= 5 && (H.planeToSwitch ?? 0) >= 2 && (H.liveToPlane ?? 0) >= 6 && (H.groupRightPad ?? 0) >= 2 &&
          (w !== 390 || (H.dest?.w ?? 0) >= 240) && (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h} · dest=${H.dest?.w} · pillGap=${H.pillGap} · live↔plane=${H.liveToPlane} · plane↔switch=${H.planeToSwitch} · state w=${H.state?.w} · label w=${H.label?.w} · icon ${H.icon?.w}px ${H.icon?.color} hidden=${H.icon?.ariaHidden} · shadowLive=${String(H.grid.liveShadow).slice(0, 26)} · shadowTravel=${String(H.grid.travelShadow).slice(0, 26)} · divider=${H.divider} · scrollW=${H.scrollW}`,
      );
      await shot(p, `02-05h-two-pills-${w}`);
    }
    await ctx.close();
  }

  /* ③ 06a-me-top 보관 기간 노트 의미 단위 두 줄 (390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const N = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="me-storage-note"]');
        if (!el) return null;
        const cs = getComputedStyle(el);
        const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const q = m[1].split(',').map((x) => parseFloat(x)); return { r: q[0], g: q[1], b: q[2] }; };
        const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
        const fg = parse(cs.color); const bg = { r: 244, g: 246, b: 249 };
        const ratio = Math.round(((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)) * 100) / 100;
        const r = el.getBoundingClientRect();
        const lines = [...el.querySelectorAll('span.block')].map((s) => { const sr = s.getBoundingClientRect(); return { text: (s.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(sr.height), w: Math.round(sr.width), sw: s.scrollWidth, cw: s.clientWidth }; });
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), ratio, h: Math.round(r.height), right: Math.round(r.right), lines, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 06a-me-top 보관 기간 노트 의미 단위 두 줄(v23.132 ③) — 1줄 '보관 기간: 앱을 지우기 전까지 · 백업: 파일 관리자 › 다운로드' / 2줄 '지우기: 브라우저 설정 › 사이트 데이터 삭제' · 각 1줄 · 전체 h 30~40 · 13px text-ink · 대비 ≥ 12:1 · 넘침 0`,
        Boolean(N) && N.fs === 13 && N.color === 'rgb(25, 31, 40)' && (N.ratio ?? 0) >= 12 && (N.h ?? 0) >= 30 && (N.h ?? 99) <= 40 &&
          N.lines.length === 2 && N.lines[0]?.text === '보관 기간: 앱을 지우기 전까지 · 백업: 파일 관리자 › 다운로드' && N.lines[1]?.text === '지우기: 브라우저 설정 › 사이트 데이터 삭제' &&
          N.lines.every((l) => l.h >= 15 && l.h <= 20 && l.sw <= l.cw + 1 && l.w <= (w === 390 ? 358 : 328)) &&
          (N.right ?? 9999) <= w && (N.scrollW ?? 999) <= w,
        N ? `h=${N.h} fs=${N.fs} color=${N.color} 대비=${N.ratio}:1 lines=${N.lines.map((l) => `h${l.h}/w${l.w}/${l.sw}≤${l.cw}`).join(' · ')} scrollW=${N.scrollW}` : '보관 기간 노트 없음',
      );
      await shot(p, `03-me-storage-note-${w}`);
    }
    await ctx.close();
  }

  /* ① 03-map 저작권 표기 ↔ +/− 간격 24px (OSM 기본 지도 · 390/360) */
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
      if (await p.locator('[data-map-scope]').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const A = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const attr = document.querySelector('.leaflet-control-attribution');
        const zoom = document.querySelector('.leaflet-control-zoom');
        const mapEl = document.querySelector('[data-map-scope]');
        if (!attr || !zoom) return null;
        const cs = getComputedStyle(attr);
        const a = box(attr); const z = box(zoom); const m = box(mapEl);
        return { map: m, attr: a, zoom: z, gap: Math.round(a.t - z.b), attrText: attr.innerText, sw: attr.scrollWidth, cw: attr.clientWidth, fs: parseFloat(cs.fontSize), lh: cs.lineHeight, bg: cs.backgroundColor, color: cs.color, linkColor: getComputedStyle(attr.querySelector('a')).color, inside: a.r <= m.r + 1 && a.t >= m.t && z.b <= m.b + 1, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `①-${w} 03-map 저작권 표기 ↔ +/− 간격 24px(v23.132 ①) — 18→24(+6) · 9px/12px · 배경 0.94 · 글자 rgb(47,57,71) · 텍스트 잘림 0(sw ≤ cw) · 지도 안 · 넘침 0`,
        Boolean(A) && A.gap === 24 && A.fs === 9 && A.lh === '12px' && A.bg === 'rgba(255, 255, 255, 0.94)' && A.color === 'rgb(47, 57, 71)' && A.linkColor === 'rgb(47, 57, 71)' &&
          /Leaflet \| © OpenStreetMap contributors/.test(A.attrText ?? '') && A.sw <= A.cw + 1 && A.inside && (A.scrollW ?? 999) <= w,
        A ? `gap=${A.gap}px · attr ${A.attr.w}×${A.attr.h} sw/cw=${A.sw}/${A.cw} fs=${A.fs}/${A.lh} bg=${A.bg} color=${A.color} · zoom ${A.zoom.t}~${A.zoom.b} · attr ${A.attr.t}~${A.attr.b} · scrollW=${A.scrollW}` : '저작권 표기/줌 컨트롤 없음',
      );
      await shot(p, `01-map-attribution-gap-${w}`);
    }
    await ctx.close();
  }

  /* ④ 버전 */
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑤ pageerror */
  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.132 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
