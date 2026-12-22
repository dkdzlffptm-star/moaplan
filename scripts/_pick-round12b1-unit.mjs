/**
 * 단위 12라운드 1차 표본 추출 — 11라운드(A13 3,369 포함 · 23,441/23,441) 완주 뒤 새 순환.
 * A10(실서버)을 뺀 22,437 풀 전체(A01~A09·A11~A13, A13 신설 풀 포함)에서 축별 비례 층화로 1,900건.
 * 11라운드와 같은 간격 표본이 되지 않도록 축 안에서 결정적 시드 셔플(0x12b1) 뒤 층화로 뽑는다.
 * 475×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round12b1-unit.mjs [--size 1900]
 *
 * 출력: qa-results/round12b1-ids.json / .txt / round12b1-chunk1~4-ids.txt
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
const SEED = Number(argOf('seed', '0x12b1'));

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
  path.join(RES, 'round12b1-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.110-r12b1',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: '없음(11라운드 100% 완주 뒤 12라운드 새 순환)',
      seed: SEED,
      round: 12,
      batch_no: 1,
      per: perClean,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round12b1-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round12b1-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round12b1: ${ids.length}건 · 풀 ${total}`);
console.log(JSON.stringify(perClean));
