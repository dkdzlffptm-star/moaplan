import type {
  Expense,
  PlanPoll,
  Member,
  Plan,
  PlanItem,
  PlanPhoto,
  PublicTemplate,
  StashBoard,
  StashItem,
  TemplateCategory,
} from '../types';
import { addDays, todayISO } from '../lib/date';
import { makeSamplePhoto } from '../lib/photobook';
import { weekdayKo } from '../lib/geo';

export interface SeedData {
  plans: Plan[];
  items: PlanItem[];
  members: Member[];
  expenses: Expense[];
  boards: StashBoard[];
  stashes: StashItem[];
  templates: PublicTemplate[];
}

const now = () => new Date().toISOString();

function upcomingSaturday(): string {
  const today = todayISO();
  const d = new Date(`${today}T00:00:00`);
  const day = d.getDay();
  if (day === 6) return today;
  const add = (6 - day + 7) % 7;
  return addDays(today, add === 0 ? 7 : add);
}

const basePlan = (over: Partial<Plan> & Pick<Plan, 'id' | 'owner_id' | 'title' | 'kind' | 'start_date' | 'end_date'>): Plan => ({
  destination: '',
  memo: '',
  emoji: over.kind === 'travel' ? '✈️' : '📅',
  share_slug: `${over.id}-share`,
  is_public: true,
  travel_mode: over.kind === 'travel',
  currency: over.kind === 'travel' ? 'JPY' : 'KRW',
  exchange_rate: over.kind === 'travel' ? 9.4 : 1,
  checklist: [],
  budget_krw: over.kind === 'travel' ? 800000 : 150000,
  flights: [],
  pinned_info: [],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  is_public_template: false,
  clones_count: 0,
  created_at: now(),
  updated_at: now(),
  ...over,
});

interface ItemOptions {
  lat?: number | null;
  lng?: number | null;
  openHours?: string;
  closedDay?: string;
  voucher?: PlanItem['voucher'];
  custom?: boolean;
  address?: string;
}


/**
 * 내장 공개 코스의 장소명 영문 표기(v23.12).
 * 저장값은 한국어 그대로 두고 EN 화면의 코스 카드 미리보기에서만 쓴다.
 * (사용자가 공개한 코스의 장소명은 작성자 내용이라 번역하지 않는다.)
 */
const TEMPLATE_ITEM_EN: Record<string, string> = {
  '성수 연무장길 트러플 파스타': 'Truffle pasta on Yeonmujang-gil, Seongsu',
  '성수 실내 복합문화전시관': 'Seongsu indoor culture complex',
  '통창 뷰 LP 로스터리 카페': 'LP roastery cafe with big windows',
  '해운대 전통 돼지국밥': 'Traditional pork soup at Haeundae',
  '해운대 블루라인파크 스카이캡슐': 'Haeundae Blue Line Park Sky Capsule',
  '광안리 드론쇼 & 오션뷰 회센터': 'Gwangalli drone show & ocean-view sashimi',
  '전포 카페거리 브런치 & 소품샵': 'Jeonpo cafe street brunch & shops',
  '시부야 스카이 전망대': 'Shibuya Sky observation deck',
  '오모테산도 숨은 돈카츠 맛집': 'Hidden tonkatsu spot in Omotesando',
  '시부야 비즈니스 호텔 2박': 'Shibuya business hotel, 2 nights',
  '시모키타자와 빈티지샵 & 수프카레': 'Shimokitazawa vintage shops & soup curry',
  '아사쿠사 센소지 & 니시모노야': 'Asakusa Senso-ji & Nishimonoya',
  '안목해변 커피거리': 'Anmok Beach coffee street',
  '경포대 & 경포호 산책': 'Gyeongpodae & Gyeongpo Lake walk',
  '강릉 숙소 2박': 'Gangneung stay, 2 nights',
  '초당순두부 아침': 'Chodang soft tofu breakfast',
  '주문진 수산시장': 'Jumunjin fish market',
  '불국사 & 석굴암': 'Bulguksa & Seokguram',
  '황리단길 점심 & 카페': 'Hwangnidan-gil lunch & cafe',
  '대릉원·첨성대 산책': 'Daereungwon & Cheomseongdae walk',
  '제주공항 → 렌터카 픽업': 'Jeju airport → rent a car',
  '협재 해변': 'Hyeopjae Beach',
  '제주시 흑돼지 저녁': 'Jeju black pork dinner',
  '오설록 티뮤지엄': 'Osulloc Tea Museum',
  '성산일출봉': 'Seongsan Ilchulbong',
  '성산 숙소 2박': 'Seongsan stay, 2 nights',
  '해녀의집 해물뚝배기': 'Haenyeo\'s House seafood pot',
  '구로몬 시장 먹거리 투어': 'Kuromon Market food tour',
  '난바 호텔 체크인': 'Namba hotel check-in',
  '도톤보리 & 글리코상': 'Dotonbori & Glico sign',
  '오코노미야키 미즈노': 'Okonomiyaki Mizuno',
  '신사이바시 아침 라멘': 'Shinsaibashi morning ramen',
  '다낭 리조트 체크인 2박': 'Da Nang resort check-in, 2 nights',
  '한시장 야시장 & 쌀국수': 'Han Market night market & pho',
  '바나힐 골든브릿지': 'Ba Na Hills Golden Bridge',
  '호이안 올드타운 야경': 'Hoi An Old Town at night',
  '미케비치 브런치': 'My Khe Beach brunch',
  '연남동 독립서점 & 책바': 'Yeonnam-dong indie bookshop & book bar',
  '연남 골목 파스타': 'Yeonnam alley pasta',
  '홍대 소품샵 & 디저트': 'Hongdae shops & dessert',
  '광장시장 빈대떡': 'Gwangjang Market mung bean pancake',
  '육회 & 마약김밥': 'Beef tartare & mini gimbap',
  '익선동 한옥 카페': 'Ikseon-dong hanok cafe',
  '서피비치 서핑 강습': 'Surfyy Beach surf lesson',
  '해변 카페 노을': 'Beach cafe at sunset',
  '양양 숙소 1박': 'Yangyang stay, 1 night',
  '죽도해변 산책 & 브런치': 'Jukdo Beach walk & brunch',
  '속초 중앙시장 닭강정': 'Sokcho Jungang Market fried chicken',
  '속초 숙소 2박 & 온천': 'Sokcho stay & hot spring, 2 nights',
  '설악산 케이블카': 'Seoraksan cable car',
  '청초호 호수 산책': 'Cheongcho Lake walk',
  '영랑호 바다 카페': 'Yeongnangho lake cafe',
};

/**
 * 내장 코스 장소 메모의 영문 표기(v23.13).
 * 메모는 화면 카드에 그대로 보이는 짧은 안내문이라, EN 화면에서 코스를 내 일정으로 퍼올 때
 * 한국어 메모가 사본에 남지 않도록 영문 문장을 함께 둔다. 키는 저장된 한국어 메모 그대로다.
 */
const TEMPLATE_MEMO_EN: Record<string, string> = {
  '지하철역 도보 4분': '4 min walk from the subway',
  '우산 접고 1시간 반 관람': 'Umbrella down, 1.5 hours inside',
  '빗소리 들으며 드립커피': 'Drip coffee with the sound of rain',
  '수육백반 강추': 'Boiled pork set meal, highly recommended',
  '미포 → 청사포 사전예약 필수': 'Mipo → Cheongsapo, booking required',
  '토요일 저녁 20시 드론쇼': 'Drone show at 20:00 on Saturday',
  'KTX 타기 전 여유 코스': 'Easy stop before the KTX',
  '일몰 시간대 2주 전 예약': 'Book the sunset slot 2 weeks ahead',
  '오픈 20분 전 대기 추천': 'Arrive 20 min before opening',
  '체크인 15시, 조식 미포함': 'Check-in 15:00, breakfast not included',
  '골목길 산책 위주 동선': 'Mostly alley walks',
  '기념품은 니시모노야에서': 'Buy souvenirs at Nishimonoya',
  '바다 보이는 2층 창가': 'Second-floor window seat with sea view',
  '주차장에서 도보 5분': '5 min walk from the parking lot',
  '오션뷰 펜션': 'Ocean-view pension',
  '짬뽕순두부 추천': 'Try the jjamppong sundubu',
  '회 포장 후 숙소에서': 'Get sashimi to go, eat at the stay',
  '오전에 가야 한적해요': 'Go in the morning to beat the crowd',
  '한옥 카페 2곳 추천': 'Two hanok cafes recommended',
  '노을 시간대가 예뻐요': 'Prettiest at sunset',
  '공항 셔틀 5분': '5 min airport shuttle',
  '에메랄드 물색, 주차 5분': 'Emerald water, 5 min from parking',
  '2인 4만원대': 'Around KRW 40,000 for two',
  '녹차 아이스크림 필수': 'Green tea ice cream is a must',
  '정상까지 40분': '40 min to the top',
  '오션뷰 게스트하우스': 'Ocean-view guesthouse',
  '웨이팅 20분': 'About a 20 min wait',
  '참치 초밥·타코야키': 'Tuna sushi · takoyaki',
  '짐 보관 후 산책': 'Drop the bags, then walk',
  '해질 무렵 네온': 'Neon comes alive at dusk',
  '웨이팅 30분': 'About a 30 min wait',
  '오전 10시 오픈': 'Opens at 10:00',
  '수영장·조식 포함': 'Pool and breakfast included',
  '현금 준비': 'Bring cash',
  '케이블카 왕복 포함': 'Round-trip cable car included',
  '등불 배 타기': 'Ride a lantern boat',
  '바다 앞 카페': 'Cafe right by the beach',
  '조용한 2층 자리': 'Quiet seats upstairs',
  '예약 없이 5시 오픈런': 'No booking — go at the 17:00 opening',
  '주말 저녁 북적여요': 'Busy on weekend evenings',
  '줄 긴 집은 맛집': 'The long queue is the good one',
  '현금 준비 필수': 'Cash required',
  '디저트로 마무리': 'Finish with dessert',
  '2시간 초보 클래스': '2-hour beginner class',
  '선셋 시간대 추천': 'Sunset is the best time',
  '바다 앞 펜션': 'Beachfront pension',
  '주차 무료': 'Free parking',
  '줄 서는 집 기준': 'Pick the stall with a queue',
  '온천 포함': 'Hot spring included',
  '오전 첫 차 권장': 'Take the first cable car in the morning',
  '자전거 대여 가능': 'Bikes for rent',
  '호수 전망': 'Lake view',
};

export function buildTemplates(): PublicTemplate[] {
  interface TemplateMeta {
    category: TemplateCategory;
    region: string;
    clones: number;
    daysAgo: number;
    tags: string[];
  }

  const templatePlan = (
    id: string,
    title: string,
    kind: Plan['kind'],
    destination: string,
    range: number,
    author: string,
    meta: TemplateMeta,
  ): Plan =>
    basePlan({
      id,
      owner_id: `tpl_owner_${author}`,
      title,
      kind,
      start_date: addDays(todayISO(), 30),
      end_date: addDays(todayISO(), 30 + range),
      destination,
      share_slug: `${id}-share`,
      is_public_template: true,
      clones_count: meta.clones,
      currency: 'KRW',
      exchange_rate: 1,
      created_at: new Date(Date.now() - meta.daysAgo * 86400000).toISOString(),
    });

  /** [day, time, 이름, 카테고리, 메모, 비용, 위도, 경도] */
  type TemplateRow = [number, string, string, PlanItem['category'], string, number, number?, number?];

  const tplItems = (planId: string, rows: TemplateRow[]): PlanItem[] =>
    rows.map(([day, time, name, category, memo, cost, lat, lng], idx) => ({
      id: `tpl_${planId}_${idx}`,
      plan_id: planId,
      day_index: day,
      sort_order: idx,
      time,
      title: name,
      titleEn: TEMPLATE_ITEM_EN[name],
      category,
      memo,
      memoEn: TEMPLATE_MEMO_EN[memo],
      address: '',
      cost,
      is_custom_place: false,
      likes: Math.max(1, 3 - (idx % 3)),
      lat: typeof lat === 'number' ? lat : null,
      lng: typeof lng === 'number' ? lng : null,
      open_hours: '',
      closed_day: '연중무휴',
      voucher: null,
    }));

  const tplSeongsu = templatePlan('tpl_seongsu_rain', '비 오는 날 성수동 실내 데이트 5시간', 'daily', '성수동', 0, '성수러버', {
    category: 'date',
    region: '성수동',
    clones: 0,
    daysAgo: 5,
    tags: ['실내데이트', '성수동', '뚜벅이'],
  });
  const tplBusan = templatePlan('tpl_busan', '부산 해운대·광안리 1박 2일 뚜벅이 코스', 'travel', '부산', 1, '부산토박이', {
    category: 'domestic',
    region: '부산',
    clones: 0,
    daysAgo: 12,
    tags: ['부산1박2일', '오션뷰', '맛집위주'],
  });
  const tplTokyo = templatePlan('tpl_tokyo', '도쿄 시부야·시모키타자와 2박 3일 감성 투어', 'travel', '도쿄', 2, '도쿄산책자', {
    category: 'overseas',
    region: '도쿄',
    clones: 0,
    daysAgo: 3,
    tags: ['도쿄', '빈티지', '카페투어'],
  });
  const tplGangneung = templatePlan('tpl_gangneung', '강릉 커피거리·경포 2박 3일 느긋한 드라이브', 'travel', '강릉', 2, '강릉바다', {
    category: 'domestic',
    region: '강릉',
    clones: 0,
    daysAgo: 21,
    tags: ['강릉', '커피거리', '드라이브'],
  });
  const tplGyeongju = templatePlan('tpl_gyeongju', '경주 불국사·황리단길 당일치기', 'travel', '경주', 0, '경주산책', {
    category: 'domestic',
    region: '경주',
    clones: 0,
    daysAgo: 30,
    tags: ['경주', '당일치기', '한옥'],
  });
  const tplJeju = templatePlan('tpl_jeju3', '제주 서쪽·성산 2박 3일 렌터카 코스', 'travel', '제주', 2, '제주한달', {
    category: 'domestic',
    region: '제주',
    clones: 0,
    daysAgo: 8,
    tags: ['제주2박3일', '협재', '성산'],
  });
  const tplOsaka = templatePlan('tpl_osaka_food', '오사카 미식 1박 2일 먹방 코스', 'travel', '오사카', 1, '난바먹짱', {
    category: 'overseas',
    region: '오사카',
    clones: 0,
    daysAgo: 1,
    tags: ['오사카', '먹방', '1박2일'],
  });
  const tplDanang = templatePlan('tpl_danang', '다낭·호이안 2박 3일 휴양 & 야시장', 'travel', '다낭', 2, '다낭고수', {
    category: 'overseas',
    region: '다낭',
    clones: 0,
    daysAgo: 40,
    tags: ['다낭', '호이안', '리조트'],
  });
  const tplYeonnam = templatePlan('tpl_yeonnam_date', '연남동 책바·골목 카페 당일 데이트', 'daily', '연남동', 0, '연남책방', {
    category: 'date',
    region: '연남동',
    clones: 0,
    daysAgo: 2,
    tags: ['실내데이트', '연남동', '책바'],
  });
  const tplGwangjang = templatePlan('tpl_gwangjang', '광장시장 먹거리 완전정복 3시간', 'daily', '광장시장', 0, '야식대장', {
    category: 'food',
    region: '서울 종로',
    clones: 0,
    daysAgo: 6,
    tags: ['광장시장', '먹거리', '야식'],
  });
  const tplYangyang = templatePlan('tpl_yangyang', '양양 서피비치 서핑 1박 2일', 'travel', '양양', 1, '서핑버디', {
    category: 'nature',
    region: '양양',
    clones: 0,
    daysAgo: 15,
    tags: ['서핑', '양양', '오션뷰'],
  });
  const tplSokcho = templatePlan('tpl_sokcho', '속초 설악산·중앙시장 2박 3일 힐링', 'travel', '속초', 2, '설악산객', {
    category: 'nature',
    region: '속초',
    clones: 0,
    daysAgo: 45,
    tags: ['속초', '설악산', '온천'],
  });

  const templates: PublicTemplate[] = [
    {
      id: 'tpl_seongsu_rain',
      author: '성수러버',
      clones: 0,
      titleEn: 'Rainy-day Seongsu indoor date, 5 hours',
      regionEn: 'Seongsu',
      tagsEn: ['indoor date', 'Seongsu', 'walkable'],
      tags: ['실내데이트', '성수동', '뚜벅이'],
      category: 'date',
      region: '성수동',
      created_at: tplSeongsu.created_at,
      plan: tplSeongsu,
      items: tplItems('tpl_seongsu_rain', [
        [1, '13:00', '성수 연무장길 트러플 파스타', 'food', '지하철역 도보 4분', 38000, 37.541, 127.058],
        [1, '15:00', '성수 실내 복합문화전시관', 'sight', '우산 접고 1시간 반 관람', 18000, 37.5445, 127.0455],
        [1, '17:00', '통창 뷰 LP 로스터리 카페', 'cafe', '빗소리 들으며 드립커피', 16000, 37.5434, 127.0557],
      ]),
    },
    {
      id: 'tpl_busan',
      author: '부산토박이',
      clones: 0,
      titleEn: 'Busan Haeundae & Gwangalli 2-day walkable course',
      regionEn: 'Busan',
      tagsEn: ['Busan 2 days', 'ocean view', 'food-focused'],
      tags: ['부산1박2일', '오션뷰', '맛집위주'],
      category: 'domestic',
      region: '부산',
      created_at: tplBusan.created_at,
      plan: tplBusan,
      items: tplItems('tpl_busan', [
        [1, '12:00', '해운대 전통 돼지국밥', 'food', '수육백반 강추', 14000, 35.1587, 129.1604],
        [1, '14:30', '해운대 블루라인파크 스카이캡슐', 'sight', '미포 → 청사포 사전예약 필수', 35000, 35.156, 129.171],
        [1, '19:00', '광안리 드론쇼 & 오션뷰 회센터', 'food', '토요일 저녁 20시 드론쇼', 45000, 35.1532, 129.1187],
        [2, '11:00', '전포 카페거리 브런치 & 소품샵', 'cafe', 'KTX 타기 전 여유 코스', 20000, 35.1583, 129.0635],
      ]),
    },
    {
      id: 'tpl_tokyo',
      author: '도쿄산책자',
      clones: 0,
      titleEn: 'Tokyo Shibuya & Shimokitazawa 3-day mood tour',
      regionEn: 'Tokyo',
      tagsEn: ['Tokyo', 'vintage', 'cafe tour'],
      tags: ['도쿄', '빈티지', '카페투어'],
      category: 'overseas',
      region: '도쿄',
      created_at: tplTokyo.created_at,
      plan: tplTokyo,
      items: tplItems('tpl_tokyo', [
        [1, '13:00', '시부야 스카이 전망대', 'sight', '일몰 시간대 2주 전 예약', 25000, 35.6583, 139.7016],
        [1, '18:00', '오모테산도 숨은 돈카츠 맛집', 'food', '오픈 20분 전 대기 추천', 24000, 35.6654, 139.7129],
        [1, '21:00', '시부야 비즈니스 호텔 2박', 'stay', '체크인 15시, 조식 미포함', 320000, 35.6617, 139.7041],
        [2, '11:30', '시모키타자와 빈티지샵 & 수프카레', 'sight', '골목길 산책 위주 동선', 30000, 35.6616, 139.6683],
        [3, '10:00', '아사쿠사 센소지 & 니시모노야', 'sight', '기념품은 니시모노야에서', 12000, 35.7148, 139.7967],
      ]),
    },
    {
      id: 'tpl_gangneung',
      author: '강릉바다',
      clones: 0,
      titleEn: 'Gangneung coffee street & Gyeongpo 3-day slow drive',
      regionEn: 'Gangneung',
      tagsEn: ['Gangneung', 'coffee street', 'drive'],
      tags: ['강릉', '커피거리', '드라이브'],
      category: 'domestic',
      region: '강릉',
      created_at: tplGangneung.created_at,
      plan: tplGangneung,
      items: tplItems('tpl_gangneung', [
        [1, '11:00', '안목해변 커피거리', 'cafe', '바다 보이는 2층 창가', 12000, 37.7716, 128.9471],
        [1, '14:00', '경포대 & 경포호 산책', 'sight', '주차장에서 도보 5분', 0, 37.795, 128.8965],
        [1, '18:00', '강릉 숙소 2박', 'stay', '오션뷰 펜션', 180000, 37.7519, 128.8761],
        [2, '09:30', '초당순두부 아침', 'food', '짬뽕순두부 추천', 12000, 37.7899, 128.9146],
        [2, '13:00', '주문진 수산시장', 'food', '회 포장 후 숙소에서', 35000, 37.8932, 128.8277],
      ]),
    },
    {
      id: 'tpl_gyeongju',
      author: '경주산책',
      clones: 0,
      titleEn: 'Gyeongju Bulguksa & Hwangnidan-gil day trip',
      regionEn: 'Gyeongju',
      tagsEn: ['Gyeongju', 'day trip', 'hanok'],
      tags: ['경주', '당일치기', '한옥'],
      category: 'domestic',
      region: '경주',
      created_at: tplGyeongju.created_at,
      plan: tplGyeongju,
      items: tplItems('tpl_gyeongju', [
        [1, '09:30', '불국사 & 석굴암', 'sight', '오전에 가야 한적해요', 6000, 35.79, 129.332],
        [1, '12:30', '황리단길 점심 & 카페', 'food', '한옥 카페 2곳 추천', 25000, 35.8353, 129.2105],
        [1, '15:30', '대릉원·첨성대 산책', 'sight', '노을 시간대가 예뻐요', 3000, 35.8389, 129.2128],
      ]),
    },
    {
      id: 'tpl_jeju3',
      author: '제주한달',
      clones: 0,
      titleEn: 'Jeju west & Seongsan 3-day rental car course',
      regionEn: 'Jeju',
      tagsEn: ['Jeju 3 days', 'Hyeopjae', 'Seongsan'],
      tags: ['제주2박3일', '협재', '성산'],
      category: 'domestic',
      region: '제주',
      created_at: tplJeju.created_at,
      plan: tplJeju,
      items: tplItems('tpl_jeju3', [
        [1, '11:00', '제주공항 → 렌터카 픽업', 'move', '공항 셔틀 5분', 90000, 33.5104, 126.4914],
        [1, '14:30', '협재 해변', 'sight', '에메랄드 물색, 주차 5분', 0, 33.3941, 126.2396],
        [1, '18:00', '제주시 흑돼지 저녁', 'food', '2인 4만원대', 42000, 33.4996, 126.5312],
        [2, '10:00', '오설록 티뮤지엄', 'cafe', '녹차 아이스크림 필수', 18000, 33.3059, 126.2896],
        [2, '14:00', '성산일출봉', 'sight', '정상까지 40분', 5000, 33.4587, 126.9423],
        [2, '18:00', '성산 숙소 2박', 'stay', '오션뷰 게스트하우스', 240000, 33.4628, 126.9364],
        [3, '10:00', '해녀의집 해물뚝배기', 'food', '웨이팅 20분', 30000, 33.458, 126.936],
      ]),
    },
    {
      id: 'tpl_osaka_food',
      author: '난바먹짱',
      clones: 0,
      titleEn: 'Osaka 2-day food crawl',
      regionEn: 'Osaka',
      tagsEn: ['Osaka', 'food crawl', '2 days'],
      tags: ['오사카', '먹방', '1박2일'],
      category: 'overseas',
      region: '오사카',
      created_at: tplOsaka.created_at,
      plan: tplOsaka,
      items: tplItems('tpl_osaka_food', [
        [1, '11:30', '구로몬 시장 먹거리 투어', 'food', '참치 초밥·타코야키', 22000, 34.665, 135.506],
        [1, '15:00', '난바 호텔 체크인', 'stay', '짐 보관 후 산책', 160000, 34.666, 135.5012],
        [1, '18:30', '도톤보리 & 글리코상', 'sight', '해질 무렵 네온', 0, 34.6687, 135.5013],
        [1, '20:00', '오코노미야키 미즈노', 'food', '웨이팅 30분', 18000, 34.6685, 135.5027],
        [2, '09:00', '신사이바시 아침 라멘', 'food', '오전 10시 오픈', 12000, 34.6727, 135.5013],
      ]),
    },
    {
      id: 'tpl_danang',
      author: '다낭고수',
      clones: 0,
      titleEn: 'Da Nang & Hoi An 3-day resort & night market',
      regionEn: 'Da Nang',
      tagsEn: ['Da Nang', 'Hoi An', 'resort'],
      tags: ['다낭', '호이안', '리조트'],
      category: 'overseas',
      region: '다낭',
      created_at: tplDanang.created_at,
      plan: tplDanang,
      items: tplItems('tpl_danang', [
        [1, '14:00', '다낭 리조트 체크인 2박', 'stay', '수영장·조식 포함', 260000, 16.0544, 108.244],
        [1, '19:00', '한시장 야시장 & 쌀국수', 'food', '현금 준비', 8000, 16.0678, 108.2208],
        [2, '09:00', '바나힐 골든브릿지', 'sight', '케이블카 왕복 포함', 45000, 15.9977, 107.988],
        [2, '18:00', '호이안 올드타운 야경', 'sight', '등불 배 타기', 30000, 15.8801, 108.3381],
        [3, '11:00', '미케비치 브런치', 'cafe', '바다 앞 카페', 15000, 16.0611, 108.2478],
      ]),
    },
    {
      id: 'tpl_yeonnam_date',
      author: '연남책방',
      clones: 0,
      titleEn: 'Yeonnam-dong book bar & alley cafe day date',
      regionEn: 'Yeonnam-dong',
      tagsEn: ['indoor date', 'Yeonnam-dong', 'book bar'],
      tags: ['실내데이트', '연남동', '책바'],
      category: 'date',
      region: '연남동',
      created_at: tplYeonnam.created_at,
      plan: tplYeonnam,
      items: tplItems('tpl_yeonnam_date', [
        [1, '14:00', '연남동 독립서점 & 책바', 'cafe', '조용한 2층 자리', 15000, 37.5623, 126.9254],
        [1, '17:00', '연남 골목 파스타', 'food', '예약 없이 5시 오픈런', 32000, 37.5606, 126.9251],
        [1, '19:30', '홍대 소품샵 & 디저트', 'sight', '주말 저녁 북적여요', 10000, 37.5563, 126.9236],
      ]),
    },
    {
      id: 'tpl_gwangjang',
      author: '야식대장',
      clones: 0,
      titleEn: 'Gwangjang Market food conquest, 3 hours',
      regionEn: 'Seoul Jongno',
      tagsEn: ['Gwangjang Market', 'street food', 'late-night snack'],
      tags: ['광장시장', '먹거리', '야식'],
      category: 'food',
      region: '서울 종로',
      created_at: tplGwangjang.created_at,
      plan: tplGwangjang,
      items: tplItems('tpl_gwangjang', [
        [1, '17:00', '광장시장 빈대떡', 'food', '줄 긴 집은 맛집', 12000, 37.57, 126.9997],
        [1, '18:00', '육회 & 마약김밥', 'food', '현금 준비 필수', 26000, 37.5702, 126.9992],
        [1, '19:00', '익선동 한옥 카페', 'cafe', '디저트로 마무리', 14000, 37.5745, 126.9896],
      ]),
    },
    {
      id: 'tpl_yangyang',
      author: '서핑버디',
      clones: 0,
      titleEn: 'Yangyang Surfyy Beach 2-day surf trip',
      regionEn: 'Yangyang',
      tagsEn: ['surfing', 'Yangyang', 'ocean view'],
      tags: ['서핑', '양양', '오션뷰'],
      category: 'nature',
      region: '양양',
      created_at: tplYangyang.created_at,
      plan: tplYangyang,
      items: tplItems('tpl_yangyang', [
        [1, '11:00', '서피비치 서핑 강습', 'sight', '2시간 초보 클래스', 60000, 37.9492, 128.7566],
        [1, '16:00', '해변 카페 노을', 'cafe', '선셋 시간대 추천', 9000, 37.9504, 128.7579],
        [1, '19:00', '양양 숙소 1박', 'stay', '바다 앞 펜션', 120000, 37.9531, 128.7602],
        [2, '10:00', '죽도해변 산책 & 브런치', 'food', '주차 무료', 18000, 37.971, 128.7575],
      ]),
    },
    {
      id: 'tpl_sokcho',
      author: '설악산객',
      clones: 0,
      titleEn: 'Sokcho Seoraksan & Jungang Market 3-day healing',
      regionEn: 'Sokcho',
      tagsEn: ['Sokcho', 'Seoraksan', 'hot spring'],
      tags: ['속초', '설악산', '온천'],
      category: 'nature',
      region: '속초',
      created_at: tplSokcho.created_at,
      plan: tplSokcho,
      items: tplItems('tpl_sokcho', [
        [1, '13:00', '속초 중앙시장 닭강정', 'food', '줄 서는 집 기준', 20000, 38.205, 128.591],
        [1, '15:00', '속초 숙소 2박 & 온천', 'stay', '온천 포함', 200000, 38.207, 128.5918],
        [2, '09:00', '설악산 케이블카', 'sight', '오전 첫 차 권장', 18000, 38.171, 128.465],
        [2, '14:00', '청초호 호수 산책', 'sight', '자전거 대여 가능', 5000, 38.199, 128.583],
        [3, '10:00', '영랑호 바다 카페', 'cafe', '호수 전망', 12000, 38.215, 128.573],
      ]),
    },
  ];

  return templates;
}

export function buildSeed(ownerId: string, displayName: string): SeedData {
  const sat = upcomingSaturday();
  const osakaStart = addDays(todayISO(), 21);
  const osakaDay1 = weekdayKo(osakaStart, 1) || '토';
  const jejuStart = addDays(todayISO(), 7);

  const osakaPhotos: PlanPhoto[] = [
    {
      id: 'ph_osaka_1',
      item_id: 'itm_plan_osaka_1_2',
      place_name: '구로몬 시장 먹거리 투어',
      day_index: 1,
      uploader: '지민',
      caption: '참치 초밥이 진짜 녹았어요',
      orig_kb: 3840,
      comp_kb: 142,
      saved_pct: 96,
      width: 1080,
      height: 720,
      data_url: makeSamplePhoto('구로몬 시장', '참치 초밥이 진짜 녹았어요', '#F97316', '#EC4899'),
      created_at: now(),
    },
    {
      id: 'ph_osaka_2',
      item_id: 'itm_plan_osaka_1_4',
      place_name: '도톤보리 & 글리코상',
      day_index: 1,
      uploader: '현우',
      caption: '해 질 무렵 네온 최고',
      orig_kb: 4210,
      comp_kb: 158,
      saved_pct: 96,
      width: 1080,
      height: 720,
      data_url: makeSamplePhoto('도톤보리 야경', '해 질 무렵 네온 최고', '#3186FF', '#7B61FF'),
      created_at: now(),
    },
  ];


  /** 시드 투표: 선택지·투표자 명단에서 표 수를 자동 계산한다. */
  const makePoll = (
    id: string,
    question: string,
    multi: boolean,
    options: [string, PlanItem['category'], number][],
    ballots: [string, number[]][],
  ): PlanPoll => {
    const opts = options.map(([name, category, cost], idx) => ({
      id: `${id}_o${idx + 1}`,
      name,
      category,
      cost,
      votes: 0,
    }));
    const rows = ballots.map(([voter, picks]) => ({
      voter,
      option_ids: picks.map((pick) => opts[pick].id),
      voted_at: now(),
    }));
    return {
      id,
      question,
      options: opts.map((option) => ({
        ...option,
        votes: rows.filter((row) => row.option_ids.includes(option.id)).length,
      })),
      multi,
      closed: false,
      ballots: rows,
      created_at: now(),
    };
  };

  const plans: Plan[] = [
    basePlan({
      id: 'plan_osaka',
      owner_id: ownerId,
      title: '오사카 2박 3일 먹방 & 감성 여행',
      kind: 'travel',
      start_date: osakaStart,
      end_date: addDays(osakaStart, 2),
      destination: '오사카',
      memo: '도톤보리 야경은 첫날, 유니버설은 둘째 날 오전부터. 엔화는 30만원어치 환전.',
      emoji: '🍜',
      share_slug: 'osaka-2n3d',
      currency: 'JPY',
      exchange_rate: 9.4,
      budget_krw: 1000000,
      flights: [
        {
          id: 'fl_ke723',
          code: 'KE723',
          airline: '대한항공',
          leg: '출국편',
          dep_airport: 'ICN 인천 T2',
          dep_time: '09:00',
          arr_airport: 'KIX 간사이 T1',
          arr_time: '10:50',
          duration: '1시간 50분',
          gate: '248',
          seat: '32A',
          baggage: '위탁 23kg · 기내 10kg',
          ref: 'ABC92K',
        },
        {
          id: 'fl_ke724',
          code: 'KE724',
          airline: '대한항공',
          leg: '귀국편',
          dep_airport: 'KIX 간사이 T1',
          dep_time: '12:00',
          arr_airport: 'ICN 인천 T2',
          arr_time: '14:00',
          duration: '2시간 00분',
          gate: '17',
          seat: '32A',
          baggage: '위탁 23kg · 기내 10kg',
          ref: 'ABC92K',
        },
      ],
      pinned_info: [
        { id: 'pi_o1', label: '숙소 비번', value: '4829*' },
        { id: 'pi_o2', label: '와이파이', value: 'Namba_5G / osaka2026' },
        { id: 'pi_o3', label: '항공편', value: 'KE723 (인천 09:00 출발)' },
      ],
      polls: [
        makePoll(
          'poll_osaka_dinner',
          'Day 1 저녁 어디 갈까요?',
          false,
          [
            ['도톤보리 야키니쿠', 'food', 45000],
            ['신사이바시 오코노미야키', 'food', 22000],
            ['난바 스시 오마카세', 'food', 65000],
          ],
          [
            [displayName, [0]],
            ['지민', [0]],
            ['현우', [1]],
            ['수아', [2]],
          ],
        ),
      ],
      live_status: { [displayName]: '출발함', 지민: '도착완료', 현우: '준비중', 수아: '준비중' },
      share_guests: [
        { id: 'g_o1', name: '태호', role: '동료', status: 'arrived', invited_at: now(), confirmed_at: now() },
        { id: 'g_o2', name: '수진', role: '친구', status: 'moving', invited_at: now(), confirmed_at: now() },
      ],
      checklist: [
        { id: 'ck_o1', text: '여권 유효기간 6개월 이상 확인', done: true, assignee: '공통' },
        { id: 'ck_o2', text: '유니버설 익스프레스 패스 예약', done: false, assignee: displayName },
        { id: 'ck_o3', text: '엔화 30만원 환전', done: false, assignee: '지민' },
        { id: 'ck_o4', text: '여행자 보험 가입', done: false, assignee: '현우' },
      ],
      photos: osakaPhotos,
    }),
    basePlan({
      id: 'plan_seongsu',
      owner_id: ownerId,
      title: '성수동 토요일 데이트 코스',
      kind: 'daily',
      start_date: sat,
      end_date: sat,
      destination: '성수동',
      memo: '어니언은 오픈런. 저녁은 연무장길에서 예약 없이 5시 반 도착 목표.',
      emoji: '🌿',
      share_slug: 'seongsu-saturday',
      budget_krw: 150000,
      pinned_info: [
        { id: 'pi_s1', label: '주차장', value: '성수 공영주차장 (시간당 3,000원)' },
        { id: 'pi_s2', label: '팝업 예약명', value: '김민수 / 14:30 입장' },
      ],
      polls: [
        makePoll(
          'poll_seongsu_second',
          '저녁 2차 어디로 갈까요?',
          false,
          [
            ['성수 뇨끼 & 와인 바', 'food', 42000],
            ['대림창고 옆 숨은 LP 카페', 'cafe', 16000],
          ],
          [
            [displayName, [0]],
            ['지훈', [0]],
            ['지민', [1]],
          ],
        ),
        makePoll(
          'poll_seongsu_menu',
          '성수에서 꼭 먹고 싶은 메뉴 (복수 선택)',
          true,
          [
            ['어니언 팬데믹 베이커리', 'cafe', 12000],
            ['연무장길 트러플 뇨끼', 'food', 26000],
            ['성수 수제 아이스크림', 'cafe', 7000],
          ],
          [
            [displayName, [0, 1]],
            ['지민', [1]],
          ],
        ),
      ],
      live_status: { [displayName]: '도착완료', 지민: '출발함' },
      share_guests: [
        { id: 'g_s1', name: '지훈', role: '친구', status: 'confirmed', invited_at: now(), confirmed_at: now() },
        { id: 'g_s2', name: '민서', role: '친구', status: 'shared', invited_at: now() },
      ],
      checklist: [
        { id: 'ck_s1', text: '어니언 성수 오픈 시간 확인', done: true, assignee: '공통' },
        { id: 'ck_s2', text: '돗자리·보조배터리 챙기기', done: false, assignee: '지민' },
      ],
      photos: [
        {
          id: 'ph_seongsu_1',
          item_id: 'itm_plan_seongsu_1_1',
          place_name: '대림창고 카페',
          day_index: 1,
          uploader: displayName,
          caption: '창가 햇살이랑 휘낭시에',
          orig_kb: 3420,
          comp_kb: 128,
          saved_pct: 96,
          width: 1080,
          height: 720,
          data_url: makeSamplePhoto('대림창고 카페', '창가 햇살이랑 휘낭시에', '#0EA5E9', '#10B981'),
          created_at: now(),
        },
      ],
    }),
    basePlan({
      id: 'plan_jeju',
      owner_id: ownerId,
      title: '제주 1박 2일 힐링 드라이브',
      kind: 'travel',
      start_date: jejuStart,
      end_date: addDays(jejuStart, 1),
      destination: '제주',
      memo: '렌터카는 공항 셔틀 5분. 협재 일몰 시간 맞춰 이동.',
      emoji: '🌊',
      travel_mode: false,
      currency: 'KRW',
      exchange_rate: 1,
      budget_krw: 500000,
      live_status: { [displayName]: '준비중', 엄마: '준비중' },
      share_guests: [{ id: 'g_j1', name: '누나', role: '가족', status: 'shared', invited_at: now() }],
      checklist: [{ id: 'ck_j1', text: '렌터카 예약 확인', done: true, assignee: displayName }],
    }),
  ];

  const item = (
    planId: string,
    day: number,
    order: number,
    time: string,
    title: string,
    category: PlanItem['category'],
    memo: string,
    cost: number,
    opts: ItemOptions = {},
  ): PlanItem => ({
    id: `itm_${planId}_${day}_${order}`,
    plan_id: planId,
    day_index: day,
    sort_order: order,
    time,
    title,
    category,
    memo,
    address: opts.address ?? '',
    cost,
    is_custom_place: opts.custom ?? false,
    likes: 0,
    lat: opts.lat ?? null,
    lng: opts.lng ?? null,
    open_hours: opts.openHours ?? '',
    closed_day: opts.closedDay ?? '연중무휴',
    voucher: opts.voucher ?? null,
  });

  const items: PlanItem[] = [
    // 오사카 1일차 (출국편 KE723 탑승 후 간사이 공항 도착부터)
    item('plan_osaka', 1, 0, '11:30', '간사이 국제공항 도착', 'move', '난카이선 특급으로 난바까지 약 45분 · KE723 09:00 인천 출발', 14000, {
      lat: 34.4347,
      lng: 135.244,
      address: '간사이국제공항',
      openHours: '24시간',
    }),
    item('plan_osaka', 1, 1, '13:30', '난바 호텔 체크인', 'stay', '짐 먼저 맡기고 주변 산책', 0, {
      lat: 34.666,
      lng: 135.5012,
      address: '난바',
      openHours: '15:00~11:00',
      voucher: { code: 'HTL-994102', note: '조식 미포함 · 15시 정식 체크인', img: '' },
    }),
    item('plan_osaka', 1, 2, '15:00', '구로몬 시장 먹거리 투어', 'food', '참치 초밥·타코야키·딸기 모찌', 22000, {
      lat: 34.665,
      lng: 135.506,
      address: '구로몬 시장',
      openHours: '09:00~18:00',
      closedDay: '일',
    }),
    item('plan_osaka', 1, 3, '16:30', '오렌지 스트리트 빈티지샵', 'sight', '지도에 없는 골목길 편집샵, 자유 핀 등록', 50000, {
      lat: 34.6737,
      lng: 135.494,
      address: '오렌지 스트리트',
      openHours: '12:00~20:00',
      closedDay: osakaDay1,
      custom: true,
    }),
    item('plan_osaka', 1, 4, '18:30', '도톤보리 & 글리코상', 'sight', '해질 무렵 네온이 가장 예쁜 시간', 0, {
      lat: 34.6687,
      lng: 135.5013,
      address: '도톤보리',
      openHours: '24시간',
    }),
    item('plan_osaka', 1, 5, '20:00', '오코노미야키 미즈노', 'food', '웨이팅 30분 예상, 돈페이 결제 가능', 18000, {
      lat: 34.6685,
      lng: 135.5027,
      address: '도톤보리',
      openHours: '17:00~22:30',
      closedDay: '화',
    }),
    // 오사카 2일차
    item('plan_osaka', 2, 0, '09:00', '유니버설 스튜디오 재팬', 'sight', '익스프레스 패스 미리 예약, 입장 직후 해리포터', 89000, {
      lat: 34.6654,
      lng: 135.4323,
      address: '유니버설 스튜디오 재팬',
      openHours: '08:30~21:00',
      voucher: { code: 'USJ-7720-QR', note: '입장권 + 익스프레스4 QR', img: '' },
    }),
    item('plan_osaka', 2, 1, '13:00', 'USJ 내 점심', 'food', '피자·치킨 세트, 모바일 오더 추천', 21000, {
      lat: 34.6658,
      lng: 135.4331,
      address: '유니버설 스튜디오 재팬',
    }),
    item('plan_osaka', 2, 2, '18:30', '신사이바시 쇼핑', 'sight', '돈키호테·약국·문구점 구경', 30000, {
      lat: 34.6727,
      lng: 135.5013,
      address: '신사이바시',
      openHours: '10:00~21:00',
    }),
    item('plan_osaka', 2, 3, '20:30', '회전초밥 저녁', 'food', '스시로 또는 쿠라스시, 30분 대기', 19000, {
      lat: 34.6658,
      lng: 135.502,
      address: '난바',
      openHours: '11:00~23:00',
    }),
    // 오사카 3일차 (2박 3일)
    item('plan_osaka', 3, 0, '10:00', '오사카성', 'sight', '천수각 입장권 600엔, 니시노마루 정원 산책', 6000, {
      lat: 34.6873,
      lng: 135.5259,
      address: '오사카성',
      openHours: '09:00~17:00',
      closedDay: '월',
    }),
    item('plan_osaka', 3, 1, '12:30', '우메다 점심 - 야키니쿠', 'food', '점심 세트가 저녁보다 저렴', 23000, {
      lat: 34.7053,
      lng: 135.4897,
      address: '우메다',
    }),
    item('plan_osaka', 3, 2, '14:30', '우메다 공중정원', 'sight', '야외 전망대에서 시내 한눈에', 1500, {
      lat: 34.7053,
      lng: 135.4897,
      address: '우메다',
      openHours: '09:30~22:30',
    }),
    item('plan_osaka', 3, 3, '16:30', '헵파이브 관람차', 'sight', '빨간 관람차, 15분 코스', 6000, {
      lat: 34.7043,
      lng: 135.4901,
      address: '우메다',
      openHours: '11:00~22:00',
    }),
    item('plan_osaka', 3, 4, '19:00', '공항으로 이동', 'move', '난카이선 난바역 19:10 출발', 14000, {
      lat: 34.4347,
      lng: 135.244,
      address: '간사이국제공항',
    }),

    // 성수동
    item('plan_seongsu', 1, 0, '11:00', '어니언 성수 브런치', 'cafe', '오픈런 필수, 팬데믹 베이커리', 18000, {
      lat: 37.545,
      lng: 127.056,
      address: '서울 성동구 아차산로9길 8',
      openHours: '08:00~22:00',
    }),
    item('plan_seongsu', 1, 1, '13:00', '대림창고 카페', 'cafe', '넓은 창가 자리, 전시 함께', 12000, {
      lat: 37.5434,
      lng: 127.0557,
      address: '서울 성동구 성수이로 78',
      openHours: '11:00~22:00',
    }),
    item('plan_seongsu', 1, 2, '14:30', '주말 한정 향수 팝업스토어', 'sight', '사전예약 바코드 제시 (자유 핀)', 0, {
      lat: 37.5444,
      lng: 127.0561,
      address: '성수동 팝업',
      openHours: '12:00~20:00',
      custom: true,
      voucher: { code: 'POPUP-1130-14', note: '14:30 입장 확정 QR', img: '' },
    }),
    item('plan_seongsu', 1, 3, '16:30', '서울숲 산책', 'sight', '사슴 방사장·은행나무길', 0, {
      lat: 37.5444,
      lng: 127.0374,
      address: '서울숲',
      openHours: '05:00~22:00',
    }),
    item('plan_seongsu', 1, 4, '18:30', '연무장길 저녁', 'food', '돈카츠 또는 파스타, 30분 대기', 26000, {
      lat: 37.541,
      lng: 127.058,
      address: '연무장길',
      openHours: '17:00~23:00',
      closedDay: '월',
    }),

    // 제주
    item('plan_jeju', 1, 0, '10:30', '제주공항 도착', 'move', '렌터카는 공항 셔틀 5분', 0, {
      lat: 33.5104,
      lng: 126.4914,
      address: '제주국제공항',
    }),
    item('plan_jeju', 1, 1, '11:30', '흑돼지 점심', 'food', '공항 근처 흑돼지거리, 2인 4만원대', 42000, {
      lat: 33.4996,
      lng: 126.5312,
      address: '제주시',
    }),
    item('plan_jeju', 1, 2, '13:00', '렌터카 픽업', 'move', '반납 시간은 다음 날 14시', 90000, {
      lat: 33.5065,
      lng: 126.493,
      address: '제주공항',
    }),
    item('plan_jeju', 1, 3, '14:30', '협재 해변', 'sight', '에메랄드 물색, 주차장 5분 거리', 0, {
      lat: 33.3941,
      lng: 126.2396,
      address: '협재해수욕장',
      openHours: '09:00~18:00',
    }),
    item('plan_jeju', 1, 4, '17:00', '애월 카페', 'cafe', '바다 보이는 창가 자리', 14000, {
      lat: 33.463,
      lng: 126.309,
      address: '애월읍',
    }),
    item('plan_jeju', 1, 5, '19:30', '고기국수 저녁', 'food', '제주시내 국수거리', 18000, {
      lat: 33.4996,
      lng: 126.5312,
      address: '제주시',
    }),
    item('plan_jeju', 2, 0, '09:30', '성산일출봉', 'sight', '입장 5,000원, 정상까지 40분', 5000, {
      lat: 33.4587,
      lng: 126.9423,
      address: '성산일출봉',
      openHours: '07:30~19:50',
    }),
    item('plan_jeju', 2, 1, '12:00', '해녀의집 점심', 'food', '전복돌솥·해물뚝배기', 30000, {
      lat: 33.458,
      lng: 126.936,
      address: '성산',
    }),
    item('plan_jeju', 2, 2, '14:00', '공항 이동 및 렌터카 반납', 'move', '주유 후 반납, 15:30 이전', 20000, {
      lat: 33.5104,
      lng: 126.4914,
      address: '제주공항',
    }),
  ];

  const members: Member[] = [
    { id: 'mem_o_me', plan_id: 'plan_osaka', name: displayName, is_me: true, is_owner: true },
    { id: 'mem_o_jimin', plan_id: 'plan_osaka', name: '지민', is_me: false },
    { id: 'mem_o_hyunwoo', plan_id: 'plan_osaka', name: '현우', is_me: false },
    { id: 'mem_o_sua', plan_id: 'plan_osaka', name: '수아', is_me: false },
    { id: 'mem_s_me', plan_id: 'plan_seongsu', name: displayName, is_me: true, is_owner: true },
    { id: 'mem_s_jimin', plan_id: 'plan_seongsu', name: '지민', is_me: false },
    { id: 'mem_j_me', plan_id: 'plan_jeju', name: displayName, is_me: true, is_owner: true },
    { id: 'mem_j_mom', plan_id: 'plan_jeju', name: '엄마', is_me: false },
  ];

  const expenses: Expense[] = [
    {
      id: 'exp_o1',
      plan_id: 'plan_osaka',
      payer_id: 'mem_o_me',
      title: '난바 호텔 2박',
      amount: 360000,
      participant_ids: ['mem_o_me', 'mem_o_jimin', 'mem_o_hyunwoo', 'mem_o_sua'],
      category: 'stay',
      created_at: now(),
    },
    {
      id: 'exp_o2',
      plan_id: 'plan_osaka',
      payer_id: 'mem_o_jimin',
      title: '유니버설 스튜디오 티켓 4장',
      amount: 356000,
      participant_ids: ['mem_o_me', 'mem_o_jimin', 'mem_o_hyunwoo', 'mem_o_sua'],
      category: 'etc',
      created_at: now(),
    },
    {
      id: 'exp_o3',
      plan_id: 'plan_osaka',
      payer_id: 'mem_o_hyunwoo',
      title: '첫날 도톤보리 저녁',
      amount: 72000,
      participant_ids: ['mem_o_me', 'mem_o_jimin', 'mem_o_hyunwoo', 'mem_o_sua'],
      category: 'food',
      created_at: now(),
    },
    {
      id: 'exp_o4',
      plan_id: 'plan_osaka',
      payer_id: 'mem_o_sua',
      title: '구로몬 시장 간식 (¥8,000)',
      amount: 75200,
      participant_ids: ['mem_o_me', 'mem_o_sua'],
      category: 'food',
      /* 시드 지출도 결제 당시 값을 남긴다 — 상단 환율 칩(¥100 = 822원)과 75,200원이
         왜 다른지 카드에서 바로 읽히게(v23.30). 8,000 × 9.40 = 75,200 */
      original_amount: 8000,
      original_currency: 'JPY',
      applied_rate: 9.4,
      created_at: now(),
    },
    {
      id: 'exp_s1',
      plan_id: 'plan_seongsu',
      payer_id: 'mem_s_me',
      title: '성수 브런치',
      amount: 36000,
      participant_ids: ['mem_s_me', 'mem_s_jimin'],
      category: 'food',
      created_at: now(),
    },
    {
      id: 'exp_j1',
      plan_id: 'plan_jeju',
      payer_id: 'mem_j_me',
      title: '렌터카 2일',
      amount: 90000,
      participant_ids: ['mem_j_me', 'mem_j_mom'],
      category: 'move',
      created_at: now(),
    },
  ];

  const boards: StashBoard[] = [
    {
      id: 'board_mine',
      owner_id: ownerId,
      name: '내 개인 보관함',
      members: [displayName],
      is_shared: false,
      invite_slug: 'mine-board',
      created_at: now(),
    },
    {
      id: 'board_couple',
      owner_id: ownerId,
      name: `${displayName}♥지민 데이트 보드`,
      members: [displayName, '지민'],
      is_shared: true,
      invite_slug: 'couple-date-board',
      created_at: now(),
    },
    {
      id: 'board_osaka',
      owner_id: ownerId,
      name: '오사카 4인방 보드',
      members: [displayName, '지민', '현우', '수아'],
      is_shared: true,
      invite_slug: 'osaka-four-board',
      created_at: now(),
    },
  ];

  const stashes: StashItem[] = [
    {
      id: 'st1',
      board_id: 'board_couple',
      added_by: '지민',
      region: '성수동',
      name: '성수 뇨끼 & 와인 바',
      category: 'food',
      source: '인스타 릴스',
      memo: '트러플 뇨끼 필수, 5시 오픈런',
      cost: 42000,
      likes: 2,
      lat: 37.5432,
      lng: 127.0578,
      created_at: now(),
    },
    {
      id: 'st2',
      board_id: 'board_couple',
      added_by: displayName,
      region: '성수동',
      name: '대림창고 옆 숨은 LP 카페',
      category: 'cafe',
      source: '블로그 링크',
      memo: '비 오는 날 실내 분위기 최고',
      cost: 16000,
      likes: 2,
      lat: 37.5436,
      lng: 127.0549,
      created_at: now(),
    },
    {
      id: 'st3',
      board_id: 'board_couple',
      added_by: '지민',
      region: '성수동',
      name: '서울숲 한정 향수 팝업',
      category: 'sight',
      source: '화면 캡처',
      memo: '주말 예약제, 무료 시향',
      cost: 0,
      likes: 1,
      lat: 37.5444,
      lng: 127.0412,
      created_at: now(),
    },
    {
      id: 'st4',
      board_id: 'board_osaka',
      added_by: '현우',
      region: '오사카',
      name: '나카자키초 골목 푸딩 카페',
      category: 'cafe',
      source: '유튜브 쇼츠',
      memo: '커스터드 푸딩 오후 3시 매진 주의',
      cost: 9000,
      likes: 3,
      lat: 34.6712,
      lng: 135.5058,
      created_at: now(),
    },
    {
      id: 'st5',
      board_id: 'board_osaka',
      added_by: '지민',
      region: '오사카',
      name: '신사이바시 숨은 야키토리',
      category: 'food',
      source: '인스타 캡처',
      memo: '현지인만 가는 10석 바 테이블',
      cost: 35000,
      likes: 2,
      lat: 34.6741,
      lng: 135.5006,
      created_at: now(),
    },
    {
      id: 'st6',
      board_id: 'board_mine',
      added_by: displayName,
      region: '연남동',
      name: '연남동 혼자 가기 좋은 책바',
      category: 'cafe',
      source: '블로그 링크',
      memo: '조용히 독서하기 좋은 곳',
      cost: 15000,
      likes: 1,
      lat: 37.5623,
      lng: 126.9254,
      created_at: now(),
    },
  ];

  const templates = buildTemplates();

  return { plans, items, members, expenses, boards, stashes, templates };
}
