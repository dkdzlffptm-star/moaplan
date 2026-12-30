/**
 * 단위 17라운드 11차 표본 추출 — 17라운드 1~10차(20,100건)를 제외한 풀(5,137)에서 축별 비례 층화로 1,900건(새 seed 0x17a11).
 * 1~10차 20,100건 제외 · 중복 0 · 317×6 청크로 --only 순차 실행.
 * 
 *
 *   node scripts/_pick-round17b11-unit.mjs
 *
 * 출력: qa-results/round17b11-ids.json / .txt / round17b11-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const NEW_SIZE = 1900;
const SEED = 0x17a11;

const full = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  full[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id);
}
const axes = Object.keys(full).sort();
const total = axes.reduce((n, a) => n + full[a].length, 0);

const PREV = new Set([...JSON.parse(readFileSync(path.join(RES, 'round17b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b4-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b5-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b6-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b7-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b8-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b9-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round17b10-ids.json'), 'utf8')).ids]);
const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !PREV.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - PREV.size) throw new Error(`풀 계산 불일치 ${totalPool}`);

const target = {};
let picked = 0;
const rema = [];
for (const axis of axes) {
  const exact = (NEW_SIZE * pool[axis].length) / totalPool;
  target[axis] = Math.floor(exact);
  picked += target[axis];
  rema.push([axis, exact - target[axis]]);
}
rema.sort((a, b) => b[1] - a[1]);
let ri = 0;
while (picked < NEW_SIZE) {
  target[rema[ri % rema.length][0]] += 1;
  picked += 1;
  ri += 1;
}
const byAxis = {};
for (const axis of axes) {
  let seed = (SEED ^ (axis.length * 7919) ^ (axis.charCodeAt(1) * 104729) ^ (axis.charCodeAt(2) * 1299709)) >>> 0;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = pool[axis].slice();
  for (let k = arr.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rnd() * (k + 1));
    [arr[k], arr[j]] = [arr[j], arr[k]];
  }
  const want = target[axis];
  const step = want > 0 ? arr.length / want : 0;
  const out = [];
  for (let k = 0; k < want; k += 1) out.push(arr[Math.min(arr.length - 1, Math.floor((k + 0.5) * step))]);
  byAxis[axis] = out.sort();
}
const ids = axes.flatMap((axis) => byAxis[axis]);
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round17b11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.170-r17b11',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `17라운드 1~10차 20,100건 제외 · 비A10 풀 ${totalPool} · 새 seed 0x17a11`,
      seed: SEED,
      round: 17,
      batch_no: 11,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round17b11-ids.txt'), ids.join('\n'));
const CHUNKS = 6;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round17b11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round17b11: ${ids.length}건 · 풀 ${totalPool} · 6청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
