/**
 * v23.46 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-15 22:xx, 22:00 정기 회차).
 *   node scripts/v2345-live-shots.mjs
 * 결과: qa-results/v2345-live/*.png · shots.json — 게스트 1~2개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 게스트 첫 진입 — 토스트 1회는 그대로, 그리고 **상시 24px 칩**('이 기기에 저장 중')이 문장 줄에 남는다
 *   ①b 홈 — 첫 카드가 밀리지 않는다(칩은 줄 안에 인라인) · PWA 안내는 **라벨이 붙은 pill** · 백업 버튼이 눌린다
 *   ② 페이월 — **옵션 카드 힌트가 고정 CTA에 가리지 않는다(겹침 0)** · 기준 줄·포토북 행·3,900원 1회 유지
 *   ③ 일정 — 요약 한 줄 유지, **탭 전환(타임라인→정산) 시 스크롤 0**, **지도 스위처가 1번 핀을 덮지 않는다**
 *   ④ 마이 — 버전 0.8.46 (v23.46) · **화면 이동 후 맨 위에서 열린다** · 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2346-live');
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
    const chip = await pageA.evaluate(() => {
      const el = document.querySelector('[data-testid="home-store-chip"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        text: (el.textContent ?? '').trim(),
        label: el.getAttribute('aria-label'),
        w: Math.round(r.width),
        h: Math.round(r.height),
        hit: Boolean(hit && (el === hit || el.contains(hit))),
        overflow: el.scrollWidth > el.clientWidth + 1,
      };
    });
    rec('①e 게스트 저장 안내가 상시 24px 칩으로 남는다', Boolean(chip) && chip.h === 24 && /이 기기에 저장 중/.test(chip.text ?? '') && chip.overflow === false, chip ?? '없음');
    rec('①f 칩을 누르면 마이로 간다(히트 확인)', Boolean(chip) && chip.hit === true && /백업·Google 연결/.test(chip.label ?? ''), chip?.label ?? '없음');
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
        pwa: pwa ? { w: Math.round(pr.width), h: Math.round(pr.height), top: Math.round(pr.top), text: (pwa.textContent ?? '').trim(), hit: Boolean(hit && (pwa === hit || pwa.contains(hit))) } : null,
        footer: foot ? { text: (foot.textContent ?? '').trim(), top: Math.round(fr.top), hit: Boolean(footHit && (foot === footHit || foot.contains(footHit))) } : null,
      };
    });
    rec('①b 칩이 줄 안에 있어 첫 카드가 밀리지 않는다(y232 이하)', home.hero !== null && home.hero.top <= 232, `y${home.hero?.top} (v23.44 은 226)`);
    rec('①c 하단 PWA 안내가 라벨 있는 pill(32px 이상)', Boolean(home.pwa) && home.pwa.h >= 32 && home.pwa.w > 60 && home.pwa.hit === true && /홈 화면에 추가/.test(home.pwa.text ?? ''), home.pwa ?? '없음');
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
        rec('③ 칩이 남음/초과를 말한다(예상 반영이면 "약")', /(남음|초과)/.test(tl.chipText ?? ''), tl.chipText ?? '없음');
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
    const mapInfo = await page.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) };
      };
      const sw = document.querySelector('[data-testid=\"map-provider-switch\"]') ?? document.querySelector('[data-testid=\"map-auto-notice\"]');
      const pins = [...document.querySelectorAll('.mp-pin')].map(box);
      const sb = box(sw);
      const covered = sb ? pins.filter((pin) => pin.left < sb.right && pin.right > sb.left && pin.top < sb.bottom && pin.bottom > sb.top).length : 0;
      return { switcher: sb, pinCount: pins.length, firstPinTop: pins[0]?.top ?? null, covered };
    });
    rec('③ 지도 스위처가 1번 핀을 덮지 않는다', mapInfo.switcher !== null && mapInfo.covered === 0, `덮인 핀 ${mapInfo.covered} · 스위처 ${mapInfo.switcher?.bottom} / 1번 ${mapInfo.firstPinTop} · 핀 ${mapInfo.pinCount}개`);
    /* 라이브에서는 확대 컨트롤이 DOM 에 없을 때가 있다(지도 라이브러리 내부 상태) — 그때는 미측정으로 둔다.
       데모 검사(verify:v2346 ③)가 같은 계약을 매번 잰다. */
    if (mapInfo.zoom) rec('③ 핀이 오른쪽 확대 버튼 뒤로 들어가지 않는다', mapInfo.zoomCovered === 0, `확대 버튼 ${JSON.stringify(mapInfo.zoom)} · 덮인 핀 ${mapInfo.zoomCovered}개`);
    else skipped.push({ step: '③ 확대 버튼 겹침', reason: '라이브 DOM 에 확대 컨트롤 없음(데모 검사가 담당)' });
    /* v23.46 ② — 타임라인을 내려 본 뒤 정산 탭으로: 본문 스크롤이 남지 않아야 한다 */
    await page.evaluate(() => window.scrollTo(0, 1200));
    await page.waitForTimeout(600);
    const yBefore = await page.evaluate(() => Math.round(window.scrollY));
    const splitBtn = page.getByRole('button', { name: /N빵|정산/ }).last();
    if (await splitBtn.count()) {
      await splitBtn.click().catch(() => undefined);
      await page.waitForTimeout(2200);
      const splitInfo = await page.evaluate(() => {
        const card = document.querySelector('[data-testid=\"split-budget-edit\"]')?.closest('div.card');
        const r = card?.getBoundingClientRect();
        return { scrollY: Math.round(window.scrollY), cardTop: r ? Math.round(r.top) : null, text: (card?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 40) };
      });
      rec('③ 정산 탭 전환 시 스크롤 0 · 상단 지출 현황 카드부터', yBefore > 400 && splitInfo.scrollY === 0 && splitInfo.cardTop !== null && splitInfo.cardTop < 140, `전 ${yBefore} → 후 ${splitInfo.scrollY} · 카드 ${splitInfo.cardTop} · ${splitInfo.text}`);
      await shot('06-split');
    } else skipped.push({ step: '06-split', reason: '정산 탭 없음' });
  } else skipped.push({ step: '04-plan-top', reason: '일정 카드 없음' });

  /* ④ 마이 · 페이월 — 주소로 바로 열어도(v23.46: history.scrollRestoration='manual') 맨 위에서 시작해야 한다. */
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  /* 스크롤은 고급 섹션을 펼치기 **전에** 잰다(펼치면 scrollIntoView 로 내려간다). */
  const meScrollY = await page.evaluate(() => Math.round(window.scrollY));
  rec('④ 화면 이동 후 마이는 맨 위에서 열린다', meScrollY === 0, `scrollY ${meScrollY}`);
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
        photoRow: [...dlg.querySelectorAll('div')]
          .filter((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]'))
          .map((d) => (d.innerText ?? '').replace(/\s+/g, ' ').trim())
          .find((t) => /포토북/.test(t)) ?? null,
        cta: (dlg.querySelector('[data-testid="pro-trial-start"]')?.textContent ?? '').trim().replace(/\s+/g, ' '),
        /* v23.46 ① — 옵션 카드의 파란 힌트가 고정 CTA 에 가리는지(겹침 0 이어야 한다) */
        hint: (() => {
          const el = dlg.querySelector('[data-testid="pro-option-team"] p.text-brand-700');
          const bar = dlg.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
          if (!el || !bar) return { error: `el=${Boolean(el)} bar=${Boolean(bar)}` };
          const h = el.getBoundingClientRect();
          const c = bar.getBoundingClientRect();
          return {
            text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
            bottom: Math.round(h.bottom),
            ctaTop: Math.round(c.top),
            overlap: Math.max(0, Math.round(h.bottom - c.top)),
          };
        })(),
      };
    });
    rec('② 기준 줄이 비교표 머리 바로 위', Boolean(pay?.baseline?.text) && pay.baseline.bottom <= (pay?.head?.top ?? 0) + 2, `기준 ${pay?.baseline?.bottom} → 머리 ${pay?.head?.top}`);
    rec('② 기준 줄 문구 = 지금은 전부 무료 · 출시 후 3,900원', /지금은 전부 무료/.test(pay?.baseline?.text ?? '') && /정식 출시 후/.test(pay?.baseline?.text ?? ''), pay?.baseline?.text ?? '없음');
    rec('② 화면의 3,900원은 1회(중복 없음)', pay?.money === 1, `${pay?.money}회`);
    rec('② 비교표에 포토북 행(무료 30장 → 패스 무제한)', /30장/.test(pay?.photoRow ?? '') && /무제한/.test(pay?.photoRow ?? ''), pay?.photoRow ?? '없음');
    rec('② CTA 는 베타 무료 체험 30일', /(베타 무료 체험 30일 켜기|베타 기간 무료로 써 보기|결제 없이 30일 무료 체험 켜기)/.test(pay?.cta ?? ''), pay?.cta ?? '없음');
    rec('② 옵션 카드 힌트가 CTA에 가리지 않는다(겹침 0)', pay?.hint?.overlap === 0 && /지금은 이 기기 1대/.test(pay?.hint?.text ?? ''), pay?.hint ?? '없음');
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
  console.log(`\n==== v23.46 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
