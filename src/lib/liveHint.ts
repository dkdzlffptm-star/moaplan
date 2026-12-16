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
