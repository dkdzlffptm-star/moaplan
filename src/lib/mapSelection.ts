/**
 * v23.177 ① — 지도 핀 ↔ 타임라인 카드 양방향 선택의 순수 규칙.
 *
 * 어댑터(Leaflet · Google · Kakao) 세 곳이 같은 기준으로 핀 톤을 정하고,
 * RouteMap 이 'N번 장소 카드 보기' 문구를 만들 때 쓴다. DOM 없이 단위 검사가 가능하다.
 */
export type PinVisualState = 'selected' | 'leg' | 'dimmed' | 'normal';

/**
 * 핀 하나의 시각 상태.
 * - selected: 방금 누른 핀(강조)
 * - leg: 구간 칩을 누르고 있는 동안 그 구간의 두 핀(강조)
 * - dimmed: 다른 핀이 선택돼 강조를 뺀 핀(톤 낮춤)
 * - normal: 아무것도 선택되지 않은 기본
 */
export function pinVisualState(
  id: string,
  selectedId: string | null | undefined,
  highlightIds?: readonly string[] | null,
): PinVisualState {
  if (selectedId && id === selectedId) return 'selected';
  if (highlightIds && highlightIds.includes(id)) return 'leg';
  if (selectedId) return 'dimmed';
  return 'normal';
}

/** 선택한 핀의 'N번 장소 카드 보기' 문구 — 번호 핀은 번호, 메모 핀(📝)은 '메모 카드'. */
export function placeCardCtaLabel(
  marker: { index?: number; label?: string; tone?: string } | null | undefined,
  lang: 'ko' | 'en' = 'ko',
): string {
  const en = lang === 'en';
  if (!marker) return en ? 'View card' : '장소 카드 보기';
  if (typeof marker.index === 'number') return en ? `View card ${marker.index}` : `${marker.index}번 장소 카드 보기`;
  if (marker.tone === 'memo' || (marker.label ?? '').includes('📝')) return en ? 'View note card' : '메모 카드 보기';
  const label = (marker.label ?? '').trim();
  if (label) return en ? `View card ${label}` : `${label}번 장소 카드 보기`;
  return en ? 'View card' : '장소 카드 보기';
}
