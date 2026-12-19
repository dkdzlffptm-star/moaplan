/**
 * 8라운드 8차(단위) 표본 추출 — 19,068(비A10) 풀에서 8라운드 1~7차(round8b1+…+round8b7, 14,900건)를
 * 제외한 잔여 4,168건에서 축별 비례 층화로 2,000건. 축 안에서는 앞 회차가 쓰지 않은 자리에서 같은 간격으로
 * 결정적으로 뽑는다. 500×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round8b8-unit.mjs [--size 2000]
 *
 * 출력: qa-results/round8b8-ids.json / .txt / round8b8-chunk1~4-ids.txt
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
const SIZE = Number(argOf('size', '2000'));

const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'round8b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b3-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b4-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b5-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b6-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'round8b7-ids.json'), 'utf8')).ids,
]);
const all = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  all[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id);
}
const axes = Object.keys(all).sort();
const avail = {};
for (const axis of axes) avail[axis] = all[axis].filter((id) => !prev.has(id));
const total = axes.reduce((n, a) => n + avail[a].length, 0);

const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.floor((SIZE * avail[axis].length) / total);
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => avail[b].length - avail[a].length);
let i = 0;
while (picked < SIZE && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < avail[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}

const byAxis = {};
for (const axis of axes) {
  const src = avail[axis];
  const want = target[axis];
  const step = want > 0 ? src.length / want : 0;
  const out = [];
  for (let k = 0; k < want; k += 1) out.push(src[Math.floor((k + 0.5) * step)]);
  byAxis[axis] = out;
}
const ids = axes.flatMap((axis) => byAxis[axis]);
const per = Object.fromEntries(
  axes.map((axis) => [axis, { total: all[axis].length, excluded: all[axis].length - avail[axis].length, remaining: avail[axis].length, picked: byAxis[axis].length }]),
);

writeFileSync(
  path.join(RES, 'round8b8-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.81-r8b8',
      at: new Date().toISOString(),
      pool_total: total,
      round: 8,
      batch_no: 8,
      excluded: 'round8b1-ids.json + round8b2-ids.json + round8b3-ids.json + round8b4-ids.json + round8b5-ids.json + round8b6-ids.json + round8b7-ids.json',
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round8b8-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round8b8-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round8b8: ${ids.length}건 · 잔여 풀 ${total}`);
console.log(Object.fromEntries(axes.map((a) => [a, byAxis[a].length])));
