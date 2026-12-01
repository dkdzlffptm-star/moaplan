// Supabase Management API SQL runner (QA only).
// usage: node scripts/_dbq.mjs "select 1"   or   echo "select 1" | node scripts/_dbq.mjs
import fs from 'node:fs';

const envPath = '/workspace/.secrets/moaplan.env';
const env = {};
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const ref = env.SUPABASE_PROJECT_REF;
const token = env.SUPABASE_ACCESS_TOKEN;

let sql = process.argv[2];
if (!sql) {
  sql = fs.readFileSync(0, 'utf8');
}
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: sql }),
});
const text = await res.text();
if (!res.ok) {
  console.error('HTTP', res.status, text);
  process.exit(1);
}
try {
  console.log(JSON.stringify(JSON.parse(text), null, 1));
} catch {
  console.log(text);
}
