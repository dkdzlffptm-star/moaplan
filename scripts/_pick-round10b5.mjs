/**
 * A10 실서버 10라운드 5차 표본 추출(잔여 전량) — 1,004 풀에서 10라운드 1~4차(a10-r10b1..b4, 720건)를 제외한
 * 잔여 284건 전량. family 별로 홀/짝을 나눠 142+142 두 회차로 실행한다
 * (게스트 3개 재사용 --no-cleanup · 마지막에 _a10-cleanup delete_my_account 204).
 *
 *   node scripts/_pick-round10b5.mjs
 *
 * 출력: qa-results/a10-r10b5-ids.json / .txt / a10-r10b5-chunk1-ids.txt / a10-r10b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r10b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r10b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r10b3-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r10b4-ids.json'), 'utf8')).ids,
]);

const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const rem = cases.filter((c) => !prev.has(c.id));
const SIZE = rem.length;
const fams = ['live.rls', 'live.rpc', 'live.limit'];
const per = {};
for (const f of fams) per[f] = rem.filter((c) => c.family === f).map((c) => c.id);
const ids = [...per['live.rls'], ...per['live.rpc'], ...per['live.limit']];

const half1 = [];
const half2 = [];
for (const family of fams) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.79-a10-r10b5',
  at: new Date().toISOString(),
  pool_total: cases.length,
  remaining_pool: rem.length,
  round: 10,
  batch_no: 5,
  excluded: 'a10-r10b1-ids.json + a10-r10b2-ids.json + a10-r10b3-ids.json + a10-r10b4-ids.json',
  per_counts: Object.fromEntries(fams.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r10b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r10b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r10b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r10b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r10b5: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 잔여 풀 ${rem.length}`);
console.log(Object.fromEntries(fams.map((f) => [f, per[f].length])));
