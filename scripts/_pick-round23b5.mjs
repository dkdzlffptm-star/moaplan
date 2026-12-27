/**
 * A10 실서버 23라운드 5차 — 23라운드 1~4차(720건)를 제외한 잔여 284건 전량(1,004/1,004 완주).
 * 전체 1,004 풀(live.rls 700 · live.limit 160 · live.rpc 144)에서 가족별 비례 층화(rls 125 · limit 29 · rpc 26)
 * + 가족 안 결정적 시드 셔플(0x23b4)로 180건을 뽑는다. 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round23b5.mjs
 *
 * 출력: qa-results/a10-r23b5-ids.json / .txt / a10-r23b5-chunk1-ids.txt / a10-r23b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SIZE = 284;
const SEED = 0x23b5;
const PREV = new Set([...JSON.parse(readFileSync(path.join(RES, 'a10-r23b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r23b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r23b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r23b4-ids.json'), 'utf8')).ids]); /* 23라운드 1~4차 720건 제외 */
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !PREV.has(c.id));

const families = [...new Set(cases.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, cases.filter((c) => c.family === f).map((c) => c.id)]));
const total = cases.length;

/* 가족별 비례 목표(내림) + 나머지 큰 가족부터 1건씩. */
const target = {};
let picked = 0;
const rema = [];
for (const f of families) {
  const exact = (SIZE * byFamily[f].length) / total;
  target[f] = Math.floor(exact);
  picked += target[f];
  rema.push([f, exact - target[f]]);
}
rema.sort((a, b) => b[1] - a[1]);
let ri = 0;
while (picked < SIZE) {
  target[rema[ri % rema.length][0]] += 1;
  picked += 1;
  ri += 1;
}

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
  per[family] = arr.slice(0, target[family]).sort();
}
const ids = families.flatMap((f) => per[f]);
if (ids.length !== SIZE || new Set(ids).size !== SIZE) throw new Error(`표본 이상: ${ids.length} / unique ${new Set(ids).size}`);

/* 잔여 284건을 3청크(95·95·94)로 나눠 실행 시간을 300초 안에 둔다. */
const half1 = ids.filter((_, k) => k % 3 === 0);
const half2 = ids.filter((_, k) => k % 3 === 1);
const half3 = ids.filter((_, k) => k % 3 === 2);

const meta = {
  size: ids.length,
  batch: 'v23.143-a10-r23b5',
  at: new Date().toISOString(),
  pool_total: total,
  round: 23,
  batch_no: 5,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length, chunk3: half3.length },
};
writeFileSync(path.join(RES, 'a10-r23b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r23b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r23b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r23b5-chunk2-ids.txt'), half2.join(','));
writeFileSync(path.join(RES, 'a10-r23b5-chunk3-ids.txt'), half3.join(','));
console.log(`a10-r23b5: ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunk1 ${half1.length} · chunk2 ${half2.length} · chunk3 ${half3.length}`);
