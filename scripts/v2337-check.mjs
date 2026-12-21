/**
 * v23.37 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기 — package.json·version.ts 와 같은 값(버전을 올려도 이 검사는 표기 모양만 본다)
 *   ② 여행 칩: 환율 칩 32px·배지 '참고' · 환율 시트 '현재 참고 환율'
 *   ③ 정산: 지출 환율 줄이 '현재 참고 …'이고 100단위 표기
 *   ④ 장소 검색(해외): 타일 전에는 카테고리 아이콘(빈 회색 상자 없음), 타일 뒤 data-map-loaded=1
 *   ⑤ 비회원 공유: Day 탭 32px · 환율이 100단위 '참고'
 *   ⑥ 페이월: 비교표 4행이 CTA 위에서 다 보인다 · 카드 혜택 중복 없음 · 베타 고지가 CTA 바로 위
 *   ⑦ 여행 모드 스위치 토스트 안내
 *   ⑧ 지도 하단 안내에 폴백 어구가 두 번 나오지 않는다
 *
 *   npm run build:demo && node scripts/v2337-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2337');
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
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); localStorage.setItem('moaplan.guestSaveNudge.v1', 'done'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await newCtx();
const page = await ctx.newPage();
const results = [];
const record = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const shot = async (name, p = page) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(320); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const box = (sel, p = page) => p.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: el.innerText?.replace(/\n/g, ' | ') ?? '' }; }).catch(() => null);

async function guestSignIn() {
  for (let i = 0; i < 12; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1600); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(800);
  }
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 });

  // ① 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(900);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const shown = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  record('① 마이 버전 표기 = package.json', /^0\.8\.\d+ \(v23\.\d+\)$/.test(shown) && shown.startsWith(`${pkgVersion} (`), `${shown} · package ${pkgVersion}`);
  await shot('c01-mypage');

  // ② 여행 칩 (오사카)
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);
  const rate = await box('[data-testid="travelbar-rate"]');
  const badge = await box('[data-testid="travelbar-rate-source"]');
  record('② 환율 칩 32px · 배지 참고', Boolean(rate && badge) && rate.h >= 32 && badge.text.trim() === '참고', `칩 ${rate?.h}px · 배지 "${badge?.text.trim()}" · ${rate?.text}`);
  await shot('c02-travel-chips');

  await page.getByTestId('travelbar-rate-settings').click();
  await page.waitForTimeout(700);
  const note = (await page.getByTestId('travelbar-rate-note').innerText().catch(() => '')).replace(/\n/g, ' | ');
  record('② 환율 시트 안내가 참고 환율', note.includes('현재 참고 환율이에요'), note.slice(0, 60));
  await shot('c03-rate-sheet');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(500);

  // ③ 정산 지출 환율 줄
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1300);
  const fxNow = await page.getByTestId('expense-fx-now').first().innerText().catch(() => '');
  const fxSnap = await page.getByTestId('expense-fx').first().innerText().catch(() => '');
  record('③ 지출 환율 줄 = 현재 참고 · 100단위', /현재 참고/.test(fxNow) && /100/.test(fxNow) && /100/.test(fxSnap), `${fxSnap.replace(/\n/g, ' ')} / ${fxNow.replace(/\n/g, ' ')}`);
  await shot('c04-split-fx');
  await page.getByRole('button', { name: /^일정/ }).last().click();
  await page.waitForTimeout(800);

  // ④ 검색 썸네일
  const addPlace = page.getByRole('button', { name: /장소 추가|^추가$/ }).first();
  if (await addPlace.count()) {
    await addPlace.click();
    await page.waitForTimeout(800);
    const input = page.locator('input[placeholder*="장소"], input[placeholder*="검색"]').first();
    await input.fill('도톤보리');
    await page.waitForTimeout(2200);
    const mid = await page.evaluate(() => [...document.querySelectorAll('[data-testid="place-thumb-btn"] [data-thumb]')].map((t) => ({ kind: t.getAttribute('data-thumb'), loaded: t.getAttribute('data-map-loaded'), icon: (t.innerText ?? '').trim().split('\n')[0] })));
    const loadingWithIcon = mid.filter((t) => t.kind === 'minimap' && t.loaded === '0');
    record('④ 타일 전 썸네일이 아이콘(빈 상자 없음)', loadingWithIcon.every((t) => t.icon.length > 0), `미로드 ${loadingWithIcon.length}개 아이콘 ${JSON.stringify(loadingWithIcon.map((t) => t.icon))}`);
    await shot('c05-search-thumbs');
    await page.waitForTimeout(2600);
    const settled = await page.evaluate(() => [...document.querySelectorAll('[data-testid="place-thumb-btn"] [data-thumb]')].map((t) => t.getAttribute('data-thumb') + ':' + (t.getAttribute('data-map-loaded') ?? '-')));
    record('④ 타일이 오면 지도 미리보기', settled.some((s) => s.startsWith('minimap:1')) || settled.every((s) => !s.includes('minimap')), settled.join(' '));
    await shot('c05b-search-settled');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400);
  } else record('④ 타일 전 썸네일이 아이콘(빈 상자 없음)', false, '장소 추가 버튼 없음');

  // ⑥-2 여행 모드 스위치 히트영역이 이웃과 겹치지 않는지(제미나이 지적)
  const swHit = await page.evaluate(() => {
    const sw = document.querySelector('[role="switch"]');
    if (!sw) return null;
    const r = sw.getBoundingClientRect();
    const title = [...document.querySelectorAll('h1,h2')][0]?.getBoundingClientRect();
    const cx = Math.round(r.left + r.width / 2);
    const at = (y) => document.elementFromPoint(cx, y)?.closest('[role="switch"]') ? 'switch' : (document.elementFromPoint(cx, y)?.tagName ?? 'none');
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom),
      expandedTop: Math.round(r.top - 6), expandedBottom: Math.round(r.bottom + 6),
      hitAbove: at(r.top - 4), hitBelow: at(r.bottom + 4), titleBottom: title ? Math.round(title.bottom) : null,
    };
  });
  record(
    '⑥-2 스위치 히트영역이 위아래 4px 더 넓고 제목과 겹치지 않는다',
    Boolean(swHit) && swHit.expandedTop > (swHit.titleBottom ?? 0) && swHit.hitAbove === 'switch' && swHit.hitBelow === 'switch',
    JSON.stringify(swHit),
  );

  // ⑧ 지도 하단 안내 중복
  const mapNotes = await page.evaluate(() => {
    const note = document.querySelector('[data-testid="map-note"]')?.innerText ?? '';
    return { note: note.replace(/\n/g, ' | '), fallbackCount: (note.match(/기본 지도/g) ?? []).length };
  });
  record('⑧ 지도 하단 안내에 폴백 어구 반복 없음', mapNotes.fallbackCount <= 1, `'기본 지도' ${mapNotes.fallbackCount}회 · ${mapNotes.note.slice(0, 90)}`);
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(800);
  await shot('c06-map-note');

  // ⑤ 비회원 공유
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1400);
  const link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  if (link) {
    const gctx = await newCtx();
    const gp = await gctx.newPage();
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(1800);
    const share = await gp.evaluate(() => {
      const tabs = [...document.querySelectorAll('button')].filter((b) => /^Day \d/.test((b.textContent ?? '').trim())).map((b) => Math.round(b.getBoundingClientRect().height));
      const cur = document.querySelector('[data-testid="share-currency"]')?.textContent?.trim() ?? '';
      return { tabs, currency: cur };
    });
    record('⑤ 비회원 Day 탭 32px', share.tabs.length > 0 && share.tabs.every((h) => h >= 32), `${share.tabs.join('/')}px`);
    record('⑤ 비회원 환율 100단위 참고', /100/.test(share.currency) && /참고/.test(share.currency), share.currency);
    await shot('c07-share-public', gp);
    await gctx.close();
  } else record('⑤ 비회원 Day 탭 32px', false, '공유 링크 없음');

  // ⑥ 페이월
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(900);
  /* v23.47 ② — 비교표는 기본 접힘. 표 배치를 보는 이 검사는 먼저 펼친다(계약 갱신). */
  const cmpSummary = page.getByTestId('pro-compare-summary');
  if (await cmpSummary.count()) {
    await cmpSummary.click().catch(() => undefined);
    await page.waitForTimeout(500);
  }
  const pay = await page.evaluate(() => {
    const dlg0 = document.querySelector('[role="dialog"]');
    if (dlg0) dlg0.scrollTop = dlg0.scrollHeight;
    const grid = [...document.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').includes('무제한'));
    const wrap = grid?.parentElement;
    const rows = wrap ? [...wrap.children].filter((c) => (c.className ?? '').includes('grid-cols-')).length : 0;
    const cta = document.querySelector('[data-testid="pro-trial-start"]');
    const note = document.querySelector('[data-testid="pro-beta-note"]');
    const option = document.querySelector('[data-testid="pro-option-team"]');
    const dlg = document.querySelector('[role="dialog"]');
    return {
      rows,
      tableBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
      unlocksBottom: (() => { const u = document.querySelector('[data-testid="pro-pass-unlocks"]'); return u ? Math.round(u.getBoundingClientRect().bottom) : null; })(),
      ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
      ctaBottom: cta ? Math.round(cta.getBoundingClientRect().bottom) : null,
      noteTop: note ? Math.round(note.getBoundingClientRect().top) : null,
      noteBottom: note ? Math.round(note.getBoundingClientRect().bottom) : null,
      optionBottom: option ? Math.round(option.getBoundingClientRect().bottom) : null,
      hasFeatureList: Boolean(option?.querySelector('ul')),
      scrollTop: dlg?.scrollTop ?? null,
    };
  });
  /* v23.84 ④ — 접힌 비교표는 2열 경계 격자로 통합 — 격자 아래끝이 CTA 위에 있는지 본다. */
  record(
    '⑥ 경계 격자(패스에서 열려요)가 CTA 위에서 전부 보인다(끝까지 스크롤)',
    pay.unlocksBottom !== null && pay.ctaTop !== null && pay.unlocksBottom <= pay.ctaTop,
    `격자 아래 ${pay.unlocksBottom} < CTA ${pay.ctaTop} · scrollTop ${pay.scrollTop}`,
  );
  /* v23.62 계약 갱신 — v23.62 ② 에서 '자동 결제 오해'를 없애려고 고지(칩+한 줄)를 CTA **아래**로
     내렸다(pro-cta-note-row). 이 검사는 그때 같이 갱신되지 않아 실제 화면과 어긋나 있었다
     (v23.62 빌드에서도 같은 값으로 실패 — 이번 회차에 사실에 맞춘다). 계약의 뜻은 그대로다:
     카드 안에 혜택 목록을 되풀이하지 않고, 고지가 CTA에 붙어 한 덩어리로 읽힌다. */
  record(
    '⑥ 카드 혜택 중복 없음 · 베타 고지가 CTA 바로 아래',
    !pay.hasFeatureList && pay.noteTop !== null && pay.ctaBottom !== null && pay.noteTop >= pay.ctaBottom - 2 && pay.noteBottom - pay.ctaBottom <= 88,
    `혜택목록 ${pay.hasFeatureList} · CTA ${pay.ctaTop}~${pay.ctaBottom} · 고지 ${pay.noteTop}~${pay.noteBottom}`,
  );
  await shot('c08-paywall');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(400);

  // ⑦ 여행 모드 토스트
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  const sw = page.locator('[role="switch"]').first();
  await sw.click();
  await page.waitForTimeout(600);
  const toastText = await page.evaluate(() => document.body.innerText);
  record('⑦ 여행 모드 스위치 안내', /여행 모드 (켬|끔)/.test(toastText), (toastText.match(/여행 모드 [^\n]*/) ?? ['(없음)'])[0].slice(0, 60));
  await shot('c09-travel-mode-toast');
  await sw.click().catch(() => undefined);
  await page.waitForTimeout(600);
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 300));
  await shot('c99-fail').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.37 화면 ${results.length - failed}/${results.length} ====`);
await browser.close();
if (server) await server.close();
process.exit(failed ? 1 : 0);
