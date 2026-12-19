/**
 * A10 실서버 11라운드 4차 표본 추출 — 1,004 풀에서 11라운드 1~3차(a10-r11b1+r11b2+r11b3, 540건)를 제외한
 * 잔여 464건에서 층화로 180건(live.rls 136 · live.rpc 28 · live.limit 16). 가족 안에서 결정적 시드 셔플로 뽑는다.
 * 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 · 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round11b4.mjs
 *
 * 출력: qa-results/a10-r11b4-ids.json / .txt / a10-r11b4-chunk1-ids.txt / a10-r11b4-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 136, 'live.rpc': 28, 'live.limit': 16 };

const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const prev = new Set([
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r11b1-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r11b2-ids.json'), 'utf8')).ids,
  ...JSON.parse(readFileSync(path.join(RES, 'a10-r11b3-ids.json'), 'utf8')).ids,
]);

const per = {};
for (const [family, want] of Object.entries(WANT)) {
  const src = cases.filter((c) => c.family === family && !prev.has(c.id)).map((c) => c.id);
  // 결정적 시드 셔플(mulberry32) — 11라운드 1~3차와 다른 표본
  let seed = 0x11b4 ^ family.length * 7907;
  const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const arr = src.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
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
  batch: 'v23.83-a10-r11b4',
  at: new Date().toISOString(),
  pool_total: cases.length,
  remaining_pool: cases.filter((c) => !prev.has(c.id)).length,
  round: 11,
  batch_no: 4,
  excluded: 'a10-r11b1-ids.json + a10-r11b2-ids.json + a10-r11b3-ids.json (540)',
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r11b4-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r11b4-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r11b4-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r11b4-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r11b4: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length}`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
