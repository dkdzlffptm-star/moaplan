/**
 * A10 실서버 15라운드 6차(완주) 표본 — 15라운드 1~5차(900건)를 제외한 **잔여 전량(104건)**.
 * 52+52 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round15b6.mjs
 *
 * 출력: qa-results/a10-r15b6-ids.json / .txt / a10-r15b6-chunk1-ids.txt / a10-r15b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const allCases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const prev = new Set();
for (const f of ['a10-r15b1-ids.json', 'a10-r15b2-ids.json', 'a10-r15b3-ids.json', 'a10-r15b4-ids.json', 'a10-r15b5-ids.json']) {
  for (const id of JSON.parse(readFileSync(path.join(RES, f), 'utf8')).ids) prev.add(id);
}
const remaining = allCases.filter((c) => !prev.has(c.id));
const per = {};
for (const c of remaining) (per[c.family] ??= []).push(c.id);
for (const k of Object.keys(per)) per[k].sort();
const ids = Object.values(per).flat().sort();
const half1 = [];
const half2 = [];
for (const family of Object.keys(per)) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}
const perCounts = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length]));
const meta = {
  size: ids.length,
  batch: 'v23.108-a10-r15b6',
  at: new Date().toISOString(),
  pool_total: allCases.length,
  pool_remaining: remaining.length,
  round: 15,
  batch_no: 6,
  per_counts: perCounts,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r15b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r15b6-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r15b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r15b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r15b6: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${allCases.length} · 잔여 ${remaining.length}`);
console.log(perCounts);
