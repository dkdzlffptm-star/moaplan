/**
 * 단위 단위 15라운드 10차(최종) 표본 추출 — 15라운드 1~9차(19,300)를 제외한 잔여 3,137건 전량(새 seed 0x15ba).
 * 4청크로 나눠 --only 로 순차 실행한다. (15r 22,437/22,437 완주)
 *
 *   node scripts/_pick-round15b10-unit.mjs
 *
 * 출력: qa-results/round15b10-ids.json / .txt / round15b10-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const NEW_SIZE = 3137;
const SEED = 0x15ba;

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

/* 15라운드 1차(1,900) 표본은 잔여 풀에서 제외한다. */
const prev = new Set([...JSON.parse(readFileSync(path.join(RES, 'round15b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b4-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b5-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b6-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b7-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b8-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'round15b9-ids.json'), 'utf8')).ids]);
const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !prev.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - prev.size) throw new Error(`풀 계산 불일치 ${totalPool} (전체 ${total} − 1·2차 ${prev.size})`);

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
  path.join(RES, 'round15b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.148-r15b10',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `15라운드 1~9차(19,300) 제외 잔여 풀 ${totalPool} · 새 seed 0x15ba · 전량`,
      seed: SEED,
      round: 15,
      batch_no: 9,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round15b10-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round15b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round15b10: ${ids.length}건 · 풀 ${totalPool} · 4청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
