/**
 * v23.69 회귀 묶음 실행기 — 프리뷰 서버 하나(127.0.0.1:4173)를 띄워 두고
 * 넘겨받은 npm 스크립트들을 차례로 실행해 통과/실패만 모아 보여 준다.
 * (v2366 의 execFileSync 버전은 이 셸에서 npm 실행이 멈춰 spawn 으로 다시 쓴다.)
 *
 *   node scripts/_run-v2369-suite.mjs verify:v2335 verify:v2337 ...
 */
import { preview } from 'vite';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const names = process.argv.slice(2);
const summary = [];
for (const name of names) {
  const started = Date.now();
  let out = '';
  const code = await new Promise((resolve) => {
    const child = spawn('npm', ['run', name], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      out += '\n[TIMEOUT 200s]\n';
    }, 200000);
    child.stdout.on('data', (d) => { out += String(d); });
    child.stderr.on('data', (d) => { out += String(d); });
    child.on('close', (c) => { clearTimeout(timer); resolve(c ?? 1); });
  });
  const lines = out.split('\n').filter((l) => /^(PASS|FAIL) · /.test(l) || /==== /.test(l));
  const fail = lines.filter((l) => l.startsWith('FAIL'));
  const totalLine = lines.filter((l) => l.includes('====')).pop() ?? '';
  const total = /(\d+)건 · 통과 (\d+) · 실패 (\d+)/.exec(out) ?? /(\d+)\/(\d+)/.exec(totalLine);
  const secs = Math.round((Date.now() - started) / 1000);
  summary.push({ name, code, fail: fail.length, line: totalLine || `${secs}s`, secs });
  console.log(`\n### ${name} (${secs}s) ${code || fail.length ? 'FAIL' : 'ok'}${total ? ' ' + total[0] : ''}`);
  for (const f of fail.slice(0, 6)) console.log('  ' + f.slice(0, 300));
  if (code && !fail.length) console.log('  ' + out.split('\n').filter((l) => l.trim()).slice(-6).join('\n  ').slice(0, 600));
}
console.log('\n===== 회귀 요약 =====');
for (const s of summary) console.log(`${s.code || s.fail ? 'FAIL' : 'PASS'} · ${s.name} — ${s.line}`);
console.log(`묶음 ${summary.length}개 · 실패 ${summary.filter((s) => s.code || s.fail).length}`);
if (server) await server.close().catch(() => undefined);
if (summary.some((s) => s.code || s.fail)) process.exitCode = 1;
process.exit(process.exitCode ?? 0);
