/**
 * A10 실서버 9라운드 4차 표본 추출 — 1,004 풀에서 9라운드 1~3차(540)를 제외한 464건에서
 * 층화로 180건(live.rls 116 · live.rpc 24 · live.limit 40).
 * 남은 풀의 family 안에서 같은 간격으로 결정적으로 뽑는다. 90+90 두 회차로 나눠 실행한다
 * (게스트 3개 재사용 --no-cleanup · 마지막에 _a10-cleanup delete_my_account 204).
 *
 *   node scripts/_pick-round9b4.mjs
 *
 * 출력: qa-results/a10-r9b4-ids.json / .txt / a10-r9b4-chunk1-ids.txt / a10-r9b4-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 116, 'live.rpc': 24, 'live.limit': 40 };

const used = new Set();
for (let b = 1; b <= 3; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `a10-r9b${b}-ids.json`), 'utf8')).ids) used.add(id);
}
const allCases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const cases = allCases.filter((c) => !used.has(c.id));
const poolByFam = {};
for (const c of cases) poolByFam[c.family] = (poolByFam[c.family] ?? 0) + 1;

const per = {};
for (const [family, want] of Object.entries(WANT)) {
  const src = cases.filter((c) => c.family === family).map((c) => c.id);
  const w = Math.min(src.length, want);
  const step = src.length / w;
  per[family] = Array.from({ length: w }, (_, k) => src[Math.floor(k * step)]);
}
const ids = [...per['live.rls'], ...per['live.rpc'], ...per['live.limit']];

/* 두 회차로 나눌 때 family가 한쪽에 몰리지 않도록 각 family 안에서 번갈아 배분한다. */
const half1 = [];
const half2 = [];
for (const family of Object.keys(WANT)) {
  per[family].forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}

const meta = {
  size: ids.length,
  batch: 'v23.73-a10-r9b4',
  at: new Date().toISOString(),
  pool_total: cases.length,
  pool_by_family: poolByFam,
  round: 9,
  batch_no: 4,
  per_counts: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])),
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r9b4-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r9b4-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r9b4-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r9b4-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r9b4: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length}`);
console.log('pool_by_family', poolByFam);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
