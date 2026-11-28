import type {
  AppUser,
  Expense,
  ItemCategory,
  Member,
  NewPlanItem,
  Plan,
  PlanItem,
  PlanKind,
  PublicTemplate,
  StashBoard,
  StashItem,
} from '../types';

export type AuthProvider = 'google' | 'kakao' | 'apple';

export interface CreatePlanInput {
  title: string;
  kind: PlanKind;
  start_date: string;
  end_date: string;
  destination?: string;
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
    | 'poll'
    | 'photos'
    | 'live_status'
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
}

export interface Backend {
  mode: 'demo' | 'supabase';
  getUser(): Promise<AppUser | null>;
  signInWithProvider(provider: AuthProvider): Promise<AppUser | null>;
  signInAsGuest(): Promise<AppUser | null>;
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

  listMembers(planId: string): Promise<Member[]>;
  addMember(planId: string, name: string): Promise<Member>;

  listExpenses(planId: string): Promise<Expense[]>;
  addExpense(
    planId: string,
    input: {
      payer_id: string;
      title: string;
      amount: number;
      participant_ids: string[];
      category?: Expense['category'];
    },
  ): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;

  /** 커플·친구 공동 던져두기 보드 */
  listBoards(): Promise<StashBoard[]>;
  createBoard(input: CreateBoardInput): Promise<StashBoard>;
  listStashes(boardId?: string): Promise<StashItem[]>;
  addStash(input: AddStashInput): Promise<StashItem>;
  likeStash(id: string): Promise<number>;
  deleteStash(id: string): Promise<void>;

  /** 내 코스 공개 템플릿 퍼가기 */
  listTemplates(): Promise<PublicTemplate[]>;
  publishTemplate(planId: string): Promise<PublicTemplate>;
  cloneTemplate(templateId: string): Promise<Plan>;
}
