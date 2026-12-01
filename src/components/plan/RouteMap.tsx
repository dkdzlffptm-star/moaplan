import { useMemo, useState } from 'react';
import { Hand, Lock, Map as MapIcon, Plus } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { coordOf, dayDistanceKm, distanceLabel, haversineKm } from '../../lib/geo';
import { MapView } from '../map/MapView';
import type { MapMarker } from '../map/LeafletMap';
import { tr as trText, useLang } from '../../lib/i18n';
import { googleMapsAvailable, useMapChoice } from '../../lib/mapProvider';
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
  const [mapChoice, setMapChoice] = useMapChoice();
  const canSwitchMap = googleMapsAvailable();
  const totalKm = useMemo(() => dayDistanceKm(plan, items), [plan, items]);
  const [locked, setLocked] = useState(true);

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
      markers: keep.map((row) => ({
        id: items[row.idx].id,
        lat: row.lat,
        lng: row.lng,
        index: row.idx + 1,
        title: items[row.idx].title,
        sub: `${timeText(items[row.idx].time)} · ${items[row.idx].memo || items[row.idx].address || trText('메모 없음', 'No note')}`,
        tone: 'brand' as const,
      })),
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
            {trText('총', 'Total')} {totalKm < 1 ? `${Math.round(totalKm * 1000)}m` : `${totalKm.toFixed(1)}km`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onAddPlace && (
            <button
              type="button"
              onClick={onAddPlace}
              className="flex items-center gap-0.5 rounded-lg bg-brand px-2 py-1 text-[10px] font-bold text-white"
              data-testid="map-add-place"
            >
              <Plus size={10} /> {trText('지도에서 추가', 'Add on map')}
            </button>
          )}
          <button type="button" onClick={onToggle} className="text-[11px] font-bold text-ink-mute">
            {show ? trText('접기', 'Hide') : trText('지도 열기', 'Show map')}
          </button>
        </div>
      </div>

      {show && (
        <div className="relative">
          <MapView
            center={center}
            zoom={14}
            markers={markers}
            route={route}
            height={226}
            label={trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
            fit="markers"
            draggable={!locked}
            className="rounded-none"
          />
          {canSwitchMap && (
            <div
              className="absolute left-2 top-2 z-[500] flex overflow-hidden rounded-full bg-white/95 p-0.5 shadow-sm"
              role="group"
              aria-label={trText('지도 종류 선택', 'Choose map type')}
              data-testid="map-provider-switch"
            >
              {(
                [
                  { key: 'basic' as const, label: trText('기본 지도', 'Basic map') },
                  { key: 'google' as const, label: trText('구글맵', 'Google map') },
                ]
              ).map((tab) => {
                const active = mapChoice === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMapChoice(tab.key)}
                    aria-pressed={active}
                    data-testid={`map-provider-${tab.key}`}
                    className={`rounded-full px-2 py-1 text-[10px] font-bold transition-colors ${
                      active ? 'bg-ink text-white' : 'text-ink-soft'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() => setLocked((prev) => !prev)}
            className={`absolute bottom-2 right-2 z-[500] flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-bold shadow-sm ${
              locked ? 'bg-white/95 text-ink-soft' : 'bg-ink text-white'
            }`}
            data-testid="map-drag-toggle"
          >
            {locked ? <Hand size={11} /> : <Lock size={11} />}
            {locked ? trText('지도 조작', 'Pan map') : trText('이동 잠금', 'Lock map')}
          </button>
          <p className="border-t border-[#F2F4F6] px-3 py-1.5 text-[10px] text-ink-faint">
            {trText('번호 핀을 누르면 장소 정보가 보여요 · 거리·시간은 직선거리 기준 예상치예요', 'Tap a numbered pin for place details · distances are straight-line estimates')}
            {canSwitchMap
              ? trText(' · 기본 지도는 OpenStreetMap, 구글맵은 Google Maps 기준이에요', ' · Basic map uses OpenStreetMap; Google map uses Google Maps')
              : ''}
            {offMap.length > 0 &&
              trText(' · ✈ 장거리 {n}은(는) 지도 밖', ' · ✈ Long hops outside the map: {n}', {
                n: offMap.map((o) => `${o.idx + 1}`).join(', '),
              })}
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
