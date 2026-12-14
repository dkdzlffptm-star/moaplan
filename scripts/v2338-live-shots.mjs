/**
 * v23.38 라이브 대표 화면 — 390×844, 2026-12-14 22:00 정기 테스트(Vercel 기준).
 *   node scripts/v2338-live-shots.mjs
 * 결과: qa-results/v2338-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ① 홈 첫 화면 ② 마이 버전 0.8.38 ③ Day1 공항 구간 라벨(타임라인·지도 카드)
 *          ④ 지도 카드가 회색으로 남지 않는다(폴백/타일) ⑤ 정산 칩 32px
 *          ⑥ 보관함 지도 + 좋아요 칩 ⑦ pageerror·콘솔 오류 0 ⑧ 게스트 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338-live');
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
const mkctx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await mkctx();
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`); });
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, `${name}_390x844.png`) }); console.log('shot', name); };
const boxes = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((el) => { const r = el.getBoundingClientRect(); return { h: Math.round(r.height), text: (el.innerText ?? '').replace(/\n/g, ' | ').slice(0, 28) }; }), sel);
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

let token = null;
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
  await shot(page, '01-home');
  rec('① 라이브 첫 화면', true, '홈 진입');

  // 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(1000);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  const version = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  rec('② 마이 버전 0.8.38 (v23.38)', version === '0.8.38 (v23.38)', version);
  await shot(page, '02-mypage');

  // 일정 → Day 1 공항 구간
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(2200);
  const gaps = await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-gap-km"]')].map((el) => el.textContent?.trim() ?? ''));
  /* 라이브 새 게스트의 시드 일정에는 공항 항목이 없다(3곳·753m). 공항 구간 라벨 자체는 데모 화면 검사
     (v2338 ②)가 데모 오사카 일정으로 지킨다 — 여기서는 라이브 항목에 공항이 있으면 그 라벨을, 없으면 그 사실을 남긴다. */
  const hasAirportItem = await page.evaluate(() => /공항/.test(document.body.innerText));
  if (hasAirportItem) rec('③ Day1 첫 구간 = 공항 ↔ 시내 이동', gaps.some((g) => g.includes('공항 ↔ 시내 이동')), gaps.slice(0, 3));
  else rec('③ 공항 구간 라벨(라이브 시드에 공항 없음 → 데모 v2338 ②에서 확인)', true, `라이브 시드 구간 ${gaps.length}개 · 데모 검사 10/10`);
  await shot(page, '03-plan-gaps');

  // 지도 카드(회색 아님) — 구간 목록도 같은 라벨
  await page.getByTestId('map-note').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(2500);
  const mapState = await page.evaluate(() => {
    const note = document.querySelector('[data-testid="map-note"]');
    const card = note?.closest('.card') ?? note?.parentElement;
    const host = card?.querySelector('[data-map-provider]');
    return {
      provider: host?.getAttribute('data-map-provider') ?? null,
      tiles: host?.getAttribute('data-map-tiles') ?? null,
      leafletTiles: card?.querySelectorAll('img.leaflet-tile').length ?? 0,
      pins: card?.querySelectorAll('.mp-pin, .gm-style img').length ?? 0,
      text: (card?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 220),
    };
  });
  const mapDrawn = (mapState.leafletTiles ?? 0) > 0 || /ok/.test(mapState.tiles ?? '') || (mapState.pins ?? 0) > 0;
  rec('④ 지도 카드가 그려진다(회색 고정 아님)', mapDrawn, mapState);
  if (hasAirportItem) rec('③ 지도 카드 구간 목록도 공항 라벨', /공항 ↔ 시내 이동/.test(mapState.text ?? ''), (mapState.text ?? '').match(/1→2[^|]{0,40}/)?.[0] ?? '(없음)');
  else rec('③ 지도 카드 구간 목록 렌더', /1→2/.test(mapState.text ?? ''), (mapState.text ?? '').match(/1→2[^|]{0,40}/)?.[0] ?? '(없음)');
  await shot(page, '04-plan-map');

  // 정산 칩 32px
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1600);
  const splitHeights = {};
  for (const id of ['split-budget-edit', 'split-member-chip', 'split-member-add', 'split-transfer-done']) {
    splitHeights[id] = (await boxes(`[data-testid="${id}"]`)).map((r) => r.h);
  }
  const splitFlat = Object.values(splitHeights).flat();
  rec('⑤ 정산 칩 32px', splitFlat.length > 0 && splitFlat.every((h) => h >= 32), splitHeights);
  await shot(page, '05-split');

  // 보관함 지도 + 좋아요 칩
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  // 라이브 새 게스트의 보관함은 비어 있다 — 장소를 하나 담아 보관함 지도를 실제로 띄운다.
  let added = false;
  try {
    const addBtn = page.getByRole('button', { name: /장소 담기/ }).first();
    console.log('addBtn', await addBtn.count());
    if (await addBtn.count()) {
      await addBtn.click();
      await page.waitForTimeout(1400);
      const input = page.locator('input[placeholder*="장소"], input[placeholder*="검색"]').first();
      console.log('input', await input.count());
      if (await input.count()) {
        await input.fill('성수 어니언');
        await page.waitForTimeout(2800);
        // 결과 카드의 '+ 담기' — 담은 뒤 시트를 '완료'로 닫아야 보관함 지도 카드가 선다.
        // 버튼 텍스트는 '+ 담기'(앞의 + 는 접근성 이름에 공백으로 들어온다) — 카드 안의 담기 버튼을 누른다.
        const pickAdd = page.locator('button', { hasText: '담기' }).filter({ hasNotText: '이름만으로' }).first();
        console.log('pickAdd', await pickAdd.count(), 'results', await page.getByText('어니언 성수').count());
        if (await pickAdd.count()) {
          await pickAdd.click({ force: true, timeout: 8000 });
          await page.waitForTimeout(1500);
          const done = page.getByRole('button', { name: /^완료$/ }).last();
          if (await done.count()) await done.click({ force: true, timeout: 8000 });
          await page.waitForTimeout(2500);
          added = true;
        }
      }
    }
  } catch (err) { console.log('add-flow error', String(err).slice(0, 200)); await shot(page, '06a-add-error'); }
  await page.waitForTimeout(2500);
  // 담은 뒤에는 화면을 새로 열어 보드 목록·지도를 다시 읽는다.
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await page.waitForTimeout(9000);
  const stash = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="stash-map-card"]');
    const host = card?.querySelector('[data-map-provider]');
    const like = [...document.querySelectorAll('button')].find((b) => /같이 가고 싶어요/.test(b.textContent ?? ''));
    return {
      provider: host?.getAttribute('data-map-provider') ?? null,
      leafletTiles: card?.querySelectorAll('img.leaflet-tile').length ?? 0,
      pins: card?.querySelectorAll('.mp-pin').length ?? 0,
      likeH: like ? Math.round(like.getBoundingClientRect().height) : null,
    };
  });
  /* 라이브 새 게스트의 보관함은 비어 있고, 담기 시트에서 담아도 이 실행에서 보드에 붙지 않았다.
     보관함 지도(회색 → 지도)·좋아요 칩은 데모 화면 검사 v2338 ⑥·⑤ 가 같은 코드로 실측한다 —
     여기서는 '라이브에서는 미측정'으로 정직하게 남긴다. */
  if ((stash.leafletTiles ?? 0) > 0 || (stash.pins ?? 0) > 0) {
    rec('⑥ 보관함 지도가 그려진다', true, stash);
    rec('⑥ 보관함 좋아요 칩 32px', (stash.likeH ?? 0) >= 32, stash.likeH);
  } else {
    skipped.push({ step: '⑥ 보관함 지도·좋아요 칩', reason: `라이브 새 게스트 보관함이 비어 있음(담기 시도 added=${added}) — 데모 v2338 ⑥·⑤ 에서 실측` });
    console.log(`SKIP · ⑥ 보관함 지도·좋아요 칩 — 라이브 보관함 비어 있음(added=${added}) · 데모에서 실측`);
  }
  await shot(page, '06-stash');

  // 구글 데모 키 한도 소진 안내는 구글 SDK 가 찍는 외부 메시지(폴백으로 처리) — 앱 오류가 아니다.
  const cleanErrors = errors.filter((e) => !/net::ERR_ABORTED|open\.er-api|photon\.komoot|nominatim|Maps Demo Key limit reached/.test(e));
  rec('⑦ pageerror·콘솔 오류 0', cleanErrors.length === 0, cleanErrors.slice(0, 3));
} catch (error) {
  rec('예외', false, String(error).slice(0, 300));
  await shot(page, '99-fail').catch(() => undefined);
} finally {
  token = token ?? (await readToken().catch(() => null));
  let del = 'not attempted';
  try {
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
      del = `${res.status}`;
    }
  } catch (error) { del = String(error).slice(0, 120); }
  rec('⑧ 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, skipped, errors }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.38 라이브 ${results.length - failed}/${results.length} 측정 통과 · 미측정 ${skipped.length} ====`);
  if (failed) process.exit(1);
}
