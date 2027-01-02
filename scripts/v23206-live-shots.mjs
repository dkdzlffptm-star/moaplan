/**
 * v23.206 라이브 검사 전체 실행기 — 도구 시간 제한(300초) 때문에 3부로 나눠 둔
 * `v23206-live-shots-a.mjs`(1부 ①~⑪) → `-b1.mjs`(2부-1 ⑫) → `-b2.mjs`(2부-2 ⑬) 을
 * 차례로 실행하고 각 결과(qa-results/v23206-live/shots-*.json)를 합쳐 보여 준다.
 *
 *   npm run v23206-live-shots
 *   LIVE_BASE=http://127.0.0.1:4173 npm run v23206-live-shots   # 다른 주소
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LIVE = path.join(ROOT, 'qa-results/v23206-live');
const PARTS = [
  ['a', 'scripts/v23206-live-shots-a.mjs', 'shots-a.json'],
  ['b1', 'scripts/v23206-live-shots-b1.mjs', 'shots-b1.json'],
  ['b2', 'scripts/v23206-live-shots-b2.mjs', 'shots-b2.json'],
];

let failed = 0;
for (const [tag, script, outFile] of PARTS) {
  console.log(`\n════ 라이브 ${tag} 시작: ${script}`);
  try {
    execFileSync(process.execPath, [path.join(ROOT, script)], { cwd: ROOT, stdio: 'inherit', env: process.env });
  } catch (error) {
    console.log(`라이브 ${tag} 실패: ${error instanceof Error ? error.message : String(error)}`);
  }
  const fp = path.join(LIVE, outFile);
  if (!existsSync(fp)) {
    console.log(`결과 파일 없음: ${fp}`);
    failed += 1;
    continue;
  }
  const r = JSON.parse(readFileSync(fp, 'utf8'));
  const bad = (r.results ?? []).filter((x) => !x.ok);
  console.log(`라이브 ${tag}: ${r.results?.length ?? 0}건 · 실패 ${bad.length}`);
  failed += bad.length;
}
console.log(`\n==== v23.206 라이브 전체(1부 + 2부-1 + 2부-2) · 실패 ${failed} ====`);
if (failed > 0) process.exitCode = 1;
