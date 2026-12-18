/**
 * 7라운드 9차 표본 추출 — A10(실서버)을 뺀 19,068 풀에서 7라운드 1~8차
 * (round7b1 3,120 + round7b2~b8 1,900×7 = 16,420)를 제외한 2,648건에서 **축별 비례 층화**로 1,900건.
 * 남은 풀 안에서 같은 간격으로 결정적으로 뽑아 매번 같은 표본이 나오게 한다.
 * 진행 오프셋(progress.json)은 건드리지 않는다.
 *
 *   node scripts/_pick-round7b9.mjs [--size 1900]
 *
 * 출력: qa-results/round7b9-ids.json / .txt / round7b9-chunk1~4-ids.txt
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

const r7b1 = JSON.parse(readFileSync(path.join(RES, 'round7b1-ids.json'), 'utf8'));
const r7b2 = JSON.parse(readFileSync(path.join(RES, 'round7b2-ids.json'), 'utf8'));
const r7b3 = JSON.parse(readFileSync(path.join(RES, 'round7b3-ids.json'), 'utf8'));
const r7b4 = JSON.parse(readFileSync(path.join(RES, 'round7b4-ids.json'), 'utf8'));
const r7b5 = JSON.parse(readFileSync(path.join(RES, 'round7b5-ids.json'), 'utf8'));
const r7b6 = JSON.parse(readFileSync(path.join(RES, 'round7b6-ids.json'), 'utf8'));
const r7b7 = JSON.parse(readFileSync(path.join(RES, 'round7b7-ids.json'), 'utf8'));
const r7b8 = JSON.parse(readFileSync(path.join(RES, 'round7b8-ids.json'), 'utf8'));
const used = new Set([...r7b1.ids, ...r7b2.ids, ...r7b3.ids, ...r7b4.ids, ...r7b5.ids, ...r7b6.ids, ...r7b7.ids, ...r7b8.ids]);

const pool = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  pool[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id)
    .filter((id) => !used.has(id));
}
const axes = Object.keys(pool).sort();
const total = axes.reduce((n, a) => n + pool[a].length, 0);

/* 축 비중만큼 목표치를 잡고, 반올림 잔여는 비중 큰 축부터 1건씩 채운다. */
const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.min(pool[axis].length, Math.floor((SIZE * pool[axis].length) / total));
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => pool[b].length - pool[a].length);
let i = 0;
while (picked < SIZE && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < pool[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}

const byAxis = {};
for (const axis of axes) {
  const src = pool[axis];
  const want = target[axis];
  const step = want > 0 ? src.length / want : 0;
  const ids = [];
  for (let k = 0; k < want; k += 1) ids.push(src[Math.floor(k * step)]);
  byAxis[axis] = ids;
}
const ids = axes.flatMap((axis) => byAxis[axis]);
const per = Object.fromEntries(axes.map((axis) => [axis, byAxis[axis].length]));

writeFileSync(
  path.join(RES, 'round7b9-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.72-r7b9',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: used.size,
      round: 7,
      batch_no: 9,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round7b9-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round7b9-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round7b9: ${ids.length}건 · 남은 풀 ${total} (제외 ${used.size})`);
console.log(per);
