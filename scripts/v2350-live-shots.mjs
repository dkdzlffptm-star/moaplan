/**
 * v23.50 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16 09:00 회차).
 *   node scripts/v2350-live-shots.mjs
 * 결과: qa-results/v2350-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 첫 화면 — 새 일정(주 행동)이 AI 보조 줄보다 위, 가로 넘침 0
 *   ② 마이 — 스크롤해도 본문이 비치지 않는 불투명 헤더 + 0.8.50 (v23.50)
 *   ③ 게스트 재진입 — 마이 배너 링크 → 저장·백업 시트 / 공유 시트 링크 → 같은 시트
 *   ④ 지도 하단 줄에 '실제와 다를 수 있어요'
 *   ⑤ 빈 정산 '예시로 채워보기' — 한 명 결제 22,000×2 → 각자 결제 13,000·10,000
 *   ⑥ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2350-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;
const TAG = `v23.${String(VERSION).split('.')[2]}`;
const LABEL = `${VERSION} (${TAG})`;
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON =
  process.env.MOA_ANON ??
  (() => {
    try {
      const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
      return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
    } catch {
      return '';
    }
  })();

const results = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 300)}`);
};
const errors = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const readToken = (page) =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (found) return found;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
const enterGuest = async (page) => {
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) {
      await enter.click().catch(() => undefined);
      await page.waitForTimeout(1600);
    }
    if (await page.getByTestId('profile-save').count()) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await page.waitForTimeout(2600);
      break;
    }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
};
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

const tokens = [];
try {
  const ctx = await newCtx();
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      localStorage.removeItem('moaplan.guestSaveNudge.v1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await enterGuest(p);
  /*
   * v23.50 — 게스트 첫 화면은 예시 일정 2개가 **서버에서 시드된 뒤**에 완성된다.
   * 1초만 기다리면 로딩 스켈레톤(.animate-pulse 3장) 상태가 찍혀 "빈 화면이 지저분하다"는
   * 잘못된 인상을 준다(외부 평가 1차에서 이 화면이 그대로 들어갔다) — 스켈레톤이 사라질 때까지 기다린다.
   */
  for (let i = 0; i < 20; i += 1) {
    const left = await p.evaluate(() => document.querySelectorAll('.animate-pulse').length);
    if (left === 0) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(900);

  /* ① 첫 화면 */
  const home = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { y: Math.round(r.top + window.scrollY), h: Math.round(r.height), w: Math.round(r.width) };
    };
    return {
      start: box('[data-testid="home-start-primary"]'),
      startBtn: box('[data-testid="home-start-new"]'),
      ai: box('[data-testid="home-quick-ai"]'),
      hero: box('[data-testid="home-hero"]'),
      skeleton: document.querySelectorAll('.animate-pulse').length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  const hierarchyOk = home.start
    ? Boolean(home.ai && home.start.y < home.ai.y && (home.startBtn?.h ?? 0) >= 44)
    : Boolean(home.hero && home.ai && home.hero.y < home.ai.y);
  rec('① 첫 화면 — 새 일정(주 행동)이 AI 보조 줄보다 위', hierarchyOk, home.start ? `start y=${home.start.y} · ai y=${home.ai?.y}` : `hero y=${home.hero?.y} · ai y=${home.ai?.y}`);
  rec('①b 가로 넘침 0', home.overflow <= 1, `overflow=${home.overflow}px`);
  rec('①c 로딩 스켈레톤 없이 정착', home.skeleton === 0, `skeleton=${home.skeleton}`);
  await shot(p, '01-home');

  /* ② 마이 — 헤더 불투명 + 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  await p.evaluate(() => window.scrollTo(0, 520));
  await p.waitForTimeout(400);
  const head = await p.evaluate(() => {
    const h = document.querySelector('header');
    if (!h) return null;
    const cs = getComputedStyle(h);
    return { bg: cs.backgroundColor, backdrop: cs.backdropFilter || cs.webkitBackdropFilter || 'none', border: cs.borderBottomColor, shadow: cs.boxShadow };
  });
  rec('② 마이 헤더 — 불투명 배경·테두리·그림자', Boolean(head) && /^rgb\(/.test(head.bg) && head.backdrop === 'none' && head.shadow !== 'none', head);
  await shot(p, '02-me-header');
  {
    const box = await p.evaluate(() => {
      const r = document.querySelector('header')?.getBoundingClientRect();
      return r ? { x: 0, y: Math.round(r.top), width: 390, height: Math.round(r.height) } : null;
    });
    if (box) await p.screenshot({ path: path.join(OUT, '02b-me-header-band_390x844.png'), clip: box });
  }

  /* ③ 마이 재진입 */
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.scrollIntoViewIfNeeded().catch(() => undefined);
    await info.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const meSheet = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-save-sheet"]')));
  await shot(p, '03-me-save-sheet');
  rec('③ 마이 배너 → 저장·백업 시트', Boolean(await info.count()) && meSheet, `sheet=${meSheet}`);
  if (meSheet) {
    await p.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }

  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
  rec(`②b 마이 버전 ${LABEL}`, ver === LABEL, String(ver));
  await shot(p, '04-me-version');

  /* 일정 하나 만들어 공유·지도·정산을 본다 */
  await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  await p.getByTestId('home-new-plan').first().click({ timeout: 20000 }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const quickNone = p.getByTestId('newplan-quickcity-none');
  if (await quickNone.count()) await quickNone.click({ timeout: 8000 }).catch(() => undefined);
  await p.waitForTimeout(700);
  const city = p.getByTestId('newplan-quickcity-osaka');
  if (await city.count()) await city.click().catch(() => undefined);
  await p.waitForTimeout(600);
  if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('v23.50 라이브 확인').catch(() => undefined);
  if (await p.locator('#plan-start').count()) await p.locator('#plan-start').fill(iso).catch(() => undefined);
  await p.waitForTimeout(250);
  if (await p.locator('#plan-end').count()) await p.locator('#plan-end').fill(iso).catch(() => undefined);
  await p.waitForTimeout(250);
  await p.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await p.waitForTimeout(1500);

  /* ④ 지도 하단 줄 — 구간이 보이려면 장소 2곳이 필요하다(라이브 새 게스트는 빈 일정). */
  const addPlace = async (name) => {
    const emptyOpener = p.getByTestId('map-add-place-empty');
    const opener = (await emptyOpener.count()) ? emptyOpener : p.getByTestId('timeline-add-place');
    await opener.first().click({ timeout: 15000 }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const input = p.getByTestId('map-picker-search');
    if (!(await input.count())) return false;
    await input.fill(name).catch(() => undefined);
    await p.waitForTimeout(2800);
    const row = p.getByTestId('map-picker-result').first();
    if (!(await row.count())) return false;
    await row.click({ timeout: 10000 }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const save = p.getByTestId('map-picker-save');
    if (await save.count()) await save.click({ timeout: 10000 }).catch(() => undefined);
    await p.waitForTimeout(1800);
    /* 저장 뒤에도 시트가 남아 있으면 닫는다 — 다음 동작이 시트에 가로막히지 않게. */
    if (await p.getByTestId('map-picker').count()) {
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(800);
    }
    return true;
  };
  const p1 = await addPlace('경복궁');
  const p2 = p1 ? await addPlace('북촌한옥마을') : false;
  await p.waitForTimeout(1200);
  /* 남아 있는 시트·모달을 모두 닫는다(공유 버튼이 시트에 가려지지 않게). */
  for (let i = 0; i < 3; i += 1) {
    if (!(await p.locator('[role="dialog"]').count())) break;
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const gapNote = await p.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((x) => (x.textContent ?? '').includes('번호 핀을 누르면'));
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    return { text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '', h: Math.round(el.getBoundingClientRect().height) };
  });
  await p.waitForTimeout(400);
  await shot(p, '05-map-note');
  rec('④ 지도 하단 줄 — 실제와 다를 수 있어요', Boolean(gapNote && /실제와 다를 수 있어요/.test(gapNote.text)), gapNote ? gapNote.text.slice(0, 70) : `안내 없음(장소 추가 ${p1}/${p2})`);

  /* ③b 공유 시트 재진입 (자동 1회 유도 뒤) */
  await p.getByTestId('plan-share').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const nudge = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
    return { has: Boolean(sheet), reason: sheet?.getAttribute('data-nudge') ?? '' };
  });
  if (nudge.has) {
    await shot(p, '06-guest-nudge');
    await p.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const reopen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-store-reopen"]')));
  rec('③b 공유 시트 — 게스트 재진입 링크', reopen, `nudge=${nudge.has}/${nudge.reason} · reopen=${reopen}`);
  await shot(p, '07-share-sheet');
  if (reopen) {
    await p.getByTestId('share-store-reopen').click().catch(() => undefined);
    await p.waitForTimeout(800);
    const again = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-save-sheet"]')));
    rec('③c 재진입 링크 → 저장·백업 시트가 다시 열린다', again, `sheet=${again}`);
    await shot(p, '08-share-reopen');
    if (again) {
      await p.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
      await p.waitForTimeout(600);
    }
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(700);

  /* ⑤ 정산 예시 */
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const start = p.getByTestId('split-demo-start');
  if (await start.count()) {
    await start.first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(500);
    await start.first().click({ timeout: 10000 }).catch(() => undefined);
    await p.waitForTimeout(800);
    /* 고정 하단 바에 가려 첫 클릭이 막히면 한 번 더 시도한다. */
    if (!(await p.getByTestId('split-demo').count())) {
      await p.evaluate(() => window.scrollBy(0, 120));
      await p.waitForTimeout(400);
      await start.first().click({ timeout: 8000 }).catch(() => undefined);
    }
  }
  await p.waitForTimeout(900);
  const demo = await p.evaluate(() => {
    const panel = document.querySelector('[data-testid="split-demo"]');
    return {
      has: Boolean(panel),
      text: panel?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  await shot(p, '09-split-demo');
  rec('⑤ 정산 예시 — 66,000원 · 22,000원씩 두 건', demo.has && /66,000원/.test(demo.text) && demo.transfers.length === 2, demo.transfers.join(' / ') || demo.text.slice(0, 60));
  rec('⑤b 정산 가로 넘침 0', demo.overflow <= 1, `overflow=${demo.overflow}px`);
  const each = p.getByTestId('split-demo-mode-each');
  if (await each.count()) await each.click().catch(() => undefined);
  await p.waitForTimeout(700);
  const eachInfo = await p.evaluate(() => ({
    mode: document.querySelector('[data-testid="split-demo"]')?.getAttribute('data-demo-mode') ?? '',
    transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
  }));
  await shot(p, '10-split-demo-each');
  rec('⑤c 각자 결제 — 13,000·10,000', eachInfo.mode === 'each' && eachInfo.transfers.some((t) => /13,000원/.test(t)) && eachInfo.transfers.some((t) => /10,000원/.test(t)), eachInfo.transfers.join(' / '));

  rec('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

  const token = await readToken(p).catch(() => null);
  if (token) tokens.push(token);
  await ctx.close();
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  const dels = [];
  for (const token of tokens) {
    let del = 'not attempted';
    try {
      if (token && SUPABASE_ANON) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        del = String(res.status);
      }
    } catch (error) {
      del = `error ${error instanceof Error ? error.message.slice(0, 60) : String(error)}`;
    }
    dels.push(del);
  }
  rec('⑥b 게스트 정리 delete_my_account', dels.every((d) => d === '204') && dels.length > 0, dels.join(',') || '게스트 없음');
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, label: LABEL, results, shots: results.map((r) => r.step), cleanup: dels }, null, 1));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n==== v23.50 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
  await browser.close().catch(() => undefined);
  process.exitCode = failed.length ? 1 : 0;
}
