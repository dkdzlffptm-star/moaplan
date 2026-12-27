/**
 * v23.132 화면 검증 (데모, 390×844 · 360×800) — v23.131 3자 평가(Gemini Pro 8.9 · GPT-6 Luna 8.4 · Haiku 5.5 8.2 → 가중 8.42 · 목표 9.5) 후보의 실제 화면.
 *   ① 03c 지도 안내 펼침에서 '이동시간은 추정' 헤더 칩 거둠(metaOpen) — 접힘에서는 유지 · block h ≤ 32 · 넘침 0 (390/360)
 *   ② 03c 지도 안내 닫힘 우선화 — 지도 조작(잠금 해제) · 크게 보기 · 핀 탭 세 순간에 펼친 안내+배지 근거가 자동으로 닫힘 · 안내 높이 173→115px(−58)
 *   ③ 버전 0.8.132 (v23.132) · ④ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23132
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23132');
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
const readMap = (p) => p.evaluate(() => {
  const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
  const toggle = document.querySelector('[data-testid="map-meta-toggle"]');
  const drag = document.querySelector('[data-testid="map-drag-toggle"]');
  const imm = document.querySelector('[data-testid="map-immersive"]');
  const segs = document.querySelector('[data-testid="route-map-segregs"]');
  return {
    open: toggle?.getAttribute('aria-expanded') ?? null,
    block: box('map-fallback-block'), estimate: box('map-fallback-estimate'), source: box('map-source-badge'),
    metaBody: box('map-meta-body'), badges: box('map-badges'), detail: box('map-badge-detail'), defLine: box('map-note-default-line'),
    note: box('map-note'), ext: box('map-external-directions'), apps: box('map-directions-apps'),
    drag: (drag?.innerText ?? '').trim(), dragPressed: drag ? getComputedStyle(drag).backgroundColor : null,
    imm: imm?.getAttribute('aria-pressed') ?? null,
    popup: Boolean(document.querySelector('.leaflet-popup')),
    segsH: segs ? Math.round(segs.getBoundingClientRect().height) : null,
    scrollW: document.documentElement.scrollWidth,
  };
});

try {
  /* ① + ② 지도 안내 펼침/닫힘 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    /* v23.144 — 구글맵 데모 키가 회복되어 실지도가 뜬다. 이 검사는 OSM 자동 폴백(구글 불가) 상태의 안내 UI를 재는 계약이므로
       구글 스크립트 요청을 끊어 폴백을 결정적으로 만든다(구글 성공 모드 계약은 v23.144 ①② 가 따로 본다). */
    await p.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      /* 기본 접힘: 추정 칩 + 출처 배지 + 안내 토글 한 줄 */
      const closed = await readMap(p);
      record(
        `①-${w} 접힘 유지 — 기본 접힘(aria-expanded=false) · '이동시간은 추정' 칩(map-fallback-estimate) + 출처 배지(map-source-badge) 한 줄 · block h ≤ 32 · 넘침 0`,
        closed.open === 'false' && Boolean(closed.estimate) && Boolean(closed.source) && (closed.block?.h ?? 999) <= 32 && (closed.scrollW ?? 999) <= w,
        `open=${closed.open} estimate=${closed.estimate ? closed.estimate.w + '×' + closed.estimate.h : '없음'} source=${closed.source ? closed.source.w + '×' + closed.source.h : '없음'} block h=${closed.block?.h} scrollW=${closed.scrollW}`,
      );
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(400);
      const opened = await readMap(p);
      record(
        `①-${w} 펼침 — '이동시간은 추정' 헤더 칩 0(배지 줄 '이동시간 · 추정'이 담당 v23.132 ①) · 출처 배지 0 · 배지 4개 한 줄 · block h ≤ 32 · 넘침 0`,
        opened.open === 'true' && opened.estimate === null && opened.source === null && Boolean(opened.metaBody) && Boolean(opened.badges) && opened.block && (opened.block.h ?? 999) <= 32 && (opened.scrollW ?? 999) <= w,
        `open=${opened.open} estimate=${opened.estimate ? '있음' : '없음'} source=${opened.source ? '있음' : '없음'} badges h=${opened.badges?.h} block h=${opened.block?.h} scrollW=${opened.scrollW}`,
      );
      await shot(p, `01-map-open-${w}`);
      /* 배지 근거 펼침 → 지도 조작(잠금 해제) → 안내·근거 자동 접힘 */
      await p.getByTestId('map-badge-eta').first().click().catch(() => undefined);
      await p.waitForTimeout(400);
      const withDetail = await readMap(p);
      await p.getByTestId('map-drag-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      const afterDrag = await readMap(p);
      record(
        `②-${w} 지도 조작(잠금 해제) → 자동 접힘(v23.132 ① 닫힘 우선화) — 배지 근거(map-badge-detail) 열림 상태에서 '지도 조작' 탭 → 안내 접힘(aria-expanded=false) · 배지 근거 0 · 추정 칩·출처 배지 복귀 · 안내 높이 …`,
        Boolean(withDetail.detail) && afterDrag.open === 'false' && afterDrag.metaBody === null && afterDrag.detail === null && Boolean(afterDrag.estimate) && Boolean(afterDrag.source) && afterDrag.drag === '이동 잠금' &&
          Boolean(withDetail.note && afterDrag.note) && afterDrag.note.h < withDetail.note.h && (withDetail.note.h - afterDrag.note.h) >= 50,
        `detail h=${withDetail.detail?.h} note h=${withDetail.note?.h} → 접힘 note h=${afterDrag.note?.h}(${afterDrag.note && withDetail.note ? withDetail.note.h - afterDrag.note.h : '?'}px↓) · open=${afterDrag.open} drag=${afterDrag.drag} estimate=${Boolean(afterDrag.estimate)} source=${Boolean(afterDrag.source)}`,
      );
      await shot(p, `02-map-autoclose-drag-${w}`);
      await p.getByTestId('map-drag-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(350);
    }
    /* ② 크게 보기 → 자동 접힘 (390) */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    if ((await readMap(p)).open === 'false') { await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined); await p.waitForTimeout(400); }
    const beforeImm = await readMap(p);
    await p.getByTestId('map-immersive').first().click().catch(() => undefined);
    await p.waitForTimeout(600);
    const afterImm = await readMap(p);
    record(
      '②-390 크게 보기 → 자동 접힘 — 펼친 안내에서 크게 보기 탭 → aria-expanded=false · 안내 본문 0 · immersive=true · 추정 칩 복귀',
      beforeImm.open === 'true' && afterImm.open === 'false' && afterImm.metaBody === null && afterImm.imm === 'true' && Boolean(afterImm.estimate),
      `before open=${beforeImm.open} → after open=${afterImm.open} imm=${afterImm.imm} estimate=${Boolean(afterImm.estimate)} note h=${afterImm.note?.h}`,
    );
    await shot(p, '03-map-autoclose-immersive-390');
    await p.getByTestId('map-immersive').first().click().catch(() => undefined);
    await p.waitForTimeout(500);
    /* ② 핀 탭 → 자동 접힘 + 핀 팝업 */
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    if ((await readMap(p)).open === 'false') { await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined); await p.waitForTimeout(400); }
    const beforePin = await readMap(p);
    const pin = p.locator('.mp-pin-wrap').first();
    let pinClicked = false;
    if (await pin.count()) {
      await pin.scrollIntoViewIfNeeded().catch(() => undefined);
      await pin.click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(600);
      pinClicked = true;
    }
    const afterPin = await readMap(p);
    record(
      '②-390 핀 탭 → 자동 접힘 — 펼친 안내에서 번호 핀 탭 → aria-expanded=false · 안내 본문 0 · 핀 팝업(leaflet-popup) 열림 · 추정 칩 복귀',
      pinClicked && beforePin.open === 'true' && afterPin.open === 'false' && afterPin.metaBody === null && afterPin.popup === true && Boolean(afterPin.estimate),
      `pinClicked=${pinClicked} before open=${beforePin.open} → after open=${afterPin.open} popup=${afterPin.popup} estimate=${Boolean(afterPin.estimate)} note h=${afterPin.note?.h}`,
    );
    await shot(p, '04-map-autoclose-pin-390');
    await ctx.close();
  }

  /* ③ 버전 */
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
    record(`③ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ④ pageerror */
  record('④ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
