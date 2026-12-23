/**
 * 단위 12라운드 12차 표본 추출 — 12라운드(1~11차 합 22,000건)의 **잔여 437건 전량**으로 12라운드를 완주하고,
 * 이어서 새 순환 **13라운드 1차**를 전체 22,437 풀(A01~A09·A11~A13)에서 축별 비례 층화로 2,563건 뽑아
 * 이번 회차(v23.117)에 합계 3,000건을 돌린다.
 *   · 잔여 437 — 12라운드 1~11차(r12b1~r12b11)와 겹침 0 (같은 라운드 안에서만 겹치지 않는다)
 *   · 13라운드 1차 2,563 — 새 순환이라 12라운드 사례와 다시 만날 수 있다(seed 0x13b1 로 새 표본)
 * 750×4 청크 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round12b12-unit.mjs [--new 2563]
 *
 * 출력: qa-results/round12b12-ids.json / .txt / round12b12-chunk1~4-ids.txt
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
const NEW_SIZE = Number(argOf('new', '2563'));
const SEED = Number(argOf('seed', '0x13b1'));

const prev = new Set();
for (let b = 1; b <= 11; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `round12b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}

const full = {};
let prevInPool = 0;
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  full[axis] = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id);
  prevInPool += full[axis].filter((id) => prev.has(id)).length;
}
const axes = Object.keys(full).sort();
const total = axes.reduce((n, a) => n + full[a].length, 0);

/* ① 12라운드 잔여 — 아직 안 돈 사례 전부 */
const remaining = {};
for (const axis of axes) remaining[axis] = full[axis].filter((id) => !prev.has(id)).sort();
const remIds = axes.flatMap((axis) => remaining[axis]);
const remCount = remIds.length;

/* ② 13라운드 1차 — 방금 12라운드 잔여로 끝낸 437건을 뺀 풀(22,000)에서 축별 비례 층화(결정적 시드 셔플 뒤 균등 간격).
      12라운드 잔여와 겹치지 않게 해 이번 회차 실행 표본 3,000건이 모두 다른 사례가 되게 한다. */
const remSet = new Set(remIds);
const pool13 = {};
for (const axis of axes) pool13[axis] = full[axis].filter((id) => !remSet.has(id));
const total13 = axes.reduce((n, a) => n + pool13[a].length, 0);
const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.floor((NEW_SIZE * pool13[axis].length) / total13);
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => pool13[b].length - pool13[a].length);
let i = 0;
while (picked < NEW_SIZE && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < pool13[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}
const newByAxis = {};
for (const axis of axes) {
  let seed = (SEED ^ (axis.length * 7919) ^ (axis.charCodeAt(1) * 104729) ^ (axis.charCodeAt(2) * 1299709)) >>> 0;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = pool13[axis].slice();
  for (let k = arr.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rnd() * (k + 1));
    [arr[k], arr[j]] = [arr[j], arr[k]];
  }
  const want = target[axis];
  const step = want > 0 ? arr.length / want : 0;
  const out = [];
  for (let k = 0; k < want; k += 1) out.push(arr[Math.min(arr.length - 1, Math.floor((k + 0.5) * step))]);
  newByAxis[axis] = out.sort();
}
const newIds = axes.flatMap((axis) => newByAxis[axis]);
const overlapRem = remIds.filter((id) => prev.has(id)).length;
if (overlapRem !== 0) throw new Error(`12라운드 잔여가 1~11차와 겹침 ${overlapRem}`);
const overlapNew = newIds.filter((id) => remSet.has(id)).length;
if (overlapNew !== 0) throw new Error(`13라운드 1차가 12라운드 잔여와 겹침 ${overlapNew}`);
const ids = [...remIds, ...newIds];
if (new Set(ids).size !== ids.length) throw new Error('이번 회차 표본에 중복이 있다');
const perClean = Object.fromEntries(
  axes.map((axis) => [axis, { pool: full[axis].length, remaining: remaining[axis].length, new: newByAxis[axis].length, total: remaining[axis].length + newByAxis[axis].length }]),
);

writeFileSync(
  path.join(RES, 'round12b12-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.117-r12b12',
      at: new Date().toISOString(),
      pool_total: total,
      round12_remaining: remCount,
      round13_new: newIds.length,
      excluded: `12라운드 1~11차(r12b1~r12b11) 합 ${prevInPool}건 — 잔여 ${remCount}건 전량 + 13라운드 1차 ${newIds.length}건(방금 끝낸 잔여 ${remCount}건 제외 풀 ${total13} · 새 seed 0x13b1)`,
      seed: SEED,
      round: 12,
      batch_no: 12,
      per: perClean,
      byAxis: Object.fromEntries(axes.map((axis) => [axis, [...remaining[axis], ...newByAxis[axis]].sort()])),
      remaining_ids: remIds,
      new_ids: newIds,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round12b12-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round12b12-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round12b12: ${ids.length}건 (12라운드 잔여 ${remCount} + 13라운드 1차 ${newIds.length}) · 풀 ${total} · 1~11차 겹침(잔여) ${overlapRem}`);
console.log(JSON.stringify(perClean));
