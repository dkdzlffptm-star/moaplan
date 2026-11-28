import { useMemo, useState } from 'react';
import { Map as MapIcon, MapPin } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { coordOf, dayDistanceKm, distanceLabel, haversineKm } from '../../lib/geo';

/**
 * 외부 지도 API 없이 실제 좌표를 투영해 그리는 이동 동선 지도.
 * 오프라인·데모 모드에서도 번호 핀과 점선 동선, 구간 거리 계산이 그대로 동작한다.
 */
export function RouteMap({
  plan,
  items,
  day,
  show,
  onToggle,
}: {
  plan: Plan;
  items: PlanItem[];
  day: number;
  show: boolean;
  onToggle: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const totalKm = useMemo(() => dayDistanceKm(plan, items), [plan, items]);

  const points = useMemo(() => {
    if (items.length === 0) return [] as { x: number; y: number; item: PlanItem; idx: number }[];
    const coords = items.map((item, idx) => coordOf(plan, item, idx));
    // 공항처럼 시내에서 8km 이상 떨어진 지점은 지도 밖 이동으로 보고,
    // 시내 클러스터만 확대해 번호 핀이 겹치지 않게 한다.
    const midLat = [...coords].map((c) => c[0]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const midLng = [...coords].map((c) => c[1]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const keep = coords
      .map((c, idx) => ({ c, idx, km: haversineKm(midLat, midLng, c[0], c[1]) }))
      .filter((row) => row.km <= 8);
    const visible = keep.length >= 2 ? keep : coords.map((c, idx) => ({ c, idx, km: 0 }));
    const lats = visible.map((row) => row.c[0]);
    const lngs = visible.map((row) => row.c[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const padLat = Math.max(0.0015, (maxLat - minLat) * 0.2);
    const padLng = Math.max(0.0015, (maxLng - minLng) * 0.2);
    const W = 320;
    const H = 190;
    const spanLat = maxLat - minLat + padLat * 2;
    const spanLng = maxLng - minLng + padLng * 2;
    const projected = visible.map((row) => ({
      x: 26 + ((row.c[1] - (minLng - padLng)) / spanLng) * (W - 52),
      y: 24 + ((maxLat + padLat - row.c[0]) / spanLat) * (H - 48),
      item: items[row.idx],
      idx: row.idx,
    }));
    // 150m 이내처럼 거의 같은 위치의 핀은 살짝 흩어 놓아 번호가 가려지지 않게 한다.
    const placed: { x: number; y: number; item: PlanItem; idx: number }[] = [];
    projected.forEach((p) => {
      let nx = p.x;
      let ny = p.y;
      for (let guard = 0; guard < 6; guard += 1) {
        const hit = placed.find((q) => Math.hypot(q.x - nx, q.y - ny) < 24);
        if (!hit) break;
        const dir = placed.length % 2 === 0 ? 1 : -1;
        nx = Math.min(W - 22, Math.max(22, nx + dir * 14));
        ny = Math.min(H - 18, Math.max(18, ny - 10));
      }
      placed.push({ ...p, x: nx, y: ny });
    });
    return placed;
  }, [plan, items]);

  const offMap = useMemo(() => {
    if (items.length === 0) return [] as { idx: number; km: number }[];
    const coords = items.map((item, idx) => coordOf(plan, item, idx));
    const midLat = [...coords].map((c) => c[0]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const midLng = [...coords].map((c) => c[1]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    return coords
      .map((c, idx) => ({ idx, km: haversineKm(midLat, midLng, c[0], c[1]) }))
      .filter((row) => row.km > 8);
  }, [plan, items]);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[#F2F4F6] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <MapIcon size={15} className="shrink-0 text-brand" />
          <span className="truncate text-[12px] font-extrabold text-ink">Day {day} 이동 동선 지도</span>
          <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand">
            총 {totalKm < 1 ? `${Math.round(totalKm * 1000)}m` : `${totalKm.toFixed(1)}km`}
          </span>
        </div>
        <button type="button" onClick={onToggle} className="shrink-0 text-[11px] font-bold text-ink-mute">
          {show ? '접기' : '지도 열기'}
        </button>
      </div>

      {show && (
        <div className="relative">
          <svg viewBox="0 0 320 190" className="block h-auto w-full" role="img" aria-label={`Day ${day} 이동 동선 지도`}>
            <defs>
              <linearGradient id="mapbg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F4F7FB" />
                <stop offset="100%" stopColor="#EDF3F9" />
              </linearGradient>
            </defs>
            <rect width="320" height="190" fill="url(#mapbg)" />
            {Array.from({ length: 9 }, (_, i) => (
              <line key={`v${i}`} x1={i * 40} y1="0" x2={i * 40 + 18} y2="190" stroke="#E2E9F1" strokeWidth="1" />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h${i}`} x1="0" y1={i * 38} x2="320" y2={i * 38 - 8} stroke="#E2E9F1" strokeWidth="1" />
            ))}
            <path d="M0 150 C70 120 120 165 190 130 S280 95 320 110" fill="none" stroke="#D8E7F8" strokeWidth="10" opacity="0.85" />
            <path d="M20 0 C60 60 40 120 90 190" fill="none" stroke="#E6EEF7" strokeWidth="7" />
            {points.length > 1 && (
              <polyline
                points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#3186FF"
                strokeWidth="3"
                strokeDasharray="6 6"
                strokeLinecap="round"
                opacity="0.9"
              />
            )}
            {points.map((p) => (
              <g key={p.item.id} onClick={() => setSelected(selected === p.idx ? null : p.idx)} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r="12" fill="#3186FF" opacity="0.14" />
                <circle cx={p.x} cy={p.y} r="8.5" fill={selected === p.idx ? '#191F28' : '#3186FF'} stroke="#fff" strokeWidth="2" />
                <text x={p.x} y={p.y + 3.4} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">
                  {p.idx + 1}
                </text>
              </g>
            ))}
          </svg>
          {selected !== null && points[selected] && (
            <div className="absolute inset-x-2 bottom-2 rounded-xl bg-white/95 p-2 text-[11px] shadow-card">
              <p className="flex items-center gap-1 font-extrabold text-ink">
                <MapPin size={11} className="text-brand" />
                {selected + 1}. {points[selected].item.title}
              </p>
              <p className="mt-0.5 text-ink-mute">
                {points[selected].item.time} · {points[selected].item.memo || points[selected].item.address || '메모 없음'}
              </p>
            </div>
          )}
          <p className="border-t border-[#F2F4F6] px-3 py-1.5 text-[10px] text-ink-faint">
            번호 핀을 누르면 장소 정보가 보여요 · 좌표 기준 자동 계산
            {offMap.length > 0 &&
              ` · ✈ 공항/장거리 ${offMap.map((o) => `${o.idx + 1}번`).join(', ')}은(는) 지도 밖`}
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
