/**
 * v23.20 라이브(배포본) 확인 — 390×844 실브라우저로 실제 GitHub Pages URL에서 이번 수정을 확인한다.
 * 게스트 1개만 만들어 쓰고 끝나면 delete_my_account(204) 로 지운다.
 *
 *   node scripts/v2320-live-check.mjs
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2320-live');
const OUT = path.join(ROOT, 'qa-results', 'v2320-live.json');
mkdirSync(OUT_DIR, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const env = Object.fromEntries(
  readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);
const results = [];
function rec(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 900) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
}
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const shot = (page, name) => page.screenshot({ path: path.join(OUT_DIR, name) });
async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
const uidOf = (token) => {
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
  } catch {
    return null;
  }
};
async function rest(token, pathName, init = {}) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathName}`, {
    method: init.method ?? 'GET',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}
const rows = (r) => (Array.isArray(r.data) ? r.data : []);
async function deleteGuest(token) {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
async function skipOverlays(page) {
  for (let i = 0; i < 8; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 4000 }).catch(() => undefined);
      await wait(page, 700);
      continue;
    }
    if (await count(page, 'tour-skip')) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 4000 }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true, timeout: 2500 }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 180));
});
let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3500);
  for (let i = 0; i < 4; i += 1) {
    if ((await count(page, 'home-new-plan')) > 0) break;
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 20000 }).catch(() => undefined);
    const deadline = Date.now() + 22000;
    while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    if ((await count(page, 'home-new-plan')) > 0) break;
    await wait(page, 2500);
  }
  await wait(page, 800);
  await skipOverlays(page);
  token = await accessToken(page);
  const uid = uidOf(token);
  rec('라이브 게스트 로그인', Boolean(token), `${BASE} · ${errors.slice(-1).join('')}`);

  /* 버전 */
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2200);
  await page.getByTestId('me-advanced-toggle').click({ force: true }).catch(() => undefined);
  await wait(page, 600);
  const meText = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('라이브 버전 0.8.21 (v23.21)', /0\.8\.21 \(v23\.21\)/.test(meText), meText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '');
  const swKeys = await page.evaluate(async () => (await caches.keys()).filter((key) => key.includes('moaplan')));
  rec('라이브 서비스워커 캐시 v23.21', swKeys.some((key) => key.includes('v23.21')), JSON.stringify(swKeys));

  /* 샘플 정리 */
  const existing = rows(await rest(token, `plans?select=id&owner_id=eq.${uid}`));
  for (const plan of existing) await rest(token, `plans?id=eq.${plan.id}`, { method: 'DELETE' });

  const rnd = Math.random().toString(36).slice(2, 7);
  const p1 = rows(await rest(token, 'plans', {
    method: 'POST',
    body: { owner_id: uid, title: `v2320 라이브 부산 ${rnd}`, kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-20', destination: '부산', memo: '', emoji: '🌊', share_slug: `v2320-live-busan-${rnd}`, is_public: true, travel_mode: false, currency: 'KRW', exchange_rate: 1 },
  }))[0];
  for (const [i, title] of ['해운대 해수욕장', '광안리 해수욕장'].entries()) {
    await rest(token, 'plan_items', { method: 'POST', body: { plan_id: p1.id, day_index: 1, sort_order: i, time: i === 0 ? '10:00' : '13:00', title, category: 'sight', memo: '', address: '', cost: 0, lat: null, lng: null } });
  }
  await page.goto(`${BASE}/#/plan/${p1.id}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 5600);
  await skipOverlays(page);
  const planText = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('라이브 ①-1 좌표 없는 곳 제외 안내', /좌표가 없는 2곳은 지도·거리에서 빠져/.test(planText), planText.match(/좌표가 없는[^)]*/)?.[0] ?? '');
  rec('라이브 ①-1 가짜 총거리 없음', !/총 \d+(?:\.\d+)?km/.test(planText), planText.match(/총 \d+(?:\.\d+)?km/)?.[0] ?? '없음');
  await shot(page, 'live_01_no_coord_map.png');

  /* AI 코스 — 라이브 카카오 도메인에서 실제 좌표가 붙는지 */
  const aiStart = new Date(Date.now() - 3000).toISOString();
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2500);
  await page.getByTestId('home-quick-ai').click({ force: true }).catch(() => undefined);
  await wait(page, 900);
  await page.locator('textarea').first().fill('부산 해운대 당일치기 맛집 코스').catch(() => undefined);
  await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).first().click({ force: true }).catch(() => undefined);
  await page.getByTestId('ai-apply').waitFor({ timeout: 45000 }).catch(() => undefined);
  const aiPreview = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const selected = Number(aiPreview.match(/선택 (\d+)개 반영/)?.[1] ?? 0);
  await shot(page, 'live_02_ai_preview.png');
  await page.getByTestId('ai-apply').first().click({ force: true }).catch(() => undefined);
  await page.getByTestId('ai-apply').waitFor({ state: 'detached', timeout: 90000 }).catch(() => undefined);
  await wait(page, 3000);
  const aiPlans = rows(await rest(token, `plans?select=id,title,created_at&owner_id=eq.${uid}&order=created_at.desc&limit=5`));
  let aiTotal = 0;
  let aiLocated = 0;
  let aiFar = 0;
  for (const plan of aiPlans) {
    if (plan.id === p1.id || String(plan.created_at) < aiStart) continue;
    const items = rows(await rest(token, `plan_items?select=lat,lng&plan_id=eq.${plan.id}`));
    aiTotal = items.length;
    aiLocated = items.filter((row) => typeof row.lat === 'number' && typeof row.lng === 'number').length;
    // 부산 중심에서 100km 넘는 핀은 잘못된 동명 장소다.
    aiFar = items.filter((row) => {
      if (typeof row.lat !== 'number') return false;
      const dLat = (row.lat - 35.1796) * 111;
      const dLng = (row.lng - 129.0756) * 90;
      return Math.sqrt(dLat * dLat + dLng * dLng) > 100;
    }).length;
    if (items.length > 0) break;
  }
  rec('라이브 ②-1 AI 코스 좌표 저장(선택 대비)', aiTotal > 0 && aiLocated > 0, `선택 ${selected} · 좌표 ${aiLocated}/${aiTotal}`);
  rec('라이브 ②-1 잘못된 동명 장소 핀 없음', aiFar === 0, `100km 밖 ${aiFar}곳`);
  await shot(page, 'live_03_ai_applied.png');

  /* 공유 화면 지도·인쇄 */
  const p3 = rows(await rest(token, 'plans', {
    method: 'POST',
    body: { owner_id: uid, title: `v2320 라이브 오사카 ${rnd}`, kind: 'travel', start_date: '2026-12-22', end_date: '2026-12-23', destination: '오사카', memo: '', emoji: '🍜', share_slug: `v2320-live-osaka-${rnd}`, is_public: true, travel_mode: true, currency: 'JPY', exchange_rate: 9.4 },
  }))[0];
  await rest(token, 'plan_items', { method: 'POST', body: { plan_id: p3.id, day_index: 1, sort_order: 0, time: '18:30', title: '도톤보리 & 글리코상', category: 'sight', memo: '', address: '도톤보리', local_address: '大阪市中央区道頓堀1-10-1', cost: 0, lat: 34.6687, lng: 135.5013 } });
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const share = await ctx.newPage();
    await share.goto(`${BASE}/#/s/${p3.share_slug}`, { waitUntil: 'domcontentloaded' });
    await wait(share, 7000);
    const markers = await share.locator('[data-testid="share-route-map"] .leaflet-marker-icon').count();
    rec('라이브 ②-4 공유 지도 핀', markers > 0, `마커 ${markers}`);
    rec('라이브 ②-4 공유 인쇄 버튼', (await count(share, 'share-print')) > 0, '');
    await shot(share, 'live_04_share_map.png');
    await share.emulateMedia({ media: 'print' });
    await wait(share, 400);
    const printState = await share.evaluate(() => {
      const area = document.querySelector('[data-testid="share-print-area"]');
      const header = document.querySelector('header');
      return {
        area: area ? getComputedStyle(area).display : 'none',
        header: header ? getComputedStyle(header).visibility : 'none',
        text: (area?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 120),
      };
    });
    rec('라이브 ②-4 인쇄 영역만 보임', printState.area !== 'none' && printState.header === 'hidden' && /Day 1/.test(printState.text), JSON.stringify(printState));
    await share.screenshot({ path: path.join(OUT_DIR, 'live_05_print.png') });
    await ctx.close();
  }

  /* 백업 내려받기 */
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2200);
  await page.getByTestId('me-advanced-toggle').click({ force: true }).catch(() => undefined);
  await wait(page, 600);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 40000 }).catch(() => null),
    page.getByRole('button', { name: /백업 파일 저장/ }).first().click({ force: true }).catch(() => undefined),
  ]);
  let backup = null;
  let bytes = 0;
  if (download) {
    const file = path.join(OUT_DIR, `live_backup_${rnd}.json`);
    await download.saveAs(file);
    bytes = readFileSync(file).length;
    backup = JSON.parse(readFileSync(file, 'utf8'));
  }
  rec('라이브 ①-2 백업에 서버 일정 포함', Boolean(backup) && (backup.data?.plans?.length ?? 0) >= 2, `plans=${backup?.data?.plans?.length ?? 0} bytes=${bytes}`);
  rec('라이브 ①-2 백업 version 0.8.21', backup?.version === '0.8.21', String(backup?.version ?? ''));
  await shot(page, 'live_06_backup.png');
} catch (error) {
  rec('라이브 검증 완주', false, error instanceof Error ? error.stack?.slice(0, 600) ?? error.message : String(error));
} finally {
  const del = await deleteGuest(token);
  rec('라이브 게스트 삭제(204)', del === '204', del);
  await context.close();
  await browser.close();
  writeFileSync(OUT, JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
  console.log(`\n==== v23.20 라이브 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length} ====`);
  console.log(`결과: ${OUT}`);
}
