/**
 * v23.44 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-15 19:xx, 사용자 '지금 해줘' 회차).
 *   node scripts/v2344-live-shots.mjs
 * 결과: qa-results/v2344-live/*.png · shots.json — 게스트 1~2개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 게스트 첫 진입 — 상시 배너가 없고, 토스트 1회가 저장 위치+기기 이동을 알린다(새로고침하면 다시 안 뜬다)
 *   ①b 홈 — 첫 카드가 배너만큼(46px) 올라온다 · PWA 아이콘은 하단 백업 줄 · 백업 버튼이 눌린다
 *   ② 페이월 — '지금은 전부 무료 · 정식 출시 후 팀 패스 3,900원' 기준 줄이 비교표 머리 위, 3,900원은 1회
 *   ③ 일정 — 타임라인 요약이 한 줄(≤56px), 칩 32px, 상세는 접힘 → 꺾쇠로 펼침
 *   ④ 마이 — 버전 0.8.44 (v23.44) · 백업 '가져오기' 안내 한 줄 · 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2344-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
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
const skipped = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`);
};
const errors = [];

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const newCtx = () =>
  browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });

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

const tokens = [];
try {
  /* ── ① 새 게스트의 첫 진입 토스트 (플래그 없는 새 브라우저) ── */
  {
    const ctxA = await newCtx();
    await ctxA.addInitScript(() => {
      try {
        localStorage.setItem('moaplan:tour:optout', '1');
        localStorage.setItem('moaplan.lang.v1', 'ko');
        localStorage.setItem('moaplan.profile.skip', '1');
      } catch {
        /* ignore */
      }
    });
    const pageA = await ctxA.newPage();
    pageA.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
    await pageA.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await enterGuest(pageA);
    /* 1.2초 뒤 뜨는 첫 진입 토스트를 잡는다. */
    let toastText = null;
    for (let i = 0; i < 14; i += 1) {
      toastText = await pageA
        .evaluate(() => {
          const el = document.querySelector('[role="status"]');
          return el ? (el.textContent ?? '').trim().replace(/\s+/g, ' ') : null;
        })
        .catch(() => null);
      if (toastText && /이 브라우저에 저장돼요/.test(toastText)) break;
      await pageA.waitForTimeout(400);
    }
    rec('① 게스트 첫 진입 토스트가 저장 위치·기기 이동을 알린다', /이 브라우저에 저장돼요/.test(toastText ?? '') && /마이에서 Google 연결/.test(toastText ?? ''), toastText ?? '없음');
    await pageA.screenshot({ path: path.join(OUT, '01a-guest-first-toast_390x844.png') });
    const flag = await pageA.evaluate(() => localStorage.getItem('moaplan.storeNotice.v1')).catch(() => null);
    rec('① 토스트는 브라우저당 1회(플래그 저장)', flag === 'done', String(flag));
    const tokenA = await readToken(pageA).catch(() => null);
    if (tokenA) tokens.push(tokenA);
    /* 새로고침해도 다시 뜨지 않는다 */
    await pageA.reload({ waitUntil: 'networkidle' });
    await pageA.waitForTimeout(2600);
    const again = await pageA
      .evaluate(() => {
        const el = document.querySelector('[role="status"]');
        return el ? (el.textContent ?? '').trim() : null;
      })
      .catch(() => null);
    rec('① 새로고침해도 토스트가 다시 뜨지 않는다', !/이 브라우저에 저장돼요/.test(again ?? ''), again ?? '없음');
    const bannerGone = await pageA.evaluate(() => Boolean(document.querySelector('[data-testid="start-guide"]')));
    rec('① 게스트 홈에 상시 배너가 없다', bannerGone === false, `start-guide ${bannerGone}`);
    await pageA.waitForFunction(() => !document.querySelector('[data-testid="start-guide"]') && document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"]'), { timeout: 15000 }).catch(() => undefined);
    const home = await pageA.evaluate(() => {
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), h2: Math.round(r.width / 2) };
      };
      const pwa = document.querySelector('[data-testid="home-pwa-hint"]');
      const pr = pwa?.getBoundingClientRect() ?? null;
      const hit = pr ? document.elementFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2) : null;
      const foot = document.querySelector('[data-testid="home-store-footer"]');
      const fr = foot?.getBoundingClientRect() ?? null;
      const footHit = fr ? document.elementFromPoint(fr.left + fr.width / 2, fr.top + fr.height / 2) : null;
      return {
        guide: rect('[data-testid="start-guide"]'),
        hero: rect('[data-testid="home-hero"]') ?? rect('[data-testid="plan-card"]'),
        pwa: pwa ? { w: Math.round(pr.width), h: Math.round(pr.height), top: Math.round(pr.top), hit: Boolean(hit && (pwa === hit || pwa.contains(hit))) } : null,
        footer: foot ? { text: (foot.textContent ?? '').trim(), top: Math.round(fr.top), hit: Boolean(footHit && (foot === footHit || foot.contains(footHit))) } : null,
      };
    });
    rec('①b 배너가 없어 첫 카드가 올라온다(y236 이하)', home.hero !== null && home.hero.top <= 240, `y${home.hero?.top} (배너 있던 v23.43 은 282)`);
    rec('①c PWA 아이콘이 하단으로 왔고 32px·누를 수 있다', Boolean(home.pwa) && home.pwa.w === 32 && home.pwa.h === 32 && home.pwa.hit === true, home.pwa ?? '없음');
    rec('①d 하단 백업 버튼이 눌린다', Boolean(home.footer) && /백업/.test(home.footer?.text ?? '') && home.footer?.hit === true, home.footer ?? '없음');
    await pageA.screenshot({ path: path.join(OUT, '01-home_390x844.png') });
    await ctxA.close();
  }

  /* ── 본 화면들 — 토스트는 이미 본 상태로 시작(스크린샷에 토스트가 끼지 않게) ── */
  const ctx = await newCtx();
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
    } catch {
      /* ignore */
    }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`);
  });
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready).catch(() => undefined);
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
    console.log('shot', name);
  };

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await enterGuest(page);
  const token = await readToken(page).catch(() => null);
  if (token) tokens.push(token);
  await page.waitForFunction(() => Boolean(document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"], [data-testid="home-empty"]')), { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  await shot('01b-home');

  /* ② 공유 시트(6번째 컷) — 카드 초대 버튼 */
  const quick = page.getByTestId('plan-share-quick').first();
  if (await quick.count()) {
    await quick.click().catch(() => undefined);
    await page.waitForTimeout(2400);
    await shot('08-share');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(600);
  } else skipped.push({ step: '08-share', reason: '초대 버튼 없음' });

  /* ③ 일정 타임라인 */
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const planBtn = page.getByRole('button', { name: /오사카|제주|일정/ }).first();
  if (await planBtn.count()) {
    await planBtn.click().catch(() => undefined);
    await page.getByText('Day 1').first().waitFor({ timeout: 25000 }).catch(() => undefined);
    await page.waitForTimeout(2200);
    const tl = await page.evaluate(() => {
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) };
      };
      return {
        summary: rect('[data-testid="timeline-summary"]'),
        chip: rect('[data-testid="budget-chip"]'),
        chipText: document.querySelector('[data-testid="budget-chip"]')?.textContent?.trim() ?? null,
        toggle: rect('[data-testid="timeline-budget-toggle"]'),
        detail: rect('[data-testid="timeline-budget-total"]'),
        estimate: rect('[data-testid="timeline-estimate"]'),
      };
    });
    if (tl.summary) {
      rec('③ 타임라인 요약이 한 줄(56px 이하)', tl.summary.h <= 56, `${tl.summary.h}px (v23.43 은 84px)`);
      if (tl.chip) {
        rec('③ 남은 예산 칩이 첫 줄 32px', tl.chip.h >= 32 && tl.chip.top - tl.summary.top < 14, `${tl.chip.h}px top+${tl.chip.top - tl.summary.top}`);
        rec('③ 상세는 기본으로 접힘', tl.detail === null, tl.detail ? `${tl.detail.h}px` : '없음');
        const opened = await page
          .getByTestId('timeline-budget-toggle')
          .click({ timeout: 6000 })
          .then(async () => {
            await page.waitForTimeout(500);
            return page.evaluate(() => {
              const el = document.querySelector('[data-testid="timeline-budget-total"]');
              return el ? (el.textContent ?? '').trim().replace(/\s+/g, ' ') : null;
            });
          })
          .catch(() => null);
        rec('③ 꺾쇠로 펼치면 총 예산·기록된 지출', Boolean(opened) && /총 예산/.test(opened) && /기록된 지출/.test(opened), opened ?? '없음');
        await page.getByTestId('timeline-budget-toggle').click().catch(() => undefined);
        await page.waitForTimeout(400);
      } else skipped.push({ step: '③ 예산 칩', reason: '이 라이브 시드 일정에 예산 없음' });
    } else skipped.push({ step: '③ 타임라인 요약', reason: '요약 상자 없음' });
    await shot('04-plan-top');
    await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(3200);
    const basicTab = page.getByTestId('map-provider-basic');
    if (await basicTab.count()) {
      await basicTab.click().catch(() => undefined);
      await page.waitForTimeout(2600);
    }
    await shot('05-plan-map');
    const splitBtn = page.getByRole('button', { name: /N빵|정산/ }).last();
    if (await splitBtn.count()) {
      await splitBtn.click().catch(() => undefined);
      await page.waitForTimeout(2200);
      await shot('06-split');
    } else skipped.push({ step: '06-split', reason: '정산 탭 없음' });
  } else skipped.push({ step: '04-plan-top', reason: '일정 카드 없음' });

  /* ④ 마이 · 페이월 */
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await page.waitForTimeout(500);
  }
  const meInfo = await page.evaluate(() => {
    const hint = document.querySelector('[data-testid="me-backup-hint"]');
    let lines = null;
    if (hint) {
      const range = document.createRange();
      range.selectNodeContents(hint);
      lines = [...new Set([...range.getClientRects()].filter((r) => r.height > 4).map((r) => Math.round(r.top)))].length;
    }
    return {
      version: (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0],
      hint: hint ? (hint.textContent ?? '').trim().replace(/\s+/g, ' ') : null,
      hintLines: lines,
    };
  });
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  rec('④ 마이 버전 = package.json', meInfo.version === `${pkgVersion} (v23.${pkgVersion.split('.')[2]})`, meInfo.version);
  rec('④ 백업 가져오기 위치 안내 한 줄', Boolean(meInfo.hint) && /백업 파일에서 복원/.test(meInfo.hint ?? '') && meInfo.hintLines === 1, `${meInfo.hint} · ${meInfo.hintLines}줄`);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('main, [class*="overflow-y-auto"], div')) {
      if (el.scrollHeight > el.clientHeight + 40) el.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
  await shot('02-mypage');

  const proBtn = page.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
  if (await proBtn.count()) {
    await proBtn.click().catch(() => undefined);
    await page.waitForTimeout(1600);
    const pay = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const box = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom) } : null);
      const base = dlg.querySelector('[data-testid="pro-free-baseline"]');
      const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && /^혜택/.test((d.innerText ?? '').replace(/\s+/g, '')));
      return {
        baseline: { ...box(base), text: (base?.textContent ?? '').trim().replace(/\s+/g, ' ') },
        head: box(grid),
        money: (dlg.innerText.match(/3,900원/g) ?? []).length,
        cta: (dlg.querySelector('[data-testid="pro-trial-start"]')?.textContent ?? '').trim().replace(/\s+/g, ' '),
      };
    });
    rec('② 기준 줄이 비교표 머리 바로 위', Boolean(pay?.baseline?.text) && pay.baseline.bottom <= (pay?.head?.top ?? 0) + 2, `기준 ${pay?.baseline?.bottom} → 머리 ${pay?.head?.top}`);
    rec('② 기준 줄 문구 = 지금은 전부 무료 · 출시 후 3,900원', /지금은 전부 무료/.test(pay?.baseline?.text ?? '') && /정식 출시 후/.test(pay?.baseline?.text ?? ''), pay?.baseline?.text ?? '없음');
    rec('② 화면의 3,900원은 1회(중복 없음)', pay?.money === 1, `${pay?.money}회`);
    rec('② CTA 는 베타 무료 체험 30일', /(베타 무료 체험 30일 켜기|베타 기간 무료로 써 보기|결제 없이 30일 무료 체험 켜기)/.test(pay?.cta ?? ''), pay?.cta ?? '없음');
    await shot('03-paywall');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400);
  } else skipped.push({ step: '03-paywall', reason: '페이월 버튼 없음' });

  /* ⑤ 보관함 */
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await shot('07-stash');

  const cleanErrors = errors.filter((e) => !/net::ERR_ABORTED|open\.er-api|photon\.komoot|nominatim|Maps Demo Key limit reached/.test(e));
  rec('⑥ pageerror·콘솔 오류 0', cleanErrors.length === 0, cleanErrors.slice(0, 3));
  await ctx.close();
} catch (error) {
  rec('예외', false, String(error).slice(0, 300));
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
        del = `${res.status}`;
      }
    } catch (error) {
      del = String(error).slice(0, 120);
    }
    dels.push(del);
  }
  rec('⑦ 검증 게스트 정리(delete_my_account)', dels.length > 0 && dels.every((d) => d === '204' || d === '200'), dels.join(','));
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, skipped, errors }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.44 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
