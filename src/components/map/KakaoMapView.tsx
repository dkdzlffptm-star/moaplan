import { useEffect, useRef, useState } from 'react';
import { KAKAO_MAPS_API_KEY } from '../../lib/mapTiles';
import { useTranslate } from '../../lib/i18n';
import type { LeafletMapProps, MapMarker } from './LeafletMap';

/**
 * 카카오맵 JS SDK 지도 (VITE_KAKAO_MAPS_API_KEY 가 설정된 경우에만 쓰인다).
 *
 * - 카카오 디벨로퍼스 > 내 애플리케이션 > 앱 키 > **JavaScript 키**.
 *   플랫폼 > Web 에 `https://dkdzlffptm-star.github.io` 를 등록하고, 제품 설정 > 카카오맵 을 **사용 ON** 해야 한다.
 * - 카카오맵은 **대한민국 영토만** 지도를 제공한다(카카오 데브톡 공식 답변).
 *   해외 좌표는 지도가 이동만 하고 타일이 빈 배경으로 나오므로, 국내 밖 일정에서는 안내 문구를 띄운다.
 * - `autoload=false` + `kakao.maps.load()` 로 초기화한다(동적 script 주입 시 기본 document.write 가 차단됨).
 * - 카카오는 POI 에 placeId 를 주지 않으므로, 지도 클릭은 `coord2Address` 역지오코딩으로 주소·건물명을 채운다.
 * - 확대·이동한 뷰는 사용자가 직접 되돌리기 전까지 유지한다(`viewResetKey` 가 바뀔 때만 다시 전체 보기).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Kakao = any;

/** 카카오맵이 타일을 제공하는 범위(대한민국 본토+제주·울릉) — 밖이면 빈 지도가 된다. */
function inKorea(p: { lat: number; lng: number }): boolean {
  return p.lat >= 33 && p.lat <= 38.7 && p.lng >= 124.5 && p.lng <= 131.9;
}

declare global {
  interface Window {
    kakao?: Kakao;
    /** 검증 스크립트가 클릭 이벤트를 흉내 낼 때 쓰는 참조. */
    __moaplanKakaoMap?: any;
  }
}

let loader: Promise<Kakao> | null = null;

function loadKakaoMaps(): Promise<Kakao> {
  if (window.kakao?.maps?.services) return Promise.resolve(window.kakao);
  if (loader) return loader;
  loader = new Promise<Kakao>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('kakao maps timeout')), 9000);
    const script = document.createElement('script');
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
      KAKAO_MAPS_API_KEY,
    )}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timer);
      const kakao = window.kakao;
      if (!kakao?.maps?.load) return reject(new Error('kakao maps unavailable'));
      kakao.maps.load(() => resolve(kakao));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('kakao maps load error'));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    loader = null;
    throw error;
  });
  return loader;
}

/** 앱의 줌(14~19, 클수록 확대) ↔ 카카오 레벨(1~14, 작을수록 확대). */
function toKakaoLevel(zoom: number): number {
  return Math.min(14, Math.max(1, Math.round(21 - zoom)));
}

const TONE_BG: Record<string, string> = {
  brand: '#3186FF',
  rose: '#F04452',
  muted: '#8B95A1',
  green: '#0F8A4B',
};

function pinHtml(marker: MapMarker): string {
  const text =
    typeof marker.index === 'number' ? String(marker.index) : (marker.label ?? '').trim().slice(0, 2);
  const bg = TONE_BG[marker.tone ?? 'brand'] ?? TONE_BG.brand;
  return `<div style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:${bg};border:2px solid #fff;color:#fff;font-size:10px;font-weight:800;box-shadow:0 1px 3px rgba(0,0,0,.35)">${text}</div>`;
}

export interface KakaoMapViewProps extends LeafletMapProps {
  onUnavailable: () => void;
}

export function KakaoMapView({
  center,
  zoom = 14,
  markers = [],
  route = [],
  picked = null,
  onPick,
  onPlacePick,
  onMove,
  interactive = true,
  draggable,
  fit = 'markers',
  viewResetKey,
  height = 240,
  className = '',
  label = 'Map',
  onUnavailable,
}: KakaoMapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const overlayRefs = useRef<any[]>([]);
  const lineRefs = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState({ lat: center.lat, lng: center.lng, zoom });
  const canDrag = draggable ?? interactive;
  const tr = useTranslate();
  /** 일정 좌표 중 하나라도 국내 밖이면 카카오 타일이 비어 보인다 → 안내 문구. */
  const overseas = [center, ...markers, ...route, ...(picked ? [picked] : [])].some((p) => !inKorea(p));

  const appliedViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);
  const userAdjustedRef = useRef(false);
  const applyingRef = useRef(false);
  const zoomPropRef = useRef(zoom);
  const lastFitKey = useRef('');
  const [resetTick, setResetTick] = useState(0);

  const pickRef = useRef(onPick);
  const placePickRef = useRef(onPlacePick);
  const moveRef = useRef(onMove);
  pickRef.current = onPick;
  placePickRef.current = onPlacePick;
  moveRef.current = onMove;

  useEffect(() => {
    let alive = true;
    loadKakaoMaps()
      .then((kakao) => {
        if (!alive || !hostRef.current) return;
        const map = new kakao.maps.Map(hostRef.current, {
          center: new kakao.maps.LatLng(center.lat, center.lng),
          level: toKakaoLevel(zoom),
          draggable: canDrag,
          scrollwheel: false,
        });
        mapRef.current = map;
        window.__moaplanKakaoMap = map;
        appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
        zoomPropRef.current = zoom;

        const syncView = () => {
          const c = map.getCenter();
          const lv = map.getLevel();
          const lat = c.getLat();
          const lng = c.getLng();
          const appZoom = 21 - lv;
          setView({ lat, lng, zoom: appZoom });
          const applied = appliedViewRef.current;
          if (!applyingRef.current && applied) {
            const moved =
              Math.abs(applied.lat - lat) > 1e-6 ||
              Math.abs(applied.lng - lng) > 1e-6 ||
              Math.abs(applied.zoom - appZoom) > 0.01;
            if (moved) userAdjustedRef.current = true;
          }
          moveRef.current?.(lat, lng);
        };
        kakao.maps.event.addListener(map, 'idle', syncView);

        kakao.maps.event.addListener(map, 'click', (mouseEvent: any) => {
          const lat = mouseEvent.latLng.getLat();
          const lng = mouseEvent.latLng.getLng();
          if (!placePickRef.current && !pickRef.current) return;
          // 카카오는 (lng, lat) 순서 — coord2Address 로 도로명 주소·건물명을 채운다.
          const geocoder = new kakao.maps.services.Geocoder();
          geocoder.coord2Address(lng, lat, (result: any[], status: string) => {
            const item = status === kakao.maps.services.Status.OK ? result?.[0] : null;
            const address =
              item?.road_address?.address_name || item?.address?.address_name || '';
            const name = item?.road_address?.building_name || '';
            if (placePickRef.current) placePickRef.current({ lat, lng, name, address });
            else pickRef.current?.(lat, lng);
          });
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
      overlayRefs.current.forEach((o) => o.setMap?.(null));
      overlayRefs.current = [];
      lineRefs.current.forEach((l) => l.setMap?.(null));
      lineRefs.current = [];
      mapRef.current = null;
      window.__moaplanKakaoMap = undefined;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markerKey = JSON.stringify(markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.tone]));
  const routeKey = JSON.stringify(route.map((p) => [p.lat, p.lng]));
  const pickedKey = picked ? `${picked.lat.toFixed(5)},${picked.lng.toFixed(5)}` : '';

  // 핀·동선 다시 그리기
  useEffect(() => {
    const kakao = window.kakao;
    const map = mapRef.current;
    if (!kakao?.maps || !map) return;
    overlayRefs.current.forEach((o) => o.setMap?.(null));
    overlayRefs.current = markers.map((marker) => {
      const overlay = new kakao.maps.CustomOverlay({
        map,
        position: new kakao.maps.LatLng(marker.lat, marker.lng),
        content: pinHtml(marker),
        yAnchor: 0.5,
        xAnchor: 0.5,
        clickable: false,
      });
      return overlay;
    });
    if (picked) {
      overlayRefs.current.push(
        new kakao.maps.CustomOverlay({
          map,
          position: new kakao.maps.LatLng(picked.lat, picked.lng),
          content:
            '<div style="width:18px;height:18px;border-radius:9999px;background:#F04452;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
          yAnchor: 0.5,
          xAnchor: 0.5,
          clickable: false,
          zIndex: 5,
        }),
      );
    }
    const fitKey = `${markerKey}|${pickedKey}|${fit}`;
    if (fit === 'markers' && !userAdjustedRef.current && lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      const points = markers.map((m) => new kakao.maps.LatLng(m.lat, m.lng));
      if (picked) points.push(new kakao.maps.LatLng(picked.lat, picked.lng));
      applyingRef.current = true;
      if (points.length >= 2) {
        const bounds = new kakao.maps.LatLngBounds();
        points.forEach((p) => bounds.extend(p));
        map.setBounds(bounds, 40, 40, 40, 40);
      } else if (points.length === 1) {
        map.setCenter(points[0]);
        map.setLevel(toKakaoLevel(15));
      }
      const c = map.getCenter();
      appliedViewRef.current = { lat: c.getLat(), lng: c.getLng(), zoom: 21 - map.getLevel() };
      window.setTimeout(() => {
        applyingRef.current = false;
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, pickedKey, ready, fit, resetTick]);

  // 동선
  useEffect(() => {
    const kakao = window.kakao;
    const map = mapRef.current;
    if (!kakao?.maps || !map) return;
    lineRefs.current.forEach((l) => l.setMap?.(null));
    lineRefs.current = [];
    if (route.length < 2) return;
    const path = route.map((p) => new kakao.maps.LatLng(p.lat, p.lng));
    lineRefs.current = [
      new kakao.maps.Polyline({
        map,
        path,
        strokeWeight: 8,
        strokeColor: '#FFFFFF',
        strokeOpacity: 0.85,
        strokeStyle: 'solid',
      }),
      new kakao.maps.Polyline({
        map,
        path,
        strokeWeight: 4,
        strokeColor: '#3186FF',
        strokeOpacity: 0.95,
        strokeStyle: 'shortdash',
      }),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, ready]);

  // 외부 중심 변경 — 줌은 prop 이 실제로 바뀔 때만.
  useEffect(() => {
    const kakao = window.kakao;
    const map = mapRef.current;
    if (!kakao?.maps || !map || !ready) return;
    const zoomChanged = zoom !== zoomPropRef.current;
    const c = map.getCenter();
    const sameCenter =
      Math.abs(c.getLat() - center.lat) < 1e-6 && Math.abs(c.getLng() - center.lng) < 1e-6;
    if (!zoomChanged) {
      if (fit === 'markers' && markers.length > 0) return;
      if (sameCenter) return;
    }
    applyingRef.current = true;
    map.setCenter(new kakao.maps.LatLng(center.lat, center.lng));
    const level = zoomChanged ? toKakaoLevel(zoom) : map.getLevel();
    if (zoomChanged) map.setLevel(level);
    zoomPropRef.current = zoom;
    appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom: 21 - level };
    window.setTimeout(() => {
      applyingRef.current = false;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom, ready, fit]);

  // 명시적 전환(viewResetKey)에서만 다시 전체 보기.
  useEffect(() => {
    userAdjustedRef.current = false;
    lastFitKey.current = '';
    setResetTick((tick) => tick + 1);
  }, [viewResetKey]);

  return (
    <div
      className={`relative isolate overflow-hidden rounded-xl bg-[#E8EEF4] ${className}`}
      style={{ height }}
      data-map-provider={failed ? 'kakao-failed' : 'kakao'}
      data-map-zoom={view.zoom}
      data-map-center={`${view.lat.toFixed(5)},${view.lng.toFixed(5)}`}
      data-map-user-adjusted={userAdjustedRef.current ? '1' : '0'}
      aria-label={label}
    >
      <div ref={hostRef} className="absolute inset-0" />
      {overseas && !failed && (
        <div
          className="pointer-events-none absolute inset-x-1.5 bottom-1.5 z-[400] rounded-lg bg-white/95 px-2.5 py-1.5 text-[10px] font-semibold leading-snug text-ink-soft shadow-sm"
          data-testid="kakao-overseas-notice"
        >
          {tr(
            '카카오맵은 국내 지도만 지원해요 · 해외 일정은 기본 지도나 구글맵을 써 주세요',
            'Kakao Map covers Korea only · use the basic or Google map for trips abroad',
          )}
        </div>
      )}
    </div>
  );
}
