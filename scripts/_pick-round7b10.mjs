/**
 * 7라운드 10차 표본 추출 — A10(실서버)을 뺀 19,068 풀에서 7라운드 1~9차
 * (round7b1 3,120 + round7b2~b9 1,900×8 = 18,320)를 제외한 **잔여 748건 전량** +
 * 1~9차 사용 풀(18,320)에서 축별 비례 층화 보충 1,152건 = **1,900건**(7라운드 단위 100% 완주).
 * 진행 오프셋(progress.json)은 건드리지 않는다.
 *
 *   node scripts/_pick-round7b10.mjs [--size 1900]
 *
 * 출력: qa-results/round7b10-ids.json / .txt / round7b10-chunk1~4-ids.txt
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
const SIZE = Number(argOf('size', '1900'));

const usedIds = [];
for (let b = 1; b <= 9; b += 1) {
  const f = path.join(RES, `round7b${b}-ids.json`);
  usedIds.push(...JSON.parse(readFileSync(f, 'utf8')).ids);
}
const used = new Set(usedIds);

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
const residual = {};
const usedByAxis = {};
for (const axis of axes) {
  residual[axis] = full[axis].filter((id) => !used.has(id));
  usedByAxis[axis] = full[axis].filter((id) => used.has(id));
}
const residualTotal = axes.reduce((n, a) => n + residual[a].length, 0);
const usedTotal = axes.reduce((n, a) => n + usedByAxis[a].length, 0);
const TOPUP = SIZE - residualTotal;

/* 보충 목표: 사용 풀(1~9차) 축 비중만큼. 반올림 잔여는 비중 큰 축부터 1건씩. */
const target = {};
let picked = 0;
for (const axis of axes) {
  const want = Math.min(usedByAxis[axis].length, Math.floor((TOPUP * usedByAxis[axis].length) / usedTotal));
  target[axis] = want;
  picked += want;
}
const order = axes.slice().sort((a, b) => usedByAxis[b].length - usedByAxis[a].length);
let i = 0;
while (picked < TOPUP && i < 10000) {
  const axis = order[i % order.length];
  if (target[axis] < usedByAxis[axis].length) {
    target[axis] += 1;
    picked += 1;
  }
  i += 1;
}

const byAxis = {};
for (const axis of axes) {
  const src = usedByAxis[axis];
  const want = target[axis];
  const step = want > 0 ? src.length / want : 0;
  const top = [];
  for (let k = 0; k < want; k += 1) top.push(src[Math.floor(k * step)]);
  byAxis[axis] = [...residual[axis], ...top];
}
const ids = axes.flatMap((axis) => byAxis[axis]);
const per = Object.fromEntries(axes.map((axis) => [axis, { total: byAxis[axis].length, residual: residual[axis].length, topup: target[axis] }]));

writeFileSync(
  path.join(RES, 'round7b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.73-r7b10',
      at: new Date().toISOString(),
      pool_total: usedTotal + residualTotal,
      excluded: used.size,
      residual_total: residualTotal,
      topup_total: TOPUP,
      round: 7,
      batch_no: 10,
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round7b10-ids.txt'), ids.join('\n'));

const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round7b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round7b10: ${ids.length}건 (잔여 ${residualTotal} 전량 + 보충 ${TOPUP}) · 제외 ${used.size}`);
console.log(per);
