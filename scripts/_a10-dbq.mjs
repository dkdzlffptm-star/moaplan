// A10 실서버 검증 보조 — Supabase Management API 로 SQL 한 줄을 실행한다.
//   node scripts/_a10-dbq.mjs "select ..."
import { readFileSync } from 'node:fs';

function readSecrets() {
  try {
    return Object.fromEntries(
      readFileSync('/workspace/.secrets/moaplan.env', 'utf8')
        .split('\n')
        .filter((l) => l.includes('='))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}

const s = readSecrets();
const q = process.argv[2];
const res = await fetch(`https://api.supabase.com/v1/projects/${s.SUPABASE_PROJECT_REF}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${s.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: q }),
});
const text = await res.text();
console.log(res.status, text.length);
if (process.argv[3]) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.argv[3], text);
} else {
  console.log(text.slice(0, 6000));
}
