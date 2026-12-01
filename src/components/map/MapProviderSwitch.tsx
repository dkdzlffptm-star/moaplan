import { useTranslate } from '../../lib/i18n';
import { googleMapsAvailable, useMapChoice, type MapChoice } from '../../lib/mapProvider';

/**
 * 지도 화면 위에 얹는 [기본 지도 | 구글맵] 전환 탭.
 *
 * - 선택값은 `lib/mapProvider.ts` 가 기기에 저장하고 **모든 지도 화면이 함께** 쓴다.
 *   (타임라인 동선 지도, 지도에서 장소 선택, 보관함 지도 …)
 * - `VITE_GOOGLE_MAPS_API_KEY` 가 없으면 아무것도 그리지 않는다.
 * - 한 화면에 두 지도(시트 뒤 타임라인 지도 + 시트 안 지도)가 있어도 되도록 testId 접두사를 받는다.
 */
export function MapProviderSwitch({
  testIdPrefix = 'map-provider',
  className = '',
  label,
}: {
  testIdPrefix?: string;
  className?: string;
  label?: string;
}) {
  const tr = useTranslate();
  const [choice, setChoice] = useMapChoice();
  if (!googleMapsAvailable()) return null;

  const tabs: { key: MapChoice; label: string }[] = [
    { key: 'basic', label: tr('기본 지도', 'Basic map') },
    { key: 'google', label: tr('구글맵', 'Google map') },
  ];

  return (
    <div
      className={`flex overflow-hidden rounded-full bg-white/95 p-0.5 shadow-sm ${className}`}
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
            className={`rounded-full px-2 py-1 text-[10px] font-bold transition-colors ${
              active ? 'bg-ink text-white' : 'text-ink-soft'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
