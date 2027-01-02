/**
 * v23.59 ③ — 게스트 백업 안내에 **사실 한 줄**을 더하기 위한 기억.
 *
 * 3자 외부 평가(GPT-6 Luna·Claude Haiku: "게스트 일정이 언제 사라지는지·백업하면 무엇이 안전해지는지
 * 여전히 막연하다")를 받아, 안내 문구를 더 세게 쓰는 대신 **이 기기에서 마지막으로 백업한 때**를
 * 화면에 그대로 보여 준다. 아직 안 했으면 "아직이에요"라고 말하고, 했으면 날짜를 말한다.
 * 서버·계정과 무관한 기기 로컬 값이라 무료 원칙·개인정보 경계 밖으로 나가지 않는다.
 *
 * 저장 위치: localStorage `moaplan.backup.lastAt` (ISO 문자열)
 * 쓰는 곳: SettingsScreen 의 '일정 백업 파일 저장' 성공 직후
 * 읽는 곳: HomeScreen 게스트 백업 한 줄 · GuestSaveSheet '지금 해 두면 안전해요'
 */
const KEY = 'moaplan.backup.lastAt';



export function readLastBackupAt(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  } catch {
    return null;
  }
}

/** '12월 16일' — 마이페이지·시트에서 짧게 읽히는 표기. */
export function formatBackupDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** 마지막 백업이 오늘·어제·그 전인지 — '오늘'·'어제'·'N일 전'의 짧은 사실. */
export function backupAgeLabel(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const a = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((b - a) / 86400000);
  if (days <= 0) return '오늘';
  if (days === 1) return '어제';
  return `${days}일 전`;
}

/*
 * v23.62 ⑤ — 게스트 백업 **확인** (GPT-6 Luna: "백업을 권하기만 하고, 파일을 실제로 저장했는지
 * 확인하는 자리가 없다"). 내려받은 파일은 휴대폰 '다운로드' 폴더에 떨어지는데, 그 사실을 모르면
 * 다음에 잃어버려도 '백업했는데?'가 된다. 그래서 마지막 백업 **뒤에** 사용자가 스스로
 * '저장했어요'를 누른 때(`moaplan.backup.confirmedAt`)를 따로 기억하고, 시트가 그 상태를 말한다.
 * 확인은 권유가 아니라 사실 기록이다 — 강제하지 않고, 누르지 않으면 '확인 전'으로 남는다.
 */
const CONFIRM_KEY = 'moaplan.backup.confirmedAt';

export function markBackupConfirmed(at: Date = new Date()) {
  try {
    localStorage.setItem(CONFIRM_KEY, at.toISOString());
  } catch {
    /* 저장소를 못 쓰면 확인도 기억하지 못한다 — 화면은 '확인 전'으로 남는다. */
  }
}

export function readBackupConfirmedAt(): string | null {
  try {
    const raw = localStorage.getItem(CONFIRM_KEY);
    if (!raw) return null;
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  } catch {
    return null;
  }
}

/** 마지막 백업이 있고, 그 백업 이후에 '저장했어요' 확인을 누른 상태인가. */
export function isBackupConfirmed(lastBackupAt: string | null, confirmedAt: string | null = readBackupConfirmedAt()): boolean {
  if (!lastBackupAt || !confirmedAt) return false;
  return Date.parse(confirmedAt) >= Date.parse(lastBackupAt);
}

/*
 * v23.64 ⑤ — 이 기기에서 **백업 파일을 몇 번째 빈도로 받는지** 센다.
 *
 * 왜 필요한가
 *   v23.62~v23.63 에서 '받았어요' 확인과 '다시 저장'까지 붙였지만, 같은 사람이 세 번째 백업을 받는
 *   순간에도 화면은 첫 번째와 똑같은 문장을 반복했다(외부 평가: "반복 안내가 진전을 말하지 않는다").
 *   백업을 세 번 받는 사람은 임시 게스트로 계속 쓰고 있다는 뜻이므로, 그 자리에서 **계정으로 옮겨 두기**를
 *   한 번만 권한다(자동 이관은 여전히 보류 — 파일로 직접 옮기는 길만 안내한다).
 *
 * 저장 위치: localStorage `moaplan.backup.count` (정수 문자열)
 */
const COUNT_KEY = 'moaplan.backup.count';
/** 이 횟수째에 '계정으로 옮겨 두기'를 권한다 — 임시 저장으로 세 번을 넘긴 시점. */
export const BACKUP_RECOMMEND_AT = 3;

export function markBackupSaved(at: Date = new Date()) {
  try {
    localStorage.setItem(KEY, at.toISOString());
    const prev = Number(localStorage.getItem(COUNT_KEY) ?? '0');
    localStorage.setItem(COUNT_KEY, String((Number.isFinite(prev) ? prev : 0) + 1));
  } catch {
    /* 저장소를 못 쓰면 기억하지 않는다 — 화면은 '아직'으로 남을 뿐 기능은 그대로다. */
  }
}

/** 이 기기에서 백업 파일을 받은 횟수(읽지 못하면 0). */
export function readBackupCount(): number {
  try {
    const n = Number(localStorage.getItem(COUNT_KEY) ?? '0');
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

/*
 * v23.69 ② — 게스트 백업 복원이 **끝났다**는 사실을 다음 화면에 남긴다.
 *
 * 왜 필요한가
 *   백업 → 로그인 → 복원 3단계 중 마지막 '복원'은 성공 순간에 토스트 한 번, 곧바로 화면을 새로 고친다.
 *   새로 고침 뒤에는 "복원이 됐는지"를 확인할 자리가 없었다(GPT 2순위: "복원 완료 여부 확인").
 *   그래서 복원 성공 때 요약을 기기에 남기고, 새로 고친 마이 화면 맨 위에서
 *   '복원 완료 — 계정에 저장됐어요' 배너로 이어 보여 준다. 서버·계정과 무관한 기기 로컬 값이다.
 *
 * 저장 위치: localStorage `moaplan.restoreComplete.v1` (JSON { at, summary })
 */
const RESTORE_KEY = 'moaplan.restoreComplete.v1';

export interface RestoreCompleteNotice {
  at: number;
  summary: string;
  /**
   * v23.73 ③ — 복원된 **일정 개수**를 구조로 남긴다(GPT·Claude: "복원 완료 확인 강화").
   * 마이 배너·홈 가져오기 카드가 '일정 N개를 계정에 불러왔어요'를 분명히 보여 준다.
   * 이 필드가 없는 예전 기억값은 summary('일정 2개 · 장소 5곳')에서 읽어 낸다.
   */
  plans: number;
  /**
   * v23.120 ④ — 복원된 일정 제목(최대 3개). 마이 복원 완료 배너에서 '내가 옮긴 그 일정'을 눈으로 확인하게 한다(GPT 제안).
   * 예전 기억값에는 없을 수 있어 선택 필드로 둔다.
   */
  titles?: string[];
}

export function markRestoreComplete(summary: string, plans = 0, titles: string[] = [], at: Date = new Date()) {
  try {
    const cleanTitles = titles.map((t) => t.trim()).filter(Boolean).slice(0, 3);
    localStorage.setItem(RESTORE_KEY, JSON.stringify({ at: at.getTime(), summary, plans, titles: cleanTitles } satisfies RestoreCompleteNotice));
  } catch {
    /* 저장소를 못 쓰면 배너만 못 띄운다 — 복원 자체는 이미 끝났다. */
  }
}

export function readRestoreComplete(): RestoreCompleteNotice | null {
  try {
    const raw = localStorage.getItem(RESTORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RestoreCompleteNotice> | null;
    if (!parsed || typeof parsed.summary !== 'string') return null;
    const fromSummary = Number((/일정\s*(\d+)/.exec(parsed.summary) ?? [])[1] ?? 0) || 0;
    const titles = Array.isArray(parsed.titles)
      ? parsed.titles.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 3)
      : [];
    return {
      at: typeof parsed.at === 'number' ? parsed.at : 0,
      summary: parsed.summary,
      plans: typeof parsed.plans === 'number' ? parsed.plans : fromSummary,
      ...(titles.length > 0 ? { titles } : {}),
    };
  } catch {
    return null;
  }
}

export function clearRestoreComplete() {
  try {
    localStorage.removeItem(RESTORE_KEY);
  } catch {
    /* ignore */
  }
}

/*
 * v23.206 ② — 복원한 **백업 파일 지문** 기억(토요 컨설팅 Q5).
 * 복원은 '새 일정으로 추가' 정책이라, 같은 파일을 두 번 고르면 일정이 한 벌 더 생긴다.
 * 파일 원문 지문(backup.ts `backupFileFingerprint`)을 기기에 최대 10건까지 남겨,
 * 같은 지문의 파일을 다시 고르면 미리보기에서 "이 파일로 이미 N월 N일에 복원했어요 — 다시 복원하면
 * 일정이 한 벌 더 생겨요"를 보여 준다(그래도 복원은 가능).
 *
 * 저장 위치: localStorage `moaplan.restore.history.v1` (JSON 배열, 최신이 앞)
 */
const RESTORE_HISTORY_KEY = 'moaplan.restore.history.v1';
/** 기억하는 복원 지문 최대 개수. */
export const RESTORE_HISTORY_LIMIT = 10;

export interface RestoreHistoryEntry {
  fingerprint: string;
  /** 복원한 시각(ms) */
  at: number;
  /** 그때 복원한 일정 수 */
  plans: number;
}

function normalizeHistory(raw: unknown): RestoreHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: RestoreHistoryEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Partial<RestoreHistoryEntry>;
    if (typeof r.fingerprint !== 'string' || !r.fingerprint) continue;
    const at = typeof r.at === 'number' && Number.isFinite(r.at) ? r.at : 0;
    const plans = typeof r.plans === 'number' && Number.isFinite(r.plans) ? r.plans : 0;
    if (out.some((e) => e.fingerprint === r.fingerprint)) continue;
    out.push({ fingerprint: r.fingerprint, at, plans });
  }
  return out.slice(0, RESTORE_HISTORY_LIMIT);
}

/** 기기에 남긴 복원 지문 목록(최신이 앞, 최대 10건). */
export function readRestoreHistory(): RestoreHistoryEntry[] {
  try {
    const raw = localStorage.getItem(RESTORE_HISTORY_KEY);
    if (!raw) return [];
    return normalizeHistory(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** 같은 파일(지문)을 전에 복원한 적이 있으면 그 기록. */
export function findRestoreHistory(fingerprint: string | null | undefined): RestoreHistoryEntry | null {
  if (!fingerprint) return null;
  return readRestoreHistory().find((e) => e.fingerprint === fingerprint) ?? null;
}

/** 복원을 마친 파일의 지문을 남긴다 — 같은 지문은 맨 앞으로 올리고 새 기록은 최대 10건까지만 둔다. */
export function markRestoreHistory(fingerprint: string | null | undefined, plans = 0, at: Date = new Date()) {
  if (!fingerprint) return;
  try {
    const prev = readRestoreHistory().filter((e) => e.fingerprint !== fingerprint);
    const next: RestoreHistoryEntry[] = [
      { fingerprint, at: at.getTime(), plans: Number.isFinite(plans) ? plans : 0 },
      ...prev,
    ].slice(0, RESTORE_HISTORY_LIMIT);
    localStorage.setItem(RESTORE_HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* 저장소를 못 쓰면 중복 경고만 못 띄운다 — 복원 자체는 이미 끝났다. */
  }
}

/** 복원 지문 기억을 비운다(검사·초기화용). */
export function clearRestoreHistory() {
  try {
    localStorage.removeItem(RESTORE_HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

/** '2월 3일' — 중복 복원 경고 문장에 쓰는 짧은 날짜. */
export function formatRestoreDay(at: number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}


/*
 * v23.206 ② — 백업 성공 사실이 **복원 미리보기 모달이 열려 토스트가 닫힌 뒤에도** 남게 한다
 * (GPT-6 Luna·Claude Haiku 공통 지적: 백업 직후 파일을 고르면 모달이 배경 토스트를 닫아 성공 여부를 놓친다).
 * 토스트는 모달과 함께 닫히는 것이 깔끔하므로(유지), 대신 06a 백업·복원 카드 제목 옆에
 * `readLastBackupAt()`(기기 로컬 `moaplan.backup.lastAt`)을 읽은 작은 배지를 남긴다.
 *   · 60초 이내 → '최근 백업 방금 전'
 *   · 같은 날 → '오늘 HH:MM 백업됨'
 *   · 어제 → '어제 HH:MM 백업됨'
 *   · 그 이전 → 'M월 D일 HH:MM 백업됨'
 * 카드 높이는 그대로(제목 줄 안 배지 — 06a 390/360 탭바 경계 0 유지).
 */
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLastBackupBadge(iso: string | null | undefined, now: Date = new Date(), lang: 'ko' | 'en' = 'ko'): string | null {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const diffMs = now.getTime() - then.getTime();
  if (diffMs < 60000) return lang === 'en' ? 'Last backup just now' : '최근 백업 방금 전';
  const hm = `${pad2(then.getHours())}:${pad2(then.getMinutes())}`;
  const dayA = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const dayB = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((dayB - dayA) / 86400000);
  if (days <= 0) return lang === 'en' ? `Backed up today ${hm}` : `오늘 ${hm} 백업됨`;
  if (days === 1) return lang === 'en' ? `Backed up yesterday ${hm}` : `어제 ${hm} 백업됨`;
  const md = lang === 'en' ? `${then.getMonth() + 1}/${then.getDate()}` : `${then.getMonth() + 1}월 ${then.getDate()}일`;
  return lang === 'en' ? `Backed up ${md} ${hm}` : `${md} ${hm} 백업됨`;
}
