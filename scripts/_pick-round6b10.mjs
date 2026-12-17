/**
 * 6라운드 10차 표본 추출 — 6라운드 1~9차에서 쓰지 않은 **잔여 전량** + 6라운드 풀에서
 * 비례 재층화한 추가 표본(합계 2,000건). A10 은 a10 하네스가 따로 돈다.
 *
 *   node scripts/_pick-round6b10.mjs [--size 2000]
 *
 * 출력: qa-results/round6b10-ids.json / .txt / round6b10-chunk1~4-ids.txt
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
const SIZE = Number(argOf('size', '2000'));

/* 1~9차 ids 파일 — b1 은 a/b 두 파일로 나뉘어 있다. */
const EXCL = ['round6b1a-ids.json', 'round6b1b-ids.json', ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `round6b${n}-ids.json`)];

const excluded = new Set();
for (const f of EXCL) {
  try {
    const j = JSON.parse(readFileSync(path.join(RES, f), 'utf8'));
    for (const id of j.ids ?? []) excluded.add(id);
    for (const arr of Object.values(j.byAxis ?? {})) for (const id of arr) excluded.add(id);
  } catch {
    /* 없는 회차는 건너뛴다 */
  }
}

const pool = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  const ids = readFileSync(path.join(AXES, file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((c) => c.id);
  pool[axis] = ids;
}
const totalNonA10 = Object.values(pool).reduce((n, arr) => n + arr.length, 0);

/** ① 잔여 전량(1~9차에서 쓰지 않은 케이스) */
const remaining = {};
let remainingN = 0;
for (const [axis, ids] of Object.entries(pool)) {
  remaining[axis] = ids.filter((id) => !excluded.has(id));
  remainingN += remaining[axis].length;
}

/** ② 추가 표본 — 6라운드 풀에서 잔여를 뺀 나머지(이전 차수에서 쓴 케이스)에서 축 비례 재층화 */
const extraTarget = Math.max(0, SIZE - remainingN);
const restratPool = {};
let restratTotal = 0;
for (const [axis, ids] of Object.entries(pool)) {
  restratPool[axis] = ids.filter((id) => excluded.has(id));
  restratTotal += restratPool[axis].length;
}
const byAxis = {};
let picked = 0;
const axes = Object.keys(pool).sort();
const extraByAxis = {};
for (const axis of axes) {
  const share = restratPool[axis].length / Math.max(1, restratTotal);
  const want = Math.min(restratPool[axis].length, Math.floor(extraTarget * share));
  extraByAxis[axis] = want;
  picked += want;
}
/* 반올림으로 남은 몫은 비중이 큰 축부터 한 건씩 채운다(같은 표본을 두 번 넣지 않는다). */
let idx = 0;
const order = axes.slice().sort((a, b) => restratPool[b].length - restratPool[a].length);
while (picked < extraTarget && idx < 10000) {
  const axis = order[idx % order.length];
  if (extraByAxis[axis] < restratPool[axis].length) {
    extraByAxis[axis] += 1;
    picked += 1;
  }
  idx += 1;
}
for (const axis of axes) {
  /* 결정적 표본 — 축 안에서 같은 간격(전체/원하는 수)으로 뽑아 매번 같은 결과가 나오게 한다. */
  const src = restratPool[axis];
  const want = extraByAxis[axis] ?? 0;
  const step = want > 0 ? src.length / want : 0;
  const extra = [];
  for (let i = 0; i < want; i += 1) extra.push(src[Math.floor(i * step)]);
  byAxis[axis] = [...remaining[axis], ...extra];
}
const ids = axes.flatMap((axis) => byAxis[axis]);
const per = Object.fromEntries(axes.map((axis) => [axis, byAxis[axis].length]));

const stamp = new Date().toISOString();
writeFileSync(
  path.join(RES, 'round6b10-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.63-r6b10',
      at: stamp,
      pool_total: totalNonA10,
      excluded: excluded.size,
      remaining: { total: remainingN, per: Object.fromEntries(axes.map((a) => [a, remaining[a].length])) },
      extra: { total: picked, per: extraByAxis },
      per,
      byAxis,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round6b10-ids.txt'), ids.join('\n'));

/* 실행은 --only 로 4청크 — 셸 인자 길이를 넘지 않게 나눈다. */
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round6b10-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round6b10: ${ids.length}건 (잔여 ${remainingN} + 재층화 ${picked}) · 풀 ${totalNonA10} · 제외 ${excluded.size}`);
console.log(per);
