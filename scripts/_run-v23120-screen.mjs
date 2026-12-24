/**
 * v23.122 화면 회귀 재개형 병렬 실행기 — 데모 빌드(dist)를 vite preview(4173)로 띄우고
 * 넘겨받은 npm 스크립트를 동시 실행한다. 결과를 qa-results/_v23120_screen_status.json 에 즉시 기록해
 * 도구 제한 시간(300s)에 끊겨도 다음 호출에서 남은 것만 이어 돌린다.
 *
 *   node scripts/_run-v23120-screen.mjs [--conc 4] [--budget 250] verify:v2335 verify:v2337 ...
 */
import { preview } from 'vite';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RES = path.join(ROOT, 'qa-results');
mkdirSync(RES, { recursive: true });
const STATUS_FILE = path.join(RES, '_v23120_screen_status.json');
const status = existsSync(STATUS_FILE) ? JSON.parse(readFileSync(STATUS_FILE, 'utf8')) : {};
const args = process.argv.slice(2);
let conc = 4;
let budgetSec = 250;
const names = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--conc') { conc = Number(args[i + 1]) || 4; i += 1; continue; }
  if (args[i] === '--budget') { budgetSec = Number(args[i + 1]) || 250; i += 1; continue; }
  names.push(args[i]);
}
const todo = names.filter((n) => !(status[n] && status[n].ok === true));
console.log(`화면 회귀: 전체 ${names.length} · 완료 ${names.length - todo.length} · 남음 ${todo.length}`);
if (todo.length === 0) process.exit(0);

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'error' });
const env = { ...process.env, QA_BASE: BASE, VITE_PREVIEW_PORT: String(PORT) };

const startedAll = Date.now();
let idx = 0;
let stopped = false;
const save = () => writeFileSync(STATUS_FILE, JSON.stringify(status, null, 1));

const runOne = (name) => new Promise((resolve) => {
  const started = Date.now();
  let out = '';
  const child = spawn('npm', ['run', name], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* ignore */ } out += '\n[TIMEOUT 240s]\n'; }, 240000);
  child.stdout.on('data', (d) => { out += String(d); });
  child.stderr.on('data', (d) => { out += String(d); });
  child.on('close', (c) => {
    clearTimeout(timer);
    const lines = out.split('\n').filter((l) => /^(PASS|FAIL) · /.test(l) || /==== /.test(l));
    const failLines = lines.filter((l) => l.startsWith('FAIL'));
    const summary = lines.filter((l) => l.includes('====')).pop() ?? '';
    const total = /(\d+)\/(\d+)/.exec(summary);
    const m = /(\d+)건 · 통과 (\d+) · 실패 (\d+)/.exec(summary);
    const secs = Math.round((Date.now() - started) / 1000);
    resolve({ name, code: c ?? 1, fail: failLines.slice(0, 8), passN: m ? Number(m[2]) : null, totalN: m ? Number(m[1]) : null, summary: summary.replace(/^====\s*|\s*====$/g, '').trim(), secs, raw: out });
  });
});

let workerSeq = 0;
const worker = async () => {
  const mySeq = workerSeq++;
  /* v23.122 — 여러 chromium 을 같은 순간에 띄우면 간헐적으로 'Target crashed' 가 나와 시작만 시차를 둔다. */
  if (mySeq > 0) await new Promise((r) => setTimeout(r, mySeq * 7000));
  while (!stopped && idx < todo.length) {
    if (Date.now() - startedAll > budgetSec * 1000) { stopped = true; break; }
    const name = todo[idx++];
    const r = await runOne(name);
    const ok = r.code === 0 && r.fail.length === 0;
    if (!ok && !r.summary) console.log('DEBUG-OUT', name, '\n' + (r.raw ?? '').slice(-600));
    status[name] = { ok, summary: r.summary, fail: r.fail, secs: r.secs, at: new Date().toISOString() };
    save();
    console.log(`\n### ${name} (${r.secs}s) ${ok ? 'ok' : 'FAIL'} ${r.summary}`);
    for (const f of r.fail) console.log('  ' + f.slice(0, 500));
  }
};
await Promise.all(Array.from({ length: Math.min(conc, todo.length) }, () => worker()));
if (server) await server.close().catch(() => undefined);
const done = names.filter((n) => status[n]);
const okN = done.filter((n) => status[n].ok).length;
const remain = names.filter((n) => !status[n]);
const failN = done.filter((n) => !status[n].ok);
console.log(`\n===== 화면 회귀 진행: ${done.length}/${names.length} · 통과 ${okN} · 실패 ${failN.length} · 남음 ${remain.length} =====`);
for (const f of failN) console.log(`FAIL · ${f} — ${status[f].summary} :: ${(status[f].fail ?? []).join(' | ').slice(0, 300)}`);
if (remain.length) console.log('남은 목록: ' + remain.join(' '));
if (remain.length === 0 && failN.length) process.exitCode = 1;
