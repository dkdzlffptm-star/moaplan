/**
 * 6라운드 9차 표본 추출 — 6라운드 1~8차에서 쓰지 않은 잔여 케이스에서
 * 축별 비례 재층화 표본을 뽑는다(A10 제외, 실서버 축은 a10 하네스가 따로 돈다).
 *
 *   node scripts/_pick-round6b9.mjs [--size 1950]
 *
 * 출력: qa-results/round6b9-ids.json / .txt / chunk1~4-ids.txt
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const AXES = path.join(ROOT, 'qa-matrix', 'axes');
const RES = path.join(ROOT, 'qa-results');
const args = process.argv.slice(2);
const argOf = (n, d = '') => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const SIZE = Number(argOf('size', '1950'));

const EXCL = [
  'round6b1a-ids.json', 'round6b1b-ids.json',
  ...[2, 3, 4, 5, 6, 7, 8].map((n) => `round6b${n}-ids.json`),
];

const excluded = new Set();
for (const f of EXCL) {
  try {
    const j = JSON.parse(readFileSync(path.join(RES, f), 'utf8'));
    for (const id of j.ids ?? []) excluded.add(id);
    for (const arr of Object.values(j.byAxis ?? {})) for (const id of arr) excluded.add(id);
  } catch { /* 없는 회차는 건너뛴다 */ }
}

const byAxis = {};
for (const file of readdirSync(AXES)) {
  if (!file.endsWith('.jsonl')) continue;
  const axis = file.slice(0, 3);
  if (axis === 'A10') continue;
  const ids = [];
  for (const line of readFileSync(path.join(AXES, file), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const c = JSON.parse(line);
    if (!excluded.has(c.id)) ids.push(c.id);
  }
  byAxis[axis] = ids;
}

const remainTotal = Object.values(byAxis).reduce((a, b) => a + b.length, 0);
const out = {};
const picked = [];
for (const axis of Object.keys(byAxis).sort()) {
  const ids = byAxis[axis];
  const want = Math.max(1, Math.round((ids.length / remainTotal) * SIZE));
  // 축 안에서 고르게 퍼지도록 등간격 인덱스(층화)
  const take = Math.min(want, ids.length);
  const step = ids.length / take;
  const chosen = [];
  for (let k = 0; k < take; k++) chosen.push(ids[Math.floor(k * step + step / 2) % ids.length]);
  out[axis] = chosen;
  picked.push(...chosen);
}

writeFileSync(path.join(RES, 'round6b9-ids.json'), JSON.stringify({
  generated_at: new Date().toISOString(),
  size: picked.length,
  remain_total: remainTotal,
  excluded: excluded.size,
  excludeFiles: EXCL.map((f) => `qa-results/${f}`),
  perAxis: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])),
  byAxis: out,
  ids: picked,
}, null, 1));
writeFileSync(path.join(RES, 'round6b9-ids.txt'), picked.join(','));

// 4청크 균등 분할(축이 몰리지 않게 순환 배분)
const chunks = [[], [], [], []];
picked.forEach((id, i) => chunks[i % 4].push(id));
chunks.forEach((c, i) => writeFileSync(path.join(RES, `round6b9-chunk${i + 1}-ids.txt`), c.join(',')));

console.log(`잔여 ${remainTotal} · 제외 ${excluded.size} · 표본 ${picked.length}`);
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(' · '));
console.log(chunks.map((c, i) => `chunk${i + 1} ${c.length}`).join(' · '));
