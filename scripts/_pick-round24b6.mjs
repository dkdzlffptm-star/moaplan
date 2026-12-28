/**
 * A10 실서버 24라운드 6차(완주) — 24라운드 풀 1,004건에서 1~5차 고유 869건을 제외한 잔여 135건 전량(가족별 rls 95 · limit 21 · rpc 19).
 * 잔여 135건 전량(고유 전량 완주)
 * 결정적 시드(0x24b6)로 가족 안 순서를 섞어 68+67 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round24b6.mjs
 *
 * 출력: qa-results/a10-r24b6-ids.json / .txt / a10-r24b6-chunk1-ids.txt / a10-r24b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SIZE = 135;
const SEED = 0x24b6;
const PREV = new Set([1, 2, 3, 4, 5].flatMap((k) => JSON.parse(readFileSync(path.join(RES, `a10-r24b${k}-ids.json`), 'utf8')).ids)); /* 24라운드 1~5차 고유 제외(869건) */
const casesAll = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !PREV.has(c.id));

const families = [...new Set(casesAll.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, casesAll.filter((c) => c.family === f).map((c) => c.id)]));
const total = casesAll.length;

/* 잔여 전량(135건)이므로 층화 표집 없이 가족 안 결정적 셔플만 한다. */
const per = {};
for (const family of families) {
  let seed = (SEED ^ (family.length * 7919)) >>> 0;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = byFamily[family].slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  per[family] = arr.slice().sort();
}
const ids = families.flatMap((f) => per[f]);
if (ids.length !== SIZE || new Set(ids).size !== SIZE) throw new Error(`표본 이상: ${ids.length} / unique ${new Set(ids).size}`);

const half1 = [];
const half2 = [];
for (const family of families) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.152-a10-r24b6',
  at: new Date().toISOString(),
  pool_total: total,
  round: 24,
  batch_no: 6,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r24b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r24b6-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r24b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r24b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r24b6: ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length}`);
