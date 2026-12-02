/** v18 배포 후 회귀 — 삭제 실행취소·영구삭제만 */
import { launch, persona, createPlan, addPlaceByMap, shot } from './qa-v99-lib.mjs';
const RUN = String(Date.now()).slice(-5);
const rec = { consoleErrors: [] };
const out = [];
const log = (s, ok, d = '') => { out.push(`${ok ? 'PASS' : 'FAIL'} · ${s} ${d}`); console.log(`${ok ? 'PASS' : 'FAIL'} · ${s}${d ? ` — ${d}` : ''}`); };
const browser = await launch();
const A = await persona(browser, rec, { name: `회귀${RUN}`, handle: `rg${RUN}` });
const p = A.page;
const count = () => p.locator('[data-testid="timeline-item-delete"]').count();
try {
  await createPlan(p, { title: `v18 회귀 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  await addPlaceByMap(p, '도톤보리');
  await addPlaceByMap(p, '오사카성');
  const n = await count();
  await p.getByTestId('timeline-item-delete').first().click();
  await p.waitForTimeout(600);
  const d = await count();
  await p.getByTestId('toast-action').click({ timeout: 6000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const u = await count();
  log('삭제 → 실행취소 복구(새 빌드)', d === n - 1 && u === n, `${n}→${d}→${u}`);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  log('실행취소 후 새로고침 유지', (await count()) === n, `${await count()}/${n}`);
  await p.getByTestId('timeline-item-delete').last().click();
  await p.waitForTimeout(6200);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  log('영구 삭제 유지', (await count()) === n - 1, `${await count()}`);
  await shot(p, 'v18_06_after_undo');
} catch (e) {
  log('회귀 예외', false, String(e).slice(0, 200));
} finally {
  const res = await fetch(`${process.env.SUPABASE_URL || ''}`).catch(() => null);
  // 계정 삭제
  const fs = await import('node:fs');
  const env = {};
  for (const line of fs.readFileSync('/workspace/work/moaplan/.env', 'utf8').split('\n')) { const m = line.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
  if (A.token) {
    const del = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${A.token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => ({ status: 'ERR' }));
    console.log('cleanup', del.status);
  }
  fs.writeFileSync('/workspace/work/moaplan/qa-results/v18-regress.json', JSON.stringify(out, null, 1));
  await browser.close().catch(() => {});
}
