import { useEffect, useRef, useState } from 'react';
import { GOOGLE_MAPS_API_KEY, MAP_MAX_ZOOM } from '../../lib/mapTiles';
import type { LeafletMapProps, MapMarker } from './LeafletMap';

/**
 * Google Maps JS API 지도 (VITE_GOOGLE_MAPS_API_KEY 가 설정된 경우에만 쓰인다).
 *
 * - 키가 없거나 스크립트가 차단·실패하면 `onUnavailable()` 로 알리고, MapView 가 레티나 타일 지도로 되돌린다.
 * - Google 타입 정의를 번들에 넣지 않기 위해 최소한의 구조만 any 로 다룬다.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type GoogleMaps = any;
type GoogleMap = any;

declare global {
  interface Window {
    google?: { maps: GoogleMaps };
    __moaplanGoogleReady?: () => void;
  }
}

let loader: Promise<GoogleMaps> | null = null;

function loadGoogleMaps(): Promise<GoogleMaps> {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (loader) return loader;
  loader = new Promise<GoogleMaps>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('google maps timeout')), 9000);
    window.__moaplanGoogleReady = () => {
      window.clearTimeout(timer);
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('google maps unavailable'));
    };
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY,
    )}&v=weekly&loading=async&callback=__moaplanGoogleReady`;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('google maps load error'));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    loader = null;
    throw error;
  });
  return loader;
}

const TONE_COLOR: Record<string, string> = {
  brand: '#3186FF',
  rose: '#F04452',
  muted: '#8B95A1',
  green: '#0F8A4B',
};

function labelOf(marker: MapMarker): string {
  if (typeof marker.index === 'number') return String(marker.index);
  return (marker.label ?? '').trim().slice(0, 2);
}

export interface GoogleMapViewProps extends LeafletMapProps {
  onUnavailable: () => void;
}

export function GoogleMapView({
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
  label = 'Map',
  onUnavailable,
}: GoogleMapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const markerRefs = useRef<any[]>([]);
  const lineRef = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const canDrag = draggable ?? interactive;

  useEffect(() => {
    let alive = true;
    loadGoogleMaps()
      .then((maps) => {
        if (!alive || !hostRef.current) return;
        const map = new maps.Map(hostRef.current, {
          center: { lat: center.lat, lng: center.lng },
          zoom,
          maxZoom: MAP_MAX_ZOOM,
          disableDefaultUI: true,
          zoomControl: interactive,
          gestureHandling: canDrag ? 'greedy' : 'none',
          clickableIcons: false,
        });
        mapRef.current = map;
        map.addListener('click', (event: any) => {
          onPick?.(event.latLng.lat(), event.latLng.lng());
        });
        map.addListener('idle', () => {
          const c = map.getCenter();
          if (c) onMove?.(c.lat(), c.lng());
        });
        setReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setFailed(true);
        onUnavailable();
      });
    return () => {
      alive = false;
      markerRefs.current.forEach((m) => m.setMap?.(null));
      markerRefs.current = [];
      lineRef.current.forEach((line) => line.setMap?.(null));
      lineRef.current = [];
      mapRef.current = null;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀·동선 다시 그리기
  const markerKey = JSON.stringify(markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.tone]));
  const routeKey = JSON.stringify(route.map((p) => [p.lat, p.lng]));

  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapRef.current;
    if (!maps || !map) return;
    markerRefs.current.forEach((m) => m.setMap?.(null));
    markerRefs.current = markers.map((marker) => {
      const text = labelOf(marker);
      const pin = new maps.Marker({
        map,
        position: { lat: marker.lat, lng: marker.lng },
        title: marker.title ?? marker.label,
        label: text ? { text, color: '#FFFFFF', fontSize: '11px', fontWeight: '700' } : undefined,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: TONE_COLOR[marker.tone ?? 'brand'] ?? TONE_COLOR.brand,
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
        },
        zIndex: typeof marker.index === 'number' ? 1000 - marker.index : 900,
      });
      if (marker.title || marker.sub) {
        const info = new maps.InfoWindow({
          content: `<div style="font-size:12px;line-height:1.4"><strong>${escapeHtml(
            marker.title ?? '',
          )}</strong>${marker.sub ? `<br/><span>${escapeHtml(marker.sub)}</span>` : ''}</div>`,
        });
        pin.addListener('click', () => info.open({ map, anchor: pin }));
      }
      return pin;
    });
    if (picked) {
      markerRefs.current.push(
        new maps.Marker({
          map,
          position: { lat: picked.lat, lng: picked.lng },
          zIndex: 2000,
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#F04452',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 3,
          },
        }),
      );
    }
    if (fit === 'markers') {
      const points = markers.map((m) => ({ lat: m.lat, lng: m.lng }));
      if (picked) points.push({ lat: picked.lat, lng: picked.lng });
      if (points.length >= 2) {
        const bounds = new maps.LatLngBounds();
        points.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, 40);
      } else if (points.length === 1) {
        map.setCenter(points[0]);
        map.setZoom(15);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, ready]);

  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapRef.current;
    if (!maps || !map) return;
    lineRef.current.forEach((line) => line.setMap?.(null));
    lineRef.current = [];
    if (route.length < 2) return;
    const path = route.map((p) => ({ lat: p.lat, lng: p.lng }));
    // Leaflet 지도와 같은 모양으로: 흰 테두리 위에 파란 점선.
    lineRef.current = [
      new maps.Polyline({
        map,
        path,
        strokeColor: '#FFFFFF',
        strokeOpacity: 0.85,
        strokeWeight: 8,
      }),
      new maps.Polyline({
        map,
        path,
        strokeOpacity: 0,
        icons: [
          {
            icon: { path: 'M 0,-1 0,1', strokeColor: '#3186FF', strokeOpacity: 0.95, scale: 4 },
            offset: '0',
            repeat: '16px',
          },
        ],
      }),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, ready]);

  // 외부에서 중심을 바꾸면 따라간다.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (fit === 'markers' && markers.length > 0) return;
    mapRef.current.setCenter({ lat: center.lat, lng: center.lng });
    mapRef.current.setZoom(zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom, ready]);

  return (
    <div
      className={`relative isolate overflow-hidden rounded-xl bg-[#E8EEF4] ${className}`}
      style={{ height }}
      data-map-provider={failed ? 'google-failed' : 'google'}
      aria-label={label}
    >
      <div ref={hostRef} className="absolute inset-0" />
    </div>
  );
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;',
  );
}
