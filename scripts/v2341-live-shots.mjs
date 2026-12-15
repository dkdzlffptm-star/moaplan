/**
 * v23.41 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-15 04:00 정기 테스트 4라운드 3차).
 *   node scripts/v2341-live-shots.mjs
 * 결과: qa-results/v2341-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: 홈(첫 진입 토스트가 FAB 를 가리지 않는다) · 마이 버전 0.8.41 + 실서버 게스트 배너 CTA
 *          페이월(보이는 '베타' 문장 3곳·CTA 라벨) · 일정 타임라인 · Day 동선 지도
 *          정산 참여자 칩 줄 · 보관함 · pageerror/콘솔 오류 0 · 게스트 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2341-live');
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
const hitTest = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cx = r.left + Math.min(20, r.width / 2);
  const hit = (dy) => { const t = document.elementFromPoint(cx, r.top + dy); return t === el || el.contains(t); };
  return { h: Math.round(r.height), up: hit(-7), down: hit(r.height + 7) };
}, sel);

let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  /* v23.41 ① 첫 진입 토스트 vs FAB — 토스트가 **보이는 동안** 잰다(홈이 뜨기를 기다리면 이미 사라진 뒤다) */
  {
    const enterBtn = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enterBtn.count()) await enterBtn.click().catch(() => undefined);
    let best = null;
    for (let i = 0; i < 26; i += 1) {
      const m = await page.evaluate(() => {
        const t = document.querySelector('[role="status"]');
        const f = document.querySelector('[data-testid="home-new-plan"]');
        if (!t || !f) return null;
        const a = t.getBoundingClientRect();
        const b = f.getBoundingClientRect();
        if (a.height < 4) return null;
        const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        return { area: Math.round(w * h), toastBottom: Math.round(window.innerHeight - a.bottom), fabTop: Math.round(window.innerHeight - b.top), text: (t.textContent ?? '').trim().slice(0, 40) };
      }).catch(() => null);
      if (m && (!best || m.area > best.area)) best = m;
      if (await page.getByTestId('profile-save').count()) await page.getByTestId('profile-save').click().catch(() => undefined);
      await page.waitForTimeout(240);
    }
    if (best) rec('① 첫 진입 토스트가 FAB 를 가리지 않는다', best.area === 0, best);
    else skipped.push({ step: '① 토스트·FAB 겹침', reason: '토스트와 FAB 이 동시에 보인 프레임이 없음' });
  }
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1600); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
  // 화면이 '정착'한 뒤에 찍는다 — 스켈레톤(로딩)이나 둘러보기 토스트가 남은 화면은 평가에 오해를 준다.
  await page.waitForFunction(
    () => Boolean(document.querySelector('[data-testid="home-empty"]')) || document.body.innerText.includes('항목'),
    { timeout: 20000 },
  ).catch(() => undefined);
  await page.waitForFunction(() => !document.body.innerText.includes('둘러보기 모드로 시작합니다'), { timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  const quick = await page.evaluate(() => [...document.querySelectorAll('[data-testid="plan-share-quick"]')].map((b) => {
    const r = b.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), label: b.getAttribute('aria-label') };
  }));
  if (quick.length) rec('① 홈 카드별 일행 초대 버튼 32px', quick.every((q) => q.w === 32 && q.h === 32), `${quick.length}개 · ${quick[0].label}`);
  else skipped.push({ step: '① 홈 카드 초대 버튼', reason: '홈에 일정 카드 없음' });
  await shot('01-home');
  rec('① 라이브 첫 화면', true, '홈 진입');

  // ⑦-a 홈 PWA 힌트 히트영역
  const pwa = await hitTest('[data-testid="home-pwa-hint"]');
  if (pwa) rec('⑦ 홈 PWA 힌트 히트영역 32px', pwa.up && pwa.down, `${pwa.h}px(위 ${pwa.up}/아래 ${pwa.down})`);
  else skipped.push({ step: '⑦ 홈 PWA 힌트', reason: '이미 홈 화면에 추가된 브라우저(힌트 숨김)' });

  // ② 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(1000);
  await page.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = 0; window.scrollTo(0, 0); });
  await page.waitForFunction(() => !document.body.innerText.includes('둘러보기 모드로 시작합니다'), { timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  // 고급(버전) 토글을 누르면 브라우저가 그 줄로 스크롤한다 — 대표 화면은 맨 위에서 다시 찍는다.
  await page.evaluate(() => { for (const el of document.querySelectorAll('main, [class*="overflow-y-auto"], div')) { if (el.scrollHeight > el.clientHeight + 40) el.scrollTop = 0; } window.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  const version = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  rec('② 마이 버전 0.8.41 (v23.41)', version === '0.8.41 (v23.41)', version);
  /* v23.41: 실서버 게스트 배너는 안내 줄이 아니라 실제 Google 연결 CTA 다(라이브 정합성) */
  const guestCta = await page.evaluate(() => {
    const cta = document.querySelector('[data-testid="guest-link-google"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    return { cta: cta ? (cta.textContent ?? '').trim() : null, disabled: cta ? cta.disabled : null, demoNote: Boolean(note) };
  });
  rec('② 실서버 게스트 배너 CTA', Boolean(guestCta.cta) && !guestCta.disabled && !guestCta.demoNote, guestCta);
  await shot('02-mypage');

  // ⑦-b 패스 복원
  const proBtn = page.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
  if (await proBtn.count()) {
    await proBtn.click().catch(() => undefined);
    await page.waitForTimeout(1500);
    const restore = await hitTest('[data-testid="pro-restore"]');
    if (restore) rec('⑦ 패스 복원 32px', restore.h >= 32, `${restore.h}px`);
    /* v23.41 ③ 페이월 '베타' 문장 — 접힌 아코디언 제외, 보이는 잎 노드만 */
    const beta = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const leaves = [...dlg.querySelectorAll('*')]
        .filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? ''))
        .filter((el) => !el.closest('details:not([open])'))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < 830 && r.bottom > 0; })
        .map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '));
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      return { count: leaves.length, unique: [...new Set(leaves)], cta: (cta?.textContent ?? '').trim().replace(/\s+/g, ' ') || null };
    });
    if (beta) rec('③ 페이월 보이는 베타 문장 3곳 이하', beta.count <= 3 && !/베타/.test(beta.cta ?? ''), { count: beta.count, cta: beta.cta, unique: beta.unique });
    else skipped.push({ step: '③ 페이월 베타 문장', reason: '페이월이 열리지 않음' });
    await shot('03-paywall');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(600);
  }

  // ③④ 일정
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(2400);
  const liveTop = await page.evaluate(() => {
    const live = document.querySelector('[aria-label="약속 라이브"]');
    const first = document.querySelector('[data-testid="item-number"]');
    return { liveH: live ? Math.round(live.getBoundingClientRect().height) : null, firstTop: first ? Math.round(first.getBoundingClientRect().top) : null };
  });
  if (liveTop.liveH) rec('② 약속 라이브 카드 160px 이하', liveTop.liveH <= 160, `카드 ${liveTop.liveH}px · 첫 항목 y${liveTop.firstTop}`);
  else skipped.push({ step: '② 약속 라이브 카드', reason: '약속 라이브 숨김(참여자 없음)' });
  await shot('04-plan-top');
  const routeTitle = page.getByText(/Day 1 동선 지도/).first();
  await routeTitle.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(2800);
  const mapInfo = await page.evaluate(() => {
    const title = document.querySelector('[data-testid="route-map-title"]');
    const pins = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    let min = null;
    for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
      const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
      min = min === null ? d : Math.min(min, d);
    }
    const tiles = document.querySelectorAll('img.leaflet-tile').length;
    return {
      title: title ? { text: (title.textContent ?? '').trim(), trunc: title.scrollWidth > title.clientWidth + 1, w: Math.round(title.getBoundingClientRect().width) } : null,
      pins: pins.length,
      minGap: min === null ? null : Math.round(min * 10) / 10,
      tiles,
    };
  });
  if (mapInfo.title) rec('④ 동선 지도 제목이 잘리지 않는다', !mapInfo.title.trunc && /동선 지도/.test(mapInfo.title.text), `${mapInfo.title.text} · 폭 ${mapInfo.title.w}`);
  else skipped.push({ step: '④ 동선 지도 제목', reason: '라이브 시드에 동선 지도 카드 없음' });
  if (mapInfo.pins >= 2) rec('④ 번호 핀 간격 26px 이상', mapInfo.minGap >= 26, `핀 ${mapInfo.pins}개 · 최소 ${mapInfo.minGap}px · 타일 ${mapInfo.tiles}`);
  else rec('④ 동선 지도 타일 렌더', mapInfo.tiles > 0, `핀 ${mapInfo.pins}개 · 타일 ${mapInfo.tiles}`);
  await shot('05-plan-map');

  // ⑤ 정산 칩 줄
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1800);
  const split = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
    const add = document.querySelector('[data-testid="split-member-add"]');
    const top = (el) => Math.round(el.getBoundingClientRect().top);
    const tops = chips.map(top);
    return { chips: chips.length, tops, addTop: add ? top(add) : null, addH: add ? Math.round(add.getBoundingClientRect().height) : null, minChipH: Math.min(...chips.map((c) => Math.round(c.getBoundingClientRect().height))) };
  });
  const oneLine = split.addTop !== null && new Set([...split.tops, split.addTop]).size === 1;
  if (split.chips >= 4) rec('⑤ 정산 칩 줄: 추가가 칩과 같은 줄', oneLine, `칩 ${split.chips} tops ${JSON.stringify(split.tops)} add ${split.addTop}`);
  else rec('⑤ 정산 칩 32px', split.minChipH >= 32 && split.addH >= 32, `칩 ${split.chips}개 · 칩 ${split.minChipH}px · 추가 ${split.addH}px`);
  await shot('06-split');

  // ⑥ 보관함
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const stash = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    return { hasCard: Boolean(card), tiles: card?.querySelectorAll('img.leaflet-tile').length ?? 0, pins: card?.querySelectorAll('.mp-pin').length ?? 0 };
  });
  rec('⑥ 보관함 화면', stash.hasCard ? stash.tiles > 0 || stash.pins > 0 : true, stash.hasCard ? stash : '새 게스트 보관함이 비어 지도 카드 없음(정상)');
  await shot('07-stash');

  const cleanErrors = errors.filter((e) => !/net::ERR_ABORTED|open\.er-api|photon\.komoot|nominatim|Maps Demo Key limit reached/.test(e));
  rec('⑧ pageerror·콘솔 오류 0', cleanErrors.length === 0, cleanErrors.slice(0, 3));
} catch (error) {
  rec('예외', false, String(error).slice(0, 300));
  await shot('99-fail').catch(() => undefined);
} finally {
  token = token ?? (await readToken().catch(() => null));
  let del = 'not attempted';
  try {
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
      del = `${res.status}`;
    }
  } catch (error) { del = String(error).slice(0, 120); }
  rec('⑨ 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, skipped, errors }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.41 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
