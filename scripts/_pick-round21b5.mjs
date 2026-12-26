/**
 * A10 실서버 21라운드 5차 — 21라운드 1~4차(720)를 제외한 **잔여 284건 전량**(21라운드 1,004 완주).
 * 가족별로 남은 것을 시드 0x21b5 로 섞어 142+142 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round21b5.mjs
 *
 * 출력: qa-results/a10-r21b5-ids.json / .txt / a10-r21b5-chunk1-ids.txt / a10-r21b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SEED = 0x21b5;
const PREV = new Set(
  ['a10-r21b1-ids.json', 'a10-r21b2-ids.json', 'a10-r21b3-ids.json', 'a10-r21b4-ids.json'].flatMap(
    (f) => JSON.parse(readFileSync(path.join(RES, f), 'utf8')).ids,
  ),
);
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !PREV.has(c.id));

const families = [...new Set(cases.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, cases.filter((c) => c.family === f).map((c) => c.id)]));
const total = cases.length;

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
if (ids.length !== total || new Set(ids).size !== ids.length) throw new Error(`표본 이상: ${ids.length} / unique ${new Set(ids).size}`);

const half1 = [];
const half2 = [];
for (const family of families) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.136-a10-r21b5',
  at: new Date().toISOString(),
  pool_total: total,
  round: 21,
  batch_no: 5,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r21b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r21b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r21b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r21b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r21b5: ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length}`);
