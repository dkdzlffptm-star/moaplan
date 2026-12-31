/**
 * 단위 18라운드 11차 표본 추출 — 18라운드 11차(마지막 · 잔여 1,237건).
 * 18라운드 1~10차(21,200) 제외 잔여 풀(1,237 전량)을 잔여 축별 그대로 뽑는다(새 seed 0x18ab · 18라운드 완주!).
 * 17라운드와는 새 순환이므로 중복 제한 없음 · 310×4 청크로 나눠 --only 로 순차 실행한다.
 *
 *   node scripts/_pick-round18b11-unit.mjs
 *
 * 출력: qa-results/round18b11-ids.json / .txt / round18b11-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const NEW_SIZE = 1237;
const SEED = 0x18ab;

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

const prev1 = JSON.parse(readFileSync(path.join(RES, 'round18b1-ids.json'), 'utf8')).ids;
const prev2 = JSON.parse(readFileSync(path.join(RES, 'round18b2-ids.json'), 'utf8')).ids;
const prev3 = JSON.parse(readFileSync(path.join(RES, 'round18b3-ids.json'), 'utf8')).ids;
const prev4 = JSON.parse(readFileSync(path.join(RES, 'round18b4-ids.json'), 'utf8')).ids;
const prev5 = JSON.parse(readFileSync(path.join(RES, 'round18b5-ids.json'), 'utf8')).ids;
const prev6 = JSON.parse(readFileSync(path.join(RES, "round18b6-ids.json"), "utf8")).ids;
const prev7 = JSON.parse(readFileSync(path.join(RES, "round18b7-ids.json"), "utf8")).ids;
const prev8 = JSON.parse(readFileSync(path.join(RES, "round18b8-ids.json"), "utf8")).ids;
const prev9 = JSON.parse(readFileSync(path.join(RES, "round18b9-ids.json"), "utf8")).ids;
const prev10 = JSON.parse(readFileSync(path.join(RES, "round18b10-ids.json"), "utf8")).ids;
const prev = [...prev1, ...prev2, ...prev3, ...prev4, ...prev5, ...prev6, ...prev7, ...prev8, ...prev9, ...prev10];
const prevSet = new Set(prev);
const pool = {};
for (const axis of axes) pool[axis] = full[axis].filter((id) => !prevSet.has(id));
const totalPool = axes.reduce((n, a) => n + pool[a].length, 0);
if (totalPool !== total - prev.length) throw new Error(`풀 계산 불일치 ${totalPool}`);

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
  path.join(RES, 'round18b11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.182-r18b11',
      at: new Date().toISOString(),
      pool_total: total,
      excluded: `18라운드 11차(마지막) · 1~10차(21,200) 제외 잔여 풀 ${totalPool} 전량 · 새 seed 0x18ab`,
      seed: SEED,
      round: 18,
      batch_no: 11,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round18b11-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round18b11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round18b11: ${ids.length}건 · 풀 ${totalPool} · ${CHUNKS}청크 × ${chunkSize}`);
console.log(JSON.stringify(Object.fromEntries(axes.map((a) => [a, byAxis[a].length]))));
