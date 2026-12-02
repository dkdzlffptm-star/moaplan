/**
 * v18 수정 검증 — 플랜B 좌표·삭제 확정·음수 금액 (라이브)
 */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, addPlaceByMap, shot } from './qa-v99-lib.mjs';

const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const rest = (token, q) =>
  fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } }).then((r) => r.json());
const body = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const browser = await launch();
const accounts = [];
let failed = false;
let p;
let token;
let planId;

try {
  const A = await persona(browser, { consoleErrors: [] }, { name: `수정검${RUN}`, handle: `fx${RUN}` });
  p = A.page;
  token = A.token;
  accounts.push({ name: A.name, token });
  planId = await createPlan(p, { title: `v18 수정검증 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });

  // ── 플랜B: 좌표가 새 장소로 바뀌거나 비워지는지 ──
  await addPlaceByMap(p, '오사카성');
  await p.waitForTimeout(1200);
  const before = (await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,address,memo`)).find((r) => r.title === '오사카성');
  await p.getByRole('button', { name: /플랜 B/ }).last().click({ timeout: 10000 });
  await p.waitForTimeout(2200);
  await p.getByRole('button', { name: '교체' }).first().click({ timeout: 10000 });
  await p.waitForTimeout(4500);
  const rows = await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,address,memo`);
  const swapped = rows.find((r) => (r.memo || '').includes('[플랜 B 교체]'));
  const t = await body(p);
  rec('플랜B 교체 후 안내 문구', /지도 위치/.test(t) || /지도 위치도 옮겼/.test(t), t.match(/플랜 B[^]{0,40}/)?.[0] || '');
  const geoMoved = swapped && (swapped.lat === null || swapped.lat !== before?.lat);
  rec('플랜B 교체 후 구 장소 좌표 잔존 없음', Boolean(geoMoved), `before lat=${before?.lat} → ${swapped?.lat} / addr=${(swapped?.address || '').slice(0, 30)}`);
  await shot(p, 'v18_planb_geo');
  await p.getByTestId('toast-action').click({ timeout: 6000 }).catch(() => undefined);
  await p.waitForTimeout(2500);
  const restored = (await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title,lat,lng,address,memo`)).find((r) => r.id === before?.id);
  rec('플랜B 복원 시 좌표까지 원복', restored?.lat === before?.lat && restored?.title === '오사카성', `${restored?.lat} / ${restored?.title}`);

  // ── 삭제 후 즉시 이탈: 5초 뒤 삭제 확정 ──
  await addPlaceByMap(p, '신세카이');
  await p.waitForTimeout(1500);
  const targetRow = (await rest(token, `plan_items?plan_id=eq.${planId}&select=id,title`)).find((r) => r.title === '신세카이');
  const countBefore = (await rest(token, `plan_items?plan_id=eq.${planId}&select=id`)).length;
  await p.getByTestId('timeline-item-delete').last().click({ timeout: 10000 });
  await p.waitForTimeout(400);
  // 실행취소를 누르지 않고 바로 다른 화면으로 이동
  await p.goto('https://dkdzlffptm-star.github.io/moaplan/#/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(6500);
  const left = (await rest(token, `plan_items?plan_id=eq.${planId}&select=id`)).length;
  rec('5초 대기 중 화면 이탈해도 삭제 확정', left === countBefore - 1, `${countBefore}→${left} (${targetRow?.title || ''})`);

  // ── 음수 금액 차단 ──
  await p.goto(`https://dkdzlffptm-star.github.io/moaplan/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3800);
  await p.getByTestId('plan-subtab-split').click({ timeout: 12000 });
  await p.waitForTimeout(1600);
  await p.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 12000 });
  await p.waitForTimeout(1000);
  await p.getByLabel('항목명').fill('환불 테스트');
  await p.getByTestId('exp-amount').fill('-100');
  await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 10000 });
  await p.waitForTimeout(1800);
  const negText = await body(p);
  const expenses = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount`);
  rec('음수 금액 입력 차단', /0보다 커야|음수/.test(negText) && expenses.length === 0, `expenses=${expenses.length} · ${negText.match(/금액[^]{0,40}/)?.[0] || ''}`);
  await shot(p, 'v18_negative_blocked');

  // ── JPY 소수점 정규화 ──
  if (await p.getByTestId('exp-amount').count()) {
    await p.getByLabel('항목명').fill('엔화 테스트');
    await p.getByTestId('exp-currency-select').selectOption('JPY').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.getByTestId('exp-amount').fill('12.345');
    await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 10000 });
    await p.waitForTimeout(2200);
    const list = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount,original_amount,original_currency`);
    const jpy = list.find((x) => (x.title || '').includes('엔화 테스트'));
    rec('JPY 소수점은 정수로 정규화(12.345→12엔)', Boolean(jpy) && jpy.original_amount === 12, JSON.stringify(jpy || {}).slice(0, 120));
  } else {
    rec('JPY 정규화', null, '지출 시트가 닫혀 확인 불가');
  }
} catch (error) {
  failed = true;
  rec('검증 예외', false, String(error).slice(0, 260));
  if (p) await shot(p, 'v18_verify_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', 'v18-verify.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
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
  console.log(`\n=== v18 수정검증 === 통과 ${pass} · 실패 ${fail} · 건너뜀 ${skip}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
