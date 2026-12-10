export type PlanKind = 'daily' | 'travel';

export type ItemCategory = 'food' | 'cafe' | 'stay' | 'move' | 'sight' | 'etc';

export type ExpenseCategory = 'food' | 'cafe' | 'stay' | 'move' | 'etc';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  provider: 'google' | 'kakao' | 'apple' | 'guest';
  is_guest: boolean;
  /** 고유 @아이디 — 닉네임 기반 초대에 쓴다. 아직 정하지 않았으면 null */
  handle?: string | null;
  /** 최초 닉네임·아이디 설정이 아직 필요함 */
  needs_setup?: boolean;
  /** 여행 패스/체험 종료 시각(계정에 저장된 권한) — 기기를 바꿔도 복원된다 */
  pro_until?: string | null;
  pro_kind?: string | null;
}

/** 닉네임·@아이디 검색 결과 — 이메일 등 민감정보는 서버가 내려보내지 않는다. */
export interface ProfileHit {
  id: string;
  name: string;
  handle: string;
  is_self: boolean;
  /** 공유 시트에서 버튼 상태로 그대로 쓴다 */
  relation_status: 'self' | 'member' | 'invited' | 'available';
}

/** 나에게 온 초대 (홈 '초대받은 일정') */
export interface PlanInvite {
  id: string;
  plan_id: string;
  title: string;
  emoji: string;
  kind: PlanKind;
  start_date: string;
  end_date: string;
  destination: string;
  inviter_name: string;
  inviter_handle?: string | null;
  role: 'member' | 'guide';
  created_at: string;
}

/** 주최자가 보낸 대기 중인 초대 (공유 시트에 표시) */
export interface PendingInvite {
  id: string;
  name: string;
  handle?: string | null;
  role: string;
  created_at: string;
}

export interface InviteResult {
  id: string;
  status: string;
  name: string;
  handle: string;
}


export interface ChecklistEntry {
  id: string;
  text: string;
  done: boolean;
  /** 공용 준비물 담당자 (없으면 공통) */
  assignee?: string;
}

export interface FlightCard {
  id: string;
  code: string;
  airline: string;
  leg: '출국편' | '귀국편' | '경유편';
  dep_airport: string;
  dep_time: string;
  arr_airport: string;
  arr_time: string;
  duration: string;
  gate: string;
  seat: string;
  baggage: string;
  /** 예약번호(PNR) */
  ref: string;
  /** 도착 시각이 실제 운항 정보가 아니라 거리로 추정된 값인가 */
  estimated_arr?: boolean;
}

export interface PinnedInfo {
  id: string;
  label: string;
  value: string;
}

export interface PollOption {
  id: string;
  name: string;
  category: ItemCategory;
  votes: number;
  cost: number;
}

export interface PollBallot {
  /** 표시용 이름 */
  voter: string;
  /** 중복 투표 방지 키 (로그인 사용자 ID) */
  voter_id?: string;
  /** 이 사람이 고른 선택지 (복수 선택이면 여러 개) */
  option_ids: string[];
  voted_at: string;
}

export interface PlanPoll {
  id: string;
  question: string;
  options: PollOption[];
  /** true = 여러 개 선택(복수), false = 하나만 선택(단일) */
  multi: boolean;
  closed: boolean;
  /** 참여자 1인 1표 기록 — 같은 사람의 표는 항상 교체된다 */
  ballots: PollBallot[];
  created_at: string;
}

export type GuestStatus = 'shared' | 'confirmed' | 'moving' | 'arrived';

/** 공유 링크로 초대한 지인과 약속 라이브 상태 */
export interface ShareGuest {
  id: string;
  name: string;
  role: string;
  status: GuestStatus;
  invited_at: string;
  confirmed_at?: string;
}

/** 공개 코스 분류 */
export type TemplateCategory = 'domestic' | 'overseas' | 'date' | 'food' | 'nature';

/**
 * 약속 라이브 한 사람의 상태.
 * 새 형식은 로그인 사용자 ID를 키로 쓰고 값을 객체로 저장한다.
 * ({ [user_id]: { name, status, updated_at } })
 * 예전 데이터는 이름을 키로 상태 문자열만 저장했으므로 읽을 때 함께 처리한다.
 */
export type LiveStatusValue = string | { name?: string; status?: string; updated_at?: string };
export type LiveStatusMap = Record<string, LiveStatusValue>;

export interface PlanPhoto {
  id: string;
  item_id: string | null;
  place_name: string;
  day_index: number;
  uploader: string;
  caption: string;
  orig_kb: number;
  comp_kb: number;
  saved_pct: number;
  width: number;
  height: number;
  data_url: string;
  created_at: string;
}

/** 여행 패스·포토북 등에서 쓰는 바우처 */
export interface Voucher {
  code: string;
  note: string;
  img: string;
  /** 현장에서 사용 완료로 체크했는지 */
  used?: boolean;
}

/** 사전에 없는(전 세계 검색으로 고른) 목적지의 좌표·시간대·국가 정보 — 일정에 함께 저장한다. */
export interface DestinationMeta {
  /** 한국어 도시명 (예: 코론) */
  city: string;
  /** 영문·현지어 도시명 (예: Coron) */
  cityEn: string;
  /** 한국어 나라명 (예: 필리핀) */
  country: string;
  /** 영문 나라명 (예: Philippines) */
  countryEn: string;
  /** ISO2 국가 코드 (예: PH) */
  cc: string;
  flag: string;
  lat: number;
  lng: number;
  /** 좌표로 확정한 현지 시간대(IANA) — 예: 아시아/마닐라 */
  tz: string;
  currency: string;
  zoom?: number;
  driverLang?: string;
  /** 전 세계 검색에서 고른 도시인가(사전 도시는 비운다) */
  dynamic?: boolean;
}

export interface Plan {
  id: string;
  owner_id: string;
  title: string;
  kind: PlanKind;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  destination: string;
  /**
   * 목적지의 좌표·시간대·국가·통화 — 사전에 없는(전 세계 검색으로 고른) 도시일 때 함께 저장한다.
   * 새로고침·다른 기기·공유 링크에서도 그 도시 기준의 현지 시각·지도 중심·날씨가 유지된다.
   * 사전(`data/destinations.ts`)에 있는 도시는 비어 있어도 된다(목적지 문자열로 찾는다).
   */
  destination_meta?: DestinationMeta | null;
  memo: string;
  emoji: string;
  share_slug: string;
  is_public: boolean;
  travel_mode: boolean;
  currency: string;
  exchange_rate: number;
  checklist: ChecklistEntry[];
  /** 목표 예산 (원화 환산 기준) */
  budget_krw: number;
  /** 항공편 번호 카드 */
  flights: FlightCard[];
  /** 최상단 고정 공용 정보 (숙소 비번·와이파이 등) */
  pinned_info: PinnedInfo[];
  /** 후보 장소·메뉴 실시간 투표 (여러 개 가능) */
  polls: PlanPoll[];
  /** 장소 카드별 공용 포토북 */
  photos: PlanPhoto[];
  /** 앨범 대표사진(홈·공유 카드에 쓰는 한 장) */
  cover_photo_id?: string | null;
  /** 약속 라이브: 사용자 ID(레거시는 이름) → 준비중/출발함/도착완료 */
  live_status: LiveStatusMap;
  /** 공유 링크로 초대한 지인 (이름·역할·실시간 상태) */
  share_guests?: ShareGuest[];
  /** 공유 링크 미리보기(수락 전)로 받은 일정 — 민감정보가 빠져 있다 */
  is_preview?: boolean;
  /**
   * 공유 링크 미리보기에서 함께 내려온 장소 목록.
   * 참여자가 아닌 사람은 plan_items 표를 직접 읽을 수 없어(RLS), 미리보기 RPC 가 같이 준다.
   * 참여자·주최자는 표에서 읽으므로 이 값이 없다.
   */
  preview_items?: PlanItem[];
  /** 정산 송금 완료 상태(15명+ 총무 관리) — 기기 로컬이 아니라 일정에 함께 저장된다 */
  split_settled?: Record<string, SettledTransfer>;
  /** 공개 코스 템플릿으로 발행됨 */
  is_public_template: boolean;
  clones_count: number;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  plan_id: string;
  /** 로그인 사용자 ID — 약속 라이브 상태의 키. 초대 전 이름만 등록한 참여자는 null */
  user_id?: string | null;
  name: string;
  is_me: boolean;
  /** 일정을 만든 사람(주최자) 여부 */
  is_owner?: boolean;
  /** owner(인솔자·방장) / guide(가이드·총무) / member(참가자) */
  role?: 'owner' | 'guide' | 'member';
  /** 이 사람의 약속 라이브 상태 — 준비중/출발함/도착완료 (15명+에서도 이 행만 갱신) */
  live_status?: string;
  live_updated_at?: string | null;
  /** 조·호차 태그 (예: 1호차, A조) — 동명이인 구분과 단체 이동에 쓴다 */
  group_tag?: string;
}

/** 인솔자·가이드가 띄우는 단체 공지와 인원 체크(출석·버스 탑승) */
export interface PlanNotice {
  id: string;
  plan_id: string;
  /** notice = 공지 / check = 인원 체크(참가자 1탭 확인) */
  kind: 'notice' | 'check';
  text: string;
  pinned: boolean;
  created_by?: string | null;
  created_at: string;
}

/** 공지·인원 체크를 확인한 참여자 1명 */
export interface NoticeCheck {
  notice_id: string;
  plan_id: string;
  user_id: string;
  checked_by?: string | null;
  checked_at: string;
}

/** 정산 송금 완료(일정 공유 상태) — 키는 "보내는 참여자 id>받는 참여자 id" */
export interface SettledTransfer {
  done_at?: string;
  by?: string | null;
  /** 송금 완료로 표시할 때의 금액(원). 이후 지출이 바뀌어 금액이 달라지면 다시 확인이 필요하다(v23.12). */
  amount?: number;
}

export interface PlanItem {
  id: string;
  plan_id: string;
  day_index: number;
  sort_order: number;
  /** HH:mm — 빈 문자열이면 '시간 미정'(사용자가 나중에 정할 수 있다) */
  time: string;
  title: string;
  /** 내장(샘플) 코스의 영문 장소명 — 사용자가 적은 장소에는 없다(v23.12) */
  titleEn?: string;
  /** 내장 코스의 영문 메모 — EN 화면에서 코스를 퍼올 때 쓴다(v23.13) */
  memoEn?: string;
  category: ItemCategory;
  memo: string;
  address: string;
  cost: number;
  is_custom_place: boolean;
  likes: number;
  lat: number | null;
  lng: number | null;
  /** 현지어로 적은 주소 — 기사님께 보여줄 때 우선 쓴다(없으면 address) */
  local_address?: string;
  /** 영업시간 (예: 11:00~21:00) */
  open_hours: string;
  /** 휴무 요일 (월~일, 연중무휴) */
  closed_day: string;
  /** 예약 바우처 지갑 */
  voucher: Voucher | null;
  /** 상호가 없는 위치에 남기는 메모 핀(📝) — 지도에 점선 번호 대신 메모 핀으로 표시 */
  memo_pin?: boolean;
  /** 항공편 카드에서 자동 추가된 공항 일정이면 그 카드 id (중복 방지 키) */
  flight_id?: string | null;
  /** dep = 출발 공항, arr = 도착 공항 */
  flight_leg?: 'dep' | 'arr' | null;
}

/** 일정 항목별 한 줄 코멘트 — 카드의 💬 뱃지에서 경량 시트로 읽고 쓴다 */
export interface PlanItemComment {
  id: string;
  plan_id: string;
  item_id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

/** 지도에 없는 나만의 장소(카페·맛집·숙소 등) — 사용자별 저장 */
export interface SavedPlace {
  id: string;
  user_id: string;
  name: string;
  category: ItemCategory;
  memo: string;
  address: string;
  /** 현지어 주소(기사님께 보여주기) */
  local_address?: string;
  region: string;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface NewSavedPlace {
  name: string;
  category: ItemCategory;
  memo?: string;
  address?: string;
  local_address?: string;
  region?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface Expense {
  id: string;
  plan_id: string;
  payer_id: string;
  title: string;
  amount: number;
  participant_ids: string[];
  category: ExpenseCategory;
  /** 균등 N빵(equal) / 참여자별 직접 금액(exact, 차등·단독 부담) */
  split_mode?: 'equal' | 'exact';
  /** split_mode === 'exact'일 때 멤버별 부담액(원화) */
  exact_amounts?: Record<string, number>;
  /** 결제했을 때의 현지 통화 금액 (예: 3500) */
  original_amount?: number;
  /** 결제 통화 (예: JPY) */
  original_currency?: string;
  /** 지출 시점에 적용한 환율 스냅샷(1단위 → 원). 나중에 환율을 바꿔도 유지된다. */
  applied_rate?: number;
  created_at: string;
}

export interface NewPlanItem {
  day_index: number;
  /** HH:mm — 비우면 '시간 미정'으로 저장되고 그날 맨 뒤에 붙는다 */
  time?: string;
  title: string;
  category: ItemCategory;
  memo?: string;
  address?: string;
  /** 현지어 주소 — 기사님께 보여줄 때 우선 사용 */
  local_address?: string;
  cost?: number;
  is_custom_place?: boolean;
  lat?: number | null;
  lng?: number | null;
  open_hours?: string;
  closed_day?: string;
  /** 메모 핀(상호 없는 위치 메모) 여부 */
  memo_pin?: boolean;
  /** 항공편 카드에서 자동 추가되는 공항 일정 표식 */
  flight_id?: string | null;
  flight_leg?: 'dep' | 'arr' | null;
}

export interface GeneratedItem {
  day_index: number;
  time: string;
  title: string;
  category: ItemCategory;
  memo: string;
  cost: number;
}

export interface GeneratedPlan {
  title: string;
  destination: string;
  summary: string;
  items: GeneratedItem[];
  /** 실제 Gemini(Edge Function) 응답인지, 앱 내 규칙 기반 생성기 결과인지 */
  source?: 'gemini' | 'local';
  /** 앱 내 생성기로 대체한 이유 — 화면에서 한 줄로 알려 준다. */
  fallback_reason?: 'offline' | 'quota' | 'server';
}

/** 커플·친구 공동 던져두기 보드 */
export interface StashBoard {
  id: string;
  owner_id: string;
  name: string;
  members: string[];
  is_shared: boolean;
  invite_slug: string;
  created_at: string;
  /** 초대 미리보기에서만 내려오는 보드 주인 표시 이름 */
  owner_name?: string;
  /** 초대 미리보기에서만 내려오는 담긴 장소 수 */
  item_count?: number;
}

/** 던져두기 보관함에 저장된 장소·링크 */
export interface StashItem {
  id: string;
  board_id: string;
  added_by: string;
  region: string;
  name: string;
  category: ItemCategory;
  source: string;
  memo: string;
  cost: number;
  likes: number;
  /** 지도에서 핀으로 찍은 위치 */
  lat?: number | null;
  lng?: number | null;
  created_at: string;
}

/** 공개 코스 템플릿 (퍼가기) */
export interface PublicTemplate {
  id: string;
  author: string;
  clones: number;
  tags: string[];
  category?: TemplateCategory;
  region?: string;
  created_at?: string;
  plan: Plan;
  items: PlanItem[];
  /** 내장(샘플) 코스의 영문 제목 — 사용자가 만든 코스에는 없다(작성 문구 그대로 보여 준다). v23.12 */
  titleEn?: string;
  /** 내장 코스의 영문 지역명 */
  regionEn?: string;
  /** 내장 코스의 영문 태그 */
  tagsEn?: string[];
}

export const CATEGORY_META: Record<
  ItemCategory,
  { label: string; emoji: string; badge: string; dot: string }
> = {
  food: { label: '식당', emoji: '🍜', badge: 'bg-[#FFF1E8] text-[#E8590C]', dot: '#F97316' },
  cafe: { label: '카페', emoji: '☕', badge: 'bg-[#F4EDE4] text-[#8A5A2B]', dot: '#A16207' },
  stay: { label: '숙소', emoji: '🛏️', badge: 'bg-[#EEEAFE] text-[#6741D9]', dot: '#7C3AED' },
  move: { label: '이동', emoji: '🚕', badge: 'bg-[#E9F2FF] text-[#1B6BE8]', dot: '#3186FF' },
  sight: { label: '명소', emoji: '📸', badge: 'bg-[#E8F7EF] text-[#0F8A4B]', dot: '#12B76A' },
  etc: { label: '기타', emoji: '📌', badge: 'bg-[#F2F4F6] text-[#4E5968]', dot: '#8B95A1' },
};

export const CATEGORY_ORDER: ItemCategory[] = ['food', 'cafe', 'stay', 'move', 'sight', 'etc'];

export const EXPENSE_CATEGORY_META: Record<ExpenseCategory, { label: string; bar: string; dot: string }> = {
  food: { label: '식비', bar: 'bg-orange-500', dot: '#F97316' },
  cafe: { label: '카페', bar: 'bg-amber-400', dot: '#FBBF24' },
  stay: { label: '숙박', bar: 'bg-purple-500', dot: '#A855F7' },
  move: { label: '교통', bar: 'bg-emerald-500', dot: '#10B981' },
  etc: { label: '쇼핑·기타', bar: 'bg-slate-400', dot: '#94A3B8' },
};

export const CURRENCY_RATES: Record<string, { label: string; rate: number; symbol: string }> = {
  KRW: { label: '대한민국 원', rate: 1, symbol: '₩' },
  JPY: { label: '일본 엔', rate: 9.4, symbol: '¥' },
  USD: { label: '미국 달러', rate: 1380, symbol: '$' },
  EUR: { label: '유로', rate: 1490, symbol: '€' },
  CNY: { label: '중국 위안', rate: 190, symbol: '¥' },
  THB: { label: '태국 바트', rate: 39, symbol: '฿' },
  VND: { label: '베트남 동', rate: 0.055, symbol: '₫' },
  TWD: { label: '대만 달러', rate: 43, symbol: 'NT$' },
  HKD: { label: '홍콩 달러', rate: 176, symbol: 'HK$' },
  SGD: { label: '싱가포르 달러', rate: 1030, symbol: 'S$' },
  GBP: { label: '영국 파운드', rate: 1790, symbol: '£' },
  AUD: { label: '호주 달러', rate: 900, symbol: 'A$' },
  NZD: { label: '뉴질랜드 달러', rate: 830, symbol: 'NZ$' },
  PHP: { label: '필리핀 페소', rate: 24, symbol: '₱' },
  MYR: { label: '말레이시아 링깃', rate: 320, symbol: 'RM' },
  IDR: { label: '인도네시아 루피아', rate: 0.085, symbol: 'Rp' },
  AED: { label: '아랍에미리트 디르함', rate: 376, symbol: 'د.إ' },
  TRY: { label: '튀르키예 리라', rate: 35, symbol: '₺' },
  CAD: { label: '캐나다 달러', rate: 990, symbol: 'C$' },
  CHF: { label: '스위스 프랑', rate: 1730, symbol: 'CHF' },
  CZK: { label: '체코 코루나', rate: 62, symbol: 'Kč' },
  DKK: { label: '덴마크 크로네', rate: 200, symbol: 'kr' },
  SEK: { label: '스웨덴 크로나', rate: 130, symbol: 'kr' },
  PLN: { label: '폴란드 즈워티', rate: 345, symbol: 'zł' },
  HUF: { label: '헝가리 포린트', rate: 3.8, symbol: 'Ft' },
  RUB: { label: '러시아 루블', rate: 15, symbol: '₽' },
  NOK: { label: '노르웨이 크로네', rate: 130, symbol: 'kr' },
  EGP: { label: '이집트 파운드', rate: 28, symbol: 'E£' },
  MXN: { label: '멕시코 페소', rate: 75, symbol: 'MX$' },
  /* ── v22.5: 전 세계 도시를 고를 수 있게 되면서 여행지 통화를 빠짐없이 채웠다.
     (없는 통화는 환율이 1원으로 잡혀 'R$300 → 300원' 같은 엉뚱한 계산이 됐다) */
  BRL: { label: '브라질 헤알', rate: 250, symbol: 'R$' },
  ARS: { label: '아르헨티나 페소', rate: 1.1, symbol: 'AR$' },
  CLP: { label: '칠레 페소', rate: 1.45, symbol: 'CLP$' },
  COP: { label: '콜롬비아 페소', rate: 0.35, symbol: 'COL$' },
  PEN: { label: '페루 솔', rate: 390, symbol: 'S/' },
  CRC: { label: '코스타리카 콜론', rate: 2.7, symbol: '₡' },
  PAB: { label: '파나마 발보아', rate: 1380, symbol: 'B/.' },
  BMD: { label: '버뮤다 달러', rate: 1380, symbol: 'BD$' },
  INR: { label: '인도 루피', rate: 16, symbol: '₹' },
  NPR: { label: '네팔 루피', rate: 10, symbol: 'Rs' },
  PKR: { label: '파키스탄 루피', rate: 4.9, symbol: '₨' },
  BDT: { label: '방글라데시 타카', rate: 11.5, symbol: '৳' },
  LKR: { label: '스리랑카 루피', rate: 4.6, symbol: 'Rs' },
  MVR: { label: '몰디브 루피아', rate: 89, symbol: 'Rf' },
  KHR: { label: '캄보디아 리엘', rate: 0.34, symbol: '៛' },
  LAK: { label: '라오스 키프', rate: 0.064, symbol: '₭' },
  MMK: { label: '미얀마 짯', rate: 0.65, symbol: 'K' },
  MNT: { label: '몽골 투그릭', rate: 0.4, symbol: '₮' },
  KZT: { label: '카자흐스탄 텡게', rate: 2.6, symbol: '₸' },
  UZS: { label: '우즈베키스탄 숨', rate: 0.11, symbol: "so'm" },
  ZAR: { label: '남아프리카 랜드', rate: 75, symbol: 'R' },
  MAD: { label: '모로코 디르함', rate: 140, symbol: 'MAD' },
  TND: { label: '튀니지 디나르', rate: 440, symbol: 'د.ت' },
  DZD: { label: '알제리 디나르', rate: 10.3, symbol: 'دج' },
  KES: { label: '케냐 실링', rate: 10.7, symbol: 'KSh' },
  TZS: { label: '탄자니아 실링', rate: 0.52, symbol: 'TSh' },
  ETB: { label: '에티오피아 비르', rate: 24, symbol: 'Br' },
  NGN: { label: '나이지리아 나이라', rate: 0.9, symbol: '₦' },
  GHS: { label: '가나 세디', rate: 92, symbol: '₵' },
  XOF: { label: '서아프리카 프랑', rate: 2.3, symbol: 'CFA' },
  MUR: { label: '모리셔스 루피', rate: 30, symbol: '₨' },
  SCR: { label: '세이셸 루피', rate: 95, symbol: '₨' },
  ISK: { label: '아이슬란드 크로나', rate: 9.8, symbol: 'kr' },
  RON: { label: '루마니아 레우', rate: 300, symbol: 'lei' },
  RSD: { label: '세르비아 디나르', rate: 12.5, symbol: 'din' },
  UAH: { label: '우크라이나 흐리브냐', rate: 33, symbol: '₴' },
  GEL: { label: '조지아 라리', rate: 510, symbol: '₾' },
  AMD: { label: '아르메니아 드람', rate: 3.5, symbol: '֏' },
  AZN: { label: '아제르바이잔 마나트', rate: 810, symbol: '₼' },
  QAR: { label: '카타르 리얄', rate: 380, symbol: 'ر.ق' },
  SAR: { label: '사우디 리얄', rate: 368, symbol: '﷼' },
  KWD: { label: '쿠웨이트 디나르', rate: 4490, symbol: 'د.ك' },
  BHD: { label: '바레인 디나르', rate: 3660, symbol: '.د.ب' },
  OMR: { label: '오만 리알', rate: 3580, symbol: 'ر.ع.' },
  JOD: { label: '요르단 디나르', rate: 1950, symbol: 'د.ا' },
  ILS: { label: '이스라엘 셰켈', rate: 380, symbol: '₪' },
  IRR: { label: '이란 리알', rate: 0.03, symbol: '﷼' },
  IQD: { label: '이라크 디나르', rate: 1.05, symbol: 'ع.د' },
  CUP: { label: '쿠바 페소', rate: 57, symbol: '₱' },
  MOP: { label: '마카오 파타카', rate: 172, symbol: 'MOP$' },
  FJD: { label: '피지 달러', rate: 610, symbol: 'FJ$' },
  XPF: { label: '프랑스령 폴리네시아 프랑', rate: 12.3, symbol: '₣' },
  /* 작은 나라·섬나라 통화 — 여행지로 고를 수 있는 곳은 환율이 있어야 원화 환산이 맞는다. */
  ALL: { label: '알바니아 레크', rate: 14.5, symbol: 'L' },
  BAM: { label: '보스니아 마르크', rate: 762, symbol: 'KM' },
  MKD: { label: '북마케도니아 데나르', rate: 24, symbol: 'ден' },
  BOB: { label: '볼리비아 볼리비아노', rate: 200, symbol: 'Bs' },
  UYU: { label: '우루과이 페소', rate: 34, symbol: '$U' },
  VES: { label: '베네수엘라 볼리바르', rate: 2.2, symbol: 'Bs.S' },
  DOP: { label: '도미니카 페소', rate: 23, symbol: 'RD$' },
  GTQ: { label: '과테말라 케찰', rate: 180, symbol: 'Q' },
  HNL: { label: '온두라스 렘피라', rate: 56, symbol: 'L' },
  NIO: { label: '니카라과 코르도바', rate: 37, symbol: 'C$' },
  JMD: { label: '자메이카 달러', rate: 8.8, symbol: 'J$' },
  TTD: { label: '트리니다드 달러', rate: 203, symbol: 'TT$' },
  BZD: { label: '벨리즈 달러', rate: 690, symbol: 'BZ$' },
  KYD: { label: '케이맨 달러', rate: 1650, symbol: 'CI$' },
  BSD: { label: '바하마 달러', rate: 1380, symbol: 'B$' },
  LBP: { label: '레바논 파운드', rate: 15.4, symbol: 'ل.ل' },
  SYP: { label: '시리아 파운드', rate: 106, symbol: '£S' },
  BND: { label: '브루나이 달러', rate: 1030, symbol: 'B$' },
  BTN: { label: '부탄 눌트럼', rate: 16.5, symbol: 'Nu.' },
  KGS: { label: '키르기스스탄 솜', rate: 15.8, symbol: 'с' },
  TJS: { label: '타지키스탄 소모니', rate: 127, symbol: 'SM' },
  TMT: { label: '투르크메니스탄 마나트', rate: 394, symbol: 'm' },
  PGK: { label: '파푸아뉴기니 키나', rate: 350, symbol: 'K' },
  TOP: { label: '통가 파앙가', rate: 580, symbol: 'T$' },
  VUV: { label: '바누아투 바투', rate: 11.6, symbol: 'VT' },
  WST: { label: '사모아 탈라', rate: 500, symbol: 'WS$' },
  SBD: { label: '솔로몬 달러', rate: 165, symbol: 'SI$' },
  UGX: { label: '우간다 실링', rate: 0.37, symbol: 'USh' },
  RWF: { label: '르완다 프랑', rate: 1.0, symbol: 'FRw' },
  ZMW: { label: '잠비아 콰차', rate: 51, symbol: 'ZK' },
  MWK: { label: '말라위 콰차', rate: 0.8, symbol: 'MK' },
  MZN: { label: '모잠비크 메티칼', rate: 21.6, symbol: 'MT' },
  NAD: { label: '나미비아 달러', rate: 75, symbol: 'N$' },
  BWP: { label: '보츠와나 풀라', rate: 100, symbol: 'P' },
  LSL: { label: '레소토 로티', rate: 75, symbol: 'L' },
  SZL: { label: '에스와티니 릴랑게니', rate: 75, symbol: 'E' },
  AOA: { label: '앙골라 콴자', rate: 1.5, symbol: 'Kz' },
  CDF: { label: '콩고 프랑', rate: 0.48, symbol: 'FC' },
  XAF: { label: '중앙아프리카 프랑', rate: 2.3, symbol: 'FCFA' },
  MGA: { label: '마다가스카르 아리아리', rate: 0.3, symbol: 'Ar' },
  XCD: { label: '동카리브 달러', rate: 510, symbol: 'EC$' },
};

export const LIVE_STATUSES = ['준비중', '출발함', '도착완료'] as const;

export const GUEST_STATUS_META: Record<GuestStatus, { label: string; short: string; chip: string; dot: string }> = {
  shared: {
    label: '공유됨 · 확인 대기',
    short: '확인 대기',
    chip: 'bg-[#FFF6E5] text-[#9A6A00] border-[#F5E0AE]',
    dot: '#D97706',
  },
  confirmed: {
    label: '확인함 · 참여 확정',
    short: '확인함',
    chip: 'bg-brand-50 text-brand border-brand-200',
    dot: '#3186FF',
  },
  moving: {
    label: '이동 중',
    short: '이동 중',
    chip: 'bg-[#EEF0FF] text-[#4B45C6] border-[#D8DBFF]',
    dot: '#6C5CE7',
  },
  arrived: {
    label: '도착',
    short: '도착',
    chip: 'bg-[#E8F7EF] text-[#0F8A4B] border-[#BFE8D2]',
    dot: '#12B76A',
  },
};

export const GUEST_STATUS_ORDER: GuestStatus[] = ['shared', 'confirmed', 'moving', 'arrived'];

export const TEMPLATE_CATEGORY_META: Record<TemplateCategory, { label: string; en: string; emoji: string }> = {
  domestic: { label: '국내여행', en: 'Korea', emoji: '🇰🇷' },
  overseas: { label: '해외여행', en: 'Overseas', emoji: '✈️' },
  date: { label: '데이트·나들이', en: 'Date & outing', emoji: '💛' },
  food: { label: '맛집·카페', en: 'Food & café', emoji: '🍽️' },
  nature: { label: '힐링·자연', en: 'Nature', emoji: '🌿' },
};
