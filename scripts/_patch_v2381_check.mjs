/** v23.81 낡은 화면(check) 계약 갱신 — 지도 축약 문구·12px·페이월 예시. 한 번만 실행한다. */
import { readFileSync, writeFileSync } from 'node:fs';

const OLD_PHRASE = '/직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/';
const NEW_PHRASE = '/직선거리 4km.h 어림값 · 실제와 다를 수 있어요/';

const edits = {
  'scripts/v2358-check.mjs': [[OLD_PHRASE, NEW_PHRASE]],
  'scripts/v2373-check.mjs': [[OLD_PHRASE, NEW_PHRASE]],
  'scripts/v2375-check.mjs': [[OLD_PHRASE, NEW_PHRASE]],
  'scripts/v2376-check.mjs': [
    ["jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 11.5", "jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 12"],
    ['split.innerFs === 11.5', 'split.innerFs === 12'],
    ["sheet.next?.step === '1' && sheet.next?.fs === 11.5", "sheet.next?.step === '1' && sheet.next?.fs === 12"],
  ],
  'scripts/v2377-check.mjs': [["jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 11.5", "jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 12"]],
  'scripts/v2378-check.mjs': [
    ["jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 11.5", "jeju.pollZero?.text === '투표 0' && jeju.pollZero?.fs === 12"],
    ['fresh.zero.every((z) => /78, 89, 104/.test(z.color) && z.fs === 11.5', 'fresh.zero.every((z) => /78, 89, 104/.test(z.color) && z.fs === 12'],
  ],
  'scripts/v2379-check.mjs': [[OLD_PHRASE, NEW_PHRASE]],
  'scripts/v2380-check.mjs': [
    [OLD_PHRASE, NEW_PHRASE],
    [" && /지도 출처 OpenStreetMap/.test(open.detail?.text ?? '')", ''],
  ],
};

let total = 0;
for (const [file, pairs] of Object.entries(edits)) {
  let s = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!s.includes(from)) {
      console.log('MISS', file, '::', from.slice(0, 70));
      continue;
    }
    s = s.split(from).join(to);
    total += 1;
  }
  writeFileSync(file, s);
}
console.log('patched check replacements:', total);
