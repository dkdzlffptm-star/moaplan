import { readFileSync } from 'node:fs';
const s = Object.fromEntries(readFileSync('/workspace/.secrets/moaplan.env','utf8').split('\n').filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')).trim(), l.slice(l.indexOf('=')+1).trim()]));
const res = await fetch(`https://api.supabase.com/v1/projects/${s.SUPABASE_PROJECT_REF}/config/auth`, { headers: { Authorization: `Bearer ${s.SUPABASE_ACCESS_TOKEN}` } });
const j = await res.json().catch(()=>null);
console.log(res.status);
const pick = {};
for (const k of Object.keys(j ?? {})) if (/rate|anonymous|limit/i.test(k)) pick[k]=j[k];
console.log(JSON.stringify(pick,null,1));
