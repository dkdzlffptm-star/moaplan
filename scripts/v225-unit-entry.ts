/**
 * v22.5 (0.7.5) 단위 테스트 — 전 세계 도시 선택(사전 확장 + 실시간 검색 + 시간대·통화 연동).
 *
 *   node_modules/.bin/esbuild scripts/v225-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v225-unit.mjs
 *   node /tmp/v225-unit.mjs v225-unit-results.json
 *
 * 경계: 사전에 추가한 해외 소도시(코론·그린델발트·마쓰야마·퀸스타운·그라나다·무이네·포지타노·할슈타트)의
 *      통화·시간대·좌표 / 나라 표(239개국) 정합성 / 전 세계 검색으로 고른 도시의 기억·해석·저장 메타 /
 *      다중 시간대 국가의 좌표 기반 시간대 추정(퍼스·포틀랜드·라부안바조·캉쿤 등) /
 *      통화·환율 표 누락 0 / 기존 사전 회귀.
 */

// --- 브라우저 API 최소 폴리필 (localStorage·window 를 쓰는 모듈을 node에서 돌리기 위해) ---
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).window = {
  localStorage: store,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '' },
  navigator: { language: 'ko-KR' },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};

const results: { id: string; area: string; name: string; ok: boolean; detail: string }[] = [];
let seq = 0;

function record(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  const id = `U-${String(seq).padStart(3, '0')}`;
  results.push({ id, area, name, ok, detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL ${id} · ${name} — ${String(detail).slice(0, 300)}`);
  return ok;
}

function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  return record(area, name, a === e, `actual=${a} expected=${e}`);
}

function near(area: string, name: string, actual: number, expected: number, tolerance: number) {
  return record(area, name, Math.abs(actual - expected) <= tolerance, `actual=${actual} expected=${expected}±${tolerance}`);
}

async function main() {
  const destData = await import('../src/data/destinations');
  const countries = await import('../src/data/countries');
  const dynamic = await import('../src/data/dynamicDestinations');
  const globalCities = await import('../src/lib/globalCities');
  const currency = await import('../src/lib/planCurrency');
  const timezone = await import('../src/lib/timezone');
  const places = await import('../src/data/places');
  const weather = await import('../src/lib/weather');
  const mapScope = await import('../src/lib/mapScope');
  const guess = await import('../src/lib/destinationGuess');
  const types = await import('../src/types');

  // ---------- 1. 사전에 새로 넣은 해외 소도시 ----------
  const curated: Array<[string, string, string, string, number, number]> = [
    // 검색어, 기대 통화, 기대 시간대, 기대 도시명, 위도, 경도
    ['코론', 'PHP', 'Asia/Manila', '코론', 12.0, 120.2],
    ['모알보알', 'PHP', 'Asia/Manila', '모알보알', 9.94, 123.39],
    ['마쓰야마', 'JPY', 'Asia/Tokyo', '마쓰야마', 33.84, 132.77],
    ['다카마쓰', 'JPY', 'Asia/Tokyo', '다카마쓰', 34.34, 134.05],
    ['그린델발트', 'CHF', 'Europe/Zurich', '그린델발트', 46.62, 8.04],
    ['그라나다', 'EUR', 'Europe/Madrid', '그라나다', 37.17, -3.6],
    ['퀸스타운', 'NZD', 'Pacific/Auckland', '퀸스타운', -45.03, 168.66],
    ['무이네', 'VND', 'Asia/Ho_Chi_Minh', '무이네', 10.93, 108.29],
    ['포지타노', 'EUR', 'Europe/Rome', '포지타노', 40.63, 14.49],
    ['할슈타트', 'EUR', 'Europe/Vienna', '할슈타트', 47.54, 13.6],
    ['페낭', 'MYR', 'Asia/Kuala_Lumpur', '페낭', 5.41, 100.33],
    ['산토리니', 'EUR', 'Europe/Athens', '산토리니', 36.42, 25.43],
    ['말레', 'MVR', 'Indian/Maldives', '말레', 4.18, 73.51],
    ['오악사카', 'MXN', 'America/Mexico_City', '오악사카', 17.07, -96.73],
    ['자이푸르', 'INR', 'Asia/Kolkata', '자이푸르', 26.91, 75.79],
    ['툴룸', 'MXN', 'America/Cancun', '툴룸', 20.43, -87.65],
    ['퍼스', 'AUD', 'Australia/Perth', '퍼스', -31.96, 115.86],
    ['뭄바이', 'INR', 'Asia/Kolkata', '뭄바이', 19.06, 72.87],
    ['리우데자네이루', 'BRL', 'America/Sao_Paulo', '리우데자네이루', -22.91, -43.21],
  ];
  const curatedProblems: string[] = [];
  for (const [q, cur, tz, city, lat, lng] of curated) {
    const dest = destData.findDestination(q);
    if (!dest) curatedProblems.push(`${q}:찾지 못함`);
    else {
      if (dest.currency !== cur) curatedProblems.push(`${q}:통화 ${dest.currency}`);
      if (dest.tz !== tz) curatedProblems.push(`${q}:시간대 ${dest.tz}`);
      if (dest.city !== city) curatedProblems.push(`${q}:도시명 ${dest.city}`);
      if (Math.abs(dest.lat - lat) > 0.5 || Math.abs(dest.lng - lng) > 0.5) curatedProblems.push(`${q}:좌표 ${dest.lat},${dest.lng}`);
      if (currency.currencyForDestination(dest.label) !== cur) curatedProblems.push(`${q}:라벨 통화`);
      if (timezone.timezoneForDestination(dest.label) !== tz) curatedProblems.push(`${q}:라벨 시간대`);
      const center = places.areaCenter(dest.label);
      if (Math.abs(center.lat - lat) > 0.5) curatedProblems.push(`${q}:지도 중심 ${center.lat}`);
    }
  }
  eq('사전 확장', `새 소도시 ${curated.length}곳 통화·시간대·좌표·지도 중심`, curatedProblems, []);
  eq('사전 확장', '전체 목적지 200곳 이상', destData.DESTINATIONS.length >= 200, true);
  eq('사전 확장', '전 세계 검색으로 고른 도시 표시(dynamic)', destData.findDestination('코론')?.dynamic, undefined);

  // 검색 — 한글·영문 모두 즉시 결과
  const searchKo = destData.searchDestinations('그린델발트').map((d) => d.label);
  const searchEn = destData.searchDestinations('coron').map((d) => d.label);
  const searchJp = destData.searchDestinations('마쓰').map((d) => d.label);
  record('사전 검색', "'그린델발트' 즉시 검색", searchKo.includes('스위스 그린델발트'), JSON.stringify(searchKo));
  record('사전 검색', "'coron' 영문 검색 → 필리핀 코론", searchEn.includes('필리핀 코론'), JSON.stringify(searchEn));
  record('사전 검색', "'마쓰' 부분 검색 → 마쓰야마·마쓰모토", searchJp.includes('일본 마쓰야마') && searchJp.includes('일본 마쓰모토'), JSON.stringify(searchJp));

  // ---------- 2. 나라 표(239개국) ----------
  const table = countries.allCountries();
  eq('나라 표', '나라 200개 이상', table.length >= 200, true);
  const dup = new Set<string>();
  const countryProblems: string[] = [];
  for (const row of table) {
    if (dup.has(row.cc)) countryProblems.push(`${row.cc}:중복`);
    dup.add(row.cc);
    if (!row.ko || !row.en) countryProblems.push(`${row.cc}:이름`);
    if (!row.currency) countryProblems.push(`${row.cc}:통화`);
    if (!timezone.isValidTimeZone(row.tz)) countryProblems.push(`${row.cc}:시간대 ${row.tz}`);
    if (!['ko', 'en', 'ja', 'zh-TW', 'zh-CN', 'vi', 'th', 'id'].includes(row.driverLang)) countryProblems.push(`${row.cc}:언어`);
  }
  eq('나라 표', `${table.length}개국 정합성(이름·통화·시간대·언어·중복)`, countryProblems, []);
  eq('나라 표', 'ISO2 로 찾기 PH', countries.countryByCode('PH')?.ko, '필리핀');
  eq('나라 표', '이름으로 찾기 스위스', countries.countryByName('스위스')?.currency, 'CHF');
  eq('나라 표', '국기 계산 PH', countries.flagOf('PH'), '🇵🇭');
  eq('나라 표', '국기 계산 NZ', countries.flagOf('NZ'), '🇳🇿');
  eq('나라 표', '모르는 코드는 지구본', countries.flagOf('ZZ'), '🌍');

  // ---------- 3. 전 세계 검색으로 고른 도시(동적) — 기억·해석·연동 ----------
  dynamic.forgetDynamicDestinations();
  eq('동적 도시', '기억 전에는 사전에 없음(코타바루)', destData.findDestination('말레이시아 코타바루'), null);

  const coron: any = {
    id: 'dyn-my-kota-bharu-6.13',
    scope: 'overseas',
    country: '말레이시아',
    countryEn: 'Malaysia',
    city: '코타바루',
    cityEn: 'Kota Bharu',
    label: '말레이시아 코타바루',
    currency: 'MYR',
    lat: 6.1254,
    lng: 102.2381,
    zoom: 12,
    driverLang: 'en',
    tz: 'Asia/Kuala_Lumpur',
    flag: '🇲🇾',
    dynamic: true,
    aliases: ['kota bharu'],
  };
  dynamic.rememberDestination(coron);
  eq('동적 도시', '기억 후 findDestination(라벨)', destData.findDestination('말레이시아 코타바루')?.id, coron.id);
  eq('동적 도시', '기억 후 findDestination(도시명)', destData.findDestination('코타바루')?.cityEn, 'Kota Bharu');
  eq('동적 도시', '기억 후 findDestination(영문)', destData.findDestination('Kota Bharu')?.city, '코타바루');
  eq('동적 도시', '통화 연동 MYR', currency.currencyForDestination('말레이시아 코타바루'), 'MYR');
  eq('동적 도시', '시간대 연동 Asia/Kuala_Lumpur', timezone.timezoneForDestination('말레이시아 코타바루'), 'Asia/Kuala_Lumpur');
  near('동적 도시', '지도 중심이 코타바루 좌표', places.areaCenter('말레이시아 코타바루').lat, 6.1254, 0.001);
  eq('동적 도시', '해외 판정', mapScope.destinationOverseas('말레이시아 코타바루'), true);
  near('동적 도시', '날씨 좌표가 코타바루', weather.destinationCoord('말레이시아 코타바루')?.lat ?? 0, 6.1254, 0.001);

  const meta = dynamic.destinationMetaOf(coron);
  eq('동적 도시', '메타 국가 코드 MY', meta.cc, 'MY');
  eq('동적 도시', '메타 시간대 Asia/Kuala_Lumpur', meta.tz, 'Asia/Kuala_Lumpur');
  const patch = guess.destinationPatch(coron);
  eq('동적 도시', '일정 저장 패치 destination_meta.tz', (patch as any).destination_meta?.tz, 'Asia/Kuala_Lumpur');
  eq('동적 도시', '일정 저장 패치 통화 MYR', patch.currency, 'MYR');
  eq('동적 도시', '일정 저장 패치 환율 320', patch.exchange_rate, 320);

  // 다른 기기 복원 — 일정에 저장된 메타만으로 같은 도시가 해석된다
  dynamic.forgetDynamicDestinations();
  eq('동적 도시', '메타 복원 전에는 모름', destData.findDestination('말레이시아 코타바루'), null);
  dynamic.rememberFromMeta(meta as any);
  eq('동적 도시', '메타 복원 후 findDestination', destData.findDestination('말레이시아 코타바루')?.id, dynamic.destinationFromMeta(meta as any).id);
  eq('동적 도시', '메타 복원 후 도시명으로도 찾음', destData.findDestination('코타바루')?.cityEn, 'Kota Bharu');
  eq('동적 도시', '메타 복원 후 시간대', timezone.planTimezone({ destination: '말레이시아 코타바루', destination_meta: meta as any }), 'Asia/Kuala_Lumpur');
  eq('동적 도시', '메타 시간대가 문자열보다 우선', timezone.planTimezone({ destination: '필리핀', destination_meta: { tz: 'Asia/Manila' } }), 'Asia/Manila');

  // '나라 전체' 항목은 문자열만으로 시간대·통화가 정해지므로 메타를 저장하지 않는다(라벨 중복 방지)
  const phCountry = destData.findDestination('필리핀');
  if (phCountry) {
    const phPatch = guess.destinationPatch(phCountry);
    eq('나라 전체', '필리핀 전체는 destination_meta 비움', (phPatch as any).destination_meta, null);
    eq('나라 전체', '필리핀 전체 통화 PHP', phPatch.currency, 'PHP');
  }
  const roundTrip = dynamic.destinationFromMeta({ ...(meta as any), city: '필리핀', country: '필리핀' });
  eq('나라 전체', '나라 전체 메타 라벨이 중복되지 않음', roundTrip.label, '필리핀');

  // 국내는 기억하지 않는다(해외 시차·통화 연동이 필요 없다)
  dynamic.forgetDynamicDestinations();
  dynamic.rememberDestination({ ...coron, scope: 'domestic', label: '서울', city: '서울' });
  eq('동적 도시', '국내 목적지는 기억하지 않음', dynamic.rememberedDestinations().length, 0);

  // ---------- 4. 다중 시간대 국가 — 좌표로 시간대 추정 ----------
  const tzCases: Array<[string, number, number, string, string]> = [
    ['호주 퍼스', -31.95, 115.86, 'AU', 'Australia/Perth'],
    ['호주 시드니', -33.87, 151.21, 'AU', 'Australia/Sydney'],
    ['호주 애들레이드', -34.93, 138.6, 'AU', 'Australia/Adelaide'],
    ['미국 포틀랜드', 45.52, -122.67, 'US', 'America/Los_Angeles'],
    ['미국 덴버', 39.74, -104.98, 'US', 'America/Denver'],
    ['미국 시카고', 41.88, -87.63, 'US', 'America/Chicago'],
    ['미국 보스턴', 42.36, -71.06, 'US', 'America/New_York'],
    ['미국 호놀룰루', 21.31, -157.86, 'US', 'Pacific/Honolulu'],
    ['캐나다 밴쿠버', 49.28, -123.12, 'CA', 'America/Vancouver'],
    ['캐나다 토론토', 43.65, -79.38, 'CA', 'America/Toronto'],
    ['인도네시아 라부안바조', -8.49, 119.89, 'ID', 'Asia/Makassar'],
    ['인도네시아 자카르타', -6.2, 106.85, 'ID', 'Asia/Jakarta'],
    ['멕시코 캉쿤', 21.16, -86.85, 'MX', 'America/Cancun'],
    ['멕시코 멕시코시티', 19.43, -99.13, 'MX', 'America/Mexico_City'],
    ['브라질 마나우스', -3.1, -60.02, 'BR', 'America/Manaus'],
    ['브라질 리우', -22.91, -43.21, 'BR', 'America/Sao_Paulo'],
    ['뉴질랜드 퀸스타운', -45.03, 168.66, 'NZ', 'Pacific/Auckland'],
    ['스페인 마드리드', 40.42, -3.7, 'ES', 'Europe/Madrid'],
    ['포르투갈 리스본', 38.72, -9.14, 'PT', 'Europe/Lisbon'],
  ];
  const tzProblems: string[] = [];
  for (const [name, lat, lng, cc, tz] of tzCases) {
    const got = globalCities.estimateTimezone(lat, lng, cc);
    if (got !== tz) tzProblems.push(`${name}:${got}(${tz})`);
  }
  eq('다중 시간대', `${tzCases.length}개 도시 좌표 → 시간대`, tzProblems, []);

  // 단일 시간대 나라는 나라 표 값 그대로
  eq('다중 시간대', '일본은 나라 표 시간대', globalCities.estimateTimezone(33.84, 132.77, 'JP'), 'Asia/Tokyo');
  eq('다중 시간대', '필리핀은 나라 표 시간대', globalCities.estimateTimezone(11.99, 120.2, 'PH'), 'Asia/Manila');
  eq('다중 시간대', '스위스는 나라 표 시간대', globalCities.estimateTimezone(46.62, 8.04, 'CH'), 'Europe/Zurich');

  // ---------- 5. 통화·환율 표 전수 확인(여행국 통화 누락 0) ----------
  const needCurrencies = new Set(destData.DESTINATIONS.map((d) => d.currency));
  const missing = [...needCurrencies].filter((code) => !(types.CURRENCY_RATES as Record<string, unknown>)[code]);
  eq('통화 표', `목적지가 쓰는 통화 ${needCurrencies.size}종 전부 환율 있음`, missing, []);

  // 여행지로 고를 만한 나라의 통화는 반드시 환율이 있어야 한다(없으면 USD 로 떨어져 환산이 틀어진다).
  const travelCurrencies = ['PHP','JPY','CHF','EUR','NZD','AUD','USD','CAD','GBP','CNY','HKD','TWD','THB','VND','MYR','IDR','SGD','TRY','AED','EGP','MXN','BRL','ARS','CLP','COP','PEN','CRC','ZAR','MAD','KES','TZS','QAR','SAR','JOD','ILS','UZS','KZT','MNT','KHR','LAK','MMK','INR','NPR','MVR','LKR','ISK','RON','RSD','UAH','GEL','AMD','AZN','FJD','CUP','MOP','XPF','ALL','BAM','MKD','BOB','UYU','DOP','GTQ','HNL','JMD','LBP','BND','BTN','KGS','PGK','TOP','VUV','WST','UGX','RWF','ZMW','MZN','NAD','BWP','AOA','CDF','XAF','MGA','KWD','BHD','OMR','IQD','IRR','XCD'];
  const travelMissing = travelCurrencies.filter((code) => !(types.CURRENCY_RATES as Record<string, unknown>)[code]);
  eq('통화 표', `여행국 통화 ${travelCurrencies.length}종 환율 있음`, travelMissing, []);

  const rateProblems: string[] = [];
  for (const [code, info] of Object.entries(types.CURRENCY_RATES as Record<string, { rate: number; symbol: string; label: string }>)) {
    if (!info.label || !info.symbol || !(info.rate > 0)) rateProblems.push(code);
  }
  eq('통화 표', `통화 ${Object.keys(types.CURRENCY_RATES).length}종 label·symbol·rate 정상`, rateProblems, []);

  // ---------- 6. 기존 사전 회귀 ----------
  eq('회귀', '보홀 → PHP/TAG', `${destData.findDestination('보홀')?.currency}/${destData.findDestination('보홀')?.airport}`, 'PHP/TAG');
  eq('회귀', '오사카 → JPY', destData.findDestination('오사카')?.currency, 'JPY');
  eq('회귀', '도쿄 → Asia/Tokyo', destData.findDestination('도쿄')?.tz, 'Asia/Tokyo');
  eq('회귀', '제주 → 국내', destData.findDestination('제주')?.scope, 'domestic');
  eq('회귀', '필리핀 → 나라 전체', destData.findDestination('필리핀')?.countryLevel, true);
  eq('회귀', '인도네시아 → 발리', destData.findDestination('인도네시아')?.id, 'bali');
  eq('회귀', '미국은 나라 전체 없음', destData.findDestination('미국')?.countryLevel, undefined);
  eq('회귀', '나팔링 → 보홀', destData.findDestination('나팔링')?.id, 'bohol');
  eq('회귀', '오슬롭 → 세부', destData.findDestination('오슬롭')?.id, 'cebu');
  record('회귀', "'필리핀' 검색 첫 줄이 나라 전체", destData.searchDestinations('필리핀')[0]?.label === '필리핀', JSON.stringify(destData.searchDestinations('필리핀').map((d) => d.label)));
  eq('회귀', '스위스 취리히 통화 CHF', destData.findDestination('스위스 취리히')?.currency, 'CHF');
  eq('회귀', '국내 서울은 원화', currency.currencyForDestination('서울'), 'KRW');

  // ---------- 7. 공항·시간대가 깨진 목적지 0 ----------
  const broken: string[] = [];
  for (const dest of destData.DESTINATIONS) {
    if (!timezone.isValidTimeZone(dest.tz)) broken.push(`${dest.label}:tz`);
    if (!(dest.lat >= -90 && dest.lat <= 90) || !(dest.lng >= -180 && dest.lng <= 180)) broken.push(`${dest.label}:좌표`);
    if (dest.scope === 'overseas' && dest.lat === 0 && dest.lng === 0) broken.push(`${dest.label}:0,0`);
    if (!dest.flag) broken.push(`${dest.label}:국기`);
  }
  eq('전수', `목적지 ${destData.DESTINATIONS.length}곳 시간대·좌표·국기 문제 0`, broken, []);

  const badRate = destData.DESTINATIONS.filter((dest) => currency.rateForCurrency(dest.currency) <= 0).map((d) => d.label);
  eq('전수', '모든 목적지 환율 0보다 큼', badRate, []);

  const out = { version: 'v22.5', total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
  const fs = await import('node:fs');
  const file = process.argv[2] ?? 'v225-unit-results.json';
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`\n단위 검사 ${out.total}건 중 ${out.passed} 통과 / ${out.failed} 실패 → ${file}`);
  if (out.failed) process.exit(1);
}

main().catch((error) => {
  console.error('v225 unit crashed', error);
  process.exit(1);
});
