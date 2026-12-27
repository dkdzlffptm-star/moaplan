/**
 * v23.146 ③ — 장소 검색의 '결과 없음'과 '연결 실패'를 구분하기 위한 작은 표시.
 *
 * photon·geocode(searchOsm/fetchJson)·kakaoLocal 검색은 실패해도 조용히 빈 배열을 돌려준다(무료 소스 체인).
 * 그 결과 예전에는 오프라인·일시 장애 때도 장소 시트가 "지도 검색 결과가 없어요"라고 단정했다.
 * 검색 요청이 실패(네트워크 오류·비정상 응답)한 순간을 기록해 두고,
 * PlaceSheet 가 navigator.onLine 과 함께 보고 알맞은 안내(오프라인/연결 실패 + 다시 검색)를 보여 준다.
 */
let lastFailureAt = 0;
let failureCount = 0;

export function markSearchNetFailure(): void {
  lastFailureAt = Date.now();
  failureCount += 1;
}

/** 이번 검색을 시작하기 전에 찍어 둔 값과 비교해 '이번 검색에서 실패가 있었는지'만 본다(이전 검색의 실패 잔상 제거). */
export function searchFailureCount(): number {
  return failureCount;
}

export function searchNetFailedRecently(windowMs = 6000): boolean {
  return Date.now() - lastFailureAt <= windowMs;
}

export function isOfflineNow(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
