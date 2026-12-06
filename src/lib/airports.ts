import type { FlightCard, NewPlanItem, Plan, PlanItem } from '../types';
import { addDays, dayCount, diffDays } from './date';
import { parseDurationMinutes, planTimezone, zonedDateISO, zonedDateTimeToInstant } from './timezone';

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
  /** 공항 현지 시간대(IANA) — 항공편 출발·도착 날짜·시차 판정 */
  tz: string;
}

export const AIRPORTS: Airport[] = [
  { code: 'ICN', name: '인천국제공항', city: '인천', lat: 37.4602, lng: 126.4407, aliases: ['인천', '인천공항', '인천국제공항', 'incheon'], tz: 'Asia/Seoul' },
  { code: 'GMP', name: '김포국제공항', city: '서울', lat: 37.5583, lng: 126.7906, aliases: ['김포', '김포공항', '김포국제공항', 'gimpo'], tz: 'Asia/Seoul' },
  { code: 'PUS', name: '김해국제공항', city: '부산', lat: 35.1796, lng: 128.9382, aliases: ['김해', '김해공항', '부산', 'busan', 'gimhae'], tz: 'Asia/Seoul' },
  { code: 'CJU', name: '제주국제공항', city: '제주', lat: 33.5113, lng: 126.493, aliases: ['제주', '제주공항', 'jeju'], tz: 'Asia/Seoul' },
  { code: 'CJJ', name: '청주국제공항', city: '청주', lat: 36.7166, lng: 127.4991, aliases: ['청주', '청주공항', 'cheongju'], tz: 'Asia/Seoul' },
  { code: 'TAE', name: '대구국제공항', city: '대구', lat: 35.8941, lng: 128.6589, aliases: ['대구', '대구공항', 'daegu'], tz: 'Asia/Seoul' },
  { code: 'KWJ', name: '광주공항', city: '광주', lat: 35.1264, lng: 126.8089, aliases: ['광주', '광주공항', 'gwangju'], tz: 'Asia/Seoul' },
  // 한국공항공사가 운영하는 지방 공항 — 운항 스케줄 API 가 함께 다룬다.
  { code: 'YNY', name: '양양국제공항', city: '양양', lat: 38.0613, lng: 128.6692, aliases: ['양양', '양양공항', 'yangyang'], tz: 'Asia/Seoul' },
  { code: 'RSU', name: '여수공항', city: '여수', lat: 34.8423, lng: 127.6169, aliases: ['여수', '여수공항', 'yeosu'], tz: 'Asia/Seoul' },
  { code: 'USN', name: '울산공항', city: '울산', lat: 35.5935, lng: 129.3522, aliases: ['울산', '울산공항', 'ulsan'], tz: 'Asia/Seoul' },
  { code: 'HIN', name: '사천공항', city: '사천', lat: 35.0885, lng: 128.0704, aliases: ['사천', '사천공항', '진주', 'sacheon'], tz: 'Asia/Seoul' },
  { code: 'KPO', name: '포항경주공항', city: '포항', lat: 35.9879, lng: 129.4204, aliases: ['포항', '경주', '포항공항', 'pohang'], tz: 'Asia/Seoul' },
  { code: 'KUV', name: '군산공항', city: '군산', lat: 35.9038, lng: 126.616, aliases: ['군산', '군산공항', 'gunsan'], tz: 'Asia/Seoul' },
  { code: 'WJU', name: '원주공항', city: '원주', lat: 37.4381, lng: 127.9604, aliases: ['원주', '원주공항', 'wonju'], tz: 'Asia/Seoul' },
  { code: 'MWX', name: '무안국제공항', city: '무안', lat: 34.9914, lng: 126.3828, aliases: ['무안', '무안공항', 'muan'], tz: 'Asia/Seoul' },
  { code: 'NRT', name: '나리타국제공항', city: '도쿄', lat: 35.772, lng: 140.3929, aliases: ['나리타', '나리타공항', 'narita', 'tokyo'], tz: 'Asia/Tokyo' },
  { code: 'HND', name: '하네다공항', city: '도쿄', lat: 35.5494, lng: 139.7798, aliases: ['하네다', '하네다공항', 'haneda'], tz: 'Asia/Tokyo' },
  { code: 'KIX', name: '간사이국제공항', city: '오사카', lat: 34.4347, lng: 135.244, aliases: ['간사이', '간사이공항', 'kansai', 'osaka'], tz: 'Asia/Tokyo' },
  { code: 'ITM', name: '이타미공항', city: '오사카', lat: 34.7855, lng: 135.4382, aliases: ['이타미', '오사카공항', 'itami'], tz: 'Asia/Tokyo' },
  { code: 'FUK', name: '후쿠오카공항', city: '후쿠오카', lat: 33.5859, lng: 130.4506, aliases: ['후쿠오카', '후쿠오카공항', 'fukuoka'], tz: 'Asia/Tokyo' },
  { code: 'OKA', name: '나하공항', city: '오키나와', lat: 26.1958, lng: 127.6459, aliases: ['나하', '오키나와', '나하공항', 'okinawa', 'naha'], tz: 'Asia/Tokyo' },
  { code: 'CTS', name: '신치토세공항', city: '삿포로', lat: 42.7752, lng: 141.6923, aliases: ['신치토세', '삿포로', '신치토세공항', 'sapporo', 'chitose'], tz: 'Asia/Tokyo' },
  { code: 'KMQ', name: '고마쓰공항', city: '가나자와', lat: 36.3946, lng: 136.4075, aliases: ['고마쓰', '가나자와', 'komatsu'], tz: 'Asia/Tokyo' },
  { code: 'HIJ', name: '히로시마공항', city: '히로시마', lat: 34.4361, lng: 132.9194, aliases: ['히로시마', 'hiroshima'], tz: 'Asia/Tokyo' },
  { code: 'NGO', name: '주부국제공항', city: '나고야', lat: 34.8584, lng: 136.8054, aliases: ['나고야', '주부', '센트레아', 'nagoya', 'centrair'], tz: 'Asia/Tokyo' },
  { code: 'BKK', name: '수완나품국제공항', city: '방콕', lat: 13.69, lng: 100.7509, aliases: ['수완나품', '방콕', 'suvarnabhumi', 'bangkok'], tz: 'Asia/Bangkok' },
  { code: 'DMK', name: '돈므앙국제공항', city: '방콕', lat: 13.9126, lng: 100.6068, aliases: ['돈므앙', 'don mueang', 'donmuang'], tz: 'Asia/Bangkok' },
  { code: 'CNX', name: '치앙마이국제공항', city: '치앙마이', lat: 18.7669, lng: 98.9626, aliases: ['치앙마이', 'chiang mai'], tz: 'Asia/Bangkok' },
  { code: 'HKT', name: '푸켓국제공항', city: '푸켓', lat: 8.1132, lng: 98.3169, aliases: ['푸켓', 'phuket'], tz: 'Asia/Bangkok' },
  { code: 'DAD', name: '다낭국제공항', city: '다낭', lat: 16.0439, lng: 108.1994, aliases: ['다낭', 'da nang', 'danang'], tz: 'Asia/Ho_Chi_Minh' },
  { code: 'SGN', name: '떤선녓국제공항', city: '호치민', lat: 10.8188, lng: 106.652, aliases: ['호치민', '떤선녓', 'ho chi minh', 'saigon'], tz: 'Asia/Ho_Chi_Minh' },
  { code: 'HAN', name: '노이바이국제공항', city: '하노이', lat: 21.2212, lng: 105.8072, aliases: ['하노이', '노이바이', 'hanoi', 'noi bai'], tz: 'Asia/Ho_Chi_Minh' },
  { code: 'CXR', name: '깜라인국제공항', city: '나트랑', lat: 11.9982, lng: 109.2194, aliases: ['나트랑', '깜라인', 'nha trang', 'cam ranh'], tz: 'Asia/Ho_Chi_Minh' },
  { code: 'PQC', name: '푸꾸옥국제공항', city: '푸꾸옥', lat: 10.1698, lng: 103.9931, aliases: ['푸꾸옥', 'phu quoc'], tz: 'Asia/Ho_Chi_Minh' },
  { code: 'SIN', name: '창이국제공항', city: '싱가포르', lat: 1.3644, lng: 103.9915, aliases: ['창이', '싱가포르', 'changi', 'singapore'], tz: 'Asia/Singapore' },
  { code: 'TPE', name: '타오위안국제공항', city: '타이베이', lat: 25.0777, lng: 121.2328, aliases: ['타오위안', '타이베이', 'taoyuan', 'taipei'], tz: 'Asia/Taipei' },
  { code: 'KHH', name: '가오슝국제공항', city: '가오슝', lat: 22.5771, lng: 120.3499, aliases: ['가오슝', 'kaohsiung'], tz: 'Asia/Taipei' },
  { code: 'HKG', name: '홍콩국제공항', city: '홍콩', lat: 22.308, lng: 113.9185, aliases: ['홍콩', '첵랍콕', 'hong kong'], tz: 'Asia/Hong_Kong' },
  { code: 'MFM', name: '마카오국제공항', city: '마카오', lat: 22.1496, lng: 113.5916, aliases: ['마카오', 'macau'], tz: 'Asia/Macau' },
  { code: 'CEB', name: '막탄세부국제공항', city: '세부', lat: 10.3075, lng: 123.9794, aliases: ['세부', '막탄', 'cebu', 'mactan'], tz: 'Asia/Manila' },
  { code: 'MPH', name: '칼리보국제공항', city: '보라카이', lat: 11.6794, lng: 122.3756, aliases: ['칼리보', '보라카이', 'kalibo', 'boracay'], tz: 'Asia/Manila' },
  { code: 'MNL', name: '니노이아키노국제공항', city: '마닐라', lat: 14.5086, lng: 121.0196, aliases: ['마닐라', '니노이아키노', 'manila'], tz: 'Asia/Manila' },
  { code: 'TAG', name: '보홀팡라오국제공항', city: '보홀', lat: 9.5735, lng: 123.771, aliases: ['보홀', '팡라오', '탁빌라란', 'bohol', 'panglao', 'tagbilaran'], tz: 'Asia/Manila' },
  { code: 'ENI', name: '엘니도공항', city: '엘니도', lat: 11.2022, lng: 119.4172, aliases: ['엘니도', '리오', 'el nido', 'lio'], tz: 'Asia/Manila' },
  { code: 'GUM', name: '괌국제공항', city: '괌', lat: 13.4839, lng: 144.7961, aliases: ['괌', 'guam'], tz: 'Pacific/Guam' },
  { code: 'SPN', name: '사이판국제공항', city: '사이판', lat: 15.119, lng: 145.729, aliases: ['사이판', 'saipan'], tz: 'Pacific/Saipan' },
  { code: 'DPS', name: '응우라라이국제공항', city: '발리', lat: -8.7482, lng: 115.1672, aliases: ['발리', '응우라라이', 'bali', 'denpasar'], tz: 'Asia/Makassar' },
  { code: 'BKI', name: '코타키나발루국제공항', city: '코타키나발루', lat: 5.9372, lng: 116.0511, aliases: ['코타키나발루', 'kota kinabalu'], tz: 'Asia/Kuala_Lumpur' },
  { code: 'KUL', name: '쿠알라룸푸르국제공항', city: '쿠알라룸푸르', lat: 2.7456, lng: 101.7099, aliases: ['쿠알라룸푸르', 'kuala lumpur'], tz: 'Asia/Kuala_Lumpur' },
  { code: 'JFK', name: '존에프케네디국제공항', city: '뉴욕', lat: 40.6413, lng: -73.7781, aliases: ['뉴욕', '케네디', 'new york', 'jfk'], tz: 'America/New_York' },
  { code: 'LAX', name: '로스앤젤레스국제공항', city: '로스앤젤레스', lat: 33.9416, lng: -118.4085, aliases: ['로스앤젤레스', 'LA', 'los angeles'], tz: 'America/Los_Angeles' },
  { code: 'SFO', name: '샌프란시스코국제공항', city: '샌프란시스코', lat: 37.6213, lng: -122.379, aliases: ['샌프란시스코', 'san francisco'], tz: 'America/Los_Angeles' },
  { code: 'CDG', name: '샤를드골국제공항', city: '파리', lat: 49.0097, lng: 2.5479, aliases: ['파리', '샤를드골', 'paris', 'charles de gaulle'], tz: 'Europe/Paris' },
  { code: 'LHR', name: '히스로공항', city: '런던', lat: 51.47, lng: -0.4543, aliases: ['런던', '히스로', 'london', 'heathrow'], tz: 'Europe/London' },
  { code: 'FCO', name: '피우미치노공항', city: '로마', lat: 41.8003, lng: 12.2389, aliases: ['로마', '피우미치노', 'rome', 'fiumicino'], tz: 'Europe/Rome' },
  { code: 'BCN', name: '바르셀로나엘프라트공항', city: '바르셀로나', lat: 41.2974, lng: 2.0833, aliases: ['바르셀로나', 'barcelona'], tz: 'Europe/Madrid' },
  { code: 'IST', name: '이스탄불공항', city: '이스탄불', lat: 41.2753, lng: 28.7519, aliases: ['이스탄불', 'istanbul'], tz: 'Europe/Istanbul' },
  { code: 'DXB', name: '두바이국제공항', city: '두바이', lat: 25.2532, lng: 55.3657, aliases: ['두바이', 'dubai'], tz: 'Asia/Dubai' },
  { code: 'SYD', name: '시드니킹스포드스미스공항', city: '시드니', lat: -33.9399, lng: 151.1753, aliases: ['시드니', 'sydney'], tz: 'Australia/Sydney' },
  { code: 'AKL', name: '오클랜드국제공항', city: '오클랜드', lat: -37.0082, lng: 174.7917, aliases: ['오클랜드', 'auckland'], tz: 'Pacific/Auckland' },
  { code: 'SEA', name: '시애틀타코마국제공항', city: '시애틀', lat: 47.4502, lng: -122.3088, aliases: ['시애틀', '타코마', 'seattle', 'sea-tac'], tz: 'America/Los_Angeles' },
  { code: 'BOS', name: '보스턴로건국제공항', city: '보스턴', lat: 42.3656, lng: -71.0096, aliases: ['보스턴', '로건', 'boston', 'logan'], tz: 'America/New_York' },
  { code: 'IAD', name: '워싱턴덜레스국제공항', city: '워싱턴', lat: 38.9531, lng: -77.4565, aliases: ['워싱턴', '덜레스', 'washington', 'dulles'], tz: 'America/New_York' },
  { code: 'ORD', name: '시카고오헤어국제공항', city: '시카고', lat: 41.9742, lng: -87.9073, aliases: ['시카고', '오헤어', 'chicago', "o'hare"], tz: 'America/Chicago' },
  { code: 'MIA', name: '마이애미국제공항', city: '마이애미', lat: 25.7959, lng: -80.287, aliases: ['마이애미', 'miami'], tz: 'America/New_York' },
  { code: 'CUN', name: '칸쿤국제공항', city: '칸쿤', lat: 21.0365, lng: -86.8771, aliases: ['칸쿤', 'cancun'], tz: 'America/Cancun' },
  { code: 'MEX', name: '멕시코시티국제공항', city: '멕시코시티', lat: 19.4361, lng: -99.0719, aliases: ['멕시코시티', 'mexico city'], tz: 'America/Mexico_City' },
  { code: 'MAD', name: '마드리드바라하스국제공항', city: '마드리드', lat: 40.4983, lng: -3.5676, aliases: ['마드리드', '바라하스', 'madrid', 'barajas'], tz: 'Europe/Madrid' },
  { code: 'MXP', name: '밀라노말펜사국제공항', city: '밀라노', lat: 45.6306, lng: 8.7281, aliases: ['밀라노', '말펜사', 'milan', 'malpensa'], tz: 'Europe/Rome' },
  { code: 'MUC', name: '뮌헨국제공항', city: '뮌헨', lat: 48.3538, lng: 11.7861, aliases: ['뮌헨', 'munich'], tz: 'Europe/Berlin' },
  { code: 'FRA', name: '프랑크푸르트국제공항', city: '프랑크푸르트', lat: 50.0379, lng: 8.5622, aliases: ['프랑크푸르트', 'frankfurt'], tz: 'Europe/Berlin' },
  { code: 'OSL', name: '오슬로가르데르모엔공항', city: '오슬로', lat: 60.1976, lng: 11.1004, aliases: ['오슬로', '가르데르모엔', 'oslo', 'gardermoen'], tz: 'Europe/Oslo' },
  { code: 'HEL', name: '헬싱키반타공항', city: '헬싱키', lat: 60.3172, lng: 24.9633, aliases: ['헬싱키', '반타', 'helsinki', 'vantaa'], tz: 'Europe/Helsinki' },
  { code: 'CAI', name: '카이로국제공항', city: '카이로', lat: 30.1219, lng: 31.4056, aliases: ['카이로', 'cairo'], tz: 'Africa/Cairo' },
  { code: 'ZAG', name: '자그레브국제공항', city: '자그레브', lat: 45.7429, lng: 16.0688, aliases: ['자그레브', 'zagreb'], tz: 'Europe/Zagreb' },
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
 * 항공편 도착이 출발일에서 며칠 뒤인지 (현지 날짜 기준).
 * 비행시간이 적혀 있으면 그 시간으로, 없으면 두 공항의 현지 시각·시차로 계산한다.
 *
 * 서향 장거리(예: LAX 23:00 → ICN 05:00)는 날짜변경선을 넘어 **이틀 뒤** 도착한다.
 * 예전에는 도착 시각이 출발보다 이르면 하루만 더해 +2일 편을 +1일로 계산했다(v22.10).
 * 공항 시간대를 알고 있으므로, 도착 순간이 출발 순간보다 뒤가 될 때까지 하루씩 더한다.
 */
export function flightArrivalDayOffset(plan: Plan, flight: FlightCard, baseDay = 1): number {
  const depAirport = findAirport(flight.dep_airport);
  const arrAirport = findAirport(flight.arr_airport);
  if (!depAirport || !arrAirport || !flight.dep_time || !flight.arr_time) {
    return flight.arr_time && flight.dep_time && flight.arr_time < flight.dep_time ? 1 : 0;
  }
  const depDate = addDays(plan.start_date, Math.max(0, baseDay - 1));
  const depInstant = zonedDateTimeToInstant(depDate, flight.dep_time, depAirport.tz);
  const duration = parseDurationMinutes(flight.duration);
  let arrInstant: Date;
  if (duration != null) {
    arrInstant = new Date(depInstant.getTime() + duration * 60_000);
  } else {
    arrInstant = zonedDateTimeToInstant(depDate, flight.arr_time, arrAirport.tz);
    // 도착 시각이 출발보다 이르면 자정을 넘긴 비행이다. 하루로 부족하면(서향 장거리) 이틀까지.
    let guard = 0;
    while (arrInstant.getTime() <= depInstant.getTime() && guard < 3) {
      arrInstant = new Date(arrInstant.getTime() + 86_400_000);
      guard += 1;
    }
  }
  const arrDate = zonedDateISO(arrInstant, arrAirport.tz);
  return Math.max(0, Math.min(3, diffDays(depDate, arrDate)));
}

/** 두 공항의 현지 시각·시차로 계산한 실제 비행시간(분). 계산할 수 없으면 null. */
export function flightDurationMinutes(plan: Plan, flight: FlightCard): number | null {
  const depAirport = findAirport(flight.dep_airport);
  const arrAirport = findAirport(flight.arr_airport);
  if (!depAirport || !arrAirport || !flight.dep_time || !flight.arr_time) return null;
  const depDate = plan.start_date;
  const depInstant = zonedDateTimeToInstant(depDate, flight.dep_time, depAirport.tz);
  let arrInstant = zonedDateTimeToInstant(depDate, flight.arr_time, arrAirport.tz);
  if (arrInstant.getTime() <= depInstant.getTime()) arrInstant = new Date(arrInstant.getTime() + 86_400_000);
  const minutes = Math.round((arrInstant.getTime() - depInstant.getTime()) / 60_000);
  return minutes > 0 ? minutes : null;
}

/** 항공편 카드에 쓸 출발·도착 공항 시간대 정보. */
export function flightTimezones(flight: FlightCard): { dep: string; arr: string } | null {
  const dep = findAirport(flight.dep_airport);
  const arr = findAirport(flight.arr_airport);
  if (!dep || !arr) return null;
  return { dep: dep.tz, arr: arr.tz };
}

/**
 * 그날 항목을 **실제 시각 순서**로 정렬한 id 목록.
 *
 * 타임라인의 시간은 장소 현지 시각이다. 공항 일정은 출발지·도착지 시간대가 달라
 * '인천 13:00 출발 → 시애틀 08:00 도착'을 시계 숫자만으로 정렬하면 도착이 출발보다 앞선다.
 * 공항 일정은 그 공항의 시간대로 실제 순간을 계산해 비교한다(일반 장소는 여행지 시간대).
 * 시간 미정 항목은 맨 뒤에 둔다.
 */
export function chronologicalDayOrder(plan: Plan, items: PlanItem[], dayIndex: number): string[] {
  const tz = planTimezone(plan);
  const date = addDays(plan.start_date, Math.max(0, dayIndex - 1));
  const days = Math.max(1, dayCount(plan.start_date, plan.end_date));
  const instantOf = (item: PlanItem): number => {
    if (!item.time) return Number.POSITIVE_INFINITY;
    if (item.flight_id && item.flight_leg) {
      const flight = (plan.flights ?? []).find((row) => row.id === item.flight_id);
      const airport = findAirport(item.flight_leg === 'dep' ? flight?.dep_airport ?? '' : flight?.arr_airport ?? '');
      if (airport) {
        if (item.flight_leg === 'arr' && flight) {
          // 도착 항목은 실제 도착 순간으로 비교한다. 기간을 넘겨 마지막 Day 에 붙은
          // 자정 넘김 도착(23:50 출발 → 01:20 도착)이 출발보다 앞에 놓이지 않게 한다(v22.10).
          const baseDay = flight.leg === '귀국편' ? days : 1;
          const offset = flightArrivalDayOffset(plan, flight, baseDay);
          const arrDate = addDays(plan.start_date, Math.max(0, baseDay - 1 + offset));
          return zonedDateTimeToInstant(arrDate, item.time, airport.tz).getTime();
        }
        return zonedDateTimeToInstant(date, item.time, airport.tz).getTime();
      }
    }
    return zonedDateTimeToInstant(date, item.time, tz).getTime();
  };
  return items
    .filter((item) => item.day_index === dayIndex)
    .sort((a, b) => {
      const diff = instantOf(a) - instantOf(b);
      return Number.isFinite(diff) && diff !== 0 ? diff : a.sort_order - b.sort_order;
    })
    .map((item) => item.id);
}

/**
 * 항공편 카드 하나에 대해 출발 공항·도착 공항 일정을 만든다.
 * - 출발 공항: 출발일 Day (출국편 = 첫날, 귀국편 = 마지막 날, 경유편 = 첫날)
 * - 도착 공항: 출발·도착 공항의 **현지 시간대**로 계산한다. 출발 09:00 ICN → 도착 16:00 CDG 는 같은 날이고,
 *   출발 13:00 ICN → 도착 08:00 SEA 도 시차 때문에 같은 날이다(예전에는 문자열 비교라 다음 날로 밀렸다).
 * - 좌표를 함께 저장해 지도 동선에 그대로 연결된다.
 */
export function airportItemsForFlight(plan: Plan, flight: FlightCard): FlightAirportPlanItem[] {
  const days = Math.max(1, dayCount(plan.start_date, plan.end_date));
  const depAirport = findAirport(flight.dep_airport);
  const arrAirport = findAirport(flight.arr_airport);
  const baseDay = flight.leg === '귀국편' ? days : 1;
  const arrivalOffset = flightArrivalDayOffset(plan, flight, baseDay);
  const rawArrDay = baseDay + arrivalOffset;
  const arrDay = Math.min(days, rawArrDay);
  // 기간 밖(마지막 Day 다음 날)에 도착하는 편은 마지막 Day에 붙이되, 하루 뒤 도착임을 제목에 남긴다.
  const lateLabel = rawArrDay > days ? ` (+${rawArrDay - days}일)` : '';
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
      title: `${arrAirport.city} ${arrAirport.name} 도착${lateLabel}`,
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
    return item.title.includes(label);
  });
}

/** 자동 추가된 공항 일정인지 (항공편 카드 삭제 시 함께 정리). */
export function isAutoAirportItem(item: PlanItem, flight: FlightCard): boolean {
  if (item.flight_id && item.flight_id === flight.id) return true;
  return item.memo.startsWith(`[항공편 ${flight.code} `);
}

export function flightNeedsAirportItems(plan: Plan, items: PlanItem[], flight: FlightCard): FlightAirportPlanItem[] {
  return airportItemsForFlight(plan, flight).filter((row) => !hasAirportItem(items, flight, row.flight_leg));
}

/* ------------------------------------------------------------------ *
 * 기간 변경 뒤 항공편 공항 일정 맞추기 (v22.10)
 *
 * 항공편의 출발일·귀국일은 일정 기간에서 계산된다. 기간을 늘리거나 줄이면
 * 이미 저장된 자동 공항 일정도 그 날짜로 따라가야 한다(예전에는 옛 Day에 남아
 * 항공편 카드와 타임라인이 서로 다른 날을 가리켰다).
 * 사용자가 메모를 고친 항목도 있으므로 **지우고 다시 만들지 않고** 날짜·시각·제목만 고친다.
 * ------------------------------------------------------------------ */
export interface FlightAirportSyncItem {
  item: PlanItem;
  patch: Partial<PlanItem>;
}

export interface FlightAirportSync {
  updates: FlightAirportSyncItem[];
  creates: FlightAirportPlanItem[];
  deletes: PlanItem[];
  /** 다시 시간순으로 놓아야 하는 Day */
  affectedDays: number[];
}

/** 구버전 자동 항목(flight_id 없이 메모 접두어로만 표시)까지 같은 구간으로 묶는다. */
function autoItemsFor(items: PlanItem[], flight: FlightCard, kind: 'dep' | 'arr'): PlanItem[] {
  const marker = `[항공편 ${flight.code} `;
  const label = kind === 'dep' ? '출발' : '도착';
  return items.filter((item) => {
    if (item.flight_id && item.flight_id === flight.id) return item.flight_leg === kind;
    if (item.flight_id) return false;
    return item.memo.startsWith(marker) && item.title.includes(label);
  });
}

export function planFlightAirportSync(plan: Plan, items: PlanItem[]): FlightAirportSync {
  const updates: FlightAirportSyncItem[] = [];
  const creates: FlightAirportPlanItem[] = [];
  const deletes: PlanItem[] = [];
  const affected = new Set<number>();

  for (const flight of plan.flights ?? []) {
    const rows = airportItemsForFlight(plan, flight);
    for (const kind of ['dep', 'arr'] as const) {
      const desired = rows.find((row) => row.flight_leg === kind);
      const existing = autoItemsFor(items, flight, kind);
      if (!desired) continue;
      if (existing.length === 0) {
        creates.push(desired);
        affected.add(desired.day_index);
        continue;
      }
      const [keep, ...extra] = existing;
      const patch: Partial<PlanItem> = {};
      if (keep.day_index !== desired.day_index) patch.day_index = desired.day_index;
      if (keep.time !== desired.time) patch.time = desired.time;
      if (keep.title !== desired.title) patch.title = desired.title;
      if (keep.address !== desired.address) patch.address = desired.address;
      // 구버전 항목은 이참에 flight_id·flight_leg 를 붙여 다음 동기화가 정확히 찾게 한다.
      if (!keep.flight_id) {
        patch.flight_id = flight.id;
        patch.flight_leg = kind;
      }
      if (Object.keys(patch).length > 0) {
        updates.push({ item: keep, patch });
        affected.add(keep.day_index);
        if (typeof patch.day_index === 'number') affected.add(patch.day_index);
      }
      for (const row of extra) {
        deletes.push(row);
        affected.add(row.day_index);
      }
    }
  }

  return { updates, creates, deletes, affectedDays: [...affected].filter((day) => day >= 1).sort((a, b) => a - b) };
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
