/**
 * A10 실서버 12라운드 5차 표본 추출 — 1,004 풀에서 12라운드 1~4차(720건, a10-r12b1~b4)를 제외한
 * 잔여 284건을 전수 선택한다(live.rls 215 · live.rpc 44 · live.limit 25) → 12라운드 1,004/1,004 완주.
 * 4개 파트(71×4)로 나눠 실행한다(게스트 3개 재사용 --accounts --no-cleanup · 마지막에 _a10-cleanup 204×3).
 *
 *   node scripts/_pick-round12b5.mjs
 *
 * 출력: qa-results/a10-r12b5-ids.json / .txt / a10-r12b5-p1~p4-ids.txt
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });

const prev = new Set(
  ['a10-r12b1-ids.json', 'a10-r12b2-ids.json', 'a10-r12b3-ids.json', 'a10-r12b4-ids.json'].flatMap((f) => {
    const pth = path.join(RES, f);
    return existsSync(pth) ? JSON.parse(readFileSync(pth, 'utf8')).ids : [];
  }),
);

const allCases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const rem = allCases.filter((c) => !prev.has(c.id));
const ids = rem.map((c) => c.id);
const perCounts = rem.reduce((acc, c) => {
  acc[c.family] = (acc[c.family] ?? 0) + 1;
  return acc;
}, {});

const meta = {
  size: ids.length,
  batch: 'v23.89-a10-r12b5',
  at: new Date().toISOString(),
  pool_total: allCases.length,
  remaining_after_r12b1to4: rem.length,
  excluded: 'a10-r12b1 (180) + a10-r12b2 (180) + a10-r12b3 (180) + a10-r12b4 (180)',
  round: 12,
  batch_no: 5,
  per_counts: perCounts,
  ids,
};
writeFileSync(path.join(RES, 'a10-r12b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r12b5-ids.txt'), ids.join('\n'));
const parts = 4;
const size = Math.ceil(ids.length / parts);
for (let i = 0; i < parts; i += 1) {
  writeFileSync(path.join(RES, `a10-r12b5-p${i + 1}-ids.txt`), ids.slice(i * size, (i + 1) * size).join(','));
}
console.log(`a10-r12b5: ${ids.length}건 (전수 · ${parts}파트) · 잔여 풀 ${rem.length} (전체 ${allCases.length})`);
console.log(perCounts);
