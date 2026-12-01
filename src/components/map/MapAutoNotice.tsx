import { Plane } from 'lucide-react';
import { useTranslate } from '../../lib/i18n';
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
  return (
    <div
      className={`pointer-events-none flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-ink-soft shadow-sm ${className}`}
      data-testid={testId}
      data-map-auto={onGoogle ? 'google' : 'basic'}
      aria-live="polite"
    >
      <Plane size={10} className="shrink-0 text-brand" />
      <span className="truncate">
        {onGoogle ? tr('해외 일정 · 구글맵 자동', 'Overseas · Google map') : tr('해외 일정 · 기본 지도', 'Overseas · Basic map')}
      </span>
    </div>
  );
}
