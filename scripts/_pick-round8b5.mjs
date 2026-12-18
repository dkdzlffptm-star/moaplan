/**
 * A10 실서버 8라운드 5차 표본 추출 — 1,004 풀에서 8라운드 1~4차(540+180=720)를 제외한 **잔여 284건(전부 rls)** 전량.
 * 142+142 두 회차로 나눠 실행한다(게스트 3개 --no-cleanup 재사용 · 마지막에 delete_my_account 204 → DB 10→7).
 *
 *   node scripts/_pick-round8b5.mjs
 *
 * 출력: qa-results/a10-r8b5-ids.json / .txt / a10-r8b5-chunk1-ids.txt / a10-r8b5-chunk2-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const r8b1 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b1-ids.json'), 'utf8'));
const r8b2 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b2-ids.json'), 'utf8'));
const r8b3 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b3-ids.json'), 'utf8'));
const r8b4 = JSON.parse(readFileSync(path.join(RES, 'a10-r8b4-ids.json'), 'utf8'));
const used = new Set([...r8b1.ids, ...r8b2.ids, ...r8b3.ids, ...r8b4.ids]);

const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const remaining = cases.filter((c) => !used.has(c.id));
const byFamily = {};
for (const c of remaining) byFamily[c.family] = (byFamily[c.family] ?? 0) + 1;

/* 두 회차로 나눌 때 family 가 한쪽에 몰리지 않도록 각 family 안에서 번갈아 배분한다. */
const half1 = [];
const half2 = [];
const familyBuckets = {};
for (const c of remaining) (familyBuckets[c.family] ??= []).push(c.id);
for (const ids of Object.values(familyBuckets)) {
  ids.forEach((id, k) => (k % 2 === 0 ? half1 : half2).push(id));
}
const ids = remaining.map((c) => c.id);

const meta = {
  size: ids.length,
  batch: 'v23.69-a10-r8b5',
  at: new Date().toISOString(),
  pool_total: cases.length,
  excluded: used.size,
  remaining_pool: remaining.length,
  round: 8,
  batch_no: 5,
  by_family: byFamily,
  ids,
  halves: { chunk1: half1.length, chunk2: half2.length },
};
writeFileSync(path.join(RES, 'a10-r8b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r8b5-ids.txt'), ids.join('\n'));
writeFileSync(path.join(RES, 'a10-r8b5-chunk1-ids.txt'), half1.join(','));
writeFileSync(path.join(RES, 'a10-r8b5-chunk2-ids.txt'), half2.join(','));
console.log(`a10-r8b5: ${ids.length}건 (chunk1 ${half1.length} · chunk2 ${half2.length}) · 풀 ${cases.length} (제외 ${used.size}, 남은 ${remaining.length})`);
console.log(byFamily);
