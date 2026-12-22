/**
 * 11라운드(A13) 단위 표본 추출 — 새로 만든 11라운드 풀 3,369건 전량을 4청크로 나눠 --only 로 실행한다.
 *   10라운드까지 기존 풀 20,072건을 100% 소진해, v23.94~v23.103 신규 로직 엣지 3,369건을 새로 설계했다(A13).
 *
 *   node scripts/_pick-round11-unit.mjs
 *
 * 출력: qa-results/round11-ids.json / .txt / round11-chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
const rows = readFileSync(path.join(ROOT, 'qa-matrix/axes/A13-recent-edge.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
const ids = rows.map((c) => c.id);
const per = {};
for (const r of rows) per[r.family] = (per[r.family] ?? 0) + 1;

writeFileSync(
  path.join(RES, 'round11-ids.json'),
  JSON.stringify(
    {
      size: ids.length,
      batch: 'v23.109-r11',
      at: new Date().toISOString(),
      pool_total: ids.length,
      round: 11,
      batch_no: 1,
      note: '11라운드 신규 풀(A13-recent-edge) 전량 — v23.94~v23.103 로직(LAYOUT·날씨 캐시/묶기/실패 간격/마지막 성공 값·guestNudge·요약 clipText·거리 추정 라벨·OSM 분류·지금 판정)',
      per,
      ids,
    },
    null,
    1,
  ),
);
writeFileSync(path.join(RES, 'round11-ids.txt'), ids.join('\n'));
const CHUNKS = 4;
const chunkSize = Math.ceil(ids.length / CHUNKS);
for (let c = 0; c < CHUNKS; c += 1) {
  const slice = ids.slice(c * chunkSize, (c + 1) * chunkSize);
  writeFileSync(path.join(RES, `round11-chunk${c + 1}-ids.txt`), slice.join(','));
}
console.log(`round11: ${ids.length}건 · 11라운드 신규 풀`);
console.log(JSON.stringify(per));
