/**
 * v23.46 화면 검증 (데모, 390×844)
 *   ① 페이월 — 옵션 카드 힌트("지금은 이 기기 1대 · 출시 후 일행 10명까지")가 고정 CTA 에 가리지 않는다(겹침 0)
 *      + 소개 문단 2~3줄(v23.58 ①: 무료 목록은 경계 카드로 이동) · 무료 한도 1문단 · 비교표 5행(포토북) · 기준 줄 유지
 *   ② 정산 탭 — 타임라인을 내려 본 뒤 탭을 바꿔도 본문이 맨 위(상단 '지출 현황' 카드가 잘리지 않는다)
 *   ③ 지도 — 스위처 pill 과 1번 핀이 겹치지 않고, 핀 간격이 26px 이상
 *   ④ 마이 — 데모 안내가 한 줄, 버전 0.8.46 (v23.46)
 *   ⑤ pageerror 0
 *
 *   npm run build:demo && node scripts/v2346-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2346');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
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
  await p.waitForTimeout(280);
  await p.screenshot({ path: file });
  shots.push(file);
};
const enterGuest = async (p) => {
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', '');
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  await enterGuest(p);
  await p.waitForTimeout(900);

  /* ① 페이월 */
  await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(1100);
  /* v23.47 ② — 비교표는 기본 접힘. 행 수·배치를 보는 이 검사는 먼저 펼친다(계약 갱신). */
  const cmpSummary = p.getByTestId('pro-compare-summary');
  if (await cmpSummary.count()) {
    await cmpSummary.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const pay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const q = (sel) => dlg.querySelector(sel);
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const lines = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
      return Math.round(el.getBoundingClientRect().height / lh);
    };
    /* v23.98 ② — 옵션 카드 힌트 두 줄을 걷고 기준 줄이 기기·인원 기준을 맡는다. */
    const hint = q('[data-testid="pro-free-baseline"]');
    const hintSub = q('[data-testid="pro-option-hint-sub"]');
    const ctaBar = q('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    /* v23.84 ④ — 접힌 비교표는 2열 경계 격자로 통합. */
    const rows = [...dlg.querySelectorAll('[data-testid="pro-pass-unlocks"] li')];
    return {
      positioningLines: lines(q('[data-testid="pro-positioning"]')),
      positioningText: (q('[data-testid="pro-positioning"]')?.innerText ?? '').replace(/\n/g, ' '),
      basisLines: lines(q('[data-testid="pro-free-basis"]')),
      basisParas: [...(q('[data-testid="pro-free-note"]')?.querySelectorAll('p') ?? [])].length,
      hintText: (hint?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      hintSubText: (hintSub?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      hint: box(hintSub ?? hint),
      ctaBar: box(ctaBar),
      rows: rows.length,
      baseline: (q('[data-testid="pro-free-baseline"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      money: (dlg.innerText.match(/3,900원/g) ?? []).length,
    };
  });
  const overlap = pay?.hint && pay?.ctaBar ? Math.max(0, pay.hint.bottom - pay.ctaBar.top) : null;
  record('① 옵션 카드·기준 줄이 고정 CTA에 가리지 않는다', overlap === 0, `힌트 아래 ${pay?.hint?.bottom} · CTA 위 ${pay?.ctaBar?.top} · 겹침 ${overlap}px`);
  record('① 기준 줄에 기기 1대 / 출시 후 1명 결제·최대 10명 (v23.126 한 줄 띠)', /이 기기만/.test(pay?.baseline ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay?.baseline ?? '') && pay?.hintSubText === '', `${pay?.baseline ?? '없음'} / hintSub "${pay?.hintSubText ?? ''}"`);
  /* v23.126 ② 계약 갱신 — 접힌 페이월 요약 다이어트로 소개 문단이 1줄로 줄었다. */
  record('① 소개 문단 1줄', (pay?.positioningLines ?? 0) === 1, `${pay?.positioningLines}줄`);
  record('① 소개 문단 두 축 유지', /링크 하나로/.test(pay?.positioningText ?? '') && /일행과 함께/.test(pay?.positioningText ?? ''), pay?.positioningText?.slice(0, 60) ?? '없음');
  record('① 무료 한도 기준은 한 문단(1~2줄)', pay?.basisParas === 1 && (pay?.basisLines ?? 0) >= 1 && (pay?.basisLines ?? 0) <= 2, `문단 ${pay?.basisParas} · ${pay?.basisLines}줄`);
  record('① 경계 격자 5칸 유지(v23.84 ④ 비교표 통합)', pay?.rows === 5, `${pay?.rows}칸`);
  record('① 기준 줄 유지(지금은 베타 기간 · 기기 1대 무료 / 출시 후 1명 결제·최대 10명)', /지금 베타 · 이 기기만/.test(pay?.baseline ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay?.baseline ?? ''), pay?.baseline ?? '없음');
  record('① 3,900원 표기는 한 곳', pay?.money === 1, `${pay?.money}곳`);
  await shot(p, 'c01-paywall');

  /* ② 정산 탭 스크롤 리셋 */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 1400));
  await p.waitForTimeout(650);
  const yBefore = await p.evaluate(() => Math.round(window.scrollY));
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(950);
  const split = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="split-budget-edit"]')?.closest('div.card');
    const header = document.querySelector('header');
    const r = card?.getBoundingClientRect();
    return {
      scrollY: Math.round(window.scrollY),
      cardTop: r ? Math.round(r.top) : null,
      headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
      text: (card?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 60),
    };
  });
  record('② 타임라인에서 내려와도 탭 전환 시 스크롤 0', yBefore > 600 && split.scrollY === 0, `전 ${yBefore} → 후 ${split.scrollY}`);
  record('② 상단 지출 현황 카드가 헤더 아래에서 시작한다', split.cardTop !== null && split.cardTop >= (split.headerBottom ?? 0) - 2, `카드 ${split.cardTop} · 헤더 ${split.headerBottom}`);
  record('② 카드 첫 줄이 예산 카드(0원/지출 현황)', /지출 현황|총 예산/.test(split.text ?? ''), split.text ?? '없음');
  await shot(p, 'c02-split-top');

  /* ②-b 정산 탭에서 타임라인으로 돌아와도 위에서 시작 */
  await p.evaluate(() => window.scrollTo(0, 900));
  await p.waitForTimeout(500);
  await p.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const back = await p.evaluate(() => Math.round(window.scrollY));
  record('② 정산 → 타임라인도 스크롤 0', back === 0, `scrollY ${back}`);

  /* ③ 지도 — 스위처와 1번 핀 */
  await p.evaluate(() => window.scrollTo(0, 700));
  await p.waitForTimeout(600);
  const collapse = p.getByRole('button', { name: /지도 열기/ });
  if (await collapse.count()) {
    await collapse.first().click().catch(() => undefined);
    await p.waitForTimeout(1700);
  }
  const basic = p.getByTestId('map-provider-basic');
  if (await basic.count()) {
    await basic.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  const map = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const sw = document.querySelector('[data-testid="map-provider-switch"]') ?? document.querySelector('[data-testid="map-auto-notice"]');
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => box(el));
    let minGap = null;
    for (let i = 0; i < pins.length; i += 1)
      for (let j = i + 1; j < pins.length; j += 1) {
        const a = pins[i];
        const b = pins[j];
        const d = Math.hypot((a.left + a.right) / 2 - (b.left + b.right) / 2, (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
        if (minGap === null || d < minGap) minGap = d;
      }
    const sb = box(sw);
    const covered = sb ? pins.filter((pin) => pin.left < sb.right && pin.right > sb.left && pin.top < sb.bottom && pin.bottom > sb.top).length : 0;
    /* 오른쪽 +/− 확대 버튼 뒤로 핀이 들어가지 않는지 */
    const zoomEl =
      document.querySelector('.leaflet-control-zoom') ??
      document.querySelector('.leaflet-bottom.leaflet-right .leaflet-bar') ??
      [...document.querySelectorAll('a,button')].find((b) => /^[+＋]$/.test((b.textContent ?? '').trim()));
    const zoom = box(zoomEl && zoomEl.closest('.leaflet-bar') ? zoomEl.closest('.leaflet-bar') : zoomEl);
    const zoomCovered = zoom ? pins.filter((pin) => pin.left < zoom.right && pin.right > zoom.left && pin.top < zoom.bottom && pin.bottom > zoom.top).length : 0;
    return { switcher: sb, switcherText: (sw?.textContent ?? '').replace(/\s+/g, ' ').trim() || null, pinCount: pins.length, minGap, covered, zoom, zoomCovered, pins };
  });
  record('③ 지도 전환 탭이 지도 위에 있다', Boolean(map.switcher) && /기본 지도/.test(map.switcherText ?? ''), map.switcherText ?? '없음');
  record('③ 스위처가 1번 핀을 덮지 않는다', map.switcher !== null && map.covered === 0, `덮인 핀 ${map.covered}개 · 스위처 아래 ${map.switcher?.bottom} / 1번 핀 위 ${map.pins?.[0]?.top}`);
  record('③ 핀이 스위처 아래에서 시작한다', map.pins?.[0]?.top > (map.switcher?.bottom ?? 0), `1번 ${map.pins?.[0]?.top} > 스위처 ${map.switcher?.bottom}`);
  record('③ 핀이 오른쪽 확대(+/−) 버튼 뒤로 들어가지 않는다', Boolean(map.zoom) && map.zoomCovered === 0, `확대 버튼 ${JSON.stringify(map.zoom)} · 덮인 핀 ${map.zoomCovered}개`);
  record('③ 핀 간격 26px 이상', map.pinCount >= 5 && map.minGap !== null && map.minGap >= 26, `핀 ${map.pinCount}개 · 최소 ${map.minGap === null ? '-' : map.minGap.toFixed(1)}px`);
  await shot(p, 'c03-plan-map');

  /* ④ 마이 — 데모 안내 한 줄 · 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  const meScrollY = await p.evaluate(() => Math.round(window.scrollY));
  /* v23.47 ① — 배너는 기본 1줄(접힘). 안내 줄을 읽는 아래 검사는 먼저 펼친다(계약 갱신). */
  const warnToggle = p.getByTestId('guest-warning-toggle');
  if ((await warnToggle.count()) && (await warnToggle.getAttribute('aria-expanded')) === 'false') {
    await warnToggle.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const me = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const banner = document.querySelector('[data-testid="guest-save-warning"]');
    const cs = note ? getComputedStyle(note) : null;
    /* flex 로 늘어난 상자 높이가 아니라 **글자 줄 수**를 센다(Range 사각형). */
    let noteLines = null;
    if (note) {
      /* v23.188 — 아이콘(Info)이 함께 있는 줄은 요소 전체 Range 가 아이콘 상자까지 세어 줄 수가 2가 된다 — 글자 노드만 센다. */
      const tops = new Set(); const walker = document.createTreeWalker(note, NodeFilter.SHOW_TEXT); let nn;
      while ((nn = walker.nextNode())) { const r2 = document.createRange(); r2.selectNodeContents(nn); for (const rr of r2.getClientRects()) tops.add(Math.round(rr.top)); }
      noteLines = tops.size;
    }
    return {
      noteText: (note?.textContent ?? '').replace(/\s+/g, ' ').trim() || null,
      noteLines,
      noteHasRing: cs ? cs.boxShadow !== 'none' : null,
      bannerH: banner ? Math.round(banner.getBoundingClientRect().height) : null,
      version: (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null,
    };
  });
  record('④ 화면 이동 후 마이는 맨 위에서 열린다(스크롤 0)', meScrollY === 0, `scrollY ${meScrollY}`);
  record('④ 데모 안내가 한 줄', me.noteLines === 1 && /데모에서는 계정 연결이 꺼져 있어요/.test(me.noteText ?? ''), `${me.noteLines}줄 · ${me.noteText ?? '없음'}`);
  /* v23.89 ① 계약 갱신 — 1 백업 파일 저장 → 2/2 Google 로그인 → 복원 흐름 문구로 늘어 4줄(227px) → 232px 이하
     v23.98 ① 계약 갱신 — 펼친 본문에 '1 백업 파일 저장' 주 버튼(44px) 행이 생겨 265px → 285px 이하 */
  record('④ 데모 배너가 285px 이하(v23.84 ③ 본문 13px 상향 · v23.89 ① 흐름 문구 · v23.98 ① 1/2 백업 버튼 행)', (me.bannerH ?? 9e9) <= 285, `배너 ${me.bannerH}px`);
  /* v23.47 — 회차마다 고치지 않게 package.json 과 대조한다(v23.44 ①·v23.45 ④ 와 같은 방식). */
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record(`④ 마이 버전 표기 = package.json ${pkgVersion}`, String(me.version).startsWith(`${pkgVersion} (`), String(me.version));
  await shot(p, 'c04-mypage');

  record('⑤ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  await ctx.close();
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.46 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
