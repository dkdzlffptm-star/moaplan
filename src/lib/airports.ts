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
  // ── v23.2: 외국 출발·외국↔외국 노선을 고를 수 있게 전 세계 주요 공항을 넓혔다.
  { code: 'SDJ', name: '센다이공항', city: '센다이', lat: 38.1397, lng: 140.9169, aliases: ['센다이', 'sendai'], tz: 'Asia/Tokyo' },
  { code: 'OKJ', name: '오카야마공항', city: '오카야마', lat: 34.7569, lng: 133.8556, aliases: ['오카야마', 'okayama'], tz: 'Asia/Tokyo' },
  { code: 'TAK', name: '다카마쓰공항', city: '다카마쓰', lat: 34.2142, lng: 134.0156, aliases: ['다카마쓰', 'takamatsu'], tz: 'Asia/Tokyo' },
  { code: 'KOJ', name: '가고시마공항', city: '가고시마', lat: 31.8034, lng: 130.7194, aliases: ['가고시마', 'kagoshima'], tz: 'Asia/Tokyo' },
  { code: 'OIT', name: '오이타공항', city: '오이타', lat: 33.4794, lng: 131.7372, aliases: ['오이타', 'oita'], tz: 'Asia/Tokyo' },
  { code: 'MYJ', name: '마쓰야마공항', city: '마쓰야마', lat: 33.8272, lng: 132.6997, aliases: ['마쓰야마', 'matsuyama'], tz: 'Asia/Tokyo' },
  { code: 'FSZ', name: '시즈오카공항', city: '시즈오카', lat: 34.7961, lng: 138.1894, aliases: ['시즈오카', 'shizuoka'], tz: 'Asia/Tokyo' },
  { code: 'HKD', name: '하코다테공항', city: '하코다테', lat: 41.77, lng: 140.8219, aliases: ['하코다테', 'hakodate'], tz: 'Asia/Tokyo' },
  { code: 'ISG', name: '이시가키공항', city: '이시가키', lat: 24.3445, lng: 124.1869, aliases: ['이시가키', 'ishigaki'], tz: 'Asia/Tokyo' },
  { code: 'MMY', name: '미야코공항', city: '미야코지마', lat: 24.7828, lng: 125.295, aliases: ['미야코', 'miyako'], tz: 'Asia/Tokyo' },
  { code: 'AOJ', name: '아오모리공항', city: '아오모리', lat: 40.7347, lng: 140.6906, aliases: ['아오모리', 'aomori'], tz: 'Asia/Tokyo' },
  { code: 'AXT', name: '아키타공항', city: '아키타', lat: 39.6156, lng: 140.2186, aliases: ['아키타', 'akita'], tz: 'Asia/Tokyo' },
  { code: 'GAJ', name: '야마가타공항', city: '야마가타', lat: 38.4119, lng: 140.3711, aliases: ['야마가타', 'yamagata'], tz: 'Asia/Tokyo' },
  { code: 'HNA', name: '하나마키공항', city: '하나마키', lat: 39.4286, lng: 141.1353, aliases: ['하나마키', 'hanamaki'], tz: 'Asia/Tokyo' },
  { code: 'NGS', name: '나가사키공항', city: '나가사키', lat: 32.9169, lng: 129.9136, aliases: ['나가사키', 'nagasaki'], tz: 'Asia/Tokyo' },
  { code: 'PEK', name: '베이징서우두국제공항', city: '베이징', lat: 40.0799, lng: 116.6031, aliases: ['베이징', '북경', 'beijing', 'capital'], tz: 'Asia/Shanghai' },
  { code: 'PKX', name: '베이징다싱국제공항', city: '베이징', lat: 39.5098, lng: 116.4105, aliases: ['다싱', 'daxing'], tz: 'Asia/Shanghai' },
  { code: 'PVG', name: '상하이푸둥국제공항', city: '상하이', lat: 31.1443, lng: 121.8083, aliases: ['상하이', '푸둥', 'shanghai', 'pudong'], tz: 'Asia/Shanghai' },
  { code: 'SHA', name: '상하이훙차오국제공항', city: '상하이', lat: 31.1979, lng: 121.3363, aliases: ['훙차오', 'hongqiao'], tz: 'Asia/Shanghai' },
  { code: 'CAN', name: '광저우바이윈국제공항', city: '광저우', lat: 23.3924, lng: 113.2988, aliases: ['광저우', 'guangzhou', 'canton'], tz: 'Asia/Shanghai' },
  { code: 'SZX', name: '선전바오안국제공항', city: '선전', lat: 22.6393, lng: 113.8107, aliases: ['선전', 'shenzhen'], tz: 'Asia/Shanghai' },
  { code: 'CTU', name: '청두솽류국제공항', city: '청두', lat: 30.5785, lng: 103.9471, aliases: ['청두', 'chengdu'], tz: 'Asia/Shanghai' },
  { code: 'TFU', name: '청두톈푸국제공항', city: '청두', lat: 30.3125, lng: 104.4417, aliases: ['톈푸', 'tianfu'], tz: 'Asia/Shanghai' },
  { code: 'CKG', name: '충칭장베이국제공항', city: '충칭', lat: 29.7192, lng: 106.6417, aliases: ['충칭', 'chongqing'], tz: 'Asia/Shanghai' },
  { code: 'XIY', name: '시안셴양국제공항', city: '시안', lat: 34.4471, lng: 108.7516, aliases: ['시안', 'xian'], tz: 'Asia/Shanghai' },
  { code: 'HGH', name: '항저우샤오산국제공항', city: '항저우', lat: 30.2295, lng: 120.4344, aliases: ['항저우', 'hangzhou'], tz: 'Asia/Shanghai' },
  { code: 'NKG', name: '난징루커우국제공항', city: '난징', lat: 31.742, lng: 118.862, aliases: ['난징', 'nanjing'], tz: 'Asia/Shanghai' },
  { code: 'WUH', name: '우한톈허국제공항', city: '우한', lat: 30.7838, lng: 114.2081, aliases: ['우한', 'wuhan'], tz: 'Asia/Shanghai' },
  { code: 'TAO', name: '칭다오자오둥국제공항', city: '칭다오', lat: 36.2661, lng: 120.3744, aliases: ['칭다오', '청도', 'qingdao'], tz: 'Asia/Shanghai' },
  { code: 'XMN', name: '샤먼가오치국제공항', city: '샤먼', lat: 24.544, lng: 118.1277, aliases: ['샤먼', 'xiamen'], tz: 'Asia/Shanghai' },
  { code: 'KMG', name: '쿤밍창수이국제공항', city: '쿤밍', lat: 25.1019, lng: 102.9292, aliases: ['쿤밍', 'kunming'], tz: 'Asia/Shanghai' },
  { code: 'CSX', name: '창사황화국제공항', city: '창사', lat: 28.1892, lng: 113.2196, aliases: ['창사', 'changsha'], tz: 'Asia/Shanghai' },
  { code: 'SHE', name: '선양타오셴국제공항', city: '선양', lat: 41.6398, lng: 123.4836, aliases: ['선양', 'shenyang'], tz: 'Asia/Shanghai' },
  { code: 'HRB', name: '하얼빈타이핑국제공항', city: '하얼빈', lat: 45.6234, lng: 126.2503, aliases: ['하얼빈', 'harbin'], tz: 'Asia/Shanghai' },
  { code: 'HAK', name: '하이커우메이란국제공항', city: '하이커우', lat: 19.9349, lng: 110.459, aliases: ['하이커우', 'haikou'], tz: 'Asia/Shanghai' },
  { code: 'SYX', name: '싼야피닉스국제공항', city: '싼야', lat: 18.3029, lng: 109.4123, aliases: ['싼야', 'sanya'], tz: 'Asia/Shanghai' },
  { code: 'URC', name: '우루무치디워푸국제공항', city: '우루무치', lat: 43.9071, lng: 87.4742, aliases: ['우루무치', 'urumqi'], tz: 'Asia/Urumqi' },
  { code: 'TSN', name: '톈진빈하이국제공항', city: '톈진', lat: 39.1244, lng: 117.3462, aliases: ['톈진', 'tianjin'], tz: 'Asia/Shanghai' },
  { code: 'DLC', name: '다롄저우수이쯔국제공항', city: '다롄', lat: 38.9657, lng: 121.5386, aliases: ['다롄', '대련', 'dalian'], tz: 'Asia/Shanghai' },
  { code: 'TSA', name: '타이베이쑹산공항', city: '타이베이', lat: 25.0697, lng: 121.5519, aliases: ['쑹산', 'songshan'], tz: 'Asia/Taipei' },
  { code: 'RMQ', name: '타이중국제공항', city: '타이중', lat: 24.2647, lng: 120.6213, aliases: ['타이중', 'taichung'], tz: 'Asia/Taipei' },
  { code: 'USM', name: '사무이공항', city: '사무이', lat: 9.5479, lng: 100.0623, aliases: ['사무이', 'koh samui', 'samui'], tz: 'Asia/Bangkok' },
  { code: 'KBV', name: '끄라비국제공항', city: '끄라비', lat: 8.0959, lng: 98.9862, aliases: ['끄라비', 'krabi'], tz: 'Asia/Bangkok' },
  { code: 'HDY', name: '핫야이국제공항', city: '핫야이', lat: 6.9332, lng: 100.3932, aliases: ['핫야이', 'hat yai'], tz: 'Asia/Bangkok' },
  { code: 'CEI', name: '치앙라이국제공항', city: '치앙라이', lat: 19.9523, lng: 99.8829, aliases: ['치앙라이', 'chiang rai'], tz: 'Asia/Bangkok' },
  { code: 'UTH', name: '우돈타니국제공항', city: '우돈타니', lat: 17.3864, lng: 102.7883, aliases: ['우돈타니', 'udon thani'], tz: 'Asia/Bangkok' },
  { code: 'REP', name: '씨엠립앙코르국제공항', city: '씨엠립', lat: 13.4107, lng: 103.8126, aliases: ['씨엠립', 'siem reap'], tz: 'Asia/Phnom_Penh' },
  { code: 'PNH', name: '프놈펜국제공항', city: '프놈펜', lat: 11.5466, lng: 104.8441, aliases: ['프놈펜', 'phnom penh'], tz: 'Asia/Phnom_Penh' },
  { code: 'RGN', name: '양곤국제공항', city: '양곤', lat: 16.9073, lng: 96.1332, aliases: ['양곤', 'yangon'], tz: 'Asia/Yangon' },
  { code: 'VTE', name: '왓타이국제공항', city: '비엔티안', lat: 17.9883, lng: 102.5633, aliases: ['비엔티안', 'vientiane'], tz: 'Asia/Vientiane' },
  { code: 'LPQ', name: '루앙프라방국제공항', city: '루앙프라방', lat: 19.8987, lng: 102.1606, aliases: ['루앙프라방', 'luang prabang'], tz: 'Asia/Vientiane' },
  { code: 'CGK', name: '수카르노하타국제공항', city: '자카르타', lat: -6.1256, lng: 106.6559, aliases: ['자카르타', 'jakarta'], tz: 'Asia/Jakarta' },
  { code: 'SUB', name: '주안다국제공항', city: '수라바야', lat: -7.3798, lng: 112.787, aliases: ['수라바야', 'surabaya'], tz: 'Asia/Jakarta' },
  { code: 'JOG', name: '욕야카르타국제공항', city: '욕야카르타', lat: -7.7888, lng: 110.4319, aliases: ['욕야카르타', 'yogyakarta'], tz: 'Asia/Jakarta' },
  { code: 'LOP', name: '롬복국제공항', city: '롬복', lat: -8.7573, lng: 116.2766, aliases: ['롬복', 'lombok'], tz: 'Asia/Makassar' },
  { code: 'UPG', name: '술탄하사누딘국제공항', city: '마카사르', lat: -5.0616, lng: 119.5541, aliases: ['마카사르', 'makassar'], tz: 'Asia/Makassar' },
  { code: 'BTH', name: '한나딤국제공항', city: '바탐', lat: 1.1211, lng: 104.1186, aliases: ['바탐', 'batam'], tz: 'Asia/Jakarta' },
  { code: 'PEN', name: '페낭국제공항', city: '페낭', lat: 5.2971, lng: 100.2769, aliases: ['페낭', 'penang'], tz: 'Asia/Kuala_Lumpur' },
  { code: 'JHB', name: '세나이국제공항', city: '조호르바루', lat: 1.6413, lng: 103.6696, aliases: ['조호르', 'johor'], tz: 'Asia/Kuala_Lumpur' },
  { code: 'KCH', name: '쿠칭국제공항', city: '쿠칭', lat: 1.4845, lng: 110.3467, aliases: ['쿠칭', 'kuching'], tz: 'Asia/Kuching' },
  { code: 'LGK', name: '랑카위국제공항', city: '랑카위', lat: 6.3297, lng: 99.7287, aliases: ['랑카위', 'langkawi'], tz: 'Asia/Kuala_Lumpur' },
  { code: 'BWN', name: '브루나이국제공항', city: '반다르스리브가완', lat: 4.9442, lng: 114.9283, aliases: ['브루나이', 'brunei'], tz: 'Asia/Brunei' },
  { code: 'CRK', name: '클락국제공항', city: '클락', lat: 15.186, lng: 120.56, aliases: ['클락', 'clark'], tz: 'Asia/Manila' },
  { code: 'ILO', name: '일로일로국제공항', city: '일로일로', lat: 10.833, lng: 122.4934, aliases: ['일로일로', 'iloilo'], tz: 'Asia/Manila' },
  { code: 'DVO', name: '다바오국제공항', city: '다바오', lat: 7.1255, lng: 125.6458, aliases: ['다바오', 'davao'], tz: 'Asia/Manila' },
  { code: 'BCD', name: '바콜로드공항', city: '바콜로드', lat: 10.7764, lng: 123.0146, aliases: ['바콜로드', 'bacolod'], tz: 'Asia/Manila' },
  { code: 'PPS', name: '푸에르토프린세사공항', city: '푸에르토프린세사', lat: 9.7422, lng: 118.7587, aliases: ['푸에르토프린세사', 'puerto princesa'], tz: 'Asia/Manila' },
  { code: 'DEL', name: '인디라간디국제공항', city: '델리', lat: 28.5562, lng: 77.1, aliases: ['델리', 'delhi'], tz: 'Asia/Kolkata' },
  { code: 'BOM', name: '차트라파티시바지국제공항', city: '뭄바이', lat: 19.0896, lng: 72.8656, aliases: ['뭄바이', 'mumbai'], tz: 'Asia/Kolkata' },
  { code: 'BLR', name: '켐페고우다국제공항', city: '벵갈루루', lat: 13.1986, lng: 77.7066, aliases: ['벵갈루루', 'bangalore', 'bengaluru'], tz: 'Asia/Kolkata' },
  { code: 'MAA', name: '첸나이국제공항', city: '첸나이', lat: 12.9941, lng: 80.1709, aliases: ['첸나이', 'chennai'], tz: 'Asia/Kolkata' },
  { code: 'CCU', name: '네타지수바스찬드라보스국제공항', city: '콜카타', lat: 22.6547, lng: 88.4467, aliases: ['콜카타', 'kolkata'], tz: 'Asia/Kolkata' },
  { code: 'HYD', name: '라지브간디국제공항', city: '하이데라바드', lat: 17.2403, lng: 78.4294, aliases: ['하이데라바드', 'hyderabad'], tz: 'Asia/Kolkata' },
  { code: 'COK', name: '코친국제공항', city: '코친', lat: 10.152, lng: 76.3937, aliases: ['코친', 'kochi', 'cochin'], tz: 'Asia/Kolkata' },
  { code: 'CMB', name: '반다라나이케국제공항', city: '콜롬보', lat: 7.1808, lng: 79.8841, aliases: ['콜롬보', 'colombo'], tz: 'Asia/Colombo' },
  { code: 'MLE', name: '벨라나국제공항', city: '말레', lat: 4.1918, lng: 73.5291, aliases: ['말레', 'male'], tz: 'Indian/Maldives' },
  { code: 'KTM', name: '트리부반국제공항', city: '카트만두', lat: 27.6966, lng: 85.3591, aliases: ['카트만두', 'kathmandu'], tz: 'Asia/Kathmandu' },
  { code: 'DAC', name: '샤잘랄국제공항', city: '다카', lat: 23.8433, lng: 90.3978, aliases: ['다카', 'dhaka'], tz: 'Asia/Dhaka' },
  { code: 'AUH', name: '자이드국제공항', city: '아부다비', lat: 24.433, lng: 54.6511, aliases: ['아부다비', 'abu dhabi'], tz: 'Asia/Dubai' },
  { code: 'SHJ', name: '샤르자국제공항', city: '샤르자', lat: 25.3286, lng: 55.5172, aliases: ['샤르자', 'sharjah'], tz: 'Asia/Dubai' },
  { code: 'DOH', name: '하마드국제공항', city: '도하', lat: 25.2731, lng: 51.6081, aliases: ['도하', 'doha'], tz: 'Asia/Qatar' },
  { code: 'RUH', name: '킹칼리드국제공항', city: '리야드', lat: 24.9576, lng: 46.6988, aliases: ['리야드', 'riyadh'], tz: 'Asia/Riyadh' },
  { code: 'JED', name: '킹압둘아지즈국제공항', city: '제다', lat: 21.6796, lng: 39.1565, aliases: ['제다', 'jeddah'], tz: 'Asia/Riyadh' },
  { code: 'KWI', name: '쿠웨이트국제공항', city: '쿠웨이트', lat: 29.2266, lng: 47.9689, aliases: ['쿠웨이트', 'kuwait'], tz: 'Asia/Kuwait' },
  { code: 'BAH', name: '바레인국제공항', city: '마나마', lat: 26.2708, lng: 50.6336, aliases: ['바레인', '바레인', 'bahrain'], tz: 'Asia/Bahrain' },
  { code: 'MCT', name: '무스카트국제공항', city: '무스카트', lat: 23.5933, lng: 58.2844, aliases: ['무스카트', 'muscat'], tz: 'Asia/Muscat' },
  { code: 'TLV', name: '벤구리온국제공항', city: '텔아비브', lat: 32.0114, lng: 34.8867, aliases: ['텔아비브', 'tel aviv'], tz: 'Asia/Jerusalem' },
  { code: 'TAS', name: '타슈켄트국제공항', city: '타슈켄트', lat: 41.2579, lng: 69.2812, aliases: ['타슈켄트', 'tashkent'], tz: 'Asia/Tashkent' },
  { code: 'ALA', name: '알마티국제공항', city: '알마티', lat: 43.3521, lng: 77.0405, aliases: ['알마티', 'almaty'], tz: 'Asia/Almaty' },
  { code: 'NQZ', name: '아스타나나자르바예프국제공항', city: '아스타나', lat: 51.0222, lng: 71.4669, aliases: ['아스타나', '누르술탄', 'astana'], tz: 'Asia/Almaty' },
  { code: 'FRU', name: '마나스국제공항', city: '비슈케크', lat: 43.0613, lng: 74.4776, aliases: ['비슈케크', 'bishkek'], tz: 'Asia/Bishkek' },
  { code: 'UBN', name: '칭기즈칸국제공항', city: '울란바토르', lat: 47.8431, lng: 106.7668, aliases: ['울란바토르', 'ulaanbaatar', 'ulan bator'], tz: 'Asia/Ulaanbaatar' },
  { code: 'TBS', name: '트빌리시국제공항', city: '트빌리시', lat: 41.6692, lng: 44.9547, aliases: ['트빌리시', 'tbilisi'], tz: 'Asia/Tbilisi' },
  { code: 'GYD', name: '헤이다르알리예프국제공항', city: '바쿠', lat: 40.4675, lng: 50.0467, aliases: ['바쿠', 'baku'], tz: 'Asia/Baku' },
  { code: 'EVN', name: '즈바르트노츠국제공항', city: '예레반', lat: 40.1473, lng: 44.3959, aliases: ['예레반', 'yerevan'], tz: 'Asia/Yerevan' },
  { code: 'AMS', name: '스키폴국제공항', city: '암스테르담', lat: 52.3105, lng: 4.7683, aliases: ['암스테르담', 'amsterdam', 'schiphol'], tz: 'Europe/Amsterdam' },
  { code: 'BRU', name: '브뤼셀공항', city: '브뤼셀', lat: 50.9014, lng: 4.4844, aliases: ['브뤼셀', 'brussels'], tz: 'Europe/Brussels' },
  { code: 'ZRH', name: '취리히공항', city: '취리히', lat: 47.4647, lng: 8.5492, aliases: ['취리히', 'zurich'], tz: 'Europe/Zurich' },
  { code: 'GVA', name: '제네바공항', city: '제네바', lat: 46.2381, lng: 6.1089, aliases: ['제네바', 'geneva'], tz: 'Europe/Zurich' },
  { code: 'VIE', name: '빈국제공항', city: '빈', lat: 48.1103, lng: 16.5697, aliases: ['빈', '비엔나', 'vienna', 'wien'], tz: 'Europe/Vienna' },
  { code: 'PRG', name: '바츨라프하벨공항', city: '프라하', lat: 50.1008, lng: 14.26, aliases: ['프라하', 'prague'], tz: 'Europe/Prague' },
  { code: 'BUD', name: '리스트페렌츠국제공항', city: '부다페스트', lat: 47.4369, lng: 19.2556, aliases: ['부다페스트', 'budapest'], tz: 'Europe/Budapest' },
  { code: 'WAW', name: '바르샤바쇼팽공항', city: '바르샤바', lat: 52.1657, lng: 20.9671, aliases: ['바르샤바', 'warsaw'], tz: 'Europe/Warsaw' },
  { code: 'KRK', name: '크라쿠프요한파울2세국제공항', city: '크라쿠프', lat: 50.0777, lng: 19.7848, aliases: ['크라쿠프', 'krakow'], tz: 'Europe/Warsaw' },
  { code: 'CPH', name: '코펜하겐공항', city: '코펜하겐', lat: 55.618, lng: 12.6508, aliases: ['코펜하겐', 'copenhagen'], tz: 'Europe/Copenhagen' },
  { code: 'ARN', name: '스톡홀름알란다공항', city: '스톡홀름', lat: 59.6519, lng: 17.9186, aliases: ['스톡홀름', 'stockholm'], tz: 'Europe/Stockholm' },
  { code: 'DUB', name: '더블린공항', city: '더블린', lat: 53.4213, lng: -6.2701, aliases: ['더블린', 'dublin'], tz: 'Europe/Dublin' },
  { code: 'MAN', name: '맨체스터공항', city: '맨체스터', lat: 53.3537, lng: -2.275, aliases: ['맨체스터', 'manchester'], tz: 'Europe/London' },
  { code: 'EDI', name: '에든버러공항', city: '에든버러', lat: 55.95, lng: -3.3725, aliases: ['에든버러', 'edinburgh'], tz: 'Europe/London' },
  { code: 'LIS', name: '리스본공항', city: '리스본', lat: 38.7742, lng: -9.1342, aliases: ['리스본', 'lisbon'], tz: 'Europe/Lisbon' },
  { code: 'OPO', name: '포르투공항', city: '포르투', lat: 41.2481, lng: -8.6814, aliases: ['포르투', 'porto'], tz: 'Europe/Lisbon' },
  { code: 'ATH', name: '아테네국제공항', city: '아테네', lat: 37.9364, lng: 23.9445, aliases: ['아테네', 'athens'], tz: 'Europe/Athens' },
  { code: 'NCE', name: '니스코트다쥐르공항', city: '니스', lat: 43.6584, lng: 7.2159, aliases: ['니스', 'nice'], tz: 'Europe/Paris' },
  { code: 'LYS', name: '리옹생텍쥐페리공항', city: '리옹', lat: 45.7256, lng: 5.0811, aliases: ['리옹', 'lyon'], tz: 'Europe/Paris' },
  { code: 'MRS', name: '마르세유프로방스공항', city: '마르세유', lat: 43.4393, lng: 5.2214, aliases: ['마르세유', 'marseille'], tz: 'Europe/Paris' },
  { code: 'BER', name: '베를린브란덴부르크공항', city: '베를린', lat: 52.3667, lng: 13.5033, aliases: ['베를린', 'berlin'], tz: 'Europe/Berlin' },
  { code: 'HAM', name: '함부르크공항', city: '함부르크', lat: 53.6304, lng: 9.9882, aliases: ['함부르크', 'hamburg'], tz: 'Europe/Berlin' },
  { code: 'DUS', name: '뒤셀도르프공항', city: '뒤셀도르프', lat: 51.2895, lng: 6.7668, aliases: ['뒤셀도르프', 'dusseldorf'], tz: 'Europe/Berlin' },
  { code: 'STR', name: '슈투트가르트공항', city: '슈투트가르트', lat: 48.6899, lng: 9.222, aliases: ['슈투트가르트', 'stuttgart'], tz: 'Europe/Berlin' },
  { code: 'CGN', name: '쾰른본공항', city: '쾰른', lat: 50.8659, lng: 7.1427, aliases: ['쾰른', 'cologne', 'koln'], tz: 'Europe/Berlin' },
  { code: 'VCE', name: '베네치아마르코폴로공항', city: '베네치아', lat: 45.5053, lng: 12.3519, aliases: ['베네치아', '베니스', 'venice'], tz: 'Europe/Rome' },
  { code: 'NAP', name: '나폴리국제공항', city: '나폴리', lat: 40.886, lng: 14.2908, aliases: ['나폴리', 'naples'], tz: 'Europe/Rome' },
  { code: 'BLQ', name: '볼로냐구엘리엘모마르코니공항', city: '볼로냐', lat: 44.5354, lng: 11.2887, aliases: ['볼로냐', 'bologna'], tz: 'Europe/Rome' },
  { code: 'FLR', name: '피렌체페레톨라공항', city: '피렌체', lat: 43.8088, lng: 11.2051, aliases: ['피렌체', 'florence'], tz: 'Europe/Rome' },
  { code: 'PSA', name: '피사갈릴레오갈릴레이공항', city: '피사', lat: 43.6839, lng: 10.3927, aliases: ['피사', 'pisa'], tz: 'Europe/Rome' },
  { code: 'CTA', name: '카타니아폰타나로사공항', city: '카타니아', lat: 37.4668, lng: 15.0664, aliases: ['카타니아', 'catania'], tz: 'Europe/Rome' },
  { code: 'AGP', name: '말라가코스타델솔공항', city: '말라가', lat: 36.6749, lng: -4.4991, aliases: ['말라가', 'malaga'], tz: 'Europe/Madrid' },
  { code: 'VLC', name: '발렌시아공항', city: '발렌시아', lat: 39.4893, lng: -0.4816, aliases: ['발렌시아', 'valencia'], tz: 'Europe/Madrid' },
  { code: 'PMI', name: '팔마데마요르카공항', city: '팔마', lat: 39.5517, lng: 2.7388, aliases: ['팔마', '마요르카', 'mallorca', 'palma'], tz: 'Europe/Madrid' },
  { code: 'SVQ', name: '세비야공항', city: '세비야', lat: 37.418, lng: -5.8987, aliases: ['세비야', 'seville'], tz: 'Europe/Madrid' },
  { code: 'IBZ', name: '이비사공항', city: '이비사', lat: 38.8729, lng: 1.3731, aliases: ['이비사', 'ibiza'], tz: 'Europe/Madrid' },
  { code: 'TLL', name: '탈린공항', city: '탈린', lat: 59.4133, lng: 24.8328, aliases: ['탈린', 'tallinn'], tz: 'Europe/Tallinn' },
  { code: 'RIX', name: '리가국제공항', city: '리가', lat: 56.9236, lng: 23.9711, aliases: ['리가', 'riga'], tz: 'Europe/Riga' },
  { code: 'VNO', name: '빌뉴스공항', city: '빌뉴스', lat: 54.6341, lng: 25.2858, aliases: ['빌뉴스', 'vilnius'], tz: 'Europe/Vilnius' },
  { code: 'KEF', name: '케플라비크국제공항', city: '레이캬비크', lat: 63.985, lng: -22.6056, aliases: ['레이캬비크', '아이슬란드', 'reykjavik', 'iceland'], tz: 'Atlantic/Reykjavik' },
  { code: 'LUX', name: '룩셈부르크공항', city: '룩셈부르크', lat: 49.6266, lng: 6.2115, aliases: ['룩셈부르크', 'luxembourg'], tz: 'Europe/Luxembourg' },
  { code: 'OTP', name: '앙리코안다국제공항', city: '부쿠레슈티', lat: 44.5711, lng: 26.085, aliases: ['부쿠레슈티', 'bucharest'], tz: 'Europe/Bucharest' },
  { code: 'SOF', name: '바실레프국제공항', city: '소피아', lat: 42.6967, lng: 23.4114, aliases: ['소피아', 'sofia'], tz: 'Europe/Sofia' },
  { code: 'BEG', name: '니콜라테슬라국제공항', city: '베오그라드', lat: 44.8184, lng: 20.3091, aliases: ['베오그라드', 'belgrade'], tz: 'Europe/Belgrade' },
  { code: 'LJU', name: '요제푸치니크공항', city: '류블랴나', lat: 46.2237, lng: 14.4576, aliases: ['류블랴나', 'ljubljana'], tz: 'Europe/Ljubljana' },
  { code: 'SPU', name: '스플리트공항', city: '스플리트', lat: 43.5389, lng: 16.2981, aliases: ['스플리트', 'split'], tz: 'Europe/Zagreb' },
  { code: 'DBV', name: '두브로브니크공항', city: '두브로브니크', lat: 42.5614, lng: 18.2682, aliases: ['두브로브니크', 'dubrovnik'], tz: 'Europe/Zagreb' },
  { code: 'KIV', name: '키시나우국제공항', city: '키시나우', lat: 46.9277, lng: 28.9309, aliases: ['키시나우', 'chisinau'], tz: 'Europe/Chisinau' },
  { code: 'SVO', name: '셰레메티예보국제공항', city: '모스크바', lat: 55.9726, lng: 37.4146, aliases: ['모스크바', 'sheremetyevo'], tz: 'Europe/Moscow' },
  { code: 'LED', name: '풀코보국제공항', city: '상트페테르부르크', lat: 59.8003, lng: 30.2625, aliases: ['상트페테르부르크', 'st petersburg'], tz: 'Europe/Moscow' },
  { code: 'EWR', name: '뉴어크리버티국제공항', city: '뉴욕', lat: 40.6895, lng: -74.1745, aliases: ['뉴어크', 'newark'], tz: 'America/New_York' },
  { code: 'LGA', name: '라가디아공항', city: '뉴욕', lat: 40.7769, lng: -73.874, aliases: ['라가디아', 'laguardia'], tz: 'America/New_York' },
  { code: 'ATL', name: '하츠필드잭슨국제공항', city: '애틀랜타', lat: 33.6407, lng: -84.4277, aliases: ['애틀랜타', 'atlanta'], tz: 'America/New_York' },
  { code: 'DFW', name: '댈러스포트워스국제공항', city: '댈러스', lat: 32.8998, lng: -97.0403, aliases: ['댈러스', 'dallas'], tz: 'America/Chicago' },
  { code: 'IAH', name: '조지부시인터콘티넨탈공항', city: '휴스턴', lat: 29.9902, lng: -95.3368, aliases: ['휴스턴', 'houston'], tz: 'America/Chicago' },
  { code: 'DEN', name: '덴버국제공항', city: '덴버', lat: 39.8561, lng: -104.6737, aliases: ['덴버', 'denver'], tz: 'America/Denver' },
  { code: 'PHX', name: '스카이하버국제공항', city: '피닉스', lat: 33.4342, lng: -112.0116, aliases: ['피닉스', 'phoenix'], tz: 'America/Phoenix' },
  { code: 'LAS', name: '해리리드국제공항', city: '라스베이거스', lat: 36.084, lng: -115.1537, aliases: ['라스베이거스', 'las vegas'], tz: 'America/Los_Angeles' },
  { code: 'SAN', name: '샌디에이고국제공항', city: '샌디에이고', lat: 32.7338, lng: -117.1933, aliases: ['샌디에이고', 'san diego'], tz: 'America/Los_Angeles' },
  { code: 'PDX', name: '포틀랜드국제공항', city: '포틀랜드', lat: 45.5898, lng: -122.5951, aliases: ['포틀랜드', 'portland'], tz: 'America/Los_Angeles' },
  { code: 'HNL', name: '다니엘K이노우에국제공항', city: '호놀룰루', lat: 21.3187, lng: -157.9225, aliases: ['호놀룰루', '하와이', 'honolulu', 'hawaii'], tz: 'Pacific/Honolulu' },
  { code: 'OGG', name: '카훌루이공항', city: '마우이', lat: 20.8986, lng: -156.4305, aliases: ['마우이', 'maui'], tz: 'Pacific/Honolulu' },
  { code: 'KOA', name: '코나국제공항', city: '코나', lat: 19.7388, lng: -156.0456, aliases: ['코나', 'kona'], tz: 'Pacific/Honolulu' },
  { code: 'ANC', name: '테드스티븐스앵커리지국제공항', city: '앵커리지', lat: 61.1741, lng: -149.9989, aliases: ['앵커리지', 'anchorage'], tz: 'America/Anchorage' },
  { code: 'YVR', name: '밴쿠버국제공항', city: '밴쿠버', lat: 49.1967, lng: -123.1815, aliases: ['밴쿠버', 'vancouver'], tz: 'America/Vancouver' },
  { code: 'YYZ', name: '토론토피어슨국제공항', city: '토론토', lat: 43.6777, lng: -79.6248, aliases: ['토론토', 'toronto'], tz: 'America/Toronto' },
  { code: 'YUL', name: '몬트리올트뤼도국제공항', city: '몬트리올', lat: 45.4706, lng: -73.7408, aliases: ['몬트리올', 'montreal'], tz: 'America/Toronto' },
  { code: 'YYC', name: '캘거리국제공항', city: '캘거리', lat: 51.1315, lng: -114.0106, aliases: ['캘거리', 'calgary'], tz: 'America/Edmonton' },
  { code: 'BOG', name: '엘도라도국제공항', city: '보고타', lat: 4.7016, lng: -74.1469, aliases: ['보고타', 'bogota'], tz: 'America/Bogota' },
  { code: 'LIM', name: '호르헤차베스국제공항', city: '리마', lat: -12.0219, lng: -77.1143, aliases: ['리마', 'lima'], tz: 'America/Lima' },
  { code: 'SCL', name: '아르투로메리노베니테스국제공항', city: '산티아고', lat: -33.393, lng: -70.7858, aliases: ['산티아고', 'santiago'], tz: 'America/Santiago' },
  { code: 'EZE', name: '미니스트로피스타리니국제공항', city: '부에노스아이레스', lat: -34.8222, lng: -58.5358, aliases: ['부에노스아이레스', 'buenos aires'], tz: 'America/Argentina/Buenos_Aires' },
  { code: 'GRU', name: '과룰류스국제공항', city: '상파울루', lat: -23.4356, lng: -46.4731, aliases: ['상파울루', 'sao paulo'], tz: 'America/Sao_Paulo' },
  { code: 'GIG', name: '리우데자네이루갈레앙국제공항', city: '리우데자네이루', lat: -22.809, lng: -43.2506, aliases: ['리우', '리우데자네이루', 'rio de janeiro'], tz: 'America/Sao_Paulo' },
  { code: 'PTY', name: '토쿠멘국제공항', city: '파나마시티', lat: 9.0714, lng: -79.3835, aliases: ['파나마', 'panama'], tz: 'America/Panama' },
  { code: 'SJO', name: '후안산타마리아국제공항', city: '산호세', lat: 9.9939, lng: -84.2088, aliases: ['산호세', 'san jose'], tz: 'America/Costa_Rica' },
  { code: 'HAV', name: '호세마르티국제공항', city: '하바나', lat: 22.9892, lng: -82.4091, aliases: ['하바나', 'havana'], tz: 'America/Havana' },
  { code: 'PUJ', name: '푼타카나국제공항', city: '푼타카나', lat: 18.5674, lng: -68.3634, aliases: ['푼타카나', 'puntacana'], tz: 'America/Santo_Domingo' },
  { code: 'SDQ', name: '라스아메리카스국제공항', city: '산토도밍고', lat: 18.4297, lng: -69.6689, aliases: ['산토도밍고', 'santo domingo'], tz: 'America/Santo_Domingo' },
  { code: 'SJU', name: '루이스무뇨스마린국제공항', city: '산후안', lat: 18.4394, lng: -66.0018, aliases: ['산후안', 'san juan'], tz: 'America/Puerto_Rico' },
  { code: 'MBJ', name: '상스터국제공항', city: '몬테고베이', lat: 18.5037, lng: -77.9134, aliases: ['몬테고베이', 'montego bay'], tz: 'America/Jamaica' },
  { code: 'NAS', name: '린든핀들링국제공항', city: '나소', lat: 25.039, lng: -77.4662, aliases: ['나소', 'nassau'], tz: 'America/Nassau' },
  { code: 'MEL', name: '멜버른공항', city: '멜버른', lat: -37.669, lng: 144.841, aliases: ['멜버른', 'melbourne'], tz: 'Australia/Melbourne' },
  { code: 'BNE', name: '브리즈번공항', city: '브리즈번', lat: -27.3842, lng: 153.1175, aliases: ['브리즈번', 'brisbane'], tz: 'Australia/Brisbane' },
  { code: 'PER', name: '퍼스공항', city: '퍼스', lat: -31.9403, lng: 115.9669, aliases: ['퍼스', 'perth'], tz: 'Australia/Perth' },
  { code: 'ADL', name: '애들레이드공항', city: '애들레이드', lat: -34.945, lng: 138.5306, aliases: ['애들레이드', 'adelaide'], tz: 'Australia/Adelaide' },
  { code: 'OOL', name: '골드코스트공항', city: '골드코스트', lat: -28.1644, lng: 153.5047, aliases: ['골드코스트', 'gold coast'], tz: 'Australia/Brisbane' },
  { code: 'CNS', name: '케언스공항', city: '케언스', lat: -16.8858, lng: 145.7553, aliases: ['케언스', 'cairns'], tz: 'Australia/Brisbane' },
  { code: 'HBA', name: '호바트공항', city: '호바트', lat: -42.8361, lng: 147.5103, aliases: ['호바트', 'hobart'], tz: 'Australia/Hobart' },
  { code: 'DRW', name: '다윈공항', city: '다윈', lat: -12.4147, lng: 130.8768, aliases: ['다윈', 'darwin'], tz: 'Australia/Darwin' },
  { code: 'CHC', name: '크라이스트처치공항', city: '크라이스트처치', lat: -43.4894, lng: 172.5323, aliases: ['크라이스트처치', 'christchurch'], tz: 'Pacific/Auckland' },
  { code: 'WLG', name: '웰링턴공항', city: '웰링턴', lat: -41.3272, lng: 174.8053, aliases: ['웰링턴', 'wellington'], tz: 'Pacific/Auckland' },
  { code: 'ZQN', name: '퀸스타운공항', city: '퀸스타운', lat: -45.0211, lng: 168.7392, aliases: ['퀸스타운', 'queenstown'], tz: 'Pacific/Auckland' },
  { code: 'NAN', name: '나디국제공항', city: '나디', lat: -17.7554, lng: 177.4434, aliases: ['나디', '피지', 'nadi', 'fiji'], tz: 'Pacific/Fiji' },
  { code: 'POM', name: '잭슨스국제공항', city: '포트모르즈비', lat: -9.4434, lng: 147.22, aliases: ['포트모르즈비', 'port moresby'], tz: 'Pacific/Port_Moresby' },
  { code: 'NOU', name: '라톤투타국제공항', city: '누메아', lat: -22.0146, lng: 166.2129, aliases: ['누메아', 'noumea'], tz: 'Pacific/Noumea' },
  { code: 'VLI', name: '바누아투국제공항', city: '포트빌라', lat: -17.6993, lng: 168.3198, aliases: ['포트빌라', 'port vila'], tz: 'Pacific/Efate' },
  { code: 'JNB', name: 'OR탐보국제공항', city: '요하네스버그', lat: -26.1392, lng: 28.246, aliases: ['요하네스버그', 'johannesburg'], tz: 'Africa/Johannesburg' },
  { code: 'CPT', name: '케이프타운국제공항', city: '케이프타운', lat: -33.9715, lng: 18.6021, aliases: ['케이프타운', 'cape town'], tz: 'Africa/Johannesburg' },
  { code: 'NBO', name: '조모케냐타국제공항', city: '나이로비', lat: -1.3192, lng: 36.9278, aliases: ['나이로비', 'nairobi'], tz: 'Africa/Nairobi' },
  { code: 'ADD', name: '아디스아바바볼레국제공항', city: '아디스아바바', lat: 8.9779, lng: 38.7993, aliases: ['아디스아바바', 'addis ababa'], tz: 'Africa/Addis_Ababa' },
  { code: 'CMN', name: '모하메드5세국제공항', city: '카사블랑카', lat: 33.3675, lng: -7.5899, aliases: ['카사블랑카', 'casablanca'], tz: 'Africa/Casablanca' },
  { code: 'RAK', name: '메나라국제공항', city: '마라케시', lat: 31.6069, lng: -8.0363, aliases: ['마라케시', 'marrakech'], tz: 'Africa/Casablanca' },
  { code: 'TUN', name: '튀니스카르타주국제공항', city: '튀니스', lat: 36.851, lng: 10.2272, aliases: ['튀니스', 'tunis'], tz: 'Africa/Tunis' },
  { code: 'LOS', name: '무르탈라무하메드국제공항', city: '라고스', lat: 6.5774, lng: 3.3212, aliases: ['라고스', 'lagos'], tz: 'Africa/Lagos' },
  { code: 'DAR', name: '줄리어스니에레레국제공항', city: '다르에스살람', lat: -6.8781, lng: 39.2026, aliases: ['다르에스살람', 'dar es salaam'], tz: 'Africa/Dar_es_Salaam' },
  { code: 'ZNZ', name: '아베이드아마니카루메국제공항', city: '잔지바르', lat: -6.222, lng: 39.2249, aliases: ['잔지바르', 'zanzibar'], tz: 'Africa/Dar_es_Salaam' },
  { code: 'MRU', name: '시우사구르람구람국제공항', city: '모리셔스', lat: -20.43, lng: 57.6836, aliases: ['모리셔스', 'mauritius'], tz: 'Indian/Mauritius' },
  { code: 'SEZ', name: '세이셸국제공항', city: '세이셸', lat: -4.6743, lng: 55.5218, aliases: ['세이셸', 'seychelles'], tz: 'Indian/Mahe' },
  { code: 'WDH', name: '호세아쿠타코국제공항', city: '빈트후크', lat: -22.4799, lng: 17.4709, aliases: ['빈트후크', 'windhoek'], tz: 'Africa/Windhoek' },
];

const BY_CODE = new Map(AIRPORTS.map((airport) => [airport.code, airport]));

/** 한국공항공사·인천공항공사가 다루는 한국 공항 코드 */
export const KOREAN_AIRPORT_CODES = new Set([
  'ICN', 'GMP', 'PUS', 'CJU', 'CJJ', 'TAE', 'KWJ', 'YNY', 'RSU', 'USN', 'HIN', 'KPO', 'KUV', 'WJU', 'MWX',
]);

/** 한국 공항인가 — 국내↔해외(공공데이터 조회) / 해외↔해외(직접 입력) 판정에 쓴다. */
export function isKoreanAirportCode(code: string): boolean {
  return KOREAN_AIRPORT_CODES.has((code ?? '').trim().toUpperCase());
}

/** 별칭 검색 목록 — 긴 별칭을 먼저 보게 한 번만 정렬해 둔다(공항 280곳). */
const ALIAS_INDEX = AIRPORTS.flatMap((airport) =>
  airport.aliases.map((alias) => ({ airport, alias: alias.toLowerCase().replace(/\s+/g, '') })),
).sort((a, b) => b.alias.length - a.alias.length);

/**
 * 항공편 출발·도착 공항 검증.
 * - `same_airport`: 같은 공항에서 다시 그 공항으로 가는 편은 등록하지 않는다(오타 방지).
 * - `unknown_airport`: 사전에 없는 코드 — 저장은 하되 공항 일정은 자동으로 넣지 않는다.
 */
export function flightRouteIssue(depAirport: string, arrAirport: string): 'same_airport' | 'unknown_airport' | null {
  const dep = findAirport(depAirport);
  const arr = findAirport(arrAirport);
  if (dep && arr && dep.code === arr.code) return 'same_airport';
  if (!dep || !arr) return 'unknown_airport';
  return null;
}

/**
 * 전 세계 공항 검색 — 도시명(한글·영문)·공항명·IATA 코드로 찾는다.
 * 항공편 추가 화면의 출발·도착 자동완성이 쓴다.
 */
export function searchAirports(query: string, limit = 8): Airport[] {
  const raw = (query ?? '').trim().toLowerCase();
  const q = raw.replace(/[^a-z0-9가-힣]/g, '');
  if (q.length < 1) return [];
  const hits: { airport: Airport; score: number }[] = [];
  for (const airport of AIRPORTS) {
    const code = airport.code.toLowerCase();
    const nameFlat = airport.name.toLowerCase().replace(/\s+/g, '');
    const cityFlat = airport.city.toLowerCase();
    let score = 0;
    if (code === q) score = 100;
    else if (code.startsWith(q)) score = 90;
    else if (cityFlat === q) score = 85;
    else if (cityFlat.startsWith(q)) score = 75;
    else if (nameFlat.startsWith(q)) score = 70;
    else if (nameFlat.includes(q)) score = 60;
    else if (ALIAS_INDEX.some((entry) => entry.airport === airport && entry.alias === q)) score = 65;
    else if (ALIAS_INDEX.some((entry) => entry.airport === airport && entry.alias.includes(q))) score = 45;
    if (score > 0) hits.push({ airport, score });
  }
  return hits
    .sort((a, b) => b.score - a.score || a.airport.code.localeCompare(b.airport.code))
    .slice(0, Math.max(1, limit))
    .map((hit) => hit.airport);
}

/** 'ICN 인천국제공항' — 항공편 카드에 저장하는 표기. */
export function airportDisplay(code: string): string {
  const airport = findAirport(code);
  return airport ? `${airport.code} ${airport.name}` : (code ?? '').trim().toUpperCase();
}

/** 노선 종류 — 국내(한↔한) · 한국 출도착(공공데이터 조회) · 해외↔해외(직접 입력) */
export type FlightRouteKind = 'domestic' | 'korea' | 'foreign';

export function flightRouteKind(origin: string, destination: string): FlightRouteKind {
  const dep = isKoreanAirportCode(origin);
  const arr = isKoreanAirportCode(destination);
  if (dep && arr) return 'domestic';
  if (dep || arr) return 'korea';
  return 'foreign';
}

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
  for (const { airport, alias } of ALIAS_INDEX) {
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

/** '인천 인천국제공항'처럼 도시명이 공항명에 이미 들어 있으면 두 번 쓰지 않는다(v23.8). */
function airportPlaceName(airport: Airport): string {
  const city = (airport.city ?? '').trim();
  const name = (airport.name ?? '').trim();
  if (!city) return name || airport.code;
  if (!name) return city;
  return name.startsWith(city) ? name : `${city} ${name}`;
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
      title: `${airportPlaceName(depAirport)} 출발`,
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
      title: `${airportPlaceName(arrAirport)} 도착${lateLabel}`,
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
