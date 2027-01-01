for (const url of [
  'https://photon.komoot.io/api/?q=Kuromon%20Market&limit=3',
  'https://photon.komoot.io/api/?q=Kuromon%20Market&limit=3&lang=ko',
  'https://photon.komoot.io/api/?q=' + encodeURIComponent('구로몬 시장') + '&limit=3',
  'https://photon.komoot.io/api/?q=' + encodeURIComponent('오코노미야키 미즈노') + '&limit=3',
  'https://photon.komoot.io/api/?q=' + encodeURIComponent('도톤보리') + '&limit=3',
]) {
  const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' } });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = null; }
  console.log(url.slice(0,110), r.status, j ? (j.features||[]).slice(0,3).map(f=>[f.properties.name, f.properties.city, f.properties.country, f.geometry.coordinates.map(x=>+x.toFixed(4))]) : t.slice(0,200));
  await new Promise(r=>setTimeout(r,1200));
}
