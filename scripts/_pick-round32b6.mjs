/**
 * A10 실서버 32라운드 6차 — **잔여 104건 완주**(32라운드 1~5차 900건 제외, 1,004/1,004).
 * 새 시드 0x32a6 · 남은 104건을 가족 순서로 나열하고 짝/홀 두 청크(52+52)로 나눠 실행한다
 * (게스트 최소 생성 후 두 회차 재사용 · 종료 시 delete_my_account 삭제).
 *
 *   node scripts/_pick-round32b6.mjs
 *
 * 출력: qa-results/a10-r32b6-ids.json / .txt / a10-r32b6-chunk1-ids.txt / a10-r32b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SEED = 0x32a6;
const ALL = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r32b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r32b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r32b3-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r32b4-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r32b5-ids.json'), 'utf8')).ids,
]);
const rest = ALL.filter((c) => !prev.has(c.id));
const families = [...new Set(rest.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, rest.filter((c) => c.family === f).map((c) => c.id).sort()]));
const ids = families.flatMap((f) => byFamily[f]);
if (ids.length !== rest.length || new Set(ids).size !== ids.length) throw new Error(`잔여 표본 이상 ${ids.length}/${rest.length}`);

/* 시드로 가족 안 순서를 결정적으로 섞는다(1~5차와 겹침 0 은 집합으로 보장). */
for (const f of families) {
  let seed = (SEED ^ (f.length * 7919) ^ 0x9e37) >>> 0;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = byFamily[f].slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  byFamily[f] = arr;
}
const ordered = families.flatMap((f) => byFamily[f]);
const half1 = ordered.filter((_, k) => k % 2 === 0);
const half2 = ordered.filter((_, k) => k % 2 === 1);

const meta = {
  size: ordered.length,
  batch: 'v23.201-a10-r32b6',
  at: new Date().toISOString(),
  pool_total: ALL.length,
  excluded: `32라운드 6차 — a10-r32b1~b5 900건 제외 · 잔여 ${ordered.length}건 전수(시드 0x32a6) → 1,004/1,004 완주`,
  round: 32,
  batch_no: 6,
  seed: SEED,
  per_counts: Object.fromEntries(families.map((f) => [f, byFamily[f].length])),
  per: byFamily,
  ids: ordered,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r32b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r32b6-ids.txt'), ordered.join('\n'));
writeFileSync(path.join(RES, 'a10-r32b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r32b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r32b6: ${ordered.length}건 (${families.map((f) => `${f} ${byFamily[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length}`);
