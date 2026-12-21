/**
 * v23.103 ⑤ — 레이아웃 공통 상수(토스트 · 고정 CTA · 하단 탭바).
 *
 * 왜 한 곳에 모으나
 *   Haiku 외부 평가(2026-12-21): "한 버전에 가림·중첩·정렬 수정 7건 = 레이아웃 미고정 신호 —
 *   토스트·고정 CTA·탭바의 z-index/safe-area 오프셋을 공통 상수로 두라". 숫자가 Toast.tsx·App.tsx·
 *   RouteMap.tsx·index.css 에 흩어져 있어 한쪽만 만지면 다른 쪽과 어긋났다.
 *
 *   여기 있는 값은 화면 코드가 **같은 뜻으로 같은 숫자**를 쓰게 하는 기준이다. Tailwind 클래스 문자열은
 *   정적 스캔 대상이라 클래스는 그대로 두고, 계산·스타일·검사가 쓰는 값만 이 상수를 본다.
 */
export const LAYOUT = {
  /** 상단(placement='top') 토스트가 헤더 제목줄+목적지줄 바로 아래 붙는 위치(px) */
  toastTopOffset: 104,
  /** 일반 화면의 하단 토스트 아래 여백(px) — 탭바 위 */
  toastBottomDefault: 88,
  /** 홈의 '+ 새 일정' FAB(70~120px)을 피하는 아래 여백(px) */
  toastBottomHome: 140,
  /** 상단 토스트가 떠 있는 동안 일정 헤더 안에서 비워 주는 높이(px) */
  toastTopSpacer: 38,
  /** 첫 조작 안내 줄('누르면 닫기 · 길게 누르면 유지')까지 함께 뜰 때의 자리 확보(px) */
  toastTopSpacerHint: 56,
  /** 상단 토스트 ↔ 바로 아래 띠('위치 공유' 말풍선) 사이 최소 세로 간격(px) */
  toastStripGap: 16,
  /** 본문 아래 여백(px) — 하단 탭바(약 68px) + 여유(24px) */
  bottomNavClearance: 92,
  /** 지도 구간 칩 목록이 하단 탭바에 닿기 전에 남기는 여유(px) */
  navTopGap: 10,
  /** 펼침 직후 자동 스크롤 보정을 재는 지연(ms) */
  scrollCorrectionDelay: 60,
} as const;

/**
 * 상단 토스트와 그 아래 띠가 겹치지 않고 최소 간격을 지키는지 — 화면 검사·회귀 체크의 기준.
 * 두 값은 뷰포트 기준 top/bottom(px).
 */
export function toastStripGapOk(toastBottom: number, stripTop: number, minGap: number = LAYOUT.toastStripGap): boolean {
  return Number.isFinite(toastBottom) && Number.isFinite(stripTop) && stripTop - toastBottom >= minGap;
}
