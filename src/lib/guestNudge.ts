/**
 * v23.49 ② — 게스트 **저장·백업 유도 전진**.
 *
 * 왜 필요한가
 *   v23.47 에서 홈 칩을 누르면 저장·백업 안내 시트를 열게 했지만, 평가는 여전히 같은 곳을 찍었다
 *   (GPT·Claude): "게스트가 만든 것이 **쌓인 뒤**에는 아무도 말해 주지 않는다". 안내가 보이는 자리는
 *   홈의 작은 칩 하나뿐이라, 일정을 만들며 장소를 담는 동안에는 그 칩을 볼 일이 없다.
 *
 * 무엇을 하나
 *   게스트가 **장소를 3곳 이상 담은 직후**(데이터가 '버리기 아까운' 크기가 된 순간) 또는 **공유 직전**
 *   (남에게 보여 주기 전)에 저장·백업 안내 시트를 **한 번** 띄운다.
 *   · 이미 안내를 본 사람에게는 다시 띄우지 않는다(`moaplan.guestSaveNudge.v1` = 'done').
 *   · 홈 칩으로 스스로 열어 본 경우도 '봤다'로 친다 — 같은 말을 두 번 하지 않는다.
 *   · 계정 사용자·데모 모드는 대상이 아니다(게스트의 로컬 저장 문제라서).
 */
import type { PlanItem } from '../types';

const SEEN_KEY = 'moaplan.guestSaveNudge.v1';
/** 이만큼 담으면 '이제 잃으면 아깝다' — 3곳은 하루 동선 하나가 되는 최소 크기다. */
export const GUEST_NUDGE_PLACES = 3;

export type GuestNudgeReason = 'places' | 'share' | 'strip';

/** 저장·백업 안내를 이미 봤는가(자동 노출·홈 칩 모두 이 키를 쓴다). */
export function guestNudgeSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === 'done';
  } catch {
    return true; // 저장소를 못 읽으면 띄우지 않는다(모달이 반복되는 쪽이 더 나쁘다)
  }
}

export function markGuestNudgeSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, 'done');
  } catch {
    /* 저장을 못 하면 이번 화면에서만 조용히 지나간다 */
  }
}

/**
 * '장소'로 세는 항목 — 메모 핀(📝)과 메모 전용 줄은 장소가 아니다.
 * 주소나 좌표가 있는 항목만 세어, 빈 카드로 숫자를 채우지 않는다.
 */
export function countNudgePlaces(items: PlanItem[]): number {
  return items.filter((item) => !item.memo_pin && (Boolean(item.address) || typeof item.lat === 'number')).length;
}

/**
 * v23.65 ① — 게스트 **첫 저장 순간**의 상주(strip) 안내.
 *
 * 3자 외부 평가(v23.64)의 지적: 지금의 자동 안내는 '장소 3곳' 또는 '공유 직전'에 1회 떠서,
 * 이미 세 번 백업한 사람에게만 닿는다 — 일정에 **처음 하나를 담는 순간**에는 아무 말이 없다.
 * 그래서 모달을 하나 더 띄우는 대신(그건 방해다), 일정 화면 안에 **한 줄짜리 상주 안내**를 둔다.
 *   · 게스트가 항목(장소·메모)을 하나라도 담으면 그때부터 보인다.
 *   · 백업 파일을 받고 '저장했어요'까지 확인하면 사라진다 — 안내가 진전을 따라간다.
 *   · 자동 이관은 여전히 보류다(문구에 '계정으로 옮긴다'를 약속하지 않는다).
 */
export function guestFirstSaveStrip(
  isGuest: boolean,
  items: PlanItem[],
  opts: { backupConfirmed?: boolean; dismissed?: boolean } = {},
): boolean {
  if (!isGuest) return false;
  if (opts.backupConfirmed) return false;
  /*
   * v23.66 ② — 인지한 사람이 직접 접을 수 있다(3자 평가: "스트립을 인지 후 접을 수 없음").
   * 접기는 **이번 세션 동안만** — `guestFirstSaveStripDismissKey` 를 sessionStorage 에 남겨
   * 앱을 다시 열면(새 세션) 다시 보인다. 백업 확인 시 자동 소멸(v23.65 ①)은 그대로다.
   */
  if (opts.dismissed) return false;
  return items.length >= 1;
}

/**
 * v23.66 ② — 스트립 접기 상태를 담는 세션 키. sessionStorage 라 탭·앱을 닫으면 사라지고,
 * localStorage 처럼 '영구히 껐다'가 되지 않는다(안내가 영영 사라지는 쪽이 더 나쁘다).
 */
export const GUEST_STRIP_DISMISS_KEY = 'moaplan.guestFirstSaveStrip.closed.v1';

/** 이번 세션에 사용자가 스트립을 접었는가. 저장소를 못 읽으면 접지 않은 것으로 본다. */
export function guestStripDismissed(): boolean {
  try {
    return sessionStorage.getItem(GUEST_STRIP_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** 스트립을 이번 세션 동안 접는다(`×`). */
export function dismissGuestStrip(): void {
  try {
    sessionStorage.setItem(GUEST_STRIP_DISMISS_KEY, '1');
  } catch {
    /* 저장을 못 하면 이번 화면에서만 사라진다(상위 state 로 처리) */
  }
}

/** 지금 이 순간 안내를 띄워야 하는가 — 조건이 맞으면 이유를 돌려준다. */
export function guestNudgeReason(
  isGuest: boolean,
  items: PlanItem[],
  opts: { sharing?: boolean } = {},
): GuestNudgeReason | null {
  if (!isGuest) return null;
  if (guestNudgeSeen()) return null;
  if (opts.sharing) return 'share';
  return countNudgePlaces(items) >= GUEST_NUDGE_PLACES ? 'places' : null;
}

/**
 * v23.101 ① — 게스트가 **첫 일정을 저장하는 순간** 한 번 띄우는 가벼운 백업 안내의 저장 키.
 *
 * 자동 이관은 보류 중이라, 첫 일정을 막 만든 직후가 '이 기기에만 저장된다'는 사실을
 * 가장 먼저 알려 줄 자리다. 별도 배너·모달을 더 만들지 않고 일정 생성 토스트 한 번을
 * 이 문구로 바꿔, 브라우저(기기)당 1회만 보여 준다 — 장소 3곳 안내(guestNudge)와 별개 흐름이다.
 */
export const FIRST_PLAN_NUDGE_KEY = 'moaplan.firstPlanNudge.v1';

/** 첫 일정 저장 순간 안내를 지금 띄울지 — 게스트이고 아직 이 기기에서 안 띄웠으면 true(그리고 '봤음'으로 기록). */
export function takeFirstPlanNudge(isGuest: boolean): boolean {
  if (!isGuest) return false;
  try {
    if (localStorage.getItem(FIRST_PLAN_NUDGE_KEY) === 'done') return false;
    localStorage.setItem(FIRST_PLAN_NUDGE_KEY, 'done');
    return true;
  } catch {
    /* 저장소를 못 읽으면 반복 노출이 되므로 띄우지 않는다 */
    return false;
  }
}

/**
 * v23.124 ⑤ — 게스트 일정이 **두 개 이상이 된 순간** 한 번만 띄우는 가벼운 백업 권유.
 *
 * Claude Haiku 5.5 제안(게스트 백업 안내 시점 최적화): 첫 일정 토스트(1회)와 장소 3곳 안내(게스트 시트 모달)는
 * 이미 있지만, 일정이 둘째로 늘어난 순간은 '이 기기에만 쌓이고 있다'는 사실이 가장 자연스럽게 와닿는 때다.
 * 첫 저장 토스트와 겹치지 않게 일정 생성 결과에 따라 한 번만(브라우저당 1회) 띄우고,
 * 옮기는 순서는 다른 안내와 같은 말('백업 저장 → 로그인 → 복원')로 적는다 — 자동 이관 아님.
 */
export const SECOND_PLAN_NUDGE_KEY = 'moaplan.secondPlanNudge.v1';

/** 게스트 일정이 2개 이상이 된 순간의 백업 권유를 지금 띄울지 — 게스트·2개 이상·이 기기에서 처음일 때만 true(그리고 '봤음' 기록). */
export function takeSecondPlanNudge(isGuest: boolean, planCount: number): boolean {
  if (!isGuest) return false;
  if (!Number.isFinite(planCount) || planCount < 2) return false;
  try {
    if (localStorage.getItem(SECOND_PLAN_NUDGE_KEY) === 'done') return false;
    localStorage.setItem(SECOND_PLAN_NUDGE_KEY, 'done');
    return true;
  } catch {
    /* 저장소를 못 읽으면 반복 노출이 되므로 띄우지 않는다 */
    return false;
  }
}
