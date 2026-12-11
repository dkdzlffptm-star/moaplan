import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env','utf8').split('\n').filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')).trim(), l.slice(l.indexOf('=')+1).trim()]));
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
for (const [label, init] of [['signup-empty',{method:'POST',body:'{}',headers:{apikey:key,'Content-Type':'application/json'}}],['anon-endpoint',{method:'POST',body:'{}',headers:{apikey:key,'Content-Type':'application/json'}}]]) {
  const u = label==='anon-endpoint' ? `${url}/auth/v1/anonymous` : `${url}/auth/v1/signup`;
  const res = await fetch(u, init);
  const t = await res.text();
  console.log(label, u, res.status, t.slice(0,200));
}
