/**
 * 9라운드 1차(단위) 표본 추출 — A10(실서버)을 뺀 19,068 풀 전체에서 축별 비례 층화로 1,900건.
 * 8·9라운드가 100% 완주(잔여 0)되어 새 순환을 시작한다. 이전 라운드 사용 여부로 제외하지 않고
 * 각 축 풀 안에서 같은 간격(8라운드와 다른 반스텝 오프셋)으로 결정적으로 뽑는다. 475×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round9b1-unit.mjs [--size 1900]
 *
 * 출력: qa-results/round9b1-ids.json / .txt / round9b1-chunk1~4-ids.txt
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
const per = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: byAxis[axis].length }]));

writeFileSync(
  path.join(RES, 'round9b1-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.84-r9b1',
      at: new Date().toISOString(),
      pool_total: total,
      round: 9,
      batch_no: 1,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round9b1-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round9b1-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round9b1: ${ids.length}건 · 풀 ${total}`);
console.log(per);
