/**
 * A10 실서버 10라운드 4차 표본 추출 — 1,004 풀에서 10라운드 1~3차(a10-r10b1+r10b2+r10b3, 540건)를 제외한
 * 잔여 464건에서 family 비례 층화로 180건.
 * family 안에서 1~3차가 쓰지 않은 자리에서 같은 간격으로 결정적으로 뽑는다.
 * 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round10b4.mjs
 *
 * 출력: qa-results/a10-r10b4-ids.json / .txt / a10-r10b4-chunk1-ids.txt / a10-r10b4-chunk2-ids.txt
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
]);

const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const rem = cases.filter((c) => !prev.has(c.id));
const SIZE = 180;
const fams = ['live.rls', 'live.rpc', 'live.limit'];
const remFam = Object.fromEntries(fams.map((f) => [f, rem.filter((c) => c.family === f).map((c) => c.id)]));
const remTotal = rem.length;

const WANT = {};
let assigned = 0;
for (const f of fams) {
  WANT[f] = Math.floor((SIZE * remFam[f].length) / remTotal);
  assigned += WANT[f];
}
const order = fams.slice().sort((a, b) => remFam[b].length - remFam[a].length);
let i = 0;
while (assigned < SIZE && i < 1000) {
  const f = order[i % order.length];
  if (WANT[f] < remFam[f].length) {
    WANT[f] += 1;
    assigned += 1;
  }
  i += 1;
}

const per = {};
for (const f of fams) {
  const src = remFam[f];
  const want = WANT[f];
  const step = src.length / want;
  per[f] = Array.from({ length: want }, (_, k) => src[Math.floor((k + 0.5) * step) % src.length]);
}
const ids = [...per['live.rls'], ...per['live.rpc'], ...per['live.limit']];

const half1 = [];
const half2 = [];
for (const family of fams) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.78-a10-r10b4',
  at: new Date().toISOString(),
  pool_total: cases.length,
  remaining_pool: remTotal,
  round: 10,
  batch_no: 4,
  excluded: 'a10-r10b1-ids.json + a10-r10b2-ids.json + a10-r10b3-ids.json',
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r10b4-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r10b4-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r10b4-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r10b4-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r10b4: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 잔여 풀 ${remTotal}`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
