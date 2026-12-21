/**
 * A10 실서버 14라운드 5차(완주) — 1,004 풀에서 14라운드 1~4차(a10-r14b1~b4, 720건)를 제외한 잔여 284건 전수.
 * 71건 × 4 파트로 나눠 실행한다(--no-cleanup · accounts a10-r14b5-accounts.json · 마지막에 _a10-cleanup).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });
const prev = new Set([1,2,3,4].flatMap(n => JSON.parse(readFileSync(path.join(RES, `a10-r14b${n}-ids.json`), 'utf8')).ids));
const cases = readFileSync(path.join(ROOT, 'qa-matrix/axes/A10-live-server.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const rem = cases.filter(c => !prev.has(c.id));
const ids = rem.map(c => c.id);
const fam = {};
for (const c of rem) fam[c.family] = (fam[c.family] ?? 0) + 1;
const parts = [[],[],[],[]];
ids.forEach((id, i) => parts[Math.floor(i * 4 / ids.length)].push(id));
const meta = { size: ids.length, batch: 'v23.99-a10-r14b5', at: new Date().toISOString(), pool_total: cases.length, remaining_pool: rem.length, round: 14, batch_no: 5, excluded: 'a10-r14b1~r14b4-ids.json (720)', per_counts: fam, ids, parts: parts.map(p => p.length) };
writeFileSync(path.join(RES, 'a10-r14b5-ids.json'), JSON.stringify(meta, null, 1));
writeFileSync(path.join(RES, 'a10-r14b5-ids.txt'), ids.join('\n'));
parts.forEach((p, i) => writeFileSync(path.join(RES, `a10-r14b5-part${i+1}-ids.txt`), p.join(',')));
console.log('a10-r14b5', ids.length, fam, parts.map(p=>p.length));
