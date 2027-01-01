import { resolveBatchPlace, pickBatchLatinMatch } from '../src/lib/batchPlaceResolve';
const store: Record<string,string> = {};
(globalThis as any).localStorage = { getItem: (k:string)=>store[k] ?? null, setItem: (k:string,v:string)=>{store[k]=v;}, removeItem:(k:string)=>{delete store[k];} };
(globalThis as any).window = globalThis;
for (const [q, hint] of [
  ['도톤보리 & 글리코상', null],
  ['도톤보리 & 글리코상', { label: '오사카', lat: 34.6937, lng: 135.5023 }],
  ['오코노미야키 미즈노', null],
  ['구로몬 시장', null],
] as [string, any][]) {
  const t0 = Date.now();
  const r = await resolveBatchPlace(q, hint, { timeoutMs: 28000 });
  console.log(q, hint ? 'hint' : 'nohint', Date.now()-t0, 'ms →', JSON.stringify(r));
}
process.exit(0);
