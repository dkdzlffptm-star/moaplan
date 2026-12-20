/**
 * A10 실서버 13라운드 5차(완주) — 1,004 풀에서 13라운드 1~4차(720건)를 제외한 잔여 284건 **전수**.
 * 남은 것은 rls 가족뿐이다. 반반 나눠(142+142) 두 회차로 실행하고, 게스트 계정을 재사용해
 * 마지막에 delete_my_account 204 로 정리한다.
 *
 *   node scripts/_pick-round13b5.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });
const prev = new Set(
  ['a10-r13b1-ids.json', 'a10-r13b2-ids.json', 'a10-r13b3-ids.json', 'a10-r13b4-ids.json'].flatMap((f) =>
    JSON.parse(readFileSync(path.join(RES, f), 'utf8')).ids,
  ),
);
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const rest = cases.filter((c) => !prev.has(c.id));
if (rest.length !== 284) throw new Error(`잔여 ${rest.length}건 — 284건이 아니다`);
const per = {};
for (const c of rest) (per[c.family] ??= []).push(c.id);
const ids = rest.map((c) => c.id);
const half1 = [];
const half2 = [];
for (const family of Object.keys(per).sort()) per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
const meta = {
  size: ids.length,
  batch: 'v23.94-a10-r13b5',
  at: new Date().toISOString(),
  pool_total: cases.length,
  round: 13,
  batch_no: 5,
  excluded: 'a10-r13b1~r13b4 (720)',
  per_counts: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r13b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r13b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r13b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r13b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r13b5: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length}`);
console.log(meta.per_counts);
