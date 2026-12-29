/**
 * 단위 16라운드 11차(완주 회차) — 16라운드 1~10차(누적 20,100)를 제외한 잔여 풀(2,337) **전량**.
 * 새 seed 0x16ab · 이번 회차로 16라운드 비A10 풀 22,437/22,437 100% 완주.
 * 5청크(≈468×5)로 나눠 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round16b11-unit.mjs
 *
 * 출력: qa-results/round16b11-ids.json / .txt / round16b11-chunk1~5-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const SEED = 0x16ab;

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
const PREV = new Set();
for (let b = 1; b <= 10; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round16b${b}-ids.json`), 'utf8')).ids) PREV.add(id);
}
for (const axis of Object.keys(full)) full[axis] = full[axis].filter((id) => !PREV.has(id));
const axes = Object.keys(full).sort();
const total = axes.reduce((n, a) => n + full[a].length, 0);
if (total !== 2337) console.warn(`잔여 풀 ${total}건(기대 2,337) — 그대로 전량 실행`);

/* 잔여 전량 — 축 안 결정적 셔플(0x16ab) 후 id 정렬 */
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
  const arr = full[axis].slice();
  for (let k = arr.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rnd() * (k + 1));
    [arr[k], arr[j]] = [arr[j], arr[k]];
  }
  byAxis[axis] = arr.sort();
}
const ids = axes.flatMap((axis) => byAxis[axis]);
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');
if (ids.some((id) => PREV.has(id))) throw new Error('1~10차와 겹침이 있다');

const per = Object.fromEntries(axes.map((axis) => [axis, { pool: full[axis].length, picked: byAxis[axis].length }]));
writeFileSync(
  path.join(RES, 'round16b11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.163-r16b11',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `16라운드 1~10차(20,100) 제외 잔여 풀 전량 · 비A10 전체 22,437 · 새 seed 0x16ab`,
      seed: SEED,
      round: 16,
      batch_no: 11,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round16b11-ids.txt'), ids.join('\n'));
const CHUNKS = 5;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round16b11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round16b11: ${ids.length}건 · 풀 ${total} · ${CHUNKS}청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
