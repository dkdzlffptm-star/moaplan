/**
 * 9라운드 9차(단위) 표본 추출 — A10(실서버)을 뺀 19,068 풀에서 9라운드 1~8차(15,200건, round9b1~round9b8)를
 * 제외한 잔여 3,868건에서 축별 비례 층화로 1,900건. 475×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round9b9-unit.mjs [--size 1900]
 *
 * 출력: qa-results/round9b9-ids.json / .txt / round9b9-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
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

const prevFiles = ['round9b1-ids.json', 'round9b2-ids.json', 'round9b3-ids.json', 'round9b4-ids.json', 'round9b5-ids.json', 'round9b6-ids.json', 'round9b7-ids.json', 'round9b8-ids.json'];
const prev = new Set(
  prevFiles.flatMap((f) => {
    const p = path.join(RES, f);
    return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).ids : [];
  }),
);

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

const byAxis = {};
for (const axis of axes) {
  const src = full[axis];
  const want = target[axis];
  const step = want > 0 ? src.length / want : 0;
  const out = [];
  for (let k = 0; k < want; k += 1) out.push(src[Math.min(src.length - 1, Math.floor((k + 0.5) * step))]);
  byAxis[axis] = out;
}
const ids = axes.flatMap((axis) => byAxis[axis]);
const perClean = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: byAxis[axis].length }]));

writeFileSync(
  path.join(RES, 'round9b9-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.92-r9b9',
      at: new Date().toISOString(),
      pool_total: total + prev.size,
      remaining_after_r9b1to7: total,
      excluded: 'round9b1~round9b8 (8×1900=15200)',
      round: 9,
      batch_no: 8,
      per: perClean,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round9b9-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round9b9-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round9b9: ${ids.length}건 · 잔여 풀 ${total} (전체 ${total + prev.size})`);
console.log(JSON.stringify(perClean));
