/**
 * A10 실서버 16라운드 6차(완주) — 16라운드 1~5차(합 900)를 제외한 잔여 **전량** 104건(live.rls 86 · live.rpc 18).
 * 가족 안에서 결정적 시드 셔플(0x16b6)로 순서를 섞어 52+52 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 * → 16라운드 1,004/1,004 100% 완주.
 *
 *   node scripts/_pick-round16b6.mjs
 *
 * 출력: qa-results/a10-r16b6-ids.json / .txt / a10-r16b6-chunk1-ids.txt / a10-r16b6-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const prev = new Set();
for (const b of [1, 2, 3, 4, 5]) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `a10-r16b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const rem = cases.filter((c) => !prev.has(c.id));
if (rem.length !== 104) throw new Error(`잔여가 104가 아니다: ${rem.length}`);
const per = {};
for (const family of ['live.rls', 'live.rpc']) {
  const src = rem.filter((c) => c.family === family).map((c) => c.id);
  let seed = 0x16b6 ^ (family.length * 7919);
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
  per[family] = arr.sort();
}
const ids = [...per['live.rls'], ...per['live.rpc']];
const overlap = ids.filter((id) => prev.has(id)).length;
if (overlap !== 0) throw new Error(`16r1~5와 겹침 ${overlap}`);

const half1 = [];
const half2 = [];
for (const family of Object.keys(per)) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.124-a10-r16b6',
  at: new Date().toISOString(),
  pool_total: cases.length - prev.size,
  round: 16,
  batch_no: 6,
  per_counts: { 'live.rls': per['live.rls'].length, 'live.rpc': per['live.rpc'].length },
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r16b6-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r16b6-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r16b6-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r16b6-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r16b6: ${ids.length}건 (rls ${per['live.rls'].length} · rpc ${per['live.rpc'].length}) · chunk1 ${half1.length} · chunk2 ${half2.length} · 겹침 ${overlap}`);
