/**
 * A10 실서버 8라운드 4차 표본 추출 — 1,004 풀에서 8라운드 1~3차(180×3=540)를 제외한 464건
 * (잔여 rls 400 · rpc 24 · limit 40)에서 층화 180건 — 잔여가 적은 family(rpc 24·limit 40)를 전량 쓰고 rls 116으로 채운다.
 * family 안에서 같은 간격으로 결정적으로 뽑는다. 90+90 두 회차로 나눠 실행한다(게스트 3개 재사용 ·
 * 마지막에 delete_my_account 204).
 *
 *   node scripts/_pick-round8b4.mjs
 *
 * 출력: qa-results/a10-r8b4-ids.json / .txt / a10-r8b4-chunk1-ids.txt / a10-r8b4-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const WANT = { 'live.rls': 116, 'live.rpc': 24, 'live.limit': 40 };

const r8b1 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b1-ids.json'), 'utf8'));
const r8b2 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b2-ids.json'), 'utf8'));
const r8b3 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b3-ids.json'), 'utf8'));
const used = new Set([...r8b1.ids, ...r8b2.ids, ...r8b3.ids]);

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
  batch: 'v23.67-a10-r8b4',
  at: new Date().toISOString(),
  pool_total: cases.length,
  excluded: used.size,
  remaining_pool: cases.length - used.size,
  round: 8,
  batch_no: 4,
  per_counts: WANT,
  per,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r8b4-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r8b4-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r8b4-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r8b4-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r8b4: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length} (제외 ${used.size}, 남은 ${cases.length - used.size})`);
console.log(Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.length])));
