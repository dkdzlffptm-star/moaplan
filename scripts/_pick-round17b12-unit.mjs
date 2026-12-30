/**
 * 단위 17라운드 12차(마무리) 표본 추출 — 17라운드 1~11차(22,000건)를 제외한 잔여 437건 전부(새 seed 0x17a12).
 * 잔여 437건 = 비A10 풀 전량 − 1~11차 합집합 · 중복 0 · 2청크로 --only 순차 실행 → 22,437/22,437 (100%).
 *
 *   node scripts/_pick-round17b12-unit.mjs
 *
 * 출력: qa-results/round17b12-ids.json / .txt / round17b12-chunk1~2-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const SEED = 0x17a12;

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

const PREV = new Set();
for (let b = 1; b <= 11; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round17b${b}-ids.json`), 'utf8')).ids) PREV.add(id);
}
const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !PREV.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - PREV.size) throw new Error(`풀 계산 불일치 ${totalPool}`);
if (totalPool !== 437) throw new Error(`잔여가 437이 아니다: ${totalPool}`);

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
  byAxis[axis] = arr.sort();
}
const ids = axes.flatMap((axis) => byAxis[axis]);
if (ids.length !== 437) throw new Error(`표본 수 ${ids.length}`);
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round17b12-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.171-r17b12',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `17라운드 1~11차 22,000건 제외 · 비A10 풀 ${totalPool} = 잔여 전량 · 새 seed 0x17a12 · 마무리 회차`,
      seed: SEED,
      round: 17,
      batch_no: 12,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round17b12-ids.txt'), ids.join('\n'));
const CHUNKS = 2;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round17b12-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round17b12: ${ids.length}건 · 풀 ${totalPool} · ${CHUNKS}청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
