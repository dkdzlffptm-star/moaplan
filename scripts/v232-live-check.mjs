/**
 * v23.2 라이브 검증 — https://dkdzlffptm-star.github.io/moaplan/ (390×844).
 *
 *   node scripts/v232-live-check.mjs
 *
 * 실서버(Supabase) 게스트로 들어가 일정을 하나 만들고(오사카·서울), 세 기능을 실제로
 * 눌러 본 뒤 그 게스트 계정을 지운다(보호 계정 '박성우'·'게스트'만 남긴다).
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const results = [];
const consoleErrors = [];
const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  try {
    writeFileSync(
      path.join(ROOT, 'v232-live-results.json'),
      JSON.stringify({ base: BASE, running: true, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, results }, null, 1),
    );
  } catch {
    /* 기록 실패는 무시 */
  }
};
/** MOA_PART=fx|dir — 라이브 검증을 나눠 돌린다(한 번에 300초 제한 회피) */
const PART = process.env.MOA_PART ?? 'all';
const wants = (part) => PART === 'all' || PART === part;
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const val = async (t, id) => await t.getByTestId(id).inputValue().catch(() => '');
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');

function readSecrets() {
  try {
    const env = {};
    for (const line of readFileSync('/workspace/.secrets/moaplan.env', 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
    return env;
  } catch {
    return {};
  }
}

async function dbQuery(sql) {
  const env = readSecrets();
  if (!env.SUPABASE_ACCESS_TOKEN) return { error: 'no-token' };
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    return { rows: await res.json() };
  } catch (error) {
    return { error: String(error) };
  }
}

async function deleteTestAccount(t) {
  try {
    const env = Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const token = await t.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const s = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (s) return s;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
    if (!token || !env.VITE_SUPABASE_URL) return 'no-token';
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return res.status;
  } catch (error) {
    return `error ${String(error).slice(0, 120)}`;
  }
}

async function skipOverlays(t) {
  // 처음 한 번 뜨는 닉네임·아이디 설정(닫기 불가)과 사용법 투어를 넘긴다.
  for (let i = 0; i < 4; i += 1) {
    if (await count(t, 'profile-save')) {
      await t.getByTestId('profile-save').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 1200);
      continue;
    }
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 500);
      continue;
    }
    return;
  }
}

async function createPlan(t, cityId, title) {
  if ((await count(t, 'home-new-plan')) === 0) {
    const back = t.getByRole('button', { name: /^뒤로$/ }).first();
    if (await back.count()) await back.click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 1200);
  }
  if ((await count(t, 'home-new-plan')) === 0) {
    await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2600);
  }
  await skipOverlays(t);
  const deadline0 = Date.now() + 30000;
  while (Date.now() < deadline0 && (await count(t, 'home-new-plan')) === 0) await wait(t, 800);
  await t.getByTestId('home-new-plan').first().click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 1200);
  const quick = t.getByTestId(`newplan-quickcity-${cityId}`);
  if (await quick.count()) {
    await quick.click({ timeout: 10000 }).catch(() => undefined);
  } else {
    await t.getByTestId('newplan-quickcity-none').click({ timeout: 8000 }).catch(() => undefined);
  }
  await wait(t, 900);
  await t.locator('#plan-title').fill(title).catch(() => undefined);
  await t.locator('#plan-start').fill('2026-12-06').catch(() => undefined);
  await wait(t, 250);
  await t.locator('#plan-end').fill('2026-12-07').catch(() => undefined);
  await wait(t, 250);
  await t.getByTestId('newplan-submit').click({ timeout: 15000 }).catch(() => undefined);
  const deadline = Date.now() + 40000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 600);
  await wait(t, 1800);
  await skipOverlays(t);
  const d2 = Date.now() + 20000;
  while (Date.now() < d2 && (await count(t, 'travelbar-rate')) === 0) await wait(t, 600);
  return /#\/plan\//.test(t.url());
}

async function addPlace(t, name) {
  const bottomBar = t.getByTestId('timeline-add-place');
  const emptyAdd = t.getByRole('button', { name: /첫 장소 추가|Add the first place/ });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline && (await bottomBar.count()) === 0 && (await emptyAdd.count()) === 0) await wait(t, 600);
  const addBtn = (await bottomBar.count()) ? bottomBar.first() : emptyAdd.first();
  await addBtn.click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1100);
  const dialog = t.getByRole('dialog').last();
  const input = dialog.locator('input.input').first();
  await input.fill(name).catch(() => undefined);
  await wait(t, 1200);
  const manual = dialog.getByRole('button', { name: new RegExp('내 장소로 직접 입력|내 장소 직접 입력') }).first();
  // 검색 결과가 늦게 와도 직접 입력 줄은 바로 뜬다 — 없으면 한 번 더 기다렸다 누른다.
  if ((await manual.count()) === 0) await wait(t, 1500);
  await manual.click({ timeout: 12000 }).catch(() => undefined);
  const formDeadline = Date.now() + 12000;
  while (Date.now() < formDeadline && (await t.getByTestId('place-save').count()) === 0) await wait(t, 500);
  await t.getByTestId('place-save').first().click({ timeout: 12000 }).catch(() => undefined);
  const d = Date.now() + 25000;
  while (Date.now() < d && (await count(t, 'item-directions')) === 0) await wait(t, 700);
  return (await count(t, 'item-directions')) > 0;
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'ko-KR',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 200);
      if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError/i.test(text)) consoleErrors.push(text);
    }
  });

  try {
    await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2600);
    rec('live', '라이브 접속', /MoaPlan/.test(await body(t)), t.url());
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(t, 'home-new-plan')) === 0) await wait(t, 900);
    await skipOverlays(t);
    rec('live', '게스트 로그인·홈 도착', (await count(t, 'home-new-plan')) === 1, '');

    /* ① 오사카(해외) 일정 만들고 환율 계산기 */
    const madeOsaka = wants('fx') ? await createPlan(t, 'osaka', 'v232 라이브 오사카') : false;
    if (wants('fx')) rec('fx', '해외 일정 만들기(오사카·JPY)', madeOsaka, t.url());
    if (madeOsaka) {
      const chip = await txt(t, 'travelbar-rate');
      rec('fx', '상단 환율 칩', /1 JPY =/.test(chip), chip);
      await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 900);
      rec('fx', '칩 → 1초 계산기 시트', (await count(t, 'quickfx-sheet')) === 1, '');
      const rateText = await txt(t, 'quickfx-rate');
      const per = Number((rateText.match(/1 JPY = ([\d,.]+)원/) ?? [])[1]?.replace(/,/g, ''));
      await t.getByTestId('quickfx-local').fill('1000');
      await wait(t, 400);
      const krw = (await val(t, 'quickfx-krw')).replace(/,/g, '');
      rec('fx', '1,000엔 → 원화 즉시 계산', Number.isFinite(per) && per > 0 && Math.abs(Number(krw) - 1000 * per) <= 5, `${rateText} → ${krw}원`);
      rec('fx', '엔 빠른 금액 칩 5개', (await t.locator('[data-testid^="quickfx-chip-"]').count()) === 5, '');
      await t.getByTestId('quickfx-krw').fill('10000');
      await wait(t, 400);
      const yen = (await val(t, 'quickfx-local')).replace(/,/g, '');
      rec('fx', '원화 10,000원 → 엔(반대 방향)', Number.isFinite(per) && Math.abs(Number(yen) - Math.round(10000 / per)) <= 1, `${yen}엔`);
      await t.getByTestId('quickfx-close').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 600);

      /* ② 해외 장소를 넣고 카드에서 바로 길 찾기 */
      const added = await addPlace(t, '도톤보리');
      rec('dir', '해외 장소 카드 추가', added, '');
      if (added) {
        const popupPromise = context.waitForEvent('page', { timeout: 15000 }).catch(() => null);
        await t.getByTestId('item-directions').first().click({ timeout: 8000 }).catch(() => undefined);
        const popup = await popupPromise;
        const url = popup ? popup.url() : '';
        rec('dir', '해외 카드 → 구글맵 길 안내', /google\.com\/maps\/dir\/\?api=1&destination=/.test(url), url);
        if (popup) await popup.close().catch(() => undefined);
      }

      /* ②-1 외국 출발 → 외국 도착 항공편(도쿄 NRT → 삿포로 CTS) */
      await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 700);
      await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1100);
      rec('flight', '항공편 추가 시트', (await count(t, 'flight-picker')) === 1, '');
      await t.getByTestId('flight-picker-origin').fill('NRT').catch(() => undefined);
      await wait(t, 500);
      await t.getByTestId('flight-picker-origin-option-NRT').click({ timeout: 8000 }).catch(() => undefined);
      await t.getByTestId('flight-picker-dest').fill('CTS').catch(() => undefined);
      await wait(t, 500);
      await t.getByTestId('flight-picker-dest-option-CTS').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 500);
      rec('flight', '해외↔해외 노선 안내', (await count(t, 'flight-picker-foreign-hint')) === 1, '');
      await t.getByTestId('flight-picker-manual-fill').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 500);
      const sheet = t.getByRole('dialog').last();
      await sheet.getByTestId('flight-dep-time').fill('09:00').catch(() => undefined);
      await sheet.getByTestId('flight-arr-time').fill('10:35').catch(() => undefined);
      await t.locator('#fl-lookup').fill('JL501').catch(() => undefined);
      await t.getByRole('button', { name: /번호 조회|Look up/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 800);
      rec('flight', '시차 반영 비행 1시간 35분', /1시간 35분|1h 35m/.test(await txt(t, 'flight-preview-note')), await txt(t, 'flight-preview-note'));
      await t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 2600);
      rec('flight', '해외 출발 항공편 카드 등록', (await count(t, 'flight-card')) === 1, `cards=${await count(t, 'flight-card')}`);
      rec('flight', '출발·도착 공항 일정이 타임라인에', /나리타국제공항 출발/.test(await body(t)) && /신치토세공항 도착/.test(await body(t)), '');

      /* ③ 카톡용 일정 요약 복사 */
      await t.getByTestId('plan-share').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1300);
      const preview = await txt(t, 'summary-preview');
      rec('summary', '요약 패널·Day 머리글', (await count(t, 'summary-panel')) === 1 && /Day 1 · /.test(preview), preview.slice(0, 100));
      rec('summary', '장소가 요약에 들어감', /도톤보리/.test(preview), '');
      await t.getByTestId('summary-copy').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 900);
      const clip = await t.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
      rec('summary', '클립보드에 요약이 담김', clip.includes('📋') && clip.includes('Day 1') && clip.includes('도톤보리'), clip.slice(0, 60));
      rec('summary', '복사 완료 토스트', /복사했어요/.test(await body(t)), '');
      await t.keyboard.press('Escape').catch(() => undefined);
      await wait(t, 600);
    }

    /* ④ 서울(국내) 일정 — 길 찾기 앱 선택 시트 */
    const madeSeoul = wants('dir') ? await createPlan(t, 'seoul', 'v232 라이브 서울 약속') : false;
    if (wants('dir')) rec('dir', '국내 일정 만들기(서울)', madeSeoul, t.url());
    if (madeSeoul) {
      const added = await addPlace(t, '성수 카페 어니언');
      rec('dir', '국내 장소 카드 추가', added, '');
      if (added) {
        await t.getByTestId('item-directions').first().click({ timeout: 8000 }).catch(() => undefined);
        await wait(t, 1000);
        const kakao = await t.getByTestId('directions-kakao').getAttribute('href').catch(() => '');
        const naver = await t.getByTestId('directions-naver').getAttribute('href').catch(() => '');
        const google = await t.getByTestId('directions-google').getAttribute('href').catch(() => '');
        rec('dir', '국내 카드 → 지도 앱 선택 시트', (await count(t, 'directions-sheet')) === 1, '');
        rec(
          'dir',
          '카카오·네이버·구글 길 안내 주소',
          /map\.kakao\.com\/link/.test(kakao) && /map\.naver\.com\/p\/(directions|search)/.test(naver) && /google\.com\/maps\/dir/.test(google),
          `${kakao.slice(0, 50)} | ${naver.slice(0, 50)}`,
        );
        await t.keyboard.press('Escape').catch(() => undefined);
        await wait(t, 500);
      }
    }

    /* ⑤ 버전·레이아웃 */
    await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(t, 3000);
    await t.getByTestId('me-advanced-toggle').click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 800);
    rec('live', '라이브 버전 0.8.2 (v23.2)', /0\.8\.2 \(v23\.2\)/.test(await body(t)), '');
    await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2400);
    const overflow = await t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    rec('live', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);
    rec('live', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } catch (error) {
    rec('live', '전체 실행', false, String(error).slice(0, 300));
  } finally {
    const deleted = await deleteTestAccount(t).catch(() => 'error');
    rec('정리', '테스트 게스트 계정 삭제 요청', deleted === 200 || deleted === 204, String(deleted));
    await wait(t, 2500);
    let names = [];
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const r = await dbQuery('select name, handle from public.users order by created_at');
      names = Array.isArray(r.rows) ? r.rows.map((row) => `${row.name ?? row.handle ?? '?'}:${row.handle ?? ''}`) : [];
      if (names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n))) break;
      await wait(t, 2000);
    }
    rec('정리', 'DB에 박성우·게스트만 남음', names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n)), names.join(', '));
    await browser.close();
  }

  const summary = {
    version: 'v23.2',
    base: BASE,
    ran_at: new Date().toISOString(),
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'v232-live-results.json'), JSON.stringify(summary, null, 1));
  console.log(`\n라이브 ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
