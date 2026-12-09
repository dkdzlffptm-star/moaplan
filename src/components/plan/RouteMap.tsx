import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Hand, Lock, Map as MapIcon, Plus } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { coordOf, dayDistanceKm, distanceLabel, haversineKm } from '../../lib/geo';
import { MapView } from '../map/MapView';
import { MapResizeHandle, useMapHeight } from '../map/MapResizeHandle';
import { MapProviderSwitch } from '../map/MapProviderSwitch';
import { MapAutoNotice } from '../map/MapAutoNotice';
import type { MapMarker } from '../map/LeafletMap';
import { tr as trText, useLang } from '../../lib/i18n';
import { googleMapsAvailable, kakaoMapsAvailable, useMapChoice, type MapChoice } from '../../lib/mapProvider';
import { dayMapOverseas } from '../../lib/mapScope';
import { timeText } from '../../lib/itemOrder';

/**
 * 실제 도로·강·지명이 보이는 동선 지도.
 * 일정 장소를 번호 핀으로, 이동 순서를 점선 동선으로 올리고,
 * 핀을 누르면 장소 정보 팝업이 뜬다. 지도에서 바로 장소를 추가할 수도 있다.
 */
export function RouteMap({
  plan,
  items,
  day,
  show,
  onToggle,
  onAddPlace,
}: {
  plan: Plan;
  items: PlanItem[];
  day: number;
  show: boolean;
  onToggle: () => void;
  onAddPlace?: () => void;
}) {
  const lang = useLang();
  const canSwitchMap = googleMapsAvailable() || kakaoMapsAvailable();
  /** 기기에 저장된 지도 선택 — 실제로 그려진 지도(activeMap)와 다르면 폴백 안내를 띄운다. */
  const [storedChoice] = useMapChoice();
  /**
   * 국내·해외 자동 판별: 이 Day 의 장소가 전부 대한민국 영토 안이면 [기본 지도 | 구글맵 | 카카오맵] 3택,
   * 해외 좌표가 하나라도 섞이면(또는 Day 가 비었는데 목적지가 해외면) 구글맵으로 자동 전환한다.
   * Day 탭을 옮기면 `items` 가 바뀌어 그 자리에서 다시 판별된다.
   */
  const overseas = useMemo(() => dayMapOverseas(plan, items), [plan, items]);
  const [activeMap, setActiveMap] = useState<MapChoice | null>(null);
  const totalKm = useMemo(() => dayDistanceKm(plan, items), [plan, items]);
  const [locked, setLocked] = useState(true);
  /** 손가락·마우스로 조절한 지도 높이 — 기기에 저장돼 다음에도 그대로다. */
  const [mapHeight, setMapHeight, resetMapHeight] = useMapHeight('moaplan.mapHeight.route', 226);

  const { markers, route, offMap } = useMemo(() => {
    if (items.length === 0) {
      return { markers: [] as MapMarker[], route: [] as { lat: number; lng: number }[], offMap: [] as { idx: number; km: number }[] };
    }
    const coords = items.map((item, idx) => coordOf(plan, item, idx));
    const midLat = [...coords].map((c) => c[0]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const midLng = [...coords].map((c) => c[1]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const rows = coords.map((c, idx) => ({ idx, lat: c[0], lng: c[1], km: haversineKm(midLat, midLng, c[0], c[1]) }));
    const visible = rows.filter((row) => row.km <= 30);
    const keep = visible.length >= 2 ? visible : rows;
    return {
      markers: keep.map((row) => {
        const item = items[row.idx];
        const memoPin = Boolean(item.memo_pin);
        return {
          id: item.id,
          lat: row.lat,
          lng: row.lng,
          // 메모 핀은 번호 대신 📝 로 표시해 '장소'와 구분한다.
          ...(memoPin ? { label: '📝', tone: 'memo' as const } : { index: row.idx + 1, tone: 'brand' as const }),
          title: item.title,
          sub: `${timeText(item.time)} · ${item.memo || item.address || trText('메모 없음', 'No note')}`,
        };
      }),
      route: keep.map((row) => ({ lat: row.lat, lng: row.lng })),
      offMap: rows.filter((row) => row.km > 30),
    };
  }, [plan, items, lang]);

  const center = markers[0] ?? { lat: 37.5444, lng: 127.0557 };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[#F2F4F6] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <MapIcon size={15} className="shrink-0 text-brand" />
          <span className="truncate text-[12px] font-extrabold text-ink">
            {trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
          </span>
          <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand">
            {markers.length < 2
              ? trText(`장소 ${markers.length}곳`, markers.length === 1 ? '1 place' : `${markers.length} places`)
              : `${trText('총', 'Total')} ${totalKm < 1 ? `${Math.round(totalKm * 1000)}m` : `${totalKm.toFixed(1)}km`}`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onAddPlace && (
            <button
              type="button"
              onClick={onAddPlace}
              className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-btn bg-brand px-2.5 text-[11px] font-bold leading-none text-white active:bg-brand-600"
              data-testid="map-add-place"
              aria-label={trText('지도에서 장소 고르기', 'Pick a place on the map')}
            >
              <Plus size={13} strokeWidth={2.5} className="shrink-0" />
              {trText('지도 추가', 'Add on map')}
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-btn border border-hairline bg-white text-ink-soft active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
            aria-label={show ? trText('지도 접기', 'Hide map') : trText('지도 열기', 'Show map')}
            aria-expanded={show}
            title={show ? trText('지도 접기', 'Hide map') : trText('지도 열기', 'Show map')}
          >
            {show ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {show && (
        <div
          className="relative"
          data-map-scope={overseas ? 'overseas' : 'domestic'}
          data-map-active={activeMap ?? ''}
        >
          {/* 지도 위에 얹는 컨트롤(전환 탭·자동 안내·조작 버튼)은 지도 영역 안에 둔다 — 아래 안내문과 겹치지 않게 */}
          <div className="relative">
          <MapView
            center={center}
            zoom={14}
            markers={markers}
            route={route}
            height={mapHeight}
            label={trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
            fit="markers"
            viewResetKey={`day-${day}`}
            draggable={!locked}
            className="rounded-none"
            overseas={overseas}
            onProvider={setActiveMap}
          />
          {canSwitchMap && !overseas && (
            <MapProviderSwitch className="absolute left-2 top-2 z-[500]" overseas={overseas} />
          )}
          {canSwitchMap && (
            <MapAutoNotice overseas={overseas} provider={activeMap} className="absolute left-2 top-2 z-[500]" />
          )}
          {canSwitchMap && !overseas && activeMap === 'basic' && storedChoice !== 'basic' && (
            <div
              className="pointer-events-none absolute bottom-2 left-2 z-[500] max-w-[70%] rounded-lg bg-white/95 px-2 py-1 text-[9.5px] font-semibold leading-snug text-ink-soft shadow-sm"
              data-testid="map-route-fallback-notice"
            >
              {storedChoice === 'google'
                ? trText('구글맵을 불러오지 못해 기본 지도로 표시 중', 'Google map unavailable — showing the basic map')
                : trText('카카오맵을 불러오지 못해 기본 지도로 표시 중', 'Kakao map unavailable — showing the basic map')}
            </div>
          )}
          <button
            type="button"
            onClick={() => setLocked((prev) => !prev)}
            className={`absolute right-2 top-2 z-[500] flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-bold shadow-sm ${
              locked ? 'bg-white/95 text-ink-soft' : 'bg-ink text-white'
            }`}
            data-testid="map-drag-toggle"
          >
            {locked ? <Hand size={11} /> : <Lock size={11} />}
            {locked ? trText('지도 조작', 'Pan map') : trText('이동 잠금', 'Lock map')}
          </button>
          </div>
          <MapResizeHandle
            height={mapHeight}
            onHeight={setMapHeight}
            onReset={resetMapHeight}
            testId="route-map-resize"
          />
          <p className="border-t border-[#F2F4F6] px-3 py-1.5 text-[10px] text-ink-faint">
            {trText('번호 핀을 누르면 장소 정보가 보여요 · 📝는 메모 핀 · 거리는 직선거리 예상치예요', 'Tap a numbered pin for details · 📝 marks a memo pin · distances are straight-line estimates')}
            {canSwitchMap && !overseas
              ? trText(
                  ' · 기본 지도는 OpenStreetMap, 구글맵·카카오맵은 각 서비스 기준이에요',
                  ' · Basic map uses OpenStreetMap; Google and Kakao maps use their own data',
                )
              : ''}
            {offMap.length > 0 &&
              trText(' · ✈ 장거리 {n}은(는) 지도 밖', ' · ✈ Long hops outside the map: {n}', {
                n: offMap.map((o) => `${o.idx + 1}`).join(', '),
              })}
            {canSwitchMap && overseas
              ? activeMap === 'google'
                ? trText(
                    ' · 해외 일정이라 구글맵으로 자동 표시해요 (카카오맵은 국내만 지원)',
                    ' · Overseas trip: Google map shown automatically (Kakao covers Korea only)',
                  )
                : trText(
                    ' · 해외 일정은 구글맵으로 자동 전환돼요. 지금은 구글맵을 못 불러와 기본 지도로 보여 드려요 (카카오맵은 국내만 지원)',
                    ' · Overseas trips use the Google map. Google could not load, so the basic map is shown (Kakao covers Korea only)',
                  )
              : ''}
          </p>
        </div>
      )}

      {show && items.length > 1 && (
        <div className="flex flex-wrap gap-1 border-t border-[#F2F4F6] px-3 py-2">
          {items.slice(0, -1).map((item, idx) => {
            const a = coordOf(plan, item, idx);
            const b = coordOf(plan, items[idx + 1], idx + 1);
            const km = haversineKm(a[0], a[1], b[0], b[1]);
            return (
              <span key={item.id} className="rounded-full bg-brand-50/70 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                {idx + 1}→{idx + 2} {distanceLabel(km)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
