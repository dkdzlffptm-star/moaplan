/**
 * v23.37 실사용 탐색 (데모, 390×844) — 수정 전 상태를 눈으로 확인한다.
 *   · 상단 여행 칩: 환율 칩 배지 문구·높이, 환율 시트 문구, 여행 모드 스위치
 *   · 정산: 지출 환율 줄 문구
 *   · 페이월 비교표(행 잘림)
 *   · 장소 검색(해외): 썸네일 상태(사진/미니맵/카테고리/스켈레톤)
 *   · 지도 폴백 문구 중복
 *   · 비회원 공유: Day 탭·환율 칩·안내 문구
 *
 *   npm run build:demo && node scripts/v2337-walk.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2337', 'ux');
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
const newCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await newCtx();
const page = await ctx.newPage();
const shot = async (name, p = page) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const log = (...a) => console.log(...a);
const out = {};

async function guestSignIn(p = page) {
  for (let i = 0; i < 12; i += 1) {
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1600); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2600); return; }
    if (await p.getByTestId('home-new-plan').count()) return;
    await p.waitForTimeout(800);
  }
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 });
  await shot('01-home');

  // 여행 일정(오사카) 열기
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2000);
  await shot('02-plan-top');

  out.travelbar = await page.evaluate(() => {
    const box = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: el.innerText?.replace(/\n/g, ' | ') }; };
    return {
      rate: box('[data-testid="travelbar-rate"]'),
      rateBadge: box('[data-testid="travelbar-rate-source"]'),
      rateSettings: box('[data-testid="travelbar-rate-settings"]'),
      localTime: box('[data-testid="plan-local-time"]'),
      rowText: (document.querySelector('[data-testid="travelbar-row"]')?.innerText ?? '').replace(/\n/g, ' | '),
      travelSwitch: box('[data-testid="plan-travel-mode"]'),
    };
  });
  log('여행 칩', JSON.stringify(out.travelbar));

  // 여행 모드 스위치(텍스트 옆 버튼)
  out.travelSwitch = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button,[role="switch"]')].find((b) => /여행 모드/.test(b.textContent ?? '') || b.getAttribute('role') === 'switch');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), role: el.getAttribute('role'), outer: el.outerHTML.slice(0, 260) };
  });
  log('여행 모드 스위치', JSON.stringify(out.travelSwitch));

  // 지도 폴백 문구
  out.fallback = await page.evaluate(() => {
    const all = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0);
    return [...new Set(all.map((e) => e.textContent?.trim()).filter((t) => t && /기본 지도|불러오지 못|핀과 동선|핀·동선|해외는 핀/.test(t)))];
  });
  log('지도 폴백 문구', JSON.stringify(out.fallback));
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1400);
  await shot('03-plan-map');

  // 환율 시트
  if (await page.getByTestId('travelbar-rate-settings').count()) {
    await page.getByTestId('travelbar-rate-settings').click();
    await page.waitForTimeout(800);
    await shot('04-rate-sheet');
    out.rateSheet = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar-rate-note"]');
      return el ? el.innerText.replace(/\n/g, ' | ') : (document.body.innerText.match(/[^\n]*(실시간|참고 환율|기준 환율)[^\n]*/g) ?? []);
    });
    log('환율 시트 안내', JSON.stringify(out.rateSheet));
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }

  // 정산 탭 — 지출 환율 줄
  const splitTab = page.getByRole('button', { name: /N빵|정산/ }).last();
  if (await splitTab.count()) {
    await splitTab.click();
    await page.waitForTimeout(1400);
    await page.getByText(/구로몬 시장 간식/).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(500);
    await shot('05-split');
    out.split = await page.evaluate(() => (document.body.innerText.match(/[^\n]*(작성 시점 환율|지금 ¥|지금 \\$|현재 참고|기록한 날 환율)[^\n]*/g) ?? []));
    out.splitBar = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="split-action-bar"]');
      const report = [...document.querySelectorAll('button')].find((b) => /다통화 정산 리포트/.test(b.textContent ?? ''));
      const chips = report ? [...report.querySelectorAll('span')].filter((sp) => /엑셀 CSV|PDF · 인쇄|총무 공유용/.test(sp.textContent ?? '')) : [];
      const bb = bar?.getBoundingClientRect();
      const rb = report?.getBoundingClientRect();
      return {
        barTop: bb ? Math.round(bb.top) : null,
        barH: bb ? Math.round(bb.height) : null,
        reportBottom: rb ? Math.round(rb.bottom) : null,
        chipBottoms: chips.map((c) => Math.round(c.getBoundingClientRect().bottom)),
        overlap: bb && chips.length ? Math.max(...chips.map((c) => Math.round(c.getBoundingClientRect().bottom))) - Math.round(bb.top) : null,
      };
    });
    log('정산 하단 바', JSON.stringify(out.splitBar));
    log('정산 환율 줄', JSON.stringify(out.split));
    await page.getByRole('button', { name: /^일정/ }).last().click();
    await page.waitForTimeout(900);
  }

  // 장소 검색(해외) — 썸네일 상태
  const addPlace = page.getByRole('button', { name: /장소 추가|^추가$/ }).first();
  if (await addPlace.count()) {
    await addPlace.click();
    await page.waitForTimeout(900);
    const input = page.locator('input[placeholder*="장소"], input[placeholder*="검색"]').first();
    if (await input.count()) {
      await input.fill('도톤보리');
      await page.waitForTimeout(2600);
      await shot('06-search-overseas');
      out.search = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-testid="place-remote-result"], [data-testid="place-recommended-result"]')];
        return {
          rows: rows.length,
          thumbs: [...document.querySelectorAll('[data-testid="place-thumb-btn"]')].map((b) => {
            const t = b.querySelector('[data-thumb]');
            const r = t?.getBoundingClientRect();
            return { kind: t?.getAttribute('data-thumb') ?? 'none', w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), label: (t?.innerText ?? '').trim().slice(0, 12) };
          }),
        };
      });
      log('해외 검색 썸네일', JSON.stringify(out.search));
      await page.waitForTimeout(2600);
      await shot('06b-search-overseas-settled');
      out.searchSettled = await page.evaluate(() => [...document.querySelectorAll('[data-testid="place-thumb-btn"] [data-thumb]')].map((t) => ({ kind: t.getAttribute('data-thumb'), loaded: t.getAttribute('data-map-loaded'), label: (t.innerText ?? '').trim().slice(0, 8) })));
      log('해외 검색 썸네일(3초 뒤)', JSON.stringify(out.searchSettled));
      await page.keyboard.press('Escape').catch(() => undefined);
      await page.waitForTimeout(400);
    }
  }

  // 공유 링크 → 비회원 화면
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1500);
  const link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  if (link) {
    const gctx = await newCtx();
    const gp = await gctx.newPage();
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(2200);
    await shot('07-share-public', gp);
    out.share = await gp.evaluate(() => {
      const dayTabs = [...document.querySelectorAll('button')].filter((b) => /^Day \d/.test((b.textContent ?? '').trim())).map((b) => { const r = b.getBoundingClientRect(); return { text: (b.textContent ?? '').trim().slice(0, 10), w: Math.round(r.width), h: Math.round(r.height) }; });
      const rateChip = [...document.querySelectorAll('span,button')].find((s) => /=\s*[\d,.]+원/.test((s.textContent ?? '')) && (s.textContent ?? '').length < 40);
      const rr = rateChip?.getBoundingClientRect();
      return { dayTabs, rateChip: rateChip ? { text: (rateChip.textContent ?? '').trim(), h: Math.round(rr.height), tag: rateChip.tagName } : null, bodyHead: document.body.innerText.split('\n').slice(0, 12) };
    });
    log('비회원 공유', JSON.stringify(out.share));
    await gctx.close();
  }

  // 페이월
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const proBtn = page.getByRole('button', { name: /팀 패스|MOAPLAN TEAM PASS/ }).first();
  if (await proBtn.count()) {
    await proBtn.click();
    await page.waitForTimeout(1000);
    await page.getByTestId('pro-free-basis').scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(400);
    await shot('08-paywall');
    out.paywall = await page.evaluate(() => {
      const grid = [...document.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').includes('무제한'));
      const wrap = grid?.parentElement;
      if (!wrap) return null;
      const rows = [...wrap.children].map((row) => {
        const cells = [...row.children].map((c) => {
          const r = c.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height), scrollH: c.scrollHeight, clientH: c.clientHeight, text: (c.innerText ?? '').trim().slice(0, 30) };
        });
        return { rowH: Math.round(row.getBoundingClientRect().height), cells };
      });
      return { rows };
    });
    log('페이월 비교표', JSON.stringify(out.paywall));
    out.paywallFit = await page.evaluate(() => {
      const grid = [...document.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').includes('무제한'));
      const wrap = grid?.parentElement;
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      const wb = wrap?.getBoundingClientRect();
      const cb = cta?.getBoundingClientRect();
      const dlg = document.querySelector('[role="dialog"]');
      return { tableBottom: wb ? Math.round(wb.bottom) : null, ctaTop: cb ? Math.round(cb.top) : null, fitsAboveCta: wb && cb ? wb.bottom <= cb.top : null, dialogScrollTop: dlg?.scrollTop ?? null, dialogScrollH: dlg?.scrollHeight ?? null, dialogClientH: dlg?.clientHeight ?? null };
    });
    log('페이월 표/CTA', JSON.stringify(out.paywallFit));
  }
} catch (error) {
  log('WALK ERROR', error?.message ?? error);
  await shot('99-fail').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
await browser.close();
await server?.close?.();
