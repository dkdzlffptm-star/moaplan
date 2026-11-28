import type { GeneratedItem, GeneratedPlan, ItemCategory, PlanKind } from '../types';
import { CURRENCY_RATES } from '../types';
import { addMinutes, clampTime } from './format';

interface Spot {
  time: string;
  title: string;
  category: ItemCategory;
  memo: string;
  cost: number;
}

interface DestinationProfile {
  keys: string[];
  label: string;
  currency: string;
  days: Spot[][];
}

const KRW = (n: number) => n;

const PROFILES: DestinationProfile[] = [
  {
    keys: ['오사카', '난바', '도톤보리', '교토', 'usj', '유니버설'],
    label: '오사카',
    currency: 'JPY',
    days: [
      [
        { time: '09:20', title: '인천공항 출발', category: 'move', memo: '여권·탑승권 챙기기, 2시간 전 도착', cost: KRW(0) },
        { time: '11:30', title: '간사이 국제공항 도착', category: 'move', memo: '난카이선 특급으로 난바까지 약 45분', cost: KRW(14000) },
        { time: '13:30', title: '난바 호텔 체크인', category: 'stay', memo: '짐 먼저 맡기고 주변 산책', cost: KRW(0) },
        { time: '15:00', title: '구로몬 시장 먹거리 투어', category: 'food', memo: '참치 초밥·타코야키·딸기 모찌', cost: KRW(22000) },
        { time: '18:30', title: '도톤보리 & 글리코상', category: 'sight', memo: '해질 무렵 네온이 가장 예쁜 시간', cost: KRW(0) },
        { time: '20:00', title: '오코노미야키 미즈노', category: 'food', memo: '웨이팅 30분 예상, 돈페이 결제 가능', cost: KRW(18000) },
      ],
      [
        { time: '09:00', title: '유니버설 스튜디오 재팬', category: 'sight', memo: '익스프레스 패스 미리 예약, 입장 직후 해리포터', cost: KRW(89000) },
        { time: '13:00', title: 'USJ 내 점심', category: 'food', memo: '피자·치킨 세트, 모바일 오더 추천', cost: KRW(21000) },
        { time: '18:30', title: '신사이바시 쇼핑', category: 'sight', memo: '돈키호테·약국·문구점 구경', cost: KRW(30000) },
        { time: '20:30', title: '회전초밥 저녁', category: 'food', memo: '스시로 또는 쿠라스시, 30분 대기', cost: KRW(19000) },
      ],
      [
        { time: '10:00', title: '오사카성', category: 'sight', memo: '천수각 입장권 600엔, 니시노마루 정원 산책', cost: KRW(6000) },
        { time: '12:30', title: '우메다 점심 - 야키니쿠', category: 'food', memo: '점심 세트가 저녁보다 저렴', cost: KRW(23000) },
        { time: '14:30', title: '우메다 공중정원', category: 'sight', memo: '야외 전망대에서 시내 한눈에', cost: KRW(1500) },
        { time: '16:30', title: '헵파이브 관람차', category: 'sight', memo: '빨간 관람차, 15분 코스', cost: KRW(6000) },
        { time: '19:30', title: '텐마바시 야키니쿠 거리', category: 'food', memo: '예약 없으면 19시 이전 입장 추천', cost: KRW(32000) },
      ],
      [
        { time: '09:30', title: '난바 기념품 쇼핑', category: 'sight', memo: '리쿠로 오지상·도톤보리 기념품', cost: KRW(25000) },
        { time: '11:00', title: '공항으로 이동', category: 'move', memo: '난카이선 난바역 10:50 출발', cost: KRW(14000) },
        { time: '13:40', title: '간사이공항 출국', category: 'move', memo: '면세점에서 마지막 쇼핑', cost: KRW(0) },
      ],
    ],
  },
  {
    keys: ['도쿄', '신주쿠', '시부야', '아사쿠사', '하라주쿠'],
    label: '도쿄',
    currency: 'JPY',
    days: [
      [
        { time: '08:00', title: '인천공항 출발', category: 'move', memo: '라운지 대신 면세점 먼저', cost: KRW(0) },
        { time: '10:20', title: '나리타 공항 도착', category: 'move', memo: '스카이라이너로 신주쿠까지 80분', cost: KRW(17000) },
        { time: '12:30', title: '신주쿠 호텔 체크인', category: 'stay', memo: '고층 객실이면 야경이 좋음', cost: KRW(0) },
        { time: '14:00', title: '이치란 라멘 점심', category: 'food', memo: '1인 좌석, 20분 대기', cost: KRW(12000) },
        { time: '15:30', title: '시부야 스크램블 & 하치코', category: 'sight', memo: '스카이 전망대는 일몰 30분 전 예약', cost: KRW(0) },
        { time: '19:00', title: '시부야 요코초', category: 'food', memo: '골목 야키토리 2~3곳 돌기', cost: KRW(28000) },
      ],
      [
        { time: '09:00', title: '아사쿠사 센소지', category: 'sight', memo: '오전이 한적, 나카미세 상점가', cost: KRW(0) },
        { time: '11:30', title: '도쿄 스카이트리', category: 'sight', memo: '전망대 350m, 온라인 예약 할인', cost: KRW(24000) },
        { time: '13:00', title: '우에노 점심', category: 'food', memo: '아메요코 시장에서 먹거리', cost: KRW(15000) },
        { time: '15:00', title: '아키하바라 탐방', category: 'sight', memo: '가챠·서브컬처 매장 구경', cost: KRW(20000) },
        { time: '19:30', title: '긴자 스시 저녁', category: 'food', memo: '런치 오마카세가 가성비 좋음', cost: KRW(45000) },
      ],
      [
        { time: '10:00', title: '하라주쿠·오모테산도', category: 'sight', memo: '다케시타 거리에서 10시 오픈', cost: KRW(0) },
        { time: '12:30', title: '오모테산도 브런치 카페', category: 'cafe', memo: '테라스석 예약 추천', cost: KRW(18000) },
        { time: '15:00', title: '메이지 신궁', category: 'sight', memo: '숲길 산책, 다이칸야마까지 도보', cost: KRW(0) },
        { time: '18:00', title: '롯폰기 힐즈 전망대', category: 'sight', memo: '도쿄타워 뷰 포인트', cost: KRW(0) },
      ],
      [
        { time: '09:00', title: '쓰키지 장외시장', category: 'food', memo: '아침 스시·타마고야키', cost: KRW(20000) },
        { time: '11:00', title: '긴자 쇼핑', category: 'sight', memo: '유니클로 12층 플래그십', cost: KRW(30000) },
        { time: '14:30', title: '나리타공항 이동', category: 'move', memo: '출국 3시간 전 도착', cost: KRW(17000) },
      ],
    ],
  },
  {
    keys: ['제주', '애월', '성산', '협재', '우도', '서귀포'],
    label: '제주',
    currency: 'KRW',
    days: [
      [
        { time: '10:30', title: '제주공항 도착', category: 'move', memo: '렌터카는 공항 셔틀 5분', cost: KRW(0) },
        { time: '11:30', title: '흑돼지 점심', category: 'food', memo: '공항 근처 흑돼지거리, 2인 4만원대', cost: KRW(42000) },
        { time: '13:00', title: '렌터카 픽업', category: 'move', memo: '반납 시간 3일 뒤 14시로 예약', cost: KRW(90000) },
        { time: '14:30', title: '협재 해변', category: 'sight', memo: '에메랄드 물색, 주차장 5분 거리', cost: KRW(0) },
        { time: '17:00', title: '애월 카페 - 봄날', category: 'cafe', memo: '바다 보이는 창가 자리', cost: KRW(14000) },
        { time: '19:30', title: '고기국수 저녁', category: 'food', memo: '제주시내 국수거리', cost: KRW(18000) },
      ],
      [
        { time: '09:30', title: '성산일출봉', category: 'sight', memo: '입장 5,000원, 정상까지 40분', cost: KRW(5000) },
        { time: '12:00', title: '해녀의집 점심', category: 'food', memo: '전복돌솥·해물뚝배기', cost: KRW(30000) },
        { time: '14:00', title: '우도 배 탑승', category: 'move', memo: '성산항 왕복 8,500원, 신분증 필수', cost: KRW(17000) },
        { time: '15:00', title: '우도 땅콩 아이스크림', category: 'cafe', memo: '검멀레 해변에서 한 컵', cost: KRW(6000) },
        { time: '18:00', title: '섭지코지', category: 'sight', memo: '일몰 명소, 바람 강해 겉옷 필수', cost: KRW(0) },
      ],
      [
        { time: '10:00', title: '오설록 티뮤지엄', category: 'sight', memo: '녹차밭 산책 + 티클래스', cost: KRW(12000) },
        { time: '12:30', title: '서귀포 점심 - 갈치조림', category: 'food', memo: '2인 세트 3만원대', cost: KRW(32000) },
        { time: '14:30', title: '공항 이동 및 렌터카 반납', category: 'move', memo: '주유 후 반납, 15:30 이전', cost: KRW(20000) },
      ],
    ],
  },
  {
    keys: ['부산', '해운대', '광안리', '감천', '서면', '부산역'],
    label: '부산',
    currency: 'KRW',
    days: [
      [
        { time: '10:00', title: '부산역 도착', category: 'move', memo: 'KTX 서울 09:00 출발 기준', cost: KRW(0) },
        { time: '11:00', title: '밀면 점심', category: 'food', memo: '부산역 근처 밀면집, 15분 대기', cost: KRW(10000) },
        { time: '13:00', title: '감천문화마을', category: 'sight', memo: '골목길 많아 편한 신발 필수', cost: KRW(0) },
        { time: '16:00', title: '흰여울문화마을', category: 'sight', memo: '절벽 카페에서 커피 한 잔', cost: KRW(8000) },
        { time: '18:30', title: '광안리 해변 & 광안대교', category: 'sight', memo: '토요일 밤 불꽃 쇼 일정 확인', cost: KRW(0) },
        { time: '20:00', title: '광안리 회 저녁', category: 'food', memo: '2인 모둠회 5만원대', cost: KRW(55000) },
      ],
      [
        { time: '09:30', title: '해운대 해변 산책', category: 'sight', memo: '아침 바다가 한적함', cost: KRW(0) },
        { time: '11:00', title: '블루라인파크 해변열차', category: 'sight', memo: '미포→청사포, 온라인 예약', cost: KRW(16000) },
        { time: '13:00', title: '해운대 점심 - 해물찜', category: 'food', memo: '2인 4만원대', cost: KRW(40000) },
        { time: '15:00', title: '동백섬 산책', category: 'sight', memo: '누리마루 APEC 하우스', cost: KRW(0) },
        { time: '18:00', title: '서면 카페 & 쇼핑', category: 'cafe', memo: '전포카페거리 조명 예쁨', cost: KRW(9000) },
      ],
      [
        { time: '10:00', title: '국제시장·자갈치시장', category: 'sight', memo: '씨앗호떡·어묵 간식', cost: KRW(8000) },
        { time: '12:00', title: '부산역 출발', category: 'move', memo: 'KTX 12:30, 역 20분 전 도착', cost: KRW(0) },
      ],
    ],
  },
  {
    keys: ['강릉', '경포', '안목', '주문진'],
    label: '강릉',
    currency: 'KRW',
    days: [
      [
        { time: '10:00', title: '강릉역 도착', category: 'move', memo: 'KTX 강릉선, 렌터카 예약', cost: KRW(0) },
        { time: '11:00', title: '초당순두부 점심', category: 'food', memo: '짬뽕순두부가 시그니처', cost: KRW(11000) },
        { time: '13:00', title: '경포해변', category: 'sight', memo: '경포대 전망, 커피 한 잔', cost: KRW(7000) },
        { time: '15:00', title: '경포호 자전거', category: 'sight', memo: '1시간 커플 자전거', cost: KRW(12000) },
        { time: '18:00', title: '안목해변 커피거리', category: 'cafe', memo: '일몰 시간 30분 전 도착', cost: KRW(9000) },
        { time: '20:00', title: '강릉 회 저녁', category: 'food', memo: '물회·회 2인 5만원대', cost: KRW(52000) },
      ],
      [
        { time: '09:30', title: '오죽헌', category: 'sight', memo: '입장 3,000원, 1시간 관람', cost: KRW(3000) },
        { time: '11:30', title: '주문진 수산시장', category: 'food', memo: '건어물·홍게 기념품', cost: KRW(20000) },
        { time: '14:00', title: '사근진 해변', category: 'sight', memo: '한적한 해변, 사진 명소', cost: KRW(0) },
        { time: '18:00', title: '중앙시장 야시장', category: 'food', memo: '모둠전·장칼국수', cost: KRW(14000) },
      ],
    ],
  },
  {
    keys: ['다낭', '호이안', '베트남'],
    label: '다낭',
    currency: 'VND',
    days: [
      [
        { time: '10:00', title: '다낭 공항 도착', category: 'move', memo: '그랩으로 숙소까지 20분', cost: KRW(8000) },
        { time: '12:00', title: '미케 비치 근처 점심', category: 'food', memo: '쌀국수·반미, 2인 2만원', cost: KRW(12000) },
        { time: '14:00', title: '호텔 체크인 · 수영', category: 'stay', memo: '오션뷰 룸, 선베드 예약', cost: KRW(0) },
        { time: '17:00', title: '미케 비치 일몰', category: 'sight', memo: '파라솔 자리 17시 이전 확보', cost: KRW(0) },
        { time: '19:30', title: '한시장 야시장', category: 'food', memo: '해산물 구이 + 망고 스무디', cost: KRW(25000) },
      ],
      [
        { time: '08:30', title: '바나힐 투어 출발', category: 'move', memo: '케이블카 포함 투어 예약', cost: KRW(45000) },
        { time: '10:00', title: '골든브릿지', category: 'sight', memo: '오전 일찍 가야 사람 적음', cost: KRW(0) },
        { time: '13:00', title: '바나힐 뷔페 점심', category: 'food', memo: '투어에 포함된 경우 많음', cost: KRW(18000) },
        { time: '17:30', title: '호이안 올드타운', category: 'sight', memo: '일몰 후 등불이 켜짐', cost: KRW(8000) },
        { time: '19:30', title: '호이안 야시장 저녁', category: 'food', memo: '까오라우·화이트로즈', cost: KRW(15000) },
      ],
      [
        { time: '09:30', title: '대성당·콩카페', category: 'cafe', memo: '핑크 성당 사진, 코코넛 커피', cost: KRW(6000) },
        { time: '11:30', title: '한시장 기념품', category: 'sight', memo: '커피·캐슈넛', cost: KRW(20000) },
        { time: '14:00', title: '공항 이동', category: 'move', memo: '출국 3시간 전', cost: KRW(8000) },
      ],
    ],
  },
  {
    keys: ['성수', '서울숲', '뚝섬', '연무장'],
    label: '성수동',
    currency: 'KRW',
    days: [
      [
        { time: '11:00', title: '어니언 성수 브런치', category: 'cafe', memo: '오픈런 필수, 팬데믹 베이커리', cost: KRW(18000) },
        { time: '13:00', title: '대림창고 카페', category: 'cafe', memo: '넓은 창가 자리, 전시 함께', cost: KRW(12000) },
        { time: '14:30', title: '서울숲 산책', category: 'sight', memo: '사슴 방사장·은행나무길', cost: KRW(0) },
        { time: '16:30', title: '뚝섬한강공원', category: 'sight', memo: '돗자리·컵라면, 노을 시간', cost: KRW(8000) },
        { time: '18:30', title: '연무장길 저녁', category: 'food', memo: '돈카츠 또는 파스타, 30분 대기', cost: KRW(26000) },
      ],
    ],
  },
];

const SEOUL_DAILY: Spot[][] = [
  [
    { time: '10:30', title: '브런치 카페', category: 'cafe', memo: '창가 자리 요청, 커피 2잔', cost: KRW(16000) },
    { time: '12:30', title: '전시 관람', category: 'sight', memo: '미술관 입장권 온라인 예매', cost: KRW(12000) },
    { time: '15:00', title: '한강 산책', category: 'sight', memo: '편한 신발, 돗자리 챙기기', cost: KRW(0) },
    { time: '18:00', title: '맛집 저녁', category: 'food', memo: '예약 가능하면 미리 예약', cost: KRW(28000) },
    { time: '20:00', title: '야경 카페', category: 'cafe', memo: '디저트 한 조각', cost: KRW(11000) },
  ],
];

const CATEGORY_HINTS: { category: ItemCategory; words: string[] }[] = [
  { category: 'cafe', words: ['카페', '커피', '디저트', '베이커리', '브런치', '빵', '차'] },
  { category: 'food', words: ['맛집', '식당', '점심', '저녁', '밥', '고기', '회', '라멘', '스시', '초밥', '국수', '치킨', '술', '야시장', '먹'] },
  { category: 'stay', words: ['숙소', '호텔', '리조트', '체크인', '숙박', '에어비앤비', '게하'] },
  { category: 'move', words: ['공항', '역', '택시', '버스', '지하철', '이동', '출발', '도착', '렌터카', '기차', '배'] },
  { category: 'sight', words: ['공원', '해변', '전시', '미술관', '박물관', '전망대', '산책', '명소', '성', '신사', '사찰', '루프탑', '야경', '시장'] },
];

export function guessCategory(text: string): ItemCategory {
  const t = text.toLowerCase();
  for (const hint of CATEGORY_HINTS) {
    if (hint.words.some((w) => t.includes(w))) return hint.category;
  }
  return 'etc';
}

function detectProfile(text: string): DestinationProfile | null {
  const t = text.toLowerCase();
  for (const p of PROFILES) {
    if (p.keys.some((k) => t.includes(k.toLowerCase()))) return p;
  }
  return null;
}

function detectPlace(text: string): string {
  const m =
    text.match(/([가-힣]{2,8}(?:동|역|시|군|구|해변|공원|거리))/g) ||
    text.match(/([가-힣]{2,6}(?:에서|으로|에)\s)/g);
  if (m && m.length > 0) {
    return m[0].replace(/[에서으로에\s]+$/, '');
  }
  return '';
}

function detectDays(text: string, kind: PlanKind): number {
  const nightDay = text.match(/(\d+)\s*박\s*(\d+)\s*일/);
  if (nightDay) return Math.max(1, Math.min(7, Number(nightDay[2])));
  const dayOnly = text.match(/(\d+)\s*일(?!차)/);
  if (dayOnly) return Math.max(1, Math.min(7, Number(dayOnly[1])));
  const oneDay = /당일|데이트|브런치|카페\s*투어/.test(text);
  if (oneDay) return 1;
  return kind === 'travel' ? 3 : 1;
}

function parseCost(text: string): number {
  const wonMatch = text.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*(?:원|₩)/);
  if (wonMatch) return Number(wonMatch[1].replace(/,/g, ''));
  const manMatch = text.match(/(\d+(?:\.\d+)?)\s*만\s*원?/);
  if (manMatch) return Math.round(Number(manMatch[1]) * 10000);
  const yenMatch = text.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*(?:엔|¥)/);
  if (yenMatch) return Math.round(Number(yenMatch[1].replace(/,/g, '')) * CURRENCY_RATES.JPY.rate);
  return 0;
}

function cleanupTitle(line: string): string {
  return line
    .replace(/^[\s\-•·*>–—\d.)\]]+/, '')
    .replace(/\d{1,2}\s*(?::|시)\s*\d{0,2}\s*분?/g, '')
    .replace(/\d{1,2}\s*일차|day\s*\d+/gi, '')
    .replace(/^[\s:·,\-–—]+|[\s:·,\-–—]+$/g, '')
    .trim()
    .slice(0, 40);
}

function defaultCost(category: ItemCategory): number {
  switch (category) {
    case 'food':
      return 18000;
    case 'cafe':
      return 9000;
    case 'stay':
      return 110000;
    case 'move':
      return 8000;
    case 'sight':
      return 6000;
    default:
      return 0;
  }
}

interface ParsedLine {
  day: number;
  time: string;
  title: string;
  category: ItemCategory;
  cost: number;
}

function parseChat(text: string): ParsedLine[] {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedLine[] = [];
  let day = 1;
  let cursor = '10:00';
  for (const raw of lines) {
    const dayMatch = raw.match(/(\d+)\s*일차|day\s*(\d+)|(\d+)\s*째\s*날/i);
    if (dayMatch) {
      day = Number(dayMatch[1] || dayMatch[2] || dayMatch[3] || day);
      continue;
    }
    if (/^[-=]{2,}$/.test(raw) || raw.length < 2) continue;

    // 10:30, 10시 30분, 오후 3시 형태
    const timeMatch = raw.match(/(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{1,2})|시\s*(\d{1,2})?\s*분?)/);
    let time = '';
    if (timeMatch) {
      let h = Number(timeMatch[2]);
      const m = Number(timeMatch[3] || timeMatch[4] || 0);
      if (timeMatch[1] === '오후' && h < 12) h += 12;
      if (!timeMatch[1] && h < 8) h += 12;
      time = clampTime(`${h}:${m}`);
    }
    const title = cleanupTitle(raw);
    if (title.length < 1) continue;
    const category = guessCategory(title);
    const cost = parseCost(raw) || defaultCost(category);
    if (!time) {
      time = cursor;
      cursor = addMinutes(cursor, 90);
    } else {
      cursor = addMinutes(time, 90);
    }
    out.push({ day, time, title, category, cost });
  }
  return out;
}

function profileItems(profile: DestinationProfile, days: number): GeneratedItem[] {
  const items: GeneratedItem[] = [];
  for (let d = 0; d < days; d += 1) {
    const template = profile.days[Math.min(d, profile.days.length - 1)];
    const isExtra = d >= profile.days.length;
    template.forEach((spot, idx) => {
      items.push({
        day_index: d + 1,
        time: isExtra ? addMinutes(spot.time, idx % 2 === 0 ? 30 : -30) : spot.time,
        title: isExtra && idx === 0 ? '자유 일정 · 근교 산책' : spot.title,
        category: spot.category,
        memo: spot.memo,
        cost: spot.cost,
      });
    });
  }
  return items;
}

export interface GenerateOptions {
  mode: 'line' | 'chat';
  text: string;
  kind: PlanKind;
  days?: number;
}

export function generatePlanLocal(options: GenerateOptions): GeneratedPlan {
  const text = options.text.trim();
  const profile = detectProfile(text);
  const detectedPlace = detectPlace(text);
  const kind: PlanKind = profile && profile.currency !== 'KRW' ? 'travel' : options.kind;
  const days = Math.max(1, Math.min(7, options.days || detectDays(text, kind)));

  let items: GeneratedItem[] = [];
  if (options.mode === 'chat') {
    const parsed = parseChat(text);
    if (parsed.length >= 3) {
      items = parsed.map((p) => ({
        day_index: Math.min(Math.max(1, p.day), days),
        time: p.time,
        title: p.title,
        category: p.category,
        memo: '',
        cost: p.cost,
      }));
    }
  }

  if (items.length === 0) {
    if (profile) {
      items = profileItems(profile, days);
    } else if (detectedPlace) {
      items = [
        { day_index: 1, time: '11:00', title: `${detectedPlace} 근처 브런치`, category: 'cafe', memo: '네이버 지도에서 평점 4.5 이상', cost: 15000 },
        { day_index: 1, time: '13:00', title: `${detectedPlace} 산책`, category: 'sight', memo: '주차 위치 미리 확인', cost: 0 },
        { day_index: 1, time: '15:00', title: '카페에서 쉬기', category: 'cafe', memo: '디저트 1개 추천', cost: 11000 },
        { day_index: 1, time: '18:00', title: `${detectedPlace} 맛집 저녁`, category: 'food', memo: '예약 또는 웨이팅 등록', cost: 28000 },
      ];
      if (days > 1) {
        for (let d = 2; d <= days; d += 1) {
          items = items.concat(
            SEOUL_DAILY[0].map((spot) => ({
              day_index: d,
              time: spot.time,
              title: spot.title,
              category: spot.category,
              memo: spot.memo,
              cost: spot.cost,
            })),
          );
        }
      }
    } else {
      items = SEOUL_DAILY[0].map((spot) => ({
        day_index: 1,
        time: spot.time,
        title: spot.title,
        category: spot.category,
        memo: spot.memo,
        cost: spot.cost,
      }));
      for (let d = 2; d <= days; d += 1) {
        items = items.concat(
          SEOUL_DAILY[0].map((spot) => ({
            day_index: d,
            time: spot.time,
            title: spot.title,
            category: spot.category,
            memo: spot.memo,
            cost: spot.cost,
          })),
        );
      }
    }
  }

  // 하루 5개를 넘으면 정리
  const trimmed = items.filter((it) => it.day_index <= days).sort((a, b) => {
    if (a.day_index !== b.day_index) return a.day_index - b.day_index;
    return a.time.localeCompare(b.time);
  });

  const place = profile?.label || detectedPlace || (kind === 'travel' ? '여행지' : '서울');
  const travelKeywords = ['먹방', '맛집', '감성', '힐링', '액티비티', '쇼핑', '야경'];
  const travelTheme = travelKeywords
    .filter((word) => text.includes(word))
    .slice(0, 2)
    .map((word) => (word === '맛집' ? '맛집 투어' : word))
    .join(' · ');
  const theme = /데이트/.test(text)
    ? '데이트'
    : /브런치/.test(text)
      ? '브런치'
      : /카페/.test(text)
        ? '카페 투어'
        : /맛집|먹방/.test(text)
          ? '맛집 투어'
          : /전시|미술/.test(text)
            ? '전시 산책'
            : kind === 'travel'
              ? titleForTravel(place, days, travelTheme)
              : '주말 코스';

  const title = kind === 'travel' ? titleForTravel(place, days, travelTheme) : `${place} ${theme}`;
  const summary =
    kind === 'travel'
      ? `${place} ${days}일 일정, 주요 명소와 맛집을 동선 순서로 묶었어요.`
      : `${place}에서 ${trimmed.length}곳을 도는 하루 코스예요. 카페와 산책을 번갈아 배치했어요.`;

  return { title, destination: place, summary, items: trimmed };
}

function titleForTravel(place: string, days: number, theme = ''): string {
  const base = days <= 1 ? `${place} 당일치기` : `${place} ${days - 1}박 ${days}일`;
  return theme ? `${base} ${theme}` : base;
}
