import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslate } from '../../lib/i18n';
import { MAP_TEXT } from '../../lib/mapCopy';
import { isKoreaPoint } from '../../lib/mapScope';
import { loadKakaoMaps } from '../../lib/kakaoMaps';
import { MAP_MAX_ZOOM } from '../../lib/mapTiles';
import type { LeafletMapProps, MapMarker } from './LeafletMap';
import { MapOfflineNotice } from './MapOfflineNotice';
import { pinVisualState } from '../../lib/mapSelection';

/**
 * 카카오맵 JS SDK 지도 (VITE_KAKAO_MAPS_API_KEY 가 설정된 경우에만 쓰인다).
 *
 * - 카카오 디벨로퍼스 > 내 애플리케이션 > 앱 키 > **JavaScript 키**.
 *   플랫폼 > Web 에 `https://dkdzlffptm-star.github.io` 를 등록하고, 제품 설정 > 카카오맵 을 **사용 ON** 해야 한다.
 * - 카카오맵은 **대한민국 영토만** 지도를 제공한다(카카오 데브톡 공식 답변).
 *   화면에 국외 좌표가 있으면 `MapView` 가 이 지도를 고르지 않고 구글맵으로 자동 전환한다.
 *   (국내 지도에서 사용자가 직접 국외까지 끌어 이동한 경우에만 아래 안내 문구가 나온다.)
 * - `autoload=false` + `kakao.maps.load()` 로 초기화한다(동적 script 주입 시 기본 document.write 가 차단됨).
 * - 카카오는 POI 에 placeId 를 주지 않으므로, 지도 클릭은 `coord2Address` 역지오코딩으로 주소·건물명을 채운다.
 * - 확대·이동한 뷰는 사용자가 직접 되돌리기 전까지 유지한다(`viewResetKey` 가 바뀔 때만 다시 전체 보기).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/** 앱의 줌(7~19, 클수록 확대) ↔ 카카오 레벨(1~14, 작을수록 확대). */
function toKakaoLevel(zoom: number): number {
  return Math.min(14, Math.max(1, Math.round(21 - zoom)));
}

/** 카카오 레벨 한계 — 1은 앱 최대 확대(19)보다 더 당겨지므로 2부터 허용한다. */
const MIN_KAKAO_LEVEL = Math.max(1, 21 - MAP_MAX_ZOOM);
const MAX_KAKAO_LEVEL = 14;

function clampKakaoLevel(level: number): number {
  return Math.min(MAX_KAKAO_LEVEL, Math.max(MIN_KAKAO_LEVEL, Math.round(level)));
}

const TONE_BG: Record<string, string> = {
  brand: '#3186FF',
  rose: '#F04452',
  muted: '#8B95A1',
  green: '#0B6E3B',
  memo: '#7C3AED',
};

function pinHtml(marker: MapMarker, state: 'selected' | 'leg' | 'dimmed' | 'normal' = 'normal'): string {
  const text =
    typeof marker.index === 'number' ? String(marker.index) : (marker.label ?? '').trim().slice(0, 2);
  const bg = TONE_BG[marker.tone ?? 'brand'] ?? TONE_BG.brand;
  // 같은 자리에 겹친 핀은 이 오버레이 내용만 픽셀만큼 옮겨 흩뿌린다(v23.23).
  const [dx, dy] = marker.offset ?? [0, 0];
  const shift = dx === 0 && dy === 0 ? '' : `transform:translate(${dx}px,${dy}px);`;
  /* v23.177 ① — 선택 핀 강조·구간 강조·비선택 톤 낮춤(Leaflet·Google 과 같은 상태 이름). */
  const extra =
    state === 'selected'
      ? 'width:28px;height:28px;outline:3px solid #1D6AE5;outline-offset:2px;box-shadow:0 0 0 5px rgba(49,134,255,.25),0 2px 6px rgba(0,0,0,.4);font-size:12px;'
      : state === 'leg'
        ? 'width:26px;height:26px;outline:2px solid #1D6AE5;outline-offset:2px;font-size:11px;'
        : state === 'dimmed'
          ? 'opacity:.38;filter:grayscale(.25);'
          : '';
  return `<div data-pin-state="${state}" data-pin-id="${marker.id.replace(/[^a-zA-Z0-9_-]/g, '')}" style="${shift}display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:${bg};border:2px solid #fff;color:#fff;font-size:10px;font-weight:800;box-shadow:0 1px 3px rgba(0,0,0,.35);cursor:pointer;${extra}">${text}</div>`;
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
  onMarkerClick,
  selectedMarkerId = null,
  highlightMarkerIds,
  highlightLeg = null,
  interactive = true,
  draggable,
  fit = 'markers',
  viewResetKey,
  height = 240,
  fitPaddingTop = 40,
  className = '',
  label = 'Map',
  onUnavailable,
}: KakaoMapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const overlayRefs = useRef<any[]>([]);
  const lineRefs = useRef<any[]>([]);
  const legRefs = useRef<any[]>([]);
  const markerClickRef = useRef(onMarkerClick);
  markerClickRef.current = onMarkerClick;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /** 지금 카카오 레벨(1~14). 확대·축소 버튼의 비활성 표시에 쓴다. */
  const [level, setLevel] = useState(() => toKakaoLevel(zoom));
  const [view, setView] = useState({ lat: center.lat, lng: center.lng, zoom });
  const canDrag = draggable ?? interactive;
  const tr = useTranslate();
  /** 일정 좌표 중 하나라도 국내 밖이면 카카오 타일이 비어 보인다 → 안내 문구. */
  const overseas = [center, ...markers, ...route, ...(picked ? [picked] : [])].some((p) => !isKoreaPoint(p));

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
          // 휠·트랙패드 확대 — 예전에는 false 로 꺼 두어 카카오맵만 확대가 안 됐다.
          scrollwheel: canDrag,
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
          setLevel(lv);
          const applied = appliedViewRef.current;
          if (!applyingRef.current && applied) {
            const moved =
              Math.abs(applied.lat - lat) > 1e-6 ||
              Math.abs(applied.lng - lng) > 1e-6 ||
              Math.abs(applied.zoom - appZoom) > 0.01;
            if (moved) userAdjustedRef.current = true;
          }
          moveRef.current?.(lat, lng, appZoom);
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
      legRefs.current.forEach((l) => l.setMap?.(null));
      legRefs.current = [];
      mapRef.current = null;
      window.__moaplanKakaoMap = undefined;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markerKey = JSON.stringify([
    markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.tone, m.offset]),
    selectedMarkerId ?? null,
    highlightMarkerIds ?? [],
  ]);
  const legKey = highlightLeg ? `${highlightLeg.from.lat},${highlightLeg.from.lng}>${highlightLeg.to.lat},${highlightLeg.to.lng}` : '';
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
        content: pinHtml(marker, pinVisualState(marker.id, selectedMarkerId, highlightMarkerIds)),
        yAnchor: 0.5,
        xAnchor: 0.5,
        clickable: true,
      });
      /* v23.177 ① — 핀 탭이 장소 id 를 올려 RouteMap 의 선택·카드 보기로 이어진다. */
      kakao.maps.event.addListener(overlay, 'click', () => markerClickRef.current?.(marker.id));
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
        // setBounds(bounds, 위, 오른, 아래, 왼) — 핀 머리가 잘리지 않게 위·아래를 넉넉히(v23.29).
        /* v23.177 ⑤ — 지도가 하단 탭바 뒤로 일부 가려 보이면 그만큼 아래 여백을 더해 맨 아래 핀이 탭바에 걸리지 않게. */
        const hiddenBottom = (() => {
          const r = hostRef.current?.getBoundingClientRect();
          if (!r) return 0;
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
          const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
          return r.top < navTop && r.bottom > navTop ? Math.min(120, Math.round(r.bottom - navTop)) : 0;
        })();
        map.setBounds(bounds, fitPaddingTop, 56, 52 + hiddenBottom, 28);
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

  // v23.177 ① — 구간 칩을 누르고 있는 동안 그 구간선을 굵게 덧그린다.
  useEffect(() => {
    const kakao = window.kakao;
    const map = mapRef.current;
    if (!kakao?.maps || !map) return;
    legRefs.current.forEach((l) => l.setMap?.(null));
    legRefs.current = [];
    if (!highlightLeg) return;
    const path = [
      new kakao.maps.LatLng(highlightLeg.from.lat, highlightLeg.from.lng),
      new kakao.maps.LatLng(highlightLeg.to.lat, highlightLeg.to.lng),
    ];
    legRefs.current = [
      new kakao.maps.Polyline({ map, path, strokeWeight: 10, strokeColor: '#FFFFFF', strokeOpacity: 0.95, strokeStyle: 'solid' }),
      new kakao.maps.Polyline({ map, path, strokeWeight: 5, strokeColor: '#1D6AE5', strokeOpacity: 1, strokeStyle: 'solid' }),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legKey, ready]);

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

  /** 확대·축소 버튼 — 지도 위 +/− (카카오맵에는 기본 확대 버튼이 없다). */
  const zoomBy = (delta: number) => {
    const map = mapRef.current;
    if (!map || !mapRef.current) return;
    const next = clampKakaoLevel(map.getLevel() + delta);
    if (next === map.getLevel()) return;
    applyingRef.current = true;
    map.setLevel(next);
    // 버튼으로 확대·축소한 것도 '사용자가 직접 맞춘 뷰' — 핀·리렌더 때문에 자동 전체보기로 되돌리지 않는다.
    userAdjustedRef.current = true;
    const c = map.getCenter();
    appliedViewRef.current = { lat: c.getLat(), lng: c.getLng(), zoom: 21 - next };
    window.setTimeout(() => {
      applyingRef.current = false;
    }, 400);
  };

  /** 드래그 잠금/해제와 확대 허용을 지도에 반영한다. */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setDraggable?.(canDrag);
    map.setZoomable?.(canDrag);
    map.setOptions?.({ scrollwheel: canDrag, disableDoubleClickZoom: !canDrag });
  }, [canDrag, ready]);

  /** 높이 드래그로 컨테이너가 커지면 카카오맵은 relayout() 으로 다시 그려야 한다. */
  useEffect(() => {
    const host = hostRef.current;
    const map = mapRef.current;
    if (!ready || !host || !map?.relayout) return;
    let frame = 0;
    const resize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        // relayout 은 컨테이너가 커진 만큼 중심을 아래로 밀 수 있다 → 보고 있던 중심·레벨을 되돌린다.
        const centerBefore = map.getCenter?.();
        const levelBefore = map.getLevel?.();
        map.relayout();
        applyingRef.current = true;
        if (centerBefore) map.setCenter(centerBefore);
        if (typeof levelBefore === 'number') map.setLevel(levelBefore);
        window.setTimeout(() => {
          applyingRef.current = false;
        }, 0);
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(frame);
    };
  }, [ready]);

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
      {interactive && !failed && (
        <div
          className="absolute bottom-2 right-2 z-[450] flex flex-col overflow-hidden rounded-lg border border-[#E5E8EB] bg-white/95 shadow-sm"
          data-testid="map-zoom-controls"
          data-map-provider-controls="kakao"
        >
          <button
            type="button"
            onClick={() => zoomBy(-1)}
            disabled={level <= MIN_KAKAO_LEVEL}
            aria-label={tr('지도 확대', 'Zoom in')}
            data-testid="map-zoom-in"
            className="flex h-8 w-8 items-center justify-center text-ink-soft active:bg-[#F2F4F6] disabled:opacity-35"
          >
            <Plus size={16} strokeWidth={2.6} />
          </button>
          <span className="h-px w-full bg-[#E5E8EB]" />
          <button
            type="button"
            onClick={() => zoomBy(1)}
            disabled={level >= MAX_KAKAO_LEVEL}
            aria-label={tr('지도 축소', 'Zoom out')}
            data-testid="map-zoom-out"
            className="flex h-8 w-8 items-center justify-center text-ink-soft active:bg-[#F2F4F6] disabled:opacity-35"
          >
            <Minus size={16} strokeWidth={2.6} />
          </button>
        </div>
      )}
      <MapOfflineNotice />
      {overseas && !failed && (
        <div
          className="pointer-events-none absolute inset-x-1.5 bottom-1.5 z-[400] rounded-lg bg-white/95 px-2.5 py-1.5 text-[10px] font-semibold leading-snug text-ink-soft shadow-sm"
          data-testid="kakao-overseas-notice"
        >
          {tr(MAP_TEXT.kakaoOverseas.ko, MAP_TEXT.kakaoOverseas.en)}
        </div>
      )}
    </div>
  );
}
