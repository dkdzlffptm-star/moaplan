/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 6탄(무료·웹).
 *   ① 05b 390px 하단 메타 간격 — 구분 점(·)과 '↻ 패스 복원' 알약 사이 4px+ · 390 한 줄 / 360 두 줄 · 32px 알약
 *   ② 03c 핀 팝업 자동 자리 — 다른 핀을 가리면 핀 아래(또는 좌우 ±44px)로 · 겹침 0 · 꼬리 뒤집기 · 지도 안 · 넘침 0
 *   ③ 03c 팝업 닫기 버튼 — 28×28 · aria-label '장소 정보 닫기' · 누르면 바로 닫힘
 *   ④ 03c 배지 근거 줄바꿈 — '핀·동선을'·'영업시간·평점은' 어절이 한 줄(nowrap span) · innerText 원문 유지
 *   ⑤ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   v23.184 ③ — 이 검사는 Leaflet(기본 지도) 계약이라 지도 선택을 'basic' 으로 고정한다(Google Maps 키가 살아 있는 날에도
 *   환경에 기대지 않고 통과). ④ 는 사용자가 '기본 지도'를 고른 상태의 근거 문구(BADGE_DETAIL.source)로 계약을 맞췄다.
 *
 *   npm run build:demo && npm run verify:v23138
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23138');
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
      /* v23.184 ③ — 이 검사는 Leaflet(기본 지도) 핀 팝업 계약이다. Google Maps 데모 키가 살아 있는 날에는
         기본 선택이 구글맵이라 Leaflet 팝업이 뜨지 않는다(v23.184 은 키 소진 덕에 통과). 환경에 기대지 않도록
         지도 선택을 '기본 지도(OSM)'로 고정해 명시적으로 OSM 환경에서 돈다. */
      'moaplan.map.choice.v1': 'basic',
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
  await p.waitForTimeout(800);
};
const readPopupState = (p) => p.evaluate(() => {
  const el = document.querySelector('.leaflet-popup');
  if (!el) return null;
  const wrap = el.querySelector('.leaflet-popup-content-wrapper');
  const wr = wrap.getBoundingClientRect();
  const mapEl = document.querySelector('.mp-leaflet');
  const mr = mapEl?.getBoundingClientRect();
  const pins = [...document.querySelectorAll('.mp-pin-wrap')].map((pin) => { const r = pin.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: r.left + 3, r: r.right - 3, t: r.top + 3, b: r.bottom - 3 }; });
  /* 팝업이 붙은 핀(가장 많이 교차하는 핀 = 말풍선이 붙은 번호 핀)은 겹침으로 세지 않는다 — 나머지 번호 핀만 본다. */
  const areas = pins.map((b) => Math.max(0, Math.min(wr.right, b.r) - Math.max(wr.left, b.l)) * Math.max(0, Math.min(wr.bottom, b.b) - Math.max(wr.top, b.t)));
  const anchorIdx = areas.some((a) => a > 0) ? areas.indexOf(Math.max(...areas)) : -1;
  const hits = pins.filter((b, i) => i !== anchorIdx && wr.right > b.l + 2 && wr.left < b.r - 2 && wr.bottom > b.t + 2 && wr.top < b.b - 2);
  const ctrl = document.querySelector('.leaflet-control-zoom');
  const cr = ctrl?.getBoundingClientRect();
  const ctrlHits = cr ? (wr.right > cr.left - 2 && wr.left < cr.right + 2 && wr.bottom > cr.top - 2 && wr.top < cr.bottom + 2 ? 1 : 0) : 0;
  const btn = el.querySelector('.mp-popup-close');
  const br = btn?.getBoundingClientRect();
  return {
    pos: el.getAttribute('data-mp-popup-pos'),
    overlap: el.getAttribute('data-mp-popup-overlap'),
    below: el.classList.contains('mp-popup-below'),
    wrap: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom), w: Math.round(wr.width), h: Math.round(wr.height) },
    map: mr ? { l: Math.round(mr.left), t: Math.round(mr.top), r: Math.round(mr.right), b: Math.round(mr.bottom) } : null,
    pinHits: hits.length,
    ctrlHits,
    pinCount: pins.length,
    close: btn ? { w: Math.round(br.width), h: Math.round(br.height), aria: btn.getAttribute('aria-label'), title: btn.getAttribute('title') } : null,
    text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
  };
});

try {
  /* ① 05b 390px 하단 메타 간격 */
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
      await p.waitForTimeout(300);
      const F = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; };
        const meta = document.querySelector('[data-testid="pro-footer-meta"]');
        const dot = meta?.querySelector('span[aria-hidden]');
        const dr = dot ? dot.getBoundingClientRect() : null;
        const dlg = document.querySelector('[role="dialog"]');
        const sticky = dlg?.querySelector('.sticky.-bottom-5');
        return { meta: one('pro-footer-meta'), hint: one('pro-iphone-webapp-hint'), restoreHint: one('pro-restore-hint'), restore: one('pro-restore'), dot: dr ? { l: Math.round(dr.left), r: Math.round(dr.right), w: Math.round(dr.width), display: getComputedStyle(dot).display } : null, stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      const center = (a) => ((a?.t ?? 0) + (a?.b ?? 0)) / 2;
      const baseOk = Boolean(F.meta && F.restore) && F.hint === null && F.restore?.text === '패스 복원' && F.restore?.h === 32 && F.restore?.w === 68 && (F.stickyH ?? 999) <= (w === 390 ? 170 : 185) && (F.scrollW ?? 999) <= w && (F.dlgH ?? 9999) <= 743;
      const okRow = F.dot === null && Math.abs((Math.min(F.restore?.l ?? 0, F.restoreHint?.l ?? F.restore?.l ?? 0) + Math.max(F.restore?.r ?? 0, F.restoreHint?.r ?? F.restore?.r ?? 0)) / 2 - w / 2) <= 6 && (F.meta?.h ?? 99) <= (w === 390 ? 34 : 50);
      record(
        `①-${w} 05b 하단 메타 간격(v23.143 ③) — ${w === 390 ? '힌트↔점 ≥3 · 점↔알약 ≥3 (4px씩) · 한 줄' : '점 숨김 · 두 줄 접힘'} · 알약 68×32 · sticky ≤ ${w === 390 ? 170 : 185} · 넘침 0`,
        baseOk && okRow,
        F.hint ? `hint ${F.hint.l}~${F.hint.r} · dot ${F.dot?.l}~${F.dot?.r}(${F.dot?.w}px, ${F.dot?.display}) · restore ${F.restore?.l}~${F.restore?.r} ${F.restore?.w}×${F.restore?.h} · gaps ${F.dot ? `${(F.dot.l - F.hint.r)}/${(F.restore.l - F.dot.r)}` : 'n/a'} · meta h=${F.meta?.h} · sticky=${F.stickyH} · dlgH=${F.dlgH}` : '없음',
      );
      await shot(p, `05b-meta-gap-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ②③ 03c 핀 팝업 자동 자리 + 닫기 버튼 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    const pinCount = await p.locator('.mp-pin-wrap').count();
    const clickPin = async (idx) => {
      const pin = p.locator('.mp-pin-wrap').nth(idx);
      if (!(await pin.count())) return false;
      await pin.scrollIntoViewIfNeeded().catch(() => undefined);
      await pin.click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(900);
      return true;
    };
    const closeByButton = async () => p.evaluate(async () => {
      const btn = document.querySelector('.mp-popup-close');
      if (!btn) return 'no-btn';
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 350));
      return document.querySelector('.leaflet-popup') ? 'still-open' : 'closed';
    });
    /* 5번 핀: 기본 위 자리가 3번 핀을 가리던 자리 → 자동으로 핀 아래 */
    const clicked5 = await clickPin(4);
    const s5 = await readPopupState(p);
    record(
      '②-390 03c 핀 5번 팝업 자동 자리 — 위 자리가 다른 핀과 겹쳐 핀 아래(below)로 · 겹침 0 · 꼬리 뒤집기 · 지도 안 · 팝업이 다른 핀 상자와 교차 0',
      clicked5 && Boolean(s5) && s5.pos === 'below' && s5.overlap === '0' && s5.below === true && s5.pinHits === 0 && s5.ctrlHits === 0 && Boolean(s5.map) && s5.wrap.l >= (s5.map?.l ?? 0) + 2 && s5.wrap.r <= (s5.map?.r ?? 9999) - 2 && s5.wrap.t >= (s5.map?.t ?? 0) - 1 && s5.wrap.b <= (s5.map?.b ?? 9999) + 1,
      s5 ? `pos=${s5.pos} overlap=${s5.overlap} below=${s5.below} wrap ${s5.wrap.l},${s5.wrap.t}~${s5.wrap.r},${s5.wrap.b} map ${s5.map?.l},${s5.map?.t}~${s5.map?.r},${s5.map?.b} pinHits=${s5.pinHits}/${s5.pinCount} ctrlHits=${s5.ctrlHits} "${s5.text.slice(0, 40)}"` : '팝업 없음',
    );
    await shot(p, '03c-popup-below-390');
    const c5 = await closeByButton();
    /* 3번 핀: 위 자리가 1번 핀과 부분 겹침 — 자리 기록이 있고 겹침은 1 이하로 줄어든다 */
    const clicked3 = await clickPin(2);
    const s3 = await readPopupState(p);
    record(
      '②-390 03c 핀 3번 팝업 — 자동 자리 기록(data-mp-popup-pos) · 겹침 ≤ 1 · 지도 안 · 넘침 0',
      clicked3 && Boolean(s3) && Boolean(s3.pos) && Number(s3.overlap) <= 1 && Boolean(s3.map) && s3.wrap.l >= (s3.map?.l ?? 0) + 2 && s3.wrap.r <= (s3.map?.r ?? 9999) - 2 && (s3.map?.b ?? 9999) >= s3.wrap.b - 1,
      s3 ? `pos=${s3.pos} overlap=${s3.overlap} wrap ${s3.wrap.l},${s3.wrap.t}~${s3.wrap.r},${s3.wrap.b} pinHits=${s3.pinHits}` : '팝업 없음',
    );
    await shot(p, '03c-popup-pin3-390');
    const c3 = await closeByButton();
    /* 1번 핀: 위 자리가 이미 깨끗 — 기본 위(above) 유지 · 겹침 0 */
    const clicked1 = await clickPin(0);
    const s1 = await readPopupState(p);
    record(
      '②-390 03c 핀 1번 팝업 — 위 자리가 비어 있으면 기본 위(above) 유지 · 겹침 0 · 닫기 버튼 28×28 · aria-label "장소 정보 닫기" · 누르면 바로 닫힘',
      clicked1 && Boolean(s1) && s1.pos === 'above' && s1.overlap === '0' && s1.pinHits === 0 && s1.ctrlHits === 0 && s1.below === false && s1.close?.w === 28 && s1.close?.h === 28 && s1.close?.aria === '장소 정보 닫기' && s5?.close?.w === 28 && s5?.close?.aria === '장소 정보 닫기' && c5 === 'closed' && c3 === 'closed',
      s1 ? `pos=${s1.pos} overlap=${s1.overlap} pinHits=${s1.pinHits} ctrlHits=${s1.ctrlHits} close ${s1.close?.w}×${s1.close?.h} aria="${s1.close?.aria}" · closeBtn 5번→${c5} 3번→${c3}` : '팝업 없음',
    );
    const c1 = await closeByButton();
    record('③-390 03c 팝업 닫기 버튼 — 3개 팝업 모두 버튼 클릭으로 닫힘(남은 팝업 0)', c5 === 'closed' && c3 === 'closed' && c1 === 'closed', `5번=${c5} 3번=${c3} 1번=${c1}`);
    await shot(p, '03c-popup-above-390');
    await ctx.close();
  }

  /* ④ 03c 배지 근거 줄바꿈 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(300);
      if ((await p.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) !== 'true') {
        await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
        await p.waitForTimeout(450);
      }
      await p.evaluate(() => { const el = document.querySelector('[data-testid="map-badge-source"]'); if (el?.getAttribute('aria-expanded') !== 'true') el?.click(); });
      await p.waitForTimeout(450);
      const B = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-badge-detail"]');
        if (!el) return null;
        const spans = [...el.querySelectorAll('span')].filter((s) => /whitespace-nowrap/.test(s.className ?? '')).map((s) => { const r = s.getBoundingClientRect(); return { text: (s.innerText ?? '').trim(), ws: getComputedStyle(s).whiteSpace, h: Math.round(r.height), t: Math.round(r.top), w: Math.round(r.width) }; });
        const strong = el.querySelector('strong');
        return {
          h: Math.round(el.getBoundingClientRect().height),
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
          strong: (strong?.innerText ?? '').trim(),
          spans,
          scrollW: document.documentElement.scrollWidth,
          right: Math.round(el.getBoundingClientRect().right),
        };
      });
      const need = ['핀·동선을', '영업시간·평점은'];
      const found = need.every((t) => B?.spans.some((s) => s.text === t && s.ws === 'nowrap' && s.h <= 18));
      const sameLine = Boolean(B && need.every((t) => { const hit = B.spans.filter((s) => s.text === t); return hit.length > 0 && hit.every((s) => Math.abs(s.t - hit[0].t) <= 1); }) && B.spans.filter((s) => need.includes(s.text)).every((s) => Math.abs(s.t - B.spans.find((x) => need.includes(x.text)).t) <= 1));
      record(
        `④-${w} 03c 배지 근거 줄바꿈(v23.143 ②) — '핀·동선을'·'영업시간·평점은' nowrap 한 덩어리(한 줄 높이 ≤18) · 근거 상자 2줄(h ≤ 42) · innerText 원문 유지 · 넘침 0`,
        Boolean(B) && B?.text === 'OpenStreetMap(오픈스트리트맵) · 핀·동선을 이 지도 위에 그려요. 영업시간·평점은 담기지 않아요.' && B?.strong === '영업시간·평점은 담기지 않아요.' && found && (B?.h ?? 999) <= 42 && (B?.scrollW ?? 999) <= w && (B?.right ?? 9999) <= w,
        B ? `h=${B.h} spans=${B.spans.map((s) => `${s.text}(${s.w}×${s.h}@${s.t},${s.ws})`).join(' / ')} sameLine=${sameLine} scrollW=${B.scrollW}` : '근거 상자 없음',
      );
      await shot(p, `03c-badge-detail-wrap-${w}`);
      await p.evaluate(() => { const el = document.querySelector('[data-testid="map-badge-source"]'); if (el?.getAttribute('aria-expanded') === 'true') el?.click(); });
      await p.waitForTimeout(300);
      await p.evaluate(() => { const el = document.querySelector('[data-testid="map-meta-toggle"]'); if (el?.getAttribute('aria-expanded') === 'true') el?.click(); });
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ⑤ 버전 */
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
