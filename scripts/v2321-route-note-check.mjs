/**
 * v23.21 회귀 — 하루 동선이 30km 넘게 떨어질 때 지도 카드의 안내가 사실과 맞는지.
 *
 *   node scripts/v2321-route-note-check.mjs            # 라이브
 *   MOA_BASE=http://127.0.0.1:4300 node scripts/...    # 로컬 프리뷰
 *
 * A) 서울역 + 부산 (2곳, 325km)  → 두 핀이 모두 지도에 보이므로 '지도 밖' 안내가 없어야 한다.
 * B) 서울 2곳 + 부산 (3곳)        → 먼 1곳은 핀에서 빠지고 '장거리 3은(는) 지도 밖' 안내가 맞다.
 * C) 구간 거리 줄은 A 에서 '1→2 장거리 이동'(직선거리)을 그대로 보여 준다.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
/** MOA_PREVIEW=1 이면 dist/ 를 vite preview 로 띄워 배포 전에 같은 검증을 돌린다. */
const PREVIEW = process.env.MOA_PREVIEW === '1';
const PORT = Number(process.env.MOA_PREVIEW_PORT ?? 4300);
const BASE = process.env.MOA_BASE ?? (PREVIEW ? `http://127.0.0.1:${PORT}` : 'https://dkdzlffptm-star.github.io/moaplan');
const OUT = path.join(ROOT, 'qa-results', 'v2321-route-note.json');
const results = [];
const rec = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
};
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();
const text = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');

function env() {
  return Object.fromEntries(
    readFileSync(path.join(ROOT, '.env'), 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
}
const E = env();
async function rest(token, p, init = {}) {
  const res = await fetch(`${E.VITE_SUPABASE_URL}/rest/v1/${p}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: E.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const raw = await res.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  return { status: res.status, data };
}
const rows = (r) => (Array.isArray(r.data) ? r.data : []);
async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch { /* ignore */ }
    }
    return null;
  });
}
async function skipOverlays(page) {
  for (let i = 0; i < 8; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 4000 }).catch(() => undefined);
      await wait(page, 800);
      continue;
    }
    if (await page.getByTestId('tour-overlay').count()) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 4000 }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}

const SEOUL = { lat: 37.5547, lng: 126.9707, address: '서울역' };
const YONGSAN = { lat: 37.5299, lng: 126.9648, address: '용산역' };
const BUSAN = { lat: 35.1796, lng: 129.0756, address: '부산역' };

async function makePlan(token, uid, title, items) {
  const slug = `v2321-route-${Math.random().toString(36).slice(2, 7)}`;
  const plan = rows(await rest(token, 'plans', {
    method: 'POST',
    body: {
      owner_id: uid, title, kind: 'daily', start_date: '2026-12-15', end_date: '2026-12-15',
      destination: '서울', memo: '', emoji: '🚉', share_slug: slug, is_public: false, travel_mode: true, currency: 'KRW', exchange_rate: 1,
    },
  }))[0];
  await rest(token, 'plan_members', { method: 'POST', body: { plan_id: plan.id, user_id: uid, name: '주최자', is_owner: true, role: 'owner' } });
  let order = 0;
  for (const item of items) {
    await rest(token, 'plan_items', {
      method: 'POST',
      body: { plan_id: plan.id, day_index: 1, sort_order: order, time: item.time, title: item.title, category: 'sight', memo: '', address: item.address, local_address: '', cost: 0, lat: item.lat, lng: item.lng },
    });
    order += 10;
  }
  return plan;
}

async function visitPlan(page, planId, shotName) {
  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await wait(page, 4000);
  await skipOverlays(page);
  // 지도 카드가 접혀 있으면 편다.
  if ((await page.locator('.leaflet-marker-icon').count()) === 0) {
    const open = page.getByRole('button', { name: /지도 열기|Show map/ }).first();
    if (await open.count()) await open.click({ force: true }).catch(() => undefined);
    await wait(page, 2500);
  }
  const markers = await page.locator('.leaflet-marker-icon').count();
  const body = await text(page);
  const noteMatch = [...body.matchAll(/✈[^·]*/g)].map((m) => m[0].trim());
  const segMatch = [...body.matchAll(/\d+→\d+[^·]{0,24}/g)].map((m) => m[0].trim());
  // 증거 사진은 지도 카드(핀·거리 안내)가 보이도록 스크롤해서 남긴다.
  const mapCard = page.getByText(/이동 동선 지도|route map/).first();
  if (await mapCard.count()) await mapCard.scrollIntoViewIfNeeded().catch(() => undefined);
  if ((await page.locator('.leaflet-marker-icon').count()) > 0) {
    await page.locator('.leaflet-marker-icon').last().scrollIntoViewIfNeeded().catch(() => undefined);
  }
  await wait(page, 600);
  await page.screenshot({ path: path.join(ROOT, 'qa-results', shotName) });
  return { markers, note: noteMatch.join(' | '), segments: segMatch.slice(0, 4).join(' | '), body };
}

async function main() {
  const server = PREVIEW
    ? await (await import('vite')).preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' })
    : null;
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await context.addInitScript(() => {
    try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko'); } catch { /* ignore */ }
  });
  const page = await context.newPage();
  let token = null;
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3200);
    for (let i = 0; i < 4; i += 1) {
      if ((await count(page, 'home-new-plan')) > 0) break;
      await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 20000 }).catch(() => undefined);
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    }
    await skipOverlays(page);
    token = await accessToken(page);
    rec('게스트 로그인', Boolean(token), token ? '' : 'no token');
    const uid = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8')).sub;

    const a = await makePlan(token, uid, 'v2321 서울→부산 2곳', [
      { ...SEOUL, time: '09:00', title: '서울역' },
      { ...BUSAN, time: '13:00', title: '부산역' },
    ]);
    const ra = await visitPlan(page, a.id, 'v2321_A_two_far_390x844.png');
    rec('A 두 핀 모두 지도에 보인다', ra.markers >= 2, `markers=${ra.markers}`);
    rec('A 지도에 보이는 핀을 "지도 밖"이라 하지 않는다', !ra.note.includes('지도 밖'), `note="${ra.note}"`);
    rec('A 구간 거리 줄에 직선거리와 장거리 표기', /1→2/.test(ra.segments) && /장거리 이동|long-distance/.test(ra.body), ra.segments);

    const b = await makePlan(token, uid, 'v2321 서울 2곳+부산 3곳', [
      { ...SEOUL, time: '09:00', title: '서울역' },
      { ...YONGSAN, time: '10:00', title: '용산역' },
      { ...BUSAN, time: '15:00', title: '부산역' },
    ]);
    const rb = await visitPlan(page, b.id, 'v2321_B_one_far_390x844.png');
    rec('B 먼 1곳은 핀에서 빠진다(2핀)', rb.markers === 2, `markers=${rb.markers}`);
    rec('B 빠진 핀을 장거리로 알린다', /장거리 3|Long hops outside[\s\S]*3/.test(rb.note), `note="${rb.note}"`);
  } catch (error) {
    rec('검증 완주', false, String(error).slice(0, 300));
  } finally {
    if (token) {
      const del = await fetch(`${E.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: E.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      }).then((r) => String(r.status)).catch(() => 'err');
      rec('게스트 삭제(204)', del === '204', del);
    }
    await browser.close();
    if (server) await server.close().catch(() => undefined);
  }
  console.log(`\n==== v23.21 동선 안내 ${results.filter((r) => r.ok).length}/${results.length} ====`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}
await main();
