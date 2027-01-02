import { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Check, ChevronDown, ChevronUp, Info, Loader2, MapPin, Plus, Search, Sparkles, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { MapView } from './MapView';
import { MapProviderSwitch } from './MapProviderSwitch';
import { MapAutoNotice } from './MapAutoNotice';
import { MapResizeHandle, useMapHeight } from './MapResizeHandle';
import { withEulReul } from '../../lib/format';
import type { MapMarker } from './LeafletMap';
import { db } from '../../services/db';
import { areaCenter, localizePlace, nearbyPlaces, searchPlaces, type PlaceResult } from '../../data/places';
import { reverseGeocode, searchKakaoContextual, type GeoResult, type KakaoResult } from '../../lib/geocode';
import { type PhotonResult } from '../../lib/photon';
import { searchOverseasPlaces } from '../../lib/overseasSearch';
import { resolvePlaceSearchContext } from '../../lib/placeSearchContext';
import { placePhotoKey } from '../../lib/placePhoto';
import { usePlaceThumbnails } from '../../hooks/usePlaceThumbnails';
import { PlaceThumb } from '../place/PlaceThumb';
import { PlaceDetailSheet } from '../place/PlaceDetailSheet';
import type { WikidataResult } from '../../lib/wikidata';
import { googleMapsAvailable, kakaoMapsAvailable, useEffectiveMapChoice, type MapChoice } from '../../lib/mapProvider';
import { MAP_TEXT, placeSourceLabel } from '../../lib/mapCopy';
import { MapOpenRow } from './MapOpenRow';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  type ItemCategory,
  type Plan,
  type PlanItem,
  type SavedPlace,
} from '../../types';
import { addDays, dayCount, formatShort } from '../../lib/date';
import { toTimeInputValue } from '../../lib/timeOrder';
import { categoryLabel, useLang, useTranslate } from '../../lib/i18n';
import { anyOverseas, dayCoords, destinationOverseas, isKoreaPoint } from '../../lib/mapScope';
import { guessCategory } from '../../lib/placeCategory';
import { regionFromAddress } from '../../lib/region';
import { OPTIMISTIC_DELETE_MS, createOptimisticDeleteQueue } from '../../lib/optimisticDelete';

type Suggestion =
  | (PlaceResult & { source: 'local' })
  | (GeoResult & { category?: ItemCategory })
  | (KakaoResult & { category?: ItemCategory })
  | (PhotonResult & { category?: ItemCategory })
  | (WikidataResult & { category?: ItemCategory });

/** 메모 핀 빠른 프리셋 — 상호가 없는 위치에 남기는 짧은 메모 */
const MEMO_PRESETS: { emoji: string; ko: string; en: string }[] = [
  { emoji: '📸', ko: '사진 포인트', en: 'Photo spot' },
  { emoji: '☕', ko: '10분 휴식', en: '10-min break' },
  { emoji: '🤝', ko: '미팅 장소', en: 'Meeting point' },
  { emoji: '🌇', ko: '노을 명당', en: 'Sunset spot' },
  { emoji: '🚻', ko: '화장실', en: 'Restroom' },
  { emoji: '🚕', ko: '택시 승강장', en: 'Taxi stand' },
];

/** 같은 장소인지 비교하는 열쇠 — 보관함에 이미 담긴 곳은 '담김 ✓'로 보여 준다. */
export function stashKeyOf(name: string, lat?: number | null, lng?: number | null): string {
  const normalized = (name ?? '').replace(/\s+/g, '').toLowerCase();
  if (typeof lat === 'number' && typeof lng === 'number') return `${normalized}@${lat.toFixed(3)},${lng.toFixed(3)}`;
  return normalized;
}

export function MapPickerSheet({
  open,
  mode,
  plan,
  dayIndex = 1,
  defaultTime = '10:00',
  boardId,
  ensureBoardId,
  planItems = [],
  existingMarkers = [],
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: 'plan' | 'stash';
  plan?: Plan | null;
  /** 일정의 전체 장소 — 시트에서 고른 Day 의 국내·해외를 판별해 지도를 자동 전환한다. */
  planItems?: PlanItem[];
  dayIndex?: number;
  defaultTime?: string;
  boardId?: string;
  /** 보관함 보드가 하나도 없을 때 기본 보관함을 만들고 그 id 를 돌려준다. */
  ensureBoardId?: () => Promise<string>;
  existingMarkers?: MapMarker[];
  onClose: () => void;
  onSaved: (result: { name: string; day: number }) => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const lang = useLang();
  /** 손가락·마우스로 조절한 지도 높이(기기 저장) */
  const [mapHeight, setMapHeight, resetMapHeight] = useMapHeight('moaplan.mapHeight.picker', 264);
  const canSwitchMap = googleMapsAvailable() || kakaoMapsAvailable();
  const days = plan ? dayCount(plan.start_date, plan.end_date) : 1;
  const baseCenter = useMemo(() => areaCenter(plan?.destination ?? ''), [plan?.destination]);

  const [center, setCenter] = useState({ lat: baseCenter.lat, lng: baseCenter.lng });
  /** 지도 배율 — 확대·축소하거나 다른 지도로 바꿔도 보던 배율을 유지한다. */
  const [mapZoom, setMapZoom] = useState(baseCenter.zoom);
  const [pick, setPick] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<ItemCategory>('sight');
  const [memo, setMemo] = useState('');
  const [cost, setCost] = useState('');
  const [region, setRegion] = useState('');
  const [time, setTime] = useState(() => toTimeInputValue(defaultTime) || '10:00');
  /**
   * 시트를 열 때의 기본 시간 — 다른 곳에서 항목이 추가돼 defaultTime 이 바뀌어도
   * 입력 중인 이름·시간을 리셋하지 않는다. (예전에는 defaultTime 이 의존성에 있어서
   * 검색 결과를 ＋로 하나 담는 순간 시간이 10:30 으로 되돌아갔다 — v22.8 수정)
   */
  const initialTimeRef = useRef(toTimeInputValue(defaultTime) || '10:00');
  initialTimeRef.current = toTimeInputValue(defaultTime) || '10:00';
  const [day, setDay] = useState(dayIndex);
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<Suggestion[]>([]);
  const [searchSource, setSearchSource] = useState<'kakao' | 'photon' | 'osm' | ''>('');
  const [searching, setSearching] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickedPlaceId, setPickedPlaceId] = useState('');
  /** 장소 / 메모 핀 — 메모 핀은 상호가 없어도 위치와 짧은 메모만으로 일정이 된다. */
  const [pinMode, setPinMode] = useState<'place' | 'memo'>('place');
  /** 저장한 '내 장소' 목록 */
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  /**
   * v23.203 ③ — 내 저장 장소 삭제 실행 취소 큐(토요 컨설팅 Q4): 8초 지연 커밋·연속 N·pagehide 확정.
   * 실패하면 내 장소 목록을 다시 불러와 화면을 맞춘다.
   */
  const savedRankRef = useRef<Map<string, number>>(new Map());
  const savedQueueRef = useRef<ReturnType<typeof createOptimisticDeleteQueue<SavedPlace>> | null>(null);
  if (!savedQueueRef.current) {
    savedQueueRef.current = createOptimisticDeleteQueue<SavedPlace>({
      commit: (place) => db.deleteSavedPlace(place.id),
      onError: (_place, error) => {
        toast.show(error instanceof Error ? error.message : tr('지우지 못했어요.', "Couldn't remove it."), 'error');
        void db
          .listSavedPlaces()
          .then((rows) => {
            const pending = new Set(savedQueueRef.current?.keys() ?? []);
            setSavedPlaces(pending.size > 0 ? rows.filter((r) => !pending.has(r.id)) : rows);
          })
          .catch(() => undefined);
      },
      onUndo: (items) => {
        setSavedPlaces((prev) => {
          const have = new Set(prev.map((r) => r.id));
          const add = items
            .filter((it) => !have.has(it.id))
            .sort((a, b) => (savedRankRef.current.get(a.id) ?? 1e9) - (savedRankRef.current.get(b.id) ?? 1e9));
          if (add.length === 0) return prev;
          const next = [...prev];
          add.forEach((it) => {
            const pos = Math.min(savedRankRef.current.get(it.id) ?? next.length, next.length);
            next.splice(pos, 0, it);
          });
          return next;
        });
      },
    });
  }
  useEffect(
    () => () => {
      savedQueueRef.current?.dispose();
    },
    [],
  );
  /** 이번에 추가하면서 '내 장소'에도 저장할지 */
  const [saveToMine, setSaveToMine] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState('');
  /** 보관함 모드 — 이번에 검색에서 1탭으로 담은 곳(목록에 '담김 ✓' 표시) */
  const [stashAdded, setStashAdded] = useState<string[]>([]);
  /** 보관함 모드 — 장소명을 누르면 여는 장소 설명 시트(담기는 ＋ 버튼으로만). */
  const [detailSuggestion, setDetailSuggestion] = useState<Suggestion | null>(null);
  /** 보관함 모드 — 주소·카테고리·메모 등 부가 입력은 접어 두고 필요할 때만 펼친다. */
  const [showDetails, setShowDetails] = useState(false);
  const nameTouched = useRef(false);

  /**
   * 대상 Day 의 국내·해외 판별.
   * - 그 Day 의 장소(좌표가 비면 목적지 기반 추정 좌표) + 보관함 핀 + 방금 찍은 핀 중
   *   해외 좌표가 하나라도 있으면 해외 → 카카오맵 탭을 숨기고 구글맵으로 자동 전환.
   * - 아무 좌표도 없으면 일정 목적지(보관함은 초기 중심)로 판단한다.
   */
  const dayItems = useMemo(
    () => (plan && planItems.length > 0 ? planItems.filter((item) => item.day_index === day) : []),
    [plan, planItems, day],
  );
  const overseas = useMemo(() => {
    const points: Array<{ lat: number; lng: number }> = [];
    if (plan && dayItems.length > 0) points.push(...dayCoords(plan, dayItems));
    points.push(...existingMarkers);
    if (pick) points.push(pick);
    if (points.length > 0) return anyOverseas(points);
    return plan ? destinationOverseas(plan.destination) : !isKoreaPoint(center);
  }, [plan, dayItems, existingMarkers, pick, center]);
  const mapChoice = useEffectiveMapChoice(overseas);
  const [activeMap, setActiveMap] = useState<MapChoice | null>(null);

  /**
   * 검색 기준(v22.9) — 여행 도시 + 고른 Day 의 장소 좌표.
   * 지도 초기 중심도 '그날 동선'이 있으면 거기서 시작한다(빈 Day 면 여행 도시).
   */
  const searchContext = useMemo(
    () =>
      resolvePlaceSearchContext({
        destination: plan?.destination ?? '',
        destinationMeta: plan?.destination_meta ?? null,
        dayItems,
        dayNumber: day,
      }),
    // dayItems 는 day 에 따라 이미 바뀐다.
    [plan?.destination, plan?.destination_meta, dayItems, day],
  );

  useEffect(() => {
    if (!open) return;
    setName('');
    setAddress('');
    setMemo('');
    setCost('');
    setQuery('');
    setRemote([]);
    setPick(null);
    setGeoLoading(false);
    setSaving(false);
    setCategory(mode === 'stash' ? 'food' : 'sight');
    setTime(initialTimeRef.current);
    setDay(dayIndex);
    setRegion('');
    const openCenter = searchContext.center ?? baseCenter;
    setCenter({ lat: openCenter.lat, lng: openCenter.lng });
    setMapZoom(baseCenter.zoom);
    setPickedPlaceId('');
    setPinMode('place');
    setSaveToMine(false);
    setQuickBusyId('');
    setStashAdded([]);
    setShowDetails(false);
    setDetailSuggestion(null);
    nameTouched.current = false;
    // 시간·Day 는 '열 때'의 값만 쓴다. defaultTime/dayIndex 가 바뀌었다고 폼을 비우면,
    // 지도에서 고른 장소와 시간이 사라져 시간을 고칠 수 없는 것처럼 보인다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, baseCenter.lat, baseCenter.lng]);

  // 내가 저장한 장소 — 시트를 열 때 한 번 불러온다(실패해도 지도·검색은 그대로 동작).
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void db
      .listSavedPlaces()
      .then((rows) => {
        if (!alive) return;
        const pending = new Set(savedQueueRef.current?.keys() ?? []);
        setSavedPlaces(pending.size > 0 ? rows.filter((r) => !pending.has(r.id)) : rows);
      })
      .catch(() => {
        if (alive) setSavedPlaces([]);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const localResults = useMemo(() => searchPlaces(query, 5), [query]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) {
      setRemote([]);
      setSearchSource('');
      setSearching(false);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const near = { lat: center.lat, lng: center.lng };
      // 국내 Day 는 카카오 키워드 검색이 1순위(상호명·도로명 주소).
      // 해외 Day 이거나 카카오가 0건·실패면 OSM(전세계)으로 넘어간다.
      let rows: Suggestion[] = [];
      let source: 'kakao' | 'photon' | 'osm' = 'osm';
      // 국내 Day 는 카카오 키워드 검색이 1순위 — 지도 중심(그날 동선) 주변을 먼저, 전국 결과도 함께.
      if (!overseas) {
        rows = await searchKakaoContextual(q, { center: near });
        source = 'kakao';
      }
      // 해외(또는 카카오가 0건) — 한국어 질의를 Photon·Nominatim·Wikidata에서 동시에 찾고,
      // 결과가 부족하면 Gemini가 한국어 이름을 현지어·영문명으로 바꿔 한 번 더 찾는다.
      if (rows.length === 0) {
        const found = await searchOverseasPlaces({
          query: q,
          center: near,
          destination: plan?.destination ?? '',
          countryCode: searchContext.countryCode,
        });
        rows = found as Suggestion[];
        if (found.length > 0) {
          source = found[0].source === 'osm' ? 'osm' : 'photon';
          if (found.some((row) => row.source === 'wikidata') && !found.some((row) => row.source === 'osm')) {
            source = 'photon';
          }
        }
      }
      if (!alive) return;
      setRemote(rows);
      setSearchSource(rows.length > 0 ? source : '');
      setSearching(false);
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open, overseas]);

  const handleMapPick = async (lat: number, lng: number) => {
    setPick({ lat, lng });
    setPickedPlaceId('');
    // 주소는 역지오코딩이 돌려줄 때만 채운다.
    // 예전에는 좌표(`64.14596, -21.94210`)를 먼저 넣고 실패하면 그대로 남겨, 타임라인 카드 주소에
    // 위경도가 그대로 찍혔다(v22.6 교차검증 지적). 실패하면 비워 두고 '지도 핀'으로 보여 준다.
    setAddress('');
    setGeoLoading(true);
    // 지도 제공자가 구글맵이면 구글 역지오코딩(도로명 주소) 먼저, 실패하면 OSM.
    const found = await reverseGeocode(lat, lng);
    setGeoLoading(false);
    if (found) {
      setAddress(found.address);
      if (!nameTouched.current || !name.trim()) {
        const generic = /(동|구|시|읍|면|리)$/.test(found.name) || found.name.length <= 2;
        setName(generic ? tr(`${found.name} 근처`, `Near ${found.name}`) : found.name);
      }
      if (mode === 'stash') setRegion((prev) => prev || regionFromAddress(found.address));
    } else if (!nameTouched.current) {
      setName(tr('지도에서 고른 장소', 'Place picked on map'));
    }
  };

  /**
   * 구글맵에서 POI(가게·명소)를 눌렀을 때 — placeId 로 받아온 장소명·주소·좌표를 그대로 채운다.
   * 임의 지점이면 이름·주소가 비어 오므로 역지오코딩으로 넘긴다.
   */
  const handlePlacePick = async (place: {
    lat: number;
    lng: number;
    name?: string;
    address?: string;
    placeId?: string;
  }) => {
    setPickedPlaceId(place.placeId ?? '');
    const placeName = (place.name ?? '').trim();
    const placeAddress = (place.address ?? '').trim();
    if (!placeName && !placeAddress) {
      // Places 상세를 못 받았을 때(Places API 꺼짐 등) — 좌표는 그대로 쓰고 주소·이름은 역지오코딩으로 채운다.
      await handleMapPick(place.lat, place.lng);
      // handleMapPick 이 placeId 를 비우므로 POI 로 찍은 placeId 는 다시 살려 둔다.
      setPickedPlaceId(place.placeId ?? '');
      return;
    }
    setPick({ lat: place.lat, lng: place.lng });
    setAddress(placeAddress);
    setGeoLoading(false);
    if (placeName && (!nameTouched.current || !name.trim())) setName(placeName);
    if (mode === 'stash' && placeAddress) setRegion((prev) => prev || regionFromAddress(placeAddress));
  };

  const selectSuggestion = (row: Suggestion) => {
    setPick({ lat: row.lat, lng: row.lng });
    setPickedPlaceId('');
    setCenter({ lat: row.lat, lng: row.lng });
    setName(row.name);
    setAddress(row.address);
    if (row.source === 'local') setCategory(row.category);
    if (mode === 'stash') setRegion((prev) => prev || regionFromAddress(row.address));
    nameTouched.current = true;
    setQuery('');
    setRemote([]);
  };

  /**
   * 보관함 모드에서 장소명을 누를 때 — 지도만 그 위치로 옮기고 핀을 꽂은 뒤,
   * 장소 설명 시트를 띄운다. **담기지 않는다**(담기는 ＋ 담기 버튼 또는 설명 시트의 버튼으로만).
   * 검색어는 지우지 않아 설명을 닫고 바로 다음 장소를 이어서 고를 수 있다.
   */
  const openStashDetail = (row: Suggestion) => {
    setPick({ lat: row.lat, lng: row.lng });
    setPickedPlaceId('');
    setCenter({ lat: row.lat, lng: row.lng });
    setName(row.name);
    setAddress(row.address);
    if (row.source === 'local') setCategory(row.category);
    setRegion((prev) => prev || regionFromAddress(row.address));
    nameTouched.current = true;
    setDetailSuggestion(row);
  };

  const nearby = useMemo(() => {
    const anchor = pick ?? center;
    // EN 화면에서는 추천 스팟 이름·주소도 영문으로 — 추천 목록은 지도 핀을 옮길 때마다 다시 만든다(v23.11).
    return nearbyPlaces(anchor.lat, anchor.lng, 5).map(localizePlace);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick, center, lang]);

  /** 검색 결과가 없을 때 — 지도 가운데에 바로 핀을 꽂는다(이름만 적으면 저장). */
  const pinCenter = async () => {
    setQuery('');
    setRemote([]);
    setSearchSource('');
    await handleMapPick(center.lat, center.lng);
  };

  /** 저장한 '내 장소'를 골라 폼을 채운다(지도 이동 + 핀). */
  const selectSavedPlace = (place: SavedPlace) => {
    if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return;
    setPick({ lat: place.lat, lng: place.lng });
    setCenter({ lat: place.lat, lng: place.lng });
    setName(place.name);
    setAddress(place.address);
    setMemo(place.memo);
    setCategory(place.category);
    setRegion(place.region);
    setPinMode('place');
    setPickedPlaceId('');
    nameTouched.current = true;
  };

  /** 저장한 '내 장소'를 Day 일정에 1탭으로 넣는다. */
  const quickAddSavedPlace = async (place: SavedPlace) => {
    if (!plan || typeof place.lat !== 'number' || typeof place.lng !== 'number') return;
    setQuickBusyId(place.id);
    try {
      await db.addItem(plan.id, {
        day_index: day,
        time,
        title: place.name,
        category: place.category,
        memo: place.memo,
        address: place.address,
        local_address: place.local_address ?? '',
        cost: 0,
        is_custom_place: true,
        lat: place.lat,
        lng: place.lng,
      });
      toast.show(
        time
          ? tr(`내 장소 '${place.name}'${withEulReul(place.name)} Day ${day} ${time}에 넣었어요.`, `Added “${place.name}” to Day ${day} at ${time}.`)
          : tr(`내 장소 '${place.name}'${withEulReul(place.name)} Day ${day} 맨 뒤에 넣었어요.`, `Added “${place.name}” to the end of Day ${day}.`),
        'success',
      );
      onSaved({ name: place.name, day });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('추가하지 못했어요.', "Couldn't add it."), 'error');
    } finally {
      setQuickBusyId('');
    }
  };

  const removeSavedPlace = (place: SavedPlace) => {
    /* v23.203 ③ — 내 저장 장소 삭제도 8초 실행 취소(토요 컨설팅 Q4). */
    const idx = savedPlaces.findIndex((row) => row.id === place.id);
    setSavedPlaces((prev) => prev.filter((row) => row.id !== place.id));
    savedRankRef.current.set(place.id, idx >= 0 ? idx : savedPlaces.length);
    const queued = savedQueueRef.current?.enqueue(place) ?? 0;
    toast.show(
      tr(`'${place.name}'${withEulReul(place.name)} 내 장소에서 지웠어요`, `Removed “${place.name}” from your places`),
      'success',
      {
        duration: OPTIMISTIC_DELETE_MS,
        action: {
          label: queued > 1 ? tr(`실행 취소 (${queued})`, `Undo (${queued})`) : tr('실행 취소', 'Undo'),
          onClick: () => savedQueueRef.current?.undo(),
        },
      },
    );
  };

  const save = async () => {
    const memoMode = pinMode === 'memo';
    if (!pick) {
      toast.show(
        tr(
          memoMode ? '지도를 탭해 메모를 남길 위치를 먼저 골라 주세요.' : '지도를 탭해 위치를 먼저 골라 주세요.',
          memoMode ? 'Tap the map to pick where the memo goes.' : 'Tap the map to pick a location first.',
        ),
        'error',
      );
      return;
    }
    const finalName = (memoMode ? name.trim() || memo.trim() : name.trim()) || '';
    if (!finalName) {
      toast.show(tr(memoMode ? '메모 내용을 입력해 주세요.' : '장소명을 입력해 주세요.', memoMode ? 'Enter the memo.' : 'Enter a place name.'), 'error');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'plan' && plan) {
        await db.addItem(plan.id, {
          day_index: day,
          // 시간은 선택 — 비워 두면 '시간 미정'으로 그날 맨 뒤에 붙는다.
          time,
          title: finalName,
          category: memoMode ? 'etc' : category,
          memo: memoMode ? memo.trim() || finalName : memo.trim(),
          address: memoMode ? address.trim() : address.trim(),
          cost: memoMode ? 0 : Number(cost.replace(/[^0-9]/g, '')) || 0,
          is_custom_place: false,
          lat: pick.lat,
          lng: pick.lng,
          memo_pin: memoMode,
        });
        // '내 장소'에도 저장 — 다음에 검색 없이 1탭으로 다시 넣을 수 있다.
        let savedToMine = false;
        if (saveToMine && !memoMode) {
          try {
            const saved = await db.addSavedPlace({
              name: finalName,
              category,
              memo: memo.trim(),
              address: address.trim(),
              region: region.trim(),
              lat: pick.lat,
              lng: pick.lng,
            });
            setSavedPlaces((prev) => [saved, ...prev]);
            savedToMine = true;
          } catch {
            toast.show(tr('일정에는 넣었지만 내 장소 저장은 실패했어요.', 'Added to the plan, but saving to your places failed.'), 'error');
          }
        }
        toast.show(
          memoMode
            ? tr(`Day ${day} ${time || '시간 미정'}에 📝 메모 핀 '${finalName}'${withEulReul(finalName)} 남겼어요.`, `Left a memo pin “${finalName}” on Day ${day}.`)
            : time
              ? tr(`Day ${day} ${time}에 '${finalName}'${withEulReul(finalName)} 지도에서 추가했어요.${savedToMine ? ' 내 장소에도 저장했어요.' : ''}`, `Added “${finalName}” to Day ${day} at ${time}.${savedToMine ? ' Saved to your places too.' : ''}`)
              : tr(
                  `'${finalName}'${withEulReul(finalName)} Day ${day} 맨 뒤에 추가했어요. 핸들을 끌어 순서를 바꿔 보세요`,
                  `Added “${finalName}” at the end of Day ${day}. Drag the handle to change the order.`,
                ),
          'success',
        );
      } else {
        // 보드가 하나도 없는 신규 계정 — 저장 전에 '내 보관함'을 만들어 연결한다.
        let targetBoard = boardId;
        if (!targetBoard) {
          if (!ensureBoardId) throw new Error(tr('보관함을 찾을 수 없어요. 보관함 화면에서 보드를 먼저 만들어 주세요.', 'No stash board found. Create a board on the stash screen first.'));
          targetBoard = await ensureBoardId();
        }
        await db.addStash({
          board_id: targetBoard,
          name: finalName,
          region: region.trim() || regionFromAddress(address) || '기타',
          category: memoMode ? 'etc' : category,
          source: memoMode ? '메모 핀' : '지도 핀',
          memo: memo.trim() || (memoMode ? finalName : '지도에서 찍은 장소'),
          cost: memoMode ? 0 : Number(cost.replace(/[^0-9]/g, '')) || 0,
          lat: pick.lat,
          lng: pick.lng,
        });
        toast.show(tr(`'${finalName}'${withEulReul(finalName)} 지도 핀으로 보관함에 저장했어요.`, `Saved “${finalName}” to your stash.`), 'success');
      }
      onSaved({ name: finalName, day });
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
    }
  };

  /** 검색 결과의 ＋ 버튼 — 고르는 즉시 Day 일정에 1탭 추가. */
  const quickAdd = async (row: Suggestion) => {
    if (mode !== 'plan' || !plan) return;
    setQuickBusyId(row.id);
    try {
      const memoMode = pinMode === 'memo';
      const title = (row.name || memo).trim() || tr('메모 핀', 'Memo pin');
      await db.addItem(plan.id, {
        day_index: day,
        time,
        title,
        category: memoMode ? 'etc' : row.category ?? 'sight',
        memo: memoMode ? memo.trim() || title : memo.trim(),
        address: row.address,
        cost: 0,
        is_custom_place: false,
        lat: row.lat,
        lng: row.lng,
        memo_pin: memoMode,
      });
      toast.show(
        tr(`'${title}'${withEulReul(title)} Day ${day} ${time || '시간 미정'}에 바로 추가했어요.`, `Added “${title}” to Day ${day}${time ? ` at ${time}` : ''}.`),
        'success',
      );
      onSaved({ name: title, day });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('추가하지 못했어요.', "Couldn't add it."), 'error');
    } finally {
      setQuickBusyId('');
    }
  };

  const markers: MapMarker[] = existingMarkers;

  /** 보관함에 이미 담긴 곳 — 보드 핀 + 이번에 1탭으로 담은 곳. */
  const stashSavedKeys = useMemo(
    () =>
      new Set([
        ...existingMarkers.map((marker) => stashKeyOf(marker.title ?? '', marker.lat, marker.lng)),
        ...stashAdded,
      ]),
    [existingMarkers, stashAdded],
  );

  /** 검색 결과의 담기 버튼 — 보관함에는 폼 없이 그 자리에서 바로 저장한다(창은 열린 채로). */
  const quickAddStash = async (row: Suggestion) => {
    if (mode !== 'stash') return;
    setQuickBusyId(row.id);
    try {
      let targetBoard = boardId;
      if (!targetBoard) {
        if (!ensureBoardId) throw new Error(tr('보관함을 찾을 수 없어요. 보관함 화면에서 보드를 먼저 만들어 주세요.', 'No stash board found. Create a board on the stash screen first.'));
        targetBoard = await ensureBoardId();
      }
      await db.addStash({
        board_id: targetBoard,
        name: row.name,
        region: regionFromAddress(row.address),
        // 카테고리는 검색 결과·이름에서 짐작하고, 필요하면 '자세히'에서 나중에 고칠 수 있다.
        category: row.category ?? guessCategory(row.name) ?? 'food',
        source: '장소 검색',
        memo: '',
        cost: 0,
        lat: row.lat,
        lng: row.lng,
      });
      setStashAdded((prev) => [...prev, stashKeyOf(row.name, row.lat, row.lng)]);
      toast.show(tr(`‘${row.name}’ 담았어요 · 이 창을 닫지 않고 계속 담을 수 있어요.`, `Saved “${row.name}” — keep adding without closing.`), 'success');
      onSaved({ name: row.name, day });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('담지 못했어요.', "Couldn't save it."), 'error');
    } finally {
      setQuickBusyId('');
    }
  };

  const suggestions: Suggestion[] = [
    ...localResults.map((row) => ({ ...localizePlace(row), source: 'local' as const })),
    ...remote.filter((row) => !localResults.some((local) => Math.abs(local.lat - row.lat) < 0.0002 && Math.abs(local.lng - row.lng) < 0.0002)),
  ];
  const suggestionThumbKey = (row: Suggestion) =>
    placePhotoKey({ name: row.name, lat: row.lat, lng: row.lng, wikidataId: row.source === 'wikidata' ? row.id : undefined });
  // 결과 목록이 바뀌면 이전 썸네일 요청은 취소되고, 사진이 없으면 위치 미니맵으로 폴백한다.
  const { photos: suggestionPhotos, loadingMap: suggestionLoading } = usePlaceThumbnails(
    suggestions.map((row) => ({
      name: row.name,
      lat: row.lat,
      lng: row.lng,
      address: row.address,
      category: row.category,
      wikidataId: row.source === 'wikidata' ? row.id : undefined,
    })),
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={mode === 'plan' ? tr('지도에서 장소 추가', 'Add a place on the map') : tr('지도에서 보관함에 담기', 'Save to the stash from the map')}
      subtitle={
        mode === 'plan'
          ? tr('지도에서 장소를 찾거나 핀을 찍어 추가하세요 · 상호가 없으면 📝 메모 핀 · 지도 높이는 핸들로 조절해요.', 'Search the map or drop a pin · no shop name? use a 📝 memo pin · drag the handle to resize the map.')
          : tr('＋ 담기로 담고, 장소명을 누르면 설명을 볼 수 있어요 · 지도는 탭해서 핀만 찍으면 돼요.', 'Tap ＋ to save, tap a name to see details · tap the map to drop a pin.')
      }
      escapeDisabled={Boolean(detailSuggestion)}
      footer={
        <div className="space-y-1.5">
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={save}
            data-testid="map-picker-save"
          >
            <MapPin size={16} />
            {saving
              ? tr('저장 중…', 'Saving…')
              : mode === 'plan'
                ? pinMode === 'memo'
                  ? tr(`Day ${day} ${time || '시간 미정'}에 메모 핀 남기기`, `Drop a memo pin on Day ${day}`)
                  : tr(`Day ${day} ${time || '시간 미정'} 일정에 추가`, `Add to Day ${day}${time ? ` at ${time}` : ' (time TBD)'}`)
                : tr('이 위치 담기', 'Save this spot')}
          </button>
          <p className="text-center text-[10.5px] text-ink-soft">
            {pick ? `${pick.lat.toFixed(5)}, ${pick.lng.toFixed(5)}` : tr('아직 위치를 고르지 않았어요', 'No location picked yet')} ·
            {/* 지도 제공자는 실제로 그려진 지도(activeMap)를 따른다 — 해외에서 구글맵이 실패해
                기본 지도(OSM)로 폴백했는데 '© Google'로 적히던 표기 불일치(v22.6). */}
            {(activeMap ?? mapChoice) === 'google'
              ? tr('지도 데이터 © Google', 'Map data © Google')
              : (activeMap ?? mapChoice) === 'kakao'
                ? tr('지도 데이터 © Kakao', 'Map data © Kakao')
                : tr('지도 데이터 © OpenStreetMap', 'Map data © OpenStreetMap')}
          </p>
        </div>
      }
    >
      <div className="space-y-3 pb-2" data-testid="map-picker" data-picker-mode={mode} data-picked-place-id={pickedPlaceId} data-pin-mode={pinMode}>
        {mode === 'plan' && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F2F4F6] p-1" role="group" aria-label={tr('추가 방식', 'What to add')}>
            <button
              type="button"
              onClick={() => setPinMode('place')}
              aria-pressed={pinMode === 'place'}
              className={`rounded-lg py-2 text-[12px] font-bold ${pinMode === 'place' ? 'bg-white text-ink shadow-sm' : 'text-ink-mute'}`}
              data-testid="pin-mode-place"
            >
              📍 {tr('장소', 'Place')}
            </button>
            <button
              type="button"
              onClick={() => setPinMode('memo')}
              aria-pressed={pinMode === 'memo'}
              className={`rounded-lg py-2 text-[12px] font-bold ${pinMode === 'memo' ? 'bg-white text-[#6D28D9] shadow-sm' : 'text-ink-mute'}`}
              data-testid="pin-mode-memo"
            >
              📝 {tr('메모 핀', 'Memo pin')}
            </button>
          </div>
        )}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            className="input pl-9 pr-9"
            placeholder={
              pinMode === 'memo'
                ? tr('메모 위치 찾기 (예: 오사카 도톤보리)', 'Find a spot for the memo (e.g. Dotonbori)')
                : overseas
                  ? tr('현지 장소·주소 검색 (예: 하르파)', 'Search places (e.g. Harpa)')
                  : tr('장소·주소 검색 (예: 경복궁, 성수 카페)', 'Search places (e.g. Gyeongbokgung, Seongsu)')
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={tr('지도 장소 검색', 'Search places on the map')}
            data-testid="map-picker-search"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint"
              aria-label={tr('검색어 지우기', 'Clear the search')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* 지금 무엇을 기준으로 찾는지 한 줄로 — 여행 도시·그날 일정·한국 위주 */}
        <p
          className="flex items-center gap-1 rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[10.5px] font-semibold text-ink-soft"
          data-testid="map-picker-search-context"
          data-scope={searchContext.scope}
          data-basis={searchContext.basis}
        >
          {tr(searchContext.hint, searchContext.hintEn)}
        </p>

        {query.trim().length > 0 && (
          <div className="max-h-[272px] space-y-1 overflow-y-auto rounded-xl border border-[#EEF1F5] bg-white p-1">
            {suggestions.length === 0 && (
              <div className="px-2 py-3 text-center" data-testid="map-picker-empty">
                <p className="text-[11.5px] text-ink-mute">
                  {searching
                    ? tr('장소를 찾는 중…', 'Looking for places…')
                    : tr('검색 결과가 없어요. 지도를 직접 탭하거나 가운데 핀을 찍어 보세요.', 'No results. Tap the map or drop a pin in the middle.')}
                </p>
                {!searching && (
                  <button
                    type="button"
                    onClick={() => void pinCenter()}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-[11px] font-bold text-brand"
                    data-testid="map-picker-pin-center"
                  >
                    <MapPin size={11} /> {tr("'{q}'를 지도 가운데에 핀으로 찍기", 'Drop a pin at the map center for "{q}"', { q: query.trim() })}
                  </button>
                )}
              </div>
            )}
            {suggestions.map((row) => {
              const thumbKey = suggestionThumbKey(row);
              return (
                <div key={row.id} className="flex items-center gap-1 rounded-lg active:bg-[#F7F8FA]">
                  <button
                    type="button"
                    onClick={() => (mode === 'stash' ? openStashDetail(row) : selectSuggestion(row))}
                    className="flex min-h-[60px] min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5 text-left"
                    data-testid="map-picker-result"
                    data-name={row.name}
                    aria-label={
                      mode === 'stash'
                        ? tr(`${row.name} 설명 보기`, `See details for ${row.name}`)
                        : tr(`${row.name} 위치 보기`, `See ${row.name} on the map`)
                    }
                  >
                    <PlaceThumb
                      photo={suggestionPhotos[thumbKey] ?? null}
                      loading={Boolean(suggestionLoading[thumbKey])}
                      category={row.category ?? 'etc'}
                      lat={row.lat}
                      lng={row.lng}
                      size={44}
                      alt={row.name}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-ink">{row.name}</span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ink-mute">{row.address}</span>
                    </span>
                    {mode === 'plan' && (
                      <span className="shrink-0 rounded-md bg-subtle px-1.5 py-0.5 text-[9px] font-bold text-ink-faint dark:bg-white/10">
                        {placeSourceLabel(tr, row.source)}
                      </span>
                    )}
                  </button>
                  {mode === 'plan' ? (
                    <button
                      type="button"
                      onClick={() => void quickAdd(row)}
                      disabled={Boolean(quickBusyId)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[16px] font-black text-brand active:bg-brand-50"
                      aria-label={tr(`${row.name} 바로 추가`, `Add ${row.name} now`)}
                      data-testid="map-picker-quick-add"
                    >
                      {quickBusyId === row.id ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" /> : '+'}
                    </button>
                  ) : stashSavedKeys.has(stashKeyOf(row.name, row.lat, row.lng)) ? (
                    <span
                      className="flex h-9 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-brand-50 px-2 text-[10.5px] font-bold text-brand"
                      data-testid="map-picker-quick-added"
                    >
                      <Check size={11} /> {tr('담김', 'Saved')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void quickAddStash(row)}
                      disabled={Boolean(quickBusyId)}
                      className="flex h-9 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-brand px-2.5 text-[11px] font-bold text-white active:opacity-80 disabled:opacity-50"
                      aria-label={tr(`${row.name} 바로 담기`, `Save ${row.name} now`)}
                      data-testid="map-picker-quick-add"
                    >
                      {quickBusyId === row.id ? <Loader2 size={11} className="animate-spin motion-reduce:animate-none" /> : <Plus size={11} />}
                      {tr('담기', 'Save')}
                    </button>
                  )}
                </div>
              );
            })}
            {searching && (
              <p className="flex items-center gap-1 px-3 py-1.5 text-[10.5px] text-ink-faint">
                <Loader2 size={11} className="animate-spin motion-reduce:animate-none" />
                {tr('장소 검색 중…', 'Searching places…')}
              </p>
            )}
            {!searching && searchSource === 'kakao' && remote.length > 0 && (
              <p className="px-2.5 py-1 text-[9.5px] text-ink-faint">{tr('카카오맵 장소 검색 결과', 'Results from Kakao Map')}</p>
            )}
          </div>
        )}

        {mode === 'plan' && (
          <div className="rounded-xl border border-[#E9EDF2] bg-white p-2" data-testid="map-picker-saved-places">
            <p className="flex items-center gap-1 px-1 pb-1 text-[11px] font-bold text-ink">
              <BookmarkPlus size={12} className="text-brand" />
              {tr('내 저장 장소', 'My saved places')}
              <span className="rounded-full bg-brand-50 px-1.5 text-[9.5px] font-bold text-brand">{savedPlaces.length}</span>
              <span className="ml-auto text-[9.5px] font-medium text-ink-faint">
                {tr('＋를 누르면 바로 추가', 'Tap + to add right away')}
              </span>
            </p>
            {savedPlaces.length === 0 ? (
              <p className="px-1 py-1.5 text-[10.5px] leading-relaxed text-ink-mute">
                {tr(
                  "지도에서 핀을 찍고 아래 '내 장소에도 저장'을 켜면 여기에 쌓여요.",
                  "Pick a pin and turn on 'Also save to my places' — they collect here.",
                )}
              </p>
            ) : (
              <div className="max-h-[132px] space-y-0.5 overflow-y-auto">
                {savedPlaces.slice(0, 20).map((place) => (
                  <div key={place.id} className="flex items-stretch gap-1 rounded-lg active:bg-[#F7F8FA]" data-saved-place-id={place.id}>
                    <button
                      type="button"
                      onClick={() => selectSavedPlace(place)}
                      className="flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1.5 text-left"
                      data-testid="saved-place-select"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F2F4F6] text-[12px]">
                        {CATEGORY_META[place.category].emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-semibold text-ink">{place.name}</span>
                        <span className="block truncate text-[10px] text-ink-mute">
                          {place.region || place.address || place.memo || tr('저장한 장소', 'Saved place')}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void quickAddSavedPlace(place)}
                      disabled={Boolean(quickBusyId)}
                      className="w-8 shrink-0 text-[15px] font-black text-brand"
                      aria-label={tr(`${place.name} 바로 추가`, `Add ${place.name} now`)}
                      data-testid="saved-place-quick-add"
                    >
                      {quickBusyId === place.id ? <Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> : '+'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeSavedPlace(place)}
                      className="w-7 shrink-0 text-[11px] font-bold text-ink-faint"
                      aria-label={tr(`${place.name} 내 장소에서 삭제`, `Remove ${place.name} from my places`)}
                      data-testid="saved-place-delete"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="relative" data-map-scope={overseas ? 'overseas' : 'domestic'} data-map-active={activeMap ?? ''}>
          <MapView
            center={center}
            zoom={mapZoom}
            markers={markers}
            picked={pick}
            onPick={(lat, lng) => void handleMapPick(lat, lng)}
            onPlacePick={(place) => void handlePlacePick(place)}
            onMove={(lat, lng, zoom) => {
              setCenter({ lat, lng });
              if (typeof zoom === 'number' && zoom !== mapZoom) setMapZoom(zoom);
            }}
            draggable
            fit="none"
            height={mapHeight}
            label={tr('장소를 고르는 지도', 'Map to pick a place')}
            className="border border-[#E9EDF2]"
            overseas={overseas}
            onProvider={setActiveMap}
          />
          {canSwitchMap && !overseas && (
            <MapProviderSwitch
              testIdPrefix="map-picker-provider"
              className="absolute left-2 top-2 z-[500]"
              overseas={overseas}
              /* v23.57 ① — 폴백이면 탭의 활성 표시도 실제 지도(기본 지도)로 돌린다. */
              active={activeMap}
            />
          )}
          {canSwitchMap && (
            <MapAutoNotice
              overseas={overseas}
              provider={activeMap}
              testId="map-picker-auto-notice"
              className="absolute left-2 top-2 z-[500]"
            />
          )}
          {!overseas && activeMap === 'basic' && mapChoice !== 'basic' && (
            <div
              className="pointer-events-none absolute bottom-2 left-2 z-[500] flex max-w-[86%] items-start gap-1 rounded-lg border border-[#DCE9FF] bg-white/95 px-2 py-1.5 text-[10.5px] font-bold leading-snug text-ink shadow-md"
              data-testid="map-picker-fallback-notice"
              role="status"
              aria-label={tr(MAP_TEXT.fallbackAria.ko, MAP_TEXT.fallbackAria.en)}
            >
              {/* v23.58 ④ — RouteMap 과 같은 배지 모양(아이콘·테두리·10.5px)으로 두 화면의 시인성을 맞춘다. */}
              <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EEF5FF] text-brand" aria-hidden="true">
                <Info size={11} />
              </span>
              <span className="min-w-0">
                {tr(MAP_TEXT.fallbackNotice.ko, MAP_TEXT.fallbackNotice.en)}
                <span className="mt-0.5 block text-[9.5px] font-medium text-ink-soft" data-testid="map-picker-fallback-why">
                  {tr(MAP_TEXT.fallbackWhy.ko, MAP_TEXT.fallbackWhy.en)}
                </span>
              </span>
            </div>
          )}
        </div>
        <MapResizeHandle
          height={mapHeight}
          onHeight={setMapHeight}
          onReset={resetMapHeight}
          testId="map-picker-resize"
        />
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3 py-2">
          <p className="min-w-0 truncate text-[11px] text-ink-mute">
            {pick ? (
              <>
                <strong className="text-ink">{tr('선택 위치', 'Picked spot')}</strong> · {geoLoading ? tr('주소 확인 중…', 'Finding the address…') : address || tr('지도 핀', 'Map pin')}
              </>
            ) : (
              tr('지도를 탭하면 그 위치에 핀이 꽂혀요', 'Tap the map to drop a pin there')
            )}
          </p>
          <button
            type="button"
            onClick={() => void handleMapPick(center.lat, center.lng)}
            className="shrink-0 rounded-lg bg-brand px-2.5 py-1.5 text-[10.5px] font-bold text-white"
            data-testid="map-picker-center"
          >
            {tr('지도 가운데 선택', 'Pick the map center')}
          </button>
        </div>

        <div data-testid="map-picker-nearby">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-ink-mute">
            <Sparkles size={11} className="text-brand" /> {tr('주변 추천 스팟', 'Suggested nearby')}
          </p>
          {nearby.length > 0 ? (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {nearby.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => selectSuggestion({ ...place, source: 'local' })}
                  className="shrink-0 rounded-full border border-[#E5E8EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft"
                >
                  {CATEGORY_META[place.category].emoji} {place.name}
                </button>
              ))}
            </div>
          ) : (
            <p
              className="rounded-xl bg-[#F7F8FA] px-3 py-2 text-[11px] font-semibold leading-relaxed text-ink-mute"
              data-testid="map-picker-nearby-empty"
            >
              {tr(
                '이 근처에 미리 담아 둔 추천 스팟은 없어요. 지도를 눌러 원하는 위치를 직접 골라 주세요.',
                'No saved suggestions nearby — tap the map to pick the spot yourself.',
              )}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-[#F2F4F6] pt-3">
          <div>
            <label className="label" htmlFor="map-picker-name">
              {pinMode === 'memo' ? tr('메모 핀 내용', 'Memo pin') : tr('장소명', 'Place name')}
            </label>
            <input
              id="map-picker-name"
              className="input"
              placeholder={
                pinMode === 'memo'
                  ? tr('예: 사진 포인트, 10분 휴식, 미팅 장소', 'e.g. Photo spot, 10-min break, Meeting point')
                  : tr('지도에서 고른 장소 이름', 'Name of the place you picked')
              }
              value={name}
              maxLength={40}
              onChange={(e) => {
                nameTouched.current = true;
                setName(e.target.value);
              }}
              data-testid="map-picker-name"
            />
          </div>

          {pinMode === 'memo' && mode === 'plan' && (
            <div>
              <span className="label">{tr('빠른 메모', 'Quick memo')}</span>
              <div className="flex flex-wrap gap-1.5">
                {MEMO_PRESETS.map((preset) => (
                  <button
                    key={preset.ko}
                    type="button"
                    onClick={() => {
                      nameTouched.current = true;
                      setName(tr(preset.ko, preset.en));
                    }}
                    className={`rounded-full border px-2.5 py-1.5 text-[11px] font-semibold ${
                      name === tr(preset.ko, preset.en)
                        ? 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]'
                        : 'border-[#E5E8EB] bg-white text-ink-soft'
                    }`}
                    data-testid="memo-preset"
                  >
                    {preset.emoji} {tr(preset.ko, preset.en)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'stash' && (
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              className="flex w-full items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11.5px] font-bold text-ink-soft"
              data-testid="map-picker-details-toggle"
            >
              <span>{tr('지역·카테고리·메모 더 적기 (선택)', 'Area, category, note (optional)')}</span>
              {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}

          {pinMode === 'place' && (mode === 'plan' || showDetails) && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label" htmlFor="map-picker-address">
                    {tr('주소', 'Address')} <span className="font-normal text-ink-faint">({tr('선택', 'optional')})</span>
                  </label>
                  <input
                    id="map-picker-address"
                    className="input"
                    placeholder={tr('지도 주소', 'Map address')}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    data-testid="map-picker-address"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="map-picker-cost">
                    {tr('예상 비용', 'Est. cost')} <span className="font-normal text-ink-faint">({tr('원', 'KRW')})</span>
                  </label>
                  <input
                    id="map-picker-cost"
                    className="input text-right"
                    inputMode="numeric"
                    placeholder="0"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <span className="label">{tr('카테고리', 'Category')}</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {CATEGORY_ORDER.filter((key) => (mode === 'stash' ? key !== 'move' : true)).map((key) => {
                    const meta = CATEGORY_META[key];
                    const active = category === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategory(key)}
                        aria-pressed={active}
                        className={`rounded-xl px-1.5 py-2 text-[11.5px] font-semibold ${
                          active ? 'bg-ink text-white shadow-sm' : 'bg-[#F2F4F6] text-ink-soft'
                        }`}
                      >
                        {meta.emoji} {categoryLabel(key)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {mode === 'plan' ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="label">Day</span>
                <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
                  {Array.from({ length: days }, (_, idx) => idx + 1).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDay(d)}
                      className={`shrink-0 rounded-lg px-2.5 py-2 text-[11px] font-bold ${
                        day === d ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                      }`}
                    >
                      D{d}
                      <span className="ml-0.5 text-[9px] font-medium opacity-70">
                        {formatShort(addDays(plan?.start_date ?? '', d - 1))}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="label flex items-baseline gap-1">
                        <label htmlFor="map-picker-time">{tr('시간', 'Time')}</label>
                  <span className="font-normal text-ink-faint">({tr('선택', 'optional')})</span>
                </div>
                {time ? (
                  <>
                    <input
                      id="map-picker-time"
                      type="time"
                      className="input px-3"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      data-testid="map-picker-time"
                    />
                    <button
                      type="button"
                      onClick={() => setTime('')}
                      className="mt-1 text-[10.5px] font-semibold text-ink-faint underline decoration-dotted"
                      data-testid="map-picker-time-toggle"
                    >
                      {tr('시간 미정으로 두기', 'Leave the time open')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTime(toTimeInputValue(defaultTime) || '10:00')}
                    className="flex h-[42px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[#D5DCE4] bg-[#F7F8FA] text-[11.5px] font-semibold text-ink-mute"
                    data-testid="map-picker-time-unset"
                  >
                    🕒 {tr('시간 미정', 'Time TBD')}
                  </button>
                )}
              </div>
            </div>
          ) : showDetails ? (
            <div>
              <label className="label" htmlFor="map-picker-region">
                {tr('지역', 'Area')}
              </label>
              <input
                id="map-picker-region"
                className="input"
                placeholder={tr('예: 성수동, 오사카', 'e.g. Seongsu, Osaka')}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                data-testid="map-picker-region"
              />
            </div>
          ) : null}

          {(mode === 'plan' || showDetails) && (
          <div>
            <label className="label" htmlFor="map-picker-memo">
              {pinMode === 'memo' ? tr('자세히', 'Details') : tr('메모', 'Note')}{' '}
              <span className="font-normal text-ink-faint">({tr('선택', 'optional')})</span>
            </label>
            <input
              id="map-picker-memo"
              className="input"
              placeholder={
                pinMode === 'memo'
                  ? tr('예) 해 질 때 사진, 3번 출구 앞', 'e.g. Sunset photos, by exit 3')
                  : mode === 'plan'
                    ? tr('예) 웨이팅 30분, 2층 창가', 'e.g. 30-min wait, window seat')
                    : tr('예) 트러플 뇨끼 필수', 'e.g. Must try the truffle gnocchi')
              }
              value={memo}
              maxLength={120}
              onChange={(e) => setMemo(e.target.value)}
              data-testid="map-picker-memo"
            />
          </div>
          )}

          {mode === 'plan' && pinMode === 'place' && (
            <label
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 ${
                saveToMine ? 'border-brand-200 bg-brand-50/60' : 'border-[#E5E8EB] bg-white'
              }`}
              data-testid="map-picker-save-to-mine"
            >
              <input
                type="checkbox"
                checked={saveToMine}
                onChange={(e) => setSaveToMine(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-ink">
                  {tr('내 장소에도 저장', 'Also save to my places')}
                </span>
                <span className="block text-[10.5px] text-ink-mute">
                  {tr('다음부터 지도 검색 없이 1탭으로 다시 넣을 수 있어요', 'Next time add it with one tap, no search')}
                </span>
              </span>
              <BookmarkPlus size={14} className={saveToMine ? 'text-brand' : 'text-ink-faint'} />
            </label>
          )}

          {mode === 'plan' && pinMode === 'place' && (
            <MapOpenRow
              target={{ title: name, address, lat: pick?.lat, lng: pick?.lng }}
              size="sm"
              overseas={overseas}
              testIdPrefix="map-picker-open"
            />
          )}
        </div>
      </div>

      <PlaceDetailSheet
        open={Boolean(detailSuggestion) && mode === 'stash'}
        onClose={() => setDetailSuggestion(null)}
        place={
          detailSuggestion
            ? {
                name: detailSuggestion.name,
                address: detailSuggestion.address,
                category: detailSuggestion.category ?? guessCategory(detailSuggestion.name) ?? 'food',
                lat: detailSuggestion.lat,
                lng: detailSuggestion.lng,
                region: regionFromAddress(detailSuggestion.address),
                source: placeSourceLabel(tr, detailSuggestion.source),
              }
            : null
        }
        saved={Boolean(
          detailSuggestion && stashSavedKeys.has(stashKeyOf(detailSuggestion.name, detailSuggestion.lat, detailSuggestion.lng)),
        )}
        busy={Boolean(detailSuggestion && quickBusyId === detailSuggestion.id)}
        onSave={() => {
          if (detailSuggestion) void quickAddStash(detailSuggestion);
        }}
        testIdPrefix="map-picker-detail"
      />
    </Sheet>
  );
}
