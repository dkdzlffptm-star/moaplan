/**
 * 지도 화면 문구 한 곳 (v23.35).
 *
 * 왜 모았나 — v23.33 에서 기본 지도 폴백 문구를 '장애' 톤에서 안내 톤으로 바꿨지만,
 * 같은 뜻의 문장이 `RouteMap`·`MapPickerSheet`·`MapAutoNotice` 에 **각각 따로** 적혀 있어
 * 한 화면만 고치고 다른 화면에 옛 문장이 남는 일이 있었다. 이제 화면은 이 값을
 * `useTranslate()` 로 감싸 쓰고, 단위 검사(`verify:v2335:unit`)가 세 화면이 같은 값을
 * 쓰는지 확인한다.
 *
 * 문구 원칙(브리프: 비용 부담 없는 2단계 해외 지도 옵션 A)
 *  - 폴백은 **고장이 아니라 지금 보고 있는 지도**라고 말한다 — "기본 지도로 보는 중".
 *  - 그 지도에서도 **핀·동선을 그대로 보고 길찾기는 구글맵으로 열 수 있다**는 사실을 적는다.
 *  - 해외 '길 찾기'는 **어느 앱이 열리는지(구글맵)**, 좌표가 없으면 **이름으로 검색된다**는
 *    차이를 숨기지 않는다.
 *  - '동선'은 실제 도로 경로가 아니라 **핀을 이은 선**이다. 영어권 사용자에게 'exact(정확)'라고
 *    쓰면 직선거리 안내와 모순되므로, '그대로 남아 있다(stay as they are)'로 옮긴다(v23.35 교차검증).
 */
export const MAP_TEXT = {
  /* ---------- 폴백(고른 지도가 안 떠서 기본 지도로 그리는 중) ---------- */
  fallbackNotice: {
    ko: '기본 지도로 보는 중 · 핀과 동선은 그대로예요',
    en: 'Showing the basic map · pins and routes stay as they are',
  },
  /**
   * v23.97 ① — 폴백된 기본 지도에서 보는 거리·도보 시간은 직선 어림값이라는 한계까지 이유 줄에 함께 적는다
   * (v23.96 평가 후보: 폴백 뒤 현재 상태와 추정 한계를 가까이). 첫 줄(fallbackNotice) 계약은 그대로다.
   * v23.56 ③ — 폴백 배지에 **왜 이 지도인지·이 지도에 없는 것이 무엇인지**를 한 줄 더 적는다
   * (Claude Haiku 5.5: "기본 지도인 이유와 한계가 한 줄도 없다").
   *   · 구글맵 데모 키가 일일 한도에 닿는 날에는 화면이 늘 이 배지로 뜨는데,
   *     예전 문구('핀과 동선은 그대로')는 **지금 이 지도로도 된다**는 말만 해 이유·한계를 말하지 않았다.
   *   · 첫 줄(fallbackNotice)은 v23.33 톤 계약이라 그대로 두고, 둘째 줄로 덧붙인다
   *     (v2333/v2335 단위 검사가 첫 줄 문장을 그대로 기대한다).
   */
  fallbackWhy: {
    ko: '구글맵이 지금 안 떠서예요 · 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요',
    en: 'Google Maps is unavailable right now · distances and walk times are estimates, no hours or ratings here',
  },
  fallbackAria: {
    ko: '기본 지도로 보고 있어요. 핀과 동선은 그대로 보이고, 길찾기는 구글맵으로 열 수 있어요.',
    en: 'Showing the basic map. Pins and routes stay as they are; directions open in Google Maps.',
  },
  /**
   * v23.60 ① — 해외 자동 안내 배지처럼 **지도 위 좁은 자리**에 이유를 한 줄만 붙이는 경우의 짧은 문장.
   * 긴 문장(fallbackWhy)을 그대로 옮기면 배지가 3줄(52px)로 자라 지도를 가린다 — 이유만 말하고
   * 한계(영업시간·평점)는 국내 폴백 배지·'자세히'가 맡는다.
   */
  fallbackWhyShort: {
    ko: '구글맵이 지금 안 떠서예요',
    en: 'Google Maps is not loading right now',
  },
  /**
   * v23.110 ③ — '구글맵 대체' 탭 바로 아래(지도 맨 위)에 붙는 이유 한 줄.
   * v23.109 까지는 이유가 지도 아래 폴백 상자 안(map-fallback-reason)에만 있어서, 비활성 '대체' 탭을 본 사람이
   * 지도 아래까지 시선을 내려야 왜 기본 지도인지 알 수 있었다(Gemini Pro). 이제 탭 직하단이 이유를 먼저 말하고
   * 아래 상자는 고지·지도 안내·출처 배지만 한 줄로 남긴다(과한 중복 정리).
   */
  switchFallbackHintGoogle: {
    /* v23.112 ④ — '지금 안 떠서' 구어를 걷고 원인·상태 중심의 담백한 한 줄로('연결이 안 돼 … 기본 지도로 보여요').
       날씨 폴백 줄('날씨 연결이 안 돼요')과 같은 '… 연결이 안 돼' 원칙을 쓰고, 360px 한 줄 폭은 그대로 유지한다. */
    /* v23.119 ⑥ — 지금 보는 지도가 무엇인지 헷갈리지 않게 '기본 지도(OSM)'로 밝힌다(Haiku 5.5 제안). */
    /* v23.123 ⑥ — Haiku 5.5: 폴백이 계속되는 이유만 있고 언제 구글맵으로 돌아오는지가 없다. 한 줄 계약(360px 잘림 0)을
       지키도록 '연결되면 자동 전환'을 뒤에 붙이고 '로 보여요'를 줄여 담는다(실측 360 한 줄). */
    /* v23.126 ③ — 사용자 언어로 축약: 원인(구글맵 연결 실패)·약어(OSM) 대신 지금 보이는 것과 다음 변화만 말한다
       (Haiku: 언제 돌아오는지 · Gemini: 문장을 줄여 한눈에). 360px 한 줄 계약(296px 이하) 유지. */
    ko: '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요',
    en: 'Showing the basic map · switches automatically once connected',
  },
  switchFallbackHintKakao: {
    ko: '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요',
    en: 'Showing the basic map · switches automatically once connected',
  },

  /* ---------- 해외 일정 자동 전환 배지 ---------- */
  overseasBadgeGoogle: { ko: '해외 일정 · 구글맵 자동', en: 'Overseas · Google map' },
  overseasBadgeBasic: { ko: '해외 일정 · 기본 지도로 보는 중', en: 'Overseas · basic map' },
  overseasBadgeGoogleAria: {
    ko: '해외 일정이라 구글맵으로 자동 전환했어요.',
    en: 'Overseas trip — Google Maps is chosen automatically.',
  },
  overseasBadgeBasicAria: {
    ko: '해외 일정 · 기본 지도로 보는 중이에요. 핀과 동선을 그대로 보고, 길찾기는 구글맵으로 열 수 있어요.',
    en: 'Overseas trip · showing the basic map. Pins and route lines stay as they are; directions open in Google Maps.',
  },

  /* ---------- 해외 '길 찾기' — 구글맵으로 열린다는 사실과 이름 검색의 차이 ---------- */
  directionsOpened: { ko: '구글맵에서 길 안내를 열었어요.', en: 'Opened directions in Google Maps.' },
  directionsSearchOnly: {
    ko: '구글맵에서 장소 이름으로 검색했어요 · 맞는 곳을 골라 길안내를 시작해 주세요.',
    en: 'Searched the place name in Google Maps · pick the right spot to start directions.',
  },
  directionsCardAria: {
    ko: '구글맵으로 {name} 길 찾기',
    en: 'Directions to {name} with Google Maps',
  },
  directionsLegAria: {
    ko: '구글맵에서 {from} → {to} 길찾기',
    en: 'Directions from {from} to {to} in Google Maps',
  },

  /* ---------- 그 밖의 해외 지도 안내(화면마다 있던 문구) ---------- */
  kakaoOverseas: {
    ko: '해외 일정은 기본 지도에서 동선을 보고, 길찾기는 구글맵으로 열 수 있어요',
    en: 'For trips abroad, see the route on the basic map and open directions in Google Maps',
  },
  abroadMapRow: {
    ko: '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요',
    en: 'Overseas places open in Google or Naver Map · Kakao Map covers Korea only',
  },
  noCoordArea: {
    ko: '정확한 위치 정보가 없어 주변 지역을 보여 줘요 · 핀을 눌러 위치를 지정할 수 있어요',
    en: 'No exact location saved — showing the nearby area. Tap the pin to set a spot',
  },
  missingPinChip: {
    ko: '위치 미지정 {n}곳은 지도에 안 보여요',
    en: '{n} place(s) without a location are not on the map',
  },
  offMapChip: {
    ko: '✈ 화면 밖 {list}번',
    en: '✈ #{list} off screen',
  },
} as const;

/**
 * 장소 검색 결과의 출처 배지 (v23.35).
 *
 * 예전에는 해외 검색 결과에 'Photon'·'Wikidata'·'OSM' 이 그대로 찍혔다 — 만든 사람에게는
 * 소스 이름이지만 여행자에게는 뜻이 없는 약어다. 다만 '현지 지도'는 그 나라 공식 지도로,
 * '위키'는 백과 문서로 오해될 수 있다(v23.35 교차검증) → '오픈지도'(OpenStreetMap 계열)와
 * '명소'(Wikidata의 명소 항목)로, 국내는 기존과 같은 추천·카카오로 적는다.
 */
export function placeSourceLabel(
  tr: (ko: string, en: string) => string,
  source: string,
): string {
  if (source === 'local') return tr('추천', 'Suggested');
  if (source === 'kakao') return tr('카카오', 'Kakao');
  if (source === 'wikidata') return tr('명소', 'Landmark');
  return tr('오픈지도', 'Open map');
}
