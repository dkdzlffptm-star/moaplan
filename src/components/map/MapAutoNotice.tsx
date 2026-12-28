import { Globe2 } from 'lucide-react';
import { useTranslate } from '../../lib/i18n';
import { MAP_TEXT } from '../../lib/mapCopy';
import { googleMapsAvailable, type MapChoice } from '../../lib/mapProvider';

/**
 * 해외 일정에서 지도가 **자동으로 바뀌었다**는 안내 배지.
 *
 * 카카오맵은 대한민국 영토 타일만 제공하므로 해외 좌표(가 하나라도 섞인 Day)에서는
 * 전환 탭 대신 이 배지를 띄운다(`MapProviderSwitch` 는 그 화면에서 아무것도 그리지 않는다).
 * `provider` 는 `MapView` 가 알려 준 실제로 그려진 지도 — 구글맵이 키 문제·할당량 초과로
 * 실패해 기본 지도로 폴백하면 문구도 '기본 지도'로 바뀐다(빈 구글 오류 화면 대신).
 * 누를 수 없는 안내라 지도 조작을 막지 않는다(pointer-events-none).
 */
export function MapAutoNotice({
  overseas,
  provider = null,
  className = '',
  testId = 'map-auto-notice',
}: {
  overseas: boolean;
  provider?: MapChoice | null;
  className?: string;
  testId?: string;
}) {
  const tr = useTranslate();
  if (!overseas) return null;
  // provider 를 아직 못 받았으면 키 유무로 예상한다.
  const onGoogle = provider ? provider === 'google' : googleMapsAvailable();
  /* v23.35: 기본 지도일 때 '해외 일정 · 기본 지도' 만 적으면 고장 나서 아무 지도나 띄운 것처럼 읽혔다.
     지금 무엇으로 보고 있는지(보는 중)와, 그 지도에서도 핀·동선·길찾기를 그대로 쓸 수 있다는 말을
     배지 글자와 스크린리더 문구(aria-label)에 함께 넣는다. 문구는 `lib/mapCopy` 한 곳에 있다. */
  const label = onGoogle
    ? tr(MAP_TEXT.overseasBadgeGoogle.ko, MAP_TEXT.overseasBadgeGoogle.en)
    : tr(MAP_TEXT.overseasBadgeBasic.ko, MAP_TEXT.overseasBadgeBasic.en);
  const aria = onGoogle
    ? tr(MAP_TEXT.overseasBadgeGoogleAria.ko, MAP_TEXT.overseasBadgeGoogleAria.en)
    : tr(MAP_TEXT.overseasBadgeBasicAria.ko, MAP_TEXT.overseasBadgeBasicAria.en);
  /*
   * v23.60 ① — **왜 이 지도인지**를 사용자가 묻기 전에 배지 안에서 말한다(3자 공통 잔여 지적:
   *   "해외 자동 안내 배지에는 이유 줄이 없다"). 구글맵이 한도·키 문제로 안 떠서 기본 지도가
   *   그려지는 동안에는 두 번째 줄로 `MAP_TEXT.fallbackWhyShort`(이유 한 줄)를 적는다.
   *   - 구글맵이 실제로 떠 있을 때는 이유가 없으므로 지금처럼 한 줄 필(pill)이다.
   *   - v23.33 톤 계약('고장'이 아니라 '지금 보는 지도')은 그대로: 첫 줄은 `해외 일정 · 기본 지도로 보는 중`,
   *     둘째 줄이 이유와 한계(영업시간·평점 없음)를 9.5px 보조 글자로 덧붙인다.
   *   - 폭은 계속 `calc(100% - 120px)` 안이라 지도 조작 버튼(오른쪽)과 겹치지 않고,
   *     잘림 대신 줄바꿈으로 보여 준다(v2335 M3 '잘리지 않음' 계약 유지).
   */
  /*
   * v23.62 ③ — 해외 자동 안내 배지도 **한 줄로 얇게** (Gemini·Claude: "지도 위 오버레이가 지도를 가린다").
   *   v23.60 ① 이 이유를 둘째 줄로 붙였는데, 폴백이 잦은 날에는 두 줄 배지가 지도 위를 차지해
   *   핀·동선을 보기 어려웠다. 이유(`fallbackWhyShort`)는 지우지 않고 **지도 아래 '자세히' 안**과
   *   aria-label 로 옮긴다 — 보조기기에는 그대로 읽히고, 지도 위에는 한 줄만 남는다(135px×22px).
   *   v23.33 톤 계약('지금 보는 지도'라고 말한다)은 그대로다.
   */
  if (!onGoogle) {
    return (
      <div
        className={`pointer-events-none flex max-w-[calc(100%-120px)] items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-ink-soft shadow-sm ring-1 ring-[#DCE9FF] ${className}`}
        data-testid={testId}
        data-map-auto="basic"
        role="status"
        aria-label={`${aria} ${tr(MAP_TEXT.fallbackWhyShort.ko, MAP_TEXT.fallbackWhyShort.en)}`}
        aria-live="polite"
      >
        <Globe2 size={10} className="shrink-0 text-brand" />
        <span className="truncate leading-snug">{label}</span>
        {/* 지도 아래 '자세히'와 같은 문장. aria-label 이 같은 이유를 이미 말하므로
            보조기기에는 두 번 읽히지 않게 aria-hidden — 화면 계약(요소 존재)만 남긴다(제미나이 2026-12-17 ③). */}
        <span className="sr-only" aria-hidden="true" data-testid={`${testId}-why`}>
          {tr(MAP_TEXT.fallbackWhyShort.ko, MAP_TEXT.fallbackWhyShort.en)}
        </span>
      </div>
    );
  }
  return (
    <div
      className={`pointer-events-none flex max-w-[calc(100%-120px)] items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-ink-soft shadow-sm ${className}`}
      data-testid={testId}
      data-map-auto="google"
      role="status"
      aria-label={aria}
      aria-live="polite"
    >
      <Globe2 size={10} className="shrink-0 text-brand" />
      <span className="truncate">{label}</span>
    </div>
  );
}
