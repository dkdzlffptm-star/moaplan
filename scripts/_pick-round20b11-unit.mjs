/**
 * 단위 20라운드 11차(완주) — 20라운드 1~10차 19,000건을 제외한 **잔여 풀 전수**를 뽑는다(새 seed 0x20ab).
 * 22,437건 전수 완주 목표: 19,000 + 3,437 = 22,437. 860×3 + 857 로 나눠 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round20b11-unit.mjs
 *
 * 출력: qa-results/round20b11-ids.json / .txt / round20b11-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const SEED = 0x20ab;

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

const prev = new Set();
for (let b = 1; b <= 10; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round20b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}
const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !prev.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - prev.size) throw new Error(`제외 계산 불일치 ${totalPool} / ${total - prev.size}`);
const NEW_SIZE = totalPool;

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
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');
const allIds = new Set(axes.flatMap((a) => full[a]));
if (!ids.every((id) => allIds.has(id))) throw new Error('풀 밖 id 가 있다');

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round20b11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.206-r20b11',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `20라운드 11차(완주) — round20b1~b10 19,000건 제외 · 잔여 풀 전수 ${totalPool} · 새 seed 0x20ab`,
      seed: SEED,
      round: 20,
      batch_no: 11,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round20b11-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
const chunkSizes = [];
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  chunkSizes.push(slice.length);
  writeFileSync(path.join(RES, `round20b11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round20b11(완주): ${ids.length}건 · 풀 ${totalPool} (전체 ${total} − 기존 ${prev.size}) · 4청크 ${JSON.stringify(chunkSizes)}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
