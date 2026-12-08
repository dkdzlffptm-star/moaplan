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
  error?: 'invalid' | 'empty' | 'bad-state';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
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

/** `moaplan.demo.state.*` 값 하나를 검사한다. */
export function isValidBackupStateText(text: string): boolean {
  const state = JSON.parse(text) as unknown;
  if (!isRecord(state) || !Array.isArray(state.plans)) return false;
  if (!state.plans.every(isRenderableBackupPlan)) return false;
  if (state.items !== undefined && (!Array.isArray(state.items) || !state.items.every(isRenderableBackupItem))) return false;
  if (state.members !== undefined && !Array.isArray(state.members)) return false;
  if (state.expenses !== undefined && !Array.isArray(state.expenses)) return false;
  return true;
}

/**
 * 백업 파일(파싱된 JSON)에서 복원할 항목만 골라 검사한다.
 * 하나라도 이상하면 아무것도 쓰지 않도록 `ok:false` 를 돌려준다.
 */
export function validateBackupFile(parsed: unknown): BackupValidation {
  const items = isRecord(parsed) ? parsed.items : null;
  if (!isRecord(items)) return { ok: false, entries: [], error: 'invalid' };
  const entries = Object.entries(items).filter(
    ([key, value]) => key.startsWith('moaplan.') && typeof value === 'string',
  ) as [string, string][];
  if (entries.length === 0) return { ok: false, entries: [], error: 'empty' };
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
  return { ok: true, entries };
}
