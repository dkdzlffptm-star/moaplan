/**
 * 8라운드 10차(단위 · 완주) 표본 추출 — 19,068(비A10) 풀에서 8라운드 1~9차(round8b1..round8b9, 18,900건)를
 * 제외한 잔여 168건 전량. 결정적 정렬(축→id)로 뽑고 1청크(168건) --only 로 실행한다.
 *
 *   node scripts/_pick-round8b10-unit.mjs
 *
 * 출력: qa-results/round8b10-ids.json / .txt / round8b10-chunk1-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');

const prev = new Set();
for (let i = 1; i <= 9; i += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round8b${i}-ids.json`), 'utf8')).ids) prev.add(id);
}
const all = {};
for (const file of readdirSync(AXES).sort()) {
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

const ids = axes.flatMap((axis) => avail[axis]);
const byAxis = Object.fromEntries(axes.map((axis) => [axis, avail[axis]]));
const per = Object.fromEntries(
  axes.map((axis) => [axis, { total: all[axis].length, excluded: all[axis].length - avail[axis].length, remaining: avail[axis].length, picked: avail[axis].length }]),
);

writeFileSync(
  path.join(RES, 'round8b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.83-r8b10',
      at: new Date().toISOString(),
      pool_total: total,
      round: 8,
      batch_no: 10,
      excluded: 'round8b1..round8b9 (18,900)',
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round8b10-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'round8b10-chunk1-ids.txt'), ids.join(','));
console.log(`round8b10: ${ids.length}건 · 잔여 풀 ${total}`);
console.log(Object.fromEntries(axes.map((a) => [a, byAxis[a].length])));
