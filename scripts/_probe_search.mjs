import fs from 'fs';
const env = Object.fromEntries(fs.readFileSync('.env','utf8').split('\n').filter(l=>l&&!l.startsWith('#')&&l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim()];}));
const kk = env.VITE_KAKAO_REST_API_KEY;
const names = ['도톤보리 & 글리코상','구로몬 시장','오코노미야키 미즈노','도톤보리','Kuromon Market'];
for (const q of names) {
  console.log('\n=== ', q);
  try {
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=4&lang=ko`);
    const j = await r.json();
    console.log('photon', (j.features||[]).map(f=>({n:f.properties.name, c:f.properties.city, co:f.properties.country, lat:f.geometry.coordinates[1], lng:f.geometry.coordinates[0]})));
  } catch(e){ console.log('photon err', e.message); }
  await new Promise(r=>setTimeout(r,800));
}
for (const q of names) {
  console.log('\n=== kakao ', q);
  try {
    const r = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(q)}&size=3`, { headers: { Authorization: `KakaoAK ${kk}` } });
    const j = await r.json();
    console.log((j.documents||[]).map(d=>({n:d.place_name, a:d.road_address_name||d.address_name, lat:d.y, lng:d.x})));
  } catch(e){ console.log('kakao err', e.message); }
}
