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

export function markBackupSaved(at: Date = new Date()) {
  try {
    localStorage.setItem(KEY, at.toISOString());
  } catch {
    /* 저장소를 못 쓰면 기억하지 않는다 — 화면은 '아직'으로 남을 뿐 기능은 그대로다. */
  }
}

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
