// 저장된 A10 게스트 토큰을 delete_my_account(RPC)로 지운다. 사용: node scripts/_a10-cleanup.mjs qa-results/a10-r5b2-accounts.json
import { readFileSync } from 'node:fs';
const file = process.argv[2];
const env = Object.fromEntries(readFileSync('/workspace/work/moaplan/.env','utf8').split('\n').filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')).trim(), l.slice(l.indexOf('=')+1).trim()]));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY;
const accounts = JSON.parse(readFileSync(file,'utf8'));
for (const [name, acc] of Object.entries(accounts)) {
  if (!acc?.token) { console.log(name, 'no token'); continue; }
  const res = await fetch(`${API}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${acc.token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  console.log(name, acc.id ?? '', res.status, (await res.text()).slice(0,60));
}
