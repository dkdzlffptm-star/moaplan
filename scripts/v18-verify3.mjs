/** v18 검증3 — KRW 18만원 3인 N빵·최소이체 합 */
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, persona, createPlan, shot } from './qa-v99-lib.mjs';
const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const results = [];
const rec = (s, ok, d = '') => { results.push({ step: s, ok, detail: d }); console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${s}${d ? ` — ${d}` : ''}`); };
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
const rest = (t, q) => fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${t}` } }).then((r) => r.json());
const body = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const browser = await launch();
const accounts = [];
let failed = false;
let p, token, planId;
try {
  const A = await persona(browser, { consoleErrors: [] }, { name: `정산3인${RUN}`, handle: `s3${RUN}` });
  p = A.page; token = A.token; accounts.push({ name: A.name, token });
  planId = await createPlan(p, { title: `v18 3인정산 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await p.getByTestId('plan-subtab-split').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.getByTestId('plan-subtab-split').click({ timeout: 20000 });
  await p.waitForTimeout(1800);
  for (const name of ['지민', '현우']) {
    await p.getByTestId('split-member-add').click({ timeout: 12000 });
    await p.getByTestId('split-member-name').fill(name);
    await p.getByTestId('split-member-add-save').click({ timeout: 10000 });
    await p.waitForTimeout(1500);
  }
  await p.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 15000 });
  await p.waitForTimeout(1000);
  await p.getByLabel('항목명').fill('호텔 2박');
  await p.getByTestId('exp-currency-select').selectOption('KRW').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.getByTestId('exp-amount').fill('180000');
  await p.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 });
  await p.waitForTimeout(2600);
  const ex = await rest(token, `expenses?plan_id=eq.${planId}&select=id,title,amount,participant_ids`);
  const hotel = ex.find((x) => (x.title || '').includes('호텔 2박'));
  rec('3인 18만원 지출 저장', Boolean(hotel) && hotel.amount === 180000 && hotel.participant_ids.length === 3, JSON.stringify(hotel || {}).slice(0, 130));
  const t = await body(p);
  const shares = [...t.matchAll(/60,000원/g)].length;
  rec('1/N 60,000원 × 3 표시', shares >= 3, `${shares}회`);
  const transfers = await rest(token, `split_transfers?plan_id=eq.${planId}&select=*`).catch(() => []);
  rec('최소 이체 합계 = 지출 합계', Array.isArray(transfers) ? transfers.reduce((n, x) => n + (x.amount || 0), 0) === 180000 : false, `transfers=${JSON.stringify(transfers).slice(0, 120)}`);
  await shot(p, 'v18_split_3way');
} catch (e) {
  failed = true;
  rec('검증3 예외', false, String(e).slice(0, 220));
  if (p) await shot(p, 'v18_verify3_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', 'v18-verify3.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
  for (const a of accounts) {
    if (!a.token) continue;
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => ({ status: 'ERR' }));
    console.log(`cleanup ${a.name}: ${res.status}`);
  }
  console.log(`\n=== v18 검증3 === 통과 ${results.filter((r) => r.ok === true).length} · 실패 ${results.filter((r) => r.ok === false).length}`);
  await browser.close().catch(() => {});
  process.exit(failed ? 1 : 0);
}
