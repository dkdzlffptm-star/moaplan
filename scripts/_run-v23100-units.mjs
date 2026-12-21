/**
 * v23.98 단위 회귀 일괄 실행기 — verify:v2334:unit ~ verify:v23100:unit 를 차례로 spawn 해 통과/실패만 모은다.
 *   node scripts/_run-v23100-units.mjs
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ROOT = process.cwd();
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const names = Object.keys(pkg.scripts)
  .filter((k) => {
    const m = k.match(/^verify:v(23\d\d):unit$/);
    return m && Number(m[1]) >= 2334;
  })
  .sort((a, b) => Number(a.match(/v(\d+)/)[1]) - Number(b.match(/v(\d+)/)[1]));
const only = process.argv.slice(2);
const targets = only.length ? names.filter((n) => only.some((o) => n.includes(o))) : names;
const summary = [];
for (const name of targets) {
  const started = Date.now();
  let out = '';
  const code = await new Promise((resolve) => {
    const child = spawn('npm', ['run', name], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* ignore */ } out += '\n[TIMEOUT 120s]\n'; }, 120000);
    child.stdout.on('data', (d) => { out += String(d); });
    child.stderr.on('data', (d) => { out += String(d); });
    child.on('close', (c) => { clearTimeout(timer); resolve(c ?? 1); });
  });
  const fails = out.split('\n').filter((l) => l.startsWith('FAIL'));
  const total = /==== .*?(\d+)건 · 통과 (\d+) · 실패 (\d+)/.exec(out);
  summary.push({ name, ok: code === 0 && fails.length === 0, fails, total: total ? total[0].replace('==== ', '') : '' , secs: Math.round((Date.now() - started) / 1000) });
  console.log(`\n### ${name} ${code === 0 && !fails.length ? 'ok' : 'FAIL'} ${total ? total[0] : ''} (${Math.round((Date.now() - started) / 1000)}s)`);
  for (const f of fails.slice(0, 10)) console.log('  ' + f.slice(0, 700));
}
console.log('\n===== 단위 회귀 요약 =====');
for (const s of summary) console.log(`${s.ok ? 'PASS' : 'FAIL'} · ${s.name} — ${s.total}`);
console.log(`단위 ${summary.length}종 · 실패 ${summary.filter((s) => !s.ok).length}`);
if (summary.some((s) => !s.ok)) process.exitCode = 1;
