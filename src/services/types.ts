import type {
  AppUser,
  DestinationMeta,
  Expense,
  InviteResult,
  ItemCategory,
  LiveStatusMap,
  Member,
  NewPlanItem,
  NoticeCheck,
  PendingInvite,
  Plan,
  PlanInvite,
  PlanItem,
  PlanItemComment,
  PlanKind,
  PlanNotice,
  ProfileHit,
  PublicTemplate,
  SavedPlace,
  NewSavedPlace,
  SettledTransfer,
  ShareGuest,
  StashBoard,
  StashItem,
} from '../types';
import type { MapLinkInfo } from '../lib/mapLinks';

export type AuthProvider = 'google' | 'kakao' | 'apple';

export interface CreatePlanInput {
  title: string;
  kind: PlanKind;
  start_date: string;
  end_date: string;
  destination?: string;
  /** 전 세계 검색으로 고른 도시의 좌표·시간대 — 사전 도시면 비운다 */
  destination_meta?: DestinationMeta | null;
  memo?: string;
  emoji?: string;
  travel_mode?: boolean;
  currency?: string;
  exchange_rate?: number;
}

export type PlanPatch = Partial<
  Pick<
    Plan,
    | 'title'
    | 'kind'
    | 'start_date'
    | 'end_date'
    | 'destination'
    | 'destination_meta'
    | 'memo'
    | 'emoji'
    | 'is_public'
    | 'travel_mode'
    | 'currency'
    | 'exchange_rate'
    | 'checklist'
    | 'budget_krw'
    | 'flights'
    | 'pinned_info'
    | 'polls'
    | 'photos'
    | 'cover_photo_id'
    | 'live_status'
    | 'share_guests'
    | 'is_public_template'
    | 'clones_count'
  >
>;

export interface CreateBoardInput {
  name: string;
  members: string[];
}

export interface AddStashInput {
  board_id: string;
  region: string;
  name: string;
  category: ItemCategory;
  source: string;
  memo: string;
  cost: number;
  lat?: number | null;
  lng?: number | null;
}

/** 약속 라이브 상태를 바꿀 대상 — 로그인 사용자 ID(권장) 또는 이름 */
export interface LiveTarget {
  userId?: string | null;
  name: string;
}

export interface Backend {
  mode: 'demo' | 'supabase';
  getUser(): Promise<AppUser | null>;
  signInWithProvider(provider: AuthProvider): Promise<AppUser | null>;
  signInAsGuest(): Promise<AppUser | null>;
  /** 게스트(익명) 계정에 Google 로그인을 연결한다 — 같은 사용자 ID로 데이터를 유지한다. */
  linkGoogle?(): Promise<AppUser | null>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;

  listPlans(): Promise<Plan[]>;
  getPlan(id: string): Promise<Plan | null>;
  getPlanBySlug(slug: string): Promise<Plan | null>;
  createPlan(input: CreatePlanInput): Promise<Plan>;
  updatePlan(id: string, patch: PlanPatch): Promise<Plan>;
  deletePlan(id: string): Promise<void>;
  copyPlanBySlug(slug: string): Promise<Plan>;
  clonePlan(planId: string): Promise<Plan>;

  listItems(planId: string): Promise<PlanItem[]>;
  addItem(planId: string, input: NewPlanItem): Promise<PlanItem>;
  updateItem(id: string, patch: Partial<PlanItem>): Promise<PlanItem>;
  deleteItem(id: string): Promise<void>;
  reorderItems(planId: string, dayIndex: number, orderedIds: string[]): Promise<void>;
  likeItem(itemId: string): Promise<number>;

  /** 일정 항목별 한 줄 코멘트 (IMP-08) */
  listItemComments(itemId: string): Promise<PlanItemComment[]>;
  /** 카드의 💬 개수 뱃지를 한 번에 채우기 위한 일정 단위 조회 */
  listPlanItemComments(planId: string): Promise<PlanItemComment[]>;
  addItemComment(itemId: string, body: string): Promise<PlanItemComment>;
  deleteItemComment(id: string): Promise<void>;

  /** 내가 저장한 장소(지도에 없는 나만의 장소) */
  listSavedPlaces(): Promise<SavedPlace[]>;
  addSavedPlace(input: NewSavedPlace): Promise<SavedPlace>;
  deleteSavedPlace(id: string): Promise<void>;

  listMembers(planId: string): Promise<Member[]>;
  addMember(planId: string, name: string): Promise<Member>;
  /** 참여자 이름 변경 (정산 명단에 즉시 반영) */
  renameMember(planId: string, memberId: string, name: string): Promise<Member>;
  /** 참여자 제외 — 이 사람이 결제한 지출도 함께 정리한다 */
  deleteMember(planId: string, memberId: string): Promise<void>;

  /** 공유 링크로 들어온 지인이 참여를 확인하면 약속 라이브에 자동 반영 */
  joinSharedPlan(slug: string, name: string, role?: string): Promise<Plan | null>;
  /**
   * 공유 링크(초대) 수락 — 로그인한 사용자를 일정 참여자로 등록한다.
   * 수락하면 내 일정 목록에도 나타나고, 주최자·참여자 양쪽 참여자 목록에 보인다.
   * name 을 주면 그 이름으로 일행에게 보인다(닉네임 1줄 참여).
   */
  acceptPlanInvite(slug: string, name?: string): Promise<Plan | null>;
  /** 내 표시 이름(일행에게 보일 이름) 변경 */
  setMyName(name: string): Promise<AppUser | null>;
  /** 닉네임(고유)과 @아이디(고유)를 함께 저장 — 최초 설정·마이페이지 수정 */
  setMyProfile(name: string, handle: string): Promise<AppUser | null>;
  /** 닉네임·아이디가 아직 비어 있는지 미리 확인 */
  checkProfile(name: string, handle: string): Promise<{ name_ok: boolean; handle_ok: boolean }>;
  /** 여행 패스 권한을 계정에 저장/해제한다(없는 서버면 조용히 무시). */
  setProUntil(until: string | null, kind?: 'trial' | 'pass'): Promise<void>;
  /** 닉네임 또는 @아이디로 사람 찾기 (이메일 등 비노출) */
  searchProfiles(query: string, planId?: string | null): Promise<ProfileHit[]>;
  /** @아이디로 일정에 초대 — 상대가 수락하면 참여자로 자동 추가된다 */
  inviteByHandle(planId: string, handle: string, role?: 'member' | 'guide'): Promise<InviteResult>;
  /** 나에게 온 대기 중 초대 */
  listMyInvites(): Promise<PlanInvite[]>;
  /** 초대 수락/거절 — 수락하면 일정(Plan)을 돌려준다 */
  respondInvite(inviteId: string, action: 'accept' | 'decline'): Promise<Plan | null>;
  /** 주최자: 이 일정에 보낸 대기 중 초대 */
  listPlanInvites(planId: string): Promise<PendingInvite[]>;
  /** 주최자: 보낸 초대 취소 */
  cancelInvite(inviteId: string): Promise<void>;
  /** 약속 라이브 상태 — 한 사람 상태만 서버에서 갱신해 서로 덮어쓰지 않는다. */
  setLiveStatus(planId: string, target: LiveTarget, status: string): Promise<LiveStatusMap>;
  /** 공유 지인의 약속 라이브 상태 변경 */
  setGuestStatus(planId: string, guestId: string, status: ShareGuest['status']): Promise<Plan>;
  /** 초대받은 일정에서 스스로 나가기(주최자는 나갈 수 없다) */
  leavePlan(planId: string): Promise<void>;
  /** 주최자 전용 — 초대 링크를 새로 발급해 예전 링크를 무효화한다. 새 slug 반환 */
  rotateShareSlug(planId: string): Promise<string>;
  /** 주최자 전용 — 참여자를 일정에서 내보낸다 */
  removeMember(planId: string, userId: string): Promise<Plan>;
  /** 첫 화면 기본 샘플 일정 시드 (신규 사용자 1회). 실제로 만든 일정 개수를 돌려준다. */
  seedStarterPlans(): Promise<number>;

  /** 단체 공지·인원 체크 — 15명+ 단체 여행의 공지와 출석/탑승 확인 */
  listNotices(planId: string): Promise<PlanNotice[]>;
  listNoticeChecks(planId: string): Promise<NoticeCheck[]>;
  postNotice(planId: string, text: string, kind: 'notice' | 'check'): Promise<PlanNotice>;
  deleteNotice(planId: string, noticeId: string): Promise<void>;
  /** 공지를 확인/체크한다. userId 를 주면 인솔자·가이드의 대리 체크 */
  toggleNoticeCheck(noticeId: string, userId: string | null, checked: boolean): Promise<void>;
  /** 주최자 전용 — 가이드(부인솔자) 지정 */
  setMemberRole(planId: string, userId: string, role: 'guide' | 'member'): Promise<void>;
  /** 인솔자·가이드 — 조/호차 태그 설정 */
  setMemberGroup(planId: string, userId: string, tag: string): Promise<void>;
  /** 정산 송금 완료를 일정 공유 상태로 저장한다 */
  setTransferSettled(
    planId: string,
    key: string,
    done: boolean,
    amount?: number,
  ): Promise<Record<string, SettledTransfer>>;
  /** 동시 투표에서 표가 유실되지 않도록 서버에서 원자적으로 합친다 */
  votePoll(planId: string, pollId: string, voter: { id: string; name: string }, optionIds: string[]): Promise<Plan['polls']>;

  /**
   * 지도 앱에서 복사한 공유 링크(또는 공유 문구)를 장소 정보로 바꾼다.
   * 단축 링크는 서버(Edge Function parse-map-link)가 리다이렉트를 따라가 해석하고,
   * 서버가 없거나 응답이 없으면 앱 안에서 주소·이름 줄만이라도 읽는다.
   */
  parseMapLink(text: string): Promise<MapLinkInfo>;

  listExpenses(planId: string): Promise<Expense[]>;
  addExpense(
    planId: string,
    input: {
      payer_id: string;
      title: string;
      amount: number;
      participant_ids: string[];
      category?: Expense['category'];
      split_mode?: Expense['split_mode'];
      exact_amounts?: Record<string, number>;
      original_amount?: number;
      original_currency?: string;
      applied_rate?: number;
    },
  ): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;

  /** 커플·친구 공동 던져두기 보드 */
  listBoards(): Promise<StashBoard[]>;
  createBoard(input: CreateBoardInput): Promise<StashBoard>;
  /** 초대 링크 미리보기 — 로그인하지 않아도 보드 이름·멤버·장소 수만 읽는다 */
  getBoardByInvite(slug: string): Promise<StashBoard | null>;
  /** 초대 수락 — 이 사용자를 보드 멤버로 등록하고 보드를 돌려준다(여러 번 눌러도 안전) */
  joinBoard(slug: string): Promise<StashBoard | null>;
  /** 초대받은 보드에서 나가기(보드 주인은 나갈 수 없다) */
  leaveBoard(boardId: string): Promise<void>;
  listStashes(boardId?: string): Promise<StashItem[]>;
  addStash(input: AddStashInput): Promise<StashItem>;
  likeStash(id: string): Promise<number>;
  /** 보관함 장소를 다른 보드로 옮긴다 */
  moveStash(id: string, boardId: string): Promise<StashItem>;
  deleteStash(id: string): Promise<void>;

  /** 내 코스 공개 템플릿 퍼가기 */
  listTemplates(): Promise<PublicTemplate[]>;
  publishTemplate(planId: string): Promise<PublicTemplate>;
  cloneTemplate(templateId: string): Promise<Plan>;
}
