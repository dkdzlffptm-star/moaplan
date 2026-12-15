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
 */
export function MapProviderSwitch({
  testIdPrefix = 'map-provider',
  className = '',
  label,
  overseas = false,
}: {
  testIdPrefix?: string;
  className?: string;
  label?: string;
  overseas?: boolean;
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

  return (
    <div
      className={`flex overflow-hidden rounded-full bg-[#E9EDF3] p-0.5 ring-1 ring-[#DCE2EA] ${className}`}
      role="group"
      aria-label={label ?? tr('지도 종류 선택', 'Choose map type')}
      data-testid={`${testIdPrefix}-switch`}
    >
      {tabs.map((tab) => {
        const active = choice === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => setChoice(tab.key)}
            aria-pressed={active}
            data-testid={`${testIdPrefix}-${tab.key}`}
            /*
             * v23.47 ③ — 선택된 탭이 흰 배경 위 흰 배경 + 같은 회색 글자라 '고를 수 있는 칩 3개'처럼 보였다
             * (Claude 지적: '기본 지도'가 선택된 상태가 시각적으로 약하다). 컨테이너를 한 단계 진한 회색으로,
             * 선택 탭은 진한 파랑(brand-700, 흰 글자 4.9:1)으로 채워 **한 눈에** 구분되게 한다.
             */
            className={`inline-flex min-h-[32px] items-center justify-center rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-colors ${
              active ? 'bg-brand-700 text-white shadow-sm' : 'text-ink-soft active:bg-white/70'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
