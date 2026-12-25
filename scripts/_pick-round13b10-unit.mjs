/**
 * 단위 단위 13라운드 10차 표본 추출 — 13라운드 1차(round12b12 new_ids 2,563)·2차~9차(round13b2~b9 각 1,900/3,000)를
 * 제외한 풀(22,437 − 2,563 − 1,900×7 − 3,000 = 3,574)에서 축별 비례 층화로 1,900건을 뽑는다(새 seed 0x13ba).
 * 13라운드 1~9차와 겹침 0 · 475×4 청크로 나눠 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round13b10-unit.mjs
 *
 * 출력: qa-results/round13b10-ids.json / .txt / round13b10-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const NEW_SIZE = 1900;
const SEED = 0x13ba;

const r13b1 = new Set(JSON.parse(readFileSync(path.join(RES, 'round12b12-ids.json'), 'utf8')).new_ids);
if (r13b1.size !== 2563) throw new Error(`13라운드 1차가 2563건이 아니다: ${r13b1.size}`);
const r13b2 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b2-ids.json'), 'utf8')).ids);
if (r13b2.size !== 1900) throw new Error(`13라운드 2차가 1900건이 아니다: ${r13b2.size}`);
const r13b3 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b3-ids.json'), 'utf8')).ids);
if (r13b3.size !== 1900) throw new Error(`13라운드 3차가 1900건이 아니다: ${r13b3.size}`);
const r13b4 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b4-ids.json'), 'utf8')).ids);
if (r13b4.size !== 1900) throw new Error(`13라운드 4차가 1900건이 아니다: ${r13b4.size}`);
const r13b5 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b5-ids.json'), 'utf8')).ids);
if (r13b5.size !== 1900) throw new Error(`13라운드 5차가 1900건이 아니다: ${r13b5.size}`);
const r13b6 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b6-ids.json'), 'utf8')).ids);
if (r13b6.size !== 1900) throw new Error(`13라운드 6차가 1900건이 아니다: ${r13b6.size}`);
const r13b7 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b7-ids.json'), 'utf8')).ids);
if (r13b7.size !== 1900) throw new Error(`13라운드 7차가 1900건이 아니다: ${r13b7.size}`);
const r13b8 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b8-ids.json'), 'utf8')).ids);
if (r13b8.size !== 1900) throw new Error(`13라운드 8차가 1900건이 아니다: ${r13b8.size}`);
const r13b9 = new Set(JSON.parse(readFileSync(path.join(RES, 'round13b9-ids.json'), 'utf8')).ids);
if (r13b9.size !== 3000) throw new Error(`13라운드 9차가 3000건이 아니다: ${r13b9.size}`);
const excluded = new Set([...r13b1, ...r13b2, ...r13b3, ...r13b4, ...r13b5, ...r13b6, ...r13b7, ...r13b8, ...r13b9]);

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

const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !excluded.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - excluded.size) throw new Error(`풀 계산 불일치 ${totalPool}`);

const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.floor((NEW_SIZE * pool[axis].length) / totalPool);
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => pool[b].length - pool[a].length);
let i = 0;
while (picked < NEW_SIZE && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < pool[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}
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
  const arr = pool[axis].slice();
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
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');
const overlap = ids.filter((id) => excluded.has(id)).length;
if (overlap !== 0) throw new Error(`13라운드 1~9차와 겹침 ${overlap}`);

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, pool_after_r13b1to9: pool[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round13b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.126-r13b10',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `13라운드 1차(${r13b1.size}) + 2차(${r13b2.size}) + 3차(${r13b3.size}) + 4차(${r13b4.size}) + 5차(${r13b5.size}) + 6차(${r13b6.size}) + 7차(${r13b7.size}) + 8차(${r13b8.size}) + 9차(${r13b9.size}) 제외 풀 ${totalPool} · 새 seed 0x13ba`,
      seed: SEED,
      round: 13,
      batch_no: 10,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round13b10-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round13b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round13b10: ${ids.length}건 · 풀 ${totalPool}(전체 ${total} − r13b1 ${r13b1.size} − r13b2 ${r13b2.size} − r13b3 ${r13b3.size} − r13b4 ${r13b4.size} − r13b5 ${r13b5.size} − r13b6 ${r13b6.size} − r13b7 ${r13b7.size} − r13b8 ${r13b8.size} − r13b9 ${r13b9.size}) · r13b1~b9 겹침 ${overlap} · 4청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
