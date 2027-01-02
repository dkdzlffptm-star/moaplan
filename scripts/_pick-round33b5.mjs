/**
 * A10 실서버 33라운드 5차(완주) — 33라운드 1~4차 720건을 제외한 **잔여 풀 전수 284건**을 뽑는다(새 시드 0x33a5).
 * 가족별 결정적 셔플 후 4개 청크(~71건씩)로 나눠 실행한다(게스트 최소 생성 후 회차 재사용 · 종료 시 delete_my_account 삭제).
 * 720 + 284 = 1,004 전수 완주.
 *
 *   node scripts/_pick-round33b5.mjs
 *
 * 출력: qa-results/a10-r33b5-ids.json / .txt / a10-r33b5-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const SEED = 0x33a5;
const ALL = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const prev = new Set();
for (let b = 1; b <= 4; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `a10-r33b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}
const casesAll = ALL.filter((c) => !prev.has(c.id));
const SIZE = casesAll.length;
if (ALL.length !== 1004 || prev.size !== 720 || SIZE !== 284) throw new Error(`잔여 계산 이상 all=${ALL.length} prev=${prev.size} rest=${SIZE}`);

const families = [...new Set(casesAll.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, casesAll.filter((c) => c.family === f).map((c) => c.id)]));

const per = {};
for (const family of families) {
  let seed = (SEED ^ (family.length * 7919) ^ 0x9e37) >>> 0;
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
  per[family] = arr.sort();
}
/* 가족별로 4개 청크에 라운드로빈 분배해 가족 비율을 고르게 한다. */
const chunks = [[], [], [], []];
for (const family of families) per[family].forEach((id, k) => chunks[k % 4].push(id));
const ids = families.flatMap((f) => per[f]);
if (ids.length !== SIZE || new Set(ids).size !== SIZE) throw new Error(`표본 이상: ${ids.length} / unique ${new Set(ids).size}`);

const meta = {
  size: ids.length,
  batch: 'v23.206-a10-r33b5',
  at: new Date().toISOString(),
  pool_total: ALL.length,
  round: 33,
  batch_no: 5,
  seed: SEED,
  per_counts: Object.fromEntries(families.map((f) => [f, per[f].length])),
  per,
  ids,
  halves: { chunk1: chunks[0].length, chunk2: chunks[1].length, chunk3: chunks[2].length, chunk4: chunks[3].length },
};
writeFileSync(path.join(RES, 'a10-r33b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r33b5-ids.txt'), ids.join('\n'));
chunks.forEach((c, i) => writeFileSync(path.join(RES, `a10-r33b5-chunk${i + 1}-ids.txt`), c.join(',')));
console.log(`a10-r33b5(완주): ${ids.length}건 (${families.map((f) => `${f} ${per[f].length}`).join(' · ')}) · chunks ${chunks.map((c) => c.length).join('+')}`);
