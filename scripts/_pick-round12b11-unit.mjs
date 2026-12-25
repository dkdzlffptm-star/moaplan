/**
 * 단위 12라운드 11차 표본 추출 — 12라운드 1~10차(r12b1~r12b10 합 20,100건)를
 * 제외한 잔여 풀에서 축별 비례 층화로 1,900건. A10(실서버) 제외 풀(A01~A09·A11~A13).
 * 1·2차와 같은 간격 표본이 되지 않도록 축 안에서 결정적 시드 셔플(0x12b11) 뒤 균등 간격으로 뽑는다.
 * 475×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round12b11-unit.mjs [--size 1900]
 *
 * 출력: qa-results/round12b11-ids.json / .txt / round12b11-chunk1~4-ids.txt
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
const SEED = Number(argOf('seed', '0x12b11'));

const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'round12b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b3-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b4-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b5-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b6-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b7-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b8-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b9-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round12b10-ids.json'), 'utf8')).ids,
]);

const full = {};
let prevInPool = 0;
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  full[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id)
    .filter((id) => {
      if (prev.has(id)) {
        prevInPool += 1;
        return false;
      }
      return true;
    });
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
const overlap = ids.filter((id) => prev.has(id)).length;
if (overlap !== 0) throw new Error(`1~10차와 겹침 ${overlap}`);
const perClean = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: byAxis[axis].length }]));

writeFileSync(
  path.join(RES, 'round12b11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.126-r12b10',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `12라운드 1~10차(r12b1~r12b10) 합 20,100건 중 잔여 풀에서 제외 ${prevInPool}건`, 
      seed: SEED,
      round: 12,
      batch_no: 11,
      per: perClean,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round12b11-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round12b11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round12b11: ${ids.length}건 · 잔여 풀 ${total} (제외 ${prevInPool}) · 1~10차 겹침 ${overlap}`);
console.log(JSON.stringify(perClean));
