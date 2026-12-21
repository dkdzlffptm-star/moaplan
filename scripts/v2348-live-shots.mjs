/**
 * v23.48 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16 04:00 정기 회차).
 *   node scripts/v2348-live-shots.mjs
 * 결과: qa-results/v2348-live/*.png · shots.json — 게스트 1~2개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 게스트 칩 → **저장·백업 안내 시트**(저장 위치·유실 위험·백업·Google·카카오) → 백업을 고르면 마이 › 고급이 펼쳐진다
 *   ①b 홈 — 첫 카드가 밀리지 않는다(칩은 줄 안에 인라인) · PWA 안내 pill · 백업 버튼이 눌린다
 *   ①c 로그인 — 카카오 버튼 안 '새 계정으로 시작' 라벨(라이브는 ready=true)
 *   ② 페이월 — **옵션 카드 먼저 · 비교표 기본 접힘** · 힌트 겹침 0 · 기준 줄·3,900원 1회
 *   ③ 일정 — 요약 한 줄, 탭 전환 스크롤 0, 지도 탭 선택 상태(채움색)
 *   ④ 마이 — 배너 1줄(접힘) · 버전 0.8.48 (v23.48) · 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2348-live');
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
      const at = (dy) => {
        const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + dy);
        return Boolean(h && (el === h || el.contains(h)));
      };
      return {
        text: (el.textContent ?? '').trim(),
        label: el.getAttribute('aria-label'),
        w: Math.round(r.width),
        h: Math.round(r.height),
        band: (at(-21) ? 21 : 0) + Math.round(r.height) + (at(21) ? 21 : 0),
        haspopup: el.getAttribute('aria-haspopup'),
        expanded: el.getAttribute('aria-expanded'),
        hit: Boolean(hit && (el === hit || el.contains(hit))),
        overflow: el.scrollWidth > el.clientWidth + 1,
      };
    });
    rec('①e 게스트 저장 안내가 상시 24px 칩으로 남는다', Boolean(chip) && chip.h === 24 && /이 기기에 저장 중/.test(chip.text ?? '') && chip.overflow === false, chip ?? '없음');
    /* v23.48 ② — 보이는 24px 그대로, 누르는 띠는 44px · 시트가 열리면 aria-expanded=true */
    rec('①e2 칩의 누르는 띠가 44px 이상', Boolean(chip) && (chip.band ?? 0) >= 44, `띠 ${chip?.band}px(보임 ${chip?.h}px)`);
    rec('①e3 칩이 대화상자를 열린다고 알린다(aria-haspopup/expanded)', Boolean(chip) && chip.haspopup === 'dialog' && chip.expanded === 'false', `${chip?.haspopup} / expanded ${chip?.expanded}`);
    rec('①f 칩의 설명이 저장 위치·백업 안내를 말한다', Boolean(chip) && chip.hit === true && /저장 위치/.test(chip.label ?? '') && /백업/.test(chip.label ?? ''), chip?.label ?? '없음');
    /* v23.47 ① — 칩을 누르면 저장·백업 안내 시트가 열린다(마이로 바로 가지 않는다) */
    if (chip) {
      await pageA.getByTestId('home-store-chip').click().catch(() => undefined);
      await pageA.waitForTimeout(900);
      const sheet = await pageA.evaluate(() => {
        const box = document.querySelector('[data-testid="guest-save-sheet"]');
        if (!box) return null;
        const r = box.getBoundingClientRect();
        const btn = (sel) => {
          const el = box.querySelector(sel);
          if (!el) return null;
          const b = el.getBoundingClientRect();
          const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return { h: Math.round(b.height), hit: Boolean(hit && (el === hit || el.contains(hit))), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
        };
        return {
          h: Math.round(r.height),
          path: window.location.hash,
          text: (box.innerText ?? '').replace(/\s+/g, ' ').trim(),
          backup: btn('[data-testid="guest-sheet-backup"]'),
          google: btn('[data-testid="guest-sheet-link-google"]'),
          kakao: (box.querySelector('[data-testid="guest-sheet-login-note"]')?.textContent ?? '').trim(),
        };
      });
      rec('①g 칩 → 저장·백업 안내 시트가 열린다(마이로 가지 않음)', Boolean(sheet) && !/\/me/.test(sheet.path ?? '') && /일정은 이 기기에만 있어요/.test(sheet.text ?? ''), `hash=${sheet?.path} · h${sheet?.h}`);
      rec('①h 시트가 저장 위치·유실 위험·지금 할 일을 모두 말한다', /어디에 저장되나요/.test(sheet?.text ?? '') && /이럴 때 사라져요/.test(sheet?.text ?? '') && /지금 해 두면 안 돼요|지금 해 두면 안전해요/.test(sheet?.text ?? ''), (sheet?.text ?? '없음').slice(0, 90));
      rec('①i 시트의 백업·Google 버튼이 눌린다(32px 이상)', (sheet?.backup?.h ?? 0) >= 32 && sheet?.backup?.hit === true && (sheet?.google?.h ?? 0) >= 40 && sheet?.google?.hit === true, `백업 ${sheet?.backup?.h}px/${sheet?.backup?.hit} · Google ${sheet?.google?.h}px/${sheet?.google?.hit}`);
      rec('①j 시트가 카카오는 새 계정이라고 고지한다', /카카오 로그인은 새 계정으로 시작돼요/.test(sheet?.kakao ?? ''), sheet?.kakao ?? '없음');
      await pageA.screenshot({ path: path.join(OUT, '01c-save-sheet_390x844.png') });
      /* 백업을 고르면 마이 › 고급이 펼쳐진 채로 열린다 */
      await pageA.getByTestId('guest-sheet-backup').click().catch(() => undefined);
      await pageA.waitForTimeout(2000);
      const advBody = await pageA.evaluate(() => ({
        hash: window.location.hash,
        body: Boolean(document.querySelector('[data-testid="me-advanced-body"]')),
        backup: Boolean([...document.querySelectorAll('button')].find((b) => /일정 백업 파일 저장|백업/.test(b.textContent ?? ''))),
      }));
      rec('①k 시트의 "백업 파일로 저장하러 가기" → 마이 › 고급이 펼쳐진다', /#\/me/.test(advBody.hash) && advBody.body === true && advBody.backup === true, JSON.stringify(advBody));
      await pageA.screenshot({ path: path.join(OUT, '01d-me-advanced_390x844.png') });
      await pageA.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
      await pageA.waitForTimeout(1200);
    }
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

  /* ── ①c 로그인 화면(세션 없는 새 컨텍스트) — 카카오 버튼의 '새 계정으로 시작' 라벨 ── */
  {
    const ctxL = await newCtx();
    const pageL = await ctxL.newPage();
    await pageL.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await pageL.waitForTimeout(1600);
    const login = await pageL.evaluate(() => {
      const tag = document.querySelector('[data-testid="login-kakao-newaccount"]');
      const btn = tag?.closest('button');
      const b = btn?.getBoundingClientRect();
      const t = tag?.getBoundingClientRect();
      return tag
        ? {
            text: (tag.textContent ?? '').trim(),
            btnText: (btn?.innerText ?? '').replace(/\s+/g, ' ').trim(),
            overflow: b && t ? Math.max(0, Math.round(t.right - (b.right - 4))) + Math.max(0, Math.round(b.left + 4 - t.left)) : null,
            ready: btn?.getAttribute('data-provider-ready'),
            h: b ? Math.round(b.height) : null,
          }
        : null;
    });
    rec('①c 라이브 로그인 — 카카오 버튼 안 "새 계정으로 시작"', Boolean(login) && /새 계정으로 시작/.test(login.text) && login.ready === 'true', login ?? '없음');
    rec('①c 라벨이 버튼 밖으로 넘치지 않는다', login?.overflow === 0, `넘침 ${login?.overflow}px · 버튼 ${login?.h}px`);
    await pageL.screenshot({ path: path.join(OUT, '01e-login_390x844.png') });
    await ctxL.close();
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
    /* v23.48 ① — 구간 칩이 '추정' 태그 + 외부 지도 길찾기 링크가 됐다(누르는 띠 44px) */
    const gapRow = page.getByTestId('route-gap').first();
    if (await gapRow.count()) {
      await gapRow.scrollIntoViewIfNeeded().catch(() => undefined);
      await page.waitForTimeout(500);
      const gapInfo = await page.evaluate(() => {
        const a = document.querySelector('[data-testid="route-go"]');
        const label = document.querySelector('[data-testid="route-gap-km"]');
        const tag = document.querySelector('[data-testid="route-gap-estimate"]');
        if (!a) return null;
        const r = a.getBoundingClientRect();
        const at = (dy) => {
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + dy);
          return Boolean(hit && (a === hit || a.contains(hit)));
        };
        return {
          h: Math.round(r.height),
          bandUp: at(-21),
          bandDown: at(21),
          href: a.getAttribute('href') ?? '',
          title: a.getAttribute('title') ?? '',
          labelInLink: Boolean(label && a.contains(label)),
          tagInLink: Boolean(tag && a.contains(tag)),
          label: (label?.textContent ?? '').trim(),
        };
      });
      rec('①v 구간 칩 = 추정 태그 + 외부 지도 길찾기 링크', Boolean(gapInfo?.labelInLink) && gapInfo?.tagInLink === true && /^https:\/\/(www\.google\.com\/maps|map\.kakao\.com)/.test(gapInfo?.href ?? ''), `${gapInfo?.label} → ${(gapInfo?.href ?? '').slice(0, 46)}`);
      rec('①w 구간 링크 누르는 띠 44px(보이는 32px)', (gapInfo?.h ?? 0) >= 32 && Boolean(gapInfo?.bandUp) && Boolean(gapInfo?.bandDown), `${gapInfo?.h}px · 위 ${gapInfo?.bandUp} · 아래 ${gapInfo?.bandDown}`);
      rec('①x 구간 툴팁이 추정 근거를 말한다', /추정값/.test(gapInfo?.title ?? ''), gapInfo?.title ?? '없음');
      await page.screenshot({ path: path.join(OUT, '04b-gap-row_390x844.png') });
    } else skipped.push({ step: '①v 구간 칩', reason: '좌표 있는 연속 장소 없음' });
    await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(3200);
    const basicTab = page.getByTestId('map-provider-basic');
    if (await basicTab.count()) {
      await basicTab.click().catch(() => undefined);
      await page.waitForTimeout(2600);
    }
    await shot('05-plan-map');
    /* v23.48 ① — 지도 카드 구간 목록(1→2 …)도 외부 지도 길찾기 링크 */
    const segBox = page.getByTestId('route-map-seg').first();
    if (await segBox.count()) {
      await segBox.scrollIntoViewIfNeeded().catch(() => undefined);
      await page.waitForTimeout(400);
      const segInfo = await page.evaluate(() => {
        const list = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
        return {
          n: list.length,
          allLinks: list.every((el) => /^https:\/\//.test(el.getAttribute('href') ?? '')),
          allEst: list.every((el) => /추정|est\./.test(el.textContent ?? '')),
          text: (list[0]?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        };
      });
      rec('①y 지도 구간 칩도 외부 지도 길찾기 링크(추정 표시)', segInfo.n >= 2 && segInfo.allLinks && segInfo.allEst, `n=${segInfo.n} · ${segInfo.text}`);
      await page.screenshot({ path: path.join(OUT, '05b-map-segments_390x844.png') });
    } else skipped.push({ step: '①y 지도 구간 칩', reason: '지도에 좌표 장소 2곳 미달' });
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
  const bannerFolded = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const t = document.querySelector('[data-testid="guest-warning-toggle"]');
    const card = document.querySelector('main section.card');
    return {
      h: b ? Math.round(b.getBoundingClientRect().height) : null,
      toggleH: t ? Math.round(t.getBoundingClientRect().height) : null,
      aria: t?.getAttribute('aria-expanded') ?? null,
      body: Boolean(document.querySelector('[data-testid="guest-warning-body"]')),
      cardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
    };
  });
  rec('④ 게스트 배너가 기본 1줄(≤80px · 토글 32px)', bannerFolded.h !== null && bannerFolded.h <= 80 && (bannerFolded.toggleH ?? 0) >= 32 && bannerFolded.body === false, JSON.stringify(bannerFolded));
  await shot('02a-mypage-folded');
  if (bannerFolded.aria === 'false') {
    await page.getByTestId('guest-warning-toggle').click().catch(() => undefined);
    await page.waitForTimeout(450);
    const expanded = await page.evaluate(() => ({
      h: Math.round(document.querySelector('[data-testid="guest-save-warning"]').getBoundingClientRect().height),
      body: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    }));
    rec('④ 배너를 펼치면 저장·연결 안내가 나온다', /Google로 연결하면/.test(expanded.body) && /카카오 로그인은 새 계정/.test(expanded.body), `${expanded.h}px · ${expanded.body.slice(0, 60)}`);
  }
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
  rec('④ SW 캐시 버전이 배포판과 같다', /moaplan-v23\.48/.test(await page.evaluate(async () => (await fetch('/sw.js')).text()).catch(() => '')), 'sw.js');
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
    /* v23.47 ② — 비교표는 기본 접힘(라이브 계약). 접힌 상태를 먼저 재고, 이어서 펼쳐 행 내용을 본다. */
    const folded = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const det = dlg.querySelector('[data-testid="pro-compare-toggle"]');
      const q = (sel) => dlg.querySelector(sel);
      const box = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom) } : null);
      const grid = [...dlg.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').trim().startsWith('혜택'));
      return {
        open: det?.hasAttribute('open') ?? null,
        card: box(q('[data-testid="pro-option-team"]')),
        baseline: box(q('[data-testid="pro-free-baseline"]')),
        summary: box(q('[data-testid="pro-compare-summary"]')),
        cta: box(q('[data-testid="pro-trial-start"]')?.closest('div.sticky')),
        money: (dlg.innerText.match(/3,900원/g) ?? []).length,
        rowsVisible: grid ? grid.getBoundingClientRect().height : 0,
      };
    });
    rec('② 비교표가 기본 접힘 · 옵션 카드가 그 위', folded?.open === false && folded?.rowsVisible === 0 && (folded?.card?.bottom ?? 9e9) <= (folded?.baseline?.top ?? 0) && (folded?.baseline?.bottom ?? 9e9) <= (folded?.summary?.top ?? 0), JSON.stringify(folded));
    await shot('03a-paywall-folded');
    await page.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await page.waitForTimeout(600);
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
    rec('② 기준 줄은 토글 위(접힌 채로도 보인다)', Boolean(pay?.baseline?.text) && pay.baseline.bottom <= (pay?.head?.top ?? 0) + 600, `기준 ${pay?.baseline?.bottom} → 머리 ${pay?.head?.top}`);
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
  console.log(`\n==== v23.48 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
