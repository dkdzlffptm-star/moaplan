/**
 * A10 실서버 17라운드 5차(마지막) — 17라운드 1~4차(720건) 제외 잔여 284건 **전량**.
 * 17라운드(1,004건)를 이 회차에서 완주한다: live.rls 198 · live.limit 45 · live.rpc 41.
 * 가족별 라운드로빈으로 3청크(95·95·94)에 나눠 실행한다(게스트 3개 재사용 · --no-cleanup → 종료 시 _a10-cleanup 204 + sweep).
 *
 *   node scripts/_pick-round17b5.mjs
 *
 * 출력: qa-results/a10-r17b5-ids.json / .txt / a10-r17b5-chunk1~3-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const prev = new Set();
for (let b = 1; b <= 4; b += 1) {
  for (const id of JSON.parse(readFileSync(path.join(RES, `a10-r17b${b}-ids.json`), 'utf8')).ids) prev.add(id);
}
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .filter((c) => !prev.has(c.id));
const families = [...new Set(cases.map((c) => c.family))].sort();
const byFamily = Object.fromEntries(families.map((f) => [f, cases.filter((c) => c.family === f).map((c) => c.id).sort()]));
const ids = families.flatMap((f) => byFamily[f]);
if (ids.length !== 284) throw new Error(`잔여 ${ids.length}건이 284 가 아니다`);
if (ids.some((id) => prev.has(id))) throw new Error('17r1~4 와 겹침');

const CHUNKS = 3;
const chunks = Array.from({ length: CHUNKS }, () => []);
let k = 0;
for (const f of families) for (const id of byFamily[f]) { chunks[k % CHUNKS].push(id); k += 1; }

const meta = {
  size: ids.length,
  batch: 'v23.118-a10-r17b5',
  at: new Date().toISOString(),
  pool_total: 1004,
  excluded: '17라운드 1~4차(a10-r17b1~b4 합 720건) 제외 잔여 284건 전량 — 17라운드 완주',
  round: 17,
  batch_no: 5,
  per_counts: Object.fromEntries(families.map((f) => [f, byFamily[f].length])),
  per: byFamily,
  ids,
  chunks: chunks.map((c) => c.length),
};
writeFileSync(path.join(RES, 'a10-r17b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r17b5-ids.txt'), ids.join('\n'));
chunks.forEach((c, i) => writeFileSync(path.join(RES, `a10-r17b5-chunk${i + 1}-ids.txt`), c.join(',')));
console.log(`a10-r17b5: ${ids.length}건 (${families.map((f) => `${f} ${byFamily[f].length}`).join(' · ')}) · chunks ${chunks.map((c) => c.length).join('/')}`);
