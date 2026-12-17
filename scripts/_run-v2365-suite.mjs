/**
 * v23.65 회귀 묶음 실행기 — 프리뷰 서버 하나(127.0.0.1:4173)를 띄워 두고
 * 넘겨받은 npm 스크립트들을 차례로 실행해 통과/실패만 모아 보여 준다.
 *
 *   node scripts/_run-v2365-suite.mjs verify:v2334 verify:v2335 ...
 */
import { preview } from 'vite';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const names = process.argv.slice(2);
const summary = [];
for (const name of names) {
  const started = Date.now();
  let out = '';
  let code = 0;
  try {
    out = execFileSync('npm', ['run', name], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: process.env }).toString();
  } catch (error) {
    code = 1;
    out = `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
  const lines = out.split('\n').filter((l) => /^(PASS|FAIL) · /.test(l) || /==== /.test(l));
  const fail = lines.filter((l) => l.startsWith('FAIL'));
  const total = /(\d+)건 · 통과 (\d+) · 실패 (\d+)/.exec(out);
  summary.push({ name, code, fail: fail.length, line: lines.filter((l) => l.includes('====')).pop() ?? '', secs: Math.round((Date.now() - started) / 1000) });
  console.log(`\n### ${name} (${Math.round((Date.now() - started) / 1000)}s) ${total ? total[0] : code ? 'FAIL' : 'ok'}`);
  for (const f of fail.slice(0, 6)) console.log('  ' + f);
}
console.log('\n===== 회귀 요약 =====');
for (const s of summary) console.log(`${s.code || s.fail ? 'FAIL' : 'PASS'} · ${s.name} — ${s.line || `${s.secs}s`}`);
console.log(`묶음 ${summary.length}개 · 실패 ${summary.filter((s) => s.code || s.fail).length}`);
if (server) await server.close().catch(() => undefined);
if (summary.some((s) => s.code || s.fail)) process.exitCode = 1;
