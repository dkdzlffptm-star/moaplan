/**
 * 9라운드 10차(단위) — 19,068(비A10) 풀에서 9라운드 1~9차(17,100건, round9b1~round9b9)를 제외한
 * 잔여 1,968건 **전수**(9라운드 100% 완주). 492×4 청크 --only 로 실행한다.
 *
 *   node scripts/_pick-round9b10-unit.mjs
 *
 * 출력: qa-results/round9b10-ids.json / .txt / round9b10-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');

const prevFiles = ['round9b1-ids.json', 'round9b2-ids.json', 'round9b3-ids.json', 'round9b4-ids.json', 'round9b5-ids.json', 'round9b6-ids.json', 'round9b7-ids.json', 'round9b8-ids.json', 'round9b9-ids.json'];
const prev = new Set(prevFiles.flatMap((f) => { const p = path.join(RES, f); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).ids : []; }));

const full = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  full[axis] = readFileSync(path.join(AXES, file), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((c) => c.id).filter((id) => !prev.has(id));
}
const axes = Object.keys(full).sort();
const ids = axes.flatMap((axis) => full[axis]);
const total = ids.length;
if (total !== 1968) throw new Error(`잔여 ${total}건 — 1,968건이 아니다`);
const perClean = Object.fromEntries(axes.map((axis) => [axis, { total: full[axis].length, picked: full[axis].length }]));

writeFileSync(path.join(RES, 'round9b10-ids.json'), JSON.stringify({
  size: ids.length,
  batch: 'v23.93-r9b10',
  at: new Date().toISOString(),
  pool_total: total + prev.size,
  remaining_after_r9b1to9: total,
  excluded: 'round9b1~round9b9 (9×1900=17100)',
  round: 9,
  batch_no: 10,
  per: perClean,
  byAxis: full,
  ids,
}, null, 1));
writeFileSync(path.join(RES, 'round9b10-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round9b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round9b10: ${ids.length}건 · 잔여 풀 ${total} (전체 ${total + prev.size})`);
console.log(JSON.stringify(perClean));
