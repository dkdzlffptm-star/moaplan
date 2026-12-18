/**
 * A10 실서버 9라운드 5차 표본 추출 — 1,004 풀에서 9라운드 1~4차(720)를 제외한 잔여 284건 전량
 * (live.rls 236 · live.rpc 48). 142+142 두 회차로 나눠 실행해 9라운드 A10 1,004/1,004 완주.
 * 게스트 3개 재사용 --no-cleanup · 마지막에 _a10-cleanup delete_my_account 204.
 *
 *   node scripts/_pick-round9b5.mjs
 *
 * 출력: qa-results/a10-r9b5-ids.json / .txt / a10-r9b5-chunk1-ids.txt / a10-r9b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const used = new Set();
for (let b = 1; b <= 4; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `a10-r9b${b}-ids.json`), 'utf8')).ids) used.add(id);
}
const allCases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const cases = allCases.filter((c) => !used.has(c.id));

const fams = [...new Set(cases.map((c) => c.family))].sort();
const per = {};
for (const f of fams) per[f] = cases.filter((c) => c.family === f).map((c) => c.id);
const ids = fams.flatMap((f) => per[f]);

/* 두 회차로 나눌 때 family가 한쪽에 몰리지 않도록 각 family 안에서 번갈아 배분한다. */
const half1 = [];
const half2 = [];
for (const f of fams) per[f].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));

const meta = {
  size: ids.length,
  batch: 'v23.74-a10-r9b5',
  at: new Date().toISOString(),
  pool_total: cases.length,
  round: 9,
  batch_no: 5,
  per_counts: Object.fromEntries(fams.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r9b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r9b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r9b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r9b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r9b5: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 잔여 풀 ${cases.length}`);
console.log(meta.per_counts);
