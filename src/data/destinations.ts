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
 */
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
    aliases: ['台北', '시먼딩', '지우펀'],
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
    lat: 11.9674, lng: 121.9248, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'MPH', flag: '🇵🇭',
    aliases: ['칼리보'],
  }),
  overseas('manila', '필리핀', 'Philippines', '마닐라', 'Manila', {
    lat: 14.5995, lng: 120.9842, currency: 'PHP', driverLang: 'en', tz: 'Asia/Manila', airport: 'MNL', flag: '🇵🇭',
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
    lat: 37.9838, lng: 23.7275, currency: 'EUR', driverLang: 'en', tz: 'Europe/Athens', flag: '🇬🇷', aliases: ['산토리니'],
  }),
  overseas('brussels', '벨기에', 'Belgium', '브뤼셀', 'Brussels', {
    lat: 50.8503, lng: 4.3517, currency: 'EUR', driverLang: 'en', tz: 'Europe/Brussels', flag: '🇧🇪',
  }),
  overseas('zurich', '스위스', 'Switzerland', '취리히', 'Zurich', {
    lat: 47.3769, lng: 8.5417, currency: 'CHF', driverLang: 'en', tz: 'Europe/Zurich', flag: '🇨🇭', aliases: ['인터라켄', '루체른'],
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
    aliases: ['칸쿤 해변', '툴룸', 'tulum'],
  }),
  overseas('mexicocity', '멕시코', 'Mexico', '멕시코시티', 'Mexico City', {
    lat: 19.4326, lng: -99.1332, zoom: 11, currency: 'MXN', driverLang: 'en', tz: 'America/Mexico_City', airport: 'MEX', flag: '🇲🇽',
    aliases: ['멕시코 시티', 'mexico city', 'cdmx'],
  }),
  overseas('zagreb', '크로아티아', 'Croatia', '자그레브', 'Zagreb', {
    lat: 45.815, lng: 15.9819, currency: 'EUR', driverLang: 'en', tz: 'Europe/Zagreb', flag: '🇭🇷', airport: 'ZAG',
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
  return { matched: index >= 0, index: lowerRaw.replace(/\s+/g, '').lastIndexOf(key) };
}

export function findDestination(text?: string | null): TripDestination | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const hay = normalize(raw);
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
  return null;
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
  const pool = scope
    ? [...COUNTRY_DESTINATIONS, ...DESTINATIONS].filter((dest) => dest.scope === scope)
    : [...COUNTRY_DESTINATIONS, ...DESTINATIONS];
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
