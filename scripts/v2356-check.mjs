/**
 * v23.56 화면 검증 (데모, 390×844)
 *   ① 헤더 — '위치 공유'(4자) 표시·읽기 이름 · 목적지 폭 ≥ 240px · 390 넘침 0 · 360 넘침 0
 *      + 처음 한 번 말풍선(새 낱말) → 닫으면 기억
 *   ② 빈 일정 화면 한 줄(live-hint-empty)도 새 낱말을 쓴다
 *   ③ 검색 시트 — 데모(이름 변환 없음)에서 1차 검색 상자만, 이름 변환 카드·출처 줄 중복 0
 *   ④ 페이월(ProModal) — '한눈에' 3행(무료 2회·3장 / 팀 패스 출시 후 3,900원·30일·최대 10명)이
 *      접지 않은 채 한 화면에 들어오고, 5행 상세는 접힘 · 가로 넘침 0 · CTA 가려짐 0
 *   ⑤ 마이 버전 표기(package.json 대조) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2356
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2356');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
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

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 오사카 데모 일정 — 새 라벨·목적지 폭·말풍선 */
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  for (let i = 0; i < n; i += 1) {
    const text = (await cards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카/.test(text)) {
      await cards.nth(i).click().catch(() => undefined);
      await p.waitForTimeout(2600);
      break;
    }
  }
  if (!p.url().includes('/plan/') && n > 0) {
    await cards.first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  const measureHead = () =>
    p.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
      };
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const group = document.querySelector('[data-testid="plan-top-controls"]');
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
      const hint = document.querySelector('[data-testid="live-hint"]');
      return {
        hasGroup: Boolean(group),
        dest: box(dest),
        live: box(live),
        sw: box(sw),
        liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        liveAria: live?.getAttribute('aria-label') ?? '',
        hint: hint ? { text: (hint.textContent ?? '').replace(/\s+/g, ' ').trim(), ...box(hint) } : null,
        hintCount: document.querySelectorAll('[data-testid="live-hint-close"]').length,
        seen: localStorage.getItem('moaplan.liveHint.v1'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  /* v23.106 ③ 계약 갱신 — 게스트 백업 띠가 먼저(상단 띠 1겹) · 접으면 '위치 공유' 말풍선이 보인다 */
  const stripFirst103 = await p.evaluate(() => ({ strip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')), hint: Boolean(document.querySelector('[data-testid="live-hint"]')) }));
  if (stripFirst103.strip && !stripFirst103.hint) {
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const head0 = await measureHead();
  record(
    "① 한 띠 안에 '위치 공유'(4자) + 여행 모드 스위치 — 읽기 이름도 '위치 공유 (약속 라이브)'",
    head0.hasGroup && Boolean(head0.live) && Boolean(head0.sw) && head0.liveText === '위치 공유' && /^위치 공유 \(/.test(head0.liveAria),
    `dest=${head0.dest?.w}px live=${head0.live?.w}×${head0.live?.h}px switch=${head0.sw?.w}px text="${head0.liveText}"`,
  );
  record(
    '① 4자 라벨에서도 목적지 폭 ≥ 240px(390) · 가로 넘침 0',
    (head0.dest?.w ?? 0) >= 240 && head0.scrollW <= 390,
    `dest=${head0.dest?.w}px scrollW=${head0.scrollW}`,
  );
  record(
    "① 처음 열면 '위치 공유' 뜻 말풍선이 한 번 보인다",
    Boolean(head0.hint) && /'위치 공유'를 켜면 일행과 실시간 위치가 함께 보여요/.test(head0.hint?.text ?? '') && head0.hintCount === 1,
    head0.hint ? `h=${head0.hint.h} w=${head0.hint.w} · ${head0.hint.text.slice(0, 60)}` : '없음',
  );
  await shot(p, '01-plan-header');
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const afterClose = await measureHead();
  record(
    "① 말풍선을 닫아도 라벨만으로 뜻이 읽힌다('위치 공유' 유지 · 다시 안 뜸)",
    afterClose.liveText === '위치 공유' && afterClose.hintCount === 0 && afterClose.seen === 'done',
    `text="${afterClose.liveText}" hint=${afterClose.hintCount} seen=${afterClose.seen}`,
  );
  await shot(p, '02-plan-after-close');

  /* ①b 360px 폭 — 넘침 0 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(700);
  const head360 = await measureHead();
  record('① 360px 가로 넘침 0', head360.scrollW <= 360, `scrollWidth ${head360.scrollW} · dest ${head360.dest?.w}px · live ${head360.live?.w}px`);
  await shot(p, '03-plan-360');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);

  /* ② 빈 일정 화면 한 줄 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(1100);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(500);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
    }
  }
  const emptyHint = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="live-hint-empty"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width) };
  });
  record(
    "② 빈 일정 화면 한 줄도 '위치 공유'를 쓴다",
    Boolean(emptyHint) && /'위치 공유'를 켜면 일행과 실시간 위치를 함께 볼 수 있어요/.test(emptyHint?.text ?? '') && (emptyHint?.w ?? 999) <= 390,
    emptyHint ? `w=${emptyHint.w} · ${emptyHint.text}` : '없음',
  );
  await shot(p, '04-empty-hint');

  /* ③ 검색 시트 — 데모에는 이름 변환 카드가 없고, 출처 줄이 중복되지 않는다 */
  const openPlace = async () => {
    if (await p.getByTestId('place-search-context').count()) return true;
    const add = (await p.getByTestId('timeline-add-place').count())
      ? p.getByTestId('timeline-add-place').first()
      : p.getByTestId('timeline-add-first').first();
    if (await add.count()) {
      await add.scrollIntoViewIfNeeded().catch(() => undefined);
      await add.click().catch(() => undefined);
      await p.waitForTimeout(1500);
    }
    return (await p.getByTestId('place-search-context').count()) > 0;
  };
  const placeOpen = await openPlace();
  record('③ 장소 검색 시트가 열린다', placeOpen, `open=${placeOpen}`);
  if (placeOpen) {
    /*
     * v23.56 ⑤ — 폴링(60~120ms)으로는 데모 검색이 한 프레임 만에 끝나 '찾는 중' 상자를 놓쳤다.
     * 입력 **전에** MutationObserver 를 심어 그 상자가 한 번이라도 DOM 에 붙었는지를 본다(타이밍 무관).
     */
    await p.evaluate(() => {
      window.__sawSearching = false;
      const mo = new MutationObserver(() => {
        if (document.querySelector('[data-testid="place-searching"]')) window.__sawSearching = true;
      });
      mo.observe(document.body, { childList: true, subtree: true });
    });
    /* 1차 검색 상자는 로컬 추천 결과가 0건일 때만 뜬다 — 0건 질의로 먼저 확인한다(v2355 와 같은 조건). */
    await p.locator('input.input').first().fill('없는장소큐브릭').catch(() => undefined);
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(300);
      const rows = await p.locator('[data-testid="place-remote-result"]').count();
      const zero = await p.getByTestId('place-search-broaden').count();
      if (rows > 0 || zero > 0) break;
    }
    await p.waitForTimeout(400);
    if (await p.getByTestId('place-name-wait-skip').count()) {
      await p.getByTestId('place-name-wait-skip').click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
    for (let i = 0; i < 40; i += 1) {
      await p.waitForTimeout(400);
      if ((await p.locator('[data-testid="place-remote-result"]').count()) >= 3) break;
    }
    await p.waitForTimeout(600);
    const searchState = await p.evaluate(() => ({
      remote: document.querySelectorAll('[data-testid="place-remote-result"]').length,
      searching: document.querySelectorAll('[data-testid="place-searching"]').length,
      nameResolving: document.querySelectorAll('[data-testid="place-name-resolving"]').length,
      source: document.querySelectorAll('[data-testid="place-remote-source"]').length,
      scrollW: document.documentElement.scrollWidth,
    }));
    const sawSearching = await p.evaluate(() => Boolean(window.__sawSearching));
    record("③ 1차 무료 검색 중 '장소를 찾는 중…' 상자가 보인다", sawSearching, `saw=${sawSearching}`);
    record(
      '③ 데모에는 이름 변환 카드가 없고(서버 이름 변환 없음) 출처 줄은 하나만 남는다',
      searchState.nameResolving === 0 && searchState.source <= 1 && searchState.remote >= 3,
      `rows=${searchState.remote} searching=${searchState.searching} nameResolving=${searchState.nameResolving} source=${searchState.source}`,
    );
    record('③ 검색 시트 가로 넘침 0', searchState.scrollW <= 390, `scrollWidth ${searchState.scrollW}`);
    await shot(p, '05-search-results');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  }

  /* ④ 페이월 — 무료 한도 · 팀 패스 차이 한 화면 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const proChip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await proChip.count()) {
    await proChip.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const paywall = await p.evaluate(() => {
    const dlg = document.querySelector('[data-testid="pro-compare-glance"]')?.closest('[role="dialog"]') ?? document.querySelector('[role="dialog"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    return {
      dialog: Boolean(dlg),
      glance: box(glance),
      text: (glance?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      rows: [1, 2, 3].map((i) => document.querySelector(`[data-testid="pro-glance-row-${i}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null),
      baseline: (document.querySelector('[data-testid="pro-free-baseline"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      compareOpen: document.querySelector('[data-testid="pro-compare-toggle"]')?.hasAttribute('open') ?? null,
      cta: box(document.querySelector('[data-testid="pro-trial-start"]')),
      hint: (document.querySelector('[data-testid="pro-option-team"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: dlg?.scrollWidth ?? 0,
      clientW: dlg?.clientWidth ?? 0,
      vh: window.innerHeight,
    };
  });
  record('④ 페이월이 열리고 한눈 비교 블록(pro-compare-glance)이 보인다', paywall.dialog && Boolean(paywall.glance), `glance=${JSON.stringify(paywall.glance)}`);
  /* v23.83 ③ 계약 갱신 — 중복 '한눈에' 3행 표 제거, 무료 한도 → 팀 패스 대비는 '패스에서 열려요' 2열 칸이 맡는다. */
  record(
    '④ 한눈 비교 — 무료 2회·3장 → 팀 패스 무제한(2열 칸) · 기준 줄 3,900원 유지 · 중복 3행 표 0',
    /패스에서 열려요/.test(paywall.text) && /2회/.test(paywall.text) && /3장/.test(paywall.text) && /무제한/.test(paywall.text) && /3,900원/.test(paywall.hint ?? '') && /출시 후 1명 결제로 최대 10명 · 유료 전환 예정/.test(paywall.baseline) && (paywall.rows ?? []).every((r) => r === null),
    paywall.text.slice(0, 160),
  );
  record(
    '④ 기준 줄(지금은 전부 무료 · 정식 출시 후 3,900원)이 접히지 않고 보인다(v23.84 ④ 비교표 제거)',
    /지금은 베타 기간 · 이 기기 1대에서 30일 체험/.test(paywall.baseline) && /출시 후 1명 결제로 최대 10명 · 유료 전환 예정/.test(paywall.baseline) && paywall.compareOpen === null,
    `baseline="${paywall.baseline.slice(0, 50)}" 5행펼침=${paywall.compareOpen}`,
  );
  record(
    '④ 한눈 비교가 390 안에 들어오고 가로 넘침 0',
    (paywall.glance?.w ?? 999) <= 390 && paywall.scrollW <= paywall.clientW + 1,
    `w=${paywall.glance?.w} dialogW=${paywall.clientW} scrollW=${paywall.scrollW}`,
  );
  record(
    '④ 옵션 카드 힌트가 고정 CTA에 가리지 않는다(첫 화면)',
    /지금 무료/.test(paywall.hint) && /출시 후 3,900원/.test(paywall.hint) && !/1명 결제/.test(paywall.hint) && /지금은 베타 기간 · 이 기기 1대에서 30일 체험/.test(paywall.baseline) && /출시 후 1명 결제로 최대 10명/.test(paywall.baseline) && (paywall.cta?.top ?? 0) > (paywall.glance?.top ?? 0),
    `hint=${paywall.hint.slice(0, 40)} ctaTop=${paywall.cta?.top} glanceTop=${paywall.glance?.top}`,
  );
  await shot(p, '06-paywall-glance');
  const dlgClose = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await dlgClose.count()) await dlgClose.click().catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  record('⑤ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.57)`);
  await shot(p, '07-me-version');

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, results, shots }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.56 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
