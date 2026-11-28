export type PlanKind = 'daily' | 'travel';

export type ItemCategory = 'food' | 'cafe' | 'stay' | 'move' | 'sight' | 'etc';

export type ExpenseCategory = 'food' | 'cafe' | 'stay' | 'move' | 'etc';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  provider: 'google' | 'kakao' | 'apple' | 'guest';
  is_guest: boolean;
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

export interface PlanPoll {
  question: string;
  options: PollOption[];
}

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

export interface Voucher {
  code: string;
  note: string;
  img: string;
}

export interface Plan {
  id: string;
  owner_id: string;
  title: string;
  kind: PlanKind;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  destination: string;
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
  /** 후보 장소 실시간 투표 */
  poll: PlanPoll | null;
  /** 장소 카드별 공용 포토북 */
  photos: PlanPhoto[];
  /** 약속 라이브: 멤버 이름 → 준비중/출발함/도착완료 */
  live_status: Record<string, string>;
  /** 공개 코스 템플릿으로 발행됨 */
  is_public_template: boolean;
  clones_count: number;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  plan_id: string;
  name: string;
  is_me: boolean;
}

export interface PlanItem {
  id: string;
  plan_id: string;
  day_index: number;
  sort_order: number;
  time: string; // HH:mm
  title: string;
  category: ItemCategory;
  memo: string;
  address: string;
  cost: number;
  is_custom_place: boolean;
  likes: number;
  lat: number | null;
  lng: number | null;
  /** 영업시간 (예: 11:00~21:00) */
  open_hours: string;
  /** 휴무 요일 (월~일, 연중무휴) */
  closed_day: string;
  /** 예약 바우처 지갑 */
  voucher: Voucher | null;
}

export interface Expense {
  id: string;
  plan_id: string;
  payer_id: string;
  title: string;
  amount: number;
  participant_ids: string[];
  category: ExpenseCategory;
  created_at: string;
}

export interface NewPlanItem {
  day_index: number;
  time: string;
  title: string;
  category: ItemCategory;
  memo?: string;
  address?: string;
  cost?: number;
  is_custom_place?: boolean;
  lat?: number | null;
  lng?: number | null;
  open_hours?: string;
  closed_day?: string;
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
  created_at: string;
}

/** 공개 코스 템플릿 (퍼가기) */
export interface PublicTemplate {
  id: string;
  author: string;
  clones: number;
  tags: string[];
  plan: Plan;
  items: PlanItem[];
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
};

export const LIVE_STATUSES = ['준비중', '출발함', '도착완료'] as const;
