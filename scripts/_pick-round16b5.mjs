/**
 * A10 실서버 16라운드 5차 표본 추출 — 16라운드 1~4차(합 720건)를 제외한 잔여 284에서
 * 층화로 180건(live.rls 150 · live.rpc 30). 가족 안에서 결정적 시드 셔플(0x16b5)로 뽑는다.
 * 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round16b5.mjs
 *
 * 출력: qa-results/a10-r16b5-ids.json / .txt / a10-r16b5-chunk1-ids.txt / a10-r16b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 150, 'live.rpc': 30 };

const prev = new Set([...JSON.parse(readFileSync(path.join(RES, 'a10-r16b1-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r16b2-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r16b3-ids.json'), 'utf8')).ids, ...JSON.parse(readFileSync(path.join(RES, 'a10-r16b4-ids.json'), 'utf8')).ids]);
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const per = {};
let prevInPool = 0;
for (const [family, want] of Object.entries(WANT)) {
  const src = cases
    .filter((c) => c.family === family)
    .map((c) => c.id)
    .filter((id) => {
      if (prev.has(id)) {
        prevInPool += 1;
        return false;
      }
      return true;
    });
  if (src.length < want) throw new Error(`${family} 잔여 ${src.length} < ${want}`);
  let seed = 0x16b5 ^ (family.length * 7919);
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
const ids = [...per['live.rls'], ...per['live.rpc']];
const overlap = ids.filter((id) => prev.has(id)).length;
if (overlap !== 0) throw new Error(`16r1~4와 겹침 ${overlap}`);

const half1 = [];
const half2 = [];
for (const family of Object.keys(WANT)) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.110-a10-r16b5',
  at: new Date().toISOString(),
  pool_total: cases.length - prev.size,
  round: 16,
  batch_no: 5,
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r16b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r16b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r16b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r16b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r16b5: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 잔여 풀 ${meta.pool_total} (제외 ${prevInPool}) · 겹침 ${overlap}`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
