/**
 * 단위 10라운드 10차 표본 추출 — 10라운드 1~9차(각 1,900 · 17,100)를 제외한 **잔여 전량 1,968건**.
 * 10라운드 1~9차(round10b1~round10b9) id 를 빼고 남은 전부를 492×4 청크 --only 로 실행한다(누적 19,068/19,068 · 100% 완주).
 *
 *   node scripts/_pick-round10b10-unit.mjs
 *
 * 출력: qa-results/round10b10-ids.json / .txt / round10b10-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');

const prev = new Set();
for (let b = 1; b <= 9; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round10b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}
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
const byAxis = {};
for (const axis of axes) byAxis[axis] = full[axis].slice().sort();
const ids = axes.flatMap((axis) => byAxis[axis]);
const per = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: full[axis].length }]));

writeFileSync(
  path.join(RES, 'round10b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.103-r10b10',
      at: new Date().toISOString(),
      pool_total: ids.length,
      excluded: 'round10b1~round10b9 제외(17,100) — 잔여 전량(10라운드 완주)',
      round: 10,
      batch_no: 10,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round10b10-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round10b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round10b10: ${ids.length}건 · 풀 ${ids.length}`);
console.log(JSON.stringify(per));
