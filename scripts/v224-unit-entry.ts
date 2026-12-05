/**
 * v22.4 (0.7.4) 정밀 단위 테스트 — 필리핀·전 세계 통화 연동 + 무료 지도 소스에 없는 명소 검색.
 *
 *   node_modules/.bin/esbuild scripts/v224-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v224-unit.mjs
 *   node /tmp/v224-unit.mjs v224-unit-results.json
 *
 * 경계: 보홀/엘니도/필리핀(나라)/세부/마닐라/보라카이 → 통화·시간대·공항 /
 *      모든 목적지의 통화·환율·시간대·공항 누락 0 / 통화 키워드 표(이집트 EGP·멕시코 MXN 등) /
 *      '나팔링' 등 명소 사전(이름·부분 일치·목적지 거리 필터) / 장소 → 도시 추정 회귀.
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
  setTimeout: (fn: () => void) => setTimeout(fn, 0),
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
  const currency = await import('../src/lib/planCurrency');
  const spots = await import('../src/data/famousSpots');
  const timezone = await import('../src/lib/timezone');
  const mapScope = await import('../src/lib/mapScope');
  const places = await import('../src/data/places');
  const airports = await import('../src/lib/airports');
  const weather = await import('../src/lib/weather');
  const guess = await import('../src/lib/destinationGuess');
  const types = await import('../src/types');

  // ---------- 1. 사용자가 지적한 필리핀 경로 ----------
  const bohol = destData.findDestination('보홀');
  eq('필리핀', '보홀 → 사전에서 찾음', bohol?.id, 'bohol');
  eq('필리핀', '보홀 → 통화 PHP', bohol?.currency, 'PHP');
  eq('필리핀', '보홀 → 시간대 Asia/Manila', bohol?.tz, 'Asia/Manila');
  eq('필리핀', '보홀 → 도착 공항 TAG', bohol?.airport, 'TAG');
  eq('필리핀', '필리핀 보홀 → 보홀', destData.findDestination('필리핀 보홀')?.id, 'bohol');
  eq('필리핀', '팡라오 → 보홀(별칭)', destData.findDestination('팡라오')?.id, 'bohol');
  eq('필리핀', '세부 → CEB', destData.findDestination('세부')?.airport, 'CEB');
  eq('필리핀', '마닐라 → MNL', destData.findDestination('마닐라')?.airport, 'MNL');
  eq('필리핀', '보라카이 → MPH', destData.findDestination('보라카이')?.airport, 'MPH');
  eq('필리핀', '엘니도 → ENI', destData.findDestination('엘니도')?.airport, 'ENI');
  eq('필리핀', '나팔링 → 보홀(별칭)', destData.findDestination('나팔링')?.id, 'bohol');
  eq('필리핀', '오슬롭 → 세부(별칭)', destData.findDestination('오슬롭')?.id, 'cebu');
  eq('필리핀', '가와산 → 세부(별칭)', destData.findDestination('가와산')?.id, 'cebu');

  // ---------- 2. 나라 전체(도시 미지정) ----------
  const ph = destData.findDestination('필리핀');
  eq('나라 전체', '필리핀 → 나라 전체 항목', ph?.countryLevel, true);
  eq('나라 전체', '필리핀 → PHP', ph?.currency, 'PHP');
  eq('나라 전체', '필리핀 → Asia/Manila', ph?.tz, 'Asia/Manila');
  eq('나라 전체', '필리핀 → 공항은 도시에서 고르게 비움', ph?.airport, undefined);
  const phSearch = destData.searchDestinations('필리핀').map((d) => d.label);
  record('나라 전체', '필리핀 검색 → 나라 전체가 첫 줄', phSearch[0] === '필리핀', JSON.stringify(phSearch));
  record('나라 전체', '필리핀 검색 → 보홀 포함', phSearch.includes('필리핀 보홀'), JSON.stringify(phSearch));
  record('나라 전체', '필리핀 검색 → 세부·마닐라·보라카이 포함', ['필리핀 세부', '필리핀 마닐라', '필리핀 보라카이'].every((x) => phSearch.includes(x)), JSON.stringify(phSearch));
  eq('나라 전체', '미국은 나라 전체를 만들지 않음(시간대 여러 개)', destData.findDestination('미국')?.countryLevel, undefined);
  eq('나라 전체', '인도네시아도 나라 전체 없음(발리로 안내)', destData.findDestination('인도네시아')?.id, 'bali');

  // ---------- 3. 모든 목적지 통화·환율·시간대·공항 누락 0 ----------
  const problems: string[] = [];
  for (const dest of destData.DESTINATIONS) {
    const meta = (types.CURRENCY_RATES as Record<string, { rate: number; symbol: string; label: string }>)[dest.currency];
    if (!meta) problems.push(`${dest.label}:CURRENCY_RATES 없음(${dest.currency})`);
    else if (!(meta.rate > 0)) problems.push(`${dest.label}:환율 0`);
    else if (!meta.symbol) problems.push(`${dest.label}:기호 없음`);
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: dest.tz }).format(new Date());
    } catch {
      problems.push(`${dest.label}:시간대 ${dest.tz} 잘못됨`);
    }
    if (dest.airport && !airports.findAirport(dest.airport)) problems.push(`${dest.label}:공항 ${dest.airport} 사전에 없음`);
    if (currency.currencyForDestination(dest.label) !== dest.currency) problems.push(`${dest.label}:label 통화 ${currency.currencyForDestination(dest.label)}`);
    if (currency.currencyForDestination(dest.city) !== dest.currency) problems.push(`${dest.label}:city 통화 ${currency.currencyForDestination(dest.city)}`);
    if (timezone.timezoneForDestination(dest.label) !== dest.tz) problems.push(`${dest.label}:label 시간대 ${timezone.timezoneForDestination(dest.label)}`);
  }
  eq('전수', `목적지 ${destData.DESTINATIONS.length}곳 통화·환율·시간대·공항 문제 0`, problems, []);

  const countryProblems: string[] = [];
  for (const dest of destData.COUNTRY_DESTINATIONS) {
    if (currency.currencyForDestination(dest.country) !== dest.currency) countryProblems.push(`${dest.country}:통화`);
    if (timezone.timezoneForDestination(dest.country) !== dest.tz) countryProblems.push(`${dest.country}:시간대`);
  }
  eq('전수', `나라 전체 ${destData.COUNTRY_DESTINATIONS.length}곳 통화·시간대 문제 0`, countryProblems, []);

  const currencyProblems: string[] = [];
  for (const [code, meta] of Object.entries(types.CURRENCY_RATES as Record<string, { rate: number; symbol: string; label: string }>)) {
    if (!meta.label) currencyProblems.push(`${code}:label`);
    if (!meta.symbol) currencyProblems.push(`${code}:symbol`);
    if (!(meta.rate > 0)) currencyProblems.push(`${code}:rate`);
    if (currency.rateForCurrency(code) !== meta.rate) currencyProblems.push(`${code}:rateFor`);
  }
  eq('전수', '통화 표 전 항목 label·symbol·rate 정상', currencyProblems, []);

  // ---------- 4. 통화 키워드 표 — 나라 이름만으로도 잡힌다 ----------
  const expects: Record<string, string> = {
    필리핀: 'PHP',
    '필리핀 보홀': 'PHP',
    보홀: 'PHP',
    팡라오: 'PHP',
    세부: 'PHP',
    마닐라: 'PHP',
    엘니도: 'PHP',
    인도네시아: 'IDR',
    발리: 'IDR',
    말레이시아: 'MYR',
    코타키나발루: 'MYR',
    대만: 'TWD',
    타이베이: 'TWD',
    베트남: 'VND',
    다낭: 'VND',
    태국: 'THB',
    방콕: 'THB',
    스위스: 'CHF',
    취리히: 'CHF',
    영국: 'GBP',
    런던: 'GBP',
    호주: 'AUD',
    시드니: 'AUD',
    캐나다: 'CAD',
    토론토: 'CAD',
    뉴질랜드: 'NZD',
    체코: 'CZK',
    프라하: 'CZK',
    헝가리: 'HUF',
    부다페스트: 'HUF',
    튀르키예: 'TRY',
    이스탄불: 'TRY',
    이집트: 'EGP',
    카이로: 'EGP',
    멕시코: 'MXN',
    칸쿤: 'MXN',
    미국: 'USD',
    괌: 'USD',
    일본: 'JPY',
    오사카: 'JPY',
  };
  const wrongCurrency: string[] = [];
  for (const [text, code] of Object.entries(expects)) {
    const got = currency.currencyForDestination(text);
    if (got !== code) wrongCurrency.push(`${text}:${got}(${code})`);
  }
  eq('통화 키워드', `${Object.keys(expects).length}개 입력 전부 기대 통화`, wrongCurrency, []);
  eq('통화 키워드', '이집트 환율 0보다 큼', currency.rateForCurrency('EGP') > 0, true);
  eq('통화 키워드', '멕시코 환율 0보다 큼', currency.rateForCurrency('MXN') > 0, true);

  // ---------- 5. 지도·현지 시각·날씨가 같은 목적지를 본다 ----------
  eq('연동', '보홀 → 해외', mapScope.destinationOverseas('보홀'), true);
  eq('연동', '필리핀 → 해외', mapScope.destinationOverseas('필리핀'), true);
  const center = places.areaCenter('필리핀 보홀');
  near('연동', '보홀 지도 중심 위도', center.lat, 9.6474, 0.5);
  near('연동', '보홀 지도 중심 경도', center.lng, 123.8558, 0.5);
  const phCenter = places.areaCenter('필리핀');
  near('연동', '필리핀(나라) 지도 중심 위도(도시 평균)', phCenter.lat, 11.5, 1.5);
  eq('연동', '보홀 날씨 좌표 있음', Boolean(weather.destinationCoord('필리핀 보홀')), true);
  eq('연동', '필리핀(나라) 날씨 좌표 있음', Boolean(weather.destinationCoord('필리핀')), true);
  eq('연동', '나팔링 날씨=보홀', weather.destinationCoord('나팔링')?.label, '보홀');

  // ---------- 6. 장소 → 도시 추정(회귀 + 신규) ----------
  eq('추정', '나팔링 좌표 → 보홀', guess.guessDestinationFromPlace({ title: '나팔링 리프', lat: 9.6182, lng: 123.7739 })?.id, 'bohol');
  eq('추정', '오슬롭 주소 → 세부', guess.guessDestinationFromPlace({ title: '오슬롭 고래상어', address: 'Oslob, Cebu, Philippines' })?.id, 'cebu');
  eq('추정', '주소 필리핀 보홀 → 보홀', guess.guessDestinationFromPlace({ title: '어딘가', address: 'Tangnan, Panglao, Bohol, Philippines' })?.id, 'bohol');
  eq('추정', '도톤보리 회귀 → 오사카', guess.guessDestinationFromPlace({ title: '도톤보리', address: '일본 오사카시 주오구 도톤보리' })?.id, 'osaka');

  // ---------- 7. 명소 사전 ----------
  const napaling = spots.searchFamousSpots('나팔링');
  eq('명소', '나팔링 → 1건', napaling.length >= 1, true);
  eq('명소', '나팔링 → 첫 결과 나팔링 리프', napaling[0]?.id, 'spot_napaling');
  near('명소', '나팔링 위도', napaling[0]?.lat ?? 0, 9.6182, 0.01);
  near('명소', '나팔링 경도', napaling[0]?.lng ?? 0, 123.7739, 0.01);
  eq('명소', '나팔링 주소에 Philippines', napaling[0]?.address.includes('Philippines'), true);
  eq('명소', '나팔링 스노클링 → 나팔링', spots.searchFamousSpots('나팔링 스노클링')[0]?.id, 'spot_napaling');
  eq('명소', '나팔링포인트 → 나팔링', spots.searchFamousSpots('나팔링포인트')[0]?.id, 'spot_napaling');
  eq('명소', '발리카삭 → 발리카삭 섬', spots.searchFamousSpots('발리카삭')[0]?.id, 'spot_balicasag');
  eq('명소', '버진아일랜드 → 버진 아일랜드', spots.searchFamousSpots('버진아일랜드')[0]?.id, 'spot_virgin_island');
  eq('명소', '초콜릿힐 → 초콜릿 힐', spots.searchFamousSpots('초콜릿힐')[0]?.id, 'spot_chocolate_hills');
  eq('명소', '오슬롭 → 오슬롭 고래상어', spots.searchFamousSpots('오슬롭')[0]?.id, 'spot_oslob');
  eq('명소', '가와산 → 가와산 폭포', spots.searchFamousSpots('가와산')[0]?.id, 'spot_kawasan');
  eq('명소', '로복강 → 리버크루즈', spots.searchFamousSpots('로복강')[0]?.id, 'spot_loboc_river');
  eq('명소', '보홀 밖(도쿄)에서 나팔링 제안 안 함', spots.searchFamousSpots('나팔링', { center: { lat: 35.68, lng: 139.76 } }), []);
  const spotProblems: string[] = [];
  const ids = new Set<string>();
  for (const spot of spots.FAMOUS_SPOTS) {
    if (ids.has(spot.id)) spotProblems.push(`${spot.id}:중복 id`);
    ids.add(spot.id);
    if (!(spot.lat > -90 && spot.lat < 90 && spot.lng > -180 && spot.lng < 180)) spotProblems.push(`${spot.id}:좌표`);
    if (!spot.address.trim()) spotProblems.push(`${spot.id}:주소 없음`);
    if (!spot.koName.trim() || !spot.enName.trim()) spotProblems.push(`${spot.id}:이름 없음`);
    if (!spot.names.some((name) => /[가-힣]/.test(name))) spotProblems.push(`${spot.id}:한국어 이름 없음`);
    const dest = destData.findDestination(spot.region);
    if (!dest) spotProblems.push(`${spot.id}:지역 사전 없음(${spot.region})`);
  }
  eq('명소', `명소 사전 ${spots.FAMOUS_SPOTS.length}곳 데이터 문제 0`, spotProblems, []);

  // ---------- 7b. 한국어 → 영문 표기 사전(Photon) ----------
  const photon = await import('../src/lib/photon');
  eq('사전', '나팔링 → Napaling Reef', photon.toLatinQuery('나팔링'), 'Napaling Reef');
  eq('사전', '누사페니다 → Nusa Penida', photon.toLatinQuery('누사페니다'), 'Nusa Penida');
  eq('사전', '시부야 스카이 → Shibuya Sky', photon.toLatinQuery('시부야 스카이'), 'Shibuya Sky');
  eq('사전', '초콜릿힐 → Chocolate Hills', photon.toLatinQuery('초콜릿힐'), 'Chocolate Hills');
  eq('명소', '호핑투어(보홀) → 발리카삭 섬', spots.searchFamousSpots('호핑투어', { destination: '필리핀 보홀', center: { lat: 9.6474, lng: 123.8558 } })[0]?.id, 'spot_balicasag');
  eq('명소', '호핑투어(발리)는 보홀 명소를 제안하지 않음', spots.searchFamousSpots('호핑투어', { center: { lat: -8.67, lng: 115.21 } }), []);
  eq('사전', 'Oslob 주소를 oslo(노르웨이)로 오인하지 않음', destData.findDestination('Oslob, Cebu, Philippines')?.id, 'cebu');
  eq('사전', 'oslo → 노르웨이', destData.findDestination('oslo')?.id, 'oslo');

  // ---------- 8. 기존 회귀 — 사전·샘플 장소 ----------
  eq('회귀', '도톤보리 → 오사카', destData.findDestination('도톤보리')?.id, 'osaka');
  eq('회귀', '파리 → paris', destData.findDestination('파리')?.id, 'paris');
  eq('회귀', '서울 → domestic', destData.findDestination('서울')?.scope, 'domestic');
  eq('회귀', '비엔나 → 오스트리아', destData.findDestination('비엔나')?.id, 'vienna');
  eq('회귀', '미국 시애틀 → 시애틀', destData.findDestination('미국 시애틀')?.id, 'seattle');

  const out = process.argv[2] ?? 'v224-unit-results.json';
  const fs = await import('node:fs');
  const failures = results.filter((r) => !r.ok);
  fs.writeFileSync(
    out,
    JSON.stringify({ total: results.length, passed: results.length - failures.length, failed: failures.length, results }, null, 1),
  );
  console.log(`\n단위 테스트 ${results.length}건 중 ${results.length - failures.length} 통과 / ${failures.length} 실패 → ${out}`);
  if (failures.length) console.log(failures.map((f) => `- ${f.id} ${f.area} · ${f.name} (${f.detail})`).join('\n'));
  process.exit(0);
}

main().catch((error) => {
  console.error('unit runner crashed', error);
  process.exit(1);
});
