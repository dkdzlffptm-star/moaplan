/**
 * A10 실서버 31라운드 6차 — 31라운드 1~5차 900건 제외, 가족별 비례 층화로 180건을 새로 뽑는다.
 * 새 시드 0x31a6 · 가족 안 결정적 시드 셔플 후 짝/홀 두 회차(52+52)로 나눠 실행한다(게스트 최소 생성 후 두 회차 재사용 · 종료 시 delete_my_account 삭제).
 *
 *   node scripts/_pick-round31b1.mjs
 *
 * 출력: qa-results/a10-r31b6-ids.json / .txt / a10-r31b6-chunk1-ids.txt / a10-r31b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SIZE = 104;
const SEED = 0x31a6;
const ALL = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
/* 30라운드 1·2·3·4차 720건을 제외한 풀이다. */
/* 31라운드 6차 — 31라운드 5차까지 제외한 잔여 104건 전부를 새 시드로 뽑는다. */
const prev30 = new Set([...JSON.parse(readFileSync(path.join(RES, 'a10-r31b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r31b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r31b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r31b4-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r31b5-ids.json'), 'utf8')).ids]);
const casesAll = ALL.filter((c) => !prev30.has(c.id));

const families = [...new Set(casesAll.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, casesAll.filter((c) => c.family === f).map((c) => c.id)]));
const total = casesAll.length;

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
  let seed = (SEED ^ (family.length * 7919) ^ 0x9e37) >>> 0;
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
  batch: 'v23.198-a10-r31b6',
  at: new Date().toISOString(),
  pool_total: total,
  round: 31,
  batch_no: 5,
  seed: SEED,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r31b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r31b6-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r31b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r31b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r31b6: ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length}`);
