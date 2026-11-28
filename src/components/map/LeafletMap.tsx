import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * 실제 도로·강·지명이 보이는 Leaflet 지도.
 * - 타일: CARTO Voyager (OpenStreetMap 데이터, API 키 불필요)
 * - 타일을 못 불러오면 도로 패턴 폴백 배경 위에 핀·동선은 그대로 보인다.
 * - 마커는 divIcon 이라 번들러에서 기본 아이콘 경로 문제가 없다.
 */
export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  /** 번호 핀에 표시할 숫자 (없으면 label 첫 글자) */
  index?: number;
  label?: string;
  title?: string;
  sub?: string;
  tone?: 'brand' | 'rose' | 'muted' | 'green';
}

/** API 키 없이 쓰는 실제 도로 지도: OpenStreetMap 표준 타일 (실패 시 Esri 거리 지도로 자동 전환) */
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';
const FALLBACK_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const FALLBACK_TILE_ATTR =
  'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;',
  );
}

function pinHtml(marker: MapMarker): string {
  const tone = marker.tone ?? 'brand';
  const inner =
    typeof marker.index === 'number'
      ? String(marker.index)
      : marker.label
        ? esc(marker.label.trim().slice(0, 2))
        : '';
  return `<div class="mp-pin mp-pin--${tone}"><span>${inner}</span></div>`;
}

export interface LeafletMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  route?: { lat: number; lng: number }[];
  picked?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  /** 지도 중심이 바뀌었을 때(드래그·줌 후) 알림 */
  onMove?: (lat: number, lng: number) => void;
  interactive?: boolean;
  /** 드래그·핀치 줌 허용 여부. false면 페이지 스크롤이 지도에 갇히지 않는다. */
  draggable?: boolean;
  fit?: 'markers' | 'none';
  height?: number;
  className?: string;
  label?: string;
}

export function LeafletMap({
  center,
  zoom = 14,
  markers = [],
  route = [],
  picked = null,
  onPick,
  onMove,
  interactive = true,
  draggable,
  fit = 'markers',
  height = 240,
  className = '',
  label = '지도',
}: LeafletMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const lastFitKey = useRef('');
  const pickRef = useRef(onPick);
  const moveRef = useRef(onMove);
  const [tiles, setTiles] = useState<'loading' | 'ok' | 'error'>('loading');
  const [ready, setReady] = useState(false);

  pickRef.current = onPick;
  moveRef.current = onMove;
  const canDrag = draggable ?? interactive;

  // 지도 생성 (한 번만)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const map = L.map(host, {
      zoomControl: false,
      dragging: canDrag,
      touchZoom: canDrag,
      doubleClickZoom: canDrag,
      scrollWheelZoom: false,
      boxZoom: false,
      keyboard: interactive,
      attributionControl: true,
      zoomSnap: 0.5,
    }).setView([center.lat, center.lng], zoom);

    if (interactive) {
      L.control.zoom({ position: 'bottomright' }).addTo(map);
    }

    const makeLayer = (url: string, attribution: string, subdomains?: string) =>
      L.tileLayer(url, {
        ...(subdomains ? { subdomains } : {}),
        maxZoom: 19,
        maxNativeZoom: 19,
        attribution,
        crossOrigin: true,
        detectRetina: false,
      });

    let errorCount = 0;
    let usingFallback = false;
    const primary = makeLayer(TILE_URL, TILE_ATTR, 'abc');
    const useFallback = () => {
      if (usingFallback) return;
      usingFallback = true;
      primary.remove();
      const fallback = makeLayer(FALLBACK_TILE_URL, FALLBACK_TILE_ATTR);
      fallback.on('tileload', () => setTiles('ok'));
      fallback.on('tileerror', () => setTiles((prev) => (prev === 'ok' ? prev : 'error')));
      fallback.addTo(map);
      tileLayerRef.current = fallback;
    };
    primary.on('tileload', () => {
      errorCount = 0;
      setTiles('ok');
    });
    primary.on('tileerror', () => {
      errorCount += 1;
      if (errorCount >= 2) useFallback();
      else setTiles((prev) => (prev === 'ok' ? prev : 'error'));
    });
    primary.addTo(map);
    const tileLayer = primary;

    markerLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      pickRef.current?.(event.latlng.lat, event.latlng.lng);
    });
    map.on('moveend', () => {
      const c = map.getCenter();
      moveRef.current?.(c.lat, c.lng);
    });

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    setReady(true);

    const invalidate = () => map.invalidateSize({ animate: false });
    const timer = window.setTimeout(invalidate, 120);
    const observer = new ResizeObserver(invalidate);
    observer.observe(host);
    window.addEventListener('resize', invalidate);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', invalidate);
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      routeLayerRef.current = null;
      tileLayerRef.current = null;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀·동선 다시 그리기
  const markerKey = JSON.stringify(
    markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.sub, m.tone]),
  );
  const routeKey = JSON.stringify(route.map((p) => [p.lat, p.lng]));
  const pickedKey = picked ? `${picked.lat.toFixed(5)},${picked.lng.toFixed(5)}` : '';

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markers.forEach((marker) => {
      const icon = L.divIcon({
        className: 'mp-pin-wrap',
        html: pinHtml(marker),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -16],
      });
      const m = L.marker([marker.lat, marker.lng], { icon, title: marker.title ?? marker.label });
      if (marker.title || marker.sub) {
        m.bindPopup(
          `<div class="mp-popup"><strong>${esc(marker.title ?? '')}</strong>${
            marker.sub ? `<span>${esc(marker.sub)}</span>` : ''
          }</div>`,
          { closeButton: false, offset: [0, -4] },
        );
      }
      m.addTo(layer);
    });

    if (picked) {
      const icon = L.divIcon({
        className: 'mp-pin-wrap',
        html: '<div class="mp-pin mp-pin--pick"><span>📍</span></div>',
        iconSize: [34, 34],
        iconAnchor: [17, 30],
      });
      L.marker([picked.lat, picked.lng], { icon, zIndexOffset: 500 }).addTo(layer);
    }

    const fitKey = `${markerKey}|${pickedKey}|${fit}`;
    if (fit === 'markers' && lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      const points = [...markers.map((m) => [m.lat, m.lng] as [number, number])];
      if (picked) points.push([picked.lat, picked.lng]);
      if (points.length >= 2) {
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds.pad(0.18), { maxZoom: 16, animate: false });
      } else if (points.length === 1) {
        map.setView(points[0], 15, { animate: false });
      }
    }
    // 꺼내 쓴 값만 의존성으로 쓴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, pickedKey, fit]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (route.length < 2) return;
    const latlngs = route.map((p) => [p.lat, p.lng] as [number, number]);
    L.polyline(latlngs, { color: '#FFFFFF', weight: 8, opacity: 0.85, lineCap: 'round' }).addTo(layer);
    L.polyline(latlngs, {
      color: '#3186FF',
      weight: 4,
      opacity: 0.95,
      dashArray: '2 9',
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(layer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // 외부에서 중심을 바꾸면 따라간다.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (fit === 'markers' && markers.length > 0) return;
    map.setView([center.lat, center.lng], zoom, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom, ready]);

  // 드래그 잠금/해제를 동적으로 반영한다.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (canDrag) {
      map.dragging.enable();
      map.touchZoom.enable();
      map.doubleClickZoom.enable();
    } else {
      map.dragging.disable();
      map.touchZoom.disable();
      map.doubleClickZoom.disable();
    }
  }, [canDrag, ready]);

  return (
    <div
      className={`relative isolate overflow-hidden rounded-xl ${className}`}
      style={{ height }}
      data-map-tiles={tiles}
      aria-label={label}
    >
      <div className="mp-map-fallback absolute inset-0" aria-hidden="true" />
      <div ref={hostRef} className="mp-leaflet absolute inset-0 z-[1]" />      {tiles !== 'ok' && (
        <div className="pointer-events-none absolute inset-x-2 top-2 z-[500] rounded-lg bg-white/90 px-2 py-1 text-center text-[10px] font-semibold text-ink-mute shadow-sm">
          {tiles === 'loading' ? '지도 타일 불러오는 중…' : '지도 타일을 불러오지 못해 위치 핀만 표시 중'}
        </div>
      )}
    </div>
  );
}
