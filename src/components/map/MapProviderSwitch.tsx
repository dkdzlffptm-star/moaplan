import { useTranslate } from '../../lib/i18n';
import { googleMapsAvailable, kakaoMapsAvailable, useMapChoice, type MapChoice } from '../../lib/mapProvider';

/**
 * 지도 화면 위에 얹는 [기본 지도 | 구글맵 | 카카오맵] 전환 탭.
 *
 * - 선택값은 `lib/mapProvider.ts` 가 기기에 저장하고 **모든 지도 화면이 함께** 쓴다.
 *   (타임라인 동선 지도, 지도에서 장소 선택, 보관함 지도 …)
 * - 키가 없는 지도(구글·카카오)는 탭에 나타나지 않는다. 둘 다 없으면 아무것도 그리지 않는다.
 * - `overseas`(해외 좌표가 섞인 화면)면 **카카오맵 탭을 숨기고 전환 탭 자체를 그리지 않는다** —
 *   그 화면은 `MapView` 가 구글맵으로 자동 고정하기 때문에 고를 것이 없다(`MapAutoNotice` 가 이유를 알려 준다).
 * - 한 화면에 두 지도(시트 뒤 타임라인 지도 + 시트 안 지도)가 있어도 되도록 testId 접두사를 받는다.
 * - `active` 는 **지금 실제로 그려진 지도**(MapView 의 `onProvider` 가 알려 준 값). 저장된 선택과 다르면
 *   (구글맵 데모 키 한도 소진 등으로 기본 지도로 폴백) 탭의 활성 표시를 실제 지도로 옮기고,
 *   고른 지도 탭에는 작은 '대체' 표시를 붙인다 — 탭이 '구글맵'인데 지도는 OSM 인 상태를 없앤다(v23.57 ①).
 */
export function MapProviderSwitch({
  testIdPrefix = 'map-provider',
  className = '',
  label,
  overseas = false,
  active = null,
}: {
  testIdPrefix?: string;
  className?: string;
  label?: string;
  overseas?: boolean;
  /** 실제로 그려진 지도(폴백 반영). null 이면 아직 모르므로 저장된 선택을 그대로 활성으로 둔다. */
  active?: MapChoice | null;
}) {
  const tr = useTranslate();
  const [choice, setChoice] = useMapChoice();
  const hasGoogle = googleMapsAvailable();
  const hasKakao = kakaoMapsAvailable();
  // 해외 일정 → 카카오맵(국내 전용)도, 전환 탭도 숨긴다.
  if (overseas || (!hasGoogle && !hasKakao)) return null;

  const tabs: { key: MapChoice; label: string }[] = [
    { key: 'basic', label: tr('기본 지도', 'Basic map') },
    ...(hasGoogle ? [{ key: 'google' as const, label: tr('구글맵', 'Google map') }] : []),
    ...(hasKakao ? [{ key: 'kakao' as const, label: tr('카카오맵', 'Kakao map') }] : []),
  ];

  /** 실제로 그려진 지도 — 아직 보고가 없으면 저장된 선택을 따른다. */
  const drawn: MapChoice = active ?? choice;
  /** 고른 지도가 지금 그려지지 못하고 다른 지도로 대체된 상태. */
  const substituted = active !== null && active !== choice;

  return (
    <div
      className={`flex overflow-hidden rounded-full bg-[#EEF2F7] ring-1 ring-[#E1E7EF] ${className}`}
      role="group"
      aria-label={label ?? tr('지도 종류 선택', 'Choose map type')}
      data-testid={`${testIdPrefix}-switch`}
      data-map-drawn={active ?? ''}
      data-map-substituted={substituted ? '1' : '0'}
    >
      {tabs.map((tab) => {
        /* 활성 표시는 **저장된 선택**이 아니라 **지금 그려진 지도**를 따른다(v23.57 ①). */
        const shown = drawn === tab.key;
        const chosen = choice === tab.key;
        const replaced = substituted && chosen;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => setChoice(tab.key)}
            aria-pressed={shown}
            aria-disabled={replaced || undefined}
            title={
              replaced
                ? tr(
                    '지금은 지도 연결이 안 돼 기본 지도로 보여 주고 있어요 — 연결이 돌아오면 구글맵으로 바뀌어요',
                    'Showing the basic map for now — Google map returns when it reconnects',
                  )
                : undefined
            }
            aria-label={
              replaced
                ? tr(`${tab.label} — 지금은 기본 지도로 보여 주고 있어요`, `${tab.label} — showing the basic map for now`)
                : tab.label
            }
            data-testid={`${testIdPrefix}-${tab.key}`}
            data-map-tab-state={shown ? 'active' : replaced ? 'fallback' : 'idle'}
            /*
             * v23.47 ③ — 선택된 탭이 흰 배경 위 흰 배경 + 같은 회색 글자라 '고를 수 있는 칩 3개'처럼 보였다
             * (Claude 지적: '기본 지도'가 선택된 상태가 시각적으로 약하다). 컨테이너를 한 단계 진한 회색으로,
             * 선택 탭은 진한 파랑(brand-700, 흰 글자 4.9:1)으로 채워 **한 눈에** 구분되게 한다.
             * v23.57 ① — 대체된 탭은 채우지 않고 점선 테두리 + 작은 '대체' 표시로 남긴다.
             */
            className={`inline-flex min-h-[32px] shrink-0 items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-1.5 text-[10px] font-bold transition-colors ${
              shown
                ? 'bg-brand-700 text-white shadow-sm'
                : replaced
                  ? 'bg-white/50 text-[#606B78] ring-1 ring-inset ring-[#C5CED9]'
                  : 'text-ink-soft active:bg-white/70'
            }`}
          >
            {/* v23.114 ③ — Gemini: '구글맵 대체' 탭이 활성 탭처럼 보여 눌러 볼 가능성이 남는다.
                라벨 명도를 ink-soft(6.6:1)보다 한 단계 낮은 #606B78(5.0:1, 4.5:1 이상 유지)로 낮추고, '대체' 표시를 회색 알약으로 분명히 해 폴백 상태를 읽게 한다.
                v23.115 ④ — 대비 실측 근거(Haiku 5.5 오해 해소): 라벨 #606B78 은 흰색 50% 배경이 컨테이너 #E9EDF3 위에 얹힌 실효 배경(#F4F6F9)에서 5.01:1,
                '대체' 알약 글자 ink-soft(#4E5968)는 #DCE2EA 위에서 5.46:1 — 둘 다 WCAG AA(4.5:1) 이상.
                폴백 탭 폭 증가(+8px)가 상단 바(탭+크게+지도 조작)를 넘치지 않도록 탭 좌우 여백을 px-2.5→px-1.5 로 줄여 24px 확보한다(v23.114 ③).
                폴백으로 대체된 탭에는 aria-disabled 와 title(이유·복귀 안내)을 붙여 '지금 누를 수 없는 상태'임을 보조기술·롱프레스에도 알린다(v23.115 ④). */}
            {tab.label}
            {replaced && (
              <span
                className="shrink-0 rounded-full bg-[#DCE2EA] px-[3px] py-[1px] text-[8.5px] font-extrabold leading-none text-ink-soft"
                data-testid={`${testIdPrefix}-fallback-tag`}
              >
                {tr('대체', 'alt')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
