/**
 * v23.43 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-15 17:00 정기 회차).
 *   node scripts/v2342-live-shots.mjs
 * 결과: qa-results/v2343-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ① 홈 안내 배너가 한 줄이고 문구가 잘리지 않는다(게스트 저장 안내) · 첫 카드 y
 *          ② 공유 시트 첫 블록이 '링크로 초대' + 저장 안내 한 줄 · 카톡 요약 12.5px
 *          ③ 지도 번호 핀 간격(상자 겹침 0) · +/− 와 저작권 표기 사이 여백
 *          ④ 마이 버전 = package.json · 페이월 대비 · pageerror 0 · 게스트 204
 *          ⑤ 홈 저장 안내 분담(상단 저장 위치·하단 백업 버튼) · 첫 문장 협업 가치 · 페이월 CTA 한 뜻
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2343-live');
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
const rec = (step, ok, detail) => { results.push({ step, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`); };
const errors = [];

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`); });
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) }); console.log('shot', name); };
const readToken = () => page.evaluate(() => {
  for (const key of Object.keys(localStorage)) {
    if (!key.includes('auth-token')) continue;
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? '{}');
      const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
      if (found) return found;
    } catch { /* ignore */ }
  }
  return null;
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1600); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
  // 화면이 '정착'한 뒤 찍는다(스켈레톤·토스트 방지).
  await page.waitForFunction(
    () => Boolean(document.querySelector('[data-testid="home-empty"]')) || document.body.innerText.includes('항목'),
    { timeout: 20000 },
  ).catch(() => undefined);
  await page.waitForFunction(() => !document.body.innerText.includes('둘러보기 모드로 시작합니다'), { timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(600);

  /* ① 홈 배너 */
  const home = await page.evaluate(() => {
    const guide = document.querySelector('[data-testid="start-guide"]');
    const note = document.querySelector('[data-testid="home-store-note"]');
    const pwa = document.querySelector('[data-testid="home-pwa-hint"]');
    const card = document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"]');
    const r = (el) => (el ? el.getBoundingClientRect() : null);
    const g = r(guide);
    const n = r(note);
    const pw = r(pwa);
    const closeBtn = guide ? [...guide.querySelectorAll('button')].pop() : null;
    const cb = r(closeBtn);
    return {
      guideH: g ? Math.round(g.height) : null,
      note: note ? (note.textContent ?? '').trim() : null,
      noteLines: n ? Math.round(n.height) : null,
      truncated: note ? note.scrollWidth > note.clientWidth + 1 : null,
      pwa: pw ? { w: Math.round(pw.width), h: Math.round(pw.height) } : null,
      pwaCloseGap: pw && cb ? Math.round(cb.left - pw.right) : null,
      firstCardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
      greeting: document.querySelector('main h1')?.textContent?.trim() ?? null,
      footerText: (document.querySelector('[data-testid="home-store-footer"]')?.textContent ?? '').trim(),
      footerTag: document.querySelector('[data-testid="home-store-footer"]')?.tagName ?? null,
    };
  });
  rec('① 홈 안내 배너 한 줄(52px 이하)', home.guideH !== null && home.guideH <= 52, `${home.guideH}px`);
  rec('① 게스트 저장 안내 문구가 잘리지 않는다', home.truncated === false, `"${home.note}" · 문단 ${home.noteLines}px · 잘림 ${home.truncated}`);
  rec('① PWA 힌트 32px 아이콘', Boolean(home.pwa) && home.pwa.w === 32 && home.pwa.h === 32, home.pwa ?? '없음');
  rec('① PWA 아이콘과 닫기 X 사이 8px 이상', home.pwaCloseGap !== null && home.pwaCloseGap >= 8, `${home.pwaCloseGap}px`);
  rec('① 첫 카드 위치', home.firstCardTop !== null && home.firstCardTop <= 300, `y${home.firstCardTop}`);
  rec('① 첫 문장이 협업 가치', /링크/.test(home.greeting ?? '') && /함께 짜는/.test(home.greeting ?? ''), home.greeting ?? '없음');
  rec('① 하단이 백업 행동 버튼 한 줄', home.footerTag === 'BUTTON' && /백업/.test(home.footerText), `${home.footerTag} "${home.footerText}"`);
  await shot('01-home');

  /* ② 공유 시트 — 카드 초대 버튼으로 연다 */
  await page.getByTestId('plan-share-quick').first().click();
  await page.waitForTimeout(2400);
  const share = await page.evaluate(() => {
    const top = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().top) : null; };
    const pre = document.querySelector('[data-testid="summary-preview"]');
    const note = document.querySelector('[data-testid="share-store-note"]');
    return {
      linkTop: top('[data-testid="share-link-panel"]'),
      nativeTop: top('[data-testid="share-native"]'),
      handleTop: top('[data-testid="share-handle-invite"]'),
      searchTop: top('[data-testid="invite-search"]'),
      storeNote: note ? (note.textContent ?? '').trim().slice(0, 60) : null,
      summaryFs: pre ? getComputedStyle(pre).fontSize : null,
    };
  });
  rec('② 공유 시트 첫 블록이 링크 초대', share.linkTop !== null && share.nativeTop < share.searchTop && share.linkTop < share.handleTop, `링크 ${share.linkTop} · 카톡 ${share.nativeTop} · 닉네임 ${share.handleTop}`);
  rec('② 공유 시트 저장 안내 한 줄', Boolean(share.storeNote) && /저장/.test(share.storeNote), share.storeNote ?? '없음');
  rec('② 카톡 요약 12.5px', share.summaryFs === '12.5px', String(share.summaryFs));
  await shot('08-share');

  /* ③ 일정 · 지도 */
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(2400);
  rec('③ 첫 화면 타임라인', home.firstCardTop !== null, '일정 상단');
  await shot('04-plan-top');
  await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(3200);
  /* v23.43: 번호 핀(.mp-pin)은 기본 지도 표면 — 구글맵으로 떠 있으면 전환해서 잰다. */
  const basicTabLive = page.getByTestId('map-provider-basic');
  if (await basicTabLive.count()) { await basicTabLive.click().catch(() => undefined); await page.waitForTimeout(2800); }
  const map = await page.evaluate(() => {
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
      const r = el.getBoundingClientRect();
      const wrap = el.parentElement.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, wrapW: Math.round(wrap.width) };
    });
    let min = null;
    let overlap = 0;
    for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
      const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
      min = min === null ? d : Math.min(min, d);
      if (d < pins[i].wrapW) overlap += 1;
    }
    const zoom = document.querySelector('.leaflet-control-zoom');
    const attr = document.querySelector('.leaflet-control-attribution');
    const zr = zoom ? zoom.getBoundingClientRect() : null;
    const ar = attr ? attr.getBoundingClientRect() : null;
    return {
      pins: pins.length,
      minGap: min === null ? null : Math.round(min * 10) / 10,
      overlap,
      tiles: document.querySelectorAll('img.leaflet-tile').length,
      gapZoomAttr: zr && ar ? Math.round(ar.top - zr.bottom) : null,
    };
  });
  if (map.pins >= 2) rec('③ 핀 상자 겹침 0(최소 간격 36px)', map.minGap >= 36 && map.overlap === 0, `최소 ${map.minGap}px · 겹친 짝 ${map.overlap} · ${map.pins}개 · 타일 ${map.tiles}`);
  else skipped.push({ step: '③ 지도 핀 간격', reason: `핀 ${map.pins}개(좌표 없음)` });
  if (map.gapZoomAttr !== null) rec('③ +/− 와 저작권 표기 16px 이상', map.gapZoomAttr >= 16, `${map.gapZoomAttr}px`);
  else skipped.push({ step: '③ 지도 컨트롤 여백', reason: '컨트롤(기본 지도 아닌 제공자) 없음' });
  await shot('05-plan-map');

  /* ⑤ N빵 정산 — 외부 평가 6장 구성(⑥ 정산) */
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(2200);
  const split = await page.evaluate(() => ({
    chips: document.querySelectorAll('[data-testid="split-member-chip"]').length,
    text: document.body.innerText.includes('정산'),
  }));
  rec('⑤ 정산 화면', split.text, `참여자 칩 ${split.chips}개`);
  await shot('06-split');

  /* ④ 마이 · 페이월 */
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.scrollIntoViewIfNeeded().catch(() => undefined); await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  const version = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  rec('④ 마이 버전 = package.json', version === `${pkgVersion} (v23.${pkgVersion.split('.')[2]})`, version);
  await page.evaluate(() => { for (const el of document.querySelectorAll('main, [class*="overflow-y-auto"], div')) { if (el.scrollHeight > el.clientHeight + 40) el.scrollTop = 0; } window.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  await shot('02-mypage');

  const proBtn = page.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
  if (await proBtn.count()) {
    await proBtn.click().catch(() => undefined);
    await page.waitForTimeout(1600);
    const pay = await page.evaluate(() => {
      const parse = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
      const lum = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
      const dlg = document.querySelector('[role="dialog"]') ?? document.body;
      const nodes = [...dlg.querySelectorAll('span,p')].filter((el) => el.children.length === 0 && (el.textContent ?? '').trim().length > 1);
      const low = [];
      nodes.forEach((el) => {
        const cs = getComputedStyle(el);
        const fs = parseFloat(cs.fontSize);
        if (fs >= 18) return;
        let bgEl = el;
        let bg = 'rgba(0, 0, 0, 0)';
        while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
        const fg = parse(cs.color);
        const b = parse(bg);
        if (fg.length !== 3 || b.length !== 3) return;
        const a = 0.2126 * lum(fg[0]) + 0.7152 * lum(fg[1]) + 0.0722 * lum(fg[2]);
        const bb = 0.2126 * lum(b[0]) + 0.7152 * lum(b[1]) + 0.0722 * lum(b[2]);
        const ratio = Math.round(((Math.max(a, bb) + 0.05) / (Math.min(a, bb) + 0.05)) * 100) / 100;
        if (ratio < 4.5) low.push({ text: (el.textContent ?? '').trim().slice(0, 16), fs, ratio });
      });
      return { nodes: nodes.length, low: low.slice(0, 5) };
    });
    rec('④ 페이월 글자 대비 4.5:1 이상', pay.low.length === 0, `낮은 글자 ${pay.low.map((l) => `${l.text} ${l.ratio}`).join(', ') || '없음'} · ${pay.nodes}개`);
    const ctaText = await page.evaluate(() => (document.querySelector('[data-testid="pro-trial-start"]')?.textContent ?? '').trim().replace(/\s+/g, ' '));
    rec('⑤ 페이월 CTA 한 뜻(베타 무료 체험 30일)', /(베타 무료 체험 30일 켜기|베타 기간 무료로 써 보기|결제 없이 30일 무료 체험 켜기)/.test(ctaText), ctaText);
    await shot('03-paywall');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  } else skipped.push({ step: '④ 페이월', reason: '페이월 버튼 없음' });

  /* ⑤ 보관함 */
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  await shot('07-stash');

  const cleanErrors = errors.filter((e) => !/net::ERR_ABORTED|open\.er-api|photon\.komoot|nominatim|Maps Demo Key limit reached/.test(e));
  rec('⑥ pageerror·콘솔 오류 0', cleanErrors.length === 0, cleanErrors.slice(0, 3));
} catch (error) {
  rec('예외', false, String(error).slice(0, 300));
  await shot('99-fail').catch(() => undefined);
} finally {
  const token = await readToken().catch(() => null);
  let del = 'not attempted';
  try {
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
      del = `${res.status}`;
    }
  } catch (error) { del = String(error).slice(0, 120); }
  rec('⑦ 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, skipped, errors }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.43 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
