/**
 * A10 실서버 12라운드 4차 표본 추출 — 1,004 풀에서 12라운드 1~3차(540건, a10-r12b1·a10-r12b2·a10-r12b3)를 제외한
 * 잔여 464건에서 층화로 180건(live.rls 137 · live.rpc 28 · live.limit 15). 가족 안에서 결정적 시드 셔플(0x12b4)로 뽑는다.
 * 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round12b4.mjs
 *
 * 출력: qa-results/a10-r12b4-ids.json / .txt / a10-r12b4-chunk1-ids.txt / a10-r12b4-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 137, 'live.rpc': 28, 'live.limit': 15 };

const prev = new Set(['a10-r12b1-ids.json', 'a10-r12b2-ids.json', 'a10-r12b3-ids.json'].flatMap((f) => { const pth = path.join(RES, f); return existsSync(pth) ? JSON.parse(readFileSync(pth, 'utf8')).ids : []; }));

const allCases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const cases = allCases.filter((c) => !prev.has(c.id));

const per = {};
for (const [family, want] of Object.entries(WANT)) {
  const src = cases.filter((c) => c.family === family).map((c) => c.id);
  let seed = 0x12b4 ^ (family.length * 7919);
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = src.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  per[family] = arr.slice(0, want).sort();
}
const ids = [...per['live.rls'], ...per['live.rpc'], ...per['live.limit']];

const half1 = [];
const half2 = [];
for (const family of Object.keys(WANT)) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.88-a10-r12b4',
  at: new Date().toISOString(),
  pool_total: allCases.length,
  remaining_after_r12b1to3: cases.length,
  excluded: 'a10-r12b1 (180) + a10-r12b2 (180) + a10-r12b3 (180)',
  round: 12,
  batch_no: 4,
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r12b4-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r12b4-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r12b4-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r12b4-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r12b4: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 잔여 풀 ${cases.length} (전체 ${allCases.length})`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
