/**
 * A10 실서버 25라운드 6차(완주) — 25라운드 1~5차 900건을 제외한 잔여 풀(104) 전량.
 * 가족 안 결정적 시드 셔플(0x25b6) 후 짝/홀 두 회차로 나눠 실행한다.
 *
 *   node scripts/_pick-round25b4.mjs
 *
 * 출력: qa-results/a10-r25b6-ids.json / .txt / a10-r25b6-chunk1-ids.txt / a10-r25b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SIZE = 104;
const SEED = 0x25b6;
const casesAll = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const PREV = new Set([...JSON.parse(readFileSync(path.join(RES, 'a10-r25b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r25b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r25b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r25b4-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r25b5-ids.json'), 'utf8')).ids]);
const cases = casesAll.filter((c) => !PREV.has(c.id));
const families = [...new Set(cases.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, cases.filter((c) => c.family === f).map((c) => c.id)]));
const total = cases.length;

const target = {};
let picked = 0;
const rema = [];
for (const family of families) {
  const exact = (SIZE * byFamily[family].length) / total;
  target[family] = Math.floor(exact);
  picked += target[family];
  rema.push([family, exact - target[family]]);
}
rema.sort((a, b) => b[1] - a[1]);
let ri = 0;
while (picked < SIZE) {
  target[rema[ri % rema.length][0]] += 1;
  picked += 1;
  ri += 1;
}

const per = {};
for (const family of families) {
  let seed = (SEED ^ (family.length * 7919)) >>> 0;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = byFamily[family].slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const want = target[family];
  const step = arr.length / want;
  const out = [];
  for (let k = 0; k < want; k += 1) out.push(arr[Math.min(arr.length - 1, Math.floor((k + 0.5) * step))]);
  per[family] = out.sort();
}
const ids = families.flatMap((f) => per[f]);
if (ids.length !== SIZE || new Set(ids).size !== SIZE) throw new Error(`표본 이상: ${ids.length} / unique ${new Set(ids).size}`);

const half1 = [];
const half2 = [];
for (const family of families) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.163-a10-r25b6',
  at: new Date().toISOString(),
  pool_total: total,
  round: 25,
  batch_no: 6,
  seed: SEED,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r25b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r25b6-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r25b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r25b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r25b6: ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length}`);
