/**
 * v23.78 회귀 묶음 병렬 실행기 — 프리뷰 서버 하나(127.0.0.1:4173)를 띄우고
 * 넘겨받은 npm 스크립트들을 동시 2개씩 실행해 통과/실패만 모아 보여 준다.
 *
 *   node scripts/_run-v2378-parallel.mjs [--conc 2] verify:v2335 verify:v2337 ...
 */
import { preview } from 'vite';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const args = process.argv.slice(2);
let conc = 2;
const names = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--conc') { conc = Number(args[i + 1]) || 2; i += 1; continue; }
  names.push(args[i]);
}
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });

const runOne = (name) => new Promise((resolve) => {
  const started = Date.now();
  let out = '';
  const child = spawn('npm', ['run', name], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* ignore */ } out += '\n[TIMEOUT 240s]\n'; }, 240000);
  child.stdout.on('data', (d) => { out += String(d); });
  child.stderr.on('data', (d) => { out += String(d); });
  child.on('close', (c) => {
    clearTimeout(timer);
    const lines = out.split('\n').filter((l) => /^(PASS|FAIL) · /.test(l) || /==== /.test(l));
    const fail = lines.filter((l) => l.startsWith('FAIL'));
    const total = /(\d+)\/(\d+)/.exec(lines.filter((l) => l.includes('====')).pop() ?? '');
    const secs = Math.round((Date.now() - started) / 1000);
    resolve({ name, code: c ?? 1, fail: fail.slice(0, 8), total: total ? total[0] : '', secs });
  });
});

const summary = [];
let idx = 0;
const worker = async () => {
  while (idx < names.length) {
    const name = names[idx++];
    const r = await runOne(name);
    summary.push(r);
    console.log(`\n### ${name} (${r.secs}s) ${r.code || r.fail.length ? 'FAIL' : 'ok'} ${r.total}`);
    for (const f of r.fail) console.log('  ' + f.slice(0, 400));
  }
};
await Promise.all(Array.from({ length: Math.min(conc, names.length) }, () => worker()));

summary.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name));
console.log('\n===== 회귀 요약 =====');
for (const s of summary) console.log(`${s.code || s.fail.length ? 'FAIL' : 'PASS'} · ${s.name} — ${s.total || s.secs + 's'}`);
console.log(`묶음 ${summary.length}개 · 실패 ${summary.filter((s) => s.code || s.fail.length).length}`);
if (server) await server.close().catch(() => undefined);
if (summary.some((s) => s.code || s.fail.length)) process.exitCode = 1;
process.exit(process.exitCode ?? 0);
