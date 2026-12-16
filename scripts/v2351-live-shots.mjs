/**
 * v23.51 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16 11:00 회차).
 *   node scripts/v2351-live-shots.mjs
 * 결과: qa-results/v2351-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 첫 화면 — 로딩 중 회색 뼈대 3장이 아니라 샘플 카드(스쳐 간 프레임까지 관찰), 정착 뒤 스켈레톤 0
 *   ② 일정 상단 — 목적지 폭·중복 배지 없음·도착 현황/여행 모드 유지·넘침 0
 *   ③ 지도 배지 4종(지도 출처·이동시간 추정·장소 데이터·대중교통)
 *   ④ 길찾기 시트 — 도보/대중교통 주체 구분 고지
 *   ⑤ 빈 홈(테스트 게스트의 일정을 지운 뒤) → 샘플 일정 둘러보기 시트 + 투표·정산
 *   ⑥ 마이 — 0.8.51 (v23.51) · ⑦ pageerror 0 · ⑧ 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2351-live');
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
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`);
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
      localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
      localStorage.setItem('moaplan.guide.v1', 'done');
    } catch {
      /* ignore */
    }
    /* ① 스쳐 가는 로딩 화면까지 관찰 — 회색 뼈대 3장이 다시 그려지는지, 샘플 카드가 뜨는지. */
    const seen = { sawLoading: false, maxPulse: 0, sawBones: false };
    Object.defineProperty(window, '__v2351', { value: seen, writable: false });
    const scan = () => {
      try {
        if (document.querySelector('[data-testid="home-loading-sample"]')) seen.sawLoading = true;
        const pulse = document.querySelectorAll('.animate-pulse').length;
        seen.maxPulse = Math.max(seen.maxPulse, pulse);
        if (pulse >= 3) seen.sawBones = true;
      } catch {
        /* ignore */
      }
    };
    document.addEventListener('DOMContentLoaded', () => {
      scan();
      new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
    });
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  /* 로딩 카드가 보이면 그 순간을 먼저 찍는다. */
  const loadingShotTaken = await (async () => {
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('home-loading-sample').count()) {
        await shot(p, '00-home-loading');
        return true;
      }
      await p.waitForTimeout(250);
    }
    return false;
  })();
  await enterGuest(p);
  for (let i = 0; i < 20; i += 1) {
    const left = await p.evaluate(() => document.querySelectorAll('.animate-pulse').length);
    if (left === 0) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(800);

  /* ① 로딩·첫 화면 */
  const first = await p.evaluate(() => ({
    seen: window.__v2351 ?? { sawLoading: false, maxPulse: 999, sawBones: true },
    skeleton: document.querySelectorAll('.animate-pulse').length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    sampleEntry: Boolean(document.querySelector('[data-testid="home-empty-sample"], [data-testid="home-loading-sample"]')),
  }));
  rec('① 회색 뼈대 3장이 다시 그려지지 않는다(스쳐 간 프레임 포함)', !first.seen.sawBones && first.skeleton === 0, `sawBones=${first.seen.sawBones} · 최대 pulse=${first.seen.maxPulse} · 정착 pulse=${first.skeleton}`);
  rec('① 로딩 중 샘플 카드가 실제로 보인다', first.seen.sawLoading === true, `sawLoading=${first.seen.sawLoading} · 로딩 캡처=${loadingShotTaken}`);
  rec('①b 첫 화면 가로 넘침 0', first.overflow <= 1, `overflow=${first.overflow}px`);
  await shot(p, '01-home');

  /* ② 일정 상단 */
  if (await p.getByTestId('home-hero').count()) {
    await p.getByTestId('home-hero').click();
    await p.waitForTimeout(2000);
  }
  const head = await p.evaluate(() => {
    const box = (el) => (el ? { x: Math.round(el.getBoundingClientRect().x), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } : null);
    return {
      dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
      badge: box(document.querySelector('[data-testid="plan-owner-badge"]')),
      live: box(document.querySelector('[data-testid="plan-live-toggle"]')),
      travel: box(document.querySelector('[role="switch"][aria-label="여행 모드"]')?.closest('label')),
      rowH: Math.round(document.querySelector('[data-plan-destination]')?.getBoundingClientRect().height ?? 0),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ownerRow: (document.querySelector('[data-plan-destination]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  rec('② 목적지가 남는 폭을 쓴다(≥100px)', (head.dest?.w ?? 0) >= 100, `${head.dest?.w}px · "${head.ownerRow}"`);
  rec('② 주최자 중복 배지 없음', head.badge === null, `badge=${JSON.stringify(head.badge)}`);
  rec('② 도착 현황·여행 모드 유지 · 한 줄(≤44px)', (head.live?.h ?? 0) >= 32 && (head.travel?.h ?? 0) >= 32 && head.rowH > 0 && head.rowH <= 44, `row ${head.rowH}px · live ${head.live?.h}px · travel label ${head.travel?.h}px`);
  rec('②b 390px 가로 넘침 0', head.overflow <= 1, `overflow=${head.overflow}px`);
  await shot(p, '02-plan-header');

  /* ③ 지도 배지 */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  const badges = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? (el.textContent ?? '').replace(/\s+/g, ' ').trim() : '';
    };
    return { source: one('map-badge-source'), eta: one('map-badge-eta'), place: one('map-badge-place'), transit: one('map-badge-transit'), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  rec('③ 지도 배지 4종', /OpenStreetMap/.test(badges.source) && /추정/.test(badges.eta) && /이름·좌표/.test(badges.place) && /대중교통/.test(badges.transit), [badges.source, badges.eta, badges.place, badges.transit].join(' | '));
  rec('③b 배지 줄 가로 넘침 0', badges.overflow <= 1, `overflow=${badges.overflow}px`);
  /* 배지가 화면에 실제로 보이도록 지도 카드 하단으로 스크롤한 뒤 찍는다(스크린샷은 대표 화면이므로). */
  await p.evaluate(() => {
    const note = document.querySelector('[data-testid="map-note"]');
    const card = note?.closest('div');
    (card ?? note)?.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);
  await shot(p, '03-plan-map-badges');
  const mapVisible = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badges"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), inView: r.top >= 0 && r.bottom <= window.innerHeight };
  });
  rec('③c 배지가 화면 안에 실제로 보인다', mapVisible?.inView === true, `top=${mapVisible?.top}`);

  /* ④ 길찾기 시트 */
  const dirBtn = p.getByTestId('item-directions').first();
  if (await dirBtn.count()) {
    await dirBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await dirBtn.click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const dirNote = ((await p.getByTestId('directions-transit-note').innerText().catch(() => '')) ?? '').replace(/\n/g, ' ');
  rec('④ 길찾기 시트 — 도보/대중교통 주체 구분', /도보 거리만 어림해요/.test(dirNote) && /대중교통/.test(dirNote), dirNote.slice(0, 80));
  await shot(p, '04-directions-transit');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 빈 홈 → 샘플 시트 (테스트 게스트의 일정만 지운다 — 종료 시 계정 삭제) */
  const token = await readToken(p).catch(() => null);
  if (token) tokens.push(token);
  let wiped = 0;
  if (token && SUPABASE_ANON) {
    const list = await fetch(`${SUPABASE_URL}/rest/v1/plans?select=id,owner_id`, { headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => []);
    for (const row of Array.isArray(list) ? list : []) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/plans?id=eq.${row.id}`, { method: 'DELETE', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, Prefer: 'return=minimal' } });
      if (res.status < 300) wiped += 1;
    }
  }
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  const emptyEntry = await p.getByTestId('home-empty-sample').count();
  rec('⑤ 일정 0건 홈에 샘플 둘러보기 진입점', emptyEntry > 0, `wiped=${wiped} · entry=${emptyEntry}`);
  await shot(p, '05-home-empty');
  if (emptyEntry > 0) {
    await p.getByTestId('home-empty-sample').click();
    await p.waitForTimeout(900);
    const sheet = await p.evaluate(() => {
      const s = document.querySelector('[data-testid="sample-sheet"]');
      return {
        has: Boolean(s),
        badge: document.querySelector('[data-testid="sample-badge"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        items: document.querySelectorAll('[data-testid="sample-item"]').length,
        gaps: document.querySelectorAll('[data-testid="sample-gap"]').length,
        transfers: [...document.querySelectorAll('[data-testid="sample-split-transfer"]')].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    rec('⑤ 샘플 시트 — 배지·타임라인 3곳·이동 2줄', sheet.has && /저장되지 않아요/.test(sheet.badge) && sheet.items === 3 && sheet.gaps === 2, `${sheet.badge} · items=${sheet.items} gaps=${sheet.gaps}`);
    await shot(p, '06-sample-sheet');
    await p.getByTestId('sample-poll-option').first().click().catch(() => undefined);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-testid="sample-split"]')?.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(400);
    const voted = await p.evaluate(() => (document.querySelectorAll('[data-testid="sample-poll-option"]')[0]?.textContent ?? '').replace(/\s+/g, ' ').trim());
    rec('⑤b 투표 로컬 반응 · 정산 22,000×2', /3표/.test(voted) && sheet.transfers.length === 2 && sheet.transfers.every((t) => /22,000원/.test(t)), `${voted} · ${sheet.transfers.join(' / ')}`);
    await shot(p, '07-sample-poll-split');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  }

  /* ⑥ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const meText = await p.evaluate(() => document.body.innerText);
  rec('⑥ 마이 버전 0.8.51 (v23.51)', new RegExp(`${VERSION.replace(/\./g, '\\.')} \\(${TAG}\\)`).test(meText), (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['없음'])[0]);
  await shot(p, '08-me-version');

  rec('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
  rec('⑧ 게스트 정리 delete_my_account', dels.every((d) => d === '204') && dels.length > 0, dels.join(',') || '게스트 없음');
  const shots = results.map((r) => r.step);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, label: LABEL, results, shots, cleanup: dels }, null, 1));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n==== v23.51 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
  await browser.close().catch(() => undefined);
  process.exitCode = failed.length ? 1 : 0;
}
