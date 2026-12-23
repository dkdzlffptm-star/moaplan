import { useEffect, useMemo, useRef, useState } from 'react';
import { Info, MapPin, X } from 'lucide-react';
import { MapView } from './MapView';
import { MapProviderSwitch } from './MapProviderSwitch';
import { MapAutoNotice } from './MapAutoNotice';
import { MAP_TEXT } from '../../lib/mapCopy';
import { registerOverlay } from '../../lib/overlay';
import { useTranslate } from '../../lib/i18n';
import { areaCenter } from '../../data/places';
import { destinationOverseas, isKoreaPoint } from '../../lib/mapScope';
import { googleMapsAvailable, kakaoMapsAvailable, useMapChoice, type MapChoice } from '../../lib/mapProvider';

/**
 * 장소 설명 시트의 작은 지도(또는 `지도 크게 보기` 버튼)를 눌렀을 때 여는 **전체 화면 지도**.
 *
 * - 화면 전체를 덮는 지도 한 장 — 핀, 드래그 이동, `＋`/`−` 확대·축소, [기본 지도 | 구글맵 | 카카오맵] 전환.
 *   확대·이동한 배율은 이 화면이 닫힐 때까지 유지된다(`viewResetKey` 를 바꾸지 않는다).
 * - 닫기(`X`)·Escape·안드로이드 뒤로가기는 **이 지도만** 닫는다(`registerOverlay` 스택의 맨 위).
 *   아래에 있던 장소 설명 시트는 그대로 남아 `이 장소 담기` 를 계속 쓸 수 있다.
 * - 좌표가 없는 장소는 주소로 찾은 지역 중심을 보여 준다(핀 없이 안내 문구).
 */
export function PlaceFullMap({
  open,
  onClose,
  name,
  address,
  lat,
  lng,
  testIdPrefix = 'place-full-map',
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  testIdPrefix?: string;
}) {
  const tr = useTranslate();
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(() =>
    typeof window === 'undefined' ? 600 : Math.max(240, window.innerHeight - 96),
  );
  const [activeMap, setActiveMap] = useState<MapChoice | null>(null);
  /** v23.116 ② — 기기에 저장된 지도 선택. 구글·카카오가 안 떠서 기본 지도로 폴백하면 탭은 '대체'만 보이므로,
   *  RouteMap 의 map-switch-fallback-hint 와 같은 13px 한 줄을 이 화면에도 둔다(터치에서는 탭의 title 이 안 보인다). */
  const [mapChoice] = useMapChoice();

  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  const coords = hasCoords ? { lat: lat as number, lng: lng as number } : null;
  const fallback = useMemo(() => areaCenter(address || name || ''), [address, name]);
  const center = coords ?? { lat: fallback.lat, lng: fallback.lng };
  /** 이 장소 핀 — 다른 지도(동선 지도)와 같은 번호 핀 모양으로 세 지도에 같은 색·숫자로 찍힌다. */
  const markers = useMemo(
    () =>
      coords
        ? [{ id: 'place', lat: coords.lat, lng: coords.lng, index: 1, title: name, sub: address }]
        : [],
    [coords?.lat, coords?.lng, name, address],
  );
  /** 해외 장소면 카카오맵(국내 전용) 대신 구글맵으로 자동 전환한다 — 다른 지도 화면과 같은 규칙. */
  const overseas = coords ? !isKoreaPoint(coords) : destinationOverseas(address || name);
  const canSwitchMap = googleMapsAvailable() || kakaoMapsAvailable();
  /** 국내 지도에서 고른 지도가 안 떠 기본 지도로 그려지는 중 — 탭의 '대체' 표시만으로는 이유가 전해지지 않는다. */
  const fallbackActive = Boolean(canSwitchMap) && !overseas && activeMap === 'basic' && mapChoice !== 'basic';

  // 닫기(X) · Escape · 안드로이드 뒤로가기 → 이 지도만 닫는다.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const unregister = registerOverlay(onClose);
    return () => {
      document.removeEventListener('keydown', onKey);
      unregister();
    };
  }, [open, onClose]);

  // 지도는 화면 전체(헤더 아래)를 채운다 — 높이를 재서 넘긴다(Leaflet·카카오·구글 모두 리사이즈에 반응).
  useEffect(() => {
    if (!open) return;
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => setHeight(Math.max(160, Math.round(el.getBoundingClientRect().height)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[960] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={tr('지도 크게 보기', 'Full map')}
      data-testid={`${testIdPrefix}`}
      data-place-name={name}
      data-place-has-coords={hasCoords ? '1' : '0'}
      data-place-scope={overseas ? 'overseas' : 'domestic'}
    >
      <div className="flex items-start gap-2 px-3 pb-2 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-extrabold leading-snug text-ink" data-testid={`${testIdPrefix}-name`}>
            {name}
          </p>
          <p className="mt-0.5 line-clamp-2 break-words text-[11px] leading-relaxed text-ink-mute" data-testid={`${testIdPrefix}-address`}>
            {address?.trim() || tr('주소 정보 없음', 'No address')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 shrink-0 rounded-full p-2 text-ink-soft active:bg-[#F2F4F6]"
          aria-label={tr('지도 닫기', 'Close map')}
          data-testid={`${testIdPrefix}-close`}
        >
          <X size={20} />
        </button>
      </div>

      <div ref={bodyRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#E8EEF4]">
        {fallbackActive && (
          <p
            className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex items-center gap-1 border-b border-[#F2F4F6] bg-[#F7FAFF] px-3 py-1 text-[13px] font-semibold leading-[18px] text-ink-soft"
            data-testid={`${testIdPrefix}-fallback-hint`}
            role="status"
          >
            <Info size={12} className="shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0 truncate">
              {mapChoice === 'kakao'
                ? tr(MAP_TEXT.switchFallbackHintKakao.ko, MAP_TEXT.switchFallbackHintKakao.en)
                : tr(MAP_TEXT.switchFallbackHintGoogle.ko, MAP_TEXT.switchFallbackHintGoogle.en)}
            </span>
          </p>
        )}
        <MapView
          center={center}
          // 카카오맵은 너무 가까운 배율(레벨 5 = 앱 16)에서 타일이 비어 보이는 지역이 있어
          // 세 지도 모두 읽기 좋은 한 단계 바깥(15 ≈ 카카오 레벨 6)에서 연다. ＋ 로 더 확대할 수 있다.
          zoom={coords ? 15 : Math.max(11, fallback.zoom - 2)}
          markers={markers}
          fit="none"
          height={height}
          label={tr('{name} 위치 지도', 'Map of {name}', { name })}
          className="rounded-none"
          overseas={overseas}
          onProvider={setActiveMap}
        />
        {canSwitchMap && !overseas && (
          <MapProviderSwitch
            testIdPrefix={`${testIdPrefix}-provider`}
            /* v23.116 ② — 폴백 힌트 줄(30px)이 생기면 그 아래로 내려 지도 조작을 가리지 않는다. */
            className={`absolute left-2 z-[500] ${fallbackActive ? 'top-[30px]' : 'top-2'}`}
            overseas={overseas}
            /* v23.57 ① — 폴백이면 탭의 활성 표시도 실제 지도로 돌린다. */
            active={activeMap}
          />
        )}
        {canSwitchMap && (
          <MapAutoNotice
            overseas={overseas}
            provider={activeMap}
            className="absolute left-2 top-2 z-[500]"
            testId={`${testIdPrefix}-auto-notice`}
          />
        )}
        <div className="pointer-events-none absolute inset-x-2 bottom-[calc(env(safe-area-inset-bottom,0px)+28px)] z-[400] flex items-center justify-center">
          <p
            className="flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-semibold leading-snug text-ink-soft shadow-sm"
            data-testid={`${testIdPrefix}-hint`}
          >
            <MapPin size={11} className="shrink-0 text-brand" />
            {coords
              ? tr(
                  '＋ / − 로 확대·축소, 끌어서 이동 · 핀은 이 장소예요',
                  '＋ / − to zoom, drag to move · the pin marks this place',
                )
              : tr(MAP_TEXT.noCoordArea.ko, MAP_TEXT.noCoordArea.en)}
          </p>
        </div>
      </div>
    </div>
  );
}
