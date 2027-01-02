import type { Expense, Member, Plan, PlanItem, SavedPlace, StashBoard, StashItem } from '../types';

/**
 * 백업 JSON 복원 검사 (v23.7).
 *
 * 복원은 기존 일정·프로필을 통째로 덮어쓰는 되돌리기 어려운 작업이다.
 * 예전에는 `plans` 가 배열인지만 보아서, 일정 안의 날짜가 객체이거나 항목이 문자열인
 * 파일도 통과했다. 그 상태로 새로고침하면 홈 정렬(`start_date.localeCompare`)에서
 * 앱이 하얗게 죽었다. 그래서 **쓰기 전에** 일정의 뼈대(문자열 날짜·배열 항목)까지 본다.
 */
export interface BackupValidation {
  ok: boolean;
  entries: [string, string][];
  error?: 'invalid' | 'empty' | 'bad-state' | 'bad-data';
  /** 서버(클라우드) 데이터 백업 — 계정에 다시 만들 수 있는 일정·보관함·저장 장소 */
  data?: BackupData;
}

/** 일정 하나를 되살리는 데 필요한 것 전부. */
export interface BackupPlanBundle {
  plan: Plan;
  items: PlanItem[];
  members: Member[];
  expenses: Expense[];
}

/** 공동보관함 하나와 그 안의 장소. */
export interface BackupBoardBundle {
  board: StashBoard;
  items: StashItem[];
}

/**
 * 서버 모드 백업의 본문(v23.20 ①-2).
 *
 * 예전 백업은 localStorage 의 `moaplan.*` 키만 담아, 일정이 서버에 있는 사용자는
 * **일정이 하나도 없는 JSON**(597바이트)을 받았다. 이제 서버에서 읽은 일정·장소·참여자·
 * 지출·보관함·내 장소를 담고, 복원은 새 일정으로 다시 만든다(기존 데이터는 건드리지 않는다).
 */
export interface BackupData {
  plans: BackupPlanBundle[];
  boards: BackupBoardBundle[];
  saved_places: SavedPlace[];
  /** 내가 주최자가 아니라 함께 쓰는 일정 — 내 백업에 사본으로 만들지 않고 개수만 알린다. */
  shared_plans_skipped?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isFilledString(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringList(value: unknown): boolean {
  return Array.isArray(value) && value.every((row) => typeof row === 'string');
}

/** 백업의 일정 한 건이 화면을 그릴 수 있는 최소 뼈대를 갖췄는가. */
export function isRenderableBackupPlan(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || !value.id.trim()) return false;
  if (typeof value.title !== 'string') return false;
  if (typeof value.start_date !== 'string') return false;
  if (value.end_date != null && typeof value.end_date !== 'string') return false;
  if (value.flights != null && !Array.isArray(value.flights)) return false;
  if (value.pinned_info != null && !Array.isArray(value.pinned_info)) return false;
  if (value.checklist != null && !Array.isArray(value.checklist)) return false;
  if (value.destination_meta != null && !isRecord(value.destination_meta)) return false;
  return true;
}

function isRenderableBackupItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (typeof value.day_index !== 'number' || !Number.isFinite(value.day_index)) return false;
  if (value.time != null && typeof value.time !== 'string') return false;
  return true;
}

/**
 * 백업의 참여자 한 명.
 * 예전에는 `Array.isArray(members)` 만 보아서, 배열 안에 null 이 섞인 파일이 통과했다.
 * 복원 뒤 저장소를 읽다가 그 원소에서 예외가 나면 **앱이 일정 전체를 못 읽어**
 * 샘플 일정만 보이는 상태가 됐다(복원한 내 일정이 사라진 것처럼 보임 — v23.14).
 */
export function isRenderableBackupMember(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isFilledString(value.id)) return false;
  if (typeof value.name !== 'string') return false;
  return true;
}

/**
 * 백업의 지출 한 건.
 * `participant_ids` 가 없거나 숫자가 아닌 금액이 있으면 정산 계산이 TypeError·
 * '012000' 같은 문자열 합계를 내 화면이 하얗게 죽었다(v23.14).
 */
export function isRenderableBackupExpense(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isFilledString(value.id) || !isFilledString(value.payer_id)) return false;
  if (value.plan_id != null && typeof value.plan_id !== 'string') return false;
  if (typeof value.title !== 'string') return false;
  const amount = Number(value.amount);
  if (!Number.isFinite(amount) || amount < 0) return false;
  if (!isStringList(value.participant_ids)) return false;
  if (value.exact_amounts != null && !isRecord(value.exact_amounts)) return false;
  return true;
}

/** 목록 안의 모든 항목이 '객체'인지 — null·문자열 원소가 화면을 죽이지 않게. */
function isRecordList(value: unknown): boolean {
  return Array.isArray(value) && value.every(isRecord);
}

/** `moaplan.demo.state.*` 값 하나를 검사한다. */
export function isValidBackupStateText(text: string): boolean {
  const state = JSON.parse(text) as unknown;
  if (!isRecord(state) || !Array.isArray(state.plans)) return false;
  if (!state.plans.every(isRenderableBackupPlan)) return false;
  if (state.items !== undefined && (!Array.isArray(state.items) || !state.items.every(isRenderableBackupItem))) return false;
  // 참여자·지출은 정산 화면이 바로 계산에 쓰는 값이라 뼈대까지 본다(v23.14).
  if (state.members !== undefined && (!Array.isArray(state.members) || !state.members.every(isRenderableBackupMember))) return false;
  if (state.expenses !== undefined && (!Array.isArray(state.expenses) || !state.expenses.every(isRenderableBackupExpense))) return false;
  // 나머지 목록도 null·원시값 원소가 있으면 화면이 죽거나 조용히 사라지므로 객체만 받는다.
  for (const key of ['notices', 'noticeChecks', 'savedPlaces', 'stashes', 'boards', 'invites', 'itemComments']) {
    const value = (state as Record<string, unknown>)[key];
    if (value !== undefined && !isRecordList(value)) return false;
  }
  if (state.templates !== undefined) {
    if (!Array.isArray(state.templates)) return false;
    if (!state.templates.every((row) => isRecord(row) && isRenderableBackupPlan(row.plan))) return false;
  }
  return true;
}

function isRenderableBackupBoard(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isFilledString(value.id) || typeof value.name !== 'string') return false;
  if (!isStringList(value.members)) return false;
  return true;
}

function isRenderableBackupStash(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isFilledString(value.id) || !isFilledString(value.board_id)) return false;
  if (!isFilledString(value.name)) return false;
  return true;
}

function isRenderableBackupSavedPlace(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isFilledString(value.id) || !isFilledString(value.name)) return false;
  return true;
}

/**
 * 서버 데이터 백업 본문 검사.
 * 일정·항목·참여자·지출은 복원 중 화면이 바로 쓰는 값이라 뼈대까지 확인한다(v23.7·v23.14 규칙 그대로).
 */
export function isValidBackupData(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.plans)) return false;
  for (const bundle of value.plans) {
    if (!isRecord(bundle)) return false;
    if (!isRenderableBackupPlan(bundle.plan)) return false;
    if (!Array.isArray(bundle.items) || !bundle.items.every(isRenderableBackupItem)) return false;
    if (bundle.members !== undefined && (!Array.isArray(bundle.members) || !bundle.members.every(isRenderableBackupMember))) return false;
    if (bundle.expenses !== undefined && (!Array.isArray(bundle.expenses) || !bundle.expenses.every(isRenderableBackupExpense))) return false;
  }
  if (value.boards !== undefined) {
    if (!Array.isArray(value.boards)) return false;
    for (const bundle of value.boards) {
      if (!isRecord(bundle) || !isRenderableBackupBoard(bundle.board)) return false;
      if (!Array.isArray(bundle.items) || !bundle.items.every(isRenderableBackupStash)) return false;
    }
  }
  if (value.saved_places !== undefined) {
    if (!Array.isArray(value.saved_places) || !value.saved_places.every(isRenderableBackupSavedPlace)) return false;
  }
  return true;
}

/**
 * 백업 파일(파싱된 JSON)에서 복원할 항목만 골라 검사한다.
 * 하나라도 이상하면 아무것도 쓰지 않도록 `ok:false` 를 돌려준다.
 */
export function validateBackupFile(parsed: unknown): BackupValidation {
  if (!isRecord(parsed)) return { ok: false, entries: [], error: 'invalid' };
  const items = isRecord(parsed.items) ? parsed.items : {};
  const entries = Object.entries(items).filter(
    ([key, value]) => key.startsWith('moaplan.') && typeof value === 'string',
  ) as [string, string][];
  let data: BackupData | undefined;
  if (parsed.data !== undefined) {
    if (!isValidBackupData(parsed.data)) return { ok: false, entries: [], error: 'bad-data' };
    data = parsed.data as BackupData;
  }
  const hasData = Boolean(data && (data.plans.length > 0 || data.boards.length > 0 || data.saved_places.length > 0));
  if (entries.length === 0 && !hasData) return { ok: false, entries: [], error: 'empty' };
  try {
    for (const [key, value] of entries) {
      if (key.startsWith('moaplan.demo.state.') && !isValidBackupStateText(value)) {
        return { ok: false, entries: [], error: 'bad-state' };
      }
      if (key === 'moaplan.demo.session.v1') {
        const session = JSON.parse(value) as unknown;
        if (!isRecord(session)) return { ok: false, entries: [], error: 'invalid' };
      }
    }
  } catch {
    return { ok: false, entries: [], error: 'bad-state' };
  }
  return { ok: true, entries, data };
}

/**
 * v23.198 ② — 백업 **파일 지문**(토요 컨설팅 Q5).
 * 같은 파일을 두 번 복원하면 일정이 한 벌 더 생기므로, 미리보기에서 "이 파일로 이미 N월 N일에 복원했어요"를
 * 보여 주기 위해 파일 원문의 지문을 만든다.
 *
 *   · 보안 컨텍스트(https·localhost)에서는 `crypto.subtle` SHA-256 — 파일이 한 글자만 달라도 다르다.
 *   · 비보안 컨텍스트(http LAN 등)에서는 길이 + 앞뒤 128자 FNV-1a 지문으로 대체한다.
 */
export function fallbackBackupFingerprint(text: string): string {
  const fnv = (part: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < part.length; i += 1) {
      h ^= part.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  };
  const head = text.slice(0, 128);
  const tail = text.length > 128 ? text.slice(-128) : '';
  return `len${text.length}-${fnv(head)}-${fnv(tail)}`;
}

export async function backupFileFingerprint(text: string): Promise<string> {
  try {
    const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
    if (subtle && typeof subtle.digest === 'function' && typeof TextEncoder !== 'undefined') {
      const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
      const bytes = new Uint8Array(digest);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `sha256:${hex}`;
    }
  } catch {
    /* 비보안 컨텍스트·구형 브라우저 — 대체 지문으로 내려간다. */
  }
  return fallbackBackupFingerprint(text);
}
