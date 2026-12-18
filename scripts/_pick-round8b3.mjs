/**
 * A10 실서버 8라운드 3차 표본 추출 — 1,004 풀에서 8라운드 1차(a10-r8b1-ids.json, 180)·
 * 2차(a10-r8b2-ids.json, 180)를 제외한 644건에서 층화로 180건(live.rls 100 · live.rpc 40 · live.limit 40).
 * family 안에서 같은 간격으로 결정적으로 뽑는다. 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 ·
 * 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round8b3.mjs
 *
 * 출력: qa-results/a10-r8b3-ids.json / .txt / a10-r8b3-chunk1-ids.txt / a10-r8b3-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 100, 'live.rpc': 40, 'live.limit': 40 };

const r8b1 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b1-ids.json'), 'utf8'));
const r8b2 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b2-ids.json'), 'utf8'));
const used = new Set([...r8b1.ids, ...r8b2.ids]);

const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const per = {};
for (const [family, want] of Object.entries(WANT)) {
  const src = cases.filter((c) => c.family === family).map((c) => c.id).filter((id) => !used.has(id));
  const step = src.length / want;
  per[family] = Array.from({ length: want }, (_, k) => src[Math.floor(k * step)]);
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
  batch: 'v23.67-a10-r8b3',
  at: new Date().toISOString(),
  pool_total: cases.length,
  excluded: used.size,
  remaining_pool: cases.length - used.size,
  round: 8,
  batch_no: 3,
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r8b3-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r8b3-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r8b3-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r8b3-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r8b3: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length} (제외 ${used.size}, 남은 ${cases.length - used.size})`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
