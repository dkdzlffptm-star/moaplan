/**
 * 단위 단위 10라운드 9차 표본 추출 — 10라운드 1~8차(각 1,900 · 15,200)를 제외한 잔여 3,868건에서 축별 비례 층화로 1,900건.
 * 10라운드 1~8차(round10b1~round10b8) id 를 빼고, 축 안에서 결정적 시드 셔플(0x10b9) 뒤 균등 간격으로 뽑는다.
 * 475×4 청크 --only 로 실행한다(누적 15,200/19,068).
 *
 *   node scripts/_pick-round10b9-unit.mjs [--size 1900]
 *
 * 출력: qa-results/round10b9-ids.json / .txt / round10b9-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const args = process.argv.slice(2);
const argOf = (n, d = '') => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const SIZE = Number(argOf('size', '1900'));
const SEED = Number(argOf('seed', '0x10b9'));

/* 10라운드 1~8차(round10b1~round10b8) id 는 잔여 풀에서 제외한다. */
const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'round10b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b3-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b4-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b5-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b6-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b7-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round10b8-ids.json'), 'utf8')).ids,
]);
const full = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  full[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id)
    .filter((id) => !prev.has(id));
}
const axes = Object.keys(full).sort();
const total = axes.reduce((n, a) => n + full[a].length, 0);

/* 축별 비례 목표. 반올림 잔여는 풀이 큰 축부터 1건씩. */
const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.floor((SIZE * full[axis].length) / total);
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => full[b].length - full[a].length);
let i = 0;
while (picked < SIZE && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < full[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}

/* 축 안에서 결정적 시드 셔플(같은 풀에서 새 표본이 되게) 뒤 균등 간격으로 뽑는다. */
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
  const arr = full[axis].slice();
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
const perClean = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: byAxis[axis].length }]));

writeFileSync(
  path.join(RES, 'round10b9-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.102-r10b9',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: 'round10b1~round10b8 제외(15,200) — 잔여 3,868에서 재층화',
      seed: SEED,
      round: 10,
      batch_no: 9,
      per: perClean,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round10b9-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round10b9-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round10b9: ${ids.length}건 · 풀 ${total}`);
console.log(JSON.stringify(perClean));
