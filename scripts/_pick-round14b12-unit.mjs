/**
 * 단위 14라운드 12차 표본 추출 — 14라운드 1~11차(22,000건)를 제외한 잔여 437건 전량(22라운드 전체 22,437 완주).
 * 이전 5차와 겹침 0 · 475×4 청크로 나눠 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round14b12-unit.mjs
 *
 * 출력: qa-results/round14b12-ids.json / .txt / round14b12-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const NEW_SIZE = 437;
const SEED = 0x14b12;
const PREV1 = JSON.parse(readFileSync(path.join(RES, 'round14b1-ids.json'), 'utf8')).ids;
const PREV2 = JSON.parse(readFileSync(path.join(RES, 'round14b2-ids.json'), 'utf8')).ids;
const PREV3 = JSON.parse(readFileSync(path.join(RES, 'round14b3-ids.json'), 'utf8')).ids;
const PREV4 = JSON.parse(readFileSync(path.join(RES, 'round14b4-ids.json'), 'utf8')).ids;
const PREV5 = JSON.parse(readFileSync(path.join(RES, 'round14b5-ids.json'), 'utf8')).ids;
const PREV6 = JSON.parse(readFileSync(path.join(RES, 'round14b6-ids.json'), 'utf8')).ids;
const PREV7 = JSON.parse(readFileSync(path.join(RES, 'round14b7-ids.json'), 'utf8')).ids;
const PREV8 = JSON.parse(readFileSync(path.join(RES, 'round14b8-ids.json'), 'utf8')).ids;
const PREV9 = JSON.parse(readFileSync(path.join(RES, 'round14b9-ids.json'), 'utf8')).ids;
const PREV10 = JSON.parse(readFileSync(path.join(RES, 'round14b10-ids.json'), 'utf8')).ids;
const PREV11 = JSON.parse(readFileSync(path.join(RES, 'round14b11-ids.json'), 'utf8')).ids;
const prevSet = new Set([...PREV1, ...PREV2, ...PREV3, ...PREV4, ...PREV5, ...PREV6, ...PREV7, ...PREV8, ...PREV9, ...PREV10, ...PREV11]);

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
    .filter((id) => !prevSet.has(id));
}
const axes = Object.keys(full).sort();
const total = axes.reduce((n, a) => n + full[a].length, 0);

const pool = {};
for (const axis of axes) pool[axis] = full[axis].slice();
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total) throw new Error(`풀 계산 불일치 ${totalPool}`);

const target = {};
let picked = 0;
const rema = [];
for (const axis of axes) {
  const exact = (NEW_SIZE * pool[axis].length) / totalPool;
  target[axis] = Math.floor(exact);
  picked += target[axis];
  rema.push([axis, exact - target[axis]]);
}
rema.sort((a, b) => b[1] - a[1]);
let ri = 0;
while (picked < NEW_SIZE) {
  target[rema[ri % rema.length][0]] += 1;
  picked += 1;
  ri += 1;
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

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round14b12-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.135-r14b12',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `14라운드 1~11차 제외 · 잔여 풀 437 전량 ${totalPool} · 새 seed 0x14b12`,
      seed: SEED,
      round: 14,
      batch_no: 11,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round14b12-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round14b12-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round14b12: ${ids.length}건 · 풀 ${totalPool} · 4청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
