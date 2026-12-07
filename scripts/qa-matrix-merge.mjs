/** 실행 결과(단위·UI·라이브)를 qa_matrix_v233_status.json 에 케이스 ID별로 합친다. */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const PROJECT = path.resolve(ROOT, '..');
const STATUS = path.join(PROJECT, 'qa_matrix_v233_status.json');
const status = JSON.parse(readFileSync(STATUS, 'utf8'));
const byId = new Map(status.cases.map((c) => [c.id, c]));
const hits = new Map(); // id -> {ok, details[] , source}

function add(id, ok, detail, source) {
  const row = hits.get(id) ?? { ok: true, details: [], sources: new Set() };
  row.ok = row.ok && Boolean(ok);
  if (detail) row.details.push(String(detail).slice(0, 300));
  row.sources.add(source);
  hits.set(id, row);
}

const unitPath = path.join(PROJECT, 'qa-results/qa-matrix-unit.json');
if (existsSync(unitPath)) {
  const unit = JSON.parse(readFileSync(unitPath, 'utf8'));
  for (const r of unit.results ?? []) add(r.id, r.ok, r.note, 'unit');
  console.log(`단위 ${unit.results?.length ?? 0}건`);
}

const uiFiles = readdirSync(PROJECT).filter((f) => /^qa-matrix-ui-results-.*\.json$/.test(f));
// 2차 실행(남은 pending) 결과 — qa-results/qa-pending-<영역>.json
const pendingDir = path.join(PROJECT, 'qa-results');
const pendingFiles = existsSync(pendingDir) ? readdirSync(pendingDir).filter((f) => /^qa-pending-.*\.json$/.test(f)) : [];
for (const f of pendingFiles) {
  const data = JSON.parse(readFileSync(path.join(pendingDir, f), 'utf8'));
  const part = `pending:${data.part ?? f}`;
  for (const r of data.rows ?? []) {
    if (r.id.startsWith('META-')) continue;
    if (!byId.has(r.id)) continue;
    add(r.id, r.ok, r.detail, part);
  }
  console.log(`2차 UI ${data.part} ${data.rows?.length ?? 0}건 (${data.passed ?? 0} 통과)`);
}
for (const f of uiFiles) {
  const data = JSON.parse(readFileSync(path.join(PROJECT, f), 'utf8'));
  const part = data.part ?? f;
  for (const r of data.rows ?? []) {
    if (r.id.startsWith('META-')) continue;
    add(r.id, r.ok, r.detail, `ui:${part}`);
  }
  console.log(`UI ${part} ${data.rows?.length ?? 0}건 (${data.passed ?? 0} 통과)`);
}

const livePath = path.join(PROJECT, 'qa-results/qa-matrix-live.json');
if (existsSync(livePath)) {
  const live = JSON.parse(readFileSync(livePath, 'utf8'));
  for (const r of live.results ?? []) add(r.id, r.ok, r.note, 'live');
  console.log(`라이브 ${live.results?.length ?? 0}건`);
}

// 2차 라이브(2계정 협업·장애 주입)
const live2Dir = path.join(PROJECT, 'qa-results');
const live2Files = readdirSync(live2Dir).filter((f) => /^qa-matrix-live2.*\.json$/.test(f));
for (const f of live2Files) {
  const live2 = JSON.parse(readFileSync(path.join(live2Dir, f), 'utf8'));
  for (const r of live2.results ?? []) {
    if (r.id.startsWith('META-') || !byId.has(r.id)) continue;
    add(r.id, r.ok, r.note, 'live2');
  }
  console.log(`라이브2 ${f} ${live2.results?.length ?? 0}건`);
}

let applied = 0;
const unknown = [];
for (const [id, row] of hits) {
  const c = byId.get(id);
  if (!c) { unknown.push(id); continue; }
  const detail = [...new Set(row.details)].join(' | ').slice(0, 900);
  c.status = row.ok ? 'pass' : 'fail';
  c.notes = detail;
  c.evidence = [...row.sources].join(', ');
  c.updatedAt = new Date().toISOString();
  applied += 1;
}
if (unknown.length) console.log('매트릭스에 없는 ID:', unknown.join(', '));

const count = (s) => status.cases.filter((c) => c.status === s).length;
status.summary = {
  ...status.summary,
  pass: count('pass'), fail: count('fail'), pending: count('pending'), blocked: count('blocked'),
  total: status.cases.length,
};
status.lastMergedAt = new Date().toISOString();
writeFileSync(STATUS, JSON.stringify(status, null, 1));

console.log(`\n반영 ${applied}개 케이스 · pass ${count('pass')} · fail ${count('fail')} · pending ${count('pending')} · blocked ${count('blocked')} / 전체 ${status.cases.length}`);
console.log('\n영역별:');
for (const a of status.areas) {
  const list = status.cases.filter((c) => c.area === a.id);
  const p = list.filter((c) => c.status === 'pass').length;
  const f = list.filter((c) => c.status === 'fail').length;
  const pend = list.filter((c) => c.status === 'pending').length;
  const b = list.filter((c) => c.status === 'blocked').length;
  console.log(`${a.id.padEnd(8)} ${String(p).padStart(3)}/${String(list.length).padEnd(3)} pass  fail ${f}  pending ${pend}  blocked ${b}`);
}
