/**
 * cities.json → src/data/destinations.ts 에 붙일 overseas(...) 줄 (1회용).
 * Photon 이 엉뚱한 동명 마을을 준 건은 손으로 바로잡는다(좌표는 공개 지도 기준).
 */
import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync('.tmp-data/cities.json', 'utf8'));
const countries = new Map(JSON.parse(fs.readFileSync('.tmp-data/countries.json', 'utf8')).map((c) => [c.cc, c]));

/** 손으로 바로잡은 도시 — [lat, lng] 은 시내 중심. */
const FIX = {
  유후인: { lat: 33.2644, lng: 131.3556 },
  시아르가오: { lat: 9.848, lng: 126.048, name: 'Siargao' },
  무이네: { lat: 10.9333, lng: 108.2869, cc: 'VN' },
  사파: { lat: 22.3364, lng: 103.8438, cc: 'VN' },
  하롱: { lat: 20.9516, lng: 107.0802, cc: 'VN' },
  지우펀: { lat: 25.1092, lng: 121.8448 },
  페낭: { lat: 5.4141, lng: 100.3288, cc: 'MY' },
  랑카위: { lat: 6.3525, lng: 99.8, cc: 'MY' },
  산토리니: { lat: 36.4167, lng: 25.4333, cc: 'GR' },
  안탈리아: { lat: 36.8969, lng: 30.7133 },
  이즈미르: { lat: 38.4237, lng: 27.1428 },
  오악사카: { lat: 17.0732, lng: -96.7266 },
  말레: { lat: 4.1755, lng: 73.5093, cc: 'MV' },
  시라카와고: { lat: 36.2578, lng: 136.8986 },
  자이푸르: { lat: 26.9124, lng: 75.7873 },
  나라: { lat: 34.6851, lng: 135.8048 },
};

/** 검색 별칭 — 한국어·영어로 자주 부르는 다른 이름. */
const ALIAS = {
  하롱: ['하롱베이', 'halong', 'ha long bay'],
  시라카와고: ['시라카와', 'shirakawago', 'shirakawa-go'],
  괴레메: ['카파도키아', 'cappadocia'],
  로스카보스: ['카보', 'cabo', 'los cabos'],
  지우펀: ['chiufen', 'jioufen'],
  말레: ['malé'],
  오악사카: ['oaxaca de juarez'],
  코론: ['coron town'],
  두마게티: ['dumaguete city'],
  나라: ['nara'],
  롬복: ['lombok island'],
  시아르가오: ['siargao island'],
};

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const used = new Set();
const out = [];
for (const r of rows) {
  const fix = FIX[r.ko] ?? {};
  const cc = fix.cc ?? r.cc;
  const country = countries.get(cc);
  if (!country) {
    console.log(`SKIP ${r.ko} — no country ${cc}`);
    continue;
  }
  const cityEn = r.en;
  const id = `city-${cc.toLowerCase()}-${slug(cityEn)}`;
  if (used.has(id)) {
    console.log(`DUP ${id}`);
    continue;
  }
  used.add(id);
  const tz = cc === 'VN' ? 'Asia/Ho_Chi_Minh' : r.tz || country.tz;
  const aliases = [cityEn.toLowerCase(), ...(ALIAS[r.ko] ?? [])];
  const aliasText = aliases.length ? `\n    aliases: [${aliases.map((a) => `'${a.replace(/'/g, "\\'")}'`).join(', ')}],` : '';
  out.push(
    `  overseas('${id}', '${country.ko}', '${country.en.replace(/'/g, "\\'")}', '${r.ko}', '${cityEn.replace(/'/g, "\\'")}', {\n` +
      `    lat: ${(fix.lat ?? r.lat).toFixed(4)}, lng: ${(fix.lng ?? r.lng).toFixed(4)}, currency: '${country.currency}', driverLang: '${country.lang}', tz: '${tz}', flag: '${flag(cc)}',${aliasText}\n` +
      `  }),`,
  );
}

function flag(cc) {
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

fs.writeFileSync('.tmp-data/city-lines.txt', out.join('\n'));
console.log(out.length, 'lines');
console.log(out.slice(0, 6).join('\n'));
