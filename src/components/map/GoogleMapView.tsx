import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { GOOGLE_MAPS_API_KEY, MAP_MAX_ZOOM } from '../../lib/mapTiles';
import { offsetCoord } from '../../lib/pinSpread';
import { useTranslate } from '../../lib/i18n';
import type { LeafletMapProps, MapMarker } from './LeafletMap';
import { MapOfflineNotice } from './MapOfflineNotice';
import { pinVisualState } from '../../lib/mapSelection';

/**
 * Google Maps JS API 지도 (VITE_GOOGLE_MAPS_API_KEY 가 설정된 경우에만 쓰인다).
 *
 * - 키가 없거나 스크립트가 차단·실패하면 `onUnavailable()` 로 알리고, MapView 가 기본 지도로 되돌린다.
 * - Google 타입 정의를 번들에 넣지 않기 위해 최소한의 구조만 any 로 다룬다.
 * - `onPlacePick` 이 있으면 지도의 POI(가게·명소) 아이콘도 누를 수 있게 하고,
 *   `event.placeId` 로 Places 상세(장소명·주소)를 받아 넘긴다(`event.stop()` 으로 기본 인포윈도우 차단).
 * - 확대·이동한 뷰는 사용자가 직접 되돌리기 전까지 유지한다(`viewResetKey` 가 바뀔 때만 다시 전체 보기).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type GoogleMaps = any;
type GoogleMap = any;

declare global {
  interface Window {
    google?: { maps: GoogleMaps };
    __moaplanGoogleReady?: () => void;
    /** 구글맵 인증·할당량 실패 시 구글이 부르는 공식 훅. */
    gm_authFailure?: () => void;
    /** 검증 스크립트(scripts/verify-map-zoom.mjs)가 클릭 이벤트를 흉내 낼 때 쓰는 참조. */
    __moaplanGoogleMap?: GoogleMap;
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
    // places: POI 클릭 시 장소명·주소를 받아오기 위한 라이브러리
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY,
    )}&v=weekly&libraries=places&loading=async&callback=__moaplanGoogleReady`;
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
  green: '#0B6E3B',
  memo: '#7C3AED',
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
  className = '',
  label = 'Map',
  fitPaddingTop = 40,
  onUnavailable,
}: GoogleMapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const tr = useTranslate();
  const mapRef = useRef<GoogleMap | null>(null);
  const markerRefs = useRef<any[]>([]);
  const lineRef = useRef<any[]>([]);
  const legRef = useRef<any[]>([]);
  /* v23.187 ① — 구간 강조에 들어가면 열린 핀 정보창(InfoWindow)을 닫기 위한 참조. */
  const infoRef = useRef<{ close?: () => void } | null>(null);
  const markerClickRef = useRef(onMarkerClick);
  markerClickRef.current = onMarkerClick;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /**
   * 실제로 타일이 한 장이라도 그려졌는지.
   *
   * v23.38 — 구글맵 데모 키 일일 한도를 다 쓰면 구글맵이 **오류 상자도 없이** `.gm-style` 만 만든 채
   * 회색 빈 상자로 남는다. 예전 감지는 `gm-err-container`/`.gm-style` 유무만 봐서 이 상태를 놓쳤고,
   * 보관함·일정 지도가 계속 회색이었다. 이제 `tilesloaded`(첫 타일이 그려진 순간)를 기다렸다가
   * 일정 시간 안에 오지 않으면 기본 지도(OpenStreetMap)로 넘긴다.
   */
  const [tilesOk, setTilesOk] = useState(false);
  const [view, setView] = useState({ lat: center.lat, lng: center.lng, zoom });
  const canDrag = draggable ?? interactive;

  // 줌 유지 장치 (LeafletMap 과 같은 규칙)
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
    loadGoogleMaps()
      .then(async (maps) => {
        // 스크립트가 늦게 도착했을 때 화면이 이미 바뀌었으면 지도를 만들지 않는다.
        // (분리된 컨테이너에 지도를 만들면 구글맵 내부 IntersectionObserver 가 예외를 던진다.)
        await new Promise<void>((resolve) => {
          window.setTimeout(() => resolve(), 120);
        });
        if (!alive || !hostRef.current || !hostRef.current.isConnected) return;
        const map = new maps.Map(hostRef.current, {
          center: { lat: center.lat, lng: center.lng },
          zoom,
          maxZoom: MAP_MAX_ZOOM,
          disableDefaultUI: true,
          zoomControl: interactive,
          gestureHandling: canDrag ? 'greedy' : 'none',
          // POI 를 고를 수 있는 화면(장소 선택)에서만 아이콘 클릭을 켠다.
          clickableIcons: Boolean(placePickRef.current),
        });
        mapRef.current = map;
        window.__moaplanGoogleMap = map;
        map.addListener('tilesloaded', () => {
          if (alive) setTilesOk(true);
        });
        appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
        zoomPropRef.current = zoom;

        /**
         * 구글맵이 키 오류·일일 할당량 초과·결제 미설정 등으로 실패하면 지도 자리에
         * 회색 오류 상자(`gm-err-container`)만 그린다. 그대로 두면 사용자는 빈 화면을 보게 되므로,
         * 감지해서 `onUnavailable()` 로 알리고 기본 지도(OpenStreetMap)로 되돌린다.
         * (`gm_authFailure` 는 구글이 인증 실패 시 부르는 공식 훅, 나머지는 오류 상자 출현 감시)
         */
        window.gm_authFailure = () => {
          setFailed(true);
          onUnavailable();
        };
        [400, 1500, 4000].forEach((ms) => {
          window.setTimeout(() => {
            if (!alive || !hostRef.current) return;
            const host = hostRef.current;
            // ① 오류 상자가 그려졌거나 ② 지도 캔버스(.gm-style)가 아예 안 생겼으면(할당량 소진 등으로
            //    빈 화면) 더 기다리지 않고 기본 지도로 넘긴다. 400ms 는 정상 생성 직후 확인용이라 건너뛴다.
            const blank = ms >= 1500 && !host.querySelector('.gm-style');
            if (host.querySelector('.gm-err-container') || blank) {
              setFailed(true);
              onUnavailable();
            }
          }, ms);
        });
        /**
         * ③ 6.5초가 지나도 타일이 한 장도 안 그려졌으면(데모 키 한도 소진·타일 차단) 기본 지도로 넘긴다.
         *    회색 빈 상자를 남겨 두는 것보다 키 없이도 그려지는 OSM 이 낫다.
         *
         *    느린 회선에서 정상 구글맵을 OSM 으로 잘못 강등하지 않도록 세 가지를 함께 본다(v23.38 제미나이 검토):
         *    · 오프라인이면 판정하지 않는다 — 타일이 안 오는 게 당연하고 `MapOfflineNotice` 가 안내한다.
         *    · 탭이 백그라운드면 타일을 그리지 않으므로, 화면이 다시 보일 때까지 판정을 미룬다.
         *    · 판정은 '타일 요청 자체가 없었는지'(img 0장) 또는 '요청은 있었는데 한 장도 못 그렸는지'로 하고,
         *      시간을 6.5초로 넉넉히 준다.
         */
        const checkTiles = () => {
          if (!alive || !hostRef.current) return;
          const imgs = [...hostRef.current.querySelectorAll('img')];
          const painted = imgs.some((img) => img.naturalWidth > 0);
          if (!painted) {
            setFailed(true);
            onUnavailable();
          }
        };
        window.setTimeout(() => {
          if (!alive) return;
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            const once = () => {
              document.removeEventListener('visibilitychange', once);
              if (document.visibilityState === 'visible') window.setTimeout(checkTiles, 1500);
            };
            document.addEventListener('visibilitychange', once);
            return;
          }
          checkTiles();
        }, 6500);

        // POI(가게·명소) 클릭 → placeId 로 상세를 받아 장소명·주소까지 채운다.
        const placesApi = maps.places;
        map.addListener('click', (event: any) => {
          const lat = event.latLng?.lat?.() ?? 0;
          const lng = event.latLng?.lng?.() ?? 0;
          const placeId: string | undefined = event.placeId;
          if (placeId && placePickRef.current) {
            // 기본 정보창(인포윈도우)이 뜨지 않게 막는다.
            event.stop?.();
            if (!placesApi) {
              placePickRef.current({ lat, lng, placeId });
              return;
            }
            const service = new placesApi.PlacesService(map);
            service.getDetails(
              {
                placeId,
                fields: ['name', 'formatted_address', 'geometry', 'vicinity', 'formatted_phone_number'],
              },
              (place: any, status: string) => {
                if (status === 'OK' && place) {
                  const loc = place.geometry?.location;
                  placePickRef.current?.({
                    lat: loc ? loc.lat() : lat,
                    lng: loc ? loc.lng() : lng,
                    name: String(place.name ?? ''),
                    address: String(place.formatted_address ?? place.vicinity ?? ''),
                    placeId,
                  });
                } else {
                  // Places API 가 꺼져 있거나 한도 초과 → 좌표만 넘기고 주소는 역지오코딩 폴백에 맡긴다.
                  placePickRef.current?.({ lat, lng, placeId });
                }
              },
            );
            return;
          }
          pickRef.current?.(lat, lng);
        });

        const syncView = () => {
          const c = map.getCenter();
          const z = map.getZoom();
          if (!c) return;
          setView({ lat: c.lat(), lng: c.lng(), zoom: z });
          const applied = appliedViewRef.current;
          if (!applyingRef.current && applied) {
            const moved =
              Math.abs(applied.lat - c.lat()) > 1e-6 ||
              Math.abs(applied.lng - c.lng()) > 1e-6 ||
              Math.abs(applied.zoom - z) > 0.01;
            if (moved) userAdjustedRef.current = true;
          }
          moveRef.current?.(c.lat(), c.lng(), z);
        };
        map.addListener('idle', syncView);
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
      legRef.current.forEach((line) => line.setMap?.(null));
      legRef.current = [];
      mapRef.current = null;
      window.__moaplanGoogleMap = undefined;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * 드래그·줌 허용 여부를 지도에 반영한다.
   * 타임라인 동선 지도는 기본이 '이동 잠금'이고 「지도 조작」 버튼으로 푸는데,
   * 이 옵션을 최초 생성 때만 주면 버튼을 눌러도 스크롤·핀치가 잠긴 채로 남는다.
   * (Leaflet·Kakao 는 각각 enable/disable · setDraggable 로 이미 반영하고 있었음)
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setOptions({
      gestureHandling: canDrag ? 'greedy' : 'none',
      draggable: canDrag,
    });
  }, [canDrag, ready]);

  // 핀·동선 다시 그리기 (v23.177 — 선택·구간 강조 상태가 바뀌면 핀을 다시 그린다)
  const markerKey = JSON.stringify([
    markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.tone, m.offset]),
    selectedMarkerId ?? null,
    highlightMarkerIds ?? [],
  ]);
  const legKey = highlightLeg ? `${highlightLeg.from.lat},${highlightLeg.from.lng}>${highlightLeg.to.lat},${highlightLeg.to.lng}` : '';
  const routeKey = JSON.stringify(route.map((p) => [p.lat, p.lng]));
  const pickedKey = picked ? `${picked.lat.toFixed(5)},${picked.lng.toFixed(5)}` : '';

  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapRef.current;
    if (!maps || !map) return;
    markerRefs.current.forEach((m) => m.setMap?.(null));
    markerRefs.current = markers.map((marker) => {
      const text = labelOf(marker);
      // 구글맵은 마커 그림만 옮길 수 없어, 같은 값을 현재 배율의 위·경도로 환산해 위치를 조금 민다(v23.23).
      const [posLat, posLng] = marker.offset
        ? offsetCoord([marker.lat, marker.lng], marker.offset, view.zoom)
        : [marker.lat, marker.lng];
      const state = pinVisualState(marker.id, selectedMarkerId, highlightMarkerIds);
      const pin = new maps.Marker({
        map,
        position: { lat: posLat, lng: posLng },
        title: marker.title ?? marker.label,
        label: text ? { text, color: '#FFFFFF', fontSize: '11px', fontWeight: '700' } : undefined,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: state === 'selected' ? 16 : state === 'leg' ? 15 : 12,
          fillColor: TONE_COLOR[marker.tone ?? 'brand'] ?? TONE_COLOR.brand,
          fillOpacity: state === 'dimmed' ? 0.35 : 1,
          strokeColor: state === 'selected' ? '#1D6AE5' : '#FFFFFF',
          strokeWeight: state === 'selected' ? 3 : 2,
        },
        zIndex: state === 'selected' ? 1500 : typeof marker.index === 'number' ? 1000 - marker.index : 900,
      });
      const info =
        marker.title || marker.sub
          ? new maps.InfoWindow({
              content: `<div style="font-size:12px;line-height:1.4"><strong>${escapeHtml(
                marker.title ?? '',
              )}</strong>${marker.sub ? `<br/><span>${escapeHtml(marker.sub)}</span>` : ''}</div>`,
            })
          : null;
      /* v23.177 ① — 핀 탭이 장소 id 를 올려 RouteMap 의 선택·카드 보기로 이어진다. */
      pin.addListener('click', () => {
        markerClickRef.current?.(marker.id);
        info?.open({ map, anchor: pin });
        infoRef.current = info;
      });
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
    // 사용자가 확대·이동한 뒤에는 자동 전체보기로 줌을 되돌리지 않는다.
    const fitKey = `${markerKey}|${pickedKey}|${fit}`;
    if (fit === 'markers' && !userAdjustedRef.current && lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      const points = markers.map((m) => ({ lat: m.lat, lng: m.lng }));
      if (picked) points.push({ lat: picked.lat, lng: picked.lng });
      applyingRef.current = true;
      if (points.length >= 2) {
        const bounds = new maps.LatLngBounds();
        points.forEach((p) => bounds.extend(p));
        // 핀 머리(아래 기준 약 30px 위)가 잘리지 않게 위·아래 여백을 다르게 준다(v23.29).
        /* v23.177 ⑤ — 지도가 하단 탭바 뒤로 일부 가려 보이면 그만큼 아래 여백을 더해 맨 아래 핀이 탭바에 걸리지 않게. */
        const hiddenBottom = (() => {
          const r = hostRef.current?.getBoundingClientRect();
          if (!r) return 0;
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
          const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
          return r.top < navTop && r.bottom > navTop ? Math.min(120, Math.round(r.bottom - navTop)) : 0;
        })();
        map.fitBounds(bounds, { top: fitPaddingTop, right: 56, bottom: 52 + hiddenBottom, left: 28 });
      } else if (points.length === 1) {
        map.setCenter(points[0]);
        map.setZoom(15);
      }
      const c = map.getCenter();
      if (c) appliedViewRef.current = { lat: c.lat(), lng: c.lng(), zoom: map.getZoom() };
      window.setTimeout(() => {
        applyingRef.current = false;
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, pickedKey, ready, fit, resetTick, view.zoom]);

  // v23.177 ① — 구간 칩을 누르고 있는 동안 그 구간선을 굵게 덧그린다.
  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapRef.current;
    if (!maps || !map) return;
    legRef.current.forEach((line) => line.setMap?.(null));
    legRef.current = [];
    if (!highlightLeg) return;
    const path = [
      { lat: highlightLeg.from.lat, lng: highlightLeg.from.lng },
      { lat: highlightLeg.to.lat, lng: highlightLeg.to.lng },
    ];
    legRef.current = [
      new maps.Polyline({ map, path, strokeColor: '#FFFFFF', strokeOpacity: 0.95, strokeWeight: 10 }),
      new maps.Polyline({ map, path, strokeColor: '#1D6AE5', strokeOpacity: 1, strokeWeight: 5 }),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legKey, ready]);

  // v23.187 ① — 구간 강조에 들어가면 열린 핀 정보창을 닫는다(Leaflet 과 같은 규칙).
  useEffect(() => {
    if (!legKey) return;
    infoRef.current?.close?.();
    infoRef.current = null;
  }, [legKey]);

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

  // 외부에서 중심을 바꾸면 따라간다. 줌은 prop 이 실제로 바뀌었을 때만 적용한다.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const zoomChanged = zoom !== zoomPropRef.current;
    const current = map.getCenter();
    const sameCenter =
      !!current &&
      Math.abs(current.lat() - center.lat) < 1e-6 &&
      Math.abs(current.lng() - center.lng) < 1e-6;
    if (!zoomChanged) {
      if (fit === 'markers' && markers.length > 0) return;
      if (sameCenter) return;
    }
    const nextZoom = zoomChanged ? zoom : map.getZoom();
    zoomPropRef.current = zoom;
    applyingRef.current = true;
    map.setCenter({ lat: center.lat, lng: center.lng });
    if (zoomChanged) map.setZoom(nextZoom);
    appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom: nextZoom };
    window.setTimeout(() => {
      applyingRef.current = false;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom, ready, fit]);

  // Day 전환 같은 명시적 전환에서만 다시 전체 보기.
  useEffect(() => {
    userAdjustedRef.current = false;
    lastFitKey.current = '';
    setResetTick((tick) => tick + 1);
  }, [viewResetKey]);

  /**
   * 지도 높이를 드래그로 바꾸면 컨테이너 크기가 달라진다.
   * 구글맵은 스스로 다시 그리지 않으므로 resize 이벤트를 보내야 타일·핀이
   * 새 크기에 맞게 채워진다(현재 중심·줌은 그대로 유지된다).
   */
  useEffect(() => {
    const host = hostRef.current;
    const map = mapRef.current;
    if (!ready || !host || !map) return;
    let frame = 0;
    const resize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const g = (window as unknown as { google?: { maps?: { event?: { trigger?: (m: unknown, e: string) => void } } } })
          .google?.maps;
        // 크기가 바뀐 뒤에도 보던 중심·줌을 그대로 유지한다.
        const centerBefore = map.getCenter?.();
        const zoomBefore = map.getZoom?.();
        g?.event?.trigger?.(map, 'resize');
        applyingRef.current = true;
        if (centerBefore) map.setCenter(centerBefore);
        if (typeof zoomBefore === 'number') map.setZoom(zoomBefore);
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
      className={`relative isolate overflow-hidden rounded-xl ${!tilesOk && !failed ? 'mp-map-fallback' : 'bg-[#E8EEF4]'} ${className}`}
      style={{ height }}
      data-map-provider={failed ? 'google-failed' : 'google'}
      data-map-tiles={tilesOk ? 'ok' : 'loading'}
      data-map-zoom={view.zoom}
      data-map-center={`${view.lat.toFixed(5)},${view.lng.toFixed(5)}`}
      data-map-user-adjusted={userAdjustedRef.current ? '1' : '0'}
      aria-label={label}
    >
      <div ref={hostRef} className="absolute inset-0" />
      {!tilesOk && !failed && (
        /*
         * v23.93 ③ — 로딩 중인 구글맵 자리가 민회색 빈 상자로 남으면 '오류'처럼 읽혔다(외부 평가 Gemini: 05h 하단 지도).
         * 기본 지도(Leaflet)와 같은 도로 패턴 배경(mp-map-fallback) 위에,
         * 로딩 알약은 해외 자동 배지·지도 종류 탭(높이 32 + top 8 = 40px) 아래(46px) 가운데에 둔다 —
         * 05h 처럼 지도 윗부분만 보여도 읽히고, 어떤 MapView 사용처에서도 상단 컨트롤과 겹치지 않는다
         * (구글·기본 지도 동일 문구·모양 · v23.93 교차검증 반영).
         * v23.94 ④ — Haiku 5.5: 도로 패턴이 실제 지도처럼 보여 타일 없는 상태를 오인할 수 있다.
         * 로딩 중에는 반투명 흰 막(map-loading-veil)으로 패턴을 흐리게 깔고, 알약에 도는 표시(Loader2)를 붙여
         * '아직 불러오는 중'임을 바로 읽게 한다.
         */
        <>
          <div className="pointer-events-none absolute inset-0 z-[400] bg-white/55" data-testid="map-loading-veil" aria-hidden="true" />
          <div
            className="pointer-events-none absolute left-1/2 top-[46px] z-[500] inline-flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-0.5 text-center text-[10px] font-semibold text-ink-mute shadow-sm"
            data-testid="map-loading-notice"
          >
            {/* v23.96 교차검증 [하] — role=status 는 스피너·안내 문구에만 두고 버튼은 그 밖에 둔다(라이브 영역 안 버튼 중첩 제거). */}
            <span className="inline-flex items-center gap-1" role="status">
              <Loader2 size={10} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <span>{tr('지도 타일 불러오는 중…', 'Loading map tiles…')}</span>
            </span>
            {/*
             * v23.96 ③ — 구글맵 타일을 기다리는 동안 기다리지 않고 바로 OSM 기본 지도로 넘어가는 가벼운 보조 버튼.
             * 구글맵 데모 키 한도 소진·느린 회선에서 '스피너에 머무는' 체감을 줄인다(누르면 onUnavailable → MapView 가 기본 지도로 전환).
             * 누름 띠 after:-inset-y-[15px] — 보이는 15px 높이를 44px 이상 누름 영역으로 넓힌다(교차검증 [하]).
             */}
            <button
              type="button"
              onClick={() => {
                setFailed(true);
                onUnavailable();
              }}
              className="pointer-events-auto relative ml-0.5 inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#F1F7FF] px-2 py-[2px] text-[11px] font-bold leading-none text-brand-700 ring-1 ring-[#B9D2FF] after:absolute after:-inset-y-[15px] after:inset-x-0 after:content-[''] active:bg-brand-50"
              data-testid="map-loading-skip"
            >
              {tr('기본 지도로 바로 보기', 'Use basic map')}
            </button>
          </div>
        </>
      )}
      <MapOfflineNotice />
    </div>
  );
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;',
  );
}
