import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowUp, ArrowUpRight, ChevronDown, ChevronRight, ChevronUp, CornerUpRight, Hand, Info, Lock, Map as MapIcon, MapPin, Maximize2, Minimize2, Plus } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { dayDistanceKm, haversineKm, realCoordsOf, routeGapLabel, shortRouteGapParts, straightDistanceText } from '../../lib/geo';
import { destinationCenter } from '../../data/destinations';
import { MapView } from '../map/MapView';
import { MapResizeHandle, useMapHeight } from '../map/MapResizeHandle';
import { MapProviderSwitch } from '../map/MapProviderSwitch';
import { MapAutoNotice } from '../map/MapAutoNotice';
import type { MapMarker } from '../map/LeafletMap';
import { tr as trText, useLang, categoryLabel } from '../../lib/i18n';
import { MAP_TEXT } from '../../lib/mapCopy';
import { googleMapsAvailable, kakaoMapsAvailable, useMapChoice, type MapChoice } from '../../lib/mapProvider';
import { dayMapOverseas } from '../../lib/mapScope';
import { spreadOverlapping } from '../../lib/pinSpread';
import { directionUrlForApp, directionsUrl, googleRouteCoverage, googleRouteUrl, mapAppText, mapAppUrl, type MapApp } from '../../lib/mapLinks';
import { timeText } from '../../lib/itemOrder';
import { LAYOUT } from '../../lib/layout';
import { placeCardCtaLabel } from '../../lib/mapSelection';
import { getLang } from '../../lib/i18n';

/**
 * 배지별 '근거' 문구 — 화면에 그대로 보이는 말이라 title 과 같은 내용을 담는다.
 * (v23.52 ①) 폰에서는 title 툴팁이 뜨지 않으므로 배지를 누르면 이 문장이 아래에 열린다.
 */
type BadgeKey = 'source' | 'eta' | 'place' | 'transit';
const BADGE_DETAIL: Record<BadgeKey, { ko: string; en: string }> = {
  /*
   * v23.68 ④ — 배지 문구를 '지도 · OSM' 으로 줄이면서(v23.67 ②) 출처의 전체 이름이 화면에서 사라졌다
   * (Claude: "축약으로 정보가 줄었다"). 폰에서는 title 툴팁이 안 뜨므로, 근거 상자가 **전체 이름을
   * 앞세워** 시작하게 한다 — 첫 낱말이 곧 출처 이름이다.
   */
  source: {
    ko: 'OpenStreetMap(오픈스트리트맵) · 핀·동선을 이 지도 위에 그려요. 영업시간·평점은 담기지 않아요.',
    en: 'OpenStreetMap · pins and routes are drawn on this map. Hours and ratings are not included.',
  },
  eta: {
    /* v23.120 ⑥ — 추정 정보는 상태(어림값)에서 끝내지 않고 다음 행동(지도 앱 길찾기로 실제 경로·시간 확인)을 바로 이어 말한다(GPT 제안).
       v23.177 ② — 차로·대중교통 시간도 실제 경로 계산이 아니라 직선거리를 평균 속도로 나눈 환산값임을 밝힌다. */
    ko: '직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요. 실제 경로·시간은 지도 앱 길찾기로 확인해요.',
    en: 'Straight-line distance at 4 km/h walking — real routes may differ. Check the real route and time in a map app.',
  },
  place: {
    ko: '이름·주소·좌표로 저장해요 — 핀을 누르면 방문 순서·카테고리·직선거리를 보여 주고, 영업시간·평점·사진은 담기지 않아요.',
    en: 'Saved by name, address and coordinates — a pin shows order, category and straight-line distance; hours, ratings and photos are not included.',
  },
  transit: {
    ko: '대중교통 경로는 계산하지 않아요 — 구간을 누르면 카카오맵·네이버지도·구글맵에서 대중교통 길안내가 열려요.',
    en: 'Transit routes are not computed — tap a leg to open directions in Kakao Map, Naver Map or Google Maps.',
  },
};

/**
 * v23.138 ② — 가운뎃점('·')으로 이어진 어절('거리·도보는', '영업시간·평점은', '경로·시간은')이
 * '거리· / 도보는'처럼 점 뒤에서 두 줄로 끊기던 것을 막는다. 그 어절만 한 덩어리(whitespace-nowrap)로 묶고,
 * 사이 공백과 원문 순서는 그대로 두어 innerText 계약은 바뀌지 않는다.
 */
function withNowrapTerms(text: string, prefix = 'term') {
  return text.split(/(\s+)/).map((part, index) =>
    part && part.length > 1 && !/^\s+$/.test(part) && part.includes('·') ? (
      <span key={`${prefix}-${index}`} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * v23.119 ③ — 근거 문장 안에서 '핵심 제약' 부분만 굵게 보여 준다.
 * 자식 span/strong 사이에 공백을 넣지 않고 원문을 그대로 이어 붙이므로 innerText 는 바뀌지 않는다.
 */
function BadgeDetailText({ text, strong }: { text: string; strong?: string }) {
  if (!strong) return <>{withNowrapTerms(text)}</>;
  const at = text.indexOf(strong);
  if (at < 0) return <>{withNowrapTerms(text)}</>;
  return (
    <>
      {withNowrapTerms(text.slice(0, at), 'pre')}
      <strong className="font-semibold text-ink">{withNowrapTerms(strong, 'strong')}</strong>
      {withNowrapTerms(text.slice(at + strong.length), 'post')}
    </>
  );
}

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
  onShowCard,
  hideAutoNotice = false,
}: {
  plan: Plan;
  items: PlanItem[];
  day: number;
  show: boolean;
  onToggle: () => void;
  onAddPlace?: () => void;
  /** v23.177 ① — 선택한 핀의 타임라인 카드로 스크롤·하이라이트를 맡기는 콜백. */
  onShowCard?: (itemId: string) => void;
  /**
   * v23.187 ④ — 공유 링크 랜딩(#/s/<slug>)처럼 **받은 사람**이 보는 지도에서는 내부 상태 배지
   * ('해외 일정 · 기본 지도로 보는 중' 등)를 띄우지 않는다. 지도 출처(Leaflet·OSM 표기)는 그대로다.
   */
  hideAutoNotice?: boolean;
}) {
  useLang();
  const canSwitchMap = googleMapsAvailable() || kakaoMapsAvailable();
  /** 기기에 저장된 지도 선택 — 실제로 그려진 지도(activeMap)와 다르면 폴백 안내를 띄운다. */
  const [storedChoice] = useMapChoice();
  /**
   * 국내·해외 자동 판별: 이 Day 의 장소가 전부 대한민국 영토 안이면 [기본 지도 | 구글맵 | 카카오맵] 3택,
   * 해외 좌표가 하나라도 섞이면(또는 Day 가 비었는데 목적지가 해외면) 구글맵으로 자동 전환한다.
   * Day 탭을 옮기면 `items` 가 바뀌어 그 자리에서 다시 판별된다.
   */
  const overseas = useMemo(() => dayMapOverseas(plan, items), [plan, items]);
  /**
   * v23.46 ③ — 지도 위에 얹히는 컨트롤이 핀을 덮지 않게 정리했다.
   * · 국내(전환 탭 있음): 탭을 **지도 위 줄(흐름)** 로 옮겼다 — 겹칠 일이 없고, 지도 안에 얹지 않아
   *   핀 여백을 늘릴 필요도 없다(늘리면 짧은 지도에서 1번 핀이 오른쪽 +/− 버튼 밑으로 내려갔다).
   * · 해외(자동 안내 배지): 배지는 지도 위에 남되, 위 여백을 64px 로 줘 1번 핀 머리가 배지 뒤로 가지 않게 한다.
   */
  const fitTopPadding = canSwitchMap && overseas ? 64 : undefined;
  const [activeMap, setActiveMap] = useState<MapChoice | null>(null);
  /** v23.77 ② — 지금 그려진 지도의 출처 한 단어(배지·접힘 메타 토글·자세히가 같은 값을 쓴다).
   *  v23.128 ⑤ — Google/Kakao 를 한글 '구글'·'카카오'로 줄여 390px 배지 한 줄 여유를 7→30px대로 넓힌다(탭 라벨 '구글맵'·'카카오맵'과도 통일). */
  const mapSourceLabel = activeMap === 'google' ? trText('구글', 'Google') : activeMap === 'kakao' ? trText('카카오', 'Kakao') : 'OSM';
  /**
   * v23.52 ① — 배지의 '근거'를 폰에서 읽을 수 있게.
   * v23.51 은 근거를 `title`(툴팁)에만 두었는데, 3자 평가(Claude·Gemini)가 "툴팁은 폰에서 안 보인다"고
   * 정확히 짚었다. 배지를 누르면 그 배지의 근거 한 줄이 배지 바로 아래에 열린다(같은 배지를 다시 누르면 닫힘).
   * 문장을 늘리지 않고 '누를 때만' 보여 주므로 정보 밀도는 그대로다.
   */
  const [badgeDetail, setBadgeDetail] = useState<BadgeKey | null>(null);
  const toggleBadge = (key: BadgeKey) => setBadgeDetail((prev) => (prev === key ? null : key));
  /* v23.58 ② — 지도 카드 하단의 긴 회색 설명문(4줄)을 **한 줄 + '자세히'** 로 접는다
     (Gemini 2순위: 기본 화면의 텍스트 부담). 배지 근거 계약(v23.52 ①·v23.53 ②)은 그대로다.
     v23.80 ② — '자세히' 별도 단계를 없앴다(지도 아코디언 깊이 단순화). 펼침 하나로 배지·기본 줄·상세 안내가
     한 번에 나온다(1탭). */
  /*
   * v23.59 ② — 배지 네 개를 한 줄에 다 깔면 지도 카드 위가 산만하다(2+2).
   * v23.73 ① — 그 배지 줄·기본 안내 줄·근거를 **하나의 접이식 메타 아코디언**(metaOpen) 안으로 모았다.
   * 기본 화면(접힘)에는 토글 한 줄과 11px 한계 줄만 남고, 펼치면 네 배지가 한 줄에 나란히 보인다.
   * 각 배지를 누르면 근거가 열리는 v23.52 ① 계약과, 근거가 열린 동안 기본 줄을 거두는 v23.53 ② 계약은 그대로다.
   */
  const [metaOpen, setMetaOpen] = useState(false);
  /**
   * v23.132 ① — '닫힘 우선화'(Gemini 1순위): 지도를 직접 만지기 시작하면(지도 조작 해제·크게 보기·핀 탭)
   * 펼쳐 둔 지도 안내와 배지 근거를 자동으로 닫아 지도·핀 팝업을 설명 UI가 가리지 않게 한다.
   * 기본은 접힘 그대로이고, 접었을 때 열려 있던 배지 근거도 함께 닫는다. */
  const closeGuide = useCallback(() => {
    setMetaOpen(false);
    setBadgeDetail(null);
  }, []);
  /* v23.102 ①-b — 카드 안으로 조회를 한정하기 위한 루트 ref(교차검증 [중] — 전역 선택자 의존 축소). */
  const rootRef = useRef<HTMLDivElement | null>(null);
  /*
   * v23.102 ①-b — 지도 메타 아코디언(v23.101 03c)을 펼치면 카드가 약 60px 길어지면서 맨 아래 구간 칩 목록
   * (route-map-segments)의 마지막 줄이 화면 아래 고정 탭바에 반쯤 가렸다(실화면 확인 · Gemini·Haiku 공통 지적).
   * 펼침 직후 한 번만, 구간 목록의 아래 끝이 탭바 위로 올라오도록 그만큼 화면을 스크롤해 준다.
   * v23.102 교차검증 [중] — 펼침이 **닫힘→열림**으로 바뀐 순간에만 돈다(day·plan 변경이나 지도 토글 같은
   * 다른 상태 변화에 반응해 스크롤이 튀지 않게 metaWasOpen 으로 상승 에지를 가둔다).
   */
  const metaWasOpen = useRef(false);
  /* 구간 칩 목록과 그 아래 하단 '장소 추가' 바의 아래 끝이 하단 탭바에 걸리면 그만큼 즉시 내려 준다(애니메이션 없음).
     v23.117 ③ — Gemini(1·2차 공통): 펼친 03c 에서 맨 아래 '장소 추가' 버튼이 화면 밖·탭바에 잘렸다 →
     구간 칩 목록만이 아니라 하단 액션 바(timeline-action-bar)까지 탭바 위로 올라오게 스크롤 목표를 넓힌다. */
  const scrollSegmentsAboveNav = () => {
    const segs = rootRef.current?.querySelector('[data-testid="route-map-segments"]') ?? null;
    if (!segs) return;
    const action = document.querySelector('.timeline-action-bar');
    const bottom = Math.max(segs.getBoundingClientRect().bottom, action ? action.getBoundingClientRect().bottom : 0);
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
    const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
    /* v23.103 ⑤ — 탭바 위 여유(10px)·보정 지연(60ms)은 layout.ts 공통 상수. */
    const overlapPx = bottom - (navTop - LAYOUT.navTopGap);
    if (overlapPx > 0) {
      /* v23.175 ① — 360×800 에서 자동 스크롤이 끝까지 내려가면 지도 카드 윗줄('Day 1 동선 지도 · 직선 약 750m')과
         '+ 추가' 버튼이 고정 헤더 뒤로 69px 들어가 절반 가렸다(Gemini '높음'). 목표(액션 바를 탭바 위로)는 그대로 두되
         **고정 헤더 아래로 카드 윗줄을 넘기지 않는 선**을 상한으로 쓴다 — 카드 윗줄과 하단 액션 바가 함께 들어오면 둘 다 온전하다. */
      const header = document.querySelector('header[data-testid="plan-header"]') ?? document.querySelector('header.sticky');
      const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      const card = rootRef.current;
      const ceiling = headerBottom + LAYOUT.mapCardTopGap;
      const cardTop = card ? card.getBoundingClientRect().top : 0;
      /* 카드 윗줄이 아직 헤더 아래(또는 같은 선)에 있을 때만 상한을 건다 — 이미 카드 중간을 보고 있어
         headroom 이 0 이 되면 액션 바를 올리는 원래 보정까지 막히기 때문이다(교차리뷰 [중] 반영). */
      const headroom = cardTop >= ceiling ? Math.floor(cardTop - ceiling) : Math.ceil(overlapPx);
      window.scrollBy(0, Math.min(Math.ceil(overlapPx), Math.max(0, headroom)));
    }
  };
  useEffect(() => {
    const rising = metaOpen && !metaWasOpen.current;
    metaWasOpen.current = metaOpen;
    if (!rising || !show) return;
    const timer = window.setTimeout(scrollSegmentsAboveNav, LAYOUT.scrollCorrectionDelay);
    return () => window.clearTimeout(timer);
  }, [metaOpen, show]);
  /* v23.175 ① — 지도를 '크게 보기'로 펼치는 순간에도 카드가 300px 가까이 길어져
     맨 아래 하단 액션 바('보관함'·'순서')가 탭바 뒤에 걸렸다(Gemini 2차 지적).
     펼침(show)이 닫힘→열림으로 바뀌는 순간에만 한 번, 액션 바까지 탭바 위로 올린다(처음 열림은 그대로). */
  const showWas = useRef(show);
  useEffect(() => {
    const rising = show && !showWas.current;
    showWas.current = show;
    if (!rising) return;
    const timer = window.setTimeout(scrollSegmentsAboveNav, LAYOUT.scrollCorrectionDelay);
    return () => window.clearTimeout(timer);
  }, [show]);
  /*
   * v23.102 보강(실화면 재확인) — 펼친 뒤 배지를 눌러 근거 상자(map-badge-detail)가 열릴 때도 카드가 ~30px
   * 더 길어져 마지막 구간 칩이 다시 탭바에 걸렸다. 근거가 열리는 순간에도 같은 보정을 한 번 더 한다.
   */
  useEffect(() => {
    if (!metaOpen || !badgeDetail) return;
    const timer = window.setTimeout(scrollSegmentsAboveNav, LAYOUT.scrollCorrectionDelay);
    return () => window.clearTimeout(timer);
  }, [badgeDetail, metaOpen]);
  /**
   * 지도 출처 근거는 **지금 그려진 지도**를 말해야 한다 — 구글맵을 보면서 'OpenStreetMap'이라고 적으면
   * v23.23 에서 한 번 고쳤던 잘못 읽기(배지 쪽)를 상세 문장에서 되풀이하는 셈이다.
   */
  const sourceDetail = useMemo(() => {
    if (activeMap === 'google')
      return {
        ko: 'Google Maps(구글맵) · 핀·동선을 이 지도 위에 그려요. 영업시간·평점은 담기지 않아요.',
        en: 'Google Maps · pins and routes are drawn on this map. Hours and ratings are not included.',
      };
    if (activeMap === 'kakao')
      return {
        ko: 'Kakao Map(카카오맵) · 핀·동선을 이 지도 위에 그려요. 영업시간·평점은 담기지 않아요.',
        en: 'Kakao Map · pins and routes are drawn on this map. Hours and ratings are not included.',
      };
    /*
     * v23.98 ① — 폴백으로 기본 지도(OSM)를 그리는 중이면 설명 상자에도 이유와 추정 한계를 함께 적는다
     * (v23.97 외부 평가 Gemini Pro: 03c 아코디언 안 상자는 옛 문장만 보이고 fallbackWhy 는 sr-only·title 에만 있었다).
     * fallbackWhy 의 두 축(이유 · 거리·도보는 어림값 · 영업시간·평점 미제공)을 그대로 이어 말한다.
     */
    if (activeMap === 'basic' && storedChoice !== 'basic')
      return {
        /* v23.109 ②③ — 위 고지('기본 지도로 보는 중')·펄침 배지('지도 · OSM')·이유 줄('구글맵이 지금 안 떠서예요')과
           같은 말을 되풀이하지 않는다. 근거 상자는 출처 전체 이름과 추정 한계만 말한다. */
        ko: 'OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.',
        en: 'OpenStreetMap · a free open map. Distances and walk times are estimates, and hours and ratings are not included.',
      };
    return BADGE_DETAIL.source;
  }, [activeMap, storedChoice]);
  /** 좌표가 실제로 저장된 장소만 — 지도 핀·동선·거리는 이 목록으로만 만든다(v23.20 ①-1). */
  const located = useMemo(
    () =>
      items
        .map((item, idx) => ({ item, idx, coord: realCoordsOf(item) }))
        .filter((row): row is { item: PlanItem; idx: number; coord: [number, number] } => Boolean(row.coord)),
    [items],
  );
  const missingCount = items.length - located.length;
  /** v23.63 ⑤ — 기본 지도(폴백)에서 Day 동선을 그대로 구글맵으로 넘기는 무료 링크. */
  const googleRoute = useMemo(
    () =>
      googleRouteUrl(
        located.map((row) => ({
          title: row.item.title,
          address: row.item.address,
          lat: row.coord[0],
          lng: row.coord[1],
        })),
      ),
    [located],
  );
  const totalKm = useMemo(() => dayDistanceKm(plan, items), [plan, items]);
  /* v23.176 ① — 구글맵 링크 한도(최대 11곳 = 출발·도착 + 경유지 9). 넘는 좌표는 조용히 빠지지 않고
     도크 아래 한 줄로 알린다('좌표 있는 N곳 중 11곳만 — 나머지는 구간 칩으로').
     v23.179 ④ — '나머지'가 몇 번 핀인지 실제로 빠지는 번호(omittedNumbers)로 알린다. 번호는 타임라인·핀 번호와 같다(idx+1). */
  const routeCoverage = useMemo(
    () =>
      googleRouteCoverage(
        located.map((row) => ({ title: row.item.title, address: row.item.address, lat: row.coord[0], lng: row.coord[1] })),
        located.map((row) => row.idx + 1),
      ),
    [located],
  );
  /**
   * v23.116 ③ — 국내 일정: Day 동선의 첫 장소 → 마지막 장소를 네이버·카카오·구글 지도 앱에서 바로 열 수 있게
   * 무료 URL 딥링크 3종을 만든다(유료 API 없음). 구글은 경유지까지 넘기는 googleRoute 를 그대로 쓰고,
   * 카카오·네이버는 첫→마지막 두 지점 경로 주소(directionUrlForApp)를 쓴다 — 경유지는 앱에서 추가한다.
   * v23.117 ① — 해외 일정도 같은 규격으로 통일한다(3자 공통 1순위). 해외에서는 구글맵 공개 URL(경유지 포함
   * googleRoute) 하나만 둔다 — 네이버·카카오는 해외 길찾기를 제공하지 않아 링크를 만들지 않는다.
   */
  const routeAppLinks = useMemo(() => {
    if (located.length < 2) return [];
    const first = located[0];
    const last = located[located.length - 1];
    const fromT = { title: first.item.title, address: first.item.address, lat: first.coord[0], lng: first.coord[1] };
    const toT = { title: last.item.title, address: last.item.address, lat: last.coord[0], lng: last.coord[1] };
    const href: Record<MapApp, string | null> = {
      google: googleRoute,
      kakao: overseas ? null : directionUrlForApp('kakao', toT, { from: fromT, km: totalKm }),
      naver: overseas ? null : directionUrlForApp('naver', toT, { from: fromT, km: totalKm }),
    };
    const apps: MapApp[] = overseas ? ['google'] : ['naver', 'kakao', 'google'];
    return apps.map((app) => ({
      app,
      href: href[app],
      short: mapAppText(app).short,
      label: mapAppText(app).label,
    }));
  }, [overseas, located, googleRoute, totalKm]);
  const [locked, setLocked] = useState(true);
  /* v23.177 ① — 지도 핀 ↔ 타임라인 카드 양방향 선택: 방금 누른 핀(selectedId)과
     구간 칩을 누르고 있는 동안의 두 핀·구간선(activeLeg). Day 를 옮기면 둘 다 거둔다. */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeLeg, setActiveLeg] = useState<{
    fromId: string;
    toId: string;
    from: { lat: number; lng: number };
    to: { lat: number; lng: number };
  } | null>(null);
  useEffect(() => {
    setSelectedId(null);
    setActiveLeg(null);
  }, [day, plan.id]);
  /** 손가락·마우스로 조절한 지도 높이 — 기기에 저장돼 다음에도 그대로다. */
  /**
   * v23.61 ⑤ — 기본 높이 226→248. 일정 화면에서 상단 메타·일정 카드 아래에 끼어 지도가
   * 실제로 만질 수 있는 높이가 좁다는 지적(Gemini 3순위). 지도는 타임라인 **아래**에 있어
   * 높이를 늘려도 위 내용이 밀리지 않고, 핀·동선을 볼 수 있는 면적만 22px(약 10%) 넓어진다.
   * 손가락 6px 오차·조절 핸들·저장값("moaplan.mapHeight.route") 계약은 그대로.
   */
  /*
   * v23.141 ① — 지도 화면 세로 밀도 다이어트: 구간 칩 4줄(173px)을 가로 스크롤 한 줄(44px)로 접어
   * 129px 를 돌려받고, 그 몫을 지도 캔버스에 준다 — 기본 높이 248→300 (+52px · +21%).
   * 카드 전체 높이는 671→594px 로 줄고 지도 비율은 37→약 50% 로 올라간다. 저장 키·조절 핸들 계약은 그대로다.
   */
  const [mapHeight, setMapHeight, resetMapHeight] = useMapHeight('moaplan.mapHeight.route', 300);
  /**
   * v23.62 ② — **지도 크게 보기(몰입)** 동선.
   * v23.61 은 기본 높이를 22px 늘렸지만 3자 평가는 "여전히 손으로 만질 자리가 좁다"였다(Gemini 3순위).
   * 기본 화면(타임라인과 함께 보는 지도)은 248px 그대로 두고, 지도를 조작하고 싶은 순간에만
   * 지도 안 오른쪽 컨트롤(이동 잠금 바로 아래)의 `크게` 버튼으로 높이를 화면 기준으로 키운다.
   * 저장된 높이(`moaplan.mapHeight.route`)와 조절 핸들 계약은 건드리지 않는다 — 몰입은 이번 화면에서만.
   */
  const [immersive, setImmersive] = useState(false);
  /**
   * v23.63 ③ — ⤢ 아이콘만으로는 '크게 보기'를 처음 쓰는 사람이 찾기 어렵다(Claude).
   * 기기에 **처음 한 번만** 버튼 옆에 `지도 크게 보기` 라벨 칩을 붙이고, 누르거나 크게 보기를
   * 켜면 다시 띄우지 않는다(liveHint 와 같은 1회 안내 문법). 화면을 가리지 않도록 26px 높이.
   */
  const [immersiveHint, setImmersiveHint] = useState(() => {
    try {
      return localStorage.getItem('moaplan.mapImmersiveHint.v1') !== 'done';
    } catch {
      return false;
    }
  });
  const dismissImmersiveHint = () => {
    setImmersiveHint(false);
    try {
      localStorage.setItem('moaplan.mapImmersiveHint.v1', 'done');
    } catch {
      /* 저장소를 못 쓰면 이번 화면에서만 감춰진다 */
    }
  };
  const mapBoxRef = useRef<HTMLDivElement>(null);
  /** v23.177 ① — 핀을 누르면 지도 안내를 접고 그 핀을 선택한다(장소 id 전달). */
  const handleMarkerClick = useCallback((id: string) => {
    closeGuide();
    setActiveLeg(null);
    setSelectedId(id);
  }, [closeGuide]);
  const selectLegOf = (fromItem: PlanItem, toItem: PlanItem, a: [number, number], b: [number, number]) => ({
    fromId: fromItem.id,
    toId: toItem.id,
    from: { lat: a[0], lng: a[1] },
    to: { lat: b[0], lng: b[1] },
  });
  const viewportH = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 844;
  /** 화면의 약 62%(최대 560px) — 상단 메타·하단 탭에 가리지 않는 높이. */
  const immersiveHeight = Math.max(360, Math.min(560, Math.round(viewportH * 0.62)));
  const mapHeightNow = immersive ? immersiveHeight : mapHeight;
  const toggleImmersive = () => {
    const next = !immersive;
    setImmersive(next);
    dismissImmersiveHint();
    if (next) {
      /* v23.132 ① — 지도를 키우는 순간에도 펼친 안내는 거둔다. */
      closeGuide();
      requestAnimationFrame(() => {
        try {
          mapBoxRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch {
          mapBoxRef.current?.scrollIntoView();
        }
      });
    }
  };

  const { markers, route, offMap, overlapped } = useMemo(() => {
    if (located.length === 0) {
      return {
        markers: [] as MapMarker[],
        route: [] as { lat: number; lng: number }[],
        offMap: [] as { idx: number; km: number }[],
        overlapped: 0,
      };
    }
    const coords = located.map((row) => row.coord);
    const midLat = coords.map((c) => c[0]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const midLng = coords.map((c) => c[1]).sort((a, b) => a - b)[Math.floor(coords.length / 2)];
    const rows = located.map((row) => ({
      ...row,
      km: haversineKm(midLat, midLng, row.coord[0], row.coord[1]),
    }));
    const visible = rows.filter((row) => row.km <= 30);
    const keep = visible.length >= 2 ? visible : rows;
    /**
     * 같은 건물·10m 이내에 겹친 핀은 작은 원으로 흩뿌린다(v23.23).
     * 예전에는 우메다·도봉보리처럼 한 자리에 몰린 2~3곳이 완전히 포개져 맨 위 핀만 눌렸다.
     */
    const spread = spreadOverlapping(keep);
    const clustered = spread.filter((row) => row.groupSize > 1).length;
    /**
     * v23.65 ③ — 기본 지도(OSM 폴백)에서는 평점·영업시간이 없다. 그 자리에 **OSM·로컬이 실제로 아는 것**
     * (방문 순서·카테고리·바로 앞 장소에서의 직선거리)을 핀 팝업에 적는다(3자 평가 지적).
     * 구글·카카오 지도일 때는 지금까지의 문장(시간·메모/주소)을 그대로 둔다 — 정보가 더 있는 화면에서
     * 같은 자리에 다른 말을 하지 않는다.
     */
    const legKm = new Map<string, number>();
    spread.forEach((entry, i) => {
      if (i === 0) return;
      const a = spread[i - 1].row.coord;
      const b = entry.row.coord;
      legKm.set(entry.row.item.id, haversineKm(a[0], a[1], b[0], b[1]));
    });
    const shortKm = (km: number) =>
      km <= 0 ? '0m' : km < 1 ? `${Math.max(10, Math.round((km * 1000) / 10) * 10)}m` : `${km.toFixed(1)}km`;
    return {
      markers: spread.map(({ row, offset }) => {
        const item = row.item;
        const memoPin = Boolean(item.memo_pin);
        return {
          id: item.id,
          lat: row.coord[0],
          lng: row.coord[1],
          // 메모 핀은 번호 대신 📝 로 표시해 '장소'와 구분한다.
          ...(memoPin ? { label: '📝', tone: 'memo' as const } : { index: row.idx + 1, tone: 'brand' as const }),
          title: item.title,
          sub: (() => {
            if (activeMap !== 'basic') return `${timeText(item.time)} · ${item.memo || item.address || trText('메모 없음', 'No note')}`;
            /* 메모 핀은 방문 순서·카테고리가 없다 — 사용자가 적은 메모를 그대로 보여 준다(제미나이 지적). */
            if (memoPin) return `${timeText(item.time)} · ${item.memo || trText('메모 없음', 'No note')}`;
            const parts = [timeText(item.time), trText(`${row.idx + 1}번째`, `#${row.idx + 1}`), categoryLabel(item.category ?? 'etc')];
            const km = legKm.get(item.id);
            if (typeof km === 'number') parts.push(trText(`앞 곳에서 직선 ${shortKm(km)}`, `${shortKm(km)} straight from previous`));
            return parts.filter(Boolean).join(' · ');
          })(),
          offset,
        };
      }),
      route: keep.map((row) => ({ lat: row.coord[0], lng: row.coord[1] })),
      // 지도에 실제로 그리지 않은 곳만 '지도 밖'으로 알린다(v23.21).
      // 예전에는 거리>30km 를 그대로 셌기 때문에, 먼 곳밖에 없어 지도를 넓게 보여 주는 경우
      // (keep = rows) 화면에 보이는 핀까지 '장거리 N은 지도 밖'이라고 잘못 적혔다.
      offMap: rows.filter((row) => !keep.includes(row)).map((row) => ({ idx: row.idx, km: row.km })),
      overlapped: clustered,
    };
    /* v23.65 ③ — 팝업 문장이 '지금 그려진 지도'에 따라 달라진다(폴백이면 순서·카테고리·직선거리). */
  }, [located, activeMap]);
  /** v23.177 ① — 선택한 핀(selectedId)의 마커와 'N번 장소 카드 보기' 문구. */
  const selectedMarker = useMemo(() => markers.find((m) => m.id === selectedId) ?? null, [markers, selectedId]);
  const selectedCtaLabel = selectedMarker ? placeCardCtaLabel(selectedMarker, getLang() === 'en' ? 'en' : 'ko') : '';
  /**
   * v23.179 ④ — OSM 폴백(기본 지도) 해외 장소는 평점·리뷰·영업시간이 없다(3자 공통 병목).
   * 핀을 골랐을 때 '카드 보기' 옆에 구글맵 딥링크를 함께 띄워, 그 장소의 평점·영업시간을 한 탭으로 확인하게 한다.
   */
  const selectedPlaceItem = selectedMarker ? items.find((it) => it.id === selectedMarker.id) ?? null : null;
  const selectedGoogleUrl =
    selectedMarker && overseas && activeMap === 'basic'
      ? mapAppUrl('google', {
          title: selectedPlaceItem?.title ?? selectedMarker.title,
          address: selectedPlaceItem?.address,
          lat: selectedMarker.lat,
          lng: selectedMarker.lng,
        })
      : null;

  // 좌표가 하나도 없으면 목적지 중심(사전·전 세계 검색 도시)으로 지역 지도만 보여 준다.
  const destCenter = useMemo(() => destinationCenter(plan.destination), [plan.destination]);
  const center = located[0]?.coord
    ? { lat: located[0].coord[0], lng: located[0].coord[1] }
    : destCenter
      ? { lat: destCenter.lat, lng: destCenter.lng }
      : { lat: 37.5444, lng: 127.0557 };
  /** 실제 좌표가 있는 장소를 순서대로 이은 구간 — 좌표 없는 곳은 구간에서 빠진다. */
  const segments = useMemo(() => {
    /* v23.48 ① — 구간 칩이 글자만 있던 것을 **외부 지도 길찾기 링크**로 바꾼다.
       지도 카드의 '총 2.4km' 옆 구간 목록은 지금까지 읽기 전용이라, 추정 거리를 보고
       실제 경로를 확인하려면 장소 카드로 돌아가 화살표를 다시 찾아야 했다. */
    const rows: {
      from: number;
      to: number;
      km: number;
      fromTitle: string;
      toTitle: string;
      fromItem: PlanItem;
      toItem: PlanItem;
    }[] = [];
    for (let i = 0; i < located.length - 1; i += 1) {
      const a = located[i];
      const b = located[i + 1];
      rows.push({
        from: a.idx + 1,
        to: b.idx + 1,
        km: haversineKm(a.coord[0], a.coord[1], b.coord[0], b.coord[1]),
        fromTitle: a.item.title,
        toTitle: b.item.title,
        fromItem: a.item,
        toItem: b.item,
      });
    }
    return rows;
  }, [located]);
  /*
   * v23.153 ① — 구간이 0개인 '1곳' 상태(singlePlace)에서는 도크 문구와 알약 톤을 정직하게 분기한다.
   * v23.152 까지 1곳에서도 '구간 탭 시 길찾기'(탭할 구간이 없다)와 활성 파란 알약이 떠서,
   * 바로 아래 '+ 장소 추가' 주 CTA 와 서로 주 행동을 다투고 상단 힌트('장소를 1곳 더 추가하면…')와도 모순이었다.
   * 1곳: 문구 '구간 길찾기는 2곳부터' · 알약은 보조 톤(흰 바탕·브랜드 글자) '구글맵에서 열기'(이 장소 열기).
   * 2곳 이상(구간 있음): '구간 탭 시 길찾기' · 알약은 브랜드 채움(해외 '구글맵 길찾기' · 국내 '외부 지도 길찾기').
   */
  const singlePlace = segments.length === 0;

  /*
   * v23.142 ② — 구간 칩 가로 스크롤 발견성(Haiku 1순위 후속): 한 줄 가로 스크롤(v23.141)은 발견성 리스크가 있다는 지적에
   * (1) 오른쪽 페이드 마스크 — 더 넘길 구간이 있을 때만(맨 끝에 닿으면 사라진다), (2) 첫 방문 1회 '옆으로 넘겨 보기' 힌트 칩 —
   * 을 같은 줄 안에 얹는다(행 높이 45px·누름 띠 계약 그대로 · 가로 넘침 0). 힌트는 누르면 오른쪽으로 70% 넘겨 주고,
   * 스크롤하거나 누르면 기기에 'done' 으로 남아 다시 뜨지 않는다(immersiveHint 와 같은 1회 안내 문법).
   */
  const segsRef = useRef<HTMLDivElement | null>(null);
  const [segMore, setSegMore] = useState(false);
  const [segHint, setSegHint] = useState(() => {
    try {
      return localStorage.getItem('moaplan.routeSegHint.v1') !== 'done';
    } catch {
      return false;
    }
  });
  /* 스크롤 리스너는 한 번만 등록하므로(의존성에 segHint 없음) 최신값은 ref 로 읽는다 — Gemini [중] 반영. */
  const segHintRef = useRef(segHint);
  segHintRef.current = segHint;
  const dismissSegHint = useCallback(() => {
    setSegHint(false);
    try {
      localStorage.setItem('moaplan.routeSegHint.v1', 'done');
    } catch {
      /* 저장소를 못 쓰면 이번 화면에서만 감춰진다 */
    }
  }, []);
  const measureSegs = useCallback(() => {
    const el = segsRef.current;
    if (!el) return;
    setSegMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);
  useEffect(() => {
    const el = segsRef.current;
    measureSegs();
    if (!el) return;
    /* 맨 처음 snap-x 가 첫 칩을 시작선에 맞추며 scrollLeft 를 px-3(12px)만큼 옮긴다 — 그 값은 '사용자가 넘긴 것'이 아니다. */
    const baseScroll = el.scrollLeft;
    const onScroll = () => {
      measureSegs();
      /* Gemini [중] 반영 — 스크롤 이벤트마다 dismissSegHint(setState+localStorage)를 부르지 않고, 힌트가 살아 있을 때 한 번만 거둔다. */
      if (segHintRef.current && el.scrollLeft > baseScroll + 16) dismissSegHint();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measureSegs);
      ro.observe(el);
    }
    window.addEventListener('resize', measureSegs);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
      window.removeEventListener('resize', measureSegs);
    };
  }, [measureSegs, dismissSegHint, segments.length, show]);
  const scrollSegsNext = () => {
    dismissSegHint();
    const el = segsRef.current;
    if (!el) return;
    try {
      el.scrollBy({ left: Math.round(el.clientWidth * 0.7), behavior: 'smooth' });
    } catch {
      el.scrollLeft += Math.round(el.clientWidth * 0.7);
    }
  };

  /** v23.108 ③ — 국내 OSM 폴백(구글맵 데모 키 소진 등): 지도 아래 안내를 한 줄로 압축한다. */
  const fallbackNoticeActive = canSwitchMap && !overseas && activeMap === 'basic' && storedChoice !== 'basic';
  /* v23.152 ① — 해외(기본 지도)에서 지도 바로 아래 파란 풀폭 '구글맵 동선 보기'(map-google-route)와
     길찾기 도크의 '외부 지도 길찾기' 알약(map-external-directions)이 **같은 googleRoute 주소**를
     두 번 보여 주던 겹침을 걷는다(Gemini 1순위: 두 버튼이 위아래로 겹쳐 시선이 분산).
     이제 동선 전체 길찾기는 모든 지도 상태에서 도크의 알약 하나가 맡는다 — 해외에서도 메타 헤더 줄 바로 아래
     도크가 이어져 국내 폴백·구글 지도와 같은 구조다. fallbackRouteOnly·mapGoogleRouteLink 제거. */
  /**
   * v23.110 ③ — '구글맵 대체' 탭 직하단(지도 맨 위)에 왜 기본 지도인지 한 줄로 붙인다(Gemini Pro: 비활성 '대체' 탭 근처에 이유가 없고
   * 지도 아래 상자까지 시선을 내려야 했다). v23.109 ③ 의 하단 이유 줄(map-fallback-reason)은 이 줄로 옮겨 과한 중복을 거둔다.
   */
  const switchFallbackHint = fallbackNoticeActive
    ? storedChoice === 'kakao'
      ? MAP_TEXT.switchFallbackHintKakao
      : MAP_TEXT.switchFallbackHintGoogle
    : null;
  /**
   * v23.108 ③ — 지도 하단 메타 헤더(지도 안내 토글 + 출처 배지). 국내 OSM 폴백일 때는 폴백 고지와 **한 줄**에
   * 합치기 위해 이 요소를 폴백 상자 안에 넣고, 그 밖에는 예전처럼 지도 아래 자기 줄에 둔다.
   * v23.73 ① — 지도 카드 하단 메타 아코디언: 접힌 기본 상태에서는 토글과 출처 배지 한 줄만 남는다.
   */
  const mapMetaHead = (
    <div className={`flex items-center gap-1 ${fallbackNoticeActive ? 'shrink-0' : 'justify-between'}`} data-testid="map-meta-head">
      <button
        type="button"
        aria-expanded={metaOpen}
        aria-controls="map-meta-body"
        onClick={() =>
          setMetaOpen((prev) => {
            const next = !prev;
            /* 접을 때 열려 있던 배지 근거도 함께 닫는다 — 보이지 않는 배지의 근거만 남지 않게. */
            if (!next) setBadgeDetail(null);
            return next;
          })
        }
        className="relative -my-1 inline-flex min-h-[26px] items-center gap-1 rounded-full px-1.5 text-[12px] font-bold text-ink-soft after:absolute after:-bottom-[9px] after:-top-[9px] after:left-0 after:right-0 after:content-[''] active:bg-[#F2F4F6] max-[380px]:px-1"
        title={trText('지도 안내와 데이터 출처·배지 근거를 펼쳐 봐요', 'Show the map guide, data sources and badge basis')}
        data-testid="map-meta-toggle"
      >
        <Info size={11} />
        {metaOpen ? trText('안내 접기', 'Hide guide') : trText('지도 안내', 'Map guide')}
        <ChevronDown size={11} className={`transition-transform ${metaOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {/*
       * v23.148 ① — 지도 카드 하단에 겹쳐 있던 추정 문구 3중 반복('이동시간은 추정' 헤더 칩 · '도보 4km/h 추정' 도크 줄 ·
       * 구간 칩 안 '4km/h 추정' 배지)을 접이식 '지도 안내' 한 곳으로 모았다(외부 평가 Gemini 1순위).
       * 접힌 상태의 폴백 헤더에는 토글('지도 안내')과 출처 배지('지도 · OSM')만 남기고,
       * 추정 근거는 펼친 안내 본문(map-note-estimate · map-badge-eta)이 맡는다.
       */}
      {/*
       * v23.88 ② — 접힌 기본 상태에서도 지금 그려진 지도 자료의 출처를 배지로 늘 보이게(Claude:
       * "OSM 폴백 중임을 작은 라벨로 밝히고, 출처 배지를 상시 표시"). 토글 라벨은 '지도 안내'로 짧게 두고
       * 출처는 이 배지 하나가 맡는다 — 같은 OSM 을 한 줄에 두 번 적지 않는다.
       * v23.109 ② — 펼침(metaOpen)에서는 배지 줄의 출처 배지(map-badge-source)가 같은 출처를 맡으므로
       * 헤더 배지는 거둔다 — 03c 펼침 화면에 '지도 · OSM' 이 두 번 보이던 중복을 없앤다.
       */}
      {!metaOpen && (
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[12px] font-bold tracking-tight text-ink-soft max-[380px]:px-1.5"
          data-testid="map-source-badge"
          title={trText('지금 그려진 지도 자료의 출처', 'Source of the map drawn now')}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#8B95A1]" aria-hidden="true" />
          {trText('지도', 'Map')} · {mapSourceLabel}
        </span>
      )}
      {/*
       * v23.80 ② — 별도 '자세히' 토글을 걷어냈다(토글→배지→근거→자세히 3~4단계 지적).
       * 이제 '지도 안내' 한 번을 누르면 배지·기본 줄·상세 안내가
       * 모두 그 자리에서 열린다 — 배지 근거만 알고 싶을 때 배지를 한 번 더 누르는 선택은 그대로다.
       */}
    </div>
  );
  return (
    <div ref={rootRef} className="card overflow-hidden" data-testid="route-map-card" data-selected-place={selectedId ?? undefined} data-active-leg={activeLeg ? `${activeLeg.fromId}>${activeLeg.toId}` : undefined}>
      <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F7] px-3 py-2 max-[380px]:py-1">
        <div className="flex min-w-0 items-center gap-1">
          <MapIcon size={15} className="shrink-0 text-brand" />
          {/* v23.39: 390px 에서 `Day 1 이동 동…` 으로 단어 중간이 잘렸다 — 보이는 제목을 `Day 1 동선 지도`로 줄이고
              전체 문구는 title·aria-label 로 남긴다(지도 자체 라벨은 그대로 '이동 동선 지도'). */}
          <span
            className="truncate text-[13px] font-extrabold tracking-tight text-ink"
            data-testid="route-map-title"
            title={trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
            aria-label={trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
          >
            {trText('Day {n} 동선 지도', 'Day {n} route map', { n: day })}
          </span>
          {/* v23.135 ② — 상단 툴바 다이어트: 파란 알약 배지·테두리 박스를 걷어내고 가운뎃점으로 이어지는 작은 수치로 낮췄다. */}
          <span
            className="shrink-0 whitespace-nowrap text-[12px] font-bold text-ink-soft before:mr-0.5 before:text-ink-faint before:content-['·']"
            data-testid="route-map-stat"
            aria-label={
              located.length < 2
                ? trText(`지도에 ${located.length}곳`, located.length === 1 ? '1 on map' : `${located.length} on map`)
                /* v23.163 ③ — 상단 합계도 하단 구간 칩('직선 약 450m')과 같은 기준 표현으로 맞춘다 — 실제 도보·도로 거리로 오해하지 않게. */
                : `${trText('직선 약', 'Straight ~')} ${straightDistanceText(totalKm)}`
            }
          >
            {/* v23.160 ① — 390px '총 753m' vs 360px '753m' 표기 불일치 해소: 좁은 폭(<380px)에서도 머리말('총 '/'지도에 ')을 숨기지 않는다.
                대신 그 자리를 '지도에서 추가' 버튼의 좁은 라벨('추가')이 내어 준다 — 제목 'Day 1 동선 지도' 는 두 폭 모두 81/81 로 잘리지 않는다. */}
            {located.length < 2 ? (
              <>
                <span data-testid="route-map-stat-prefix">{trText('지도에 ', '')}</span>
                {located.length === 1 ? trText('1곳', '1 on map') : trText(`${located.length}곳`, `${located.length} on map`)}
              </>
            ) : (
              <>
                <span data-testid="route-map-stat-prefix">{trText('직선 약 ', 'Straight ~')}</span>
                {straightDistanceText(totalKm)}
              </>
            )}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onAddPlace && (
            <button
              type="button"
              onClick={onAddPlace}
              className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-brand-50 px-2 text-[12px] font-bold leading-none text-brand-700 ring-1 ring-[#CFE0FF] active:bg-brand-100"
              data-testid="map-add-place"
              aria-label={trText('지도에서 장소 고르기', 'Pick a place on the map')}
            >
              <Plus size={13} strokeWidth={2.5} className="shrink-0" />
              {/* '무엇을' 추가하는지 드러나게 — 지도에서 장소를 고른다(v23.29).
                  v23.160 ① — 360px 에서는 머리말('총 ')과 제목을 함께 넣도록 라벨을 '추가' 로 줄인다(읽는 이름은 그대로). */}
              <span className="max-[380px]:hidden">{trText('지도에서 추가', 'Add on map')}</span>
              <span className="hidden max-[380px]:inline">{trText('추가', 'Add')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-white text-ink-soft active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
            aria-label={show ? trText('지도 접기', 'Hide map') : trText('지도 열기', 'Show map')}
            aria-expanded={show}
            title={show ? trText('지도 접기', 'Hide map') : trText('지도 열기', 'Show map')}
          >
            {show ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/*
       * v23.119 ① — 핀 1곳 다음 행동 힌트를 지도 카드 헤더 **바로 아래**(지도 위)로 올린다.
       * v23.118 까지는 하단 각주(map-note-footnotes)에 있어 05h 첫 화면(390×844)에서 스크롤 밖이었다
       * (Gemini Pro 1순위 지적). 이제 같은 문구·testid 그대로 지도 바로 위에서 첫 화면에 보인다.
       */}
      {show && located.length === 1 && (
        <p
          className="flex items-center gap-1 border-b border-[#F2F4F6] bg-[#F7FAFF] px-3.5 py-1 text-[12px] font-semibold leading-4 text-brand-700"
          data-testid="map-single-place-hint"
          role="note"
        >
          <Info size={12} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            {trText(
              /* v23.158 ⑤ — Gemini: 타임라인 카드 '길 찾기'(1곳 지도 앱 길안내)와 이 배너 '지도 앱 길찾기'가 서로 모순처럼 읽혔다.
                 배너가 여는 것은 장소 사이 구간 길찾기(도크 '구간 길찾기는 2곳부터'와 같은 말)이므로 '구간 길찾기'로 맞춘다. */
              '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요',
              'Add one more place to unlock walk estimates and leg directions',
            )}
          </span>
        </p>
      )}

      {show && (
        <div
          /*
           * v23.118 ② — 지도 안내를 접은 상태에서 지도 카드를 화면 가운데로 불러올 때, 카드 바로 아래
           * 하단 액션 바('장소 추가')가 탭바에 살짝 걸리던 인상을 줄이도록 아래쪽 스크롤 여유(64px)를 둔다
           * (Gemini 2순위: 03-map-basic·해외 지도 접힘 상태 하단 바 여백).
           */
          className="relative scroll-mb-16"
          data-map-scope={overseas ? 'overseas' : 'domestic'}
          data-map-active={activeMap ?? ''}
          data-pin-overlap={overlapped}
        >
          {/*
           * v23.77 ① — 지도 위 2단 바(제공자 선택 줄 + 크게 보기/지도 조작 줄, 약 91px)를 **한 줄**(map-controls-bar, 약 40px)로
           * 합친다(Gemini: "지도 상단 2단 제어 바가 지도 뷰포트를 잡아먹는다 — 한 줄·통합으로 35~40px 확보").
           *   왼쪽: 지도 종류 선택 탭(국내 + 구글·카카오 키가 있을 때만, map-switch-row)
           *   오른쪽: [힌트/라벨] [크게 보기 32×32] [지도 조작 73×32] — 간격 8px · after 히트 띠 ±7px(44px) 계약 그대로
           * 제공자 탭이 같은 줄에 있으면 390px 안쪽(342px)이 좁아 1회 힌트 칩 대신 짧은 라벨('크게'/'원래')만 둔다.
           * 지도 상자(mapBoxRef)는 이 바의 바로 다음 형제다(테스트가 nextElementSibling 으로 지도 top 을 읽는다).
           */}
          <div
            className="flex items-center justify-between gap-2 border-t border-[#F2F4F6] px-2.5 pb-1.5 pt-1 max-[380px]:pb-1 max-[380px]:pt-0.5"
            data-testid="map-controls-bar"
          >
            {canSwitchMap && !overseas ? (
              <div className="flex shrink-0 items-center" data-testid="map-switch-row">
                {/* v23.57 ① — 지도가 폴백됐으면 탭도 실제 지도를 가리킨다(activeMap 은 MapView 가 알려 준 값). */}
                <MapProviderSwitch overseas={overseas} active={activeMap} />
              </div>
            ) : null}
            <div className={`flex shrink-0 items-center justify-end gap-2 ${canSwitchMap && !overseas ? '' : 'ml-auto flex-1'}`}>
              {immersiveHint && !immersive && !(canSwitchMap && !overseas) ? (
                /*
                 * v23.151 ② — Gemini: '지도 크게 보기' 칩과 바로 옆 ⤢ 버튼이 같은 동작을 두 번 보여 줬다.
                 * 칩(테두리·흰 배경·그림자·28px)을 걷고 버튼 왼쪽의 **글자 라벨**로만 붙인다 —
                 * 이후 라벨('크게'/'원래')과 같은 모양이라 '라벨 + ⤢ 버튼' 한 컨트롤로 읽힌다.
                 * 글자를 눌러도 같은 토글 · 버튼(⤢ 32×32 · 간격 8px · 44px 히트 띠)은 그대로다.
                 */
                <span
                  onClick={toggleImmersive}
                  className="inline-flex cursor-pointer items-center text-[12px] font-bold leading-4 text-brand-700 dark:text-brand-200"
                  aria-hidden="true"
                  data-testid="map-immersive-hint"
                >
                  {trText('지도 크게 보기', 'Expand map')}
                </span>
              ) : (
                <span
                  /* v23.142 ③ — '크게 보기' 진입 강조: 흐린 회색 글자(ink-soft) → 브랜드 라벨(대비 6.9:1)로 올려 조작 버튼과 함께 주 행동으로 읽히게. */
                  className="pointer-events-none hidden min-[380px]:flex items-center text-[12px] font-bold leading-4 text-brand-700 dark:text-brand-200"
                  aria-hidden="true"
                  data-testid="map-immersive-label"
                >
                  {immersive ? trText('원래', 'Fit') : trText('크게', 'Big')}
                </span>
              )}
              <button
                type="button"
                onClick={toggleImmersive}
                aria-pressed={immersive}
                aria-label={immersive ? trText('지도 원래 크기로', 'Back to normal map size') : trText('지도 크게 보기', 'Expand map')}
                title={immersive ? trText('지도 원래 크기로', 'Back to normal map size') : trText('지도 크게 보기', 'Expand map')}
                /* v23.142 ③ — 보통 때도 브랜드 테두리·글자로 '지도를 키울 수 있다'는 행동을 드러내고, 몰입 중에는 브랜드 채움으로 켜짐을 분명히 한다. */
                className={`relative flex h-8 w-8 items-center justify-center rounded-full border shadow-sm after:absolute after:-bottom-[7px] after:-top-[7px] after:-left-[7px] after:-right-[7px] after:content-[''] ${
                  immersive
                    ? 'border-brand-600 bg-brand-600 text-white shadow-[0_4px_10px_rgba(27,107,232,0.25)]'
                    : 'border-brand-200 bg-white text-brand-700 dark:border-white/15 dark:bg-white/10 dark:text-brand-200'
                }`}
                data-testid="map-immersive"
              >
                {immersive ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
              {/*
               * v23.67 ① — 터치 히트 영역 44px(보이는 크기 32px 유지). `after:` 가짜 요소로 누르는 띠만 넓힌다
               * (v23.48 ② 문법). 상단 바에서도 위아래 7px씩(32+14=46 → 실측 44 이상) 확장하고,
               * 옆 버튼과는 8px 간격이라 크게 보기의 좌우 7px 띠와 닿지 않는다(겹침 0, 실측).
               */}
              <button
                type="button"
                onClick={() => {
                  const next = !locked;
                  setLocked(next);
                  /* v23.132 ① — '지도 조작'을 눌러 끌기 시작하면 펼친 안내를 접는다(닫힘 우선화). */
                  if (!next) closeGuide();
                }}
                className={`relative flex min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1.5 text-[12px] font-bold shadow-sm after:absolute after:-bottom-[7px] after:-top-[7px] after:left-0 after:right-0 after:content-[''] ${
                  locked ? 'bg-[#EEF2F7] text-ink-soft dark:bg-white/10 dark:text-white/80' : 'bg-ink text-white'
                }`}
                data-testid="map-drag-toggle"
              >
                {locked ? <Hand size={11} /> : <Lock size={11} />}
                {locked ? trText('지도 조작', 'Pan map') : trText('이동 잠금', 'Lock map')}
              </button>
            </div>
          </div>
          {switchFallbackHint && (
            /* v23.111 ② — 12px → 13px (Haiku 5.5: 모바일 가독성 우려). 360px 에서도 한국어·영어 모두 한 줄(잘림 0)을 실측 확인한다. */
            <p
              className="flex items-center gap-1 border-t border-[#F2F4F6] bg-[#F7FAFF] px-2.5 py-1 text-[13px] font-semibold leading-[18px] text-ink-soft max-[380px]:gap-0.5 max-[380px]:px-2"
              data-testid="map-switch-fallback-hint"
              role="status"
            >
              <Info size={12} className="shrink-0 text-brand" aria-hidden="true" />
              <span className="min-w-0 truncate">{trText(switchFallbackHint.ko, switchFallbackHint.en)}</span>
            </p>
          )}
          {/* 지도 위에 얹는 컨트롤(자동 안내)은 지도 영역 안에 둔다 — 아래 안내문과 겹치지 않게 */}
          <div className="relative" ref={mapBoxRef}>
          <MapView
            center={center}
            zoom={14}
            markers={markers}
            route={route}
            height={mapHeightNow}
            label={trText('Day {n} 이동 동선 지도', 'Day {n} route map', { n: day })}
            fit="markers"
            fitPaddingTop={fitTopPadding}
            viewResetKey={`day-${day}`}
            draggable={!locked}
            onMarkerClick={handleMarkerClick}
            selectedMarkerId={selectedId}
            highlightMarkerIds={activeLeg ? [activeLeg.fromId, activeLeg.toId] : []}
            highlightLeg={activeLeg ? { from: activeLeg.from, to: activeLeg.to } : null}
            className="rounded-none"
            overseas={overseas}
            onProvider={setActiveMap}
          />
          {canSwitchMap && !hideAutoNotice && (
            <MapAutoNotice overseas={overseas} provider={activeMap} className="absolute left-2 top-2 z-[500]" />
          )}
          </div>
          <MapResizeHandle
            height={mapHeight}
            onHeight={setMapHeight}
            onReset={resetMapHeight}
            testId="route-map-resize"
          />
          {/* 안내문 — 예전에는 조건부 문장이 이어 붙어 5줄이 됐다(v23.23 정보 밀도).
              지금은 (1) 실제로 문제가 있을 때만 작은 칩으로 알리고 (2) 공통 안내는 한 줄로 줄인다.
              v23.60 ④ — 세로 간격: 배지 줄·근거 상자·기본 줄이 4px 간격으로 붙어 '밀집'으로 읽혔다(Gemini).
              컨테이너 py 6→8px, 줄 사이 4→6px, 기본 줄에 2px 숨을 더 준다(총 4px 증가, 카드 높이 영향 小). */}
          {/* v23.136 ② — 디자인·UI 개편 4탄(03c 수직 밀도 추가 다이어트): map-note 세로 여백 4→2px,
              배지 줄↔근거 상자 간격 4→2px, 도크 위아래 여백 2→0px, 앱 링크 줄 위 여백 2→0px.
              문구·testid·배지 4개·근거·도크·구간 칩 계약은 그대로다. */}
          <div className="border-t border-[#F2F4F6] px-3 py-0.5 max-[380px]:py-0" data-testid="map-note">
            {/* v23.177 ① — 선택한 핀 하나의 타임라인 카드로 가는 바(3지도 공통).
                v23.179 ④ — 같은 줄에 '구글맵에서 열기' 딥링크(OSM 폴백 해외 장소)를 나란히 둔다.
                v23.181 ① — 지도 위(absolute bottom-2)에 얹었더니 우하단 `Leaflet | © OpenStreetMap contributors`
                출처 표기와 핀을 가렸다(Gemini 높음 지적 · v23.180 라이브 03-map-pin-selected-390).
                지도 밖 — 안내문 맨 위(길찾기 도크 상단) — 로 옮겨 출처 표기·핀·말풍선 어느 것과도 겹치지 않게 한다.
                알약 높이 34px·문구·testid·한 줄 배치는 그대로다. */}
            {selectedMarker && (onShowCard || selectedGoogleUrl) && (
              <div
                className="flex flex-wrap items-center gap-1.5 pb-1 pt-1"
                data-testid="map-selected-actions"
                data-placement="dock-top"
              >
                {onShowCard && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLeg(null);
                      onShowCard(selectedMarker.id);
                    }}
                    className="inline-flex min-h-[34px] min-w-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-extrabold leading-tight text-brand-700 shadow-[0_1px_3px_rgba(17,24,39,0.10)] ring-1 ring-[#D6E4FA] active:bg-brand-50"
                    data-testid="map-selected-card-cta"
                    data-item-id-target={selectedMarker.id}
                    aria-label={trText(`${selectedCtaLabel} — 타임라인 카드로 이동`, `${selectedCtaLabel} — go to the timeline card`)}
                  >
                    <MapPin size={12} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{selectedCtaLabel}</span>
                    {/* v23.181 ② — 화살표를 직관적인 ArrowUp(↑)으로 바꾼다. 타임라인 장소 카드는 지도 카드보다 위에 있고
                        (RouteMap 은 TimelineTab 목록 뒤에 렌더) 이 버튼은 그 카드로 위로 스크롤한다 — v23.180 Gemini 지적 · v23.181 1차 교차 확인. */}
                    <ArrowUp size={12} className="shrink-0" aria-hidden="true" />
                  </button>
                )}
                {selectedGoogleUrl && (
                  <a
                    href={selectedGoogleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-extrabold leading-tight text-ink-soft shadow-[0_1px_3px_rgba(17,24,39,0.10)] ring-1 ring-[#D6E4FA] active:bg-[#F2F4F6]"
                    data-testid="map-selected-google"
                    title={trText(
                      '구글맵에서 이 장소의 평점·리뷰·영업시간 보기 — 무료 · 새 창',
                      'Open this place in Google Maps for ratings, reviews and hours — free · new tab',
                    )}
                    aria-label={trText(
                      `${selectedMarker.title ?? '장소'} 구글맵에서 열기 — 평점·리뷰·영업시간 · 새 창`,
                      `Open ${selectedMarker.title ?? 'place'} in Google Maps — ratings, reviews, hours · new tab`,
                    )}
                  >
                    <span>{trText('구글맵에서 열기', 'Open in Google Maps')}</span>
                    <ArrowUpRight size={12} className="shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
            {/*
             * v23.66 ① — 폴백 고지를 지도 위(absolute)에서 **안내문 첫 줄(흐름)** 로 옮겼다.
             * 배경은 실제로 생성되는 `bg-white/95` — v23.65 까지 쓰던 `bg-white/97` 은 Tailwind 3.4 가
             * 만들어 주지 않아 배경이 아예 없었고, 그 탓에 지도 글자와 겹쳐 읽히지 않았다(실측).
             */}
            {/*
             * v23.68 ③ — 폴백 안내와 '구글맵 앱에서 이 동선 보기'를 한 덩어리로 묶는다.
             * 두 줄이 각각 둥근 상자로 떠 있으면 한 카드에 상자가 둘(지도 위 배지·조작까지 합치면 넷)로
             * 읽혀 밀도가 높았다. 이제 한 테두리 안에서 **설명(첫 줄) → 행동(굵은 파랑 버튼)** 순서다.
             * 행동 버튼은 v23.64 의 연한 배경 링크에서 **브랜드 채움 버튼**(36px·11px 흰 글자)으로 올려
             * '폴백 안내·구글맵 링크가 눈에 안 들어온다'는 지적(GPT·Claude)을 같은 자리에서 해결한다.
             */}
            {/*
             * v23.108 ③ — 국내 OSM 폴백이면 폴백 고지와 메타 헤더(지도 안내 토글 + 출처 배지)를 **한 줄**로 합친다.
             * v23.107 까지는 ① 고지 + 구글맵 동선 버튼 ② 지도 안내 토글 + 출처 배지 ③ 도보 각주 + 외부 길찾기 3줄(119px)이었다.
             * 위 두 줄을 한 상자 한 줄로 접고, 길찾기 링크는 바로 아래 '외부 지도 길찾기' 알약 하나가 맡는다
             * (같은 주소를 두 번 보여 주던 파란 '구글맵 동선 보기' 버튼은 걷어냈다 — Gemini Pro: 지도 아래 안내 적층).
             * 360px 처럼 폭이 좁으면 토글·출처 배지만 둘째 줄로 가볍게 접힌다(flex-wrap).
             * v23.152 ① — 해외(고지 없음)도 같은 구조다. 파란 풀폭 '구글맵 동선 보기'는 걷고 메타 헤더 줄 바로 아래
             * 길찾기 도크의 '외부 지도 길찾기' 알약 하나가 동선 전체 길찾기를 맡는다(같은 googleRoute 중복 0).
             */}
            {fallbackNoticeActive ? (
              /* v23.111 ② — 탭 직하단 힌트(map-switch-fallback-hint)가 이미 '구글맵이 지금 안 떠서 기본 지도로 보여요'를 말하므로,
                 하단 상자의 '기본 지도로 보는 중' 반복 문구는 걷어낸다(상·하단 이중 고지 해소).
                 자리에는 '지도 안내 ▾' 토글과 '지도 · OSM' 출처 배지만 가운데 한 줄로 남긴다.
                 스크린리더용 폴백 고지는 sr-only 로 유지한다. */
              <div
                className={`${metaOpen ? 'mb-1 flex items-center justify-between' : 'mb-2 flex items-center justify-center max-[380px]:mb-1'} gap-1 rounded-[14px] border border-[#DCE9FF] bg-[#F7FAFF] px-2 py-0.5`}
                data-testid="map-fallback-block"
              >
                {/* v23.111 교차검증 반영 — 상단 힌트(role=status)가 상태를 알리므로 sr-only 고지의 role=status 는 걷어 이중 낭독을 막는다. */}
                <span
                  className="sr-only"
                  data-testid="map-route-fallback-notice"
                  title={trText(MAP_TEXT.fallbackWhy.ko, MAP_TEXT.fallbackWhy.en)}
                  aria-label={trText(
                    '기본 지도로 보고 있어요. 핀과 동선은 그대로 보이고, 길찾기는 구글맵으로 열 수 있어요.',
                    'Showing the basic map. Pins and routes stay as they are; directions open in Google Maps.',
                  )}
                >
                  {trText(MAP_TEXT.fallbackNotice.ko, MAP_TEXT.fallbackNotice.en)}
                  {' — '}
                  <span data-testid="map-route-fallback-why">{trText(MAP_TEXT.fallbackWhy.ko, MAP_TEXT.fallbackWhy.en)}</span>
                </span>
                {mapMetaHead}
              </div>
            ) : null}
            {!fallbackNoticeActive && mapMetaHead}
            {metaOpen && (
              /* v23.99 ④ — 펼침 높이를 조금 더 컴팩트하게(여백·간격 소폭 축소 · 문구·배지·계약 그대로). */
              <div id="map-meta-body" className="mt-0" data-testid="map-meta-body">
                {/*
                 * v23.51 ① — 기능별 별 '데모·추정·미지원' 배지.
                 * v23.52 ① — 배지를 **누를 수 있게** 바꿔 근거를 화면에 꺼낸다.
                 * 지도 데이터(OSM)와 걸음 시간(직선·도보 4km/h)은 무료 범위에서 바뀌지 않으므로,
                 * 숨기지 않고 기능 옆에 붙이고, 누르면 그 자리에서 근거를 읽게 한다.
                 */}
                {/* v23.121 ③ — Google Maps 실지도일 때 출처 배지('지도 · Google')가 OSM('지도 · OSM')보다 넓어 390px에서 4번째 배지가
                    둘째 줄로 밀렸다(실측 341 > 332px). 구글일 때만 간격 2px·좌우 여백 1px 로 조여 네 배지를 한 줄에 둔다(높이 −22px).
                    v23.122 ② — Claude Haiku 5.5: ''한계선에 붙은 px 규칙''(OSM 327/332 · Google 341→319/332)을 걷어내고 규칙으로 바꾼다.
                    ① 간격 2px(gap-x-0.5)·좌우 4px(px-1)을 지도 제공자와 무관하게 한 가지로 통일하고,
                    ② 줄은 좌우 −4px(−mx-1 · 360px 이하 mx-0) 넓혀 390px 줄 폭 332→340px. 실측 OSM 299/340(여유 41px) · Google 319/340(여유 21px).
                    ③ 배지마다 shrink-0·whitespace-nowrap 으로 고유 폭(min-width)을 지키고, 들어가지 않으면 flex-wrap + gap-y-1(4px)로
                       통째로 다음 줄에 내려간다(글자 중간 잘림 0 · 360px 은 지금처럼 3+1 두 줄).
                    v23.127 ④ — Gemini: '배지 4개 좌우 여백이 빡빡하다'. 좌우 패딩 4px → 6px(px-1.5) · 줄 좌우도 −mx-2 로 4px 더 넓혀(390 348px)
                    Google 배지(319px)까지 한 줄에 여유 있게 들어가게 한다. 360px 이하(max-[380px])는 기존 px-1·mx-0 그대로(3+1 두 줄). */}
                <div className="mb-0.5 -mx-2 flex flex-wrap items-center gap-x-0.5 gap-y-1 max-[380px]:mx-0" data-testid="map-badges">
                  <button
                    type="button"
                    aria-expanded={badgeDetail === 'source'}
                    onClick={() => toggleBadge('source')}
                    className={`relative shrink-0 whitespace-nowrap rounded-full bg-[#F2F4F6] px-1.5 py-0 text-[12px] font-bold tracking-tight text-ink-soft after:absolute after:-bottom-[13px] after:-top-[4px] after:left-0 after:right-0 after:content-[''] max-[380px]:px-1 ${badgeDetail === 'source' ? 'ring-1 ring-brand/40' : ''}`}
                    title={trText(sourceDetail.ko, sourceDetail.en)}
                    data-testid="map-badge-source"
                  >
                    {/* v23.67 ② — 펼침 배지가 한 줄에 들어가도록 출처 표기를 'OSM' 으로 줄인다.
                        전체 이름(OpenStreetMap)과 근거는 title·누르면 열리는 근거 상자에 그대로 있다. */}
                    {trText('지도', 'Map')} · {activeMap === 'google' ? trText('구글', 'Google') : activeMap === 'kakao' ? trText('카카오', 'Kakao') : 'OSM'}
                  </button>
                  <button
                    type="button"
                    aria-expanded={badgeDetail === 'eta'}
                    onClick={() => toggleBadge('eta')}
                    className={`relative shrink-0 whitespace-nowrap rounded-full bg-[#F2F4F6] px-1.5 py-0 text-[12px] font-bold tracking-tight text-ink-soft after:absolute after:-bottom-[13px] after:-top-[4px] after:left-0 after:right-0 after:content-[''] max-[380px]:px-1 ${badgeDetail === 'eta' ? 'ring-1 ring-brand/40' : ''}`}
                    title={trText(BADGE_DETAIL.eta.ko, BADGE_DETAIL.eta.en)}
                    data-testid="map-badge-eta"
                  >
                    {trText('이동시간 · 추정', 'Walk time · est.')}
                  </button>
                  <button
                    type="button"
                    aria-expanded={badgeDetail === 'place'}
                    onClick={() => toggleBadge('place')}
                    className={`relative shrink-0 whitespace-nowrap rounded-full bg-[#F2F4F6] px-1.5 py-0 text-[12px] font-bold tracking-tight text-ink-soft after:absolute after:-bottom-[13px] after:-top-[4px] after:left-0 after:right-0 after:content-[''] max-[380px]:px-1 ${badgeDetail === 'place' ? 'ring-1 ring-brand/40' : ''}`}
                    title={trText(BADGE_DETAIL.place.ko, BADGE_DETAIL.place.en)}
                    data-testid="map-badge-place"
                  >
                    {trText('장소 · 이름·좌표', 'Place · name & pin')}
                  </button>
                  <button
                    type="button"
                    aria-expanded={badgeDetail === 'transit'}
                    onClick={() => toggleBadge('transit')}
                    className={`relative shrink-0 whitespace-nowrap rounded-full bg-[#FFF7E8] px-1.5 py-0 text-[12px] font-bold tracking-tight text-[#7A5200] after:absolute after:-bottom-[13px] after:-top-[4px] after:left-0 after:right-0 after:content-[''] max-[380px]:px-1 ${badgeDetail === 'transit' ? 'ring-1 ring-[#7A5200]/40' : ''}`}
                    title={trText(BADGE_DETAIL.transit.ko, BADGE_DETAIL.transit.en)}
                    data-testid="map-badge-transit"
                  >
                    {trText('대중교통 · 앱에서', 'Transit · via apps')}
                  </button>
                </div>
                {badgeDetail && (
                  <p
                    className="mt-0.5 rounded-lg bg-[#F7F8FA] px-2.5 py-0.5 text-[12px] leading-[17px] text-ink-soft"
                    data-testid="map-badge-detail"
                    data-badge={badgeDetail}
                    role="status"
                  >
                    {/* v23.119 ③ — 근거 상자 간격을 넓히고 핵심 제약 문장만 굵게(innerText 는 원문 그대로). */}
                    <BadgeDetailText
                      text={badgeDetail === 'source' ? trText(sourceDetail.ko, sourceDetail.en) : trText(BADGE_DETAIL[badgeDetail].ko, BADGE_DETAIL[badgeDetail].en)}
                      strong={
                        badgeDetail === 'source'
                          ? trText(
                              activeMap === 'basic' && storedChoice !== 'basic'
                                ? '거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'
                                : '영업시간·평점은 담기지 않아요.',
                              activeMap === 'basic' && storedChoice !== 'basic'
                                ? 'Distances and walk times are estimates, and hours and ratings are not included.'
                                : 'Hours and ratings are not included.',
                            )
                          : badgeDetail === 'eta'
                            ? trText('직선거리와 도보 시속 4km로 어림한 값이에요', 'Straight-line distance at 4 km/h walking')
                            : badgeDetail === 'place'
                              ? trText('영업시간·평점·사진은 담기지 않아요.', 'hours, ratings and photos are not included.')
                              : trText('대중교통 경로는 계산하지 않아요', 'Transit routes are not computed')
                      }
                    />
                  </p>
                )}
                {/*
                 * v23.137 ① — 디자인·UI 개편 5탄(03c 펼침 정보 묶기): 안내 문구 한 줄(map-note-default-line)을
                 * 길찾기 도크(파란 상자) 안에서 빼내 **근거 묶음(배지·근거 상자) 바로 아래**로 올린다.
                 * 이제 펼침은 두 묶음으로만 읽힌다 — ① 지도 자료·근거(배지 4개 + 근거/도움 한 줄) ② 길찾기 도크
                 * (도보 추정 + 외부 지도 길찾기 · 지도 앱으로). 파란 도크에는 행동만 남고, 설명 글은 근거 곁에 선다.
                 * 문구·testid·배지 4개·도크·구간 칩 계약은 그대로다(안내 문구는 근거 상자가 열리면 예전처럼 거둔다). */}
                {!badgeDetail && (
                  <>
                    <p className="mt-0 text-balance text-[12px] leading-snug text-ink-soft" data-testid="map-note-default-line">
                      {trText(
                        '번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀',
                        'Tap a pin for details · tap a badge for its basis · 📝 marks a memo pin',
                      )}
                    </p>
                    {/* v23.148 ① — 추정 근거는 접이식 '지도 안내' 안 이 한 줄에만 둔다(헤더 칩·도크 줄·구간 칩 배지의 3중 반복을 통합). */}
                    <p className="mt-0 text-[12px] leading-snug text-ink-soft" data-testid="map-note-estimate">
                      {trText(
                        '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요',
                        'Walk times are estimated from straight-line distance at 4 km/h',
                      )}
                    </p>
                  </>
                )}
                {/*
                 * v23.53 ② — 근거 박스가 열렸을 때는 기본 안내 줄을 거둔다(문장 중복 방지).
                 * v23.73 ① — 기본 안내 줄은 이제 접힌 메타 본문 안에만 있다(접힌 상태의 기본 화면을 가볍게).
                 * v23.87 ④ — 기본 안내 줄과 4km/h 어림값 줄을 **같은 톤·같은 밀도**(12px · ink-mute ·
                 * 배경 상자 없음)의 각주 묶음으로 통일한다.
                 * v23.88 ② — 각주 묶음(map-note-footnotes)을 메타 펼침 밖으로 꺼내 **접힌 상태에서도**
                 * 4km/h 어림값과 외부 지도 길찾기 링크(map-external-directions)를 상시 보여 준다.
                 * '직선거리 옆 외부 지도 길찾기 고정 · 4km/h 각주와 대중교통 미계산 각주를 길찾기 CTA와 한 묶음'
                 * (Claude Haiku 5.5 제안). 기본 줄만 펼침에서 보인다.
                 */}
              </div>
            )}
            <div className="mt-0">
            <div className="mt-0 rounded-[14px] bg-[#F4F9FF] px-1 pb-0 pt-0 ring-1 ring-inset ring-[#E3EDFB]" data-testid="map-directions-dock">
              <div className="space-y-0 text-[12px] leading-snug text-ink-soft" data-testid="map-note-footnotes">
                {/* v23.119 ① — 핀 1곳 힌트는 카드 헤더 바로 아래(map-single-place-hint)로 옮겼다. */}
                {/*
                 * v23.94 ① — 지도 하단 안내 4단(폴백 스트립 · 지도 안내 토글 · 4km/h 각주 · 한계 줄)을 줄인다(외부 평가 Gemini Pro).
                 * v23.89 의 두 줄 각주(도보 4km/h 어림값 / 구간을 누르면 지도 앱 길찾기 · 대중교통·운전 미계산)를
                 * 한 줄 '도보 4km/h 추정 · 구간 탭 시 길찾기'로 합쳐 지도 개방감을 돌려준다(360px 에서도 한 줄, 옆의 '외부 지도 길찾기' 알약이 어디로 가는지 말한다).
                 * 대중교통·운전을 계산하지 않는다는 사실은 '대중교통 · 앱에서' 배지 근거가 그대로 말한다.
                 */}
                <div className="mt-0 flex items-center gap-x-1">
                  <div className="min-w-0 flex-1">
                    {/* v23.148 ① — '도보 4km/h 추정' 문구는 접이식 '지도 안내'(map-note-estimate)로 옮겼다. 도크에는 행동 힌트만 남긴다. */}
                    {/* v23.153 ① — 1곳(구간 0개)일 때는 '구간 탭 시 길찾기' 라고 말하지 않는다(탭할 구간이 없다).
                        구간이 있을 때만 '구간 탭 시 길찾기', 1곳이면 '구간 길찾기는 2곳부터' 로 정직하게 분기한다. */}
                    <p id="map-note-detail" className="mt-0 text-balance text-[12px] leading-snug text-ink-soft" data-testid="map-note-detail" role="note">
                      <span className="text-[12px] leading-snug text-ink-soft" data-testid="map-transit-limit" title={
                        singlePlace
                          ? trText('장소 1곳 · 구간 길찾기는 2곳부터 · 이동시간은 직선거리 환산 어림값', '1 place · leg directions from 2 places · times are straight-line conversions')
                          : trText('구간 칩을 한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기 · 직선거리 환산 어림값(도보 4km/h · 차로·대중교통은 평균 속도) · 실제 경로 아님', 'Tap a leg chip once to highlight it on the map, again for map-app directions · converted from straight-line distance (4 km/h walking; average speeds for car and transit) · not a real route')
                      }>
                        {/* v23.181 ② — v23.179 2탭 토글(첫 탭=지도 강조 · 같은 칩 한 번 더=외부 길찾기)과 문구를 맞춘다.
                            '구간 탭 시 길찾기'는 한 번 탭에 바로 길찾기가 열리는 것으로 읽혔다(Gemini 중간 지적).
                            강조 중 문구도 360px 한 줄에 들어가도록 '강조 중 · 한 번 더 누르면 길찾기'로 줄인다. */}
                        {singlePlace ? trText('구간 길찾기는 2곳부터', 'Leg directions from 2 places') : activeLeg ? trText('강조 중 · 한 번 더 누르면 길찾기', 'Highlighted · tap again for directions') : trText('구간 칩 두 번 탭 시 길찾기', 'tap a leg chip twice for directions')}
                      </span>
                    </p>
                  </div>
                  {/* v23.88 ② — 직선거리 각주 바로 옆에 외부 지도 길찾기 진입을 고정(무료 · 새 창).
                      v23.133 — 옅은 파랑 알약 → 브랜드 채움 알약(대비 4.9:1 · 36px 높이·44px 누름 띠 유지)로 길찾기의 주 행동을 분명히.
                      v23.153 ① — 1곳(구간 0개)이면 알약을 보조 톤(흰 바탕·브랜드 글자) '구글맵에서 열기'로 낮춰 아래 '+ 장소 추가' 주 CTA 와 다투지 않게 한다.
                      구간이 있으면 브랜드 채움 그대로 — 해외는 어떤 앱이 열리는지 '구글맵 길찾기'로 바로 말한다(네이버·카카오 줄이 없는 해외의 앱 단서). */}
                  {googleRoute && (
                    <a
                      href={googleRoute}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="map-external-directions"
                      data-single={singlePlace ? 'true' : 'false'}
                      data-overseas={overseas ? 'true' : 'false'}
                      aria-label={
                        singlePlace
                          ? trText('구글맵에서 이 장소 열기 — 무료 · 새 창', 'Open this place in Google Maps — free · new tab')
                          : overseas
                            ? trText(
                                `Day 전체(첫 장소 → 마지막, 경유지 포함) 구글맵 길찾기 열기 — 무료 · 새 창${routeCoverage.omitted ? ` · 좌표 있는 ${routeCoverage.total}곳 중 ${routeCoverage.included}곳` : ''}`,
                                `Open the whole day (first → last, with stops) in Google Maps — free · new tab${routeCoverage.omitted ? ` · ${routeCoverage.included} of ${routeCoverage.total} places with coordinates` : ''}`,
                              )
                            : trText(
                                `Day 전체(첫 장소 → 마지막, 경유지 포함) 외부 지도 앱 길찾기 열기 — 무료 · 새 창${routeCoverage.omitted ? ` · 좌표 있는 ${routeCoverage.total}곳 중 ${routeCoverage.included}곳` : ''}`,
                                `Open the whole day (first → last, with stops) in a map app — free · new tab${routeCoverage.omitted ? ` · ${routeCoverage.included} of ${routeCoverage.total} places with coordinates` : ''}`,
                              )
                      }
                      title={
                        singlePlace
                          ? trText('무료 · 새 창에서 구글맵으로 이 장소를 열어요', 'Free · opens this place in Google Maps in a new tab')
                          : overseas
                            ? trText(
                                `무료 · 새 창에서 구글맵으로 이 Day 전체(첫 장소 → 마지막) 길찾기를 열어요${routeCoverage.omitted ? ` · 좌표 있는 ${routeCoverage.total}곳 중 앞 ${routeCoverage.included}곳만 연결` : ''}`,
                                `Free · opens directions for this whole day (first → last) in Google Maps in a new tab${routeCoverage.omitted ? ` · links the first ${routeCoverage.included} of ${routeCoverage.total} places with coordinates` : ''}`,
                              )
                            : trText(
                                `무료 · 새 창에서 지도 앱으로 이 Day 전체(첫 장소 → 마지막) 길찾기를 열어요${routeCoverage.omitted ? ` · 좌표 있는 ${routeCoverage.total}곳 중 앞 ${routeCoverage.included}곳만 연결` : ''}`,
                                `Free · opens directions for this whole day (first → last) in a map app in a new tab${routeCoverage.omitted ? ` · links the first ${routeCoverage.included} of ${routeCoverage.total} places with coordinates` : ''}`,
                              )
                      }
                      /* v23.90 ④ — 보이는 높이 30px → 36px(외부 평가 Gemini Pro: 알약이 얇다) + after ±4px = 누름 44px 유지. */
                      className={`relative inline-flex min-h-[36px] shrink-0 items-center gap-0.5 rounded-full px-2.5 py-[4px] text-[12px] font-bold after:absolute after:-bottom-[4px] after:-top-[4px] after:-left-1 after:-right-1 after:content-[''] ${
                        singlePlace
                          ? 'bg-white text-brand-700 ring-1 ring-[#D6E4FA] shadow-[0_1px_2px_rgba(17,24,39,0.05)] active:bg-brand-50'
                          : 'bg-brand-600 text-white shadow-[0_4px_10px_rgba(27,107,232,0.25)] active:bg-brand-700'
                      }`}
                    >
                      {singlePlace ? trText('구글맵에서 열기', 'Open in Google Maps') : overseas ? trText('하루 전체 구글맵', 'Whole day in Google Maps') : trText('외부 지도 길찾기', 'Map app directions')}
                      {/* v23.154 ② — 알약 아이콘은 외부 열기(↗) 의미에 맞는 ArrowUpRight 로(구간 칩의 길찾기 ↱ 와 구분). */}
                      <ArrowUpRight size={10} className="shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
                {/* v23.116 ③ — 외부 지도 앱을 고르는 선택지(네이버·카카오·구글) — 무료 URL 딥링크만 쓴다.
                    기존 '외부 지도 길찾기' 알약(구글맵 · 경유지 포함)은 그대로 두고, 앱을 골라 바로 열 수 있게 한 줄 덧붙인다.
                    v23.117 ① — 해외 일정에도 같은 줄을 두되 구글 하나만 보여 준다(네이버·카카오는 해외 길찾기 없음). */}
                {/* v23.152 ① — 해외는 구글 하나뿐이고 그 주소(googleRoute · 경유지 포함)는 바로 위 도크의
                    '외부 지도 길찾기' 알약과 같다 — 같은 구글 동선을 두 번 보여 주지 않도록 해외에서는 '지도 앱으로' 줄을 접는다.
                    국내는 네이버·카카오·구글 선택지가 있어 그대로 둔다(지도 앱 고르기). */}
                {routeAppLinks.length > 0 && !overseas && (
                  <div className="mt-0 flex items-center gap-1 leading-none" data-testid="map-directions-apps">
                    <span className="shrink-0 text-[12px] leading-snug text-ink-soft">{trText('지도 앱으로', 'Open in')}</span>
                    {routeAppLinks.map((link) =>
                      link.href ? (
                        <a
                          key={link.app}
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          data-testid={`map-directions-app-${link.app}`}
                          aria-label={trText(`${link.label} 앱에서 이 동선 길찾기 — 무료 · 새 창`, `Open this route in ${link.label} — free · new tab`)}
                          title={trText(`${link.label} 앱에서 첫 장소 → 마지막 장소 길찾기(무료 · 새 창)`, `${link.label}: first → last stop directions (free · new tab)`)}
                          className="relative inline-flex min-h-[28px] items-center rounded-full bg-white px-2.5 py-[2px] text-[12px] font-bold leading-none text-brand-700 ring-1 ring-[#D6E4FA] shadow-[0_1px_2px_rgba(17,24,39,0.05)] after:absolute after:-bottom-[8px] after:-top-[8px] after:left-0 after:right-0 after:content-[''] active:bg-brand-50"
                        >
                          {link.short}
                        </a>
                      ) : null,
                    )}
                  </div>
                )}
              </div>
            </div>
              </div>
            {routeCoverage.omitted > 0 && (
              /* v23.176 ① — 구글맵 URL 한도(최대 11곳)를 넘으면 가운데가 조용히 빠지지 않게 한 줄로 알린다.
                 v23.179 ④ — 실제로 빠지는 핀 번호를 그대로 적는다(예: 12곳이면 11번). */
              <p
                className="mt-0.5 px-1 text-[12px] leading-snug text-ink-soft break-keep"
                data-testid="map-route-omitted"
                data-omitted-numbers={routeCoverage.omittedNumbers.join(',')}
              >
                {(() => {
                  const nums = routeCoverage.omittedNumbers;
                  const koList = nums.length ? `${nums.join('·')}번` : `${routeCoverage.omitted}곳`;
                  const enList = nums.length ? `${nums.length === 1 ? 'pin' : 'pins'} ${nums.join(', ')}` : `${routeCoverage.omitted} places`;
                  /* v23.179 ② — 어절 줄바꿈(keep-all)만으로는 '칩으로' 한 단어가 둘째 줄에 홀로 남았다(03-map-12places-390).
                     뜻 단위로 두 줄을 나눠 둔다 — 첫 줄은 이음표(—)까지, 둘째 줄은 'N번 빠짐 · 그 구간은 구간 칩으로'.
                     두 줄을 빈칸으로 이은 innerText 는 이전 문장과 같다. */
                  const head = overseas
                    ? trText(
                        `좌표 있는 ${routeCoverage.total}곳 중 ${routeCoverage.included}곳만 구글맵에 연결 —`,
                        `${routeCoverage.included} of ${routeCoverage.total} places with coordinates linked to Google Maps —`,
                      )
                    : trText(
                        `좌표 있는 ${routeCoverage.total}곳 중 ${routeCoverage.included}곳만 지도 앱에 연결 —`,
                        `${routeCoverage.included} of ${routeCoverage.total} places with coordinates linked to a map app —`,
                      );
                  const tail = trText(
                    `${koList} 빠짐 · 그 구간은 구간 칩으로`,
                    `${enList} left out · use the leg chips for ${nums.length === 1 ? 'that leg' : 'those legs'}`,
                  );
                  return (
                    <>
                      <span className="block" data-omitted-line="1">{head}</span>
                      <span className="block" data-omitted-line="2">{tail}</span>
                    </>
                  );
                })()}
              </p>
            )}
            {(overlapped > 0 || missingCount > 0 || offMap.length > 0) && (
              <div className="mb-1.5 mt-1.5 flex flex-wrap items-center gap-1">
                {overlapped > 0 && (
                  <span
                    className="rounded-full bg-[#EEF5FF] px-2 py-0.5 text-[12px] font-bold text-brand"
                    data-testid="map-note-overlap"
                  >
                    {trText(`같은 자리 ${overlapped}곳은 펼쳐서 표시했어요`, `${overlapped} pins at the same spot are spread out`)}
                  </span>
                )}
                {missingCount > 0 && (
                  <span
                    className="rounded-full bg-[#FFF7E8] px-2 py-0.5 text-[12px] font-bold text-[#7A5200]"
                    data-testid="map-note-missing"
                  >
                    {trText(MAP_TEXT.missingPinChip.ko, MAP_TEXT.missingPinChip.en, { n: missingCount })}
                  </span>
                )}
                {offMap.length > 0 && (
                  <span
                    className="rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[12px] font-bold text-ink-soft"
                    data-testid="map-note-offmap"
                  >
                    {trText(MAP_TEXT.offMapChip.ko, MAP_TEXT.offMapChip.en, { list: offMap.map((o) => o.idx + 1).join('·') })}
                  </span>
                )}
              </div>
            )}
            {/* v23.70 ③ — 길찾기 한계를 지도 카드에 짧게 명시한다(Claude): 외부 앱 버튼의 역할을
                먼저 말하고, 대중교통·운전 시간은 계산하지 않는다는 사실을 바로 뒤에 둔다.
                v23.73 ① — 접힌 메타 밖에서 늘 보이는 자리(토글 바로 아래)로 올렸다. 무료 범위·문구 계약 유지. */}
            {/*
             * v23.73 ① 교차검증 반영 — 한계 줄과 '자세히' 내용은 헤더 아래 늘 보이는 자리다.
             * v23.88 ② — 한계 줄은 map-note-footnotes 묶음 안으로 들어가 4km/h 각주·외부 지도 길찾기와 한데 놓인다.
             */}
            {missingCount > 0 && (
              <p className="mt-1 text-[12px] leading-snug text-ink-soft">
                {trText('· 장소를 눌러 지도 위치를 지정하면 지도·거리에 함께 나와요', '· Tap a place and set its map pin to include it here')}
              </p>
            )}
          </div>
        </div>
      )}

      {show && segments.length > 0 && (
        /*
         * v23.141 ① — 구간 칩 4줄(173px) → 가로 스크롤 한 줄(44px · 129px 절감).
         * 한 줄에 보이는 건 첫 구간뿐이고 오른쪽 끝에 다음 칩이 살짝 걸쳐 '옆으로 넘길 수 있다'는 신호를 준다.
         * 보이는 높이 32px·누름 띠 ±6px(44px)는 그대로 — 컨테이너 위아래 여백을 6px(py-1.5)로 맞춰
         * 가로 스크롤 컨테이너(overflow-x-auto)가 누름 띠를 위아래로 자르지 않게 한다(32+6+6=44).
         * 스크롤바는 숨기고(firefox·webkit) 칩마다 snap-start 로 한 칸씩 멈춘다. overscroll-x-contain 으로
         * 끝에서 브라우저 뒤로가기 제스처를 막는다(touch-pan-x 는 세로 스크롤을 막으므로 쓰지 않는다 — Gemini [하] 부분 반영 ·
         * 칩 줄은 지도 위가 아니라 아래라 지도 팬과도 겹치지 않는다).
         */
        <div className="relative" data-testid="route-map-segments-wrap">
          <div
            ref={segsRef}
            className="flex snap-x snap-proximity gap-1.5 overflow-x-auto overscroll-x-contain border-t border-[#F2F4F6] px-3 py-2 max-[380px]:py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            data-testid="route-map-segments"
            data-seg-more={segMore ? 'true' : 'false'}
            aria-label={trText('구간별 거리와 길찾기 — 옆으로 넘겨 보기', 'Leg distances and directions — swipe sideways')}
          >
            {segments.map((seg) => {
              /* v23.165 ③ — 구간 칩을 두 줄로: 윗줄 '1→2 직선 약 450m'(한정어 '직선' 복원) · 아랫줄 '도보 약 7~8분'.
                 폭이 157px→약 128px 로 줄어 360px 한 줄에 두 구간이 들어가고 페이드·힌트가 둘째 칩을 가리지 않는다. */
              const gp = shortRouteGapParts(seg.km, seg.fromTitle, seg.toTitle);
              const both = [realCoordsOf(seg.fromItem), realCoordsOf(seg.toItem)];
              const legActive = Boolean(activeLeg && activeLeg.fromId === seg.fromItem.id && activeLeg.toId === seg.toItem.id);
              /* v23.179 ③ — 구간 칩 UX: v23.177 까지는 '누르는 동안만 강조 → 떼면 바로 외부 길찾기'
                 라서 실수로 외부 앱으로 튀기 쉬웠다(3자 평가 제안). 이제 **첫 탭 = 이 구간 강조**(지도에 두 핀·구간선),
                 **같은 칩을 한 번 더 = 외부 길찾기 열기**다. 다른 칩을 누르면 강조가 그 구간으로 옮겨간다.
                 키보드 Enter 도 같은 두 단계를 따른다. */
              const onSegClick = (e: ReactMouseEvent<HTMLAnchorElement>) => {
                /* v23.179 교차리뷰 반영 — 키보드 Enter(e.detail === 0)도 같은 두 단계(강조 → 한 번 더 길찾기)를
                   따르게 한다(키보드 사용자만 강조에 닿지 못하던 비대칭 제거). */
                if (legActive) return;
                e.preventDefault();
                if (both[0] && both[1]) {
                  setActiveLeg(selectLegOf(seg.fromItem, seg.toItem, both[0], both[1]));
                }
              };
              return (
            <a
              key={`${seg.from}-${seg.to}`}
              href={directionsUrl(
                { title: seg.fromItem.title, address: seg.fromItem.address, lat: realCoordsOf(seg.fromItem)?.[0], lng: realCoordsOf(seg.fromItem)?.[1] },
                { title: seg.toItem.title, address: seg.toItem.address, lat: realCoordsOf(seg.toItem)?.[0], lng: realCoordsOf(seg.toItem)?.[1] },
                { km: seg.km },
              )}
              target="_blank"
              rel="noreferrer"
              onClick={onSegClick}
              className={`relative inline-flex min-h-[32px] shrink-0 snap-start items-center gap-1 whitespace-nowrap rounded-full bg-brand-50/70 px-2 py-1 text-[12px] font-semibold text-brand-700 after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] ${legActive ? 'ring-2 ring-brand/60' : ''}`}
              data-testid="route-map-seg"
              data-leg-active={legActive ? 'true' : undefined}
              data-gap-main={gp.main}
              aria-label={
                legActive
                  ? trText(
                      `${seg.fromTitle}에서 ${seg.toTitle}까지 이 구간 강조 중 · 다시 누르면 이 구간 실제 길찾기 열기`,
                      `Highlighted leg ${seg.fromTitle} to ${seg.toTitle} · press again to open real directions for this leg`,
                    )
                  : trText(
                      `${seg.fromTitle}에서 ${seg.toTitle}까지 이 구간 추정 ${routeGapLabel(seg.km, seg.fromTitle, seg.toTitle)} · 누르면 지도에 이 구간 강조(한 번 더 누르면 길찾기 열기)`,
                      `This leg: estimated ${routeGapLabel(seg.km, seg.fromTitle, seg.toTitle)} from ${seg.fromTitle} to ${seg.toTitle} · tap to highlight this leg on the map (tap again to open directions)`,
                    )
              }
              title={
                legActive
                  ? trText('이 구간 강조 중 · 한 번 더 누르면 이 구간 실제 길찾기 열기 · 실제 이동시간 아님(직선거리 환산)', 'This leg is highlighted · press again to open real directions for this leg · not a real travel time (straight-line estimate)')
                  : trText('이 구간 · 실제 이동시간 아님 · 직선거리 추정(도보 시속 4km 기준) · 차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있음 · 한 번 누르면 지도에 이 구간 강조 · 한 번 더 누르면 이 구간 실제 길찾기 열기', 'This leg · Not a real travel time · Straight-line estimate at 4 km/h walking · car and transit convert average speeds · may differ from the real route · tap once to highlight this leg, tap again to open real directions for this leg')
              }
            >
              <span className="flex flex-col items-start leading-[15px]">
                {/* v23.164 ⑤ — 360px 에서도 구간 거리가 힌트 버튼·페이드에 가리지 않게 짧은 라벨을 쓴다. 전체 문구는 aria·title. */}
                <span className="text-[12px] font-bold" data-testid="route-map-seg-main">{seg.from}→{seg.to} {gp.main}</span>
                {gp.sub && <span className="text-[12px] font-semibold leading-[15px] text-brand-700" data-testid="route-map-seg-sub">{gp.sub}</span>}
              </span>
              {/* v23.148 ① — 구간마다 붙던 점선 '4km/h 추정' 배지를 걷었다(칩마다 반복 → 지도 안내 한 곳으로 통합).
                  추정 근거는 칩의 title·aria 와 '지도 안내'의 map-note-estimate 가 그대로 말한다. */}
              <CornerUpRight size={10} aria-hidden />
            </a>
              );
            })}
          </div>
          {/* v23.142 ② — 오른쪽 페이드 마스크(더 넘길 구간이 있을 때만 · 지도 조작을 가로채지 않는다).
              v23.157 ④ — 힌트 버튼(32px)이 가리던 36px 마스크를 64px(w-16)로 넓혀, 완전히 안 보이던
              오른쪽 경계 그라데이션이 버튼 왼쪽에 보이게 했다(03-map-multi '2→3' 칩이 직선으로 잘려 보이던 지적). */}
          <span
            aria-hidden="true"
            data-testid="route-map-segments-fade"
            data-visible={segMore ? 'true' : 'false'}
            className={`pointer-events-none absolute inset-y-0 right-0 w-16 rounded-r-[6px] bg-gradient-to-l from-white via-white/90 to-transparent transition-opacity duration-150 dark:from-[#242C37] dark:via-[#242C37]/90 ${
              segMore ? 'opacity-100' : 'opacity-0'
            }`}
          />
          {/* v23.142 ② — 첫 방문 1회 '옆으로 넘겨 보기' 힌트 칩(행 높이 45px 안 · 누르면 오른쪽으로 넘겨 준다). */}
          {segMore && segHint && (
            <button
              type="button"
              onClick={scrollSegsNext}
              className="absolute right-1 top-1/2 inline-flex h-7 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-700 shadow-[0_2px_8px_rgba(17,24,39,0.12)] ring-1 ring-[#DCE9FF] after:absolute after:-bottom-[8px] after:-top-[8px] after:inset-x-0 after:content-[''] dark:bg-[#242C37] dark:text-brand-200 dark:ring-white/20"
              data-testid="route-map-segments-hint"
              aria-label={trText('구간 더 보기 — 옆으로 넘겨 보기', 'More legs — swipe sideways')}
              title={trText('옆으로 넘겨 보기', 'Swipe sideways for more legs')}
            >
              {/* v23.142 ② 보정 — 글자 힌트('옆으로 넘겨 보기' 104px → '옆으로' 58px)는 라이브 첫 칩이 길면 '4km/h 추정' 배지(오른끝 314)를
                  가렸다(실측 hint.l 309). 페이드(36px) 안에 드는 화살표 버튼(32×28 · 오른끝 369 · 왼끝 337)만 두어 배지를 가리지 않는다.
                  문구는 aria-label·title 로 전한다. */}
              <ChevronRight size={16} aria-hidden="true" strokeWidth={2.5} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
