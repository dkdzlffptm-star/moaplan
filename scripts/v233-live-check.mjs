/**
 * v23.3 라이브 검증 — https://dkdzlffptm-star.github.io/moaplan/ (390×844).
 *
 *   node scripts/v233-live-check.mjs
 *
 * 실서버(Supabase) 게스트로 들어가 일정을 만들고 v23.3 보완(연타 잠금·극단 입력·같은 공항 거부·
 * 시트 뒤로가기·초대형 금액 레이아웃)을 실제로 확인한 뒤, 그 게스트 계정을 지운다
 * (보호 계정 '박성우'·'게스트'만 남긴다).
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
      path.join(ROOT, 'v233-live-results.json'),
      JSON.stringify({ base: BASE, running: true, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, results }, null, 1),
    );
  } catch {
    /* 기록 실패는 무시 */
  }
};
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
    await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(t, 2600);
  }
  await skipOverlays(t);
  const deadline0 = Date.now() + 30000;
  while (Date.now() < deadline0 && (await count(t, 'home-new-plan')) === 0) await wait(t, 800);
  await t.getByTestId('home-new-plan').first().click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 1200);
  const quick = t.getByTestId(`newplan-quickcity-${cityId}`);
  if (await quick.count()) await quick.click({ timeout: 10000 }).catch(() => undefined);
  else await t.getByTestId('newplan-quickcity-none').click({ timeout: 8000 }).catch(() => undefined);
  await wait(t, 900);
  await t.locator('#plan-title').fill(title).catch(() => undefined);
  await t.locator('#plan-start').fill('2026-12-07').catch(() => undefined);
  await wait(t, 250);
  await t.locator('#plan-end').fill('2026-12-09').catch(() => undefined);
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

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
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
      if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|maps\.googleapis|open-meteo|er-api|photon/i.test(text)) consoleErrors.push(text);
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

    const needPlan = wants('fx') || wants('flight') || wants('place') || wants('summary');
    const made = needPlan ? await createPlan(t, 'osaka', 'v233 라이브 오사카 검증') : false;
    if (needPlan) rec('plan', '해외 일정 만들기(오사카·JPY)', made, t.url());

    if (made && wants('fx')) {
      const chip = await txt(t, 'travelbar-rate');
      rec('fx', '상단 환율 칩', /1 JPY =/.test(chip), chip);
      await t.evaluate(() => window.scrollTo(0, 0));
      await wait(t, 500);
      await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1000);
      if ((await count(t, 'quickfx-sheet')) === 0) {
        // 스티키 헤더가 칩을 덮고 있었을 수 있다 — 한 번 더 누른다.
        await t.getByTestId('travelbar-rate').click({ timeout: 8000 }).catch(() => undefined);
        await wait(t, 1000);
      }
      rec('fx', '칩 → 1초 계산기 시트', (await count(t, 'quickfx-sheet')) === 1, (await body(t)).slice(0, 120));
      const rateText = await txt(t, 'quickfx-rate');
      const per = Number((rateText.match(/1 JPY = ([\d,.]+)원/) ?? [])[1]?.replace(/,/g, ''));
      await t.getByTestId('quickfx-local').fill('1000');
      await wait(t, 400);
      const krw = (await val(t, 'quickfx-krw')).replace(/,/g, '');
      rec('fx', '1,000엔 → 원화 즉시 계산', Number.isFinite(per) && per > 0 && Math.abs(Number(krw) - 1000 * per) <= 5, `${rateText} → ${krw}원`);

      await t.getByTestId('quickfx-local').fill('1..2');
      await wait(t, 350);
      rec('fx', '소수점 중복(1..2) → 1.2 정리', (await val(t, 'quickfx-local')) === '1.2', await val(t, 'quickfx-local'));
      await t.getByTestId('quickfx-local').fill('-500');
      await wait(t, 300);
      rec('fx', '음수 입력 → 계산하지 않음', (await val(t, 'quickfx-krw')) === '', await val(t, 'quickfx-krw'));
      await t.getByTestId('quickfx-local').fill('123456789012345');
      await wait(t, 400);
      const fit = await t.evaluate(() => {
        const el = document.querySelector('[data-testid="quickfx-krw"]');
        return el ? { scroll: el.scrollWidth, client: el.clientWidth, font: getComputedStyle(el).fontSize } : null;
      });
      rec('fx', '15자리 금액이 칸 안에 들어옴', Boolean(fit) && fit.scroll <= fit.client + 2, JSON.stringify(fit));

      // 계산기 → 환율 설정 → 뒤로가기
      const histBefore = await t.evaluate(() => history.length);
      await t.getByTestId('quickfx-settings').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 900);
      const histAfter = await t.evaluate(() => history.length);
      rec('sheet', '계산기 → 환율 설정 시트', /환율 설정/.test(await body(t)) && histAfter >= histBefore, `${histBefore}→${histAfter}`);
      await t.evaluate(() => history.back());
      await wait(t, 900);
      rec('sheet', '뒤로가기 → 설정 시트만 닫힘', (await t.getByRole('dialog').count()) === 0 && /#\/plan\//.test(t.url()), t.url());
    }

    if (made && wants('flight')) {
      await t.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 700);
      await t.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1000);
      rec('flight', '항공편 시트', (await count(t, 'flight-picker')) === 1, '');
      await t.getByTestId('flight-picker-manual-toggle').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 300);
      await t.getByTestId('flight-picker-origin-code').fill('ICN').catch(() => undefined);
      await t.getByTestId('flight-picker-dest-code').fill('ICN').catch(() => undefined);
      await t.getByTestId('flight-picker-run').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 500);
      rec('flight', 'ICN→ICN 같은 공항 조회 거부', /같/.test(await txt(t, 'flight-picker-error')), await txt(t, 'flight-picker-error'));

      await t.getByTestId('flight-picker-origin-code').fill('NRT').catch(() => undefined);
      await t.getByTestId('flight-picker-dest-code').fill('CTS').catch(() => undefined);
      await wait(t, 400);
      if (await count(t, 'flight-picker-manual-fill')) {
        await t.getByTestId('flight-picker-manual-fill').click({ timeout: 6000 }).catch(() => undefined);
        await wait(t, 500);
      }
      const dialog = t.getByRole('dialog').last();
      await dialog.locator('#fl-lookup').fill('JL501').catch(() => undefined);
      await dialog.getByTestId('flight-dep-time').fill('23:59').catch(() => undefined);
      await dialog.getByTestId('flight-arr-time').fill('00:05').catch(() => undefined);
      await wait(t, 400);
      rec('flight', '23:59 → 00:05 도착 +1일', /\+1/.test(await txt(t, 'flight-preview-offset')), await txt(t, 'flight-preview-offset'));
      const cardsBefore = await count(t, 'flight-card');
      const register = t.getByRole('button', { name: /항공편 번호 카드 등록|Add flight card/ }).first();
      await register.evaluate((el) => { el.click(); el.click(); }).catch(() => undefined);
      await wait(t, 3000);
      const cardsAfter = await count(t, 'flight-card');
      rec('flight', '등록 버튼 연타해도 1장만', cardsAfter === cardsBefore + 1, `${cardsBefore} → ${cardsAfter}`);
      rec('flight', '자정 넘김 +1일 배지', (await count(t, 'flight-arr-next-day')) >= 1, '');
      await t.keyboard.press('Escape').catch(() => undefined);
      await wait(t, 500);
    }

    if (made && wants('place')) {
      const addBtn = t.getByTestId('timeline-add-place');
      const emptyAdd = t.getByRole('button', { name: /첫 장소 추가|Add the first place/ });
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline && (await addBtn.count()) === 0 && (await emptyAdd.count()) === 0) await wait(t, 500);
      if (await addBtn.count()) await addBtn.first().click({ timeout: 10000 }).catch(() => undefined);
      else await emptyAdd.first().click({ timeout: 10000 }).catch(() => undefined);
      await wait(t, 900);
      const dialog = t.getByRole('dialog').last();
      const dialogs = await t.getByRole('dialog').count();
      const inputCount = await dialog.locator('input.input').count();
      await dialog.locator('input.input').first().fill('연타 확인 장소').catch(() => undefined);
      await wait(t, 1500);
      rec('repeat', '장소 추가 시트 열림', dialogs === 1 && inputCount >= 1, `dialogs=${dialogs} inputs=${inputCount}`);
      const manual = dialog.getByRole('button', { name: /내 장소로 직접 입력|내 장소 직접 입력/ }).first();
      if (await manual.count()) await manual.click({ timeout: 10000 }).catch(() => undefined);
      const formDeadline = Date.now() + 12000;
      while (Date.now() < formDeadline && (await count(t, 'place-save')) === 0) await wait(t, 500);
      const before = await t.locator('[data-item-id]').count();
      const saveCount = await count(t, 'place-save');
      await t.getByTestId('place-save').evaluate((el) => { el.click(); el.click(); }).catch(() => undefined);
      await wait(t, 2600);
      const afterSave = await t.locator('[data-item-id]').count();
      await t.keyboard.press('Escape').catch(() => undefined);
      await wait(t, 900);
      const after = await t.locator('[data-item-id]').count();
      const activeDay = await t.evaluate(() => document.querySelector('[data-day][data-active="true"]')?.getAttribute('data-day') ?? '');
      rec('repeat', '장소 저장 연타해도 1건만', after === before + 1, `${before} → ${after} (저장 직후 ${afterSave}, 저장버튼 ${saveCount}, Day ${activeDay}) · ${(await body(t)).slice(0, 140)}`);
    }

    if (made && wants('summary')) {
      await t.getByTestId('plan-share').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 1400);
      const preview = await txt(t, 'summary-preview');
      rec('summary', '카톡 요약 미리보기', (await count(t, 'summary-panel')) === 1 && /Day 1|📋/.test(preview), preview.slice(0, 80));
      await t.getByTestId('summary-copy').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 900);
      const clip = await t.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
      rec('summary', '클립보드에 요약 담김', clip.includes('📋') || clip.includes('모아플랜'), clip.slice(0, 50));
    }

    if (wants('common')) {
      await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
      await wait(t, 3000);
      await t.getByTestId('me-advanced-toggle').click({ timeout: 10000 }).catch(() => undefined);
      await wait(t, 800);
      rec('live', '라이브 버전 0.8.3 (v23.3)', /0\.8\.3 \(v23\.3\)/.test(await body(t)), '');
      await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
      await wait(t, 2400);
      const overflow = await t.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      rec('live', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);
      rec('live', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    }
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
    version: 'v23.3',
    base: BASE,
    ran_at: new Date().toISOString(),
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'v233-live-results.json'), JSON.stringify(summary, null, 1));
  console.log(`\n라이브 ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
