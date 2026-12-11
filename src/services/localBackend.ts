import type {
  AppUser,
  Expense,
  Member,
  NewPlanItem,
  NoticeCheck,
  Plan,
  PlanItem,
  PlanItemComment,
  PlanNotice,
  PublicTemplate,
  SavedPlace,
  NewSavedPlace,
  SettledTransfer,
  ShareGuest,
  StashBoard,
  StashItem,
} from '../types';
import { buildSeed } from '../data/samples';
import { slugifyAscii, uid } from '../lib/format';
import { currencyForDestination, rateForCurrency } from '../lib/planCurrency';
import { rememberFromMeta } from '../data/dynamicDestinations';
import { todayISO, isISODate } from '../lib/date';
import { normalizePolls, castBallot, freshPollsForCopy } from '../lib/polls';
import { liveStatusOf, withLiveStatus } from '../lib/liveStatus';
import { parseMapLinkClient } from '../lib/mapLinks';
import { orderWithTimePlacement } from '../lib/timeOrder';
import type { AddStashInput, AuthProvider, Backend, CreatePlanInput, PlanPatch } from './types';
import { getLang } from '../lib/i18n';
import { copyNoteLabel, copyReadyItems, copyReadySource, copySourceNote, copySuffix } from '../lib/planCopy';

const STATE_KEY = 'moaplan.demo.state.v2';
const LEGACY_KEY = 'moaplan.demo.state.v1';
const SESSION_KEY = 'moaplan.demo.session.v1';
const PROFILE_KEY = 'moaplan.demo.profile.v1';

/** 데모에서 마지막으로 정한 닉네임·아이디(로그아웃 후 다시 들어와도 유지) */
function readDemoProfile(): { name: string; handle: string } | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string; handle?: string };
    if (!parsed.handle) return null;
    return { name: parsed.name || '나', handle: parsed.handle };
  } catch {
    return null;
  }
}

function writeDemoProfile(name: string, handle: string) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, handle }));
  } catch {
    /* 저장 실패는 무시 */
  }
}

interface DemoSession {
  provider: 'google' | 'kakao' | 'apple' | 'guest';
  name: string;
  email: string;
  id: string;
  handle?: string | null;
}

/** 데모에서 @아이디로 초대할 수 있는 가상의 친구들 */
const DEMO_PEOPLE: { id: string; name: string; handle: string }[] = [
  { id: 'u_demo_minsu', name: '민수', handle: 'minsu' },
  { id: 'u_demo_jimin', name: '지민', handle: 'jimin' },
  { id: 'u_demo_hyunwoo', name: '현우', handle: 'hyunwoo' },
  { id: 'u_demo_sujin', name: '수진', handle: 'sujin' },
];

interface DemoInvite {
  id: string;
  plan_id: string;
  inviter_id: string;
  inviter_name: string;
  inviter_handle: string;
  invitee_id: string;
  invitee_name: string;
  invitee_handle: string;
  role: 'member' | 'guide';
  status: 'pending' | 'accepted' | 'declined' | 'canceled';
  created_at: string;
}

interface DemoState {
  seeded: boolean;
  plans: Plan[];
  items: PlanItem[];
  /** 일정 항목별 한 줄 코멘트(없던 저장소도 읽히도록 선택 필드) */
  itemComments?: PlanItemComment[];
  members: Member[];
  expenses: Expense[];
  liked: string[];
  boards: StashBoard[];
  stashes: StashItem[];
  savedPlaces: SavedPlace[];
  templates: PublicTemplate[];
  notices: PlanNotice[];
  noticeChecks: NoticeCheck[];
  invites: DemoInvite[];
}

const DEMO_ID = 'u_demo_moa';

function emptyState(): DemoState {
  return {
    seeded: false,
    plans: [],
    items: [],
    members: [],
    expenses: [],
    liked: [],
    boards: [],
    stashes: [],
    savedPlaces: [],
    templates: [],
    notices: [],
    noticeChecks: [],
    invites: [],
  };
}

/** 예전 데모 데이터에 새 필드 기본값을 채운다. */
function normalizePlan(raw: Plan): Plan {
  // 백업 복원·구버전 데이터에 원소가 null 이거나 날짜가 빈 일정이 있어도
  // 화면이 멈추지 않게 기본값을 채운다(없으면 일정 전체를 못 읽어 샘플만 남았다 — v23.14).
  const row = (raw && typeof raw === 'object' ? raw : {}) as Plan;
  const start = isISODate(row.start_date) ? row.start_date : todayISO();
  const end = isISODate(row.end_date) ? row.end_date : start;
  return {
    ...row,
    id: typeof row.id === 'string' && row.id ? row.id : uid('plan'),
    title: typeof row.title === 'string' ? row.title : '내 일정',
    kind: row.kind === 'daily' || row.kind === 'travel' ? row.kind : 'daily',
    start_date: start,
    end_date: end < start ? start : end,
    destination: typeof row.destination === 'string' ? row.destination : '',
    memo: typeof row.memo === 'string' ? row.memo : '',
    budget_krw: typeof row.budget_krw === 'number' ? row.budget_krw : 0,
    // 목록 안의 null·원시값 원소는 버린다 — 그 하나로 화면 전체가 죽는다(v23.15).
    flights: (Array.isArray(row.flights) ? row.flights : []).filter((f) => f && typeof f === 'object'),
    pinned_info: (Array.isArray(row.pinned_info) ? row.pinned_info : []).filter((p) => p && typeof p === 'object'),
    polls: normalizePolls(row as unknown as { polls?: unknown; poll?: unknown }),
    photos: Array.isArray(row.photos) ? row.photos : [],
    live_status: row.live_status ?? {},
    share_guests: Array.isArray(row.share_guests) ? row.share_guests : [],
    split_settled:
      row.split_settled && typeof row.split_settled === 'object' && !Array.isArray(row.split_settled)
        ? row.split_settled
        : {},
    is_public_template: Boolean(row.is_public_template),
    clones_count: Number.isFinite(Number(row.clones_count)) ? Number(row.clones_count) : 0,
    cover_photo_id:
      row.cover_photo_id && (row.photos ?? []).some((p) => p.id === row.cover_photo_id) ? row.cover_photo_id : null,
    checklist: (Array.isArray(row.checklist) ? row.checklist : [])
      .filter((c) => c != null)
      .map((c) => (typeof c === 'object' ? { ...c, assignee: c.assignee ?? '공통' } : { id: uid('ck'), text: String(c), done: false, assignee: '공통' })),
  };
}

function normalizeItem(raw: PlanItem): PlanItem {
  const row = (raw && typeof raw === 'object' ? raw : {}) as PlanItem;
  return {
    ...row,
    id: typeof row.id === 'string' && row.id ? row.id : uid('item'),
    day_index: Number.isFinite(Number(row.day_index)) && Number(row.day_index) >= 1 ? Math.round(Number(row.day_index)) : 1,
    sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
    time: typeof row.time === 'string' ? row.time : '',
    title: row.title ?? '',
    memo: row.memo ?? '',
    address: row.address ?? '',
    cost: Number.isFinite(Number(row.cost)) ? Number(row.cost) : 0,
    lat: typeof row.lat === 'number' ? row.lat : null,
    lng: typeof row.lng === 'number' ? row.lng : null,
    open_hours: row.open_hours ?? '',
    closed_day: row.closed_day ?? '연중무휴',
    local_address: row.local_address ?? '',
    voucher: row.voucher ?? null,
    memo_pin: Boolean(row.memo_pin),
    flight_id: row.flight_id ?? null,
    flight_leg: row.flight_leg ?? null,
  };
}

function normalizeExpense(raw: Expense): Expense {
  const row = (raw && typeof raw === 'object' ? raw : {}) as Expense;
  const amount = Number(row.amount);
  return {
    ...row,
    id: typeof row.id === 'string' && row.id ? row.id : uid('exp'),
    payer_id: typeof row.payer_id === 'string' ? row.payer_id : '',
    title: typeof row.title === 'string' ? row.title : '',
    // 문자열 금액('12000')은 정산에서 '012000' 으로 이어 붙어 합계를 깨뜨렸다(v23.14).
    amount: Number.isFinite(amount) ? amount : 0,
    participant_ids: Array.isArray(row.participant_ids) ? row.participant_ids.filter((id) => typeof id === 'string') : [],
    category: row.category ?? 'etc',
    split_mode: row.split_mode === 'exact' ? 'exact' : 'equal',
    exact_amounts: row.exact_amounts && typeof row.exact_amounts === 'object' ? row.exact_amounts : undefined,
    applied_rate: typeof row.applied_rate === 'number' ? row.applied_rate : undefined,
    original_amount: typeof row.original_amount === 'number' ? row.original_amount : undefined,
    original_currency: row.original_currency ?? undefined,
  };
}

function normalizeMember(raw: Member): Member {
  const row = (raw && typeof raw === 'object' ? raw : {}) as Member;
  return {
    ...row,
    id: typeof row.id === 'string' && row.id ? row.id : uid('member'),
    plan_id: typeof row.plan_id === 'string' ? row.plan_id : '',
    name: typeof row.name === 'string' && row.name ? row.name : '참가자',
    is_me: Boolean(row.is_me),
    role: row.role === 'owner' || row.role === 'guide' ? row.role : 'member',
    live_status: row.live_status ?? '준비중',
    live_updated_at: row.live_updated_at ?? null,
    group_tag: row.group_tag ?? '',
  };
}

function normalizeStash(raw: StashItem): StashItem {
  const row = (raw && typeof raw === 'object' ? raw : {}) as StashItem;
  return {
    ...row,
    lat: typeof row.lat === 'number' ? row.lat : null,
    lng: typeof row.lng === 'number' ? row.lng : null,
  };
}

/** 오늘이 일정 기간 안이면 지인 상태를 '이동 중'으로 올린다. */
function guestStatusFor(plan: Plan): ShareGuest['status'] {
  const today = todayISO();
  return plan.start_date <= today && today <= plan.end_date ? 'moving' : 'confirmed';
}

function readState(): DemoState {
  try {
    const raw = localStorage.getItem(STATE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    return {
      ...emptyState(),
      ...parsed,
      plans: (Array.isArray(parsed.plans) ? parsed.plans : []).map(normalizePlan),
      items: (Array.isArray(parsed.items) ? parsed.items : []).map(normalizeItem),
      members: (Array.isArray(parsed.members) ? parsed.members : []).map(normalizeMember),
      expenses: (Array.isArray(parsed.expenses) ? parsed.expenses : []).map(normalizeExpense),
      invites: (Array.isArray(parsed.invites) ? parsed.invites : []).filter((row) => row && typeof row === 'object'),
      itemComments: (Array.isArray(parsed.itemComments) ? parsed.itemComments : []).filter((row) => row && typeof row === 'object'),
      notices: (Array.isArray(parsed.notices) ? parsed.notices : []).filter((row) => row && typeof row === 'object'),
      noticeChecks: (Array.isArray(parsed.noticeChecks) ? parsed.noticeChecks : []).filter((row) => row && typeof row === 'object'),
      boards: (Array.isArray(parsed.boards) ? parsed.boards : []).filter((row) => row && typeof row === 'object'),
      stashes: (Array.isArray(parsed.stashes) ? parsed.stashes : []).map(normalizeStash),
      savedPlaces: (Array.isArray(parsed.savedPlaces) ? parsed.savedPlaces : [])
        .filter((place) => place && typeof place === 'object')
        .map((place) => ({
          ...place,
          memo: place.memo ?? '',
          address: place.address ?? '',
          local_address: place.local_address ?? '',
          region: place.region ?? '',
          lat: typeof place.lat === 'number' ? place.lat : null,
          lng: typeof place.lng === 'number' ? place.lng : null,
        })),
      templates: (Array.isArray(parsed.templates) ? parsed.templates : [])
        .filter((t) => t && typeof t === 'object')
        .map((t) => ({
          ...t,
          plan: normalizePlan(t.plan),
          items: (Array.isArray(t.items) ? t.items : []).map(normalizeItem),
        })),
    } as DemoState;
  } catch {
    return emptyState();
  }
}

function writeState(state: DemoState) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function readSession(): DemoSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as DemoSession) : null;
  } catch {
    return null;
  }
}

function sessionToUser(session: DemoSession): AppUser {
  return {
    id: session.id,
    name: session.name,
    email: session.email,
    provider: session.provider,
    is_guest: session.provider === 'guest',
    handle: session.handle ?? null,
    needs_setup: !session.handle,
  };
}

function ensureSeed(state: DemoState, name: string): DemoState {
  if (state.seeded) return state;
  const seed = buildSeed(DEMO_ID, name);
  const next: DemoState = {
    ...state,
    ...seed,
    seeded: true,
    liked: state.liked,
  };
  writeState(next);
  return next;
}

function currentUserName(): string {
  const s = readSession();
  if (!s) return '나';
  const name = (s.name ?? '').trim();
  if (!name) return '나';
  // 익명 게스트가 일행에게 보일 이름을 직접 정하지 않았을 때만 '나'로 부른다.
  if (s.provider === 'guest' && (name === '게스트' || name === '나')) return '나';
  return name;
}

function sortItems(items: PlanItem[]): PlanItem[] {
  return [...items].sort((a, b) => {
    if (a.day_index !== b.day_index) return a.day_index - b.day_index;
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.time.localeCompare(b.time);
  });
}

/** 그날 항목을 현재 순서(sort_order)대로 — 시간 위치 계산의 출발점 */
/** 데모 모드에서도 전 세계 검색으로 고른 도시의 좌표·시간대를 기기에 심는다. */
function hydrateDestinationMeta(plan: Plan | null): Plan | null {
  if (plan?.destination_meta?.city) rememberFromMeta(plan.destination_meta);
  return plan;
}

function dayRows(state: DemoState, planId: string, dayIndex: number): PlanItem[] {
  return state.items
    .filter((i) => i.plan_id === planId && i.day_index === dayIndex)
    .sort((a, b) => a.sort_order - b.sort_order || (a.time || '99:99').localeCompare(b.time || '99:99'));
}

function buildPlan(ownerId: string, input: CreatePlanInput): Plan {
  const start = input.start_date;
  const end = input.end_date < start ? start : input.end_date;
  return {
    id: uid('plan'),
    owner_id: ownerId,
    title: input.title.trim() || '새 일정',
    kind: input.kind,
    start_date: start,
    end_date: end,
    destination: input.destination?.trim() || '',
    destination_meta: input.destination_meta ?? null,
    memo: input.memo?.trim() || '',
    emoji: input.emoji || (input.kind === 'travel' ? '✈️' : '📅'),
    share_slug: slugifyAscii(input.title || 'plan', 'plan'),
    is_public: true,
    travel_mode: input.travel_mode ?? (input.kind === 'travel' && currencyForDestination(input.destination) !== 'KRW'),
    currency: input.currency || currencyForDestination(input.destination),
    exchange_rate: input.exchange_rate ?? rateForCurrency(input.currency || currencyForDestination(input.destination)),
    checklist: [],
    // 목표 예산은 사용자가 정산 탭에서 정한다 — 만들 때 임의의 80만원을 넣으면
    // 설정한 적 없는 '남은 예산 80만원'이 타임라인에 떠서 지출 계산을 오해하게 한다(v22.6).
    budget_krw: 0,
    flights: [],
    pinned_info: [],
    polls: [],
    photos: [],
    live_status: {},
    share_guests: [],
    is_public_template: false,
    clones_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function copyPlanData(
  state: DemoState,
  source: Plan,
  sourceItems: PlanItem[],
  author: string,
  suffix = copySuffix('copy'),
): { plan: Plan; items: PlanItem[] } {
  const newId = uid('plan');
  const now = new Date().toISOString();
  const plan: Plan = {
    ...source,
    id: newId,
    owner_id: DEMO_ID,
    title: `${source.title.replace(/\s*\((복사|퍼옴|copy)\)$/, '')} ${suffix}`,
    share_slug: slugifyAscii(source.title, 'plan'),
    is_public_template: false,
    clones_count: 0,
    checklist: (source.checklist ?? []).map((c) => ({ ...c, id: uid('ck') })),
    pinned_info: source.pinned_info?.length
      ? source.pinned_info.map((p) => ({ ...p, id: uid('pi') }))
      : [{ id: uid('pi'), label: copyNoteLabel(), value: copySourceNote(author) }],
    live_status: withLiveStatus(source.live_status, DEMO_ID, currentUserName(), '준비중'),
    share_guests: [],
    polls: freshPollsForCopy(source.polls),
    photos: [],
    created_at: now,
    updated_at: now,
  };
  const items: PlanItem[] = sourceItems.map((i) => ({
    ...i,
    id: uid('itm'),
    plan_id: newId,
    likes: 0,
  }));
  const member: Member = {
    id: uid('mem'),
    plan_id: newId,
    user_id: DEMO_ID,
    name: currentUserName(),
    is_me: true,
    is_owner: true,
    role: 'owner',
    live_status: '준비중',
    group_tag: '',
  };
  writeState({
    ...state,
    plans: [...state.plans, plan],
    items: [...state.items, ...items],
    members: [...state.members, member],
  });
  return { plan, items };
}

export function createLocalBackend(): Backend {
  return {
    mode: 'demo',

    async getUser() {
      const session = readSession();
      if (!session) return null;
      const state = ensureSeed(readState(), session.provider === 'guest' ? '나' : session.name);
      writeState(state);
      return sessionToUser(session);
    },

    async signInWithProvider(provider: AuthProvider) {
      const saved = readDemoProfile();
      const session: DemoSession = {
        provider,
        name: saved?.name ?? '박성우',
        email: provider === 'kakao' ? 'seongwoo@kakao.com' : 'dkdzlffptm@gmail.com',
        id: DEMO_ID,
        handle: saved?.handle ?? null,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      ensureSeed(readState(), session.name);
      return sessionToUser(session);
    },

    async linkGoogle() {
      throw new Error('데모 모드에서는 Google 연결을 쓸 수 없어요.');
    },

    async signInAsGuest() {
      const saved = readDemoProfile();
      const session: DemoSession = {
        provider: 'guest',
        name: saved?.name ?? (getLang() === 'en' ? 'Guest' : '게스트'),
        email: '',
        id: DEMO_ID,
        handle: saved?.handle ?? null,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      ensureSeed(readState(), '나');
      return sessionToUser(session);
    },

    async signOut() {
      localStorage.removeItem(SESSION_KEY);
    },

    async deleteAccount() {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(STATE_KEY);
      localStorage.removeItem(LEGACY_KEY);
    },

    async listPlans() {
      const state = ensureSeed(readState(), currentUserName());
      return [...state.plans]
        .sort((a, b) => a.start_date.localeCompare(b.start_date))
        .map((plan) => hydrateDestinationMeta(plan) ?? plan);
    },

    async getPlan(id) {
      const state = readState();
      return hydrateDestinationMeta(state.plans.find((p) => p.id === id) || null);
    },

    async getPlanBySlug(slug) {
      const state = readState();
      return hydrateDestinationMeta(state.plans.find((p) => p.share_slug === slug) || null);
    },

    async createPlan(input) {
      const state = ensureSeed(readState(), currentUserName());
      const plan = buildPlan(DEMO_ID, input);
      const member: Member = {
        id: uid('mem'),
        plan_id: plan.id,
        user_id: DEMO_ID,
        name: currentUserName(),
        is_me: true,
        is_owner: true,
      };
      const next: DemoState = {
        ...state,
        plans: [...state.plans, plan],
        members: [...state.members, member],
      };
      writeState(next);
      return plan;
    },

    async updatePlan(id, patch: PlanPatch) {
      const state = readState();
      let updated: Plan | null = null;
      const plans = state.plans.map((p) => {
        if (p.id !== id) return p;
        updated = { ...p, ...patch, updated_at: new Date().toISOString() };
        return updated;
      });
      if (!updated) throw new Error('일정을 찾을 수 없어요.');
      writeState({ ...state, plans });
      return updated;
    },

    async deletePlan(id) {
      const state = readState();
      writeState({
        ...state,
        plans: state.plans.filter((p) => p.id !== id),
        items: state.items.filter((i) => i.plan_id !== id),
        members: state.members.filter((m) => m.plan_id !== id),
        expenses: state.expenses.filter((e) => e.plan_id !== id),
      });
    },

    async copyPlanBySlug(slug) {
      const state = ensureSeed(readState(), currentUserName());
      const source = state.plans.find((p) => p.share_slug === slug);
      if (!source) throw new Error('공유 일정을 찾을 수 없어요.');
      const sourceItems = state.items.filter((i) => i.plan_id === source.id);
      return copyPlanData(state, source, sourceItems, '공유').plan;
    },

    async clonePlan(planId) {
      const state = readState();
      const source = state.plans.find((p) => p.id === planId);
      if (!source) throw new Error('일정을 찾을 수 없어요.');
      const sourceItems = state.items.filter((i) => i.plan_id === planId);
      return copyPlanData(state, source, sourceItems, currentUserName()).plan;
    },

    async listItems(planId) {
      const state = readState();
      return sortItems(state.items.filter((i) => i.plan_id === planId));
    },

    async addItem(planId, input: NewPlanItem) {
      const state = readState();
      const siblings = dayRows(state, planId, input.day_index);
      const item: PlanItem = {
        id: uid('itm'),
        plan_id: planId,
        day_index: input.day_index,
        sort_order: siblings.length,
        time: input.time ?? '10:00',
        title: input.title,
        category: input.category,
        memo: input.memo || '',
        address: input.address || '',
        local_address: input.local_address || '',
        cost: input.cost || 0,
        is_custom_place: input.is_custom_place ?? false,
        likes: 0,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        open_hours: input.open_hours ?? '',
        closed_day: input.closed_day ?? '연중무휴',
        voucher: null,
        memo_pin: input.memo_pin ?? false,
        flight_id: input.flight_id ?? null,
        flight_leg: input.flight_leg ?? null,
      };
      // v21 후속: 시간을 넣었으면 그날 시간 위치에, 비워 두면 맨 뒤에 놓는다.
      const ordered = orderWithTimePlacement([...siblings, item], item.id, item.time);
      const orderMap = new Map(ordered.map((row, idx) => [row.id, idx]));
      const placed: PlanItem = { ...item, sort_order: orderMap.get(item.id) ?? item.sort_order };
      const items = [...state.items, placed].map((row) =>
        row.plan_id === planId && row.day_index === input.day_index && orderMap.has(row.id)
          ? { ...row, sort_order: orderMap.get(row.id) as number }
          : row,
      );
      writeState({ ...state, items });
      return placed;
    },

    async updateItem(id, patch) {
      const state = readState();
      const target = state.items.find((i) => i.id === id);
      if (!target) throw new Error('항목을 찾을 수 없어요.');
      const merged: PlanItem = { ...target, ...patch };
      let items = state.items.map((i) => (i.id === id ? merged : i));
      const timeChanged = patch.time !== undefined && (patch.time ?? '') !== (target.time ?? '');
      const dayChanged = patch.day_index !== undefined && patch.day_index !== target.day_index;
      // 드래그·Day 이동처럼 순서를 직접 지정한 경우는 그대로 두고,
      // 시간이나 날짜가 바뀔 때만 그날 시간 위치로 다시 놓는다.
      if ((timeChanged || dayChanged) && patch.sort_order === undefined) {
        const siblings = items
          .filter((i) => i.plan_id === merged.plan_id && i.day_index === merged.day_index)
          .sort((a, b) => a.sort_order - b.sort_order || (a.time || '99:99').localeCompare(b.time || '99:99'));
        const ordered = orderWithTimePlacement(siblings, merged.id, merged.time);
        const orderMap = new Map(ordered.map((row, idx) => [row.id, idx]));
        items = items.map((row) =>
          row.plan_id === merged.plan_id && row.day_index === merged.day_index && orderMap.has(row.id)
            ? { ...row, sort_order: orderMap.get(row.id) as number }
            : row,
        );
        merged.sort_order = orderMap.get(merged.id) ?? merged.sort_order;
      }
      writeState({ ...state, items });
      return merged;
    },

    async deleteItem(id) {
      const state = readState();
      writeState({ ...state, items: state.items.filter((i) => i.id !== id) });
    },

    async reorderItems(planId, dayIndex, orderedIds) {
      const state = readState();
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const items = state.items.map((i) => {
        if (i.plan_id !== planId || i.day_index !== dayIndex) return i;
        const next = orderMap.get(i.id);
        return typeof next === 'number' ? { ...i, sort_order: next } : i;
      });
      writeState({ ...state, items });
    },

    async listItemComments(itemId) {
      const state = readState();
      return (state.itemComments ?? [])
        .filter((c) => c.item_id === itemId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
    },

    async listPlanItemComments(planId) {
      const state = readState();
      return (state.itemComments ?? []).filter((c) => c.plan_id === planId);
    },

    async addItemComment(itemId, body) {
      const trimmed = body.trim();
      if (trimmed.length < 1 || trimmed.length > 140) throw new Error('코멘트는 1~140자로 적어 주세요.');
      const state = readState();
      const target = state.items.find((it) => it.id === itemId);
      if (!target) throw new Error('항목을 찾을 수 없어요.');
      const comment: PlanItemComment = {
        id: uid('cmt'),
        plan_id: target.plan_id,
        item_id: itemId,
        user_id: DEMO_ID,
        author_name: currentUserName(),
        body: trimmed,
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, itemComments: [...(state.itemComments ?? []), comment] });
      return comment;
    },

    async deleteItemComment(id) {
      const state = readState();
      writeState({ ...state, itemComments: (state.itemComments ?? []).filter((c) => c.id !== id) });
    },

    async likeItem(itemId) {
      const state = readState();
      const liked = new Set(state.liked);
      let likes = 0;
      const items = state.items.map((i) => {
        if (i.id !== itemId) return i;
        const isLiked = liked.has(itemId);
        likes = Math.max(0, i.likes + (isLiked ? -1 : 1));
        return { ...i, likes };
      });
      if (liked.has(itemId)) liked.delete(itemId);
      else liked.add(itemId);
      writeState({ ...state, items, liked: [...liked] });
      return likes;
    },

    async listSavedPlaces() {
      const state = readState();
      return [...(state.savedPlaces ?? [])].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },

    async addSavedPlace(input: NewSavedPlace) {
      const state = readState();
      const me = readSession();
      const place: SavedPlace = {
        id: uid('sp'),
        user_id: me?.id ?? DEMO_ID,
        name: input.name,
        category: input.category,
        memo: input.memo ?? '',
        address: input.address ?? '',
        local_address: input.local_address ?? '',
        region: input.region ?? '',
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, savedPlaces: [place, ...(state.savedPlaces ?? [])] });
      return place;
    },

    async deleteSavedPlace(id) {
      const state = readState();
      writeState({ ...state, savedPlaces: (state.savedPlaces ?? []).filter((place) => place.id !== id) });
    },

    async listMembers(planId) {
      const state = ensureSeed(readState(), currentUserName());
      return state.members.filter((m) => m.plan_id === planId);
    },

    async addMember(planId, name) {
      const state = readState();
      const member: Member = {
        id: uid('mem'),
        plan_id: planId,
        user_id: null,
        name,
        is_me: false,
        role: 'member',
        live_status: '준비중',
        group_tag: '',
      };
      writeState({ ...state, members: [...state.members, member] });
      return member;
    },

    async renameMember(planId, memberId, name) {
      const state = readState();
      const trimmed = name.trim();
      if (!trimmed) throw new Error('이름을 입력해 주세요.');
      const members = state.members.map((m) => (m.plan_id === planId && m.id === memberId ? { ...m, name: trimmed } : m));
      writeState({ ...state, members });
      const member = members.find((m) => m.id === memberId);
      if (!member) throw new Error('참여자를 찾을 수 없어요.');
      return member;
    },

    async deleteMember(planId, memberId) {
      const state = readState();
      const expenses = state.expenses
        .filter((e) => !(e.plan_id === planId && e.payer_id === memberId))
        .map((e) => {
          if (e.plan_id !== planId) return e;
          const exact = e.exact_amounts && memberId in e.exact_amounts ? { ...e.exact_amounts } : null;
          if (exact) delete exact[memberId];
          if (!e.participant_ids.includes(memberId) && !exact) return e;
          return {
            ...e,
            participant_ids: e.participant_ids.filter((id) => id !== memberId),
            ...(exact ? { exact_amounts: exact } : {}),
          };
        });
      writeState({
        ...state,
        members: state.members.filter((m) => m.id !== memberId),
        expenses,
      });
    },

    async joinSharedPlan(slug, name, role = '친구') {
      const state = readState();
      const plan = state.plans.find((p) => p.share_slug === slug);
      if (!plan) return null;
      const trimmed = name.trim() || '지인';
      const status = guestStatusFor(plan);
      const existing = (plan.share_guests ?? []).find((g) => g.name === trimmed);
      const guest: ShareGuest = existing
        ? { ...existing, role: role || existing.role, status }
        : {
            id: uid('guest'),
            name: trimmed,
            role,
            status,
            invited_at: new Date().toISOString(),
            confirmed_at: new Date().toISOString(),
          };
      const guests = existing
        ? (plan.share_guests ?? []).map((g) => (g.name === trimmed ? guest : g))
        : [...(plan.share_guests ?? []), guest];
      const updated: Plan = {
        ...plan,
        share_guests: guests,
        live_status: withLiveStatus(plan.live_status, trimmed, trimmed, liveStatusOf(plan.live_status, [trimmed]) ?? '준비중'),
        updated_at: new Date().toISOString(),
      };
      const hasMember = state.members.some((m) => m.plan_id === plan.id && m.name === trimmed);
      const member: Member | null = hasMember
        ? null
        : { id: uid('mem'), plan_id: plan.id, name: trimmed, is_me: false, role: 'member', live_status: '준비중', group_tag: '' };
      writeState({
        ...state,
        plans: state.plans.map((p) => (p.id === plan.id ? updated : p)),
        members: member ? [...state.members, member] : state.members,
      });
      return updated;
    },

    async setGuestStatus(planId, guestId, status) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const updated: Plan = {
        ...plan,
        share_guests: (plan.share_guests ?? []).map((g) =>
          g.id === guestId
            ? { ...g, status, confirmed_at: status === 'confirmed' ? new Date().toISOString() : g.confirmed_at }
            : g,
        ),
        updated_at: new Date().toISOString(),
      };
      writeState({ ...state, plans: state.plans.map((p) => (p.id === planId ? updated : p)) });
      return updated;
    },

    async acceptPlanInvite(slug, name) {
      const state = ensureSeed(readState(), currentUserName());
      const plan = state.plans.find((p) => p.share_slug === slug);
      if (!plan) return null;
      const s = readSession();
      // 이미 닉네임을 정한 사람은 저장된 이름으로 자동 참여한다(다시 입력 불필요).
      const typed = name?.trim() ?? '';
      if (typed && !s?.handle) {
        await this.setMyName(typed);
      }
      const display = (readSession()?.name ?? currentUserName()).trim() || currentUserName();
      const status = guestStatusFor(plan);
      const existing = (plan.share_guests ?? []).find((g) => g.name === display);
      const guest: ShareGuest = existing
        ? { ...existing, status, confirmed_at: new Date().toISOString() }
        : {
            id: uid('guest'),
            name: display,
            role: '참여자',
            status,
            invited_at: new Date().toISOString(),
            confirmed_at: new Date().toISOString(),
          };
      const guests = existing
        ? (plan.share_guests ?? []).map((g) => (g.name === display ? guest : g))
        : [...(plan.share_guests ?? []), guest];
      const updated: Plan = {
        ...plan,
        share_guests: guests,
        live_status: withLiveStatus(
          plan.live_status,
          DEMO_ID,
          display,
          liveStatusOf(plan.live_status, [DEMO_ID]) ?? '준비중',
        ),
        updated_at: new Date().toISOString(),
      };
      // 이름만 있던 참여자 행이 있으면 내 계정(DEMO_ID) 행으로 바꿔 중복을 만들지 않는다.
      let claimed = false;
      const members = state.members.map((m) => {
        if (m.plan_id !== plan.id || m.is_me || claimed) return m;
        if (m.name === display) {
          claimed = true;
          return { ...m, user_id: DEMO_ID, name: display, is_me: true };
        }
        return m;
      });
      if (!claimed && !members.some((m) => m.plan_id === plan.id && m.is_me)) {
        members.push({
          id: uid('mem'),
          plan_id: plan.id,
          user_id: DEMO_ID,
          name: display,
          is_me: true,
          role: 'member',
          live_status: liveStatusOf(plan.live_status, [DEMO_ID]) ?? '준비중',
          group_tag: '',
        });
      }
      writeState({
        ...state,
        plans: state.plans.map((p) => (p.id === plan.id ? updated : p)),
        members,
      });
      return updated;
    },

    async setProUntil() {
      /* 데모(기기 저장) 모드에서는 계정이 없으므로 아무것도 하지 않는다. */
    },

    async setMyName(name) {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('이름을 입력해 주세요.');
      const s = readSession();
      if (!s) return null;
      const handle = s.handle || 'moa' + DEMO_ID.replace(/[^a-z0-9]/g, '').slice(-6);
      return this.setMyProfile(trimmed, handle);
    },

    async setMyProfile(name, handle) {
      const vName = name.trim();
      const vHandle = handle.trim().replace(/^@+/, '').toLowerCase();
      const s = readSession();
      if (!s) throw new Error('로그인이 필요해요.');
      if (vName.length < 1 || vName.length > 20) throw new Error('닉네임은 1~20자로 정해 주세요.');
      if (!/^[a-z0-9_]{3,20}$/.test(vHandle)) throw new Error('아이디는 영문 소문자·숫자·밑줄 3~20자로 정해 주세요.');
      const reserved = ['admin', 'moaplan', 'support', 'guest', 'system', 'official', 'help', 'everyone'];
      if (reserved.includes(vHandle)) throw new Error('사용할 수 없는 아이디예요.');
      // v10: 표시 닉네임은 중복 허용 — @아이디만 고유하다.
      if (DEMO_PEOPLE.some((p) => p.handle === vHandle)) {
        throw new Error('이미 사용 중인 아이디예요.');
      }

      const session: DemoSession = { ...s, name: vName, handle: vHandle };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      writeDemoProfile(vName, vHandle);

      // 이미 참여 중인 일정의 참여자 이름·약속 라이브 이름도 함께 바꾼다.
      const state = readState();
      const members = state.members.map((m) =>
        m.is_me ? { ...m, user_id: DEMO_ID, name: vName } : m,
      );
      const plans = state.plans.map((p) =>
        p.live_status && p.live_status[DEMO_ID]
          ? {
              ...p,
              live_status: withLiveStatus(p.live_status, DEMO_ID, vName, liveStatusOf(p.live_status, [DEMO_ID]) ?? '준비중'),
            }
          : p,
      );
      writeState({ ...state, members, plans });
      return sessionToUser(session);
    },

    async checkProfile(name, handle) {
      const vName = name.trim().toLowerCase();
      const vHandle = handle.trim().replace(/^@+/, '').toLowerCase();
      const reserved = ['admin', 'moaplan', 'support', 'guest', 'system', 'official', 'help', 'everyone'];
      return {
        // 닉네임은 형식만 본다(중복 허용).
        name_ok: vName.length >= 1 && vName.length <= 20,
        handle_ok:
          /^[a-z0-9_]{3,20}$/.test(vHandle) &&
          !reserved.includes(vHandle) &&
          !DEMO_PEOPLE.some((p) => p.handle === vHandle),
      };
    },

    async searchProfiles(query, planId) {
      const q = query.trim().replace(/^@+/, '').toLowerCase();
      if (q.length < 2) return [];
      const s = readSession();
      const state = readState();
      const me = s?.handle ? [{ id: DEMO_ID, name: s.name, handle: s.handle }] : [];
      const people = [...me, ...DEMO_PEOPLE];
      return people
        .filter((p) => p.handle.toLowerCase().startsWith(q) || p.name.toLowerCase().includes(q))
        .slice(0, 8)
        .map((p) => {
          const self = p.id === DEMO_ID;
          const member = Boolean(
            planId &&
              state.members.some((m) => m.plan_id === planId && (m.user_id === p.id || m.name === p.name)),
          );
          const invited = Boolean(
            planId &&
              state.invites?.some(
                (i) => i.plan_id === planId && i.invitee_id === p.id && i.status === 'pending',
              ),
          );
          return {
            id: p.id,
            name: p.name,
            handle: p.handle,
            is_self: self,
            relation_status: self
              ? ('self' as const)
              : member
                ? ('member' as const)
                : invited
                  ? ('invited' as const)
                  : ('available' as const),
          };
        });
    },

    async inviteByHandle(planId, handle, role = 'member') {
      const s = readSession();
      if (!s) throw new Error('로그인이 필요해요.');
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const vHandle = handle.trim().replace(/^@+/, '').toLowerCase();
      if (!s.handle) throw new Error('먼저 내 닉네임·아이디를 정해 주세요.');
      if (vHandle === s.handle) throw new Error('자기 자신은 초대할 수 없어요.');
      const target = DEMO_PEOPLE.find((p) => p.handle === vHandle);
      if (!target) throw new Error('해당 아이디를 찾을 수 없어요.');
      if (state.members.some((m) => m.plan_id === planId && m.name === target.name)) {
        throw new Error('이미 참여 중인 멤버예요.');
      }
      if (
        state.invites?.some(
          (i) => i.plan_id === planId && i.invitee_id === target.id && i.status === 'pending',
        )
      ) {
        throw new Error('이미 초대를 보냈어요.');
      }
      const invite: DemoInvite = {
        id: uid('inv'),
        plan_id: planId,
        inviter_id: DEMO_ID,
        inviter_name: s.name,
        inviter_handle: s.handle,
        invitee_id: target.id,
        invitee_name: target.name,
        invitee_handle: target.handle,
        role,
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, invites: [...(state.invites ?? []), invite] });
      return { id: invite.id, status: 'pending', name: target.name, handle: target.handle };
    },

    async listMyInvites() {
      const state = readState();
      const rows = (state.invites ?? []).filter((i) => i.invitee_id === DEMO_ID && i.status === 'pending');
      return rows.map((i) => {
        const plan = state.plans.find((p) => p.id === i.plan_id);
        return {
          id: i.id,
          plan_id: i.plan_id,
          title: plan?.title ?? '일정',
          emoji: plan?.emoji ?? '📅',
          kind: plan?.kind ?? 'daily',
          start_date: plan?.start_date ?? '',
          end_date: plan?.end_date ?? '',
          destination: plan?.destination ?? '',
          inviter_name: i.inviter_name,
          inviter_handle: i.inviter_handle,
          role: i.role,
          created_at: i.created_at,
        };
      });
    },

    async respondInvite(inviteId, action) {
      const state = readState();
      const invite = (state.invites ?? []).find((i) => i.id === inviteId && i.invitee_id === DEMO_ID);
      if (!invite) throw new Error('초대를 찾을 수 없어요.');
      if (invite.status !== 'pending') throw new Error('이미 처리된 초대예요.');
      const invites = (state.invites ?? []).map((i) =>
        i.id === inviteId
          ? { ...i, status: action === 'accept' ? ('accepted' as const) : ('declined' as const) }
          : i,
      );
      if (action === 'decline') {
        writeState({ ...state, invites });
        return null;
      }
      const plan = state.plans.find((p) => p.id === invite.plan_id);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const members = state.members.some((m) => m.plan_id === plan.id && m.user_id === DEMO_ID)
        ? state.members
        : [
            ...state.members,
            {
              id: uid('mem'),
              plan_id: plan.id,
              user_id: DEMO_ID,
              name: invite.invitee_name,
              is_me: true,
              role: 'member' as const,
              live_status: '준비중',
              group_tag: '',
            },
          ];
      writeState({ ...state, invites, members });
      return plan;
    },

    async listPlanInvites(planId) {
      const state = readState();
      return (state.invites ?? [])
        .filter((i) => i.plan_id === planId && i.status === 'pending')
        .map((i) => ({
          id: i.id,
          name: i.invitee_name,
          handle: i.invitee_handle,
          role: i.role,
          created_at: i.created_at,
        }));
    },

    async cancelInvite(inviteId) {
      const state = readState();
      writeState({
        ...state,
        invites: (state.invites ?? []).map((i) =>
          i.id === inviteId && i.status === 'pending' ? { ...i, status: 'canceled' as const } : i,
        ),
      });
    },

    async setLiveStatus(planId, target, status) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const key = target.userId || target.name;
      const live = withLiveStatus(plan.live_status, key, target.name, status);
      // 참여자 행이 있으면 그 행만 바꿔 15명+에서도 작은 변경 1건만 남긴다.
      const members = state.members.map((m) =>
        m.plan_id === planId && ((target.userId && m.user_id === target.userId) || (!target.userId && m.name === target.name))
          ? { ...m, live_status: status, live_updated_at: new Date().toISOString() }
          : m,
      );
      const hasRow = members.some(
        (m) => m.plan_id === planId && ((target.userId && m.user_id === target.userId) || (!target.userId && m.name === target.name)),
      );
      writeState({
        ...state,
        members,
        plans: state.plans.map((p) =>
          p.id === planId && !hasRow ? { ...p, live_status: live, updated_at: new Date().toISOString() } : p,
        ),
      });
      return live;
    },

    async leavePlan(planId) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      if (plan.owner_id === DEMO_ID) throw new Error('주최자는 나갈 수 없어요. 일정 삭제를 사용해 주세요.');
      const mine = state.members.find((m) => m.plan_id === planId && m.is_me);
      const name = mine?.name ?? currentUserName();
      const expenses = state.expenses
        .filter((e) => !(e.plan_id === planId && mine && e.payer_id === mine.id))
        .map((e) =>
          e.plan_id === planId && mine && e.participant_ids.includes(mine.id)
            ? { ...e, participant_ids: e.participant_ids.filter((id) => id !== mine.id) }
            : e,
        );
      const live = { ...(plan.live_status ?? {}) };
      delete live[DEMO_ID];
      delete live[name];
      writeState({
        ...state,
        members: state.members.filter((m) => !(m.plan_id === planId && m.is_me)),
        expenses,
        plans: state.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                live_status: live,
                share_guests: (p.share_guests ?? []).filter((g) => g.name !== name),
                updated_at: new Date().toISOString(),
              }
            : p,
        ),
      });
    },

    async rotateShareSlug(planId) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      if (plan.owner_id !== DEMO_ID) throw new Error('주최자만 링크를 다시 만들 수 있어요.');
      const slug = slugifyAscii(plan.title || 'plan', 'plan');
      writeState({
        ...state,
        plans: state.plans.map((p) => (p.id === planId ? { ...p, share_slug: slug, updated_at: new Date().toISOString() } : p)),
      });
      return slug;
    },

    async removeMember(planId, userId) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      if (plan.owner_id !== DEMO_ID) throw new Error('주최자만 참여자를 내보낼 수 있어요.');
      const target = state.members.find((m) => m.plan_id === planId && m.user_id === userId);
      if (!target) throw new Error('참여자를 찾을 수 없어요.');
      if (target.is_owner) throw new Error('주최자는 내보낼 수 없어요.');
      const expenses = state.expenses
        .filter((e) => !(e.plan_id === planId && e.payer_id === target.id))
        .map((e) =>
          e.plan_id === planId && e.participant_ids.includes(target.id)
            ? { ...e, participant_ids: e.participant_ids.filter((id) => id !== target.id) }
            : e,
        );
      const live = { ...(plan.live_status ?? {}) };
      delete live[target.name];
      if (target.user_id) delete live[target.user_id];
      const updated: Plan = {
        ...plan,
        live_status: live,
        share_guests: (plan.share_guests ?? []).filter((g) => g.name !== target.name),
        updated_at: new Date().toISOString(),
      };
      writeState({
        ...state,
        plans: state.plans.map((p) => (p.id === planId ? updated : p)),
        members: state.members.filter((m) => m.id !== target.id),
        expenses,
      });
      return updated;
    },

    async seedStarterPlans() {
      // 데모 모드는 첫 실행에 이미 샘플 데이터가 들어간다.
      return 0;
    },

    async listNotices(planId) {
      const state = readState();
      return state.notices
        .filter((n) => n.plan_id === planId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },

    async listNoticeChecks(planId) {
      return readState().noticeChecks.filter((c) => c.plan_id === planId);
    },

    async postNotice(planId, text, kind) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const me = state.members.find((m) => m.plan_id === planId && m.is_me);
      if (!(plan.owner_id === DEMO_ID || me?.role === 'guide')) {
        throw new Error('인솔자·가이드만 공지를 올릴 수 있어요.');
      }
      const trimmed = text.trim();
      if (!trimmed) throw new Error('공지 내용을 입력해 주세요.');
      const notice: PlanNotice = {
        id: uid('notice'),
        plan_id: planId,
        kind: kind === 'check' ? 'check' : 'notice',
        text: trimmed.slice(0, 200),
        pinned: true,
        created_by: DEMO_ID,
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, notices: [notice, ...state.notices] });
      return notice;
    },

    async deleteNotice(planId, noticeId) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const me = state.members.find((m) => m.plan_id === planId && m.is_me);
      if (!(plan.owner_id === DEMO_ID || me?.role === 'guide')) {
        throw new Error('인솔자·가이드만 공지를 지울 수 있어요.');
      }
      writeState({
        ...state,
        notices: state.notices.filter((n) => !(n.id === noticeId && n.plan_id === planId)),
        noticeChecks: state.noticeChecks.filter((c) => c.notice_id !== noticeId),
      });
    },

    async toggleNoticeCheck(noticeId, userId, checked) {
      const state = readState();
      const notice = state.notices.find((n) => n.id === noticeId);
      if (!notice) throw new Error('공지를 찾을 수 없어요.');
      const plan = state.plans.find((p) => p.id === notice.plan_id);
      const target = userId || DEMO_ID;
      const me = state.members.find((m) => m.plan_id === notice.plan_id && m.is_me);
      const staff = Boolean(plan && (plan.owner_id === DEMO_ID || me?.role === 'guide'));
      if (target !== DEMO_ID && !staff) throw new Error('인솔자·가이드만 대신 체크할 수 있어요.');
      const others = state.noticeChecks.filter((c) => !(c.notice_id === noticeId && c.user_id === target));
      const noticeChecks = checked
        ? [
            ...others,
            {
              notice_id: noticeId,
              plan_id: notice.plan_id,
              user_id: target,
              checked_by: DEMO_ID,
              checked_at: new Date().toISOString(),
            },
          ]
        : others;
      writeState({ ...state, noticeChecks });
    },

    async setMemberRole(planId, userId, role) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      if (plan.owner_id !== DEMO_ID) throw new Error('주최자만 가이드를 지정할 수 있어요.');
      const members = state.members.map((m) =>
        m.plan_id === planId && m.user_id === userId && m.role !== 'owner' ? { ...m, role } : m,
      );
      writeState({ ...state, members });
    },

    async setMemberGroup(planId, userId, tag) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const me = state.members.find((m) => m.plan_id === planId && m.is_me);
      if (!(plan.owner_id === DEMO_ID || me?.role === 'guide')) {
        throw new Error('인솔자·가이드만 조를 지정할 수 있어요.');
      }
      const members = state.members.map((m) =>
        m.plan_id === planId && m.user_id === userId ? { ...m, group_tag: tag.trim().slice(0, 12) } : m,
      );
      writeState({ ...state, members });
    },

    async setTransferSettled(planId, key, done, amount) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const next: Record<string, SettledTransfer> = { ...(plan.split_settled ?? {}) };
      if (done) {
        next[key] = {
          done_at: new Date().toISOString(),
          by: DEMO_ID,
          // 그때의 금액을 함께 남긴다 — 뒤에 지출이 바뀌면 화면이 '송금 완료'를 다시 확인한다.
          ...(Number.isFinite(Number(amount)) ? { amount: Number(amount) } : {}),
        };
      }
      else delete next[key];
      writeState({
        ...state,
        plans: state.plans.map((p) =>
          p.id === planId ? { ...p, split_settled: next, updated_at: new Date().toISOString() } : p,
        ),
      });
      return next;
    },

    async votePoll(planId, pollId, voter, optionIds) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const polls = (plan.polls ?? []).map((poll) =>
        poll.id === pollId ? castBallot(poll, voter, optionIds) : poll,
      );
      writeState({
        ...state,
        plans: state.plans.map((p) =>
          p.id === planId ? { ...p, polls, updated_at: new Date().toISOString() } : p,
        ),
      });
      return polls;
    },

    async parseMapLink(text) {
      // 둘러보기(데모) 모드에서는 서버 없이 긴 주소·공유 문구에 적힌 값만 읽는다.
      return parseMapLinkClient(text);
    },

    async listExpenses(planId) {
      const state = readState();
      return state.expenses.filter((e) => e.plan_id === planId);
    },

    async addExpense(planId, input) {
      const state = readState();
      const expense: Expense = {
        id: uid('exp'),
        plan_id: planId,
        payer_id: input.payer_id,
        title: input.title,
        amount: input.amount,
        participant_ids: input.participant_ids,
        category: input.category ?? 'etc',
        split_mode: input.split_mode ?? 'equal',
        exact_amounts: input.exact_amounts,
        original_amount: input.original_amount,
        original_currency: input.original_currency,
        applied_rate: input.applied_rate,
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, expenses: [...state.expenses, expense] });
      return expense;
    },

    async deleteExpense(id) {
      const state = readState();
      writeState({ ...state, expenses: state.expenses.filter((e) => e.id !== id) });
    },

    async listBoards() {
      const state = ensureSeed(readState(), currentUserName());
      return state.boards;
    },

    async createBoard(input) {
      const state = ensureSeed(readState(), currentUserName());
      const myName = currentUserName();
      const names = Array.from(new Set([myName, ...input.members].map((n) => n.trim()).filter(Boolean)));
      const board: StashBoard = {
        id: uid('board'),
        owner_id: DEMO_ID,
        name: input.name.trim() || '새 공동 보드',
        members: names.length > 0 ? names : [myName],
        is_shared: names.length > 1,
        invite_slug: slugifyAscii(input.name || 'board'),
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, boards: [...state.boards, board] });
      return board;
    },

    async getBoardByInvite(slug) {
      const state = ensureSeed(readState(), currentUserName());
      const board = state.boards.find((b) => b.invite_slug === slug.trim());
      return board ?? null;
    },

    async joinBoard(slug) {
      const state = ensureSeed(readState(), currentUserName());
      const myName = currentUserName();
      let joined: StashBoard | null = null;
      const boards = state.boards.map((b) => {
        if (b.invite_slug !== slug.trim()) return b;
        joined = {
          ...b,
          members: b.members.includes(myName) ? b.members : [...b.members, myName],
          is_shared: true,
        };
        return joined;
      });
      if (joined) writeState({ ...state, boards });
      return joined;
    },

    async leaveBoard(boardId) {
      const state = ensureSeed(readState(), currentUserName());
      const myName = currentUserName();
      const boards = state.boards.map((b) =>
        b.id === boardId ? { ...b, members: b.members.filter((n) => n !== myName) } : b,
      );
      writeState({ ...state, boards });
    },

    async listStashes(boardId) {
      const state = ensureSeed(readState(), currentUserName());
      return boardId ? state.stashes.filter((s) => s.board_id === boardId) : state.stashes;
    },

    async addStash(input: AddStashInput) {
      const state = readState();
      const stash: StashItem = {
        id: uid('stash'),
        board_id: input.board_id,
        added_by: currentUserName(),
        region: input.region.trim() || '기타',
        name: input.name.trim(),
        category: input.category,
        source: input.source || '직접 던져두기',
        memo: input.memo.trim() || '보관함에 저장됨',
        cost: input.cost || 0,
        likes: 1,
        lat: typeof input.lat === 'number' ? input.lat : null,
        lng: typeof input.lng === 'number' ? input.lng : null,
        created_at: new Date().toISOString(),
      };
      writeState({ ...state, stashes: [stash, ...state.stashes] });
      return stash;
    },

    async likeStash(id) {
      const state = readState();
      let likes = 0;
      const stashes = state.stashes.map((s) => {
        if (s.id !== id) return s;
        likes = (s.likes || 0) + 1;
        return { ...s, likes };
      });
      writeState({ ...state, stashes });
      return likes;
    },

    async deleteStash(id) {
      const state = readState();
      writeState({ ...state, stashes: state.stashes.filter((s) => s.id !== id) });
    },

    async moveStash(id, boardId) {
      const state = readState();
      let moved: StashItem | null = null;
      const stashes = state.stashes.map((s) => {
        if (s.id !== id) return s;
        moved = { ...s, board_id: boardId };
        return moved;
      });
      writeState({ ...state, stashes });
      if (!moved) throw new Error('장소를 찾을 수 없어요.');
      return moved;
    },

    async listTemplates() {
      const state = ensureSeed(readState(), currentUserName());
      // 새 버전에서 추가된 기본 샘플 코스를 기존 데모 데이터에도 채워 넣는다.
      // (사용자가 직접 발행한 템플릿은 건드리지 않고, 내장 샘플만 최신 내용으로 맞춘다.)
      const seed = buildSeed(DEMO_ID, currentUserName());
      const builtIn = new Map(seed.templates.map((tpl) => [tpl.id, tpl]));
      const known = new Set(state.templates.map((tpl) => tpl.id));
      const merged = state.templates.map((tpl) => builtIn.get(tpl.id) ?? tpl);
      const missing = seed.templates.filter((tpl) => !known.has(tpl.id));
      if (missing.length === 0 && merged.every((tpl, idx) => tpl === state.templates[idx])) {
        return state.templates;
      }
      const next = { ...state, templates: [...merged, ...missing] };
      writeState(next);
      return next.templates;
    },

    async publishTemplate(planId) {
      const state = readState();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('일정을 찾을 수 없어요.');
      const existing = state.templates.find((t) => t.plan.id === planId);
      const items = sortItems(state.items.filter((i) => i.plan_id === planId));
      if (existing) return existing;
      // 공개 발행본에는 민감정보(숙소 비밀번호·바우처·정산·투표·포토북)를 담지 않는다.
      const template: PublicTemplate = {
        id: uid('tpl'),
        author: currentUserName(),
        clones: 1,
        tags: [plan.destination || '추천', plan.kind === 'travel' ? '여행코스' : '일상데이트', '내공개코스'],
        plan: {
          ...plan,
          is_public_template: true,
          clones_count: 1,
          pinned_info: [],
          polls: [],
          photos: [],
          live_status: {},
          share_guests: [],
          budget_krw: 0,
        },
        items: items.map((item) => ({ ...item, voucher: null })),
      };
      writeState({
        ...state,
        templates: [template, ...state.templates],
        plans: state.plans.map((p) => (p.id === planId ? { ...p, is_public_template: true } : p)),
      });
      return template;
    },

    async cloneTemplate(templateId) {
      const state = ensureSeed(readState(), currentUserName());
      const template = state.templates.find((t) => t.id === templateId);
      if (!template) throw new Error('공개 코스를 찾을 수 없어요.');
      const { plan } = copyPlanData(
        state,
        copyReadySource(template.plan, template.titleEn),
        copyReadyItems(template.items),
        template.author,
        copySuffix('paste'),
      );
      const templates = state.templates.map((t) =>
        t.id === templateId ? { ...t, clones: (t.clones || 0) + 1 } : t,
      );
      writeState({ ...readState(), templates });
      return plan;
    },
  };
}
