import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_MAX_ZOOM, TILE_SOURCES } from '../../lib/mapTiles';
import { spreadScreenOverlaps } from '../../lib/pinSpread';
import { useTranslate } from '../../lib/i18n';
import { pinVisualState, type PinVisualState } from '../../lib/mapSelection';

/**
 * 실제 도로·강·지명이 보이는 Leaflet 지도.
 * - 타일: OpenStreetMap(한글 지명) → OpenStreetMap France → Esri World Street 폴백 체인(모두 API 키 없음).
 *   `detectRetina: true`라 고해상도 폰에서는 한 단계 높은 확대 타일을 절반 크기로 그려 선·글자가 또렷하다.
 * - 타일을 다 못 불러오면 도로 패턴 폴백 배경 위에 핀·동선은 그대로 보인다.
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
  tone?: 'brand' | 'rose' | 'muted' | 'green' | 'memo';
  /**
   * 핀 그림만 이 픽셀만큼 옮긴다(오른쪽 +, 아래 +) — 같은 자리에 겹친 핀을 흩뿌릴 때 쓴다.
   * 좌표는 그대로라 팝업·동선은 원래 자리를 따른다(v23.23 `lib/pinSpread.ts`).
   */
  offset?: [number, number];
}


function esc(text: string): string {
  return text.replace(/[&<>"']/g, (ch) =>
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;',
  );
}

function pinHtml(marker: MapMarker, state: PinVisualState = 'normal'): string {
  const tone = marker.tone ?? 'brand';
  const inner =
    typeof marker.index === 'number'
      ? String(marker.index)
      : marker.label
        ? esc(marker.label.trim().slice(0, 2))
        : '';
  /* v23.177 ① — 선택·구간 강조·비선택 톤 낮춤은 세 어댑터가 같은 상태 이름을 쓴다. */
  return `<div class="mp-pin mp-pin--${tone} mp-pin--${state}" data-pin-state="${state}" data-pin-id="${esc(marker.id)}"><span>${inner}</span></div>`;
}

export interface MapPlacePick {
  lat: number;
  lng: number;
  /** POI(가게·명소) 클릭일 때만 채워진다. */
  name?: string;
  address?: string;
  placeId?: string;
}

export interface LeafletMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  route?: { lat: number; lng: number }[];
  picked?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  /**
   * 지도 위 POI(가게·명소)나 임의 지점을 골랐을 때.
   * Google 지도에서만 POI 정보(placeId·장소명·주소)가 함께 온다. Leaflet 은 onPick 으로 처리한다.
   */
  onPlacePick?: (pick: MapPlacePick) => void;
  /** 지도 중심이 바뀌었을 때(드래그·줌 후) 알림 — zoom 은 지도 제공자가 알려 주는 현재 배율 */
  onMove?: (lat: number, lng: number, zoom?: number) => void;
  /**
   * v23.132 ① — 지도 위 번호 핀을 눌렀을 때(팝업이 열리는 순간).
   * 일정 동선 지도(RouteMap)가 이 신호로 펼쳐 둔 '지도 안내'를 자동으로 접는다 —
   * 핀을 누른 사람은 지금 지도를 보고 있으므로 설명 UI가 그 위를 차지하지 않게.
   * v23.177 ① — 누른 핀의 장소 id 를 넘겨 타임라인 카드 선택으로 이어지게 한다(3어댑터 동일 시그니처).
   */
  onMarkerClick?: (id: string) => void;
  /** v23.177 ① — 선택한 핀 id(강조) — 나머지 핀은 톤을 낮춘다. */
  selectedMarkerId?: string | null;
  /** v23.177 ① — 구간 칩을 누르고 있는 동안 강조할 두 핀 id. */
  highlightMarkerIds?: string[];
  /** v23.177 ① — 같은 때 강조할 구간선(두 좌표). */
  highlightLeg?: { from: { lat: number; lng: number }; to: { lat: number; lng: number } } | null;
  interactive?: boolean;
  /** 드래그·핀치 줌 허용 여부. false면 페이지 스크롤이 지도에 갇히지 않는다. */
  draggable?: boolean;
  fit?: 'markers' | 'none';
  /**
   * 이 값이 바뀌면(예: Day 전환) 사용자가 잡아 둔 확대·이동을 풀고 다시 전체 보기로 맞춘다.
   * 값이 그대로면 사용자가 직접 축소·이동하기 전까지 지도의 줌과 중심을 건드리지 않는다.
   */
  viewResetKey?: string | number;
  height?: number;
  className?: string;
  label?: string;
  /**
   * 자동 전체보기(fit='markers')의 **위쪽** 여백(px).
   * 지도 위에 얹는 컨트롤(지도 종류 전환 탭·해외 안내 배지)이 있는 화면은 그만큼 더 준다 —
   * 40px 로 두면 1번 핀 머리가 스위처 pill 뒤로 들어가 눌리지 않았다(v23.46 ③).
   */
  fitPaddingTop?: number;
}

export function LeafletMap({
  center,
  zoom = 14,
  markers = [],
  route = [],
  picked = null,
  onPick,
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
  fitPaddingTop = 36,
  className = '',
  label,
}: LeafletMapProps) {
  const tr = useTranslate();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const lastFitKey = useRef('');
  const pickRef = useRef(onPick);
  const moveRef = useRef(onMove);
  const markerClickRef = useRef(onMarkerClick);
  markerClickRef.current = onMarkerClick;
  /** v23.177 ① — 핀 흔들기(spreadPinsByPixels)가 다시 그릴 때도 최신 선택·구간 강조를 적용한다. */
  const markerStateRef = useRef<{ selected: string | null; highlight: string[] }>({ selected: null, highlight: [] });
  const legLayerRef = useRef<L.LayerGroup | null>(null);
  /** 지도 생성 effect(1회) 안에서도 최신 언어의 tr 을 쓸 수 있게. */
  const trRef = useRef(tr);
  trRef.current = tr;
  /**
   * 줌 유지 장치.
   * - appliedViewRef: 우리가 프로그램으로 맞춘 마지막 뷰. 이 값과 지도의 현재 뷰가 다르면 '사용자가 직접 움직였다'로 본다.
   * - userAdjustedRef: 사용자가 한 번이라도 확대·이동했는지. true 인 동안에는 자동 전체보기(fitBounds)를 하지 않는다.
   * - applyingRef: 프로그램이 지도를 움직이는 중이라는 표시(그 사이의 moveend 는 사용자 조작이 아니다).
   */
  const appliedViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);
  const userAdjustedRef = useRef(false);
  const applyingRef = useRef(false);
  const zoomPropRef = useRef(zoom);
  const [resetTick, setResetTick] = useState(0);
  const [view, setView] = useState({ lat: center.lat, lng: center.lng, zoom });
  const [tiles, setTiles] = useState<'loading' | 'ok' | 'error'>('loading');
  const [ready, setReady] = useState(false);
  /** 오프라인이면 지도 타일 대신 안내를 띄운다(일정·바우처는 그대로 열람). */
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  /**
   * 겹친 핀 흔들기 — 화면 픽셀 기준.
   * 12m 규칙(`lib/pinSpread`)은 같은 건물만 묶는데, 축소된 동선 지도에서는 130m 떨어진 두 곳도
   * 16px 간격으로 포게져 번호가 가려진다(v23.39 실측: Day 1 핀 5·6). 전체보기·확대가 끝난 뒤
   * 핀 중심이 32px 보다 가까운 것을 환형으로 떨어뜨리고, 확대가 바뀌면 다시 계산한다.
   */
  /**
   * v23.42 ④ — 터치 상자가 36px 이므로 **중심 간격도 36px 이상**이어야 상자끼리 겹치지 않는다.
   * v23.41 실측에서 최소 간격 29.8~32.4px 로 이웃 핀 상자가 3.6px 겹쳤다(오터치 위험).
   * 38px(36 + 여유 2)로 두면 오프셋 정수 반올림(-1px)을 감안해도 겹침이 0 이 된다.
   */
  const SPREAD_MIN_GAP_PX = 38;
  interface PinEntry {
    marker: L.Marker;
    data: MapMarker;
    base: [number, number];
    applied: [number, number] | null;
  }
  const pinEntriesRef = useRef<PinEntry[]>([]);
  /** v23.179 ② — 열린 팝업. 핀 흔들기(spread)가 팝업을 연 뒤에 핀을 옮기면 자리 계산이 낡는다 → 흔들린 뒤 다시 자리를 잡는다. */
  const openPopupRef = useRef<L.Popup | null>(null);
  const avoidingRef = useRef(false);
  /** v23.179 ① — 지도 크기 변화 뒤 말풍선 재배치 rAF. 연속 resize 때 겹쳐 예약되지 않게 하나만 둔다(교차검증 반영). */
  const resizeAvoidRafRef = useRef<number | null>(null);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  pickRef.current = onPick;
  moveRef.current = onMove;

  /**
   * 화면 픽셀 기준 핀 흔들기(v23.39).
   * 12m 규칙(`lib/pinSpread`)으로는 잡히지 않는 '같은 동네 다른 장소'가 축소된 동선 지도에서
   * 번호를 가리는 문제 — 전체보기·확대가 끝난 뒤 실제 픽셀 거리로 다시 본다.
   * 같은 자리(26px 이내)에 붙은 핀을 원형으로 떨어뜨려, 번호와 터치 영역이 살아나게 한다.
   */
  const spreadPinsByPixels = () => {
    const map = mapRef.current;
    const entries = pinEntriesRef.current;
    if (!map || entries.length === 0) return;
    const zoomNow = map.getZoom();
    /*
     * v23.42 ④ — **12m 원형 흔들기(base)까지 더한 위치**로 계산한다.
     * 예전에는 지도 좌표만(base 없이) 넣어 간격을 풀었기 때문에, 같은 건물에 겹친 핀이
     * 원형 오프셋을 받은 뒤 최종 화면에서 다시 32px 로 좁아지는 경우가 있었다(실측: 성수동 3·6번 32.1px).
     */
    const base = entries.map((entry) => {
      const p = map.project(L.latLng(entry.data.lat, entry.data.lng), zoomNow);
      return { x: p.x + (entry.base?.[0] ?? 0), y: p.y + (entry.base?.[1] ?? 0) };
    });
    /* 12m 규칙으로 잡히지 않는 화면 픽셀 겹침은 `lib/pinSpread` 가 계산한다(단위 검사와 같은 함수). */
    const shifts = spreadScreenOverlaps(base.map((p) => ({ x: p.x, y: p.y })), SPREAD_MIN_GAP_PX);
    let changed = false;
    entries.forEach((entry, idx) => {
      const dx = entry.base[0] + shifts[idx][0];
      const dy = entry.base[1] + shifts[idx][1];
      if (entry.applied && entry.applied[0] === dx && entry.applied[1] === dy) return;
      changed = true;
      entry.applied = [dx, dy];
      entry.marker.setIcon(
        L.divIcon({
          className: 'mp-pin-wrap',
          html: pinHtml(entry.data, pinVisualState(entry.data.id, markerStateRef.current.selected, markerStateRef.current.highlight)),
          /* 상자 36px(터치) · 원 30px(보임) — 앵커는 상자 중심(v23.41) */
          iconSize: [36, 36],
          iconAnchor: [18 - dx, 18 - dy],
          popupAnchor: [-dx, -18 - dy],
        }),
      );
    });
    /* v23.179 ② — 팝업이 열린 뒤 선택·확대 변화로 핀이 흔들리면, 그 새 자리 기준으로 팝업 자리를 다시 잡는다.
       (v23.177 라이브 03-map-pin-selected-390: 2번 핀을 고른 뒤 흐린 3번 핀 자리가 바뀌어 말풍선이 3번 핀을 덮었다.) */
    const openPopup = openPopupRef.current;
    if (changed && openPopup && !avoidingRef.current && typeof openPopup.isOpen === 'function' && openPopup.isOpen()) {
      window.requestAnimationFrame(() => {
        /* 교차리뷰 반영 — 그 사이 지도가 사라졌거나(언마운트) 팝업이 닫혔으면 건드리지 않는다. */
        if (mapRef.current !== map || !map.getContainer()?.isConnected) return;
        if (!avoidingRef.current && openPopup.isOpen()) safeAvoidPopup(openPopup);
      });
    }
  };
  const canDrag = draggable ?? interactive;

  /**
   * v23.138 ① — 핀 팝업 자동 자리(겹침 완화).
   * 03c 성수 샘플처럼 핀 1·2·3 이 세로로 붙어 있으면 기본(핀 위) 말풍선이 위쪽 핀(3번)을 덮었다(Gemini 1순위).
   * 팝업을 여는 순간 다른 핀 상자와의 겹침을 재고 ① 기본 위 자리 → ② 핀 아래 자리 → ③ 위에서 좌/우로 비킨 자리
   * 순으로 **겹침 0 + 지도 안**인 첫 자리를 고른다(모두 안 되면 겹침이 가장 적은 자리).
   * 아래 자리는 꼬리 방향을 CSS(.mp-popup-below)로 뒤집는다. 고른 자리는 data-mp-popup-pos 로 남긴다.
   */
  const POPUP_BASE_OFFSET_X = 0;
  const POPUP_BASE_OFFSET_Y = -4;
  /* v23.179 ① — 핀 상자 ±20px = 보이는 핀 원(지름 30px · 반지름 15px) + 최소 여유 5px.
     v23.179 까지는 ±17px 에 2px 관용을 둬서, 핀 원 아래끝과 말풍선 윗선이 1px 만 떨어진 라이브 화면도
     '겹침 0' 으로 통과했다(3자 공통 잔여 지적). 이제 여유를 상자에 넣고 관용 0 으로 잰다. */
  const POPUP_PIN_HALF = 20;
  /* v23.179 ① — 말풍선이 덮으면 안 되는 다른 자리: 'N번 장소 카드 보기' 알약(map-selected-actions)과
     지도 하단 여백 띠. v23.179 에서 여유를 ±22px 로 넓혔다가 'below' 자리로 가며 이 둘과 겹쳐 되돌린
     일이 있어(라이브 실측), 이제 처음부터 장애물로 세고 고른다. */
  const POPUP_CLEAR = 4;
  const MAP_BOTTOM_MARGIN = 6;
  /* 위 자리 좌우 비킴 한도 — v23.179: 44 → 말풍선 폭에 맞춰 넓힌다(최소 64 · 폭 절반−22px · 상한 120).
     꼬리(40px)는 핀 x 를 향하도록 따로 옮겨 두므로(apply 안) 많이 비켜도 설명이 엉뚞한 곳을 가리키지 않는다.
     아래 자리 비킴은 꼬리 반전(rotate 180)이라 지금처럼 ±44px 그대로. */
  const MAX_NUDGE = 64;
  const MAX_NUDGE_CAP = 120;
  const MAX_NUDGE_BELOW = 44;
  /* 위 자리 윗선이 위쪽 핀에 닿을 때 꼬리 여유(4px) 안에서 핀 쪽으로 내려 앉히는 최대 이동. */
  const MAX_ABOVE_SLIDE = 6;
  const avoidPopupOverlap = (popup: L.Popup) => {
    const map = mapRef.current;
    const el = popup.getElement() as HTMLElement | undefined;
    const source = (popup as unknown as { _source?: L.Marker })._source;
    const wrapper = el?.querySelector('.leaflet-popup-content-wrapper') as HTMLElement | null | undefined;
    if (!map || !el || !wrapper || !source) return;
    const mapRect = map.getContainer().getBoundingClientRect();
    const entries = pinEntriesRef.current;
    const srcEntry = entries.find((entry) => entry.marker === source);
    const srcPoint = map.latLngToContainerPoint(source.getLatLng());
    const srcShift = srcEntry?.applied ?? srcEntry?.base ?? [0, 0];
    const srcY = mapRect.top + srcPoint.y + srcShift[1];
    const boxes = entries
      .filter((entry) => entry.marker !== source)
      .map((entry) => {
        const p = map.latLngToContainerPoint(entry.marker.getLatLng());
        const d = entry.applied ?? entry.base ?? [0, 0];
        const cx = mapRect.left + p.x + d[0];
        const cy = mapRect.top + p.y + d[1];
        return { l: cx - POPUP_PIN_HALF, r: cx + POPUP_PIN_HALF, t: cy - POPUP_PIN_HALF, b: cy + POPUP_PIN_HALF };
      });
    /* v23.179 ① — 다른 핀(±20px 상자)에 더해, 지도 안에 떠 있는 선택 알약과 지도 하단 여백 띠도 장애물로 센다. */
    const pinBoxes = boxes;
    const obstacles: { l: number; r: number; t: number; b: number }[] = [...pinBoxes];
    const actionsEl = document.querySelector('[data-testid="map-selected-actions"]') as HTMLElement | null;
    const actionsRect = actionsEl?.getBoundingClientRect();
    if (
      actionsRect &&
      actionsRect.width > 0 &&
      actionsRect.height > 0 &&
      actionsRect.right > mapRect.left &&
      actionsRect.left < mapRect.right &&
      actionsRect.bottom > mapRect.top &&
      actionsRect.top < mapRect.bottom
    ) {
      obstacles.push({
        l: actionsRect.left - POPUP_CLEAR,
        r: actionsRect.right + POPUP_CLEAR,
        t: actionsRect.top - POPUP_CLEAR,
        b: actionsRect.bottom + POPUP_CLEAR,
      });
    }
    obstacles.push({ l: mapRect.left, r: mapRect.right, t: mapRect.bottom - MAP_BOTTOM_MARGIN, b: mapRect.bottom + 1 });
    const hits = (r: DOMRect, b: { l: number; r: number; t: number; b: number }) =>
      r.right > b.l && r.left < b.r && r.bottom > b.t && r.top < b.b;
    const overlapCount = (r: DOMRect) => obstacles.reduce((n, b) => n + (hits(r, b) ? 1 : 0), 0);
    const apply = (dx: number, dy: number, below: boolean) => {
      el.classList.toggle('mp-popup-below', below);
      popup.options.offset = L.point(POPUP_BASE_OFFSET_X + dx, POPUP_BASE_OFFSET_Y + dy);
      (popup as unknown as { _updatePosition: () => void })._updatePosition();
      const applied = wrapper.getBoundingClientRect();
      /* v23.179 ① — 좌우로 비킨 말풍선도 꼬리는 핀을 향하게: 꼬리 상자 중심을 핀의 화면 x 로 옮긴다.
         비기지 않았을 때는 꼬리가 이미 말풍선 가운데(= 핀 x)라 그대로다. */
      const tipEl = el.querySelector('.leaflet-popup-tip-container') as HTMLElement | null;
      if (tipEl) {
        const pinX = mapRect.left + srcPoint.x + srcShift[0];
        const off = Math.max(16, Math.min(applied.width - 16, Math.round(pinX - applied.left)));
        tipEl.style.left = `${off}px`;
      }
      return applied;
    };
    /* v23.179 ② — 아래에서 panBy 가 부르는 moveend→spread 가 다시 이 함수를 부르지 않게 하는 재진입 가드(safeAvoidPopup). */
    const base = apply(0, 0, false);
    /* 꼬리(20px 상자) 끝이 핀 상자 아래 4px 에 닿도록: 말풍선 위 끝 = 핀 중심 + 20 + 4 + 20 */
    const belowDy = Math.round(srcY + POPUP_PIN_HALF + 4 + 20 - base.top);
    const belowBase = { left: base.left, right: base.right, top: base.top + belowDy, bottom: base.bottom + belowDy } as DOMRect;
    type Cand = { pos: string; dx: number; dy: number; below: boolean };
    const candidates: Cand[] = [{ pos: 'above', dx: 0, dy: 0, below: false }];
    /* v23.179 ① — 위 자리 윗선이 위쪽 핀 상자에 닿으면, 꼬리 여유 안에서 말풍선을 핀 쪽으로 내려 앉힌 후보.
       라이브 예시(3핀 세로)에서 흐린 3번 핀 아래끝과 말풍선 윗선 사이를 1px → 5px 로 벌린다. */
    let slide = 0;
    for (const b of pinBoxes) {
      if (hits(base, b)) slide = Math.max(slide, Math.ceil(b.b - base.top));
    }
    if (slide > 0 && slide <= MAX_ABOVE_SLIDE) candidates.push({ pos: 'above', dx: 0, dy: slide, below: false });
    candidates.push({ pos: 'below', dx: 0, dy: belowDy, below: true });
    /* 꼬리가 핀을 향할 수 있는 선(최소 ±64px · 말풍선 폭 절반−22px · 상한 ±120px) 안에서 좌/우로 비켜 본다.
       v23.179 ①: 위 자리 비짐을 넓혔다(아래 자리는 ±44px 그대로). */
    const maxAboveNudge = Math.min(MAX_NUDGE_CAP, Math.max(MAX_NUDGE, Math.round(base.width / 2) - 22));
    pinBoxes.forEach((b) => {
      if (hits(base, b)) {
        const left = Math.round(b.l - POPUP_CLEAR - base.right);
        const right = Math.round(b.r + POPUP_CLEAR - base.left);
        if (Math.abs(left) <= maxAboveNudge) candidates.push({ pos: 'above-left', dx: left, dy: 0, below: false });
        if (Math.abs(right) <= maxAboveNudge) candidates.push({ pos: 'above-right', dx: right, dy: 0, below: false });
      }
      if (hits(belowBase, b)) {
        const left = Math.round(b.l - POPUP_CLEAR - belowBase.right);
        const right = Math.round(b.r + POPUP_CLEAR - belowBase.left);
        if (Math.abs(left) <= MAX_NUDGE_BELOW) candidates.push({ pos: 'below-left', dx: left, dy: belowDy, below: true });
        if (Math.abs(right) <= MAX_NUDGE_BELOW) candidates.push({ pos: 'below-right', dx: right, dy: belowDy, below: true });
      }
    });
    let best: (Cand & { count: number }) | null = null;
    for (const cand of candidates) {
      const count = overlapCount(apply(cand.dx, cand.dy, cand.below));
      if (!best || count < best.count) best = { ...cand, count };
      if (count === 0) break;
    }
    if (!best) return;
    apply(best.dx, best.dy, best.below);
    el.setAttribute('data-mp-popup-pos', best.pos);
    el.setAttribute('data-mp-popup-overlap', String(best.count));
    /* 지도 밖으로 나간 부분만큼만 지도를 밀어 보인다 — 핀·팝업이 함께 움직여 겹침 결과는 그대로다(애니메이션 없음). */
    const rect = wrapper.getBoundingClientRect();
    let panX = 0;
    let panY = 0;
    if (rect.right > mapRect.right - 4) panX = rect.right - (mapRect.right - 4);
    if (rect.left - panX < mapRect.left + 4) panX = rect.left - (mapRect.left + 4);
    if (rect.bottom > mapRect.bottom - 2) panY = rect.bottom - (mapRect.bottom - 2);
    if (rect.top - panY < mapRect.top + 2) panY = rect.top - (mapRect.top + 2);
    /* v23.138 ① — 말풍선이 지도 확대/축소 버튼(z 800) 밑에 들어가 닫기 버튼을 가리지 않게,
       버튼과 겹치면 말풍선이 버튼 왼쪽(또는 위)으로 빠질 만큼 같은 팬에 더한다(popupopen 당 panBy 한 번 —
       교차검증 [중]: 두 번 부르면 moveend·핀 흔들기가 두 번 돈다). 교차검증 [중] 반영. */
    const zoomCtrl = map.getContainer().querySelector('.leaflet-control-zoom') as HTMLElement | null;
    const cr = zoomCtrl?.getBoundingClientRect();
    if (cr) {
      const fit = { left: rect.left - panX, right: rect.right - panX, top: rect.top - panY, bottom: rect.bottom - panY };
      if (fit.right > cr.left - 4 && fit.left < cr.right + 4 && fit.bottom > cr.top - 4 && fit.top < cr.bottom + 4) {
        const fixX = Math.round(fit.right - (cr.left - 4));
        const fixY = Math.round(fit.bottom - (cr.top - 4));
        if (fit.left - fixX >= mapRect.left + 4) panX += fixX;
        else if (fit.top - fixY >= mapRect.top + 4) panY += fixY;
      }
    }
    /* v23.139 ① — 지도 하단 저작권 바(Leaflet | © OpenStreetMap contributors) 회피:
       확대/축소 버튼 회피까지 끝난 **최종 팬**(rect−pan) 기준으로 말풍선이 저작권 바와 가로로
       겹치고 하단이 바 위 4px 보다 아래면, 위 경계를 해치지 않는 만큼만 같은 팬에 더한다
       (panBy 한 번 유지 — 교차검증 [중]: 뒤에서 panX 가 바뀔 수 있어 최종 값으로 판정한다).
       바는 오른쪽 아래에만 있으므로 가로로 겹칠 때만 반영한다. */
    const attrEl = map.getContainer().querySelector('.leaflet-control-attribution') as HTMLElement | null;
    const attrRect = attrEl?.getBoundingClientRect();
    let bottomInset = 0;
    if (attrRect && attrRect.height > 0) {
      const fit = { left: rect.left - panX, right: rect.right - panX, top: rect.top - panY, bottom: rect.bottom - panY };
      if (fit.right > attrRect.left - 4 && fit.left < attrRect.right + 4) {
        bottomInset = Math.max(0, Math.round(mapRect.bottom - 2 - (attrRect.top - 4)));
        if (fit.bottom > attrRect.top - 4) {
          const fixY = Math.round(fit.bottom - (attrRect.top - 4));
          if (fit.top - fixY >= mapRect.top + 2) panY += fixY;
        }
      }
    }
    /* 실측용: 저작권 바 때문에 하단 경계를 얼마나 올렸는지(0 = 바와 가로로 안 겹침). */
    el.setAttribute('data-mp-popup-bottom-inset', String(bottomInset));
    /* 양수 panX·panY 는 지도 내용을 왼쪽·위로 민다(Leaflet panBy 규약) — 핀·팝업이 함께 움직여 겹침 결과는 그대로다. */
    if (panX || panY) map.panBy([panX, panY], { animate: false });
  };
  const safeAvoidPopup = (popup: L.Popup) => {
    if (avoidingRef.current) return;
    avoidingRef.current = true;
    try {
      avoidPopupOverlap(popup);
    } finally {
      avoidingRef.current = false;
    }
  };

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

    /**
     * 타일 소스 하나를 만든다.
     * detectRetina 는 Leaflet 내부에서 `maxZoom` 을 1 줄이고 타일 주소의 z 를 1 올린다(zoomOffset).
     * 그래서 maxNativeZoom 을 MAP_MAX_ZOOM(19) 그대로 두면 레티나 폰에서 화면 확대 19일 때
     * OSM 에 없는 z=20 을 요청해 404 → 엉뚱하게 Esri 로 폴백한다. 레티나 소스는 18 로 맞춘다.
     */
    const makeLayer = (source: (typeof TILE_SOURCES)[number]) =>
      L.tileLayer(source.url, {
        ...(source.subdomains ? { subdomains: source.subdomains } : {}),
        maxZoom: source.retina ? MAP_MAX_ZOOM + 1 : MAP_MAX_ZOOM,
        maxNativeZoom: source.retina ? MAP_MAX_ZOOM - 1 : MAP_MAX_ZOOM,
        attribution: source.attribution,
        crossOrigin: true,
        detectRetina: source.retina,
        updateWhenIdle: false,
        keepBuffer: 4,
      });

    // 타일 서버가 막히면 다음 소스로 넘어간다(OSM → OSM France → Esri).
    let sourceIndex = 0;
    let errorCount = 0;
    let active: L.TileLayer | null = null;
    const attach = (index: number) => {
      if (active) active.remove();
      const source = TILE_SOURCES[index];
      if (!source) return;
      sourceIndex = index;
      errorCount = 0;
      const layer = makeLayer(source);
      layer.on('tileload', () => {
        errorCount = 0;
        setTiles('ok');
      });
      layer.on('tileerror', () => {
        // 지하철·터널처럼 잠깐 끊긴 것뿐이면 폴백하지 않는다(연결이 돌아오면 같은 소스가 채운다).
        if (!navigator.onLine) return;
        errorCount += 1;
        if (errorCount >= 4 && sourceIndex < TILE_SOURCES.length - 1) attach(sourceIndex + 1);
        else setTiles((prev) => (prev === 'ok' ? prev : 'error'));
      });
      layer.addTo(map);
      active = layer;
      tileLayerRef.current = layer;
    };
    attach(0);

    // 통신이 돌아오면 1순위(한글 지명 OSM)로 되돌린다.
    const backOnline = () => {
      if (sourceIndex > 0) attach(0);
    };
    window.addEventListener('online', backOnline);

    markerLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    legLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      pickRef.current?.(event.latlng.lat, event.latlng.lng);
    });
    /**
     * 사용자 조작 여부 판별 + 화면 표시용 뷰 상태 갱신.
     * 프로그램(setView·fitBounds)으로 움직인 결과는 appliedViewRef 와 같으므로 사용자 조작으로 치지 않는다.
     */
    const syncView = () => {
      const c = map.getCenter();
      const z = map.getZoom();
      setView({ lat: c.lat, lng: c.lng, zoom: z });
      const applied = appliedViewRef.current;
      if (!applyingRef.current && applied) {
        const moved =
          Math.abs(applied.lat - c.lat) > 1e-6 ||
          Math.abs(applied.lng - c.lng) > 1e-6 ||
          Math.abs(applied.zoom - z) > 0.01;
        if (moved) userAdjustedRef.current = true;
      }
      moveRef.current?.(c.lat, c.lng, z);
    };
    map.on('moveend', syncView);
    map.on('zoomend', syncView);
    /* v23.138 ① — 팝업이 열리면 다른 핀을 가리지 않는 자리로 자동 배치하고, 닫기 버튼 라벨을 언어에 맞춘다. */
    map.on('popupopen', (event: L.PopupEvent) => {
      const popup = event.popup;
      openPopupRef.current = popup;
      const closeBtn = popup.getElement()?.querySelector('.mp-popup-close') as HTMLElement | null;
      if (closeBtn) {
        const label = trRef.current('장소 정보 닫기', 'Close place info');
        closeBtn.setAttribute('aria-label', label);
        closeBtn.setAttribute('title', label);
        /* 교차검증 [중] 반영 — 같은 팝업 DOM 을 다시 열 때 click 리스너가 누적되지 않게 한 번만 붙인다. */
        if (closeBtn.dataset.mpCloseBound !== '1') {
          closeBtn.dataset.mpCloseBound = '1';
          closeBtn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            popup.close();
          });
        }
      }
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => safeAvoidPopup(popup));
      });
    });
    map.on('popupclose', (event: L.PopupEvent) => {
      if (openPopupRef.current === event.popup) openPopupRef.current = null;
    });

    appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom };
    zoomPropRef.current = zoom;
    setView({ lat: center.lat, lng: center.lng, zoom });
    mapRef.current = map;
    setReady(true);

    const invalidate = () => {
      map.invalidateSize({ animate: false });
      /* v23.179 ① — 폭이 바뀌면(390↔360) 핀·말풍선이 함께 밀려 말풍선이 지도 밖으로 나갈 수 있다(360 실측 l=6 < 지도 17).
         열린 말풍선이 있으면 새 지도 크기 기준으로 자리를 다시 잡는다(팝업이 없으면 아무 비용도 없음). */
      const popup = openPopupRef.current;
      const size = map.getSize();
      if (size.x > 0 && size.y > 0 && popup && !avoidingRef.current && typeof popup.isOpen === 'function' && popup.isOpen()) {
        if (resizeAvoidRafRef.current != null) window.cancelAnimationFrame(resizeAvoidRafRef.current);
        resizeAvoidRafRef.current = window.requestAnimationFrame(() => {
          resizeAvoidRafRef.current = null;
          if (mapRef.current !== map || !map.getContainer()?.isConnected) return;
          if (!avoidingRef.current && popup.isOpen()) safeAvoidPopup(popup);
        });
      }
    };
    const timer = window.setTimeout(invalidate, 120);
    const observer = new ResizeObserver(invalidate);
    observer.observe(host);
    window.addEventListener('resize', invalidate);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', invalidate);
      window.removeEventListener('online', backOnline);
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      routeLayerRef.current = null;
      legLayerRef.current = null;
      tileLayerRef.current = null;
    };
    // center/zoom 은 최초 1회만 사용한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 핀·동선 다시 그리기 — v23.177: 선택·구간 강조는 레이어를 다시 그리지 않고 핀 DOM 만 바꿔
  // 핀 클릭으로 열린 말풍선(팝업)이 사라지지 않게 한다(markerKey 에 선택 상태를 넣으면 clearLayers 가 팝업을 닫는다).
  const markerKey = JSON.stringify(markers.map((m) => [m.id, m.lat, m.lng, m.index, m.label, m.title, m.sub, m.tone, m.offset]));
  const highlightKey = (highlightMarkerIds ?? []).join(',');
  markerStateRef.current = { selected: selectedMarkerId, highlight: highlightMarkerIds ?? [] };
  const legKey = highlightLeg ? `${highlightLeg.from.lat},${highlightLeg.from.lng}>${highlightLeg.to.lat},${highlightLeg.to.lng}` : '';
  const routeKey = JSON.stringify(route.map((p) => [p.lat, p.lng]));
  const pickedKey = picked ? `${picked.lat.toFixed(5)},${picked.lng.toFixed(5)}` : '';

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    pinEntriesRef.current = [];
    markers.forEach((marker) => {
      // 겹친 핀은 아이콘 앵커를 그만큼 밀어 서로 가리지 않게 한다(v23.23).
      const [dx, dy] = marker.offset ?? [0, 0];
      const state = pinVisualState(marker.id, markerStateRef.current.selected, markerStateRef.current.highlight);
      const icon = L.divIcon({
        className: 'mp-pin-wrap',
        html: pinHtml(marker, state),
        /* 상자 36px(터치) · 원 30px(보임) — 앵커는 상자 중심(v23.41) */
        iconSize: [36, 36],
        iconAnchor: [18 - dx, 18 - dy],
        popupAnchor: [-dx, -18 - dy],
      });
      const m = L.marker([marker.lat, marker.lng], { icon, title: marker.title ?? marker.label, zIndexOffset: state === 'selected' ? 400 : 0 });
      /* v23.132 ① — 핀 탭 신호(기본 동작인 팝업 열기는 그대로). v23.177 — 장소 id 를 넘긴다. */
      m.on('click', () => markerClickRef.current?.(marker.id));
      pinEntriesRef.current.push({ marker: m, data: marker, base: marker.offset ?? [0, 0], applied: marker.offset ? [0, 0] : null });
      if (marker.title || marker.sub) {
        m.bindPopup(
          /* v23.138 ① — 닫기 편의성: 말풍선 오른쪽 위에 28px × 버튼(mp-popup-close)을 직접 그린다
             (Leaflet 기본 닫기 버튼은 모양·라벨을 통제하기 어려워 쓰지 않는다).
             v23.180 ② — 제목 앞에 핀과 같은 번호 배지(mp-popup-num)를 두어, 어느 번호 핀의 말풍선인지 한눈에 잇는다. */
          `<div class="mp-popup"><button type="button" class="mp-popup-close" aria-label=""><span aria-hidden="true">×</span></button><div class="mp-popup-head">${
            typeof marker.index === 'number' ? `<span class="mp-popup-num" aria-hidden="true">${marker.index}</span>` : ''
          }<strong>${esc(marker.title ?? '')}</strong></div>${
            marker.sub ? `<span>${esc(marker.sub)}</span>` : ''
          }</div>`,
          { closeButton: false, offset: [0, -4], autoPan: false },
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

    // 자동 전체보기는 '사용자가 지도를 직접 만지기 전'에만 한다. 확대해 둔 줌을 핀/리렌더가 풀지 않게.
    const fitKey = `${markerKey}|${pickedKey}|${fit}`;
    if (fit === 'markers' && !userAdjustedRef.current && lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      const points = [...markers.map((m) => [m.lat, m.lng] as [number, number])];
      if (picked) points.push([picked.lat, picked.lng]);
      applyingRef.current = true;
      if (points.length >= 2) {
        const bounds = L.latLngBounds(points);
        /* v23.177 ⑤ — 지도가 하단 탭바 뒤로 일부 가려 보일 때(05h 랜드마크 직후 등) 맨 아래 핀이 탭바에 걸렸다.
           가려진 높이만큼 아래 여백을 더해 핀을 탭바 위로 올린다(지도 전체가 화면 밖이면 적용하지 않는다). */
        const hiddenBottom = (() => {
          const r = map.getContainer().getBoundingClientRect();
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
          const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
          return r.top < navTop && r.bottom > navTop ? Math.min(120, Math.round(r.bottom - navTop)) : 0;
        })();
        // 픽셀 여백으로 맞춘다 — 비율(0.18)만 주면 지도가 낮을 때(226px) 1번 핀 머리가 위/아래에서 잘렸다(v23.29).
        // 핀은 아래 중심이 기준이라 위로 약 30px 솟는다 → 위 36px, 아래 48px, 좌우 28px.
        map.fitBounds(bounds, {
          maxZoom: 16,
          animate: false,
          paddingTopLeft: [28, fitPaddingTop],
          /* v23.46 ③ — 오른쪽 +/− 확대 버튼(폭 44px)이 지도 위에 떠 있어, 핀을 오른쪽 56px 안으로 들인다.
             그러지 않으면 아래쪽 핀(특히 1번)이 확대 버튼 뒤로 들어가 눌리지 않는다(라이브 390×844 실측). */
          paddingBottomRight: [56, 48 + hiddenBottom],
        });
      } else if (points.length === 1) {
        /* v23.177 ⑤ — 한 곳만 있을 때도 지도가 탭바 뒤로 가려 있으면 그만큼 위로 치워 핀이 탭바에 걸리지 않게 한다. */
        const singleHidden = (() => {
          const r = map.getContainer().getBoundingClientRect();
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
          const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
          return r.top < navTop && r.bottom > navTop ? Math.min(120, Math.round(r.bottom - navTop)) : 0;
        })();
        if (singleHidden > 0) {
          map.fitBounds(L.latLngBounds([points[0], points[0]]), {
            maxZoom: 15,
            animate: false,
            paddingTopLeft: [28, fitPaddingTop],
            paddingBottomRight: [56, 48 + singleHidden],
          });
        } else {
          map.setView(points[0], 15, { animate: false });
        }
      }
      const c = map.getCenter();
      appliedViewRef.current = { lat: c.lat, lng: c.lng, zoom: map.getZoom() };
      window.setTimeout(() => {
        applyingRef.current = false;
      }, 0);
    }
    spreadPinsByPixels();
    // 꺼내 쓴 값만 의존성으로 쓴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey, pickedKey, fit, resetTick]);

  // v23.177 ① — 선택 핀 강조·비선택 톤 낮춤·구간 두 핀 강조를 기존 핀 DOM 에 바로 반영한다(팝업 유지).
  useEffect(() => {
    pinEntriesRef.current.forEach((entry) => {
      const state = pinVisualState(entry.data.id, selectedMarkerId, highlightMarkerIds);
      const pinEl = entry.marker.getElement()?.querySelector('.mp-pin') as HTMLElement | null;
      if (pinEl) {
        const tone = entry.data.tone ?? 'brand';
        pinEl.className = `mp-pin mp-pin--${tone} mp-pin--${state}`;
        pinEl.setAttribute('data-pin-state', state);
      }
      entry.marker.setZIndexOffset(state === 'selected' ? 400 : 0);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMarkerId, highlightKey, markerKey]);

  // v23.177 ① — 구간 칩을 누르고 있는 동안 그 구간선을 굵게 덧그린다(기본 동선은 그대로).
  useEffect(() => {
    const map = mapRef.current;
    const layer = legLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!highlightLeg) return;
    const latlngs = [
      [highlightLeg.from.lat, highlightLeg.from.lng] as [number, number],
      [highlightLeg.to.lat, highlightLeg.to.lng] as [number, number],
    ];
    L.polyline(latlngs, { color: '#FFFFFF', weight: 10, opacity: 0.95, lineCap: 'round' }).addTo(layer);
    L.polyline(latlngs, { color: '#1D6AE5', weight: 5, opacity: 1, lineCap: 'round' }).addTo(layer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legKey, ready]);

  // 확대·이동이 끝나면 핀 간격을 다시 본다(축소하면 새로 겹치고, 확대하면 흔들었던 핀을 되돌린다).
  useEffect(() => {
    if (!ready) return;
    spreadPinsByPixels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.zoom, view.lat, view.lng, ready]);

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

  /**
   * 외부에서 중심을 바꾸면(예: 검색 결과 선택·가운데 선택) 그쪽으로 이동한다.
   * 단, **줌은 prop 이 실제로 바뀌었을 때만** 적용한다. 지도가 onMove 로 알려온 중심을 그대로 되돌려
   * setView(고정 zoom)를 부르면 사용자가 확대해 둔 배율이 원복되기 때문이다.
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const zoomChanged = zoom !== zoomPropRef.current;
    const current = map.getCenter();
    const sameCenter =
      Math.abs(current.lat - center.lat) < 1e-6 && Math.abs(current.lng - center.lng) < 1e-6;
    if (!zoomChanged) {
      if (fit === 'markers' && markers.length > 0) return;
      if (sameCenter) return;
    }
    const nextZoom = zoomChanged ? zoom : map.getZoom();
    zoomPropRef.current = zoom;
    applyingRef.current = true;
    map.setView([center.lat, center.lng], nextZoom, { animate: false });
    appliedViewRef.current = { lat: center.lat, lng: center.lng, zoom: nextZoom };
    window.setTimeout(() => {
      applyingRef.current = false;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom, ready, fit]);

  // Day 전환처럼 '명시적 전환'에서만 다시 전체 보기로 맞춘다.
  useEffect(() => {
    userAdjustedRef.current = false;
    lastFitKey.current = '';
    setResetTick((tick) => tick + 1);
  }, [viewResetKey]);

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
      data-map-provider="basic"
      data-map-tiles={tiles}
      data-map-zoom={view.zoom}
      data-map-center={`${view.lat.toFixed(5)},${view.lng.toFixed(5)}`}
      data-map-user-adjusted={userAdjustedRef.current ? '1' : '0'}
      aria-label={label ?? tr('지도', 'Map')}
    >
      <div className="mp-map-fallback absolute inset-0" aria-hidden="true" />
      {/* v23.94 ④ — 타일이 아직/못 오는 동안 도로 패턴을 흐리게 덮어 '실제 지도'로 오인하지 않게 한다(핀·동선보다 아래). */}
      {online && tiles !== 'ok' && (
        <div className="pointer-events-none absolute inset-0 bg-white/55" data-testid="map-loading-veil" aria-hidden="true" />
      )}
      <div ref={hostRef} className="mp-leaflet absolute inset-0 z-[1]" />      {!online && (
        <div
          className="pointer-events-none absolute inset-x-2 top-2 z-[500] rounded-lg bg-ink/90 px-2 py-1.5 text-center text-[10px] font-semibold leading-snug text-white shadow-sm"
          data-testid="map-offline-notice"
        >
          {tr(
            '오프라인 상태예요 · 지도 타일은 연결되면 표시되고, 일정·바우처는 그대로 볼 수 있어요.',
            'You are offline. Map tiles return with connection; your plan and vouchers still work.',
          )}
        </div>
      )}
      {online && tiles !== 'ok' && (
        /*
         * v23.89 ② — 타일 로딩 안내를 지도 위쪽 전체 폭 띠에서 가운데 알약으로 옮겼다.
         * v23.93 ③ — 위치를 상단 배지·지도 종류 탭(높이 32 + top 8 = 40px) 아래(46px) 가운데로 올려,
         * 05h 처럼 지도 윗부분만 화면에 보여도 '불러오는 중'이 읽히게 한다(구글맵 로딩 알약과 같은 위치·문구·모양).
         * v23.93 교차검증 — 38px 은 미니 지도·맵 피커의 상단 탭(40px)과 2px 겹칠 수 있어 46px 로 내렸다.
         * v23.89 교차검증 반영 — 긴 실패 문구('핀·동선은 그대로예요 · …')는 360px 에서 줄바꿈되게
         * nowrap·알약 모양은 짧은 '불러오는 중' 일 때만 적용한다. */
        <div className={`pointer-events-none absolute left-1/2 top-[46px] z-[500] inline-flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1 text-center text-[10px] font-semibold text-ink-mute shadow-sm ${tiles === 'loading' ? 'whitespace-nowrap rounded-full px-2.5 py-0.5' : 'rounded-xl px-2 py-1'} bg-white/95`} data-testid="map-loading-notice" role="status">
          {tiles === 'loading' && <Loader2 size={10} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {tiles === 'loading'
            ? tr('지도 타일 불러오는 중…', 'Loading map tiles…')
            : tr('핀·동선은 그대로예요 · 지도 배경은 연결되면 채워져요', 'Pins and routes are exact · map background fills in when connected')}
        </div>
      )}
    </div>
  );
}
