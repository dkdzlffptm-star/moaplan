/** v18 TC-42 — 비참여 계정이 남의 일정 URL로 접근할 수 있는가 */
import { launch, persona, createPlan, addPlaceByMap, shot } from './qa-v99-lib.mjs';
const RUN = String(Date.now()).slice(-5);
const rec = { consoleErrors: [] };
const browser = await launch();
const accounts = [];
const fs = await import('node:fs');
const env = {};
for (const line of fs.readFileSync('/workspace/work/moaplan/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
const out = [];
const log = (s, ok, d = '') => { out.push(`${ok ? 'PASS' : 'FAIL'} · ${s} ${d}`); console.log(`${ok ? 'PASS' : 'FAIL'} · ${s}${d ? ` — ${d}` : ''}`); };
try {
  const A = await persona(browser, rec, { name: `주인A${RUN}`, handle: `oa${RUN}` });
  accounts.push(A);
  const planId = await createPlan(A.page, { title: `v18 접근제어 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await addPlaceByMap(A.page, '도톤보리');
  await A.page.waitForTimeout(1200);
  const C = await persona(browser, rec, { name: `외부인${RUN}`, handle: `oc${RUN}` });
  accounts.push(C);
  await C.page.goto(`https://dkdzlffptm-star.github.io/moaplan/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await C.page.waitForTimeout(5000);
  const text = (await C.page.locator('body').innerText()).replace(/\s+/g, ' ');
  const leaked = /도톤보리|오사카성|숙소/.test(text);
  log('TC-42 비참여 계정 접근 시 일정 내용 미노출', !leaked, text.slice(0, 100));
  await shot(C.page, 'v18_07_outsider');
} catch (e) {
  log('TC-42 예외', false, String(e).slice(0, 200));
} finally {
  for (const a of accounts) {
    if (!a.token) continue;
    const d = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => ({ status: 'ERR' }));
    console.log('cleanup', a.name, d.status);
  }
  fs.writeFileSync('/workspace/work/moaplan/qa-results/v18-access.json', JSON.stringify(out, null, 1));
  await browser.close().catch(() => {});
}
