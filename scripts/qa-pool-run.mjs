/**
 * 마스터 풀 실행 CLI — esbuild 로 실행기를 번들한 뒤 그대로 실행한다.
 *
 *   node scripts/qa-pool-run.mjs --size 2000 --out qa-results/v2315-pool-batch1.json --batch v23.15-b1
 *   node scripts/qa-pool-run.mjs --size 30 --axes A05 --out qa-results/qa-smoke.json   # 스모크
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const NODE = process.execPath;
const ESBUILD = path.join(ROOT, 'node_modules/.bin/esbuild');
const ENTRY = path.join(ROOT, 'scripts/qa-pool-run-entry.ts');
const BUNDLE = path.join(ROOT, 'qa-results/qa-pool-run.mjs');
const DEFINE = JSON.stringify({
  BASE_URL: '/',
  PROD: false,
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: '',
  VITE_GOOGLE_MAPS_API_KEY: '',
  VITE_KAKAO_MAPS_API_KEY: '',
  VITE_SOCIAL_LOGIN_ENABLED: '',
});

execFileSync(ESBUILD, [ENTRY, '--bundle', '--format=esm', '--platform=node', `--outfile=${BUNDLE}`, `--define:import.meta.env=${DEFINE}`], {
  cwd: ROOT,
  stdio: 'inherit',
});

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'qa-results/qa-pool-batch.json');
const run = execFileSync(NODE, [BUNDLE, ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
process.stdout.write(run);
// 요약만 다시 읽어 보여 준다
try {
  const report = JSON.parse(readFileSync(out, 'utf8'));
  console.log(`report: ${out} · ${report.size} executed · ${report.passed} passed · ${report.failed} failed`);
} catch {
  /* ignore */
}
