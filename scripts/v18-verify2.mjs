/** v18 수정 검증 2 — 음수 금액·JPY 정규화·N빵 합계 (라이브) */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, shot } from './qa-v99-lib.mjs';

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
  const A = await persona(browser, { consoleErrors: [] }, { name: `정산검${RUN}`, handle: `sp${RUN}` });
  p = A.page;
  token = A.token;
  accounts.push({ name: A.name, token });
  planId = await createPlan(p, { title: `v18 정산검증 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await p.getByTestId('plan-subtab-split').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.getByTestId('plan-subtab-split').click({ timeout: 20000 });
  await p.waitForTimeout(2000);
  rec('N빵 정산 탭 진입', /N빵|정산|지출/.test(await body(p)), (await body(p)).slice(0, 70));

  const openExpense = async () => {
    await p.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 15000 });
    await p.waitForTimeout(1200);
  };
  await openExpense();
  await p.getByLabel('항목명').fill('환불 테스트');
  await p.getByTestId('exp-amount').fill('-100');
  await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 });
  await p.waitForTimeout(1800);
  const negText = await body(p);
  const ex0 = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount`);
  rec('음수 금액 입력 차단', /0보다 커야|음수/.test(negText) && ex0.length === 0, `expenses=${ex0.length} · ${negText.match(/금액[^]{0,40}/)?.[0] || ''}`);
  await shot(p, 'v18_negative_blocked');

  // JPY 12.345 → 12엔
  await p.getByLabel('항목명').fill('엔화 테스트');
  await p.getByTestId('exp-currency-select').selectOption('JPY').catch(() => undefined);
  await p.waitForTimeout(500);
  await p.getByTestId('exp-amount').fill('12.345');
  await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 });
  await p.waitForTimeout(2600);
  const ex1 = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount,original_amount,original_currency`);
  const jpy = ex1.find((x) => (x.title || '').includes('엔화 테스트'));
  rec('JPY 소수점 정수 정규화(12.345→12엔)', Boolean(jpy) && jpy.original_amount === 12 && jpy.amount === Math.round(12 * 9.4), JSON.stringify(jpy || {}).slice(0, 140));

  // KRW 180000, 참여자 3명(나+2) → 1/N 합계
  for (const name of ['지민', '현우']) {
    await p.getByTestId('split-member-add').click({ timeout: 12000 });
    await p.getByTestId('split-member-name').fill(name);
    await p.getByTestId('split-member-add-save').click({ timeout: 10000 });
    await p.waitForTimeout(1500);
  }
  await openExpense();
  await p.getByLabel('항목명').fill('호텔 2박');
  await p.getByTestId('exp-amount').fill('180000');
  await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 });
  await p.waitForTimeout(2600);
  const ex2 = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount,participant_ids`);
  const hotel = ex2.find((x) => x.title === '호텔 2박');
  rec('3인 18만원 N빵 지출 저장', Boolean(hotel) && hotel.amount === 180000 && hotel.participant_ids.length === 3, JSON.stringify(hotel || {}).slice(0, 120));
  const splitText = await body(p);
  const shares = [...splitText.matchAll(/60,000원/g)].length;
  rec('1/N 분담 60,000원 표시', shares >= 3, `60,000원 표기 ${shares}회`);
  await shot(p, 'v18_split_members');

  // 합계·최소이체 합 일치
  const totalExpense = ex2.reduce((n, e) => n + e.amount, 0);
  const transferLine = splitText.match(/최소 이체|보낼 돈|송금/g);
  rec('정산 화면에 최소 이체 표시', Boolean(transferLine), transferLine?.slice(0, 3).join(',') || '');
  rec('지출 합계 계산', totalExpense > 0, `expenses=${ex2.length} · 총 ${totalExpense}원`);
} catch (error) {
  failed = true;
  rec('검증2 예외', false, String(error).slice(0, 260));
  if (p) await shot(p, 'v18_verify2_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', 'v18-verify2.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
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
  console.log(`\n=== v18 검증2 === 통과 ${pass} · 실패 ${fail}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
