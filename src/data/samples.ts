import type {
  Expense,
  Member,
  Plan,
  PlanItem,
  PlanPhoto,
  PublicTemplate,
  StashBoard,
  StashItem,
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
  poll: null,
  photos: [],
  live_status: {},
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
      poll: {
        question: 'Day 1 저녁 어디 갈까요?',
        options: [
          { id: 'po_o1', name: '도톤보리 야키니쿠', category: 'food', votes: 2, cost: 45000 },
          { id: 'po_o2', name: '신사이바시 오코노미야키', category: 'food', votes: 1, cost: 22000 },
          { id: 'po_o3', name: '난바 스시 오마카세', category: 'food', votes: 1, cost: 65000 },
        ],
      },
      live_status: { [displayName]: '출발함', 지민: '도착완료', 현우: '준비중', 수아: '준비중' },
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
      poll: {
        question: '저녁 2차 어디로 갈까요?',
        options: [
          { id: 'po_s1', name: '성수 뇨끼 & 와인 바', category: 'food', votes: 2, cost: 42000 },
          { id: 'po_s2', name: '대림창고 옆 숨은 LP 카페', category: 'cafe', votes: 1, cost: 16000 },
        ],
      },
      live_status: { [displayName]: '도착완료', 지민: '출발함' },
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
    { id: 'mem_o_me', plan_id: 'plan_osaka', name: displayName, is_me: true },
    { id: 'mem_o_jimin', plan_id: 'plan_osaka', name: '지민', is_me: false },
    { id: 'mem_o_hyunwoo', plan_id: 'plan_osaka', name: '현우', is_me: false },
    { id: 'mem_o_sua', plan_id: 'plan_osaka', name: '수아', is_me: false },
    { id: 'mem_s_me', plan_id: 'plan_seongsu', name: displayName, is_me: true },
    { id: 'mem_s_jimin', plan_id: 'plan_seongsu', name: '지민', is_me: false },
    { id: 'mem_j_me', plan_id: 'plan_jeju', name: displayName, is_me: true },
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
      created_at: now(),
    },
  ];

  const templatePlan = (
    id: string,
    title: string,
    kind: Plan['kind'],
    destination: string,
    range: number,
    author: string,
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
      clones_count: 0,
      currency: 'KRW',
      exchange_rate: 1,
    });

  const tplItems = (
    planId: string,
    rows: [number, string, string, PlanItem['category'], string, number][],
  ): PlanItem[] =>
    rows.map(([day, time, name, category, memo, cost], idx) => ({
      id: `tpl_${planId}_${idx}`,
      plan_id: planId,
      day_index: day,
      sort_order: idx,
      time,
      title: name,
      category,
      memo,
      address: '',
      cost,
      is_custom_place: true,
      likes: 1,
      lat: null,
      lng: null,
      open_hours: '',
      closed_day: '연중무휴',
      voucher: null,
    }));

  const tplSeongsu = templatePlan('tpl_seongsu_rain', '비 오는 날 성수동 실내 데이트 5시간', 'daily', '성수동', 0, '성수러버');
  const tplBusan = templatePlan('tpl_busan', '부산 해운대·광안리 1박 2일 뚜벅이 코스', 'travel', '부산', 1, '부산토박이');
  const tplTokyo = templatePlan('tpl_tokyo', '도쿄 시부야·시모키타자와 2박 3일 감성 투어', 'travel', '도쿄', 2, '도쿄산책자');

  const templates: PublicTemplate[] = [
    {
      id: 'tpl_seongsu_rain',
      author: '성수러버',
      clones: 142,
      tags: ['실내데이트', '성수동', '뚜벅이'],
      plan: tplSeongsu,
      items: tplItems('tpl_seongsu_rain', [
        [1, '13:00', '성수 연무장길 트러플 파스타', 'food', '지하철역 도보 4분', 38000],
        [1, '15:00', '성수 실내 복합문화전시관', 'sight', '우산 접고 1시간 반 관람', 18000],
        [1, '17:00', '통창 뷰 LP 로스터리 카페', 'cafe', '빗소리 들으며 드립커피', 16000],
      ]),
    },
    {
      id: 'tpl_busan',
      author: '부산토박이',
      clones: 289,
      tags: ['부산1박2일', '오션뷰', '맛집위주'],
      plan: tplBusan,
      items: tplItems('tpl_busan', [
        [1, '12:00', '해운대 전통 돼지국밥', 'food', '수육백반 강추', 14000],
        [1, '14:30', '해운대 블루라인파크 스카이캡슐', 'sight', '미포 → 청사포 사전예약 필수', 35000],
        [1, '19:00', '광안리 드론쇼 & 오션뷰 회센터', 'food', '토요일 저녁 20시 드론쇼', 45000],
        [2, '11:00', '전포 카페거리 브런치 & 소품샵', 'cafe', 'KTX 타기 전 여유 코스', 20000],
      ]),
    },
    {
      id: 'tpl_tokyo',
      author: '도쿄산책자',
      clones: 315,
      tags: ['도쿄', '빈티지', '카페투어'],
      plan: tplTokyo,
      items: tplItems('tpl_tokyo', [
        [1, '13:00', '시부야 스카이 전망대', 'sight', '일몰 시간대 2주 전 예약', 25000],
        [1, '18:00', '오모테산도 숨은 돈카츠 맛집', 'food', '오픈 20분 전 대기 추천', 24000],
        [2, '11:30', '시모키타자와 빈티지샵 & 수프카레', 'sight', '골목길 산책 위주 동선', 30000],
      ]),
    },
  ];

  return { plans, items, members, expenses, boards, stashes, templates };
}
