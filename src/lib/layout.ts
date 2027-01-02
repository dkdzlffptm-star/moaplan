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
  /**
   * v23.203 ① — 마이페이지처럼 헤더 바로 아래에 접힌 경고 배너·보관/지우기 요약이 붙은 화면에서
   * 상단 wrap 알약을 화면 맨 위(safe-area + 8px)에 고정하는 오프셋(px).
   * 104px(헤더 아래)에 두면 알약(2~3줄 · 46~66px)이 배너와 `지우기: 브라우저 설정 › 사이트 데이터 삭제` 줄을 덮었다.
   * 맨 위 8px 에서 시작하면 배너(390 top 66 · 360 top 64) 위에서 끝나 배너·요약 두 줄·카드가 모두 온전히 보인다.
   */
  toastTopOffsetAboveBanner: 8,
  /** 일반 화면의 하단 토스트 아래 여백(px) — 탭바 위 */
  toastBottomDefault: 88,
  /** 홈의 '+ 새 일정' FAB(70~120px)을 피하는 아래 여백(px) */
  toastBottomHome: 140,
  /**
   * v23.123 ① — 일정 화면 하단 고정 액션 바('+ 장소 추가'·'메모') 위로 토스트를 올리는 높이(px).
   * 기본 88px + 이 값(58) = 146px → 액션 바(높이 54px · 탭바 위 9px) 윗변에서 16px 위에 뜬다.
   * 액션 바가 화면 아래에 닿아 있을 때의 실측(390×844: 바 714~768 · 768 + 9 + 54 + 16 = 847−844 … 146px)이다.
   */
  toastLiftActionBar: 58,
  /** 액션 바 위 토스트 ↔ 액션 바 윗변 사이 간격(px) */
  toastActionBarGap: 16,
  /**
   * v23.127 ① — 게스트 둘째 일정 백업 권유 토스트(2줄 · h 65)를 빈 일정 하단 칩 줄('일행 초대'·'장소 투표') 위로 올리는 lift(px).
   * 실측(390×844): 토스트 bottom 756·top 692, 칩 줄 670~702 — 기본 88px 로는 10px 넘게 겹쳤다.
   * 96px 올리면 390 은 bottom 660(칩 윗변과 10px 숨), 360×800 은 bottom 616(칩 670)으로 두 폭 모두 겹침 0.
   */
  toastLiftSecondPlanNudge: 96,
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
  /** v23.175 ① — 지도 자동 스크롤이 고정 헤더 아래로 지도 카드 윗줄을 넘기지 않게 남기는 여유(px) */
  mapCardTopGap: 6,
  /** v23.177 ① — 지도 핀에서 '카드 보기'로 이동할 때 고정 헤더·하단 탭바와 카드 사이에 남기는 여유(px) */
  cardRevealGap: 8,
  /** v23.177 ① — 핀 선택으로 카드에 주는 하이라이트 링 유지 시간(ms) */
  cardHighlightMs: 1500,
  /** 펼침 직후 자동 스크롤 보정을 재는 지연(ms) */
  scrollCorrectionDelay: 60,
} as const;

/**
 * v23.123 ① — 하단 고정 액션 바('+ 장소 추가'·메모) 윗변에서 16px 위에 토스트를 띄우기 위한 lift(px).
 * 액션 바는 본문 흐름의 끝에 있어 스크롤 위치에 따라 화면에서의 높이가 달라진다 —
 * 그래서 고정 숫자가 아니라 **누르는 순간의 바 위치**로 계산한다(바가 화면 밖이면 0 = 기본 88px 위치).
 *   예) 390×844 · 바 윗변 714 → 844 − 714 + 16 − 88 = 58 (= LAYOUT.toastLiftActionBar)
 *       844 · 바 윗변 674(맨 아래까지 스크롤) → 98 → 토스트 아랫변 658 = 바 윗변 − 16
 */
export function toastLiftAboveActionBar(
  barTop: number | null | undefined,
  viewportHeight: number,
  toastBottom: number = LAYOUT.toastBottomDefault,
): number {
  if (barTop == null || !Number.isFinite(barTop) || !Number.isFinite(viewportHeight) || barTop >= viewportHeight) return 0;
  return Math.max(0, Math.round(viewportHeight - barTop + LAYOUT.toastActionBarGap - toastBottom));
}

/**
 * 상단 토스트와 그 아래 띠가 겹치지 않고 최소 간격을 지키는지 — 화면 검사·회귀 체크의 기준.
 * 두 값은 뷰포트 기준 top/bottom(px).
 */
export function toastStripGapOk(toastBottom: number, stripTop: number, minGap: number = LAYOUT.toastStripGap): boolean {
  return Number.isFinite(toastBottom) && Number.isFinite(stripTop) && stripTop - toastBottom >= minGap;
}

/**
 * v23.177 ① — 지도 핀을 눌러 '카드 보기'를 탔을 때, 타임라인 카드가 고정 헤더 아래·하단 탭바 위에
 * 온전히 보이도록 스크롤할 양(px)을 계산한다. 양수 = 아래로, 음수 = 위로.
 * 카드가 화면보다 크면 윗줄이 헤더 아래에 오는 것을 우선한다(그 이상 내려가면 first line 이 가려진다).
 */
export function scrollDeltaToRevealCard({
  top,
  bottom,
  headerBottom,
  navTop,
  gap = LAYOUT.cardRevealGap,
}: {
  top: number;
  bottom: number;
  headerBottom: number;
  navTop: number;
  gap?: number;
}): number {
  if (![top, bottom, headerBottom, navTop].every((v) => Number.isFinite(v))) return 0;
  const minTop = headerBottom + gap;
  const maxBottom = navTop - gap;
  if (top < minTop) return Math.round(top - minTop);
  if (bottom > maxBottom) {
    const down = Math.round(bottom - maxBottom);
    const headroom = Math.max(0, Math.round(top - minTop));
    return Math.min(down, headroom);
  }
  return 0;
}
