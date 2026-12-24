/**
 * v23.55 ① — 상단 '도착' 2자 축약의 뜻을 **처음 한 번만** 알려 주는 말풍선.
 *
 * 왜 필요한가
 *   v23.54 에서 상단 밀도를 낮추려고 '도착 현황'(4자)을 '도착'(2자)으로 줄였다. 목적지 폭은
 *   260px 로 넓어졌지만, 외부 평가(3자 공통)는 "2자만 보고는 무엇을 켜는 것인지 모르겠다 —
 *   일행과 실시간 위치를 공유한다는 설명이 화면 어디에도 없다"고 했다.
 *   헤더의 '여행 모드' 스위치 유지 계약(v2351/v2353)과 밀도 계약(v2354)은 그대로 두고,
 *   **처음 일정 화면을 열 때 한 번** 말풍선으로 뜻을 풀어 주고 닫으면 다시 띄우지 않는다.
 *   닫기(X) 또는 '도착'을 누르는 순간을 '봤다'로 기억한다(`moaplan.liveHint.v1` = 'done').
 */
const SEEN_KEY = 'moaplan.liveHint.v1';

/** '도착' 안내 말풍선을 이미 봤는가(닫았는가). 저장소를 못 읽으면 띄우지 않는다. */
export function liveHintSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === 'done';
  } catch {
    return true;
  }
}

export function markLiveHintSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, 'done');
  } catch {
    /* 저장을 못 하면 이번 화면에서만 닫힌다 */
  }
}

/**
 * v23.121 ⑤ — '상태만' 토글이 무슨 뜻인지 **처음 켤 때 한 번만** 짧게 알려 주는 안내.
 *
 * 헤더 라벨 아래 '상태만' 두 글자만으로는 왜 '위치 공유'가 GPS 자동 추적이 아닌지 처음 보는
 * 사람이 알기 어렵다(Claude Haiku 5.5 2순위). 토글을 처음 켜는 순간 토스트 한 줄로
 * "위치를 자동으로 보내지 않고 출발·도착 상태만 보여요"를 말하고, 그 뒤로는 조용히 둔다
 * (`moaplan.liveStatusNote.v1` = 'done'). 이미 켜져 있는 일정을 열기만 한 경우에는 띄우지 않는다.
 */
const STATUS_SEEN_KEY = 'moaplan.liveStatusNote.v1';

export function liveStatusNoteSeen(): boolean {
  try {
    return localStorage.getItem(STATUS_SEEN_KEY) === 'done';
  } catch {
    return true;
  }
}

export function markLiveStatusNoteSeen(): void {
  try {
    localStorage.setItem(STATUS_SEEN_KEY, 'done');
  } catch {
    /* 저장을 못 하면 이번 화면에서만 띄운다 */
  }
}
