import type { FlightCard, NewPlanItem, Plan, PlanItem } from '../types';
import { dayCount } from './date';

/**
 * 주요 공항 좌표 사전.
 * 항공편 카드의 "ICN 인천 T2" 같은 출도착 공항 문자열에서 IATA 코드(또는 한글 공항명)를 찾아
 * 출발일·도착일 Day 에 공항 일정을 자동으로 넣는다.
 */
export interface Airport {
  code: string;
  /** 공항 이름 (일정 제목에 쓴다) */
  name: string;
  /** 도시 이름 (지도·검색에 쓴다) */
  city: string;
  lat: number;
  lng: number;
  /** 한글·영문 검색 별칭 */
  aliases: string[];
}

export const AIRPORTS: Airport[] = [
  { code: 'ICN', name: '인천국제공항', city: '인천', lat: 37.4602, lng: 126.4407, aliases: ['인천', '인천공항', '인천국제공항', 'incheon'] },
  { code: 'GMP', name: '김포국제공항', city: '서울', lat: 37.5583, lng: 126.7906, aliases: ['김포', '김포공항', '김포국제공항', 'gimpo'] },
  { code: 'PUS', name: '김해국제공항', city: '부산', lat: 35.1796, lng: 128.9382, aliases: ['김해', '김해공항', '부산', 'busan', 'gimhae'] },
  { code: 'CJU', name: '제주국제공항', city: '제주', lat: 33.5113, lng: 126.493, aliases: ['제주', '제주공항', 'jeju'] },
  { code: 'CJJ', name: '청주국제공항', city: '청주', lat: 36.7166, lng: 127.4991, aliases: ['청주', '청주공항', 'cheongju'] },
  { code: 'TAE', name: '대구국제공항', city: '대구', lat: 35.8941, lng: 128.6589, aliases: ['대구', '대구공항', 'daegu'] },
  { code: 'KWJ', name: '광주공항', city: '광주', lat: 35.1264, lng: 126.8089, aliases: ['광주', '광주공항', 'gwangju'] },
  { code: 'NRT', name: '나리타국제공항', city: '도쿄', lat: 35.772, lng: 140.3929, aliases: ['나리타', '나리타공항', 'narita', 'tokyo'] },
  { code: 'HND', name: '하네다공항', city: '도쿄', lat: 35.5494, lng: 139.7798, aliases: ['하네다', '하네다공항', 'haneda'] },
  { code: 'KIX', name: '간사이국제공항', city: '오사카', lat: 34.4347, lng: 135.244, aliases: ['간사이', '간사이공항', 'kansai', 'osaka'] },
  { code: 'ITM', name: '이타미공항', city: '오사카', lat: 34.7855, lng: 135.4382, aliases: ['이타미', '오사카공항', 'itami'] },
  { code: 'FUK', name: '후쿠오카공항', city: '후쿠오카', lat: 33.5859, lng: 130.4506, aliases: ['후쿠오카', '후쿠오카공항', 'fukuoka'] },
  { code: 'OKA', name: '나하공항', city: '오키나와', lat: 26.1958, lng: 127.6459, aliases: ['나하', '오키나와', '나하공항', 'okinawa', 'naha'] },
  { code: 'CTS', name: '신치토세공항', city: '삿포로', lat: 42.7752, lng: 141.6923, aliases: ['신치토세', '삿포로', '신치토세공항', 'sapporo', 'chitose'] },
  { code: 'KMQ', name: '고마쓰공항', city: '가나자와', lat: 36.3946, lng: 136.4075, aliases: ['고마쓰', '가나자와', 'komatsu'] },
  { code: 'HIJ', name: '히로시마공항', city: '히로시마', lat: 34.4361, lng: 132.9194, aliases: ['히로시마', 'hiroshima'] },
  { code: 'NGO', name: '주부국제공항', city: '나고야', lat: 34.8584, lng: 136.8054, aliases: ['나고야', '주부', '센트레아', 'nagoya', 'centrair'] },
  { code: 'BKK', name: '수완나품국제공항', city: '방콕', lat: 13.69, lng: 100.7509, aliases: ['수완나품', '방콕', 'suvarnabhumi', 'bangkok'] },
  { code: 'DMK', name: '돈므앙국제공항', city: '방콕', lat: 13.9126, lng: 100.6068, aliases: ['돈므앙', 'don mueang', 'donmuang'] },
  { code: 'CNX', name: '치앙마이국제공항', city: '치앙마이', lat: 18.7669, lng: 98.9626, aliases: ['치앙마이', 'chiang mai'] },
  { code: 'HKT', name: '푸켓국제공항', city: '푸켓', lat: 8.1132, lng: 98.3169, aliases: ['푸켓', 'phuket'] },
  { code: 'DAD', name: '다낭국제공항', city: '다낭', lat: 16.0439, lng: 108.1994, aliases: ['다낭', 'da nang', 'danang'] },
  { code: 'SGN', name: '떤선녓국제공항', city: '호치민', lat: 10.8188, lng: 106.652, aliases: ['호치민', '떤선녓', 'ho chi minh', 'saigon'] },
  { code: 'HAN', name: '노이바이국제공항', city: '하노이', lat: 21.2212, lng: 105.8072, aliases: ['하노이', '노이바이', 'hanoi', 'noi bai'] },
  { code: 'CXR', name: '깜라인국제공항', city: '나트랑', lat: 11.9982, lng: 109.2194, aliases: ['나트랑', '깜라인', 'nha trang', 'cam ranh'] },
  { code: 'PQC', name: '푸꾸옥국제공항', city: '푸꾸옥', lat: 10.1698, lng: 103.9931, aliases: ['푸꾸옥', 'phu quoc'] },
  { code: 'SIN', name: '창이국제공항', city: '싱가포르', lat: 1.3644, lng: 103.9915, aliases: ['창이', '싱가포르', 'changi', 'singapore'] },
  { code: 'TPE', name: '타오위안국제공항', city: '타이베이', lat: 25.0777, lng: 121.2328, aliases: ['타오위안', '타이베이', 'taoyuan', 'taipei'] },
  { code: 'KHH', name: '가오슝국제공항', city: '가오슝', lat: 22.5771, lng: 120.3499, aliases: ['가오슝', 'kaohsiung'] },
  { code: 'HKG', name: '홍콩국제공항', city: '홍콩', lat: 22.308, lng: 113.9185, aliases: ['홍콩', '첵랍콕', 'hong kong'] },
  { code: 'MFM', name: '마카오국제공항', city: '마카오', lat: 22.1496, lng: 113.5916, aliases: ['마카오', 'macau'] },
  { code: 'CEB', name: '막탄세부국제공항', city: '세부', lat: 10.3075, lng: 123.9794, aliases: ['세부', '막탄', 'cebu', 'mactan'] },
  { code: 'MPH', name: '칼리보국제공항', city: '보라카이', lat: 11.6794, lng: 122.3756, aliases: ['칼리보', '보라카이', 'kalibo', 'boracay'] },
  { code: 'MNL', name: '니노이아키노국제공항', city: '마닐라', lat: 14.5086, lng: 121.0196, aliases: ['마닐라', '니노이아키노', 'manila'] },
  { code: 'GUM', name: '괌국제공항', city: '괌', lat: 13.4839, lng: 144.7961, aliases: ['괌', 'guam'] },
  { code: 'SPN', name: '사이판국제공항', city: '사이판', lat: 15.119, lng: 145.729, aliases: ['사이판', 'saipan'] },
  { code: 'DPS', name: '응우라라이국제공항', city: '발리', lat: -8.7482, lng: 115.1672, aliases: ['발리', '응우라라이', 'bali', 'denpasar'] },
  { code: 'BKI', name: '코타키나발루국제공항', city: '코타키나발루', lat: 5.9372, lng: 116.0511, aliases: ['코타키나발루', 'kota kinabalu'] },
  { code: 'KUL', name: '쿠알라룸푸르국제공항', city: '쿠알라룸푸르', lat: 2.7456, lng: 101.7099, aliases: ['쿠알라룸푸르', 'kuala lumpur'] },
  { code: 'JFK', name: '존에프케네디국제공항', city: '뉴욕', lat: 40.6413, lng: -73.7781, aliases: ['뉴욕', '케네디', 'new york', 'jfk'] },
  { code: 'LAX', name: '로스앤젤레스국제공항', city: '로스앤젤레스', lat: 33.9416, lng: -118.4085, aliases: ['로스앤젤레스', 'LA', 'los angeles'] },
  { code: 'SFO', name: '샌프란시스코국제공항', city: '샌프란시스코', lat: 37.6213, lng: -122.379, aliases: ['샌프란시스코', 'san francisco'] },
  { code: 'CDG', name: '샤를드골국제공항', city: '파리', lat: 49.0097, lng: 2.5479, aliases: ['파리', '샤를드골', 'paris', 'charles de gaulle'] },
  { code: 'LHR', name: '히스로공항', city: '런던', lat: 51.47, lng: -0.4543, aliases: ['런던', '히스로', 'london', 'heathrow'] },
  { code: 'FCO', name: '피우미치노공항', city: '로마', lat: 41.8003, lng: 12.2389, aliases: ['로마', '피우미치노', 'rome', 'fiumicino'] },
  { code: 'BCN', name: '바르셀로나엘프라트공항', city: '바르셀로나', lat: 41.2974, lng: 2.0833, aliases: ['바르셀로나', 'barcelona'] },
  { code: 'IST', name: '이스탄불공항', city: '이스탄불', lat: 41.2753, lng: 28.7519, aliases: ['이스탄불', 'istanbul'] },
  { code: 'DXB', name: '두바이국제공항', city: '두바이', lat: 25.2532, lng: 55.3657, aliases: ['두바이', 'dubai'] },
  { code: 'SYD', name: '시드니킹스포드스미스공항', city: '시드니', lat: -33.9399, lng: 151.1753, aliases: ['시드니', 'sydney'] },
  { code: 'AKL', name: '오클랜드국제공항', city: '오클랜드', lat: -37.0082, lng: 174.7917, aliases: ['오클랜드', 'auckland'] },
];

const BY_CODE = new Map(AIRPORTS.map((airport) => [airport.code, airport]));

/** "ICN 인천 T2" → ICN 공항. 코드가 없으면 한글·영문 공항명으로 찾는다. */
export function findAirport(text: string): Airport | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const codeMatch = upper.match(/\b([A-Z]{3})\b/g);
  if (codeMatch) {
    for (const code of codeMatch) {
      const hit = BY_CODE.get(code);
      if (hit) return hit;
    }
  }
  const lower = raw.toLowerCase().replace(/\s+/g, '');
  // 긴 별칭부터 검사해 '인천'보다 '인천국제공항'이 먼저 잡히게 한다.
  const candidates = AIRPORTS.flatMap((airport) =>
    airport.aliases.map((alias) => ({ airport, alias: alias.toLowerCase().replace(/\s+/g, '') })),
  ).sort((a, b) => b.alias.length - a.alias.length);
  for (const { airport, alias } of candidates) {
    if (alias.length >= 2 && lower.includes(alias)) return airport;
  }
  return null;
}

export interface FlightAirportPlanItem {
  day_index: number;
  time: string;
  title: string;
  category: 'move';
  memo: string;
  address: string;
  lat: number;
  lng: number;
  is_custom_place: boolean;
  memo_pin: boolean;
  /** 이 일정을 만든 항공편 카드 id 와 구간(중복 방지 키) */
  flight_id: string;
  flight_leg: 'dep' | 'arr';
  /** 같은 항공편으로 자동 추가된 일정인지 판별하는 표식 */
  autoKey: string;
}

/**
 * 항공편 카드 하나에 대해 출발 공항·도착 공항 일정을 만든다.
 * - 출발 공항: 출발일 Day (출국편 = 첫날, 귀국편 = 마지막 날, 경유편 = 첫날)
 * - 도착 공항: 도착 시간이 출발 시간보다 이르면 자정을 넘긴 것으로 보고 다음 Day
 * - 좌표를 함께 저장해 지도 동선에 그대로 연결된다.
 */
export function airportItemsForFlight(plan: Plan, flight: FlightCard): FlightAirportPlanItem[] {
  const days = Math.max(1, dayCount(plan.start_date, plan.end_date));
  const depAirport = findAirport(flight.dep_airport);
  const arrAirport = findAirport(flight.arr_airport);
  const baseDay = flight.leg === '귀국편' ? days : 1;
  const overnight = Boolean(flight.dep_time && flight.arr_time && flight.arr_time < flight.dep_time);
  const arrDay = Math.min(days, baseDay + (overnight ? 1 : 0));
  const legLabel = flight.leg;
  const rows: FlightAirportPlanItem[] = [];
  const stamp = `${flight.code}|${flight.dep_airport}|${flight.arr_airport}|${flight.dep_time}|${flight.arr_time}`;

  if (depAirport) {
    rows.push({
      day_index: baseDay,
      time: flight.dep_time || '',
      title: `${depAirport.city} ${depAirport.name} 출발`,
      category: 'move',
      memo: `[항공편 ${flight.code} ${legLabel} 자동 추가] ${flight.dep_time} 출발`,
      address: `${depAirport.name} (${depAirport.code})`,
      lat: depAirport.lat,
      lng: depAirport.lng,
      is_custom_place: true,
      memo_pin: false,
      flight_id: flight.id,
      flight_leg: 'dep',
      autoKey: `${stamp}|dep`,
    });
  }
  if (arrAirport) {
    rows.push({
      day_index: arrDay,
      time: flight.arr_time || '',
      title: `${arrAirport.city} ${arrAirport.name} 도착`,
      category: 'move',
      memo: `[항공편 ${flight.code} ${legLabel} 자동 추가] ${flight.arr_time} 도착`,
      address: `${arrAirport.name} (${arrAirport.code})`,
      lat: arrAirport.lat,
      lng: arrAirport.lng,
      is_custom_place: true,
      memo_pin: false,
      flight_id: flight.id,
      flight_leg: 'arr',
      autoKey: `${stamp}|arr`,
    });
  }
  return rows;
}

/**
 * 이미 같은 항공편 카드의 같은 구간(출발/도착) 일정이 있는지.
 * flight_id + flight_leg 가 1차 기준이고, 예전 데이터는 메모 문구로도 판별한다.
 */
export function hasAirportItem(items: PlanItem[], flight: FlightCard, kind: 'dep' | 'arr'): boolean {
  return items.some((item) => {
    if (item.flight_id && item.flight_id === flight.id && item.flight_leg === kind) return true;
    const marker = `[항공편 ${flight.code} `;
    if (!item.memo.startsWith(marker)) return false;
    const label = kind === 'dep' ? '출발' : '도착';
    return item.title.endsWith(label);
  });
}

/** 자동 추가된 공항 일정인지 (항공편 카드 삭제 시 함께 정리). */
export function isAutoAirportItem(item: PlanItem, flight: FlightCard): boolean {
  if (item.flight_id && item.flight_id === flight.id) return true;
  return item.memo.startsWith(`[항공편 ${flight.code} `);
}

export function flightNeedsAirportItems(plan: Plan, items: PlanItem[], flight: FlightCard): FlightAirportPlanItem[] {
  return airportItemsForFlight(plan, flight).filter(
    (row) => !hasAirportItem(items, flight, row.title.endsWith('출발') ? 'dep' : 'arr'),
  );
}

export function toNewPlanItem(row: FlightAirportPlanItem): NewPlanItem {
  return {
    day_index: row.day_index,
    time: row.time,
    title: row.title,
    category: 'move',
    memo: row.memo,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    is_custom_place: true,
    memo_pin: false,
    flight_id: row.flight_id,
    flight_leg: row.flight_leg,
  };
}
