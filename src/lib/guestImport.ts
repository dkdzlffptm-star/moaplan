/**
 * v23.54 ② — 게스트 일정 가져오기 진입점.
 *
 * 게스트로 쓰다가 **다른 계정으로 로그인**하면(예: 카카오 로그인 = 새 계정) 그때까지 만든
 * 게스트 일정은 새 계정에 이어지지 않는다(자동 이관은 보류 항목 — 넣지 않는다).
 * 대신 이미 있는 길이 있다: 게스트일 때 **백업 파일로 저장**해 두었다면, 새 계정에서
 * 마이 › 고급 › '백업 파일에서 복원' 으로 새 일정으로 가져올 수 있다.
 *
 * 그런데 로그인 직후에는 그 길을 아무도 알려 주지 않아(3자 평가 지적),
 * 로그인한 사람이 바로 보는 홈에 '게스트 일정 가져오기' 안내를 한 번 띄우고,
 * 누르면 마이의 **백업 파일에서 복원** 줄을 펼쳐 준다.
 *
 * 판단 규칙
 *   · 게스트로 쓰는 동안 그 게스트 uid 를 기기에 적어 둔다(`rememberGuestSession`).
 *   · 로그인한 뒤 그 uid 가 **지금 계정과 다르면** 게스트 일정은 이 계정에 없다 → 안내한다.
 *   · 같은 uid 면(Google 연결 = 같은 익명 계정에 identity 를 붙임) 일정이 이미 이어져 있으므로 안내하지 않는다.
 *   · 닫거나 '가져오기'로 이동하면 적어 둔 값을 지운다(한 번만 안내).
 */
const KEY = 'moaplan.guestImport.v1';

export interface GuestImportHint {
  /** 게스트로 쓰던 동안의 계정 id */
  guestUid: string;
  /** 기록한 시각(ms) */
  at: number;
}

function readRaw(): GuestImportHint | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestImportHint> | null;
    if (!parsed || typeof parsed.guestUid !== 'string' || !parsed.guestUid) return null;
    return { guestUid: parsed.guestUid, at: typeof parsed.at === 'number' ? parsed.at : 0 };
  } catch {
    return null;
  }
}

/** 게스트 세션을 쓰는 동안 그 uid 를 기기에 적어 둔다(새로 적을 때만). */
export function rememberGuestSession(uid: string | null | undefined): void {
  if (!uid) return;
  try {
    const prev = readRaw();
    if (prev && prev.guestUid === uid) return;
    localStorage.setItem(KEY, JSON.stringify({ guestUid: uid, at: Date.now() } satisfies GuestImportHint));
  } catch {
    /* 저장소를 못 써도 앱 동작은 그대로 */
  }
}

export function readGuestImportHint(): GuestImportHint | null {
  return readRaw();
}

/** 로그인한 계정에 '게스트 일정 가져오기' 안내를 보여 줄지. */
export function shouldOfferGuestImport(
  user: { id?: string | null; is_guest?: boolean } | null | undefined,
  hint: GuestImportHint | null,
): boolean {
  if (!user || !user.id || user.is_guest) return false;
  if (!hint || !hint.guestUid) return false;
  return hint.guestUid !== user.id;
}

export function clearGuestImportHint(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
