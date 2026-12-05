/**
 * 나라·도시 사전 — 새 일정에서 목적지를 고를 때 쓰는 한 곳.
 *
 * 목적지 문자열 하나로 아래가 **서로 어긋나지 않게** 함께 정해지도록 모아 둔다.
 *   - 국내/해외 판별 (`data/places.ts` isOverseas · areaCenter 가 이 사전을 먼저 본다)
 *   - 기본 통화 (`lib/planCurrency.ts` 가 이 사전을 먼저 본다 · `types.ts` CURRENCY_RATES)
 *   - 지도 중심·확대 (`areaCenter`) → 해외 장소 검색의 중심 좌표(`lib/overseasSearch.ts`)
 *   - 기사님 화면 기본 언어 (`lib/i18n.ts` DRIVER_LANGS)
 *   - 도착 공항 기본값 (`lib/airports.ts` 코드)
 *   - 여행지 현지 시간대(IANA) — 현지 시각·오늘 날짜·항공편 시차 (`lib/timezone.ts`)
 *
 * 이전에는 해외 키워드가 12개뿐이라 '타이베이'·'뉴욕' 같은 목적지가 국내로 판정돼
 * 카카오맵이 열리고 통화도 KRW 로 남는 문제가 있었다. 그래서 인기 목적지를 좌표까지 적어 둔다.
 *
 * v22.5 — 사전에 없는 도시는 전 세계 검색(`lib/globalCities.ts`)이 찾고, 고른 도시는
 * `data/dynamicDestinations.ts` 가 기기·일정에 기억한다. `findDestination` 이 마지막에
 * 그 기억을 보고, 통화·시간대·지도·날씨는 예전처럼 이 함수 하나로 이어진다.
 */
import { findDynamicDestination, rememberedDestinations } from './dynamicDestinations';

export type DestinationScope = 'domestic' | 'overseas';

/** 기사님 화면 현지어 코드 (`lib/i18n.ts` DriverLang 과 같은 값) */
export type DestinationLang = 'ko' | 'en' | 'ja' | 'zh-TW' | 'zh-CN' | 'vi' | 'th' | 'id';

export interface TripDestination {
  id: string;
  scope: DestinationScope;
  /** 나라 (국내는 '대한민국') */
  country: string;
  countryEn: string;
  /** 도시 */
  city: string;
  cityEn: string;
  /** 일정에 저장하는 목적지 문자열 — 국내 '제주', 해외 '일본 오사카' */
  label: string;
  currency: string;
  lat: number;
  lng: number;
  zoom: number;
  /** 기사님께 보여주기 기본 언어 */
  driverLang: DestinationLang;
  /** 여행지 현지 시간대(IANA) — 서머타임은 Intl 이 날짜별로 계산한다 */
  tz: string;
  /** 도착 공항 기본값 (IATA, `lib/airports.ts`) — 없는 도시는 비운다 */
  airport?: string;
  /** 국기 이모지 */
  flag: string;
  /** 새 일정 화면 인기 칩에 노출 */
  popular?: boolean;
  /** 나라 이름만 골랐을 때 쓰는 항목 — 도시가 아니라 나라 전체(통화·시간대만 연동) */
  countryLevel?: boolean;
  /** 검색 별칭 (한글·영문) */
  aliases?: string[];
  /** 전 세계 검색으로 고른 도시인가 — 사전에 없어 기기/일정에 함께 저장한 항목 */
  dynamic?: boolean;
}

const KR = { country: '대한민국', countryEn: 'South Korea', scope: 'domestic' as const, currency: 'KRW', driverLang: 'ko' as const, tz: 'Asia/Seoul', flag: '🇰🇷' };

function domestic(
  id: string,
  city: string,
  cityEn: string,
  lat: number,
  lng: number,
  zoom: number,
  extra: Partial<TripDestination> = {},
): TripDestination {
  return { ...KR, id, city, cityEn, label: city, lat, lng, zoom, ...extra };
}

function overseas(
  id: string,
  country: string,
  countryEn: string,
  city: string,
  cityEn: string,
  data: {
    lat: number;
    lng: number;
    zoom?: number;
    currency: string;
    driverLang: DestinationLang;
    tz: string;
    airport?: string;
    flag: string;
    popular?: boolean;
    aliases?: string[];
  },
): TripDestination {
  return {
    id,
    scope: 'overseas',
    country,
    countryEn,
    city,
    cityEn,
    label: `${country} ${city}`,
    zoom: data.zoom ?? 12,
    ...data,
  };
}

export const DESTINATIONS: TripDestination[] = [
  /* ───────────────────────────── 국내 */
  domestic('seoul', '서울', 'Seoul', 37.5665, 126.978, 12, { airport: 'GMP', popular: true }),
  domestic('busan', '부산', 'Busan', 35.1796, 129.0756, 12, { airport: 'PUS', popular: true }),
  domestic('jeju', '제주', 'Jeju', 33.4996, 126.5312, 10, { airport: 'CJU', popular: true }),
  domestic('gangneung', '강릉', 'Gangneung', 37.7519, 128.8761, 11, { popular: true }),
  domestic('gyeongju', '경주', 'Gyeongju', 35.8562, 129.2247, 11, { popular: true }),
  domestic('yeosu', '여수', 'Yeosu', 34.7604, 127.6622, 12, { popular: true }),
  domestic('yangyang', '양양', 'Yangyang', 38.0754, 128.619, 10),
  domestic('jeonju', '전주', 'Jeonju', 35.8242, 127.148, 12),
  domestic('daegu', '대구', 'Daegu', 35.8714, 128.6014, 12, { airport: 'TAE' }),
  domestic('incheon', '인천', 'Incheon', 37.4563, 126.7052, 12, { airport: 'ICN' }),
  domestic('suwon', '수원', 'Suwon', 37.2636, 127.0286, 12),
  domestic('cheongju', '청주', 'Cheongju', 36.6424, 127.489, 12, { airport: 'CJJ' }),
  domestic('gwangju', '광주', 'Gwangju', 35.1595, 126.8526, 12, { airport: 'KWJ' }),
  domestic('chuncheon', '춘천', 'Chuncheon', 37.8813, 127.73, 12),
  domestic('pohang', '포항', 'Pohang', 36.019, 129.3435, 12),
  domestic('geoje', '거제', 'Geoje', 34.8806, 128.6211, 11),

  /* ───────────────────────────── 일본 */
  overseas('tokyo', '일본', 'Japan', '도쿄', 'Tokyo', {
    lat: 35.6812, lng: 139.7671, zoom: 11, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'NRT', flag: '🇯🇵', popular: true,
    aliases: ['동경', '시부야', '신주쿠', '아사쿠사'],
  }),
  overseas('osaka', '일본', 'Japan', '오사카', 'Osaka', {
    lat: 34.6937, lng: 135.5023, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'KIX', flag: '🇯🇵', popular: true,
    aliases: ['난바', '도톤보리', '우메다'],
  }),
  overseas('fukuoka', '일본', 'Japan', '후쿠오카', 'Fukuoka', {
    lat: 33.5904, lng: 130.4017, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'FUK', flag: '🇯🇵', popular: true,
    aliases: ['하카타', '텐진'],
  }),
  overseas('sapporo', '일본', 'Japan', '삿포로', 'Sapporo', {
    lat: 43.0618, lng: 141.3545, zoom: 11, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'CTS', flag: '🇯🇵',
  }),
  overseas('okinawa', '일본', 'Japan', '오키나와', 'Okinawa', {
    lat: 26.2124, lng: 127.6809, zoom: 11, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'OKA', flag: '🇯🇵',
    aliases: ['나하'],
  }),
  overseas('kyoto', '일본', 'Japan', '교토', 'Kyoto', {
    lat: 35.0116, lng: 135.7681, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'KIX', flag: '🇯🇵',
  }),
  overseas('nagoya', '일본', 'Japan', '나고야', 'Nagoya', {
    lat: 35.1815, lng: 136.9066, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'NGO', flag: '🇯🇵',
  }),
  overseas('hiroshima', '일본', 'Japan', '히로시마', 'Hiroshima', {
    lat: 34.3853, lng: 132.4553, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', airport: 'HIJ', flag: '🇯🇵',
  }),

  /* ───────────────────────────── 베트남 */
  overseas('danang', '베트남', 'Vietnam', '다낭', 'Da Nang', {
    lat: 16.0544, lng: 108.2022, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', airport: 'DAD', flag: '🇻🇳', popular: true,
    aliases: ['호이안'],
  }),
  overseas('nhatrang', '베트남', 'Vietnam', '나트랑', 'Nha Trang', {
    lat: 12.2388, lng: 109.1967, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', airport: 'CXR', flag: '🇻🇳', popular: true,
  }),
  overseas('hanoi', '베트남', 'Vietnam', '하노이', 'Hanoi', {
    lat: 21.0278, lng: 105.8342, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', airport: 'HAN', flag: '🇻🇳',
  }),
  overseas('hochiminh', '베트남', 'Vietnam', '호치민', 'Ho Chi Minh', {
    lat: 10.8231, lng: 106.6297, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', airport: 'SGN', flag: '🇻🇳',
    aliases: ['사이공'],
  }),
  overseas('phuquoc', '베트남', 'Vietnam', '푸꾸옥', 'Phu Quoc', {
    lat: 10.2899, lng: 103.984, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', airport: 'PQC', flag: '🇻🇳',
  }),

  /* ───────────────────────────── 태국 */
  overseas('bangkok', '태국', 'Thailand', '방콕', 'Bangkok', {
    lat: 13.7563, lng: 100.5018, zoom: 11, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', airport: 'BKK', flag: '🇹🇭', popular: true,
  }),
  overseas('phuket', '태국', 'Thailand', '푸켓', 'Phuket', {
    lat: 7.8804, lng: 98.3923, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', airport: 'HKT', flag: '🇹🇭',
  }),
  overseas('chiangmai', '태국', 'Thailand', '치앙마이', 'Chiang Mai', {
    lat: 18.7883, lng: 98.9853, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', airport: 'CNX', flag: '🇹🇭',
  }),

  /* ───────────────────────────── 대만·중화권 */
  overseas('taipei', '대만', 'Taiwan', '타이베이', 'Taipei', {
    lat: 25.033, lng: 121.5654, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', airport: 'TPE', flag: '🇹🇼', popular: true,
    aliases: ['台北', '시먼딩'],
  }),
  overseas('kaohsiung', '대만', 'Taiwan', '가오슝', 'Kaohsiung', {
    lat: 22.6273, lng: 120.3014, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', airport: 'KHH', flag: '🇹🇼',
  }),
  overseas('hongkong', '홍콩', 'Hong Kong', '홍콩', 'Hong Kong', {
    lat: 22.3193, lng: 114.1694, currency: 'HKD', driverLang: 'zh-TW', tz: 'Asia/Hong_Kong', airport: 'HKG', flag: '🇭🇰', popular: true,
    aliases: ['홍콩섬', '카우룽'],
  }),
  overseas('macau', '마카오', 'Macau', '마카오', 'Macau', {
    lat: 22.1987, lng: 113.5439, currency: 'HKD', driverLang: 'zh-TW', tz: 'Asia/Macau', airport: 'MFM', flag: '🇲🇴',
  }),
  overseas('shanghai', '중국', 'China', '상하이', 'Shanghai', {
    lat: 31.2304, lng: 121.4737, zoom: 11, currency: 'CNY', driverLang: 'zh-CN', tz: 'Asia/Shanghai', flag: '🇨🇳',
  }),
  overseas('beijing', '중국', 'China', '베이징', 'Beijing', {
    lat: 39.9042, lng: 116.4074, zoom: 11, currency: 'CNY', driverLang: 'zh-CN', tz: 'Asia/Shanghai', flag: '🇨🇳',
  }),
  overseas('qingdao', '중국', 'China', '칭다오', 'Qingdao', {
    lat: 36.0671, lng: 120.3826, currency: 'CNY', driverLang: 'zh-CN', tz: 'Asia/Shanghai', flag: '🇨🇳',
  }),

  /* ───────────────────────────── 동남아시아 */
  overseas('singapore', '싱가포르', 'Singapore', '싱가포르', 'Singapore', {
    lat: 1.3521, lng: 103.8198, currency: 'SGD', driverLang: 'en', tz: 'Asia/Singapore', airport: 'SIN', flag: '🇸🇬', popular: true,
  }),
  overseas('bali', '인도네시아', 'Indonesia', '발리', 'Bali', {
    lat: -8.6705, lng: 115.2126, zoom: 11, currency: 'IDR', driverLang: 'id', tz: 'Asia/Makassar', airport: 'DPS', flag: '🇮🇩', popular: true,
    aliases: ['덴파사르'],
  }),
  overseas('kotakinabalu', '말레이시아', 'Malaysia', '코타키나발루', 'Kota Kinabalu', {
    lat: 5.9804, lng: 116.0735, currency: 'MYR', driverLang: 'en', tz: 'Asia/Kuala_Lumpur', airport: 'BKI', flag: '🇲🇾',
    aliases: ['코타키나바루'],
  }),
  overseas('kualalumpur', '말레이시아', 'Malaysia', '쿠알라룸푸르', 'Kuala Lumpur', {
    lat: 3.139, lng: 101.6869, currency: 'MYR', driverLang: 'en', tz: 'Asia/Kuala_Lumpur', airport: 'KUL', flag: '🇲🇾',
  }),
  overseas('cebu', '필리핀', 'Philippines', '세부', 'Cebu', {
    lat: 10.3157, lng: 123.8854, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'CEB', flag: '🇵🇭', popular: true,
    aliases: ['막탄', '라푸라푸', '오슬롭', '가와산'],
  }),
  overseas('boracay', '필리핀', 'Philippines', '보라카이', 'Boracay', {
    lat: 11.9674, lng: 121.9248, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'MPH', flag: '🇵🇭', popular: true,
    aliases: ['칼리보'],
  }),
  overseas('manila', '필리핀', 'Philippines', '마닐라', 'Manila', {
    lat: 14.5995, lng: 120.9842, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'MNL', flag: '🇵🇭', popular: true,
  }),
  /* 보홀 — 나팔링·발리카삭·알로나비치 등 한국인이 많이 찾는 섬. 도착 공항은 보홀-팡라오(TAG). */
  overseas('bohol', '필리핀', 'Philippines', '보홀', 'Bohol', {
    lat: 9.6474, lng: 123.8558, zoom: 10, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'TAG', flag: '🇵🇭', popular: true,
    aliases: ['보홀섬', '팡라오', '탁빌라란', '알로나', '알로나비치', '나팔링', 'panglao', 'tagbilaran', 'bohol island'],
  }),
  /* 엘니도 — 팔라완 북쪽 라군·호핑투어의 거점. 도착 공항은 엘니도(LIO). */
  overseas('elnido', '필리핀', 'Philippines', '엘니도', 'El Nido', {
    lat: 11.1961, lng: 119.3961, zoom: 10, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'ENI', flag: '🇵🇭',
    aliases: ['엘니도 라군', '팔라완', 'palawan', 'el nido town'],
  }),

  /* ───────────────────────────── 미주·태평양 */
  overseas('newyork', '미국', 'United States', '뉴욕', 'New York', {
    lat: 40.7128, lng: -74.006, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'America/New_York', airport: 'JFK', flag: '🇺🇸', popular: true,
  }),
  overseas('la', '미국', 'United States', '로스앤젤레스', 'Los Angeles', {
    lat: 34.0522, lng: -118.2437, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', airport: 'LAX', flag: '🇺🇸',
    aliases: ['엘에이', 'LA'],
  }),
  overseas('sanfrancisco', '미국', 'United States', '샌프란시스코', 'San Francisco', {
    lat: 37.7749, lng: -122.4194, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', airport: 'SFO', flag: '🇺🇸',
  }),
  overseas('hawaii', '미국', 'United States', '하와이', 'Hawaii', {
    lat: 21.3069, lng: -157.8583, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'Pacific/Honolulu', flag: '🇺🇸',
    aliases: ['호놀룰루', 'honolulu'],
  }),
  overseas('lasvegas', '미국', 'United States', '라스베가스', 'Las Vegas', {
    lat: 36.1699, lng: -115.1398, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', flag: '🇺🇸',
  }),
  overseas('guam', '미국', 'United States', '괌', 'Guam', {
    lat: 13.4443, lng: 144.7937, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'Pacific/Guam', airport: 'GUM', flag: '🇬🇺', popular: true,
  }),
  overseas('saipan', '미국', 'United States', '사이판', 'Saipan', {
    lat: 15.1778, lng: 145.7509, zoom: 11, currency: 'USD', driverLang: 'en', tz: 'Pacific/Saipan', airport: 'SPN', flag: '🇲🇵',
  }),
  overseas('sydney', '호주', 'Australia', '시드니', 'Sydney', {
    lat: -33.8688, lng: 151.2093, zoom: 11, currency: 'AUD', driverLang: 'en', tz: 'Australia/Sydney', airport: 'SYD', flag: '🇦🇺',
  }),
  overseas('auckland', '뉴질랜드', 'New Zealand', '오클랜드', 'Auckland', {
    lat: -36.8485, lng: 174.7633, zoom: 11, currency: 'NZD', driverLang: 'en', tz: 'Pacific/Auckland', airport: 'AKL', flag: '🇳🇿',
  }),

  /* ───────────────────────────── 유럽·중동 */
  overseas('paris', '프랑스', 'France', '파리', 'Paris', {
    lat: 48.8566, lng: 2.3522, zoom: 11, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', airport: 'CDG', flag: '🇫🇷', popular: true,
  }),
  overseas('london', '영국', 'United Kingdom', '런던', 'London', {
    lat: 51.5074, lng: -0.1278, zoom: 11, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', airport: 'LHR', flag: '🇬🇧',
  }),
  overseas('rome', '이탈리아', 'Italy', '로마', 'Rome', {
    lat: 41.9028, lng: 12.4964, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', airport: 'FCO', flag: '🇮🇹',
  }),
  overseas('barcelona', '스페인', 'Spain', '바르셀로나', 'Barcelona', {
    lat: 41.3874, lng: 2.1686, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', airport: 'BCN', flag: '🇪🇸',
  }),
  overseas('berlin', '독일', 'Germany', '베를린', 'Berlin', {
    lat: 52.52, lng: 13.405, zoom: 11, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪',
  }),
  overseas('istanbul', '튀르키예', 'Türkiye', '이스탄불', 'Istanbul', {
    lat: 41.0082, lng: 28.9784, zoom: 11, currency: 'TRY', driverLang: 'en', tz: 'Europe/Istanbul', airport: 'IST', flag: '🇹🇷',
  }),
  overseas('dubai', '아랍에미리트', 'United Arab Emirates', '두바이', 'Dubai', {
    lat: 25.2048, lng: 55.2708, zoom: 11, currency: 'AED', driverLang: 'en', tz: 'Asia/Dubai', airport: 'DXB', flag: '🇦🇪',
  }),

  /* ─────────────── 직접 입력에서 자주 찾는 유럽·미주 도시 (인기 칩에는 넣지 않는다) */
  overseas('prague', '체코', 'Czechia', '프라하', 'Prague', {
    lat: 50.0755, lng: 14.4378, currency: 'CZK', driverLang: 'en', tz: 'Europe/Prague', flag: '🇨🇿',
  }),
  overseas('vienna', '오스트리아', 'Austria', '비엔나', 'Vienna', {
    lat: 48.2082, lng: 16.3738, currency: 'EUR', driverLang: 'en', tz: 'Europe/Vienna', flag: '🇦🇹', aliases: ['빈'],
  }),
  overseas('amsterdam', '네덜란드', 'Netherlands', '암스테르담', 'Amsterdam', {
    lat: 52.3676, lng: 4.9041, currency: 'EUR', driverLang: 'en', tz: 'Europe/Amsterdam', flag: '🇳🇱',
  }),
  overseas('lisbon', '포르투갈', 'Portugal', '리스본', 'Lisbon', {
    lat: 38.7223, lng: -9.1393, currency: 'EUR', driverLang: 'en', tz: 'Europe/Lisbon', flag: '🇵🇹',
  }),
  overseas('athens', '그리스', 'Greece', '아테네', 'Athens', {
    lat: 37.9838, lng: 23.7275, currency: 'EUR', driverLang: 'en', tz: 'Europe/Athens', flag: '🇬🇷',
  }),
  overseas('brussels', '벨기에', 'Belgium', '브뤼셀', 'Brussels', {
    lat: 50.8503, lng: 4.3517, currency: 'EUR', driverLang: 'en', tz: 'Europe/Brussels', flag: '🇧🇪',
  }),
  overseas('zurich', '스위스', 'Switzerland', '취리히', 'Zurich', {
    lat: 47.3769, lng: 8.5417, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
  }),
  overseas('warsaw', '폴란드', 'Poland', '바르샤바', 'Warsaw', {
    lat: 52.2297, lng: 21.0122, currency: 'PLN', driverLang: 'en', tz: 'Europe/Warsaw', flag: '🇵🇱',
  }),
  overseas('budapest', '헝가리', 'Hungary', '부다페스트', 'Budapest', {
    lat: 47.4979, lng: 19.0402, currency: 'HUF', driverLang: 'en', tz: 'Europe/Budapest', flag: '🇭🇺',
  }),
  overseas('copenhagen', '덴마크', 'Denmark', '코펜하겐', 'Copenhagen', {
    lat: 55.6761, lng: 12.5683, currency: 'DKK', driverLang: 'en', tz: 'Europe/Copenhagen', flag: '🇩🇰',
  }),
  overseas('stockholm', '스웨덴', 'Sweden', '스톡홀름', 'Stockholm', {
    lat: 59.3293, lng: 18.0686, currency: 'SEK', driverLang: 'en', tz: 'Europe/Stockholm', flag: '🇸🇪',
  }),
  overseas('moscow', '러시아', 'Russia', '모스크바', 'Moscow', {
    lat: 55.7558, lng: 37.6173, zoom: 11, currency: 'RUB', driverLang: 'en', tz: 'Europe/Moscow', flag: '🇷🇺',
  }),
  overseas('toronto', '캐나다', 'Canada', '토론토', 'Toronto', {
    lat: 43.6532, lng: -79.3832, currency: 'CAD', driverLang: 'en', tz: 'America/Toronto', flag: '🇨🇦',
  }),
  overseas('vancouver', '캐나다', 'Canada', '밴쿠버', 'Vancouver', {
    lat: 49.2827, lng: -123.1207, currency: 'CAD', driverLang: 'en', tz: 'America/Vancouver', flag: '🇨🇦',
  }),
  /* ───────────── 자주 가는데 사전에 없어 '국내'로 잘못 판정되던 도시 (v22.1) */
  overseas('seattle', '미국', 'United States', '시애틀', 'Seattle', {
    lat: 47.6062, lng: -122.3321, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', flag: '🇺🇸', airport: 'SEA',
  }),
  overseas('boston', '미국', 'United States', '보스턴', 'Boston', {
    lat: 42.3601, lng: -71.0589, currency: 'USD', driverLang: 'en', tz: 'America/New_York', flag: '🇺🇸', airport: 'BOS',
  }),
  overseas('washington', '미국', 'United States', '워싱턴', 'Washington', {
    lat: 38.9072, lng: -77.0369, currency: 'USD', driverLang: 'en', tz: 'America/New_York', flag: '🇺🇸', airport: 'IAD',
    aliases: ['워싱턴 dc', 'washington dc'],
  }),
  overseas('chicago', '미국', 'United States', '시카고', 'Chicago', {
    lat: 41.8781, lng: -87.6298, currency: 'USD', driverLang: 'en', tz: 'America/Chicago', flag: '🇺🇸', airport: 'ORD',
  }),
  overseas('miami', '미국', 'United States', '마이애미', 'Miami', {
    lat: 25.7617, lng: -80.1918, currency: 'USD', driverLang: 'en', tz: 'America/New_York', flag: '🇺🇸', airport: 'MIA',
  }),
  overseas('madrid', '스페인', 'Spain', '마드리드', 'Madrid', {
    lat: 40.4168, lng: -3.7038, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸', airport: 'MAD',
  }),
  overseas('milan', '이탈리아', 'Italy', '밀라노', 'Milan', {
    lat: 45.4642, lng: 9.19, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹', airport: 'MXP',
  }),
  overseas('munich', '독일', 'Germany', '뮌헨', 'Munich', {
    lat: 48.1351, lng: 11.582, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪', airport: 'MUC',
  }),
  overseas('frankfurt', '독일', 'Germany', '프랑크푸르트', 'Frankfurt', {
    lat: 50.1109, lng: 8.6821, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪', airport: 'FRA',
  }),
  overseas('oslo', '노르웨이', 'Norway', '오슬로', 'Oslo', {
    lat: 59.9139, lng: 10.7522, currency: 'NOK', driverLang: 'en', tz: 'Europe/Oslo', flag: '🇳🇴', airport: 'OSL',
  }),
  overseas('helsinki', '핀란드', 'Finland', '헬싱키', 'Helsinki', {
    lat: 60.1699, lng: 24.9384, currency: 'EUR', driverLang: 'en', tz: 'Europe/Helsinki', flag: '🇫🇮', airport: 'HEL',
  }),
  overseas('havana', '쿠바', 'Cuba', '하바나', 'Havana', {
    lat: 23.1136, lng: -82.3666, currency: 'USD', driverLang: 'en', tz: 'America/Havana', flag: '🇨🇺',
  }),
  overseas('cairo', '이집트', 'Egypt', '카이로', 'Cairo', {
    lat: 30.0444, lng: 31.2357, currency: 'EGP', driverLang: 'en', tz: 'Africa/Cairo', flag: '🇪🇬', airport: 'CAI',
  }),
  overseas('cancun', '멕시코', 'Mexico', '칸쿤', 'Cancun', {
    lat: 21.1619, lng: -86.8515, zoom: 11, currency: 'MXN', driverLang: 'en', tz: 'America/Cancun', airport: 'CUN', flag: '🇲🇽',
    aliases: ['칸쿤 해변'],
  }),
  overseas('mexicocity', '멕시코', 'Mexico', '멕시코시티', 'Mexico City', {
    lat: 19.4326, lng: -99.1332, zoom: 11, currency: 'MXN', driverLang: 'en', tz: 'America/Mexico_City', airport: 'MEX', flag: '🇲🇽',
    aliases: ['멕시코 시티', 'mexico city', 'cdmx'],
  }),
  overseas('zagreb', '크로아티아', 'Croatia', '자그레브', 'Zagreb', {
    lat: 45.815, lng: 15.9819, currency: 'EUR', driverLang: 'en', tz: 'Europe/Zagreb', flag: '🇭🇷', airport: 'ZAG',
  }),

  /* ───────────── 전 세계 소도시·휴양지 (v22.5) — 한국인이 자주 찾는데 사전에 없던 곳.
     좌표·시간대는 공개 지도 데이터로 확인했다(스크립트: scripts/.gen-v225-data.mjs).
     여기 없더라도 전 세계 검색(`lib/globalCities.ts`)이 실시간으로 찾아 준다. */
  overseas('city-jp-matsuyama', '일본', 'Japan', '마쓰야마', 'Matsuyama', {
    lat: 33.8395, lng: 132.7654, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['matsuyama'],
  }),
  overseas('city-jp-takamatsu', '일본', 'Japan', '다카마쓰', 'Takamatsu', {
    lat: 34.3426, lng: 134.0465, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['takamatsu'],
  }),
  overseas('city-jp-kanazawa', '일본', 'Japan', '가나자와', 'Kanazawa', {
    lat: 36.5616, lng: 136.6569, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['kanazawa'],
  }),
  overseas('city-jp-yufuin', '일본', 'Japan', '유후인', 'Yufuin', {
    lat: 33.2644, lng: 131.3556, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['yufuin'],
  }),
  overseas('city-jp-beppu', '일본', 'Japan', '벳푸', 'Beppu', {
    lat: 33.2846, lng: 131.4913, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['beppu'],
  }),
  overseas('city-jp-kumamoto', '일본', 'Japan', '구마모토', 'Kumamoto', {
    lat: 32.8034, lng: 130.7083, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['kumamoto'],
  }),
  overseas('city-jp-kagoshima', '일본', 'Japan', '가고시마', 'Kagoshima', {
    lat: 31.5968, lng: 130.5572, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['kagoshima'],
  }),
  overseas('city-jp-hakodate', '일본', 'Japan', '하코다테', 'Hakodate', {
    lat: 41.7688, lng: 140.7290, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['hakodate'],
  }),
  overseas('city-jp-takayama', '일본', 'Japan', '다카야마', 'Takayama', {
    lat: 36.1396, lng: 137.2510, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['takayama'],
  }),
  overseas('city-jp-okayama', '일본', 'Japan', '오카야마', 'Okayama', {
    lat: 34.6554, lng: 133.9195, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['okayama'],
  }),
  overseas('city-jp-himeji', '일본', 'Japan', '히메지', 'Himeji', {
    lat: 34.8154, lng: 134.6855, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['himeji'],
  }),
  overseas('city-jp-nagasaki', '일본', 'Japan', '나가사키', 'Nagasaki', {
    lat: 32.7502, lng: 129.8781, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['nagasaki'],
  }),
  overseas('city-jp-yokohama', '일본', 'Japan', '요코하마', 'Yokohama', {
    lat: 35.4503, lng: 139.6344, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['yokohama'],
  }),
  overseas('city-jp-nara', '일본', 'Japan', '나라', 'Nara', {
    lat: 34.6851, lng: 135.8048, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['nara'],
  }),
  overseas('city-jp-kobe', '일본', 'Japan', '고베', 'Kobe', {
    lat: 34.6932, lng: 135.1944, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['kobe'],
  }),
  overseas('city-jp-matsumoto', '일본', 'Japan', '마쓰모토', 'Matsumoto', {
    lat: 36.2382, lng: 137.9687, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['matsumoto'],
  }),
  overseas('city-jp-karuizawa', '일본', 'Japan', '가루이자와', 'Karuizawa', {
    lat: 36.3483, lng: 138.5970, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['karuizawa'],
  }),
  overseas('city-jp-nikko', '일본', 'Japan', '니코', 'Nikko', {
    lat: 36.7198, lng: 139.6981, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['nikko'],
  }),
  overseas('city-jp-shirakawa', '일본', 'Japan', '시라카와고', 'Shirakawa-go', {
    lat: 36.2578, lng: 136.8986, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['shirakawa', '시라카와', 'shirakawago', 'shirakawa-go'],
  }),
  overseas('city-jp-aomori', '일본', 'Japan', '아오모리', 'Aomori', {
    lat: 40.8223, lng: 140.7472, currency: 'JPY', driverLang: 'ja', tz: 'Asia/Tokyo', flag: '🇯🇵',
    aliases: ['aomori'],
  }),
  overseas('city-ph-coron', '필리핀', 'Philippines', '코론', 'Coron', {
    lat: 11.9986, lng: 120.2052, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['coron', 'coron town'],
  }),
  overseas('city-ph-moalboal', '필리핀', 'Philippines', '모알보알', 'Moalboal', {
    lat: 9.9372, lng: 123.3922, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['moalboal'],
  }),
  overseas('city-ph-dumaguete', '필리핀', 'Philippines', '두마게티', 'Dumaguete', {
    lat: 9.3055, lng: 123.3080, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['dumaguete', 'dumaguete city'],
  }),
  overseas('city-ph-siargao', '필리핀', 'Philippines', '시아르가오', 'Siargao', {
    lat: 9.8480, lng: 126.0480, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['siargao', 'siargao island'],
  }),
  overseas('city-ph-davao', '필리핀', 'Philippines', '다바오', 'Davao', {
    lat: 7.0648, lng: 125.6081, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['davao'],
  }),
  overseas('city-ph-baguio', '필리핀', 'Philippines', '바기오', 'Baguio', {
    lat: 16.4120, lng: 120.5934, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', flag: '🇵🇭',
    aliases: ['baguio'],
  }),
  overseas('city-vn-mui-ne', '베트남', 'Vietnam', '무이네', 'Mui Ne', {
    lat: 10.9333, lng: 108.2869, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['mui ne'],
  }),
  overseas('city-vn-da-lat', '베트남', 'Vietnam', '달랏', 'Da Lat', {
    lat: 11.9402, lng: 108.4376, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['da lat'],
  }),
  overseas('city-vn-hue', '베트남', 'Vietnam', '후에', 'Hue', {
    lat: 16.4639, lng: 107.5863, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['hue'],
  }),
  overseas('city-vn-sapa', '베트남', 'Vietnam', '사파', 'Sapa', {
    lat: 22.3364, lng: 103.8438, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['sapa'],
  }),
  overseas('city-vn-hai-phong', '베트남', 'Vietnam', '하이퐁', 'Hai Phong', {
    lat: 20.8831, lng: 106.6790, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['hai phong'],
  }),
  overseas('city-vn-ha-long', '베트남', 'Vietnam', '하롱', 'Ha Long', {
    lat: 20.9516, lng: 107.0802, currency: 'VND', driverLang: 'vi', tz: 'Asia/Ho_Chi_Minh', flag: '🇻🇳',
    aliases: ['ha long', '하롱베이', 'halong', 'ha long bay'],
  }),
  overseas('city-th-ko-samui', '태국', 'Thailand', '코사무이', 'Ko Samui', {
    lat: 9.5072, lng: 99.9958, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['ko samui'],
  }),
  overseas('city-th-krabi', '태국', 'Thailand', '끄라비', 'Krabi', {
    lat: 8.0592, lng: 98.9124, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['krabi'],
  }),
  overseas('city-th-ko-pha-ngan', '태국', 'Thailand', '코팡안', 'Ko Pha Ngan', {
    lat: 9.7571, lng: 100.0247, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['ko pha ngan'],
  }),
  overseas('city-th-ayutthaya', '태국', 'Thailand', '아유타야', 'Ayutthaya', {
    lat: 14.3535, lng: 100.5646, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['ayutthaya'],
  }),
  overseas('city-th-chiang-rai', '태국', 'Thailand', '치앙라이', 'Chiang Rai', {
    lat: 19.9069, lng: 99.8333, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['chiang rai'],
  }),
  overseas('city-th-hua-hin', '태국', 'Thailand', '후아힌', 'Hua Hin', {
    lat: 12.5699, lng: 99.9573, currency: 'THB', driverLang: 'th', tz: 'Asia/Bangkok', flag: '🇹🇭',
    aliases: ['hua hin'],
  }),
  overseas('city-tw-taichung', '대만', 'Taiwan', '타이중', 'Taichung', {
    lat: 24.1632, lng: 120.6478, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', flag: '🇹🇼',
    aliases: ['taichung'],
  }),
  overseas('city-tw-tainan', '대만', 'Taiwan', '타이난', 'Tainan', {
    lat: 22.9912, lng: 120.1850, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', flag: '🇹🇼',
    aliases: ['tainan'],
  }),
  overseas('city-tw-hualien', '대만', 'Taiwan', '화롄', 'Hualien', {
    lat: 23.9821, lng: 121.6068, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', flag: '🇹🇼',
    aliases: ['hualien'],
  }),
  overseas('city-tw-jiufen', '대만', 'Taiwan', '지우펀', 'Jiufen', {
    lat: 25.1092, lng: 121.8448, currency: 'TWD', driverLang: 'zh-TW', tz: 'Asia/Taipei', flag: '🇹🇼',
    aliases: ['jiufen', 'chiufen', 'jioufen'],
  }),
  overseas('city-id-lombok', '인도네시아', 'Indonesia', '롬복', 'Lombok', {
    lat: -1.6160, lng: 116.1563, currency: 'IDR', driverLang: 'id', tz: 'Asia/Makassar', flag: '🇮🇩',
    aliases: ['lombok', 'lombok island'],
  }),
  overseas('city-id-yogyakarta', '인도네시아', 'Indonesia', '조그자', 'Yogyakarta', {
    lat: -7.8013, lng: 110.3647, currency: 'IDR', driverLang: 'id', tz: 'Asia/Jakarta', flag: '🇮🇩',
    aliases: ['yogyakarta'],
  }),
  overseas('city-id-labuan-bajo', '인도네시아', 'Indonesia', '라부안바조', 'Labuan Bajo', {
    lat: -0.6610, lng: 119.7326, currency: 'IDR', driverLang: 'id', tz: 'Asia/Makassar', flag: '🇮🇩',
    aliases: ['labuan bajo'],
  }),
  overseas('city-id-manado', '인도네시아', 'Indonesia', '마나도', 'Manado', {
    lat: 1.4900, lng: 124.8408, currency: 'IDR', driverLang: 'id', tz: 'Asia/Makassar', flag: '🇮🇩',
    aliases: ['manado'],
  }),
  overseas('city-my-penang', '말레이시아', 'Malaysia', '페낭', 'Penang', {
    lat: 5.4141, lng: 100.3288, currency: 'MYR', driverLang: 'en', tz: 'Asia/Kuala_Lumpur', flag: '🇲🇾',
    aliases: ['penang'],
  }),
  overseas('city-my-langkawi', '말레이시아', 'Malaysia', '랑카위', 'Langkawi', {
    lat: 6.3525, lng: 99.8, currency: 'MYR', driverLang: 'en', tz: 'Asia/Kuala_Lumpur', flag: '🇲🇾',
    aliases: ['langkawi'],
  }),
  overseas('city-my-malacca', '말레이시아', 'Malaysia', '말라카', 'Malacca', {
    lat: 2.1943, lng: 102.2487, currency: 'MYR', driverLang: 'en', tz: 'Asia/Kuala_Lumpur', flag: '🇲🇾',
    aliases: ['malacca'],
  }),
  overseas('city-ch-grindelwald', '스위스', 'Switzerland', '그린델발트', 'Grindelwald', {
    lat: 46.6243, lng: 8.0367, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
    aliases: ['grindelwald'],
  }),
  overseas('city-ch-interlaken', '스위스', 'Switzerland', '인터라켄', 'Interlaken', {
    lat: 46.6855, lng: 7.8585, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
    aliases: ['interlaken'],
  }),
  overseas('city-ch-zermatt', '스위스', 'Switzerland', '체르마트', 'Zermatt', {
    lat: 46.0212, lng: 7.7493, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
    aliases: ['zermatt'],
  }),
  overseas('city-ch-lucerne', '스위스', 'Switzerland', '루체른', 'Lucerne', {
    lat: 47.0521, lng: 8.3058, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
    aliases: ['lucerne'],
  }),
  overseas('city-ch-bern', '스위스', 'Switzerland', '베른', 'Bern', {
    lat: 46.9485, lng: 7.4522, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭',
    aliases: ['bern'],
  }),
  overseas('city-es-granada', '스페인', 'Spain', '그라나다', 'Granada', {
    lat: 37.1735, lng: -3.5995, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['granada'],
  }),
  overseas('city-es-ronda', '스페인', 'Spain', '론다', 'Ronda', {
    lat: 36.7421, lng: -5.1666, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['ronda'],
  }),
  overseas('city-es-seville', '스페인', 'Spain', '세비야', 'Seville', {
    lat: 37.3886, lng: -5.9953, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['seville'],
  }),
  overseas('city-es-valencia', '스페인', 'Spain', '발렌시아', 'Valencia', {
    lat: 39.4697, lng: -0.3763, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['valencia'],
  }),
  overseas('city-es-bilbao', '스페인', 'Spain', '빌바오', 'Bilbao', {
    lat: 43.2630, lng: -2.9350, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['bilbao'],
  }),
  overseas('city-es-san-sebastian', '스페인', 'Spain', '산세바스티안', 'San Sebastian', {
    lat: 43.3224, lng: -1.9839, currency: 'EUR', driverLang: 'en', tz: 'Europe/Madrid', flag: '🇪🇸',
    aliases: ['san sebastian'],
  }),
  overseas('city-it-positano', '이탈리아', 'Italy', '포지타노', 'Positano', {
    lat: 40.6287, lng: 14.4855, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['positano'],
  }),
  overseas('city-it-amalfi', '이탈리아', 'Italy', '아말피', 'Amalfi', {
    lat: 40.6337, lng: 14.6026, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['amalfi'],
  }),
  overseas('city-it-sorrento', '이탈리아', 'Italy', '소렌토', 'Sorrento', {
    lat: 40.6249, lng: 14.3748, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['sorrento'],
  }),
  overseas('city-it-venice', '이탈리아', 'Italy', '베네치아', 'Venice', {
    lat: 45.4372, lng: 12.3346, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['venice'],
  }),
  overseas('city-it-florence', '이탈리아', 'Italy', '피렌체', 'Florence', {
    lat: 43.7698, lng: 11.2556, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['florence'],
  }),
  overseas('city-it-siena', '이탈리아', 'Italy', '시에나', 'Siena', {
    lat: 43.3186, lng: 11.3317, currency: 'EUR', driverLang: 'en', tz: 'Europe/Rome', flag: '🇮🇹',
    aliases: ['siena'],
  }),
  overseas('city-at-hallstatt', '오스트리아', 'Austria', '할슈타트', 'Hallstatt', {
    lat: 47.5348, lng: 13.5989, currency: 'EUR', driverLang: 'en', tz: 'Europe/Vienna', flag: '🇦🇹',
    aliases: ['hallstatt'],
  }),
  overseas('city-at-salzburg', '오스트리아', 'Austria', '잘츠부르크', 'Salzburg', {
    lat: 47.7981, lng: 13.0465, currency: 'EUR', driverLang: 'en', tz: 'Europe/Vienna', flag: '🇦🇹',
    aliases: ['salzburg'],
  }),
  overseas('city-at-innsbruck', '오스트리아', 'Austria', '인스브루크', 'Innsbruck', {
    lat: 47.2654, lng: 11.3928, currency: 'EUR', driverLang: 'en', tz: 'Europe/Vienna', flag: '🇦🇹',
    aliases: ['innsbruck'],
  }),
  overseas('city-de-cologne', '독일', 'Germany', '쾰른', 'Cologne', {
    lat: 50.9384, lng: 6.9600, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪',
    aliases: ['cologne'],
  }),
  overseas('city-de-hamburg', '독일', 'Germany', '함부르크', 'Hamburg', {
    lat: 53.5502, lng: 10.0013, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪',
    aliases: ['hamburg'],
  }),
  overseas('city-de-heidelberg', '독일', 'Germany', '하이델베르크', 'Heidelberg', {
    lat: 49.4094, lng: 8.6947, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪',
    aliases: ['heidelberg'],
  }),
  overseas('city-de-rothenburg', '독일', 'Germany', '로텐부르크', 'Rothenburg', {
    lat: 49.3658, lng: 10.1629, currency: 'EUR', driverLang: 'en', tz: 'Europe/Berlin', flag: '🇩🇪',
    aliases: ['rothenburg'],
  }),
  overseas('city-fr-nice', '프랑스', 'France', '니스', 'Nice', {
    lat: 43.7009, lng: 7.2684, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', flag: '🇫🇷',
    aliases: ['nice'],
  }),
  overseas('city-fr-marseille', '프랑스', 'France', '마르세유', 'Marseille', {
    lat: 43.2964, lng: 5.3778, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', flag: '🇫🇷',
    aliases: ['marseille'],
  }),
  overseas('city-fr-lyon', '프랑스', 'France', '리옹', 'Lyon', {
    lat: 45.7578, lng: 4.8320, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', flag: '🇫🇷',
    aliases: ['lyon'],
  }),
  overseas('city-fr-bordeaux', '프랑스', 'France', '보르도', 'Bordeaux', {
    lat: 44.8412, lng: -0.5800, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', flag: '🇫🇷',
    aliases: ['bordeaux'],
  }),
  overseas('city-fr-strasbourg', '프랑스', 'France', '스트라스부르', 'Strasbourg', {
    lat: 48.5846, lng: 7.7507, currency: 'EUR', driverLang: 'en', tz: 'Europe/Paris', flag: '🇫🇷',
    aliases: ['strasbourg'],
  }),
  overseas('city-nl-rotterdam', '네덜란드', 'Netherlands', '로테르담', 'Rotterdam', {
    lat: 51.9244, lng: 4.4778, currency: 'EUR', driverLang: 'en', tz: 'Europe/Amsterdam', flag: '🇳🇱',
    aliases: ['rotterdam'],
  }),
  overseas('city-be-bruges', '벨기에', 'Belgium', '브뤼헤', 'Bruges', {
    lat: 51.2086, lng: 3.2268, currency: 'EUR', driverLang: 'en', tz: 'Europe/Brussels', flag: '🇧🇪',
    aliases: ['bruges'],
  }),
  overseas('city-be-ghent', '벨기에', 'Belgium', '겐트', 'Ghent', {
    lat: 51.0538, lng: 3.7250, currency: 'EUR', driverLang: 'en', tz: 'Europe/Brussels', flag: '🇧🇪',
    aliases: ['ghent'],
  }),
  overseas('city-gb-edinburgh', '영국', 'United Kingdom', '에든버러', 'Edinburgh', {
    lat: 55.9533, lng: -3.1884, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', flag: '🇬🇧',
    aliases: ['edinburgh'],
  }),
  overseas('city-gb-manchester', '영국', 'United Kingdom', '맨체스터', 'Manchester', {
    lat: 53.4425, lng: -2.2325, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', flag: '🇬🇧',
    aliases: ['manchester'],
  }),
  overseas('city-gb-oxford', '영국', 'United Kingdom', '옥스퍼드', 'Oxford', {
    lat: 51.7520, lng: -1.2578, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', flag: '🇬🇧',
    aliases: ['oxford'],
  }),
  overseas('city-gb-cambridge', '영국', 'United Kingdom', '케임브리지', 'Cambridge', {
    lat: 52.1976, lng: 0.1392, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', flag: '🇬🇧',
    aliases: ['cambridge'],
  }),
  overseas('city-gb-belfast', '영국', 'United Kingdom', '벨파스트', 'Belfast', {
    lat: 54.5964, lng: -5.9302, currency: 'GBP', driverLang: 'en', tz: 'Europe/London', flag: '🇬🇧',
    aliases: ['belfast'],
  }),
  overseas('city-ie-dublin', '아일랜드', 'Ireland', '더블린', 'Dublin', {
    lat: 53.3494, lng: -6.2606, currency: 'EUR', driverLang: 'en', tz: 'Europe/Dublin', flag: '🇮🇪',
    aliases: ['dublin'],
  }),
  overseas('city-ie-galway', '아일랜드', 'Ireland', '골웨이', 'Galway', {
    lat: 53.2744, lng: -9.0491, currency: 'EUR', driverLang: 'en', tz: 'Europe/Dublin', flag: '🇮🇪',
    aliases: ['galway'],
  }),
  overseas('city-no-bergen', '노르웨이', 'Norway', '베르겐', 'Bergen', {
    lat: 60.3943, lng: 5.3259, currency: 'NOK', driverLang: 'en', tz: 'Europe/Oslo', flag: '🇳🇴',
    aliases: ['bergen'],
  }),
  overseas('city-no-tromso', '노르웨이', 'Norway', '트롬쇠', 'Tromso', {
    lat: 69.6516, lng: 18.9559, currency: 'NOK', driverLang: 'en', tz: 'Europe/Oslo', flag: '🇳🇴',
    aliases: ['tromso'],
  }),
  overseas('city-fi-rovaniemi', '핀란드', 'Finland', '로바니에미', 'Rovaniemi', {
    lat: 66.5026, lng: 25.7304, currency: 'EUR', driverLang: 'en', tz: 'Europe/Helsinki', flag: '🇫🇮',
    aliases: ['rovaniemi'],
  }),
  overseas('city-pt-porto', '포르투갈', 'Portugal', '포르투', 'Porto', {
    lat: 41.1502, lng: -8.6103, currency: 'EUR', driverLang: 'en', tz: 'Europe/Lisbon', flag: '🇵🇹',
    aliases: ['porto'],
  }),
  overseas('city-pt-sintra', '포르투갈', 'Portugal', '신트라', 'Sintra', {
    lat: 38.8355, lng: -9.3522, currency: 'EUR', driverLang: 'en', tz: 'Europe/Lisbon', flag: '🇵🇹',
    aliases: ['sintra'],
  }),
  overseas('city-pt-faro', '포르투갈', 'Portugal', '파로', 'Faro', {
    lat: 37.0163, lng: -7.9352, currency: 'EUR', driverLang: 'en', tz: 'Europe/Lisbon', flag: '🇵🇹',
    aliases: ['faro'],
  }),
  overseas('city-cz-cesky-krumlov', '체코', 'Czechia', '체스키크룸로프', 'Cesky Krumlov', {
    lat: 48.8107, lng: 14.3151, currency: 'CZK', driverLang: 'en', tz: 'Europe/Prague', flag: '🇨🇿',
    aliases: ['cesky krumlov'],
  }),
  overseas('city-cz-karlovy-vary', '체코', 'Czechia', '카를로비바리', 'Karlovy Vary', {
    lat: 50.2306, lng: 12.8701, currency: 'CZK', driverLang: 'en', tz: 'Europe/Prague', flag: '🇨🇿',
    aliases: ['karlovy vary'],
  }),
  overseas('city-hr-dubrovnik', '크로아티아', 'Croatia', '두브로브니크', 'Dubrovnik', {
    lat: 42.6491, lng: 18.0940, currency: 'EUR', driverLang: 'en', tz: 'Europe/Zagreb', flag: '🇭🇷',
    aliases: ['dubrovnik'],
  }),
  overseas('city-hr-split', '크로아티아', 'Croatia', '스플리트', 'Split', {
    lat: 43.5116, lng: 16.4400, currency: 'EUR', driverLang: 'en', tz: 'Europe/Zagreb', flag: '🇭🇷',
    aliases: ['split'],
  }),
  overseas('city-hr-zadar', '크로아티아', 'Croatia', '자다르', 'Zadar', {
    lat: 44.1169, lng: 15.2353, currency: 'EUR', driverLang: 'en', tz: 'Europe/Zagreb', flag: '🇭🇷',
    aliases: ['zadar'],
  }),
  overseas('city-gr-santorini', '그리스', 'Greece', '산토리니', 'Santorini', {
    lat: 36.4167, lng: 25.4333, currency: 'EUR', driverLang: 'en', tz: 'Europe/Athens', flag: '🇬🇷',
    aliases: ['santorini'],
  }),
  overseas('city-gr-mykonos', '그리스', 'Greece', '미코노스', 'Mykonos', {
    lat: 37.4450, lng: 25.3260, currency: 'EUR', driverLang: 'en', tz: 'Europe/Athens', flag: '🇬🇷',
    aliases: ['mykonos'],
  }),
  overseas('city-gr-thessaloniki', '그리스', 'Greece', '테살로니키', 'Thessaloniki', {
    lat: 40.6194, lng: 22.9599, currency: 'EUR', driverLang: 'en', tz: 'Europe/Athens', flag: '🇬🇷',
    aliases: ['thessaloniki'],
  }),
  overseas('city-tr-goreme', '튀르키예', 'Türkiye', '괴레메', 'Goreme', {
    lat: 38.6421, lng: 34.8296, currency: 'TRY', driverLang: 'en', tz: 'Europe/Istanbul', flag: '🇹🇷',
    aliases: ['goreme', '카파도키아', 'cappadocia'],
  }),
  overseas('city-tr-antalya', '튀르키예', 'Türkiye', '안탈리아', 'Antalya', {
    lat: 36.8969, lng: 30.7133, currency: 'TRY', driverLang: 'en', tz: 'Europe/Istanbul', flag: '🇹🇷',
    aliases: ['antalya'],
  }),
  overseas('city-tr-izmir', '튀르키예', 'Türkiye', '이즈미르', 'Izmir', {
    lat: 38.4237, lng: 27.1428, currency: 'TRY', driverLang: 'en', tz: 'Europe/Istanbul', flag: '🇹🇷',
    aliases: ['izmir'],
  }),
  overseas('city-nz-queenstown', '뉴질랜드', 'New Zealand', '퀸스타운', 'Queenstown', {
    lat: -45.0322, lng: 168.6610, currency: 'NZD', driverLang: 'en', tz: 'Pacific/Auckland', flag: '🇳🇿',
    aliases: ['queenstown'],
  }),
  overseas('city-nz-christchurch', '뉴질랜드', 'New Zealand', '크라이스트처치', 'Christchurch', {
    lat: -43.5310, lng: 172.6364, currency: 'NZD', driverLang: 'en', tz: 'Pacific/Auckland', flag: '🇳🇿',
    aliases: ['christchurch'],
  }),
  overseas('city-nz-rotorua', '뉴질랜드', 'New Zealand', '로토루아', 'Rotorua', {
    lat: -38.1361, lng: 176.2525, currency: 'NZD', driverLang: 'en', tz: 'Pacific/Auckland', flag: '🇳🇿',
    aliases: ['rotorua'],
  }),
  overseas('city-nz-wellington', '뉴질랜드', 'New Zealand', '웰링턴', 'Wellington', {
    lat: -41.2888, lng: 174.7772, currency: 'NZD', driverLang: 'en', tz: 'Pacific/Auckland', flag: '🇳🇿',
    aliases: ['wellington'],
  }),
  overseas('city-au-melbourne', '호주', 'Australia', '멜버른', 'Melbourne', {
    lat: -37.8142, lng: 144.9632, currency: 'AUD', driverLang: 'en', tz: 'Australia/Melbourne', flag: '🇦🇺',
    aliases: ['melbourne'],
  }),
  overseas('city-au-brisbane', '호주', 'Australia', '브리즈번', 'Brisbane', {
    lat: -27.4690, lng: 153.0235, currency: 'AUD', driverLang: 'en', tz: 'Australia/Brisbane', flag: '🇦🇺',
    aliases: ['brisbane'],
  }),
  overseas('city-au-gold-coast', '호주', 'Australia', '골드코스트', 'Gold Coast', {
    lat: -28.0024, lng: 153.4146, currency: 'AUD', driverLang: 'en', tz: 'Australia/Brisbane', flag: '🇦🇺',
    aliases: ['gold coast'],
  }),
  overseas('city-au-cairns', '호주', 'Australia', '케언스', 'Cairns', {
    lat: -16.9207, lng: 145.7722, currency: 'AUD', driverLang: 'en', tz: 'Australia/Brisbane', flag: '🇦🇺',
    aliases: ['cairns'],
  }),
  overseas('city-au-perth', '호주', 'Australia', '퍼스', 'Perth', {
    lat: -31.9559, lng: 115.8606, currency: 'AUD', driverLang: 'en', tz: 'Australia/Perth', flag: '🇦🇺',
    aliases: ['perth'],
  }),
  overseas('city-au-adelaide', '호주', 'Australia', '애들레이드', 'Adelaide', {
    lat: -34.9282, lng: 138.5999, currency: 'AUD', driverLang: 'en', tz: 'Australia/Adelaide', flag: '🇦🇺',
    aliases: ['adelaide'],
  }),
  overseas('city-ca-banff', '캐나다', 'Canada', '밴프', 'Banff', {
    lat: 51.1751, lng: -115.5721, currency: 'CAD', driverLang: 'en', tz: 'America/Edmonton', flag: '🇨🇦',
    aliases: ['banff'],
  }),
  overseas('city-ca-montreal', '캐나다', 'Canada', '몬트리올', 'Montreal', {
    lat: 45.5032, lng: -73.5698, currency: 'CAD', driverLang: 'en', tz: 'America/Toronto', flag: '🇨🇦',
    aliases: ['montreal'],
  }),
  overseas('city-ca-calgary', '캐나다', 'Canada', '캘거리', 'Calgary', {
    lat: 51.0456, lng: -114.0575, currency: 'CAD', driverLang: 'en', tz: 'America/Edmonton', flag: '🇨🇦',
    aliases: ['calgary'],
  }),
  overseas('city-ca-victoria', '캐나다', 'Canada', '빅토리아', 'Victoria', {
    lat: 48.4283, lng: -123.3650, currency: 'CAD', driverLang: 'en', tz: 'America/Vancouver', flag: '🇨🇦',
    aliases: ['victoria'],
  }),
  overseas('city-us-portland', '미국', 'United States', '포틀랜드', 'Portland', {
    lat: 45.5202, lng: -122.6742, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', flag: '🇺🇸',
    aliases: ['portland'],
  }),
  overseas('city-us-denver', '미국', 'United States', '덴버', 'Denver', {
    lat: 39.7392, lng: -104.9849, currency: 'USD', driverLang: 'en', tz: 'America/Denver', flag: '🇺🇸',
    aliases: ['denver'],
  }),
  overseas('city-us-san-diego', '미국', 'United States', '샌디에이고', 'San Diego', {
    lat: 32.7157, lng: -117.1638, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', flag: '🇺🇸',
    aliases: ['san diego'],
  }),
  overseas('city-us-orlando', '미국', 'United States', '올랜도', 'Orlando', {
    lat: 28.5421, lng: -81.3790, currency: 'USD', driverLang: 'en', tz: 'America/New_York', flag: '🇺🇸',
    aliases: ['orlando'],
  }),
  overseas('city-us-new-orleans', '미국', 'United States', '뉴올리언스', 'New Orleans', {
    lat: 29.9575, lng: -90.0629, currency: 'USD', driverLang: 'en', tz: 'America/Chicago', flag: '🇺🇸',
    aliases: ['new orleans'],
  }),
  overseas('city-us-las-vegas', '미국', 'United States', '라스베이거스', 'Las Vegas', {
    lat: 36.1674, lng: -115.1484, currency: 'USD', driverLang: 'en', tz: 'America/Los_Angeles', flag: '🇺🇸',
    aliases: ['las vegas'],
  }),
  overseas('city-mx-cabo-san-lucas', '멕시코', 'Mexico', '로스카보스', 'Cabo San Lucas', {
    lat: 22.8939, lng: -109.9201, currency: 'MXN', driverLang: 'en', tz: 'America/Mazatlan', flag: '🇲🇽',
    aliases: ['cabo san lucas', '카보', 'cabo', 'los cabos'],
  }),
  overseas('city-mx-guadalajara', '멕시코', 'Mexico', '과달라하라', 'Guadalajara', {
    lat: 20.6720, lng: -103.3384, currency: 'MXN', driverLang: 'en', tz: 'America/Mexico_City', flag: '🇲🇽',
    aliases: ['guadalajara'],
  }),
  overseas('city-mx-oaxaca', '멕시코', 'Mexico', '오악사카', 'Oaxaca', {
    lat: 17.0732, lng: -96.7266, currency: 'MXN', driverLang: 'en', tz: 'America/Mexico_City', flag: '🇲🇽',
    aliases: ['oaxaca', 'oaxaca de juarez'],
  }),
  overseas('city-mx-tulum', '멕시코', 'Mexico', '툴룸', 'Tulum', {
    lat: 20.4296, lng: -87.6529, currency: 'MXN', driverLang: 'en', tz: 'America/Cancun', flag: '🇲🇽',
    aliases: ['tulum'],
  }),
  overseas('city-br-rio-de-janeiro', '브라질', 'Brazil', '리우데자네이루', 'Rio de Janeiro', {
    lat: -22.9110, lng: -43.2094, currency: 'BRL', driverLang: 'en', tz: 'America/Sao_Paulo', flag: '🇧🇷',
    aliases: ['rio de janeiro'],
  }),
  overseas('city-br-sao-paulo', '브라질', 'Brazil', '상파울루', 'Sao Paulo', {
    lat: -23.5507, lng: -46.6334, currency: 'BRL', driverLang: 'en', tz: 'America/Sao_Paulo', flag: '🇧🇷',
    aliases: ['sao paulo'],
  }),
  overseas('city-ar-buenos-aires', '아르헨티나', 'Argentina', '부에노스아이레스', 'Buenos Aires', {
    lat: -34.6096, lng: -58.3888, currency: 'ARS', driverLang: 'en', tz: 'America/Argentina/Buenos_Aires', flag: '🇦🇷',
    aliases: ['buenos aires'],
  }),
  overseas('city-pe-lima', '페루', 'Peru', '리마', 'Lima', {
    lat: -12.0551, lng: -77.0265, currency: 'PEN', driverLang: 'en', tz: 'America/Lima', flag: '🇵🇪',
    aliases: ['lima'],
  }),
  overseas('city-pe-cusco', '페루', 'Peru', '쿠스코', 'Cusco', {
    lat: -13.4975, lng: -71.9750, currency: 'PEN', driverLang: 'en', tz: 'America/Lima', flag: '🇵🇪',
    aliases: ['cusco'],
  }),
  overseas('city-cl-santiago', '칠레', 'Chile', '산티아고', 'Santiago', {
    lat: -33.4377, lng: -70.6511, currency: 'CLP', driverLang: 'en', tz: 'America/Santiago', flag: '🇨🇱',
    aliases: ['santiago'],
  }),
  overseas('city-co-bogota', '콜롬비아', 'Colombia', '보고타', 'Bogota', {
    lat: 4.6534, lng: -74.0836, currency: 'COP', driverLang: 'en', tz: 'America/Bogota', flag: '🇨🇴',
    aliases: ['bogota'],
  }),
  overseas('city-co-cartagena', '콜롬비아', 'Colombia', '카르타헤나', 'Cartagena', {
    lat: 10.4266, lng: -75.5442, currency: 'COP', driverLang: 'en', tz: 'America/Bogota', flag: '🇨🇴',
    aliases: ['cartagena'],
  }),
  overseas('city-cr-san-jose', '코스타리카', 'Costa Rica', '산호세', 'San Jose', {
    lat: 9.9327, lng: -84.0797, currency: 'CRC', driverLang: 'en', tz: 'America/Costa_Rica', flag: '🇨🇷',
    aliases: ['san jose'],
  }),
  overseas('city-ma-marrakesh', '모로코', 'Morocco', '마라케시', 'Marrakesh', {
    lat: 31.6258, lng: -7.9892, currency: 'MAD', driverLang: 'en', tz: 'Africa/Casablanca', flag: '🇲🇦',
    aliases: ['marrakesh'],
  }),
  overseas('city-za-cape-town', '남아프리카', 'South Africa', '케이프타운', 'Cape Town', {
    lat: -33.9288, lng: 18.4172, currency: 'ZAR', driverLang: 'en', tz: 'Africa/Johannesburg', flag: '🇿🇦',
    aliases: ['cape town'],
  }),
  overseas('city-ke-nairobi', '케냐', 'Kenya', '나이로비', 'Nairobi', {
    lat: -1.2890, lng: 36.8173, currency: 'KES', driverLang: 'en', tz: 'Africa/Nairobi', flag: '🇰🇪',
    aliases: ['nairobi'],
  }),
  overseas('city-tz-zanzibar', '탄자니아', 'Tanzania', '잔지바르', 'Zanzibar', {
    lat: -6.1665, lng: 39.2074, currency: 'TZS', driverLang: 'en', tz: 'Africa/Dar_es_Salaam', flag: '🇹🇿',
    aliases: ['zanzibar'],
  }),
  overseas('city-ae-abu-dhabi', '아랍에미리트', 'United Arab Emirates', '아부다비', 'Abu Dhabi', {
    lat: 24.4538, lng: 54.3774, currency: 'AED', driverLang: 'en', tz: 'Asia/Dubai', flag: '🇦🇪',
    aliases: ['abu dhabi'],
  }),
  overseas('city-qa-doha', '카타르', 'Qatar', '도하', 'Doha', {
    lat: 25.2856, lng: 51.5264, currency: 'QAR', driverLang: 'en', tz: 'Asia/Qatar', flag: '🇶🇦',
    aliases: ['doha'],
  }),
  overseas('city-jo-amman', '요르단', 'Jordan', '암만', 'Amman', {
    lat: 31.9516, lng: 35.9240, currency: 'JOD', driverLang: 'en', tz: 'Asia/Amman', flag: '🇯🇴',
    aliases: ['amman'],
  }),
  overseas('city-il-jerusalem', '이스라엘', 'Israel', '예루살렘', 'Jerusalem', {
    lat: 31.7788, lng: 35.2258, currency: 'ILS', driverLang: 'en', tz: 'Asia/Jerusalem', flag: '🇮🇱',
    aliases: ['jerusalem'],
  }),
  overseas('city-uz-samarkand', '우즈베키스탄', 'Uzbekistan', '사마르칸트', 'Samarkand', {
    lat: 39.6550, lng: 66.9757, currency: 'UZS', driverLang: 'en', tz: 'Asia/Samarkand', flag: '🇺🇿',
    aliases: ['samarkand'],
  }),
  overseas('city-uz-tashkent', '우즈베키스탄', 'Uzbekistan', '타슈켄트', 'Tashkent', {
    lat: 41.3123, lng: 69.2787, currency: 'UZS', driverLang: 'en', tz: 'Asia/Tashkent', flag: '🇺🇿',
    aliases: ['tashkent'],
  }),
  overseas('city-kz-almaty', '카자흐스탄', 'Kazakhstan', '알마티', 'Almaty', {
    lat: 43.2364, lng: 76.9457, currency: 'KZT', driverLang: 'en', tz: 'Asia/Almaty', flag: '🇰🇿',
    aliases: ['almaty'],
  }),
  overseas('city-mn-ulaanbaatar', '몽골', 'Mongolia', '울란바토르', 'Ulaanbaatar', {
    lat: 47.9185, lng: 106.9177, currency: 'MNT', driverLang: 'en', tz: 'Asia/Ulaanbaatar', flag: '🇲🇳',
    aliases: ['ulaanbaatar'],
  }),
  overseas('city-kh-siem-reap', '캄보디아', 'Cambodia', '씨엠립', 'Siem Reap', {
    lat: 13.3618, lng: 103.8590, currency: 'KHR', driverLang: 'en', tz: 'Asia/Phnom_Penh', flag: '🇰🇭',
    aliases: ['siem reap'],
  }),
  overseas('city-la-luang-prabang', '라오스', 'Laos', '루앙프라방', 'Luang Prabang', {
    lat: 19.8887, lng: 102.1359, currency: 'LAK', driverLang: 'en', tz: 'Asia/Vientiane', flag: '🇱🇦',
    aliases: ['luang prabang'],
  }),
  overseas('city-mm-yangon', '미얀마', 'Myanmar', '양곤', 'Yangon', {
    lat: 16.7967, lng: 96.1610, currency: 'MMK', driverLang: 'en', tz: 'Asia/Yangon', flag: '🇲🇲',
    aliases: ['yangon'],
  }),
  overseas('city-in-mumbai', '인도', 'India', '뭄바이', 'Mumbai', {
    lat: 19.0550, lng: 72.8692, currency: 'INR', driverLang: 'en', tz: 'Asia/Kolkata', flag: '🇮🇳',
    aliases: ['mumbai'],
  }),
  overseas('city-in-jaipur', '인도', 'India', '자이푸르', 'Jaipur', {
    lat: 26.9124, lng: 75.7873, currency: 'INR', driverLang: 'en', tz: 'Asia/Kolkata', flag: '🇮🇳',
    aliases: ['jaipur'],
  }),
  overseas('city-in-varanasi', '인도', 'India', '바라나시', 'Varanasi', {
    lat: 25.3356, lng: 83.0076, currency: 'INR', driverLang: 'en', tz: 'Asia/Kolkata', flag: '🇮🇳',
    aliases: ['varanasi'],
  }),
  overseas('city-np-kathmandu', '네팔', 'Nepal', '카트만두', 'Kathmandu', {
    lat: 27.7083, lng: 85.3206, currency: 'NPR', driverLang: 'en', tz: 'Asia/Kathmandu', flag: '🇳🇵',
    aliases: ['kathmandu'],
  }),
  overseas('city-mv-male', '몰디브', 'Maldives', '말레', 'Male', {
    lat: 4.1755, lng: 73.5093, currency: 'MVR', driverLang: 'en', tz: 'Indian/Maldives', flag: '🇲🇻',
    aliases: ['male', 'malé'],
  }),
  overseas('city-lk-colombo', '스리랑카', 'Sri Lanka', '콜롬보', 'Colombo', {
    lat: 6.9389, lng: 79.8542, currency: 'LKR', driverLang: 'en', tz: 'Asia/Colombo', flag: '🇱🇰',
    aliases: ['colombo'],
  }),
  overseas('city-eg-luxor', '이집트', 'Egypt', '룩소르', 'Luxor', {
    lat: 25.7021, lng: 32.6472, currency: 'EGP', driverLang: 'en', tz: 'Africa/Cairo', flag: '🇪🇬',
    aliases: ['luxor'],
  }),
];

const POPULAR_DOMESTIC = DESTINATIONS.filter((d) => d.scope === 'domestic' && d.popular);
const POPULAR_OVERSEAS = DESTINATIONS.filter((d) => d.scope === 'overseas' && d.popular);

/**
 * 나라 이름만 골랐을 때 쓰는 '나라 전체' 항목.
 *
 * '필리핀'처럼 도시를 정하지 않고 나라만 입력해도 통화(₱ PHP)·현지 시간대(Asia/Manila)·
 * 지도 중심이 함께 맞춰져야 한다. 예전에는 '필리핀'만 적으면 사전의 첫 도시(세부)로 둔갑하거나,
 * 아예 모르는 나라면 서울 중심·원화로 남았다.
 *
 * 한 나라 안에서 시간대가 갈리는 곳(미국·캐나다·호주 등)은 나라 전체 시간대를 하나로 정할 수
 * 없으므로 만들지 않는다 — 그때는 지금처럼 도시를 고르게 안내한다.
 */
function buildCountryChoices(): TripDestination[] {
  /**
   * 한 나라가 여러 시간대를 쓰는 곳 — '나라 전체'로 하나의 현지 시각을 정하면 오해를 부른다.
   * (인도네시아는 발리 UTC+8·자카르타 UTC+7, 호주·러시아·미국·캐나다·멕시코·브라질도 여러 구역)
   * 이 나라들은 지금처럼 도시를 고르게 안내한다.
   */
  const MULTI_ZONE = new Set(['미국', '캐나다', '호주', '러시아', '인도네시아', '멕시코', '브라질']);
  const groups = new Map<string, TripDestination[]>();
  for (const dest of DESTINATIONS) {
    if (dest.scope !== 'overseas') continue;
    if (MULTI_ZONE.has(dest.country)) continue;
    if (dest.city === dest.country) continue; // 홍콩·마카오·싱가포르처럼 나라=도시인 곳은 이미 충분하다
    const rows = groups.get(dest.country) ?? [];
    rows.push(dest);
    groups.set(dest.country, rows);
  }
  const out: TripDestination[] = [];
  for (const [country, rows] of groups) {
    const currencies = new Set(rows.map((row) => row.currency));
    const zones = new Set(rows.map((row) => row.tz));
    if (currencies.size !== 1 || zones.size !== 1) continue;
    const first = rows[0];
    const lat = rows.reduce((sum, row) => sum + row.lat, 0) / rows.length;
    const lng = rows.reduce((sum, row) => sum + row.lng, 0) / rows.length;
    out.push({
      id: `country-${first.countryEn.toLowerCase().replace(/[^a-z]+/g, '-')}`,
      scope: 'overseas',
      country,
      countryEn: first.countryEn,
      city: country,
      cityEn: first.countryEn,
      label: country,
      currency: first.currency,
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      zoom: 6,
      driverLang: first.driverLang,
      tz: first.tz,
      flag: first.flag,
      countryLevel: true,
    });
  }
  return out;
}

export const COUNTRY_DESTINATIONS: TripDestination[] = buildCountryChoices();

export function popularDestinations(scope: DestinationScope): TripDestination[] {
  return scope === 'domestic' ? POPULAR_DOMESTIC : POPULAR_OVERSEAS;
}

const normalize = (value: string) => value.toLowerCase().replace(/\s+/g, '');

interface LookupRow {
  key: string;
  dest: TripDestination;
}

/**
 * 긴 이름부터 검사해 '일본'보다 '오사카'가 먼저 잡히게 한다.
 * countryOnly 는 나라 이름만으로 만든 키다 — '미국 시애틀'처럼 사전에 없는 도시를 적었을 때
 * 나라 키('미국')가 먼저 잡혀 뉴욕으로 둔갑하던 문제를 막으려고 따로 표시해 둔다.
 */
interface LookupRowEx extends LookupRow {
  countryOnly: boolean;
}
const LOOKUP: LookupRowEx[] = [
  // 나라 전체 항목을 먼저 둔다 — '필리핀'만 적었을 때 세부가 아니라 나라 전체(PHP·Asia/Manila)로 잡히게.
  ...COUNTRY_DESTINATIONS.flatMap((dest) => {
    const keys = [dest.label, dest.country, dest.countryEn]
      .map((key) => normalize(key))
      .filter((key) => key.length >= 2);
    return [...new Set(keys)].map((key) => ({ key, dest, countryOnly: true }));
  }),
  ...DESTINATIONS.flatMap((dest) => {
    const countryKeys = new Set([normalize(dest.country), normalize(dest.countryEn)]);
    const keys = [dest.label, dest.city, dest.cityEn, dest.country, dest.countryEn, ...(dest.aliases ?? [])]
      .map((key) => normalize(key))
      // 짧은 이름은 오검색이 많아 2글자부터 쓰되, '괌'처럼 한 글자 도시는 그대로 둔다.
      .filter((key) => key.length >= 2 || key === normalize(dest.city));
    return [...new Set(keys)].map((key) => ({ key, dest, countryOnly: countryKeys.has(key) }));
  }),
].sort((a, b) => Number(a.countryOnly) - Number(b.countryOnly) || b.key.length - a.key.length);

/**
 * 목적지 문자열에서 나라·도시를 찾는다.
 * 모르는 곳이면 null — 부르는 쪽이 기존 키워드 사전으로 넘어간다.
 */
/**
 * 영문 이름은 **낱말 단위**로만 맞춘다.
 * 예전에는 부분 문자열이라 'Oslob'(필리핀 세부)이 'oslo'(노르웨이)로, 'Napaling'의 '나팔'이
 * 다른 지명으로 둔갑했다. 주소('Oslob, Cebu')는 낱말 oslob/cebu 로 비교한다.
 * 'Da Nang'·'Ho Chi Minh'·'New York'처럼 띄어 쓴 이름은 붙여 쓴 키와도 맞도록 이웃 낱말을 이어 본다.
 */
function latinForms(raw: string): Map<string, number> {
  const lower = raw.toLowerCase();
  const tokens = [...lower.matchAll(/[a-z0-9]+/g)];
  const out = new Map<string, number>();
  tokens.forEach((match, i) => {
    const start = match.index ?? 0;
    const forms = [match[0]];
    if (tokens[i + 1]) forms.push(match[0] + tokens[i + 1][0]);
    if (tokens[i + 1] && tokens[i + 2]) forms.push(match[0] + tokens[i + 1][0] + tokens[i + 2][0]);
    for (const form of forms) if (!out.has(form)) out.set(form, start);
  });
  return out;
}

const isLatinKey = (key: string) => /^[a-z0-9]+$/.test(key);

/** 목적지 문자열이 사전 키와 **완전히 같을 때** 한 번에 찾는 표. */
const EXACT = new Map<string, TripDestination>();
for (const row of LOOKUP) {
  if (row.countryOnly) continue;
  if (!EXACT.has(row.key)) EXACT.set(row.key, row.dest);
}

/**
 * 짧은 한글 지명(2글자 이하)은 **낱말 경계**에서만 인정한다.
 * '말레'(몰디브)가 '말레이시아 코타바루' 안의 '말레'에 걸려 몰디브로 둔갑하던 문제,
 * '나라'(일본)가 '대한민국 나라' 같은 다른 낱말 안에서 걸리는 문제를 막는다.
 */
function atWordEdge(raw: string, key: string): boolean {
  const idx = raw.lastIndexOf(key);
  if (idx < 0) return false;
  const before = idx === 0 ? '' : raw[idx - 1];
  const after = idx + key.length >= raw.length ? '' : raw[idx + key.length];
  const edge = (ch: string) => !ch || /[\s,.\-()/·'"]/.test(ch);
  return edge(before) && edge(after);
}

function keyMatch(
  key: string,
  lowerRaw: string,
  hay: string,
  forms: Map<string, number>,
): { matched: boolean; index: number } {
  if (isLatinKey(key)) {
    const index = forms.get(key);
    return { matched: index !== undefined, index: index ?? -1 };
  }
  const index = hay.lastIndexOf(key);
  if (index >= 0 && key.length <= 2 && !atWordEdge(lowerRaw, key)) {
    return { matched: false, index: -1 };
  }
  return { matched: index >= 0, index: lowerRaw.replace(/\s+/g, '').lastIndexOf(key) };
}

export function findDestination(text?: string | null): TripDestination | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const hay = normalize(raw);
  // 빠른 길 — 목적지 문자열이 사전 키와 **똑같을 때**는 표 한 번으로 끝난다.
  // (전 세계 도시가 늘어 표가 커졌는데, 타임라인 항목마다 이 함수를 부르므로)
  const exact = EXACT.get(hay);
  if (exact) return exact;
  const lowerRaw = raw.toLowerCase();
  const forms = latinForms(raw);
  for (const row of LOOKUP) {
    const { matched } = keyMatch(row.key, lowerRaw, hay, forms);
    if (!matched) continue;
    // 나라 이름만 맞은 경우에는 입력이 나라 이름뿐일 때만 인정한다.
    // ('미국 시애틀' → 나라 키 '미국' 때문에 뉴욕이 되던 문제)
    if (row.countryOnly && hay !== row.key) continue;
    return row.dest;
  }
  // 사전에 없는 도시 — 사용자가 전 세계 검색에서 고른 도시면 그 좌표·시간대를 그대로 쓴다.
  return findDynamicDestination(raw);
}

/**
 * 주소처럼 **여러 지역 이름이 섞인 글**에서 도시를 고를 때: 주소에 먼저 나오는 곳을 쓴다
 * (주소는 나라 → 주/도 → 도시 → 거리 순이라, 뒤에 오는 이름은 상호·거리명일 때가 많다).
 * 긴 이름 우선(findDestination)과 달리 '미국 워싱턴주 시애틀'처럼 같은 길이의 이름이
 * 겹치는 글에서도 순서대로 고른다. 나라 이름만 있는 글은 findDestination에 맡긴다.
 */
export function firstDestinationInText(text?: string | null): TripDestination | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const hay = normalize(raw);
  const lowerRaw = raw.toLowerCase();
  const forms = latinForms(raw);
  let best: { dest: TripDestination; index: number } | null = null;
  for (const row of LOOKUP) {
    if (row.countryOnly) continue;
    const { matched, index } = keyMatch(row.key, lowerRaw, hay, forms);
    if (!matched) continue;
    if (!best || index < best.index) best = { dest: row.dest, index };
  }
  return best?.dest ?? findDestination(raw);
}

/** 목적지의 지도 중심 — 모르면 null(부르는 쪽이 서울로 떨어뜨린다). */
export function destinationCenter(text?: string | null): { lat: number; lng: number; zoom: number } | null {
  const dest = findDestination(text);
  if (!dest) return null;
  return { lat: dest.lat, lng: dest.lng, zoom: dest.zoom };
}

/** 새 일정 화면의 '나라·도시 직접 입력' — 이름·영문·별칭으로 찾는다. */
export function searchDestinations(query: string, scope?: DestinationScope, limit = 6): TripDestination[] {
  const q = normalize(query);
  if (q.length < 1) return [];
  const remembered = rememberedDestinations();
  const base = [...COUNTRY_DESTINATIONS, ...DESTINATIONS];
  const knownLabels = new Set(base.map((dest) => normalize(dest.label)));
  const pool = scope
    ? [...base, ...remembered.filter((dest) => !knownLabels.has(normalize(dest.label)))].filter((dest) => dest.scope === scope)
    : [...base, ...remembered.filter((dest) => !knownLabels.has(normalize(dest.label)))];
  const hits = pool.filter((dest) =>
    [dest.label, dest.city, dest.cityEn, dest.country, dest.countryEn, ...(dest.aliases ?? [])]
      .map(normalize)
      .some((key) => key.includes(q)),
  );
  // 검색어로 시작하는 도시 → 인기 → 이름순
  return hits
    .sort((a, b) => {
      const aStarts = normalize(a.city).startsWith(q) ? 0 : 1;
      const bStarts = normalize(b.city).startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      if (Boolean(a.popular) !== Boolean(b.popular)) return a.popular ? -1 : 1;
      return a.city.localeCompare(b.city, 'ko');
    })
    .slice(0, limit);
}
