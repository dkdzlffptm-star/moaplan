import { searchOverseasPlaces } from '../src/lib/overseasSearch';
import { searchKakaoContextual } from '../src/lib/geocode';

const store: Record<string,string> = {};
(globalThis as any).localStorage = { getItem: (k:string)=>store[k] ?? null, setItem: (k:string,v:string)=>{store[k]=v;}, removeItem:(k:string)=>{delete store[k];} };
(globalThis as any).window = globalThis;
const names = ['도톤보리 & 글리코상','구로몬 시장','오코노미야키 미즈노','성수 카페'];
for (const q of names) {
  const t0 = Date.now();
  try {
    const rows = await searchOverseasPlaces({ query: q });
    console.log('\n=== overseas', q, Date.now()-t0, 'ms');
    console.log(rows.slice(0,4).map(r=>({n:r.name, a:r.address, lat:r.lat, lng:r.lng, src:r.source})));
  } catch(e:any) { console.log('err', q, e?.message); }
  if (q === '성수 카페') {
    try { const k = await searchKakaoContextual(q, {}); console.log('kakao', k.slice(0,3).map(r=>({n:r.name,a:r.address}))); } catch(e:any){ console.log('kerr', e.message); }
  }
}
process.exit(0);
