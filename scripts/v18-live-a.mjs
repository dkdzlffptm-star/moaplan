/**
 * v18 라이브 실측 A — 일정/데이터 안전성 (제미나이 TC-04·05·06·10·11·24·37·49)
 *   node scripts/v18-live-a.mjs
 */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, addPlaceByMap, shot } from './qa-v99-lib.mjs';

const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const results = [];
const consoleErrors = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const rest = async (token, q) =>
  fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${q}`, {
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  }).then((r) => r.json());
const body = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const itemCount = (page) => page.locator('[data-testid="timeline-item-delete"]').count();

const browser = await launch();
const accounts = [];
const libRec = { consoleErrors };
let page;
let token = '';
let planId = '';
let failed = false;

async function openPlaceForm(p) {
  await p.getByTestId('timeline-add-place').click({ timeout: 20000 });
  await p.waitForTimeout(900);
  await p.getByRole('button', { name: /내 장소 직접 입력/ }).click({ timeout: 12000 });
  await p.locator('#place-title').waitFor({ timeout: 10000 });
}
async function addCustomPlace(p, title, memo = '') {
  await openPlaceForm(p);
  await p.locator('#place-title').fill(title);
  if (memo) await p.getByPlaceholder('예) 웨이팅 30분, 2층 창가 자리').fill(memo);
  await p.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 15000 });
  await p.waitForTimeout(2600);
}

try {
  const A = await persona(browser, libRec, { name: `검증A${RUN}`, handle: `qaA${RUN}` });
  page = A.page;
  token = A.token;
  accounts.push({ role: 'A', name: `검증A${RUN}`, token });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  rec('게스트 A 가입·프로필', Boolean(token));

  planId = await createPlan(page, { title: `v18 데이터검증 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  rec('여행 일정 생성', Boolean(planId), planId);

  // ── TC-11 메모 핀 ──
  await page.getByTestId('timeline-add-memo').click({ timeout: 15000 });
  await page.getByTestId('memo-text').fill('유모차 대여 가능');
  await page.getByTestId('memo-save').click({ timeout: 10000 });
  await page.waitForTimeout(2500);
  rec('TC-11 메모 핀 저장·📝 배지', (await page.getByTestId('item-memo-pin').count()) > 0);

  await addCustomPlace(page, '오사카성', '천수각 8층 전망');
  const before = await itemCount(page);
  rec('장소 2건(메모 핀+장소)', before === 2, `${before}건`);

  // ── TC-04 실수 삭제 5초 실행취소 ──
  await page.getByTestId('timeline-item-delete').first().click({ timeout: 10000 });
  await page.waitForTimeout(700);
  const afterDelete = await itemCount(page);
  const toastText = await body(page);
  await page.getByTestId('toast-action').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const afterUndo = await itemCount(page);
  rec('TC-04 삭제 즉시 반영', afterDelete === before - 1, `${before}→${afterDelete}`);
  rec('TC-04 실행취소 복구', afterUndo === before, `${afterDelete}→${afterUndo} · 토스트=${toastText.match(/삭제[^]{0,30}/)?.[0] || ''}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3800);
  const afterReload = await itemCount(page);
  rec('TC-04 실행취소 후 서버에도 유지', afterReload === before, `새로고침 후 ${afterReload}/${before}`);

  // ── TC-06 수정 중 이탈 확인 (오사카성 수정) ──
  await page.getByText('오사카성', { exact: true }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const editOpen = (await page.locator('#place-title').count()) > 0;
  if (editOpen) {
    await page.getByPlaceholder('예) 웨이팅 30분, 2층 창가 자리').fill('수정중 이탈 테스트');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
    const confirmShown = (await page.getByTestId('place-discard').count()) > 0;
    rec('TC-06 수정 중 시트 이탈 시 확인', confirmShown, confirmShown ? '' : (await body(page)).slice(0, 90));
    if (confirmShown) {
      await page.getByRole('button', { name: '계속 작성' }).click({ timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(700);
      await page.getByTestId('place-discard').click({ timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      const t = await body(page);
      rec('TC-06 작성 취소 시 원래 메모 유지', /천수각 8층 전망/.test(t) && !/수정중 이탈 테스트/.test(t));
    }
  } else {
    rec('TC-06 수정 중 시트 이탈 시 확인', null, '수정 시트가 열리지 않음');
  }

  // ── TC-05 5초 경과 후 영구 삭제 ──
  const beforePerm = await itemCount(page);
  await page.getByTestId('timeline-item-delete').last().click({ timeout: 10000 });
  await page.waitForTimeout(6200);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3800);
  const permanent = await itemCount(page);
  rec('TC-05 5초 후 영구 삭제(새로고침 유지)', permanent === beforePerm - 1, `${beforePerm}→${permanent}`);

  // ── TC-49 XSS ──
  await page.evaluate(() => { delete window.__xss; });
  await addCustomPlace(page, '<img src=x onerror="window.__xss=1">');
  const xss = await page.evaluate(() => window.__xss);
  rec('TC-49 XSS 문자열 실행 차단', xss === undefined, `window.__xss=${String(xss)}`);
  rec('TC-49 이스케이프 렌더', (await body(page)).includes('<img src=x'), '');

  // ── TC-10 검색 경계 입력 ──
  await page.getByTestId('timeline-add-place').click({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.getByPlaceholder('장소명, 지역으로 검색 (예: 성수 카페)').fill('ㄱ'.repeat(120) + '🙂🙂');
  await page.waitForTimeout(4500);
  rec('TC-10 120자·이모지 검색 크래시 없음', (await page.locator('body').count()) > 0 && (await body(page)).includes('장소'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  await page.getByTestId('place-discard').click({ timeout: 4000 }).catch(() => undefined);
  await page.waitForTimeout(800);

  // ── TC-37 항공편 ──
  const addFlight = async () => {
    const chip = page.getByTestId('quick-chip-flight');
    if (await chip.count()) {
      await chip.click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(800);
    }
    if (!(await page.locator('#fl-lookup').count())) {
      await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click({ timeout: 10000 });
      await page.waitForTimeout(800);
    }
    await page.locator('#fl-lookup').fill('KE723');
    await page.getByRole('button', { name: /번호 조회/ }).click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(600);
    await page.getByLabel('출발 시간').fill('09:00').catch(() => undefined);
    await page.getByLabel('도착 시간').fill('10:50').catch(() => undefined);
    await page.getByRole('button', { name: /항공편 번호 카드 등록/ }).click({ timeout: 15000 });
    await page.waitForTimeout(3400);
  };
  await addFlight();
  let t = await body(page);
  rec('TC-37 KE723 → 인천·간사이 공항 자동 일정', /인천국제공항/.test(t) && /간사이국제공항/.test(t), '');
  const cnt1 = (t.match(/인천국제공항/g) || []).length;
  await addFlight();
  t = await body(page);
  const cnt2 = (t.match(/인천국제공항/g) || []).length;
  rec('TC-37 같은 편 재등록 시 중복 없음', cnt2 === cnt1, `${cnt1}→${cnt2}`);

  // ── TC-24 플랜B 교체·복원 ──
  await addPlaceByMap(page, '오사카성');
  await page.waitForTimeout(1500);
  const rows = await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,address,memo,day_index,time,sort_order&order=day_index,sort_order`);
  const target = rows.find((r) => r.title === '오사카성');
  const planBBtn = page.getByRole('button', { name: /플랜 B/ }).last();
  if (target && (await planBBtn.count())) {
    await planBBtn.click({ timeout: 10000 });
    await page.waitForTimeout(2400);
    const sheetText = await body(page);
    rec('TC-24 플랜B 시트 대상 확인', /현재: 오사카성/.test(sheetText), sheetText.match(/현재: [^(]{0,30}/)?.[0] || '');
    await shot(page, 'A_planb_sheet');
    const option = page.getByRole('button', { name: '교체' }).first();
    await option.click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
    const afterSwap = await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,address,memo&order=day_index`);
    const swapped = afterSwap.find((r) => (r.memo || '').includes('[플랜 B 교체]')) || afterSwap.find((r) => r.id === target.id);
    rec('TC-24 플랜B 교체 실행', Boolean(swapped && (swapped.memo || '').includes('[플랜 B 교체]')), (swapped?.title || '') + ' / ' + sheetText.slice(0, 40));
    if (swapped && (swapped.memo || '').includes('[플랜 B 교체]')) {
      const coordKept = swapped.lat === target.lat && swapped.lng === target.lng;
      const addrKept = (swapped.address || '') === (target.address || '');
      rec(
        'TC-24 교체 후 지도 좌표·주소가 새 장소와 불일치',
        !(coordKept || addrKept === false),
        `좌표 유지=${coordKept} · 주소 유지=${addrKept} · title="${swapped.title}" lat=${swapped.lat} addr=${(swapped.address || '').slice(0, 30)}`,
      );
      await shot(page, 'A_planb_swapped');
      await page.getByTestId('toast-action').click({ timeout: 6000 }).catch(() => undefined);
      await page.waitForTimeout(2500);
      const restored = await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,memo&order=day_index`);
      const row = restored.find((r) => r.id === target.id);
      rec('TC-24 원래 일정 복원(제목·메모)', row?.title === '오사카성' && !(row?.memo || '').includes('[플랜 B'), `${row?.title} / ${row?.memo || ''}`);
    }
  } else {
    rec('TC-24 플랜B 진입', null, `target=${Boolean(target)} btn=${await planBBtn.count()}`);
  }

  await shot(page, 'A_final');
} catch (error) {
  failed = true;
  rec('A 예외', false, String(error).slice(0, 260));
  if (page) await shot(page, 'A_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(
    path.join(ROOT, 'qa-results', 'v18-live-a.json'),
    JSON.stringify({ at: new Date().toISOString(), planId, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 30) }, null, 1),
  );
  for (const a of accounts) {
    if (!a.token) continue;
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => ({ status: 'ERR' }));
    console.log(`cleanup ${a.name}: ${res.status}`);
  }
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  const skip = results.filter((r) => r.ok === null).length;
  console.log(`\n=== v18-A 요약 === 통과 ${pass} · 실패 ${fail} · 건너뜀 ${skip}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
