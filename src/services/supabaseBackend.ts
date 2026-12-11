import type {
  AppUser,
  Expense,
  Member,
  NewPlanItem,
  NoticeCheck,
  Plan,
  PlanInvite,
  PlanItem,
  PlanItemComment,
  PlanNotice,
  ProfileHit,
  PublicTemplate,
  SavedPlace,
  SettledTransfer,
  ShareGuest,
  StashBoard,
  StashItem,
} from '../types';
import { asciiSlugBase, slugifyAscii } from '../lib/format';
import { currencyForDestination, rateForCurrency } from '../lib/planCurrency';
import { rememberFromMeta } from '../data/dynamicDestinations';
import { todayISO } from '../lib/date';
import { normalizePolls, freshPollsForCopy } from '../lib/polls';
import { liveStatusOf, withLiveStatus } from '../lib/liveStatus';
import { parseMapLinkClient, type MapLinkInfo } from '../lib/mapLinks';
import { orderWithTimePlacement } from '../lib/timeOrder';
import { buildTemplates } from '../data/samples';
import { supabase } from './supabaseClient';
import type { AuthProvider, Backend, CreatePlanInput, PlanPatch } from './types';
import { getLang } from '../lib/i18n';
import { copyNoteLabel, copyReadyItems, copyReadySource, copySourceNote, copySuffix } from '../lib/planCopy';
import { GUEST_RATE_LIMIT_CODE, isRateLimitStatus } from '../lib/authErrors';

function client() {
  if (!supabase) throw new Error('Supabase 환경변수가 설정되어 있지 않아요.');
  return supabase;
}

async function currentUserId(): Promise<string | null> {
  const { data } = await client().auth.getUser();
  return data.user?.id ?? null;
}

/**
 * 오프라인에서도 로그인 화면으로 튕기지 않도록 마지막 사용자 정보를 기기에 남겨 둔다.
 * (세션 토큰은 Supabase가 이미 localStorage에 보관한다. 여기서는 표시용 이름·핸들만.)
 */
const USER_CACHE_KEY = 'moaplan.user.cache.v1';

function readCachedUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppUser;
    return parsed && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

function cacheUser(user: AppUser): void {
  try {
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    /* 저장 공간이 없어도 앱은 그대로 동작한다 */
  }
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

async function mapUser(): Promise<AppUser | null> {
  const cached = readCachedUser();
  type AuthUserShape = {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
    is_anonymous?: boolean;
  };
  let authUser: AuthUserShape | null = null;
  try {
    const { data } = await client().auth.getUser();
    authUser = data.user;
    if (!authUser && isOffline()) {
      // getUser()는 네트워크를 탄다. 오프라인이면 기기에 남은 세션을 그대로 쓴다.
      const { data: sessionData } = await client().auth.getSession();
      authUser = sessionData.session?.user ?? null;
    }
  } catch {
    if (isOffline() && cached) return cached;
  }
  if (!authUser) return isOffline() ? cached : null;

  // my_profile RPC 는 handle·needs_setup 까지 한 번에 준다(이메일은 본인 것만).
  // 오프라인이면 RPC를 건너뛰고 기기에 남은 정보로 그린다.
  let profile: {
    name?: string;
    handle?: string | null;
    email?: string;
    needs_setup?: boolean;
    pro_until?: string | null;
    pro_kind?: string | null;
  } | null = null;
  if (!isOffline()) {
    const { data: profileRow } = await client().rpc('my_profile');
    profile = (profileRow ?? null) as typeof profile;
  } else if (cached) {
    profile = { name: cached.name, handle: cached.handle, email: cached.email, needs_setup: cached.needs_setup };
  }
  const anonymous = authUser.is_anonymous;
  const provider = (authUser.app_metadata?.provider as AppUser['provider']) || 'google';
  const resolved: AppUser = {
    id: authUser.id,
    name:
      profile?.name ||
      (authUser.user_metadata?.name as string | undefined) ||
      (authUser.email ? authUser.email.split('@')[0] : '나'),
    email: authUser.email ?? '',
    provider: anonymous ? 'guest' : provider,
    is_guest: Boolean(anonymous),
    handle: profile?.handle ?? null,
    needs_setup: profile?.needs_setup ?? !profile?.handle,
    pro_until: profile?.pro_until ?? null,
    pro_kind: profile?.pro_kind ?? null,
  };
  cacheUser(resolved);
  return resolved;
}

function mapMember(row: Record<string, unknown>, meId: string | null): Member {
  const role = (row.role === 'owner' || row.role === 'guide' ? row.role : 'member') as Member['role'];
  return {
    id: String(row.id),
    plan_id: String(row.plan_id),
    user_id: row.user_id ? String(row.user_id) : null,
    name: String(row.name ?? '참여자'),
    is_me: Boolean(meId && row.user_id === meId),
    is_owner: row.role === 'owner',
    role,
    live_status: typeof row.live_status === 'string' && row.live_status ? row.live_status : undefined,
    live_updated_at: (row.live_updated_at as string | null) ?? null,
    group_tag: typeof row.group_tag === 'string' ? row.group_tag : '',
  };
}

function normalizePlanRow(row: Record<string, unknown>): Plan {
  const plan = row as unknown as Plan;
  // 백업 복원·구버전 데이터에 섞인 null 원소는 버린다 — 하나라도 남으면 화면을 그리거나 팩을 만들 때
  // 예외가 나 화면이 하얘진다(v23.15: pinned_info·flights·checklist 원소).
  const objects = <T>(list: unknown): T[] => (Array.isArray(list) ? list.filter((x) => x && typeof x === 'object') : []) as T[];
  // 전 세계 검색으로 고른 도시는 좌표·확정 시간대를 일정에 들고 다닌다.
  // 불러올 때 기기 기억(localStorage)에 심어 두면, 목적지 문자열만 보는 기존 코드가 그대로 동작한다.
  if (plan.destination_meta?.city) rememberFromMeta(plan.destination_meta);
  return {
    ...plan,
    budget_krw: typeof plan.budget_krw === 'number' ? plan.budget_krw : 0,
    flights: objects<Plan['flights'][number]>(plan.flights),
    pinned_info: objects<Plan['pinned_info'][number]>(plan.pinned_info),
    polls: normalizePolls(plan as unknown as { polls?: unknown; poll?: unknown }),
    photos: Array.isArray(plan.photos) ? plan.photos : [],
    live_status: plan.live_status ?? {},
    share_guests: Array.isArray(plan.share_guests) ? plan.share_guests : [],
    split_settled:
      plan.split_settled && typeof plan.split_settled === 'object' && !Array.isArray(plan.split_settled)
        ? plan.split_settled
        : {},
    is_public_template: Boolean(plan.is_public_template),
    clones_count: Number(plan.clones_count ?? 0),
    checklist: objects<{ id: string; text: string; done: boolean; assignee?: string }>(plan.checklist).map((c) => ({ ...c, assignee: c.assignee ?? '공통' })),
  };
}

function normalizeItemRow(row: Record<string, unknown>): PlanItem {
  const item = row as unknown as PlanItem;
  return {
    ...item,
    title: item.title ?? '',
    memo: item.memo ?? '',
    address: item.address ?? '',
    local_address: item.local_address ?? '',
    lat: typeof item.lat === 'number' ? item.lat : null,
    lng: typeof item.lng === 'number' ? item.lng : null,
    open_hours: item.open_hours ?? '',
    time: item.time ?? '',
    closed_day: item.closed_day ?? '연중무휴',
    voucher: item.voucher ?? null,
    memo_pin: Boolean(item.memo_pin),
    flight_id: (item.flight_id as string | null | undefined) ?? null,
    flight_leg: (item.flight_leg as 'dep' | 'arr' | null | undefined) ?? null,
  };
}

function normalizeSavedPlace(row: Record<string, unknown>): SavedPlace {
  return {
    id: String(row.id),
    user_id: String(row.user_id ?? ''),
    name: String(row.name ?? ''),
    category: (row.category as SavedPlace['category']) ?? 'etc',
    memo: String(row.memo ?? ''),
    address: String(row.address ?? ''),
    local_address: String(row.local_address ?? ''),
    region: String(row.region ?? ''),
    lat: typeof row.lat === 'number' ? row.lat : null,
    lng: typeof row.lng === 'number' ? row.lng : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeItemComment(row: Record<string, unknown>): PlanItemComment {
  return {
    id: String(row.id ?? ''),
    plan_id: String(row.plan_id ?? ''),
    item_id: String(row.item_id ?? ''),
    user_id: String(row.user_id ?? ''),
    author_name: typeof row.author_name === 'string' && row.author_name.length > 0 ? row.author_name : '나',
    body: String(row.body ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeExpenseRow(row: Record<string, unknown>): Expense {
  const exp = row as unknown as Expense;
  return { ...exp, category: exp.category ?? 'etc' };
}

/** stash_boards 행 → 앱의 StashBoard (초대 미리보기 RPC 는 owner_name·item_count 를 더해 준다). */
function normalizeBoardRow(row: Record<string, unknown>): StashBoard {
  return {
    id: String(row.id),
    owner_id: String(row.owner_id ?? ''),
    name: String(row.name ?? ''),
    members: Array.isArray(row.members) ? (row.members as string[]) : [],
    is_shared: Boolean(row.is_shared),
    invite_slug: String(row.invite_slug ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
    owner_name: typeof row.owner_name === 'string' ? row.owner_name : undefined,
    item_count: typeof row.item_count === 'number' ? row.item_count : undefined,
  };
}

/** stash_items 행 → 앱의 StashItem (DB 는 likes_count, 앱은 likes 를 쓴다). */
function normalizeStashRow(row: Record<string, unknown>): StashItem {
  return {
    id: String(row.id),
    board_id: String(row.board_id ?? ''),
    added_by: String(row.added_by ?? '나'),
    region: String(row.region ?? ''),
    name: String(row.name ?? ''),
    category: (row.category as StashItem['category']) ?? 'etc',
    source: String(row.source ?? ''),
    memo: String(row.memo ?? ''),
    cost: Number(row.cost ?? 0),
    likes: Number(row.likes_count ?? 0),
    lat: typeof row.lat === 'number' ? row.lat : null,
    lng: typeof row.lng === 'number' ? row.lng : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

async function fetchItems(planId: string): Promise<PlanItem[]> {
  const { data, error } = await client()
    .from('plan_items')
    .select('*')
    .eq('plan_id', planId)
    .order('day_index', { ascending: true })
    .order('sort_order', { ascending: true })
    .order('time', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => normalizeItemRow(row as Record<string, unknown>));
}

async function insertPlanCopy(source: Plan, sourceItems: PlanItem[], authorLabel: string): Promise<Plan> {
  const me = await currentUserId();
  if (!me) throw new Error('로그인이 필요해요.');
  const user = await mapUser();
  const { data, error } = await client()
    .from('plans')
    .insert({
      owner_id: me,
      title: `${source.title.replace(/\s*\((복사|퍼옴|copy)\)$/, '')} ${copySuffix()}`,
      kind: source.kind,
      start_date: source.start_date,
      end_date: source.end_date,
      destination: source.destination,
      destination_meta: source.destination_meta ?? null,
      memo: source.memo,
      emoji: source.emoji,
      share_slug: slugifyAscii(source.title, 'plan'),
      is_public: true,
      travel_mode: source.travel_mode,
      currency: source.currency,
      exchange_rate: source.exchange_rate,
      checklist: (source.checklist ?? []).map((c) => ({ ...c, id: crypto.randomUUID() })),
      budget_krw: source.budget_krw ?? 0,
      flights: source.flights ?? [],
      pinned_info: source.pinned_info ?? [
        { id: crypto.randomUUID(), label: copyNoteLabel(), value: copySourceNote(authorLabel) },
      ],
      // 복제본의 투표는 득표수까지 0으로 — 표 기록만 지우면 화면 합계가 원본 표를 그대로 보여 준다(v23.12).
      polls: freshPollsForCopy(source.polls),
      photos: [],
      live_status: { [me]: { name: user?.name || '나', status: '준비중' } },
      is_public_template: false,
      clones_count: 0,
    })
    .select('*')
    .single();
  if (error) throw error;
  const plan = normalizePlanRow(data as Record<string, unknown>);
  if (sourceItems.length > 0) {
    const rows = sourceItems.map((it) => ({
      plan_id: plan.id,
      day_index: it.day_index,
      sort_order: it.sort_order,
      time: it.time,
      title: it.title,
      category: it.category,
      memo: it.memo,
      address: it.address,
      cost: it.cost,
      is_custom_place: it.is_custom_place,
      lat: it.lat,
      lng: it.lng,
      open_hours: it.open_hours,
      closed_day: it.closed_day,
      voucher: it.voucher,
      memo_pin: Boolean(it.memo_pin),
      flight_id: it.flight_id ?? null,
      flight_leg: it.flight_leg ?? null,
    }));
    const { error: insertError } = await client().from('plan_items').insert(rows);
    if (insertError) throw insertError;
  }
  await client().from('plan_members').insert({
    plan_id: plan.id,
    user_id: me,
    name: user?.name || '나',
    role: 'owner',
  });
  return plan;
}

export const supabaseBackend: Backend = {
  mode: 'supabase',

  getUser: mapUser,

  async signInWithProvider(provider: AuthProvider) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await client().auth.signInWithOAuth({
      provider,
      options: { redirectTo, skipBrowserRedirect: false },
    });
    if (error) throw error;
    return null;
  },

  async linkGoogle() {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await client().auth.linkIdentity({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) throw error;
    return null;
  },

  async signInAsGuest() {
    const { data, error } = await client().auth.signInAnonymously();
    if (error) {
      // ②-5: 시간당 익명 가입 한도(같은 IP 15회)를 넘기면 429 — 원인을 화면이 알 수 있게 코드로 던진다.
      if (isRateLimitStatus(error)) throw new Error(GUEST_RATE_LIMIT_CODE);
      throw new Error('익명 로그인이 꺼져 있어요. Supabase 인증 설정에서 Anonymous sign-in을 켜 주세요.');
    }
    const uid = data.user?.id;
    if (uid) {
      // 익명 사용자끼리도 일정을 함께 쓰면 서로 구분돼야 하므로 '게스트0000' 이름을 한 번 붙여 준다.
      const { data: profile } = await client().from('users').select('name').eq('id', uid).maybeSingle();
      const current = (profile as { name?: string } | null)?.name;
      if (!current || current === '나') {
        // EN 화면을 쓰는 사람에게 '게스트1234'가 보이지 않도록, 처음 이름을 화면 언어로 붙인다(v23.10).
        const name = `${getLang() === 'en' ? 'Guest' : '게스트'}${Math.floor(1000 + Math.random() * 9000)}`;
        await client().from('users').update({ name }).eq('id', uid);
        await client().auth.updateUser({ data: { name } });
      }
    }
    return mapUser();
  },

  async signOut() {
    await client().auth.signOut();
  },

  async deleteAccount() {
    const { error } = await client().rpc('delete_my_account');
    if (error) throw error;
    await client().auth.signOut();
  },

  async listPlans() {
    const me = await currentUserId();
    if (!me) return [];
    const { data: memberships, error: memberError } = await client()
      .from('plan_members')
      .select('plan_id')
      .eq('user_id', me);
    if (memberError) throw memberError;
    const ids = [...new Set(((memberships ?? []) as { plan_id: string }[]).map((row) => row.plan_id))];

    let query = client().from('plans').select('*');
    query = ids.length > 0 ? query.or(`owner_id.eq.${me},id.in.(${ids.join(',')})`) : query.eq('owner_id', me);
    const { data, error } = await query.order('start_date', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => normalizePlanRow(row as Record<string, unknown>));
  },

  async getPlan(id) {
    const me = await currentUserId();
    const { data, error } = await client().from('plans').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    const plan = data ? normalizePlanRow(data as Record<string, unknown>) : null;
    if (!plan || !me) return null;
    if (plan.owner_id === me) return plan;
    const { data: membership, error: memberError } = await client()
      .from('plan_members')
      .select('id')
      .eq('plan_id', id)
      .eq('user_id', me)
      .maybeSingle();
    if (memberError) throw memberError;
    return membership ? plan : null;
  },

  async getPlanBySlug(slug) {
    // 주최자·참여자는 표에서 바로 읽는다(전체 정보).
    const { data, error } = await client().from('plans').select('*').eq('share_slug', slug).maybeSingle();
    if (error) throw error;
    if (data) return normalizePlanRow(data as Record<string, unknown>);
    // 수락 전 미리보기(비로그인 포함): 서버가 공개 항목만 골라 주는 RPC 로 읽는다.
    // 숙소 비번·와이파이 등 pinned_info 와 바우처·투표·포토북은 내려오지 않는다.
    const preview = await client().rpc('get_plan_by_invite', { p_slug: slug });
    if (preview.error) {
      // RPC 가 아직 배포되지 않은 서버라면 예전처럼 읽기 권한에 맡긴다.
      return null;
    }
    const row = preview.data as Record<string, unknown> | null;
    if (!row || !row.id) return null;
    // 참여자가 아니면 plan_items 표를 읽을 수 없다 — 미리보기 RPC 가 함께 준 장소를 붙인다.
    const rawItems = Array.isArray(row.items) ? (row.items as Record<string, unknown>[]) : [];
    return {
      ...normalizePlanRow(row),
      is_preview: true,
      preview_items: rawItems.map((item) => normalizeItemRow(item)),
    };
  },

  async createPlan(input: CreatePlanInput) {
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    const end = input.end_date < input.start_date ? input.start_date : input.end_date;
    const { data, error } = await client()
      .from('plans')
      .insert({
        owner_id: me,
        title: input.title.trim() || '새 일정',
        kind: input.kind,
        start_date: input.start_date,
        end_date: end,
        destination: input.destination ?? '',
        destination_meta: input.destination_meta ?? null,
        memo: input.memo ?? '',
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
        is_public_template: false,
        clones_count: 0,
      })
      .select('*')
      .single();
    if (error) throw error;
    const plan = normalizePlanRow(data as Record<string, unknown>);
    const user = await mapUser();
    await client().from('plan_members').insert({
      plan_id: plan.id,
      user_id: me,
      name: user?.name || '나',
      role: 'owner',
    });
    return plan;
  },

  async updatePlan(id, patch: PlanPatch) {
    const { data, error } = await client().from('plans').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    return normalizePlanRow(data as Record<string, unknown>);
  },

  async deletePlan(id) {
    const { error } = await client().from('plans').delete().eq('id', id);
    if (error) throw error;
  },

  async copyPlanBySlug(slug) {
    const source = await this.getPlanBySlug(slug);
    if (!source) throw new Error('공유 일정을 찾을 수 없어요.');
    // 미리보기로 받은 장소가 있으면 그것을 쓴다(참여자만 표에서 읽을 수 있다).
    const items = source.preview_items?.length ? source.preview_items : await fetchItems(source.id);
    return insertPlanCopy(source, items, '공유');
  },

  async clonePlan(planId) {
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    const { data, error } = await client().from('plans').select('*').eq('id', planId).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('일정을 찾을 수 없어요.');
    const source = normalizePlanRow(data as Record<string, unknown>);
    return insertPlanCopy(source, await fetchItems(source.id), '내');
  },

  async listItems(planId) {
    return fetchItems(planId);
  },

  async addItem(planId, input: NewPlanItem) {
    // v21 후속: 시간을 넣었으면 그날 시간 위치에 끼워 넣고, 뒤 항목의 순서를 한 칸씩 민다.
    // (비워 두면 예전처럼 맨 뒤 — 시간 미정은 그날 마지막에 모인다.)
    const { data: dayData, error: dayError } = await client()
      .from('plan_items')
      .select('id,time,sort_order')
      .eq('plan_id', planId)
      .eq('day_index', input.day_index)
      .order('sort_order', { ascending: true });
    if (dayError) throw dayError;
    const dayRows = ((dayData ?? []) as { id: string; time: string | null; sort_order: number }[])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((row) => ({ id: row.id, time: row.time ?? '', sort_order: row.sort_order }));
    const NEW_ID = '__new__';
    const time = input.time ?? '10:00';
    const ordered = orderWithTimePlacement([...dayRows, { id: NEW_ID, time, sort_order: dayRows.length }], NEW_ID, time);
    const nextOrder = Math.max(0, ordered.findIndex((row) => row.id === NEW_ID));
    const before = new Map(dayRows.map((row) => [row.id, row.sort_order]));
    const shifted = ordered
      .map((row, idx) => ({ id: row.id, sort_order: idx }))
      .filter((row) => row.id !== NEW_ID && before.get(row.id) !== row.sort_order);

    const { data, error } = await client()
      .from('plan_items')
      .insert({
        plan_id: planId,
        day_index: input.day_index,
        sort_order: nextOrder,
        time,
        title: input.title,
        category: input.category,
        memo: input.memo ?? '',
        address: input.address ?? '',
        local_address: input.local_address ?? '',
        cost: input.cost ?? 0,
        is_custom_place: input.is_custom_place ?? false,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        open_hours: input.open_hours ?? '',
        closed_day: input.closed_day ?? '연중무휴',
        memo_pin: input.memo_pin ?? false,
        flight_id: input.flight_id ?? null,
        flight_leg: input.flight_leg ?? null,
        voucher: null,
      })
      .select('*')
      .single();
    if (error) throw error;
    // 새 항목을 넣은 뒤 뒤쪽 항목들의 순서를 다시 매긴다(실패해도 새 항목은 남는다).
    if (shifted.length > 0) {
      const results = await Promise.all(
        shifted.map((row) => client().from('plan_items').update({ sort_order: row.sort_order }).eq('id', row.id)),
      );
      const failed = results.find((row) => row.error);
      if (failed?.error) throw failed.error;
    }
    return normalizeItemRow(data as Record<string, unknown>);
  },

  async updateItem(id, patch: Partial<PlanItem>) {
    // 순서를 직접 지정했거나(드래그·Day 이동) 시간·날짜가 그대로면 예전처럼 한 번에 저장한다.
    const wantsPlacement = patch.sort_order === undefined && (patch.time !== undefined || patch.day_index !== undefined);
    if (!wantsPlacement) {
      const { data, error } = await client().from('plan_items').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      return normalizeItemRow(data as Record<string, unknown>);
    }

    const { data: currentData, error: currentError } = await client()
      .from('plan_items')
      .select('plan_id,day_index,time')
      .eq('id', id)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!currentData) throw new Error('항목을 찾을 수 없어요.');
    const current = currentData as { plan_id: string; day_index: number; time: string | null };
    const timeChanged = patch.time !== undefined && (patch.time ?? '') !== (current.time ?? '');
    const dayChanged = patch.day_index !== undefined && patch.day_index !== current.day_index;
    if (!timeChanged && !dayChanged) {
      const { data, error } = await client().from('plan_items').update(patch).eq('id', id).select('*').single();
      if (error) throw error;
      return normalizeItemRow(data as Record<string, unknown>);
    }

    // 옮길 날의 목록을 지금 순서대로 읽어 새 자리를 계산한다.
    const targetDay = dayChanged ? (patch.day_index as number) : current.day_index;
    const targetTime = patch.time !== undefined ? (patch.time ?? '') : (current.time ?? '');
    const { data: dayData, error: dayError } = await client()
      .from('plan_items')
      .select('id,time,sort_order')
      .eq('plan_id', current.plan_id)
      .eq('day_index', targetDay)
      .order('sort_order', { ascending: true });
    if (dayError) throw dayError;
    const rows = ((dayData ?? []) as { id: string; time: string | null; sort_order: number }[])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((row) => ({ id: row.id, time: row.id === id ? targetTime : (row.time ?? ''), sort_order: row.sort_order }));
    if (!rows.some((row) => row.id === id)) rows.push({ id, time: targetTime, sort_order: rows.length });
    const ordered = orderWithTimePlacement(rows, id, targetTime);
    const nextOrder = Math.max(0, ordered.findIndex((row) => row.id === id));
    const before = new Map(rows.map((row) => [row.id, row.sort_order]));
    const shifted = ordered
      .map((row, idx) => ({ id: row.id, sort_order: idx }))
      .filter((row) => row.id !== id && before.get(row.id) !== row.sort_order);

    const { data, error } = await client()
      .from('plan_items')
      .update({ ...patch, sort_order: nextOrder })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    if (shifted.length > 0) {
      const results = await Promise.all(
        shifted.map((row) => client().from('plan_items').update({ sort_order: row.sort_order }).eq('id', row.id)),
      );
      const failed = results.find((row) => row.error);
      if (failed?.error) throw failed.error;
    }
    return normalizeItemRow(data as Record<string, unknown>);
  },

  async deleteItem(id) {
    const { error } = await client().from('plan_items').delete().eq('id', id);
    if (error) throw error;
  },

  async reorderItems(_planId, _dayIndex, orderedIds) {
    await Promise.all(
      orderedIds.map((id, idx) =>
        client().from('plan_items').update({ sort_order: idx }).eq('id', id),
      ),
    );
  },

  async likeItem(itemId) {
    const { data, error } = await client().rpc('like_plan_item', { p_item_id: itemId });
    if (error) throw error;
    return Number(data ?? 0);
  },

  async listItemComments(itemId) {
    const { data, error } = await client()
      .from('plan_item_comments')
      .select('*')
      .eq('item_id', itemId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(normalizeItemComment);
  },

  async listPlanItemComments(planId) {
    const { data, error } = await client()
      .from('plan_item_comments')
      .select('*')
      .eq('plan_id', planId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(normalizeItemComment);
  },

  async addItemComment(itemId, body) {
    const trimmed = body.trim();
    if (trimmed.length < 1 || trimmed.length > 140) throw new Error('코멘트는 1~140자로 적어 주세요.');
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    // item_id로 일정 id를 먼저 확인해 NOT NULL 제약을 지킨다.
    const { data: itemRow, error: itemError } = await client()
      .from('plan_items')
      .select('plan_id')
      .eq('id', itemId)
      .single();
    if (itemError) throw itemError;
    const { data: profile } = await client().from('users').select('name').eq('id', me).maybeSingle();
    const authorName = String((profile as { name?: string } | null)?.name || '나');
    const { data, error } = await client()
      .from('plan_item_comments')
      .insert({ plan_id: (itemRow as { plan_id: string }).plan_id, item_id: itemId, user_id: me, author_name: authorName, body: trimmed })
      .select('*')
      .single();
    if (error) throw error;
    return normalizeItemComment(data as Record<string, unknown>);
  },

  async deleteItemComment(id) {
    const { error } = await client().from('plan_item_comments').delete().eq('id', id);
    if (error) throw error;
  },

  async listSavedPlaces() {
    const { data, error } = await client()
      .from('saved_places')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(normalizeSavedPlace);
  },

  async addSavedPlace(input) {
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    const { data, error } = await client()
      .from('saved_places')
      .insert({
        user_id: me,
        name: input.name,
        category: input.category,
        memo: input.memo ?? '',
        address: input.address ?? '',
        local_address: input.local_address ?? '',
        region: input.region ?? '',
        lat: input.lat ?? null,
        lng: input.lng ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return normalizeSavedPlace(data as Record<string, unknown>);
  },

  async deleteSavedPlace(id) {
    const { error } = await client().from('saved_places').delete().eq('id', id);
    if (error) throw error;
  },

  async listMembers(planId) {
    const me = await currentUserId();
    const { data, error } = await client().from('plan_members').select('*').eq('plan_id', planId);
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => mapMember(row, me));
  },

  async addMember(planId, name) {
    const { data, error } = await client()
      .from('plan_members')
      .insert({ plan_id: planId, user_id: null, name, role: 'member' })
      .select('*')
      .single();
    if (error) throw error;
    return mapMember(data as Record<string, unknown>, null);
  },

  async renameMember(planId, memberId, name) {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('이름을 입력해 주세요.');
    const { data, error } = await client()
      .from('plan_members')
      .update({ name: trimmed })
      .eq('id', memberId)
      .eq('plan_id', planId)
      .select('*')
      .single();
    if (error) throw error;
    const me = await currentUserId();
    return mapMember(data as Record<string, unknown>, me);
  },

  async deleteMember(planId, memberId) {
    const { data: rows, error: paidError } = await client()
      .from('expenses')
      .select('id,payer_id,participant_ids,split_mode,exact_amounts')
      .eq('plan_id', planId);
    if (paidError) throw paidError;
    const all = ((rows ?? []) as {
      id: string;
      payer_id: string;
      participant_ids: string[] | null;
      split_mode: string | null;
      exact_amounts: Record<string, number> | null;
    }[]).filter((row) => row.payer_id === memberId || (row.participant_ids ?? []).includes(memberId) || (row.exact_amounts && memberId in row.exact_amounts));
    // 이 사람이 결제한 지출은 지운다.
    const paidIds = all.filter((row) => row.payer_id === memberId).map((row) => row.id);
    if (paidIds.length > 0) {
      const { error } = await client().from('expenses').delete().in('id', paidIds);
      if (error) throw error;
    }
    // 다른 사람이 결제했지만 이 사람이 나눠 낸 지출은 참여자 목록에서 뺀다.
    // (남겨 두면 정산에서 없는 멤버의 몫이 사라져 잔액 합이 맞지 않는다 — 데모 저장소와 같은 동작)
    for (const row of all) {
      if (row.payer_id === memberId) continue;
      const participants = (row.participant_ids ?? []).filter((id) => id !== memberId);
      const exact = row.split_mode === 'exact' && row.exact_amounts ? { ...row.exact_amounts } : null;
      if (exact) delete exact[memberId];
      const { error } = await client()
        .from('expenses')
        .update({
          participant_ids: participants,
          ...(exact ? { exact_amounts: exact } : {}),
        })
        .eq('id', row.id);
      if (error) throw error;
    }
    const { error } = await client().from('plan_members').delete().eq('id', memberId).eq('plan_id', planId);
    if (error) throw error;
  },

  async joinSharedPlan(slug, name, role = '친구') {
    const plan = await this.getPlanBySlug(slug);
    if (!plan) return null;
    const trimmed = name.trim() || '지인';
    const today = todayISO();
    const status: ShareGuest['status'] =
      plan.start_date <= today && today <= plan.end_date ? 'moving' : 'confirmed';
    const existing = (plan.share_guests ?? []).find((g) => g.name === trimmed);
    const guest: ShareGuest = existing
      ? { ...existing, role: role || existing.role, status }
      : {
          id: crypto.randomUUID(),
          name: trimmed,
          role,
          status,
          invited_at: new Date().toISOString(),
          confirmed_at: new Date().toISOString(),
        };
    const guests = existing
      ? (plan.share_guests ?? []).map((g) => (g.name === trimmed ? guest : g))
      : [...(plan.share_guests ?? []), guest];
    const members = await this.listMembers(plan.id);
    if (!members.some((m) => m.name === trimmed)) {
      await this.addMember(plan.id, trimmed);
    }
    return this.updatePlan(plan.id, {
      share_guests: guests,
      live_status: withLiveStatus(plan.live_status, trimmed, trimmed, liveStatusOf(plan.live_status, [trimmed]) ?? '준비중'),
    });
  },

  async setGuestStatus(planId, guestId, status) {
    const { error } = await client().rpc('set_share_guest_status', {
      p_plan_id: planId,
      p_guest_id: guestId,
      p_status: status,
    });
    if (error) throw error;
    const plan = await this.getPlan(planId);
    if (!plan) throw new Error('일정을 찾을 수 없어요.');
    return plan;
  },

  async acceptPlanInvite(slug, name) {
    const { data, error } = await client().rpc('accept_plan_invite', {
      p_slug: slug,
      p_name: name?.trim() ? name.trim() : null,
    });
    if (error) throw error;
    return data ? normalizePlanRow(data as Record<string, unknown>) : null;
  },

  async setProUntil(until, kind = 'trial') {
    try {
      const { error } = await client().rpc('set_my_pro', { p_until: until, p_kind: kind });
      if (error) throw error;
    } catch {
      /* 서버 마이그레이션 전이거나 오프라인 — 기기 기록은 이미 저장돼 있다. */
    }
  },

  async setMyName(name) {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('이름을 입력해 주세요.');
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    const { data } = await client().rpc('my_profile');
    const handle = (data as { handle?: string | null } | null)?.handle ?? null;
    if (handle) return this.setMyProfile(trimmed, handle);
    // 아직 아이디가 없으면 임시 아이디로 저장한다(마이페이지에서 변경).
    const temp = 'moa' + me.replace(/-/g, '').slice(0, 7);
    return this.setMyProfile(trimmed, temp);
  },

  async setMyProfile(name, handle) {
    const { data, error } = await client().rpc('set_my_profile', {
      p_name: name.trim(),
      p_handle: handle.trim().replace(/^@+/, '').toLowerCase(),
    });
    if (error) throw error;
    const row = (data ?? {}) as { name?: string; handle?: string };
    const user = await mapUser();
    return user ? { ...user, name: row.name ?? user.name, handle: row.handle ?? user.handle } : null;
  },

  async checkProfile(name, handle) {
    const { data, error } = await client().rpc('check_profile_available', {
      p_name: name.trim(),
      p_handle: handle.trim().replace(/^@+/, '').toLowerCase(),
    });
    if (error) throw error;
    const row = (data ?? {}) as { name_ok?: boolean; handle_ok?: boolean };
    return { name_ok: Boolean(row.name_ok), handle_ok: Boolean(row.handle_ok) };
  },

  async searchProfiles(query, planId) {
    const { data, error } = await client().rpc('search_profiles', {
      p_query: query.trim().replace(/^@+/, ''),
      p_plan_id: planId ?? null,
    });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? '참여자'),
      handle: String(row.handle ?? ''),
      is_self: Boolean(row.is_self),
      relation_status: (row.relation_status as ProfileHit['relation_status']) ?? 'available',
    }));
  },

  async inviteByHandle(planId, handle, role = 'member') {
    const { data, error } = await client().rpc('invite_member_by_handle', {
      p_plan_id: planId,
      p_handle: handle.trim().replace(/^@+/, '').toLowerCase(),
      p_role: role,
    });
    if (error) throw error;
    const row = (data ?? {}) as { id?: string; status?: string; name?: string; handle?: string };
    return {
      id: String(row.id ?? ''),
      status: String(row.status ?? 'pending'),
      name: String(row.name ?? ''),
      handle: String(row.handle ?? handle),
    };
  },

  async listMyInvites() {
    const { data, error } = await client().rpc('list_my_invites');
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    return (rows as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      plan_id: String(row.plan_id),
      title: String(row.title ?? '일정'),
      emoji: String(row.emoji ?? '📅'),
      kind: (row.kind as PlanInvite['kind']) ?? 'daily',
      start_date: String(row.start_date ?? ''),
      end_date: String(row.end_date ?? ''),
      destination: String(row.destination ?? ''),
      inviter_name: String(row.inviter_name ?? '주최자'),
      inviter_handle: (row.inviter_handle as string | null) ?? null,
      role: (row.role as PlanInvite['role']) ?? 'member',
      created_at: String(row.created_at ?? ''),
    }));
  },

  async respondInvite(inviteId, action) {
    const { data, error } = await client().rpc('respond_plan_invite', {
      p_invite_id: inviteId,
      p_action: action,
    });
    if (error) throw error;
    if (action === 'decline') return null;
    return data ? normalizePlanRow(data as Record<string, unknown>) : null;
  },

  async listPlanInvites(planId) {
    const { data, error } = await client().rpc('list_plan_invites', { p_plan_id: planId });
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    return (rows as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ''),
      handle: (row.handle as string | null) ?? null,
      role: String(row.role ?? 'member'),
      created_at: String(row.created_at ?? ''),
    }));
  },

  async cancelInvite(inviteId) {
    const { error } = await client().rpc('cancel_plan_invite', { p_invite_id: inviteId });
    if (error) throw error;
  },

  async setLiveStatus(planId, target, status) {
    const { data, error } = await client().rpc('set_participant_status', {
      p_plan_id: planId,
      p_status: status,
      p_user_id: target.userId ?? null,
    });
    if (error) throw error;
    return (data ?? {}) as Plan['live_status'];
  },

  async leavePlan(planId) {
    const { error } = await client().rpc('leave_plan', { p_plan_id: planId });
    if (error) throw error;
  },

  async rotateShareSlug(planId) {
    // 링크를 다시 만들 때도 짧은 ASCII 슬러그를 쓴다(서버는 한글을 로마자로 옮길 수 없어 본문을 넘긴다).
    const plan = await this.getPlan(planId).catch(() => null);
    const base = plan ? asciiSlugBase(plan.title || 'plan', 'plan') : null;
    const { data, error } = await client().rpc('rotate_share_slug', { p_plan_id: planId, p_base: base });
    if (error) throw error;
    return String(data ?? '');
  },

  async removeMember(planId, userId) {
    const { error } = await client().rpc('remove_plan_member', { p_plan_id: planId, p_user_id: userId });
    if (error) throw error;
    const plan = await this.getPlan(planId);
    if (!plan) throw new Error('일정을 찾을 수 없어요.');
    return plan;
  },

  /** 단체 공지·인원 체크 목록 */
  async listNotices(planId: string): Promise<PlanNotice[]> {
    const { data, error } = await client()
      .from('plan_notices')
      .select('*')
      .eq('plan_id', planId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      plan_id: String(row.plan_id),
      kind: row.kind === 'check' ? 'check' : 'notice',
      text: String(row.text ?? ''),
      pinned: Boolean(row.pinned),
      created_by: row.created_by ? String(row.created_by) : null,
      created_at: String(row.created_at ?? ''),
    }));
  },

  async listNoticeChecks(planId: string): Promise<NoticeCheck[]> {
    const { data, error } = await client().from('plan_notice_checks').select('*').eq('plan_id', planId);
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      notice_id: String(row.notice_id),
      plan_id: String(row.plan_id),
      user_id: String(row.user_id),
      checked_by: row.checked_by ? String(row.checked_by) : null,
      checked_at: String(row.checked_at ?? ''),
    }));
  },

  async postNotice(planId: string, text: string, kind: 'notice' | 'check'): Promise<PlanNotice> {
    const { data, error } = await client().rpc('post_plan_notice', { p_plan_id: planId, p_text: text, p_kind: kind });
    if (error) throw error;
    const row = (data ?? {}) as Record<string, unknown>;
    return {
      id: String(row.id ?? ''),
      plan_id: String(row.plan_id ?? planId),
      kind: row.kind === 'check' ? 'check' : 'notice',
      text: String(row.text ?? text),
      pinned: Boolean(row.pinned),
      created_by: row.created_by ? String(row.created_by) : null,
      created_at: String(row.created_at ?? new Date().toISOString()),
    };
  },

  async deleteNotice(planId: string, noticeId: string): Promise<void> {
    const { error } = await client().rpc('delete_plan_notice', { p_plan_id: planId, p_notice_id: noticeId });
    if (error) throw error;
  },

  async toggleNoticeCheck(noticeId: string, userId: string | null, checked: boolean): Promise<void> {
    const { error } = await client().rpc('toggle_notice_check', {
      p_notice_id: noticeId,
      p_user_id: userId,
      p_checked: checked,
    });
    if (error) throw error;
  },

  async setMemberRole(planId: string, userId: string, role: 'guide' | 'member'): Promise<void> {
    const { error } = await client().rpc('set_member_role', { p_plan_id: planId, p_user_id: userId, p_role: role });
    if (error) throw error;
  },

  async setMemberGroup(planId: string, userId: string, tag: string): Promise<void> {
    const { error } = await client().rpc('set_member_group', { p_plan_id: planId, p_user_id: userId, p_tag: tag });
    if (error) throw error;
  },

  async setTransferSettled(
    planId: string,
    key: string,
    done: boolean,
    amount?: number,
  ): Promise<Record<string, SettledTransfer>> {
    // 완료 시각·사람·그때의 금액을 한 번의 RPC 로 남긴다(v23.13).
    // 예전에는 RPC 뒤 plans 를 2차로 덮어써서, 그 쓰기가 막히면 금액 없이 '완료'만 남았다.
    const { data, error } = await client().rpc('set_transfer_settled', {
      p_plan_id: planId,
      p_key: key,
      p_done: done,
      p_amount: done && Number.isFinite(Number(amount)) ? Number(amount) : null,
    });
    if (error) throw error;
    return ((data ?? {}) as Record<string, SettledTransfer>) ?? {};
  },

  /** 동시 투표에서 표가 유실되지 않도록 서버에서 원자적으로 합친다(1인 1표 교체). */
  async votePoll(planId: string, pollId: string, voter: { id: string; name: string }, optionIds: string[]): Promise<Plan['polls']> {
    const { data, error } = await client().rpc('cast_poll_vote', {
      p_plan_id: planId,
      p_poll_id: pollId,
      p_option_ids: optionIds,
      p_voter_name: voter.name,
      p_voter_key: voter.id,
    });
    if (error) throw error;
    return normalizePolls({ polls: data });
  },

  async seedStarterPlans() {
    const me = await currentUserId();
    if (!me) return 0;
    // 서버가 만들어 주는 시작 일정도 화면 언어를 따른다(v23.13).
    const { data, error } = await client().rpc('seed_starter_plans', { p_lang: getLang() });
    if (error) throw error;
    return Number(data ?? 0);
  },

  async parseMapLink(text) {
    const local = parseMapLinkClient(text);
    try {
      // 단축 링크(naver.me·kko.to·maps.app.goo.gl)는 서버가 리다이렉트를 따라가야 풀린다.
      const timeout = new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error('timeout') }), 15000),
      );
      const { data, error } = await Promise.race([
        client().functions.invoke('parse-map-link', { body: { text } }),
        timeout,
      ]);
      if (error) throw error;
      const info = (data ?? null) as MapLinkInfo | null;
      if (!info || typeof info !== 'object') return local;
      return {
        ...local,
        ...info,
        name: info.name || local.name,
        address: info.address || local.address,
        lat: typeof info.lat === 'number' ? info.lat : local.lat,
        lng: typeof info.lng === 'number' ? info.lng : local.lng,
        ok: Boolean(info.ok || local.ok),
      };
    } catch {
      // 서버가 없거나 닿지 않으면 앱 안에서 읽은 값으로 계속한다.
      return { ...local, message: local.message ?? 'server_unavailable' };
    }
  },

  async listExpenses(planId) {
    const { data, error } = await client()
      .from('expenses')
      .select('*')
      .eq('plan_id', planId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => normalizeExpenseRow(row as Record<string, unknown>));
  },

  async addExpense(planId, input) {
    const { data, error } = await client()
      .from('expenses')
      .insert({
        plan_id: planId,
        payer_id: input.payer_id,
        title: input.title,
        amount: input.amount,
        participant_ids: input.participant_ids,
        category: input.category ?? 'etc',
        split_mode: input.split_mode ?? 'equal',
        exact_amounts: input.exact_amounts ?? {},
        original_amount: input.original_amount ?? null,
        original_currency: input.original_currency ?? null,
        applied_rate: input.applied_rate ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return normalizeExpenseRow(data as Record<string, unknown>);
  },

  async deleteExpense(id) {
    const { error } = await client().from('expenses').delete().eq('id', id);
    if (error) throw error;
  },

  async listBoards() {
    const me = await currentUserId();
    if (!me) return [];
    const { data, error } = await client()
      .from('stash_boards')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as StashBoard[];
  },

  async createBoard(input) {
    const me = await currentUserId();
    if (!me) throw new Error('로그인이 필요해요.');
    const user = await mapUser();
    const myName = (user?.name ?? '').trim() || '나';
    const names = Array.from(new Set([myName, ...input.members.map((n) => n.trim())].filter(Boolean)));
    const { data, error } = await client()
      .from('stash_boards')
      .insert({
        owner_id: me,
        name: input.name.trim() || '새 공동 보드',
        members: names,
        is_shared: names.length > 1,
        invite_slug: slugifyAscii(input.name || 'board'),
      })
      .select('*')
      .single();
    if (error) throw error;
    // 소유자도 멤버 행으로 남긴다(초대 수락 RPC 가 멤버 목록을 이름으로 맞출 때 기준).
    const owner = data as StashBoard;
    await client()
      .from('stash_board_members')
      .insert({ board_id: owner.id, user_id: me, role: 'owner' })
      .then(({ error: memberError }) => {
        // 정책·마이그레이션이 아직 없는 서버여도 보드 생성 자체는 성공으로 둔다(소유자 판정은 owner_id 로도 된다).
        if (memberError) console.warn('stash_board_members insert skipped', memberError.message);
      });
    return owner;
  },

  async getBoardByInvite(slug) {
    if (!slug || !slug.trim()) return null;
    const { data, error } = await client().rpc('get_stash_board_by_invite', { p_slug: slug.trim() });
    if (error) throw error;
    const row = data as Record<string, unknown> | null;
    if (!row || !row.id) return null;
    return normalizeBoardRow(row);
  },

  async joinBoard(slug) {
    if (!slug || !slug.trim()) return null;
    const { data, error } = await client().rpc('join_stash_board', { p_slug: slug.trim() });
    if (error) throw error;
    const row = data as Record<string, unknown> | null;
    if (!row || !row.id) return null;
    return normalizeBoardRow(row);
  },

  async leaveBoard(boardId) {
    const { error } = await client().rpc('leave_stash_board', { p_board_id: boardId });
    if (error) throw error;
  },

  async listStashes(boardId) {
    let query = client().from('stash_items').select('*').order('created_at', { ascending: false });
    if (boardId) query = query.eq('board_id', boardId);
    const { data, error } = await query;
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map(normalizeStashRow);
  },

  async addStash(input) {
    const me = await currentUserId();
    const user = await mapUser();
    if (!me) throw new Error('로그인이 필요해요.');
    const { data, error } = await client().from('stash_items').insert({
        board_id: input.board_id,
        user_id: me,
        added_by: user?.name || '나',
        region: input.region,
        name: input.name,
        category: input.category,
        source: input.source,
        memo: input.memo,
        cost: input.cost,
        likes_count: 1,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return normalizeStashRow(data as Record<string, unknown>);
  },

  async likeStash(id) {
    const { data, error } = await client().rpc('like_stash_item', { p_item_id: id });
    if (error) throw error;
    return Number(data ?? 0);
  },

  async deleteStash(id) {
    const { error } = await client().from('stash_items').delete().eq('id', id);
    if (error) throw error;
  },

  async moveStash(id, boardId) {
    const { data, error } = await client().from('stash_items').update({ board_id: boardId }).eq('id', id).select('*').single();
    if (error) throw error;
    return normalizeStashRow(data as Record<string, unknown>);
  },

  async listTemplates() {
    // 기본 제공 공개 코스 12종은 서버에 계정을 만들지 않고 앱에 내장해 항상 보여 준다.
    const builtIn = buildTemplates();
    let fromServer: PublicTemplate[] = [];
    try {
      // 발행된 공개 코스는 서버 RPC 가 공개 항목만 골라서 돌려준다(숙소 비번 등 민감정보 제외).
      const { data, error } = await client().rpc('list_public_templates');
      if (error) throw error;
      const rows = (Array.isArray(data) ? data : []).map((row) => normalizePlanRow(row as Record<string, unknown>));
      fromServer = await Promise.all(
        rows.map(async (plan) => ({
          id: plan.id,
          author: '모아플랜 유저',
          clones: plan.clones_count,
          tags: [plan.destination || '추천', plan.kind === 'travel' ? '여행코스' : '일상데이트'],
          plan,
          items: await fetchItems(plan.id),
        })),
      );
    } catch {
      // 서버 발행 코스를 못 읽어도 내장 코스는 보여 준다.
      fromServer = [];
    }
    return [...fromServer, ...builtIn];
  },

  async publishTemplate(planId) {
    const plan = await this.getPlan(planId);
    if (!plan) throw new Error('일정을 찾을 수 없어요.');
    const updated = await this.updatePlan(planId, {
      is_public_template: true,
      clones_count: Math.max(1, plan.clones_count || 0),
    });
    const templateItems = await fetchItems(updated.id);
    return {
      id: updated.id,
      author: '나',
      clones: updated.clones_count,
      tags: [updated.destination || '추천', updated.kind === 'travel' ? '여행코스' : '일상데이트'],
      // 공개 발행본에는 민감정보(숙소 비밀번호·바우처·투표·포토북)를 담지 않는다.
      plan: {
        ...updated,
        pinned_info: [],
        polls: [],
        photos: [],
        live_status: {},
        share_guests: [],
        budget_krw: 0,
      },
      items: templateItems.map((item) => ({ ...item, voucher: null })),
    };
  },

  async cloneTemplate(templateId) {
    // 내장 공개 코스는 DB 행이 없으므로 앱 데이터로 바로 내 일정을 만든다.
    const builtIn = buildTemplates().find((tpl) => tpl.id === templateId);
    if (builtIn) {
      // EN 화면이면 제목·장소명·메모를 영문 사본으로 써 둔다(v23.13).
      return insertPlanCopy(
        copyReadySource(builtIn.plan, builtIn.titleEn),
        copyReadyItems(builtIn.items),
        builtIn.author,
      );
    }

    const { data, error } = await client().rpc('get_public_template', { p_plan_id: templateId });
    if (error) throw error;
    if (!data) throw new Error('공개 코스를 찾을 수 없어요.');
    const source = normalizePlanRow(data as Record<string, unknown>);
    const plan = await insertPlanCopy(source, await fetchItems(source.id), '공개 코스');
    await client()
      .from('plans')
      .update({ clones_count: (source.clones_count || 0) + 1 })
      .eq('id', templateId);
    return plan;
  },
};

/** Realtime 등에서 받은 plans 행을 앱의 Plan 형태로 정규화한다. */
export function normalizePlan(row: Record<string, unknown>): Plan {
  return normalizePlanRow(row);
}
