/**
 * v22.5 데이터 생성기(1회용) — 나라 표(cc·한글명·영문명·통화·대표 시간대)와
 * 사전에 추가할 해외 소도시의 실제 좌표·시간대를 무료 공개 데이터로 확정한다.
 *
 *   node scripts/.gen-v225-data.mjs countries
 *   node scripts/.gen-v225-data.mjs cities
 *
 * 결과는 .tmp-data/ 에 남기고, 사람이 확인한 뒤 src/data 로 옮긴다(커밋 대상 아님).
 */
import fs from 'node:fs';

const OUT = '.tmp-data';
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 여러 시간대를 쓰는 나라 — '나라 전체'를 하나의 현지 시각으로 정하면 오해를 부른다. */
const MULTI_ZONE = new Set(['US', 'CA', 'AU', 'RU', 'ID', 'MX', 'BR', 'CL', 'EC', 'NZ', 'ES', 'PT', 'FR', 'NO', 'GL', 'KZ', 'FM', 'KI', 'PF', 'UA', 'MN', 'CN', 'AQ']);
/** 기사님 화면 기본 언어 — 나라 코드로 정한다(그 외 영어). */
const DRIVER_LANG = { KR: 'ko', JP: 'ja', TW: 'zh-TW', HK: 'zh-TW', MO: 'zh-TW', CN: 'zh-CN', VN: 'vi', TH: 'th', ID: 'id' };

async function openMeteoTz(lat, lng) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m&timezone=auto`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.status === 429) {
        await sleep(1200 * (attempt + 1));
        continue;
      }
      if (!res.ok) return '';
      const body = await res.json();
      return typeof body.timezone === 'string' ? body.timezone : '';
    } catch {
      await sleep(600);
    }
  }
  return '';
}

async function photonCity(en, cc) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(en)}&limit=6&layer=city&lang=en`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const body = await res.json();
    const rows = (body.features ?? []).map((f) => ({ p: f.properties ?? {}, c: f.geometry?.coordinates ?? [] }));
    const same = rows.filter((r) => String(r.p.countrycode ?? '').toUpperCase() === cc);
    const pick = same[0] ?? rows[0];
    if (!pick || pick.c.length < 2) return null;
    return {
      name: String(pick.p.name ?? ''),
      country: String(pick.p.country ?? ''),
      cc: String(pick.p.countrycode ?? '').toUpperCase(),
      state: String(pick.p.state ?? ''),
      lat: Number(pick.c[1]),
      lng: Number(pick.c[0]),
      osmValue: String(pick.p.osm_value ?? ''),
      matchedCountry: same.length > 0,
    };
  } catch {
    return null;
  }
}

/** (한글, 영문, ISO2) — 한국인이 자주 찾는 해외 도시·휴양지. */
const CITIES = [
  // 일본
  ['마쓰야마', 'Matsuyama', 'JP'], ['다카마쓰', 'Takamatsu', 'JP'], ['가나자와', 'Kanazawa', 'JP'],
  ['유후인', 'Yufuin', 'JP'], ['벳푸', 'Beppu', 'JP'], ['구마모토', 'Kumamoto', 'JP'],
  ['가고시마', 'Kagoshima', 'JP'], ['하코다테', 'Hakodate', 'JP'], ['다카야마', 'Takayama', 'JP'],
  ['오카야마', 'Okayama', 'JP'], ['히메지', 'Himeji', 'JP'], ['나가사키', 'Nagasaki', 'JP'],
  ['요코하마', 'Yokohama', 'JP'], ['나라', 'Nara', 'JP'], ['고베', 'Kobe', 'JP'],
  ['마쓰모토', 'Matsumoto', 'JP'], ['가루이자와', 'Karuizawa', 'JP'], ['니코', 'Nikko', 'JP'],
  ['시라카와고', 'Shirakawa', 'JP'], ['아오모리', 'Aomori', 'JP'],
  // 필리핀
  ['코론', 'Coron', 'PH'], ['모알보알', 'Moalboal', 'PH'], ['두마게티', 'Dumaguete', 'PH'],
  ['시아르가오', 'Siargao', 'PH'], ['다바오', 'Davao', 'PH'], ['바기오', 'Baguio', 'PH'],
  // 베트남
  ['무이네', 'Mui Ne', 'VN'], ['달랏', 'Da Lat', 'VN'], ['후에', 'Hue', 'VN'],
  ['사파', 'Sapa', 'VN'], ['하이퐁', 'Hai Phong', 'VN'], ['하롱', 'Ha Long', 'VN'],
  // 태국
  ['코사무이', 'Ko Samui', 'TH'], ['끄라비', 'Krabi', 'TH'], ['코팡안', 'Ko Pha Ngan', 'TH'],
  ['아유타야', 'Ayutthaya', 'TH'], ['치앙라이', 'Chiang Rai', 'TH'], ['후아힌', 'Hua Hin', 'TH'],
  // 대만
  ['타이중', 'Taichung', 'TW'], ['타이난', 'Tainan', 'TW'], ['화롄', 'Hualien', 'TW'], ['지우펀', 'Jiufen', 'TW'],
  // 인도네시아
  ['롬복', 'Lombok', 'ID'], ['조그자', 'Yogyakarta', 'ID'], ['라부안바조', 'Labuan Bajo', 'ID'], ['마나도', 'Manado', 'ID'],
  // 말레이시아
  ['페낭', 'Penang', 'MY'], ['랑카위', 'Langkawi', 'MY'], ['말라카', 'Malacca', 'MY'],
  // 스위스
  ['그린델발트', 'Grindelwald', 'CH'], ['인터라켄', 'Interlaken', 'CH'], ['체르마트', 'Zermatt', 'CH'],
  ['루체른', 'Lucerne', 'CH'], ['베른', 'Bern', 'CH'],
  // 스페인
  ['그라나다', 'Granada', 'ES'], ['론다', 'Ronda', 'ES'], ['세비야', 'Seville', 'ES'],
  ['발렌시아', 'Valencia', 'ES'], ['빌바오', 'Bilbao', 'ES'], ['산세바스티안', 'San Sebastian', 'ES'],
  // 이탈리아
  ['포지타노', 'Positano', 'IT'], ['아말피', 'Amalfi', 'IT'], ['소렌토', 'Sorrento', 'IT'],
  ['베네치아', 'Venice', 'IT'], ['피렌체', 'Florence', 'IT'], ['시에나', 'Siena', 'IT'],
  // 오스트리아·독일·프랑스·주변
  ['할슈타트', 'Hallstatt', 'AT'], ['잘츠부르크', 'Salzburg', 'AT'], ['인스브루크', 'Innsbruck', 'AT'],
  ['쾰른', 'Cologne', 'DE'], ['함부르크', 'Hamburg', 'DE'], ['하이델베르크', 'Heidelberg', 'DE'], ['로텐부르크', 'Rothenburg', 'DE'],
  ['니스', 'Nice', 'FR'], ['마르세유', 'Marseille', 'FR'], ['리옹', 'Lyon', 'FR'], ['보르도', 'Bordeaux', 'FR'], ['스트라스부르', 'Strasbourg', 'FR'],
  ['로테르담', 'Rotterdam', 'NL'], ['브뤼헤', 'Bruges', 'BE'], ['겐트', 'Ghent', 'BE'],
  // 영국·아일랜드
  ['에든버러', 'Edinburgh', 'GB'], ['맨체스터', 'Manchester', 'GB'], ['옥스퍼드', 'Oxford', 'GB'],
  ['케임브리지', 'Cambridge', 'GB'], ['벨파스트', 'Belfast', 'GB'], ['더블린', 'Dublin', 'IE'], ['골웨이', 'Galway', 'IE'],
  // 북유럽·중부유럽
  ['베르겐', 'Bergen', 'NO'], ['트롬쇠', 'Tromso', 'NO'], ['로바니에미', 'Rovaniemi', 'FI'],
  ['포르투', 'Porto', 'PT'], ['신트라', 'Sintra', 'PT'], ['파로', 'Faro', 'PT'],
  ['체스키크룸로프', 'Cesky Krumlov', 'CZ'], ['카를로비바리', 'Karlovy Vary', 'CZ'],
  ['두브로브니크', 'Dubrovnik', 'HR'], ['스플리트', 'Split', 'HR'], ['자다르', 'Zadar', 'HR'],
  ['산토리니', 'Santorini', 'GR'], ['미코노스', 'Mykonos', 'GR'], ['테살로니키', 'Thessaloniki', 'GR'],
  ['괴레메', 'Goreme', 'TR'], ['안탈리아', 'Antalya', 'TR'], ['이즈미르', 'Izmir', 'TR'],
  // 오세아니아
  ['퀸스타운', 'Queenstown', 'NZ'], ['크라이스트처치', 'Christchurch', 'NZ'], ['로토루아', 'Rotorua', 'NZ'], ['웰링턴', 'Wellington', 'NZ'],
  ['멜버른', 'Melbourne', 'AU'], ['브리즈번', 'Brisbane', 'AU'], ['골드코스트', 'Gold Coast', 'AU'],
  ['케언스', 'Cairns', 'AU'], ['퍼스', 'Perth', 'AU'], ['애들레이드', 'Adelaide', 'AU'],
  // 미주
  ['밴프', 'Banff', 'CA'], ['몬트리올', 'Montreal', 'CA'], ['퀘벡시티', 'Quebec City', 'CA'], ['캘거리', 'Calgary', 'CA'], ['빅토리아', 'Victoria', 'CA'],
  ['포틀랜드', 'Portland', 'US'], ['덴버', 'Denver', 'US'], ['샌디에이고', 'San Diego', 'US'],
  ['올랜도', 'Orlando', 'US'], ['뉴올리언스', 'New Orleans', 'US'], ['라스베이거스', 'Las Vegas', 'US'],
  ['로스카보스', 'Cabo San Lucas', 'MX'], ['과달라하라', 'Guadalajara', 'MX'], ['오악사카', 'Oaxaca', 'MX'], ['툴룸', 'Tulum', 'MX'],
  ['리우데자네이루', 'Rio de Janeiro', 'BR'], ['상파울루', 'Sao Paulo', 'BR'], ['부에노스아이레스', 'Buenos Aires', 'AR'],
  ['리마', 'Lima', 'PE'], ['쿠스코', 'Cusco', 'PE'], ['산티아고', 'Santiago', 'CL'],
  ['보고타', 'Bogota', 'CO'], ['카르타헤나', 'Cartagena', 'CO'], ['산호세', 'San Jose', 'CR'],
  // 중동·아프리카·중앙아시아·남아시아
  ['마라케시', 'Marrakesh', 'MA'], ['케이프타운', 'Cape Town', 'ZA'], ['나이로비', 'Nairobi', 'KE'], ['잔지바르', 'Zanzibar', 'TZ'],
  ['아부다비', 'Abu Dhabi', 'AE'], ['도하', 'Doha', 'QA'], ['암만', 'Amman', 'JO'], ['예루살렘', 'Jerusalem', 'IL'],
  ['사마르칸트', 'Samarkand', 'UZ'], ['타슈켄트', 'Tashkent', 'UZ'], ['알마티', 'Almaty', 'KZ'], ['울란바토르', 'Ulaanbaatar', 'MN'],
  ['씨엠립', 'Siem Reap', 'KH'], ['루앙프라방', 'Luang Prabang', 'LA'], ['양곤', 'Yangon', 'MM'],
  ['뭄바이', 'Mumbai', 'IN'], ['자이푸르', 'Jaipur', 'IN'], ['바라나시', 'Varanasi', 'IN'],
  ['카트만두', 'Kathmandu', 'NP'], ['말레', 'Male', 'MV'], ['콜롬보', 'Colombo', 'LK'], ['룩소르', 'Luxor', 'EG'],
];

async function genCountries() {
  if (!fs.existsSync(`${OUT}/mledoze.json`)) {
    console.log('· 나라 원본 데이터 내려받기(mledoze/countries)');
    const res = await fetch('https://raw.githubusercontent.com/mledoze/countries/master/countries.json');
    fs.writeFileSync(`${OUT}/mledoze.json`, await res.text());
  }
  const all = JSON.parse(fs.readFileSync(`${OUT}/mledoze.json`, 'utf8'));
  const rows = [];
  for (const c of all) {
    const cc = c.cca2;
    if (!cc || ['AQ', 'BV', 'HM', 'TF', 'GS', 'IO', 'PN', 'NF', 'CX', 'CC', 'EH'].includes(cc)) continue;
    const ko = c.translations?.kor?.common ?? '';
    if (!ko) continue;
    const currencies = Object.keys(c.currencies ?? {});
    const currency = currencies[0] ?? 'USD';
    const [lat, lng] = c.latlng ?? [0, 0];
    const tz = await openMeteoTz(lat, lng);
    rows.push({ cc, ko, en: c.name.common, currency, lat, lng, tz, multiZone: MULTI_ZONE.has(cc), lang: DRIVER_LANG[cc] ?? 'en' });
    process.stdout.write(`\r${rows.length}`);
    await sleep(120);
  }
  fs.writeFileSync(`${OUT}/countries.json`, JSON.stringify(rows, null, 1));
  console.log(`\ncountries ${rows.length} · tz missing ${rows.filter((r) => !r.tz).length}`);
}

async function genCities() {
  const countries = JSON.parse(fs.readFileSync(`${OUT}/countries.json`, 'utf8'));
  const byCc = new Map(countries.map((c) => [c.cc, c]));
  const prev = fs.existsSync(`${OUT}/cities.json`) ? JSON.parse(fs.readFileSync(`${OUT}/cities.json`, 'utf8')) : [];
  const out = [...prev];
  const done = new Set(prev.map((r) => `${r.ko}|${r.en}`));
  for (const [ko, en, cc] of CITIES) {
    if (done.has(`${ko}|${en}`)) continue;
    await sleep(1150);
    const hit = await photonCity(en, cc);
    if (!hit) {
      console.log(`MISS ${ko}/${en}/${cc}`);
      continue;
    }
    void byCc.get(hit.cc);
    const tz = await openMeteoTz(hit.lat, hit.lng);
    out.push({ ko, en, cc: hit.cc, expectedCc: cc, matched: hit.matchedCountry, name: hit.name, country: hit.country, state: hit.state, lat: Number(hit.lat.toFixed(4)), lng: Number(hit.lng.toFixed(4)), tz, osmValue: hit.osmValue });
    fs.writeFileSync(`${OUT}/cities.json`, JSON.stringify(out, null, 1));
    console.log(`${ko} | ${en} → ${hit.name}, ${hit.country} (${hit.cc}) ${hit.lat.toFixed(3)},${hit.lng.toFixed(3)} ${tz}${hit.matchedCountry ? '' : '  ⚠️country'}`);
  }
  fs.writeFileSync(`${OUT}/cities.json`, JSON.stringify(out, null, 1));
  console.log(`cities ${out.length}/${CITIES.length}`);
}

const mode = process.argv[2];
if (mode === 'countries') await genCountries();
else if (mode === 'cities') await genCities();
else console.log('usage: countries|cities');
