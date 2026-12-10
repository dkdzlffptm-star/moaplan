/**
 * 모아플랜 마스터 QA 케이스 풀 생성기 (v23.15 라운드).
 *
 *   node scripts/qa-pool-gen.mjs            # qa-matrix/ 축 파일·INDEX.md·progress.json 생성
 *   node scripts/qa-pool-gen.mjs --check    # 생성만 하고 파일은 쓰지 않음(건수 확인)
 *
 * 설계 원칙
 *  - 각 케이스는 {id, axis, family, title, params, expect} 를 가진 실제 실행 단위다.
 *    family 는 scripts/qa-pool-run-entry.ts 의 실행기(핸들러) 이름과 1:1 로 맞춘다.
 *  - 파라미터는 난수 대신 결정적 순열/곱집합으로 펼쳐, 같은 입력에서 항상 같은 케이스가 나온다.
 *  - id 는 축 코드 + 일련번호(A05-0123)라 진행 오프셋(next_offset)으로 이어 돌릴 수 있다.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'qa-matrix');
const CHECK_ONLY = process.argv.includes('--check');

/* ------------------------------------------------------------------ */
/* 공통 유틸                                                           */
/* ------------------------------------------------------------------ */
const pad = (n, w) => String(n).padStart(w, '0');
const iso = (d) => d.toISOString().slice(0, 10);
const addDaysUTC = (start, days) => {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};
const range = (n) => Array.from({ length: n }, (_, i) => i);
const cyc = (arr, i) => arr[i % arr.length];

// 결정적 의사난수 (mulberry32) — 케이스 파라미터 생성에만 쓴다.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeAxisBuilder(axisCode) {
  const cases = [];
  const seen = new Set();
  const push = (family, params, title, expect) => {
    const key = `${family}|${JSON.stringify(params)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    cases.push({ id: `${axisCode}-${pad(cases.length + 1, 4)}`, axis: axisCode, family, title, params, expect });
    return true;
  };
  return { cases, push };
}

/* ------------------------------------------------------------------ */
/* 파라미터 사전                                                       */
/* ------------------------------------------------------------------ */
const DESTINATIONS = [
  ['서울', 'KRW', 'Asia/Seoul'],
  ['부산', 'KRW', 'Asia/Seoul'],
  ['제주', 'KRW', 'Asia/Seoul'],
  ['도쿄', 'JPY', 'Asia/Tokyo'],
  ['오사카', 'JPY', 'Asia/Tokyo'],
  ['후쿠오카', 'JPY', 'Asia/Tokyo'],
  ['삿포로', 'JPY', 'Asia/Tokyo'],
  ['오키나와', 'JPY', 'Asia/Tokyo'],
  ['방콕', 'THB', 'Asia/Bangkok'],
  ['치앙마이', 'THB', 'Asia/Bangkok'],
  ['다낭', 'VND', 'Asia/Ho_Chi_Minh'],
  ['하노이', 'VND', 'Asia/Ho_Chi_Minh'],
  ['나트랑', 'VND', 'Asia/Ho_Chi_Minh'],
  ['세부', 'PHP', 'Asia/Manila'],
  ['보라카이', 'PHP', 'Asia/Manila'],
  ['마닐라', 'PHP', 'Asia/Manila'],
  ['발리', 'IDR', 'Asia/Makassar'],
  ['싱가포르', 'SGD', 'Asia/Singapore'],
  ['쿠알라룸푸르', 'MYR', 'Asia/Kuala_Lumpur'],
  ['타이베이', 'TWD', 'Asia/Taipei'],
  ['홍콩', 'HKD', 'Asia/Hong_Kong'],
  ['상하이', 'CNY', 'Asia/Shanghai'],
  ['베이징', 'CNY', 'Asia/Shanghai'],
  ['파리', 'EUR', 'Europe/Paris'],
  ['로마', 'EUR', 'Europe/Rome'],
  ['바르셀로나', 'EUR', 'Europe/Madrid'],
  ['프라하', 'CZK', 'Europe/Prague'],
  ['런던', 'GBP', 'Europe/London'],
  ['취리히', 'CHF', 'Europe/Zurich'],
  ['이스탄불', 'TRY', 'Europe/Istanbul'],
  ['뉴욕', 'USD', 'America/New_York'],
  ['로스앤젤레스', 'USD', 'America/Los_Angeles'],
  ['샌프란시스코', 'USD', 'America/Los_Angeles'],
  ['시애틀', 'USD', 'America/Los_Angeles'],
  ['호놀룰루', 'USD', 'Pacific/Honolulu'],
  ['밴쿠버', 'CAD', 'America/Vancouver'],
  ['토론토', 'CAD', 'America/Toronto'],
  ['멕시코시티', 'MXN', 'America/Mexico_City'],
  ['상파울루', 'BRL', 'America/Sao_Paulo'],
  ['리마', 'PEN', 'America/Lima'],
  ['시드니', 'AUD', 'Australia/Sydney'],
  ['멜버른', 'AUD', 'Australia/Melbourne'],
  ['오클랜드', 'NZD', 'Pacific/Auckland'],
  ['두바이', 'AED', 'Asia/Dubai'],
  ['도하', 'QAR', 'Asia/Qatar'],
  ['리야드', 'SAR', 'Asia/Riyadh'],
  ['케이프타운', 'ZAR', 'Africa/Johannesburg'],
  ['카이로', 'EGP', 'Africa/Cairo'],
  ['나이로비', 'KES', 'Africa/Nairobi'],
  ['델리', 'INR', 'Asia/Kolkata'],
  ['뭄바이', 'INR', 'Asia/Kolkata'],
  ['카트만두', 'NPR', 'Asia/Kathmandu'],
  ['콜롬보', 'LKR', 'Asia/Colombo'],
  ['울란바토르', 'MNT', 'Asia/Ulaanbaatar'],
  ['알마티', 'KZT', 'Asia/Almaty'],
  ['타슈켄트', 'UZS', 'Asia/Tashkent'],
  ['모스크바', 'RUB', 'Europe/Moscow'],
  ['부다페스트', 'HUF', 'Europe/Budapest'],
  ['바르샤바', 'PLN', 'Europe/Warsaw'],
  ['스톡홀름', 'SEK', 'Europe/Stockholm'],
  ['오슬로', 'NOK', 'Europe/Oslo'],
  ['코펜하겐', 'DKK', 'Europe/Copenhagen'],
  ['암스테르담', 'EUR', 'Europe/Amsterdam'],
  ['리스본', 'EUR', 'Europe/Lisbon'],
  ['아테네', 'EUR', 'Europe/Athens'],
  ['자그레브', 'EUR', 'Europe/Zagreb'],
  ['부에노스아이레스', 'ARS', 'America/Argentina/Buenos_Aires'],
  ['산티아고', 'CLP', 'America/Santiago'],
  ['보고타', 'COP', 'America/Bogota'],
  ['파나마시티', 'PAB', 'America/Panama'],
  ['하바나', 'CUP', 'America/Havana'],
  ['레이캬비크', 'ISK', 'Atlantic/Reykjavik'],
  ['마데이라', 'EUR', 'Atlantic/Madeira'],
  ['괌', 'USD', 'Pacific/Guam'],
  ['사이판', 'USD', 'Pacific/Saipan'],
  ['파고파고', 'USD', 'Pacific/Pago_Pago'],
  ['포트빌라', 'VUV', 'Pacific/Efate'],
  ['수바', 'FJD', 'Pacific/Fiji'],
  ['타히티', 'XPF', 'Pacific/Tahiti'],
];

const TIMES = ['', '00:00', '05:30', '07:15', '09:00', '11:45', '13:00', '15:30', '18:20', '21:00', '23:59'];
const BAD_TIMES = ['9:00', '24:00', '25:10', '12:60', 'abc', '12:5', ' 09:00 ', '-1:00'];
const AMOUNTS = [1, 3, 7, 10, 99, 100, 1234, 5000, 12345, 33333, 77777, 100000, 123456, 333333, 555555, 1000000, 1234567, 10000000, 99999999, 2147483647];
const CURRENCIES = ['KRW', 'JPY', 'USD', 'THB', 'VND', 'PHP', 'EUR', 'GBP', 'TWD', 'SGD', 'AUD', 'IDR', 'HKD', 'CNY', 'CAD', 'CHF'];
const RATES = { KRW: 1, JPY: 9.4, USD: 1350, THB: 38, VND: 0.053, PHP: 23.5, EUR: 1460, GBP: 1710, TWD: 42, SGD: 1005, AUD: 890, IDR: 0.086, HKD: 173, CNY: 186, CAD: 980, CHF: 1690 };

/* ------------------------------------------------------------------ */
/* 축 정의                                                             */
/* ------------------------------------------------------------------ */
const AXES = [];
const axis = (meta) => {
  const b = makeAxisBuilder(meta.code);
  AXES.push({ ...meta, build: () => b, cases: b.cases });
};

/* A01 — 일정 기간·날짜 경계 ---------------------------------------- */
axis({
  code: 'A01',
  slug: 'schedule-dates',
  name: '일정 기간·날짜 경계·해 넘김',
  goal: '1~31일 기간 계산, 월말·윤년·해 넘김에서 일차 수와 종료일이 어긋나는 결함',
  formula: '시작일 300개(2025-01-01부터 4일 간격) × 기간 11종 = 3,300 + 경계일 40 × 기간 7종 = 280',
  risks: 'dayCount/addDays 가 로컬 시간대·서머타임에 흔들리는지, 역순/깨진 날짜 방어',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const durations = [1, 2, 3, 5, 7, 10, 14, 21, 28, 30, 31];
  range(300).forEach((i) => {
    const start = addDaysUTC('2025-01-01', i * 4);
    durations.forEach((days) => {
      const end = addDaysUTC(start, days - 1);
      b.push('date.range', { start, days, end }, `${start} + ${days}일`, [
        'dayCount(start,end) === days',
        'addDays(start,days-1) === end',
        '모든 일차 ISO 가 단조 증가',
        'formatRange/formatShort 비어 있지 않음',
      ]);
    });
  });
  const specials = [
    '2024-02-28', '2024-02-29', '2024-03-01', '2025-02-28', '2026-02-28', '2028-02-28', '2028-02-29',
    '2024-12-30', '2024-12-31', '2025-12-31', '2026-12-31', '2027-01-01', '2023-01-31', '2023-04-30',
    '2023-05-31', '2023-06-30', '2023-08-31', '2023-09-30', '2023-11-30', '2024-01-31',
    '2024-03-10', '2024-11-03', '2025-03-09', '2025-11-02', '2026-03-08', '2026-11-01',
    '2024-06-15', '2025-06-15', '2026-07-01', '2027-08-31', '2029-02-28', '2030-12-31',
    '2000-02-29', '1900-03-01', '2100-02-28', '2026-01-01', '2026-10-31', '2026-11-30',
    '2026-12-01', '2025-07-31',
  ];
  [1, 2, 28, 29, 30, 31, 60].forEach((days) => {
    specials.forEach((start) => {
      b.push('date.leap', { start, days, end: addDaysUTC(start, days - 1) }, `${start} + ${days}일(경계)`, [
        '종료일이 UTC 달력 계산과 일치',
        'dayCount === days',
        'monthDayLabel 유효',
      ]);
    });
  });
}

/* A02 — 타임라인 정렬·시간 배치 ----------------------------------- */
axis({
  code: 'A02',
  slug: 'timeline-order',
  name: '타임라인 정렬·시간 미정·시간 위치 삽입',
  goal: '드래그 순서·시간 미정 항목·시간 삽입에서 순서가 뒤집히거나 항목이 사라지는 결함',
  formula: '항목 2~15개(14종) × 시간 패턴 10 × 순서 패턴 8 = 1,120 + 시간 삽입 14세트×10×6 = 840(중복 제외 1,470)',
  risks: 'sort_order 우선 규칙과 시간 우선 규칙의 충돌, 9:00 같은 한 자리 시각, 23:59 경계',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const timePatterns = [
    (i) => TIMES[i % TIMES.length],
    () => '',
    (i) => (i % 2 ? '' : cyc(TIMES.slice(1), i)),
    (i) => cyc(['09:00', '09:00', '12:00', '12:00', ''], i),
    (i) => cyc(['23:59', '00:00', '12:00', ''], i),
    (i) => cyc(BAD_TIMES, i),
    (i) => cyc(['9:00', '10:00', '11:00', ''], i),
    (i) => cyc(['05:30', '05:30', '05:30', ''], i),
    (i) => cyc(['', '', '08:00', '07:00'], i),
    (i) => cyc(['13:00', '12:00', '11:00', '10:00'], i),
  ];
  const sortPatterns = [
    (i) => i + 1,
    (i, n) => n - i,
    () => 1,
    (i) => (i % 2 ? 2 : 1),
    (i) => (i % 3) + 1,
    (i) => 10 - (i % 10),
    (i) => (i < 3 ? i + 1 : 1),
    (i) => (i % 4 === 0 ? 99 : i),
  ];
  const nList = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  nList.forEach((n) => {
    timePatterns.forEach((tf, ti) => {
      sortPatterns.forEach((sf, si) => {
        const times = range(n).map((i) => tf(i, n));
        const sorts = range(n).map((i) => sf(i, n));
        b.push(
          'item.order',
          { n, times, sorts, pattern: `t${ti}s${si}` },
          `${n}개 정렬(시간 ${ti}·순서 ${si})`,
          ['(day, sort_order, 시간) 순서 보존', '시간 미정은 같은 순서 안에서 맨 뒤', '항목 수·id 보존, 입력 불변'],
        );
      });
    });
  });
  const existingSets = [
    ['09:00', '13:00'],
    ['09:00', '11:00', '13:00'],
    ['00:00', '23:59'],
    ['', '09:00'],
    ['09:00', ''],
    ['10:00', '10:00'],
    ['9:00', '12:00'],
    ['12:00', '12:30', '13:00'],
    ['08:00', '08:30', '09:00', '09:30'],
    ['', '', '10:00'],
    ['10:00', '', '11:00', ''],
    ['23:00', '23:30', '00:00'],
    ['nope', '09:00', ''],
  ];
  const movingTimes = ['', '00:00', '08:00', '09:00', '10:00', '12:15', '13:00', '23:59', '9:00', 'nope'];
  existingSets.forEach((set, si) => {
    movingTimes.forEach((mt, mi) => {
      range(6).forEach((pos) => {
        const items = set.map((time, i) => ({ id: `m${i}`, time }));
        const movingId = `m${pos % set.length}`;
        b.push(
          'time.place',
          { items, movingId, movingTime: mt },
          `시간 삽입 ${si}-${mi}-${pos}`,
          ['옮긴 항목이 시간 위치에 놓임', '나머지 순서 보존', '시간 미정이면 맨 뒤'],
        );
      });
    });
  });
}

/* A03 — 장소 검색 문맥·지역 칩 ------------------------------------ */
axis({
  code: 'A03',
  slug: 'place-search',
  name: '장소 검색 문맥·지역 칩·중복 판정',
  goal: '여행 도시·그날 동선 문맥이 뒤집히거나, 다른 나라 결과가 섞이고, 지역 칩이 엉뚱하게 붙는 결함',
  formula: '목적지 12 × 동선 6 × Day 3 × 앵커 6 = 1,296 + 주소 41 = 1,337',
  risks: '해외 도시에서 국내 좌표가 섞인 날, 800km 넘는 동선, 나라 코드 누락',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const dests = ['서울', '부산', '제주', '도쿄', '오사카', '방콕', '다낭', '파리', '뉴욕', '시드니', '오키나와', ''];
  const pinSets = [
    [],
    [{ lat: 37.5665, lng: 126.978 }],
    [{ lat: 35.1796, lng: 129.0756 }, { lat: 35.1587, lng: 129.1604 }],
    [{ lat: 34.6937, lng: 135.5023 }, { lat: 34.6687, lng: 135.5013 }],
    [{ lat: 34.6937, lng: 135.5023 }, { lat: 37.5665, lng: 126.978 }],
    [{ lat: 13.7563, lng: 100.5018 }],
  ];
  const anchors = [null, { label: '오사카', labelEn: 'Osaka', lat: 34.6937, lng: 135.5023 }, { label: '서울', labelEn: 'Seoul', lat: 37.5665, lng: 126.978 }, { label: '파리', labelEn: 'Paris', lat: 48.8566, lng: 2.3522 }, { label: '다낭', labelEn: 'Da Nang', lat: 16.0544, lng: 108.2022 }, { label: '뉴욕', labelEn: 'New York', lat: 40.7128, lng: -74.006 }];
  dests.forEach((destination) => {
    pinSets.forEach((dayItems) => {
      [1, 2, 5].forEach((dayNumber) => {
        anchors.forEach((anchor) => {
          b.push(
            'place.context',
            { destination, dayItems, dayNumber, anchor },
            `문맥 ${destination || '미정'}/${dayItems.length}곳/D${dayNumber}/${anchor ? anchor.label : '앵커없음'}`,
            ['scope 가 목적지·좌표와 일치', 'basis 가 day/destination/none 중 하나', 'hint 비어 있지 않음', 'countryCode 규칙'],
          );
        });
      });
    });
  });
  const addresses = [
    '서울 성동구 아차산로9길 8', '서울특별시 마포구 와우산로 21', '부산 해운대구 해운대해변로 264',
    '부산광역시 부산진구 중앙대로 672', '대구 수성구 동대구로 112', '인천 남동구 예술로 152',
    '광주 서구 상무중앙로 58', '대전 유성구 대학로 99', '울산 남구 삼산로 274', '세종 한누리대로 2130',
    '제주 제주시 연동 273-18', '제주 서귀포시 중문관광로 72', '경기 성남시 분당구 정자일로 95',
    '경기 수원시 팔달구 매산로 12', '강원 춘천시 중앙로 1', '충북 청주시 흥덕구 대농로 47',
    '전남 여수시 돌산읍 돌산로 359', '경남 창원시 성산구 중앙대로 151', '일본 오사카시 주오구 신사이바시 1-1',
    '일본 도쿄도 시부야구 도겐자카 2-2', '태국 방콕 수쿰빗 21', '베트남 다낭 하이쩌우',
    '프랑스 파리 1구 리볼리 99', '미국 뉴욕 브로드웨이 1535', '영국 런던 옥스퍼드 스트리트 221B',
    '호주 시드니 조지 스트리트 200', '중국 상하이 난징루 100', '대만 타이베이 시먼딩 10',
    '싱가포르 오차드 로드 391', '필리핀 세부 아얄라 몰', '인도네시아 발리 스미냑',
    '', '  ', ', ,', '서울', '중구', '성동구', '해운대구', '오사카', '도쿄', '12345',
  ];
  addresses.forEach((address) => {
    b.push('place.region', { address }, `지역 칩 "${address}"`, ['지역명 비어 있지 않음', '과도하게 길지 않음', '알려진 시/구 규칙 유지']);
  });
}

/* A04 — 지도 제공자·링크 ------------------------------------------ */
axis({
  code: 'A04',
  slug: 'maps',
  name: '지도 제공자·딥링크·국내/해외 판정',
  goal: '해외에서 카카오가 선택되거나, 이름·좌표가 빠진 길찾기 링크, 좌표 없는 장소에서 지도 링크가 깨지는 결함',
  formula: '지도 3앱 × 대상 19 = 57 + 길찾기 3×8 = 24 + 국경 판정 16점×8목적지 = 128 + 제공자 3×2 = 6 = 218',
  risks: '경도/위도 뒤바뀜, null 좌표, 이름의 특수문자·이모지, from 없는 길찾기',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const targets = [
    { lat: 34.6937, lng: 135.5023, name: '도톤보리', address: '일본 오사카' },
    { lat: 37.5665, lng: 126.978, name: '서울시청', address: '서울 중구' },
    { lat: 13.7563, lng: 100.5018, name: '짜뚜짝 시장', address: '방콕' },
    { lat: 35.6586, lng: 139.7454, name: '도쿄타워', address: '' },
    { lat: 0, lng: 0, name: '0,0', address: '' },
    { lat: -33.8688, lng: 151.2093, name: 'Sydney Opera House', address: 'Bennelong Point' },
    { lat: 51.5007, lng: -0.1246, name: 'Big Ben', address: 'Westminster' },
    { lat: null, lng: null, name: '좌표없음', address: '주소만 있는 곳' },
    { lat: 37.5, lng: null, name: '반쪽좌표', address: '' },
    { lat: 48.8566, lng: 2.3522, name: '에펠탑 & 루브르', address: '파리 7구' },
    { lat: 40.7128, lng: -74.006, name: 'Statue of Liberty 🗽', address: 'New York' },
    { lat: 34.6937, lng: 135.5023, name: '아주 긴 이름 '.repeat(8).trim(), address: '오사카' },
    { lat: 22.5431, lng: 114.0579, name: '선전', address: '중국 광둥성' },
    { lat: 43.0618, lng: 141.3545, name: '삿포로역', address: '홋카이도' },
    { lat: -8.4095, lng: 115.1889, name: '발리', address: '인도네시아' },
    { lat: 25.033, lng: 121.5654, name: '타이베이 101', address: '타이베이' },
    { lat: 1.3521, lng: 103.8198, name: '마리나베이', address: '싱가포르' },
    { lat: 10.8231, lng: 106.6297, name: '호치민', address: '베트남' },
    { lat: 19.076, lng: 72.8777, name: '뭄바이', address: '인도' },
    { lat: -1.2921, lng: 36.8219, name: '나이로비', address: '케냐' },
  ];
  const apps = ['naver', 'kakao', 'google'];
  apps.forEach((app) => {
    targets.forEach((t) => {
      b.push('map.link', { app, target: t, kind: 'pin' }, `${app} 링크 ${t.name}`, [
        '앱 도메인과 일치', '좌표 있는 경우 위경도 포함', 'null/undefined 문자열 없음', '이름·주소 인코딩',
      ]);
    });
  });
  apps.forEach((app) => {
    targets.slice(0, 8).forEach((to, i) => {
      const from = targets[(i + 3) % 8];
      b.push('map.link', { app, target: to, from, kind: 'directions' }, `${app} 길찾기 ${from.name}→${to.name}`, [
        '출발·도착 모두 포함', '좌표 없으면 주소로 대체', 'https',
      ]);
    });
  });
  const points = [
    { lat: 37.5665, lng: 126.978 }, { lat: 33.4996, lng: 126.5312 }, { lat: 35.1796, lng: 129.0756 },
    { lat: 33.0, lng: 124.5 }, { lat: 38.7, lng: 131.9 }, { lat: 38.71, lng: 127.0 }, { lat: 32.99, lng: 126.5 },
    { lat: 34.6937, lng: 135.5023 }, { lat: 43.0618, lng: 141.3545 }, { lat: 25.033, lng: 121.5654 },
    { lat: 40.7128, lng: -74.006 }, { lat: 0, lng: 0 }, { lat: -90, lng: 0 }, { lat: 90, lng: 0 },
    { lat: 37.5, lng: 127 }, { lat: 39.0, lng: 125.0 },
  ];
  ['서울', '부산', '오사카', '도쿄', '뉴욕', '방콕', '시드니', ''].forEach((destination) => {
    points.forEach((p, i) => {
      b.push('map.scope', { destination, point: p, extra: points[(i + 5) % points.length] }, `국경 판정 ${destination || '미정'} ${p.lat},${p.lng}`, [
        'isKoreaPoint 경계값 규칙', 'dayMapOverseas 가 점·목적지로 일관', 'anyOverseas 혼합 판정',
      ]);
    });
  });
  ['basic', 'google', 'kakao'].forEach((choice) => {
    [true, false].forEach((overseas) => {
      b.push('map.provider', { choice, overseas }, `지도 선택 ${choice}/${overseas ? '해외' : '국내'}`, ['키 없으면 basic 으로 폴백', '해외에서 카카오 비활성']);
    });
  });
}

/* A05 — 정산·다통화·CSV (최대 축) --------------------------------- */
axis({
  code: 'A05',
  slug: 'settlement',
  name: '정산·다통화·송금·CSV 리포트',
  goal: '추방·차등분담·소수 외화·0원·1원 배분에서 잔액 합이 0이 아니거나 이체 합이 부채와 어긋나는 결함',
  formula: '균등 15인×금액20×패턴6=1,800 + 차등 6인×8총액×9분포=432 + 추방 8×6모드×6금액=288 + 혼합통화 5인×8×4=160 + CSV 20제목×6통화×4인원=480 + 환율입력 8통화×40=320 + 통화사전 80 + 시드 3,200 = 6,711(중복 제외)',
  risks: '결제자 추방 뒤 잔액 합≠0, exact 합계 보정, 1원 배분, CSV 수식 인젝션, NaN',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const patterns = ['all', 'half', 'one', 'all_but_first', 'dup_ids', 'single_payer'];
  range(15).forEach((ni) => {
    const n = ni + 1;
    AMOUNTS.forEach((amount) => {
      patterns.forEach((pattern) => {
        const ids = range(n).map((i) => `m${i}`);
        let participants = ids;
        if (pattern === 'half') participants = ids.filter((_, i) => i % 2 === 0);
        if (pattern === 'one') participants = [ids[0]];
        if (pattern === 'all_but_first') participants = ids.slice(1);
        if (pattern === 'dup_ids') participants = [...ids, ...ids.slice(0, 2)];
        if (pattern === 'single_payer') participants = ids;
        b.push(
          'settle.equal',
          { n, amount, participants, payerIndex: pattern === 'single_payer' ? 0 : ni % n, count: pattern === 'single_payer' ? 1 : 1 + (ni % 3) },
          `${n}인 ${amount}원 ${pattern}`,
          ['낸 돈 합 = 총액', '부담 합 = 총액', '잔액 합 = 0', '이체 합 = 받을 돈 합', '이체 횟수 ≤ n-1', '정수 금액'],
        );
      });
    });
  });
  const totals = [1000, 3333, 12345, 33333, 100000, 333333, 1000001, 9999999];
  range(6).forEach((ni) => {
    const n = ni + 3;
    const ids = range(n).map((i) => `m${i}`);
    totals.forEach((total) => {
      [0, 1, 5, -3, 30, 0.5, 12, 100].forEach((delta, di) => {
        const base = Math.floor(total / n);
        const exact = Object.fromEntries(ids.map((id, i) => [id, i === 0 ? base + (total - base * n) + delta : base]));
        b.push(
          'settle.exact',
          { n, total, exact, payerIndex: di % n },
          `차등 ${n}인 ${total}원 Δ${delta}`,
          ['부담 합 = 총액(보정)', '잔액 합 = 0', '이체 합 = 부채 합'],
        );
        if (di < 2) {
          const partial = { [ids[0]]: total };
          b.push('settle.exact', { n, total, exact: partial, payerIndex: 1 }, `단독부담 ${n}인 ${total}원`, ['한 명 부담 합 = 총액', '잔액 합 = 0']);
        }
      });
    });
  });
  range(8).forEach((ni) => {
    const n = ni + 3;
    const ids = range(n).map((i) => `m${i}`);
    ['payer_out', 'participant_out', 'exact_out', 'all_out', 'dup_and_out', 'payer_and_exact_out'].forEach((mode) => {
      [777, 5000, 12345, 33333, 100000, 1000001].forEach((amount) => {
        b.push('settle.removed', { n, mode, amount, ids }, `추방 ${mode} ${n}인 ${amount}원`, [
          '잔액 합 = 0', '이체 합 = 부채 합', 'NaN 없음', '총액 보존',
        ]);
      });
    });
  });
  // 다통화 혼합 정산
  const mixes = [
    [['JPY', 10000], ['KRW', 33333]],
    [['JPY', 10000], ['USD', 12.34], ['KRW', 33333]],
    [['VND', 500000], ['JPY', 980], ['KRW', 12000]],
    [['THB', 1250.5], ['PHP', 3000], ['EUR', 45.9]],
    [['USD', 0.01], ['JPY', 1], ['KRW', 1]],
    [['IDR', 1500000], ['SGD', 18.4]],
    [['TWD', 600], ['HKD', 88], ['CNY', 120], ['CAD', 33.3]],
    [['GBP', 9.99], ['CHF', 12.5], ['AUD', 41], ['KRW', 7]],
  ];
  range(5).forEach((ni) => {
    const n = ni + 2;
    mixes.forEach((mix) => {
      [0, 1, 3, 7].forEach((seed) => {
        b.push('settle.currency', { n, mix, seed }, `${n}인 혼합 ${mix.map((m) => m[0]).join('+')}#${seed}`, [
          '통화별 현지 합계 일치', '원화 합계 = Σ 현지×환율', '잔액 합 = 0', '리포트 currencies 정렬',
        ]);
      });
    });
  });
  const riskyTitles = ['=HYPERLINK("http://x")', '+1+2', '-5', '@SUM(A1)', '제목, 쉼표', '따옴표"있는"제목', '줄바꿈\n제목', '이모지 🍜 제목', '  앞뒤 공백  ', '<script>x</script>', '한글 제목', '', "'=이미인용", '\t탭', '=1', '//주석', '100%', 'null', 'undefined', 'a' .repeat(200), '🇯🇵 일본'];
  riskyTitles.forEach((title, ti) => {
    ['KRW', 'JPY', 'USD', 'VND', 'THB', 'EUR'].forEach((currency) => {
      [2, 3, 5, 8].forEach((n) => {
        b.push('report.csv', { title, currency, n, amount: AMOUNTS[ti % AMOUNTS.length] }, `CSV "${title.slice(0, 12)}" ${currency} ${n}인`, [
          'CSV 행 수 = 지출+헤더', 'BOM', '수식 인젝션 방어', '따옴표 이중화',
        ]);
      });
    });
  });
  const fxInputs = ['1000', '1,000', ' 1 000 ', '₩5,000', '¥12,345', '0.5', '.5', '5.', '1..2', '1.2.3', '..', '.', '', 'abc', '-5', '-0', '0', '000123', '0123.40', '1234567890123456', '999999999999999', '0.00001', '０１２３', '1e5', '+7', '12,34,56', '$1,234.56', '€99,99', '١٢٣', '12.345678', '5\t6', '1 2 3', '3,000원', '３，０００', '000', '00.10', '1,000,000.9999', '9'.repeat(20), '1.99995', '  7  ', '－3'];
  range(8).forEach((ci) => {
    const currency = CURRENCIES[ci];
    fxInputs.forEach((raw) => {
      b.push('fx.quick', { raw, currency, rate: RATES[currency] }, `환율입력 "${raw}" ${currency}`, [
        '정리 결과가 숫자·소수 4자리 규칙', '0 이하·한도 초과 거부', '원화↔현지 왕복 오차 ≤ 통화 단위',
      ]);
    });
  });
  DESTINATIONS.slice(0, 40).forEach(([dest, currency]) => {
    b.push('currency.map', { destination: dest, expect: currency }, `통화 ${dest}`, ['통화 코드 일치', '환율 > 0']);
  });
  DESTINATIONS.slice(40).forEach(([dest, currency]) => {
    b.push('currency.map', { destination: dest, expect: currency }, `통화 ${dest}`, ['통화 코드 일치', '환율 > 0']);
  });
  // 결정적 시드 조합 — 사람 수·금액·분담모드를 무작위로 섞은 잔액 불변식
  range(3200).forEach((seed) => {
    const r = rng(seed + 1);
    const n = 1 + Math.floor(r() * 15);
    const amount = Math.floor(r() * 1_000_000) + 1;
    const mode = ['equal', 'exact', 'removed', 'zero', 'decimal'][seed % 5];
    b.push('settle.seed', { seed, n, amount, mode }, `시드 ${seed} ${n}인 ${amount}원 ${mode}`, [
      '잔액 합 = 0', '낸 돈 합 = 부담 합', '이체 ≤ n-1', '금액 정수',
    ]);
  });
}

/* A06 — 공유 링크·투표·요약 --------------------------------------- */
axis({
  code: 'A06',
  slug: 'share-poll',
  name: '공유 링크·투표 집계·카톡 요약 마스킹',
  goal: '공유 링크 길이 초과·민감정보 노출, 재투표/마감/복수 선택 집계 오류, 요약에서 PNR·비밀번호 노출',
  formula: '공유 11×4×8×3 = 1,056 + 투표 5×2×4×8×2 = 640 + 요약 20문구×2언어×3한도×2 = 240 + 공지 6×4 + 명단 4 = 1,962(중복 제외)',
  risks: '압축 실패 시 길이, 좌표·메모 제거 단계, 추방자 표 집계, 단일 선택 2개',
  layer: '단위(공유) + 실서버(투표 RPC)',
});
{
  const b = AXES[AXES.length - 1].build();
  [1, 2, 3, 4, 5, 6, 10, 20, 30, 40, 50].forEach((count) => {
    [0, 40, 300, 2000].forEach((memoLen) => {
      ['plain', 'pnr', 'emoji', 'quotes', 'checklist', 'flights', 'pinned', 'longaddr'].forEach((extra) => {
        [1, 2, 5].forEach((daySpread) => {
          b.push('share.encode', { count, memoLen, extra, daySpread }, `공유 ${count}곳 메모${memoLen} ${extra} D${daySpread}`, [
            '링크 ≤ 1,800자', '왕복 복원 제목·장소 수 보존', 'PNR·비밀번호 미포함', '이모지 보존',
          ]);
        });
      });
    });
  });
  [2, 3, 4, 5, 6].forEach((optionCount) => {
    [true, false].forEach((multi) => {
      [1, 3, 5, 15].forEach((voterCount) => {
        ['fresh', 'revote', 'closed', 'invalid', 'dup_voter', 'multi_pick', 'tie', 'kick_voter'].forEach((seq) => {
          [1, 2].forEach((round) => {
            b.push('poll.vote', { optionCount, multi, voterCount, seq, round }, `투표 ${optionCount}지 ${multi ? '복수' : '단일'} ${voterCount}명 ${seq}`, [
              '사람당 표 1개', '득표 합 = 표 기록 수', '마감 뒤 불변', '없는 선택지 무시',
            ]);
          });
        });
      });
    });
  });
  const secretTexts = [
    '예약번호 ABC123', 'PNR: K7X9Q2', '예약 번호는 ABCD12 입니다', '숙소 비밀번호 1234#', '와이파이 비번: moaplan2026',
    'WiFi password: sunset99', '도어락 password 5588', '계좌 110-123-456789', '카드 1234-5678-9012-3456',
    '전화 010-3099-3886', '비밀번호', 'password', 'pin 0000', 'code: 8899', '열쇠 key 12-34',
    '그냥 메모입니다', '', '비번은 따로 알려줄게', '체크인 15시', '수하물 23kg',
  ];
  ['ko', 'en'].forEach((lang) => {
    secretTexts.forEach((text) => {
      [10, 40, 80].forEach((limit) => {
        [true, false].forEach((withFlights) => {
          b.push('summary.mask', { text, lang, limit, withFlights }, `요약 마스킹 ${lang} "${text.slice(0, 10)}" ${limit}`, [
            '민감 값 마스킹', '나머지 문장 보존', '길이 제한 준수', 'PNR 미노출',
          ]);
        });
      });
    });
  });
  [2, 3, 5, 8, 15, 20].forEach((n) => {
    [0, 1, Math.floor(n / 2), n].forEach((checkedCount) => {
      b.push('group.notice', { n, checkedCount, nullUsers: n % 3 }, `공지 체크 ${n}명 중 ${checkedCount}명`, [
        'done+missing = userId 있는 인원', 'done = 체크 수', 'null userId 제외',
      ]);
    });
  });
  [3, 7, 10, 100].forEach((count) => {
    b.push('group.roster', { count, tags: count % 2 === 0 }, `명단 ${count}명`, ['참여자 수 표기', '상태 집계 합 = 인원']);
  });
}

/* A07 — 백업·오프라인 팩 ------------------------------------------ */
axis({
  code: 'A07',
  slug: 'backup-offline',
  name: '백업 검사·복원·오프라인 팩',
  goal: '손상 백업이 통과해 화면이 죽거나, 복원이 기존 데이터를 잃고, 오프라인 팩이 빈 화면이 되는 결함',
  formula: '백업 8기준×40변형 = 320 + 팩 7일×6밀도×2좌표×3항공×3메모 = 756 + 서명 100 = 1,176',
  risks: 'members:[null], 지출 참여자 누락, 문자열 금액, 구버전 키, 35일차 제외',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const bases = ['v2314', 'v1keys', 'poll_single', 'noItems', 'extraKeys', 'emptyLists', 'template', 'unicode'];
  const mutations = [
    'valid', 'members_null', 'members_null_elem', 'member_no_id', 'member_no_name', 'expense_no_participants',
    'expense_string_amount', 'expense_nan_amount', 'expense_negative', 'expense_null_participant', 'expense_string_participant',
    'expense_no_payer', 'expense_bad_exact', 'expense_exact_string', 'checklist_null_elem', 'flights_null_elem',
    'polls_null_elem', 'poll_ballots_null', 'items_null_elem', 'item_bad_day', 'plans_not_array', 'plan_no_id',
    'plan_bad_dates', 'plan_empty_title', 'notice_null', 'stash_null_elem', 'boards_primitive', 'templates_bad',
    'deep_nested', 'huge_members', 'emoji_titles', 'xss_title', 'dup_ids', 'only_session', 'no_moaplan_keys',
    'session_not_object', 'state_not_json', 'empty_object', 'array_root', 'null_root',
  ];
  bases.forEach((base) => {
    mutations.forEach((mutation) => {
      b.push('backup.validate', { base, mutation }, `백업 ${base}/${mutation}`, ['손상 원소 거부', '정상·구버전 통과', '거부 시 entries 0']);
    });
  });
  [1, 2, 3, 7, 14, 30, 31].forEach((days) => {
    [0, 1, 2, 5, 8, 12].forEach((perDay) => {
      [true, false].forEach((coords) => {
        [0, 1, 2].forEach((flights) => {
          [0, 30, 120].forEach((memoLen) => {
            b.push('pack.build', { days, perDay, coords, flights, memoLen }, `팩 ${days}일 ×${perDay} ${coords ? '좌표' : '주소만'} 항공${flights}`, [
              '일차 수 = dayCount', '정류장 순서·번호', '좌표 없으면 nextKm null', 'HTML 에 undefined 없음', '제목 포함',
            ]);
          });
        });
      });
    });
  });
  range(100).forEach((seed) => {
    b.push('pack.signature', { seed, variant: seed % 4 }, `팩 서명 ${seed}`, ['같은 내용 = 같은 서명', '항목 변경 시 서명 변경']);
  });
}

/* A08 — 다국어·입력 경계·연타 ------------------------------------ */
axis({
  code: 'A08',
  slug: 'i18n-input',
  name: '다국어 문구·입력 경계·연타 잠금',
  goal: 'EN 화면의 한국어 잔재·빠진 문구, 초장문·특수문자에서 깨지는 표기, 연타로 두 번 저장되는 결함',
  formula: 'i18n 사전 키 246 × ko/en = 492 + 기사님 8언어×11 = 88 + 슬러그 30제목×3 = 90 + 연타 5×4×3 = 60 + 입력 경계 29 = 759',
  risks: 'EN 값에 한글, placeholder 불일치, 이모지뿐 제목 슬러그, 잠금이 실패 뒤 안 풀림',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const i18nSrc = readFileSync(path.join(ROOT, 'src/lib/i18n.ts'), 'utf8');
  const block = i18nSrc.slice(i18nSrc.indexOf('const MESSAGES'), i18nSrc.indexOf('/** 사전에서 현재 언어 문구를 꺼낸다'));
  const keys = [...block.matchAll(/^\s*'([^']+)':\s*\{/gm)].map((m) => m[1]);
  keys.forEach((key) => {
    ['ko', 'en'].forEach((lang) => {
      b.push('i18n.key', { key, lang }, `문구 ${key} (${lang})`, ['키 존재', '빈 값 아님', 'EN 에 한글 없음', 'placeholder 일치']);
    });
  });
  ['ko', 'en', 'ja', 'zh-TW', 'zh-CN', 'vi', 'th', 'id'].forEach((lang) => {
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((idx) => {
      b.push('i18n.driver', { lang, idx }, `기사님 문구 ${lang}#${idx}`, ['해당 언어 문구 존재', '빈 값 없음', '한국어 폴백 아님']);
    });
  });
  const titles = ['오사카 2박 3일', '🍜', '🇯🇵일본여행', '   ', '', '도쿄/오사카/교토', 'a b c', '아주 긴 제목 '.repeat(10), '제목!@#$%^&*()', '한글English혼합', '東京여행', '2026-12-10 여행', '  앞 공백', '뒤 공백  ', '---', '...', '제목_언더_스코어', 'Emoji 🗼 Tower', 'ß ü ö', 'İstanbul', '０１２', '한글', 'a', 'ㅋㅋㅋ', '이모지🍜🍣', 'TAP	TAB', '줄\n바꿈', '#해시태그', '?물음표'];
  titles.forEach((title) => {
    ['board', 'plan', 'x'].forEach((fallback) => {
      b.push('slug.gen', { title, fallback }, `슬러그 "${title.slice(0, 10)}" ${fallback}`, ['ASCII 전용', '길이 1~64', '공백 없음', '같은 입력 같은 결과']);
    });
  });
  [1, 2, 3, 5, 10].forEach((calls) => {
    ['single', 'keyed', 'fail_then_retry', 'two_keys'].forEach((mode) => {
      [0, 10, 50].forEach((delay) => {
        b.push('submit.lock', { calls, mode, delay }, `연타 ${mode} ${calls}회 ${delay}ms`, ['동시 호출 1회만 실행', '실패 뒤 재시도 가능', '키별 독립']);
      });
    });
  });
  const inputCases = [
    ['clampTime', '09:00'], ['clampTime', '9:00'], ['clampTime', '24:00'], ['clampTime', '23:59'], ['clampTime', 'abc'], ['clampTime', ''],
    ['addMinutes', '23:50', 20], ['addMinutes', '00:00', 0], ['addMinutes', '23:59', 1], ['addMinutes', '12:00', 720], ['addMinutes', '00:10', -20], ['addMinutes', '09:00', 1440], ['addMinutes', '12:00', -1],
    ['clipText', 'a'.repeat(500), 40], ['clipText', '🇯🇵'.repeat(50), 10], ['clipText', '', 5], ['clipText', '가나다라마', 3],
    ['wonCompact', 1234567], ['wonCompact', 999], ['wonCompact', 1000000000000], ['wonCompact', 10000], ['wonCompact', 0], ['wonCompact', -5000], ['wonCompact', 999999999],
  ];
  inputCases.forEach((c, i) => {
    b.push('input.edge', { op: c[0], args: c.slice(1), i }, `입력 경계 ${c[0]} ${JSON.stringify(c[1])}`, ['형식 유지', '음수·자정 경계', '이모지 절단 안전']);
  });
}

/* A09 — 항공편·시차·공항 ----------------------------------------- */
axis({
  code: 'A09',
  slug: 'flights-timezones',
  name: '항공편 시각·시차·날짜 넘김',
  goal: 'UTC+9→UTC-8 계산, 자정 넘김(+1일), 도착 전 일정 경고, 공항 코드 해석 오류',
  formula: '항공 경고 2편×12도착시각×3일차×8후보 = 576 + 시차 20시간대×14시각 = 280 + 공항 96 + 노선 8 = 960',
  risks: '귀국편 기준일, 기간 밖 도착, 같은 날 여러 편, 오전/오후 혼동',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  ['출국편', '귀국편'].forEach((leg) => {
    ['00:05', '04:20', '06:30', '08:15', '10:50', '12:00', '14:30', '15:40', '18:00', '19:45', '21:15', '23:50'].forEach((arrTime) => {
      [1, 2, 3].forEach((dayIndex) => {
        ['08:00', '09:00', '10:30', '11:00', '12:00', '13:00', '16:00', '19:00'].forEach((candidate) => {
          b.push('flight.timing', { leg, arrTime, dayIndex, candidate }, `${leg} ${arrTime} 도착 D${dayIndex} 후보 ${candidate}`, [
            '도착 전 시간이면 arr 경고', '출발 이후면 dep 경고', '경고 문구 언어별 존재',
          ]);
        });
      });
    });
  });
  const tzs = ['Asia/Seoul', 'Asia/Tokyo', 'Asia/Bangkok', 'Asia/Ho_Chi_Minh', 'Asia/Manila', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dubai', 'Europe/London', 'Europe/Paris', 'Europe/Istanbul', 'America/New_York', 'America/Los_Angeles', 'America/Sao_Paulo', 'Pacific/Honolulu', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Chatham', 'UTC', 'Asia/Nowhere'];
  const instants = ['2026-02-15T00:00:00Z', '2026-04-15T00:00:00Z', '2026-05-15T00:00:00Z', '2026-08-15T00:00:00Z', '2026-01-15T00:00:00Z', '2026-03-08T10:00:00Z', '2026-03-29T01:30:00Z', '2026-06-15T12:00:00Z', '2026-09-06T12:00:00Z', '2026-10-25T01:30:00Z', '2026-11-01T06:30:00Z', '2026-12-31T15:00:00Z', '2027-02-28T23:59:00Z', '2026-07-01T00:00:00Z'];
  tzs.forEach((tz) => {
    instants.forEach((instant) => {
      b.push('tz.offset', { tz, instant }, `시차 ${tz} ${instant.slice(0, 10)}`, ['유효 시간대 판정', 'UTC 표기 형식', 'KST 대비 차이 = −(tz offset)', '현지 날짜 ISO']);
    });
  });
  const codes = ['ICN', 'GMP', 'PUS', 'CJU', 'TAE', 'NRT', 'HND', 'KIX', 'ITM', 'FUK', 'CTS', 'OKA', 'BKK', 'CNX', 'HKT', 'DAD', 'HAN', 'SGN', 'CXR', 'CEB', 'MNL', 'KLO', 'DPS', 'SIN', 'KUL', 'TPE', 'HKG', 'PVG', 'PEK', 'CAN', 'CDG', 'ORY', 'FCO', 'BCN', 'LHR', 'LGW', 'ZRH', 'IST', 'JFK', 'EWR', 'LAX', 'SFO', 'SEA', 'HNL', 'YVR', 'YYZ', 'MEX', 'GRU', 'LIM', 'SYD', 'MEL', 'AKL', 'DXB', 'DOH', 'RUH', 'CPT', 'CAI', 'NBO', 'DEL', 'BOM', 'KTM', 'CMB', 'UBN', 'ALA', 'TAS', 'SVO', 'BUD', 'WAW', 'ARN', 'OSL', 'CPH', 'AMS', 'LIS', 'ATH', 'ZAG', 'EZE', 'SCL', 'BOG', 'PTY', 'HAV', 'KEF', 'FNC', 'GUM', 'SPN', 'PPG', 'VLI', 'SUV', 'PPT', 'ZZZ', 'AAA', 'icn', 'Incheon', '인천', '나리타', '간사이', '수완나품', '돈므앙', '창이', ''];
  codes.forEach((code) => {
    b.push('airport.lookup', { code }, `공항 ${code || '(빈값)'}`, ['알려진 코드 해석', '없는 코드 null', '좌표·시간대 유효']);
  });
  ['ICN NRT', '인천 나리타', 'KIX ICN', 'ICN ICN', 'GMP ICN', 'HND ICN', 'ICN ZZZ', 'ZZZ AAA'].forEach((pair) => {
    const [from, to] = pair.split(' ');
    b.push('airport.route', { from, to }, `노선 ${pair}`, ['국내/한국/해외 구분', '같은 공항 감지', '모르는 공항 감지']);
  });
}

/* A10 — 실서버 RLS·RPC·레이트리밋 (대표 실행) -------------------- */
axis({
  code: 'A10',
  slug: 'live-server',
  name: '실서버 RLS·RPC·데이터 정합·레이트리밋',
  goal: '참여자 아닌 사람의 읽기/쓰기, 추방 뒤 권한 잔존, 투표 집계·추방 연쇄, 익명 가입 한도 — 실서버에서만 드러나는 결함',
  formula: 'RLS 20동작×7행위자×5대상 = 700 + RPC 8시퀀스×6인원×3변형 = 144 + 한도 8종×5횟수×4변형 = 160 = 1,004 (회차 대표 실행)',
  risks: 'RLS 우회, RPC 인자 검증, 추방자 표/지출, 429 한도, 삭제 계정 잔재',
  layer: '실서버(Supabase) — 회차 대표 실행 + 나머지는 단위/모의로 대체',
});
{
  const b = AXES[AXES.length - 1].build();
  const ops = ['select_plan', 'insert_item', 'update_item', 'delete_item', 'insert_expense', 'select_members', 'cast_vote', 'remove_member', 'leave_plan', 'set_settled', 'delete_account', 'join_by_link', 'update_plan', 'insert_notice', 'insert_check', 'select_items', 'insert_comment', 'delete_comment', 'seed_starter', 'copy_plan'];
  const actors = ['owner', 'member', 'guide', 'stranger', 'kicked', 'guest', 'anon'];
  const targets = ['own_plan', 'shared_plan', 'private_plan', 'preview_plan', 'deleted_plan'];
  ops.forEach((op) => {
    actors.forEach((actor) => {
      targets.forEach((target) => {
        b.push('live.rls', { op, actor, target }, `RLS ${actor} ${op} ${target}`, ['권한 없는 쓰기 거부', '참여자 읽기 허용', '미리보기 민감정보 제외']);
      });
    });
  });
  const rpcSeqs = ['create→invite→join→vote→settle', 'create→kick(payer)→report', 'create→leave(owner)', 'create→vote→kick(voter)→vote', 'create→settle→edit_expense→settle', 'create→copy→fresh_polls', 'guest→delete→relogin', 'create→31days→offline_pack'];
  rpcSeqs.forEach((seq) => {
    [1, 2, 3, 5, 8, 15].forEach((n) => {
      [0, 1, 2].forEach((variant) => {
        b.push('live.rpc', { seq, n, variant }, `RPC ${seq} ${n}인 #${variant}`, ['RPC 가 같은 쓰기에서 집계 갱신', '추방 뒤 지출·표 정합', '거부 사유 명확']);
      });
    });
  });
  ['anon_15', 'anon_16', 'same_ip_burst', 'edge_search', 'edge_resolve', 'edge_flights', 'pdf_export', 'csv_export'].forEach((kind) => {
    [1, 5, 10, 20, 40].forEach((count) => {
      [0, 1, 2, 3].forEach((variant) => {
        b.push('live.limit', { kind, count, variant }, `한도 ${kind} ${count}회 #${variant}`, ['한도 초과 429', '정상 범위 통과', '한도 뒤 복구']);
      });
    });
  });
}

/* A11 — 요금·여행 패스·게이팅 ------------------------------------ */
axis({
  code: 'A11',
  slug: 'pro-pass',
  name: '여행 패스·체험·복원·게이팅',
  goal: '만료·복원에서 권한이 새거나, 기기 시계·서버 값이 어긋나 패스가 사라지는 결함',
  formula: '패스 2×45×3 = 270 + 복원 8형식×4종류×3 = 96 + 만료 5기능×6시점×2 = 60 = 426',
  risks: '과거 종료일 복원, 기기 값이 더 길 때 덮어쓰기, 만료 직후 오프라인 팩',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  ['pass', 'trial'].forEach((kind) => {
    range(45).forEach((d) => {
      [null, 'pass', 'trial'].forEach((local) => {
        const offset = d - 12;
        b.push('pro.pass', { kind, offset, local }, `패스 ${kind} D${offset >= 0 ? '+' : ''}${offset} 로컬${local ?? '없음'}`, [
          '미래 종료일만 복원', '더 긴 로컬 권한 유지', '만료면 pro=false',
        ]);
      });
    });
  });
  ['2026-12-10T00:00:00Z', '2025-01-01T00:00:00Z', '2030-01-01T00:00:00Z', '', 'abc', '2026-13-45T00:00:00Z', '2026-12-10', '2026-12-10T00:00:00+09:00'].forEach((untilISO) => {
    [null, 'pass', 'trial', 'bogus'].forEach((kind) => {
      [0, 1, 2].forEach((pre) => {
        b.push('pro.restore', { untilISO, kind, pre }, `복원 ${untilISO || '빈값'} ${kind} #${pre}`, ['형식 오류 거부', '과거 거부', '미래 통과']);
      });
    });
  });
  ['offline_pack', 'photobook', 'album_pdf', 'unlimited', 'ai_course'].forEach((feature) => {
    [0, 1, 7, 30, 31, -1].forEach((daysLeft) => {
      [0, 1].forEach((variant) => {
        b.push('pro.gate', { feature, daysLeft, variant }, `게이팅 ${feature} D${daysLeft} #${variant}`, ['무료 잠금 없음(체험)', '만료 뒤 게이팅 일관']);
      });
    });
  });
}

/* A12 — 도시·환율·날씨·탐색 -------------------------------------- */
axis({
  code: 'A12',
  slug: 'city-weather-explore',
  name: '도시 사전·날씨 준비물·탐색 코스 사본',
  goal: '사전에 없는 도시의 시간대·통화 누락, 날씨 준비물 중복, 탐색 코스 사본의 언어·좌표 손실',
  formula: '도시 68 + 준비물 10날씨×4기존×6일수 = 240 + 최근접 도시 20점×3 = 60 + 요약 6일×4밀도×2언어×2 = 96 = 464',
  risks: '한글 검색이 안 되는 도시, 눈/비 판정, 기존 항목과 중복, EN 사본',
  layer: '단위',
});
{
  const b = AXES[AXES.length - 1].build();
  const queries = ['오사카', '도쿄', '大阪', 'Osaka', '방콕', '다낭', '나팔링', '보홀', '세부', '발리', '파리', '런던', '뉴욕', '시드니', '오클랜드', '두바이', '이스탄불', '프라하', '부다페스트', '리스본', '산토리니', '마데이라', '레이캬비크', '몰디브', '하와이', '괌', '사이판', '칸쿤', '쿠스코', '리우데자네이루', '케이프타운', '마라케시', '예루살렘', '테헤란', '타슈켄트', '울란바토르', '하노이', '호치민', '나트랑', '푸꾸옥', '치앙마이', '푸켓', '코사무이', '싱가포르', '쿠알라룸푸르', '자카르타', '타이베이', '가오슝', '홍콩', '마카오', '상하이', '베이징', '시안', '청두', '서울', '부산', '제주', '강릉', '여수', '전주', '경주', '춘천', '속초', '포항', '', 'zzzz', '서울역', '공항', '123', 'ㅁㄴㅇ'];
  queries.forEach((query) => {
    b.push('city.search', { query }, `도시 검색 "${query}"`, ['사전/실시간 결과', '시간대·통화 유효', '빈 검색어 처리']);
  });
  const weathers = [
    { tMin: -5, tMax: 3, precip: 0, code: 0 }, { tMin: 2, tMax: 9, precip: 10, code: 3 }, { tMin: 8, tMax: 15, precip: 45, code: 61 },
    { tMin: 12, tMax: 22, precip: 0, code: 1 }, { tMin: 20, tMax: 27, precip: 80, code: 63 }, { tMin: 25, tMax: 33, precip: 0, code: 0 },
    { tMin: -10, tMax: 0, precip: 70, code: 71 }, { tMin: 5, tMax: 12, precip: 39, code: 80 }, { tMin: 18, tMax: 25, precip: 40, code: 2 },
    { tMin: 30, tMax: 38, precip: 5, code: 0 },
  ];
  weathers.forEach((weather) => {
    ['none', 'umbrella', 'both', 'other'].forEach((existingMode) => {
      [1, 2, 3, 5, 7, 14].forEach((days) => {
        b.push('packing', { weather, existingMode, days }, `준비물 ${weather.tMin}~${weather.tMax} 비${weather.precip}% ${existingMode}`, ['비/눈 40% 기준', '추위 8도·더위 26도 기준', '이미 담은 항목 제외']);
      });
    });
  });
  const coords = [
    { lat: 34.6937, lng: 135.5023 }, { lat: 37.5665, lng: 126.978 }, { lat: 13.7563, lng: 100.5018 },
    { lat: 10.3157, lng: 123.8854 }, { lat: 9.8349, lng: 118.7384 }, { lat: -8.65, lng: 115.2167 },
    { lat: 48.8566, lng: 2.3522 }, { lat: 51.5074, lng: -0.1278 }, { lat: 40.7128, lng: -74.006 },
    { lat: -33.8688, lng: 151.2093 }, { lat: 25.2048, lng: 55.2708 }, { lat: 41.0082, lng: 28.9784 },
    { lat: 64.1466, lng: -21.9426 }, { lat: 1.3521, lng: 103.8198 }, { lat: 35.6762, lng: 139.6503 },
    { lat: 0, lng: 0 }, { lat: 89.9, lng: 179.9 }, { lat: -89.9, lng: -179.9 }, { lat: 33.4996, lng: 126.5312 },
    { lat: 15.5, lng: 100.0 },
  ];
  coords.forEach((p) => {
    [1, 2, 3].forEach((count) => {
      b.push('destination.guess', { point: p, count }, `최근접 도시 ${p.lat},${p.lng} ×${count}`, ['150km 이내만 제안', '먼 곳은 null', '국내/해외 판정']);
    });
  });
  [1, 2, 3, 7, 14, 30].forEach((days) => {
    [0, 1, 5, 25].forEach((perDay) => {
      ['ko', 'en'].forEach((lang) => {
        [3, 20].forEach((maxPerDay) => {
          b.push('summary.build', { days, perDay, lang, maxPerDay }, `요약 ${days}일 ×${perDay} ${lang} max${maxPerDay}`, ['Day 줄 수', '외 N곳 표기', 'PNR 제외', '길이 제한']);
        });
      });
    });
  });
}

/* ------------------------------------------------------------------ */
/* 생성·저장                                                           */
/* ------------------------------------------------------------------ */
const summary = AXES.map((a) => {
  const { cases } = a.build();
  a.cases = cases;
  return { code: a.code, name: a.name, slug: a.slug, total: cases.length, families: [...new Set(cases.map((c) => c.family))] };
});
const total = summary.reduce((sum, row) => sum + row.total, 0);

if (CHECK_ONLY) {
  console.log(`TOTAL ${total}`);
  summary.forEach((s) => console.log(`${s.code} ${String(s.total).padStart(5)} ${s.name}`));
  process.exit(0);
}

mkdirSync(path.join(OUT, 'axes'), { recursive: true });
AXES.forEach((a) => {
  const lines = a.cases.map((c) => JSON.stringify(c)).join('\n') + '\n';
  writeFileSync(path.join(OUT, 'axes', `${a.code}-${a.slug}.jsonl`), lines);
});

const now = new Date().toISOString();
const progressPath = path.join(OUT, 'progress.json');
let prev = null;
if (existsSync(progressPath)) {
  try {
    prev = JSON.parse(readFileSync(progressPath, 'utf8'));
  } catch {
    prev = null;
  }
}
const progress = {
  updated_at: now,
  version: process.env.MOA_VERSION ?? '0.8.15 (v23.15)',
  total,
  completed: 0,
  passed: 0,
  failed_fixed: 0,
  axes: {},
  batches: [],
};
AXES.forEach((a) => {
  const old = prev?.axes?.[a.code];
  const totalRows = a.cases.length;
  const keep = old && old.total === totalRows ? old : null;
  progress.axes[a.code] = {
    name: a.name,
    slug: a.slug,
    total: totalRows,
    completed: keep?.completed ?? 0,
    passed: keep?.passed ?? 0,
    failed_fixed: keep?.failed_fixed ?? 0,
    next_offset: keep?.next_offset ?? 0,
    batches: keep?.batches ?? [],
    families: [...new Set(a.cases.map((c) => c.family))],
  };
  progress.completed += progress.axes[a.code].completed;
  progress.passed += progress.axes[a.code].passed;
  progress.failed_fixed += progress.axes[a.code].failed_fixed;
});
if (prev?.batches) progress.batches = prev.batches.slice(0, 40);

const idx = [];
idx.push('# 모아플랜 마스터 QA 케이스 풀 — INDEX');
idx.push('');
idx.push(`- 생성: ${now} · **총 ${total.toLocaleString()}건** · 축 ${AXES.length}개`);
idx.push('- 설계 협력: Gemini(`scripts/gemini-ask.mjs`, `gemini_v2315_pool.md`) + 실제 내보내기 함수 대조');
idx.push('- 케이스 파일: `qa-matrix/axes/<축코드>-<slug>.jsonl` (한 줄 = `{id, axis, family, title, params, expect}`)');
idx.push('- 실행기: `scripts/qa-pool-run.mjs`(esbuild 번들) · 진행: `progress.json` 의 `next_offset`');
idx.push('');
idx.push('## 축별 분포');
idx.push('');
idx.push('| 축 | 이름 | 케이스 | 조합식 | 실행 계층 |');
idx.push('| --- | --- | ---: | --- | --- |');
summary.forEach((row, i) => {
  const a = AXES[i];
  idx.push(`| ${row.code} | ${row.name} | ${row.total.toLocaleString()} | ${a.formula} | ${a.layer} |`);
});
idx.push(`| **합계** | | **${total.toLocaleString()}** | | |`);
idx.push('');
idx.push('## 축별 설계 근거');
AXES.forEach((a) => {
  idx.push('');
  idx.push(`### ${a.code} ${a.name}`);
  idx.push(`- 목표: ${a.goal}`);
  idx.push(`- 조합식: ${a.formula}`);
  idx.push(`- 위험 지점: ${a.risks}`);
  idx.push(`- 실행 계층: ${a.layer}`);
  idx.push(`- family: ${[...new Set(a.cases.map((c) => c.family))].map((f) => `\`${f}\``).join(', ')}`);
  idx.push(`- 첫 케이스: \`${a.cases[0]?.id}\` ${a.cases[0]?.title}`);
});
idx.push('');
idx.push('## Gemini 설계 원안 (참고 — 실제 실행 풀은 위 12축 20,072건)');
idx.push('');
idx.push('아래는 Gemini 가 제안한 축 분해와 위험 순위다. 실제 풀은 앱의 내보내기 함수와 대조해 실행 가능한 family 로 옮겼으므로 축 이름·건수가 다르다.');
idx.push('');
idx.push(readFileSync(path.join(ROOT, 'gemini_v2315_pool.md'), 'utf8').split('마지막에')[0].slice(-0) ? '' : '');
const gem = readFileSync(path.join(ROOT, 'gemini_v2315_pool.md'), 'utf8');
const riskSection = gem.slice(gem.lastIndexOf('### '));
idx.push(riskSection.slice(0, 6000).trim());
idx.push('');
writeFileSync(path.join(OUT, 'INDEX.md'), idx.join('\n'));
writeFileSync(progressPath, JSON.stringify(progress, null, 1));

console.log(`pool: ${total} cases / ${AXES.length} axes`);
summary.forEach((s) => console.log(`  ${s.code} ${String(s.total).padStart(5)} ${s.name}`));
