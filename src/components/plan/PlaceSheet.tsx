import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Link2, Loader2, MapPin, Navigation, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { Switch } from '../ui/Controls';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { localizePlace, searchPlaces, areaCenter } from '../../data/places';
import { addMinutes, copyText } from '../../lib/format';import { toTimeInputValue } from '../../lib/timeOrder';
import { reverseOsm, searchKakaoContextual, searchOsm } from '../../lib/geocode';
import { reverseLocalAddress, searchPhoton, type PhotonResult } from '../../lib/photon';
import { placePhotoKey } from '../../lib/placePhoto';
import { registerOverlay } from '../../lib/overlay';
import { usePlaceThumbnails } from '../../hooks/usePlaceThumbnails';
import { useSubmitLock } from '../../hooks/useSubmitLock';
import { PlaceThumb } from '../place/PlaceThumb';
import { PlacePhotoViewer } from '../place/PlacePhotoViewer';
import type { PlacePhoto } from '../../lib/placePhoto';
import { isShortMapLink, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';
import { searchOverseasPlaces } from '../../lib/overseasSearch';
import { isOfflineNow, searchFailureCount } from '../../lib/netStatus';
import { resolvePlaceSearchContext } from '../../lib/placeSearchContext';
import { suggestLandmarks } from '../../lib/landmarkSuggest';
import { flightTimingMessage, flightTimingWarning } from '../../lib/flightTiming';
import { isKoreaPoint } from '../../lib/mapScope';
import { guessCategory, categoryOfPlace } from '../../lib/placeCategory';
import { MapOpenRow } from '../map/MapOpenRow';
import { MapView } from '../map/MapView';
import {
  DRIVER_LANGS,
  DRIVER_PHRASES,
  categoryLabel,
  getDriverLang,
  getLang,
  setDriverLang,
  t,
  useLang,
  useTranslate,
  type DriverLang,
} from '../../lib/i18n';
import { CATEGORY_META, CATEGORY_ORDER, type ItemCategory, type Plan, type PlanItem, type SavedPlace } from '../../types';

const CATEGORIES = CATEGORY_ORDER;

/** 마지막으로 직접 고른 카테고리 — 다음에 '내 장소 직접 입력'할 때 그 카테고리로 시작한다. */
const CATEGORY_MEMORY_KEY = 'moaplan:place:category';

function readCategoryMemory(): ItemCategory | null {
  try {
    const raw = localStorage.getItem(CATEGORY_MEMORY_KEY);
    return raw && (CATEGORIES as string[]).includes(raw) ? (raw as ItemCategory) : null;
  } catch {
    return null;
  }
}

function rememberCategory(category: ItemCategory) {
  try {
    localStorage.setItem(CATEGORY_MEMORY_KEY, category);
  } catch {
    /* 저장을 못 해도 이번 시트에서는 적용된다 */
  }
}

export function PlaceSheet({
  open,
  planId,
  plan = null,
  dayIndex,
  item,
  defaultTime,
  overseas = false,
  destination = '',
  planItems = [],
  onClose,
  onSaved,
}: {
  open: boolean;
  planId: string;
  /** 항공편 도착·출발 시각과 견줘 소프트 경고를 띄우는 데 쓴다. */
  plan?: Plan | null;
  dayIndex: number;
  item?: PlanItem | null;
  defaultTime?: string;
  /** 해외 일정이면 해외 소스(Photon·Nominatim·Wikidata)를 먼저 찾고 카카오(국내)는 건너뛴다. */
  overseas?: boolean;
  /** 일정 목적지 — 해외 검색을 그 도시 근처로 좁히고, 이름 변환에도 함께 넘긴다. */
  destination?: string;
  /** 일정의 전체 장소 — 지금 Day 의 장소 좌표를 검색 바이어스(그날 동선)로 쓴다. */
  planItems?: PlanItem[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const lang = useLang();
  const [step, setStep] = useState<'search' | 'form'>('search');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('food');
  /** 사용자가 카테고리를 직접 골랐는지 — 골랐으면 이름으로 짐작해 덮어쓰지 않는다. */
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [time, setTime] = useState(() => toTimeInputValue(defaultTime) || '10:00');
  const [address, setAddress] = useState('');
  const [localAddress, setLocalAddress] = useState('');
  const [memo, setMemo] = useState('');
  const [cost, setCost] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  /** 좌표를 앱 안에서 고칠 수 있게(v23.22 ③) — 지도 패널 열림·지도에서 찍은 임시 위치 */
  const [coordOpen, setCoordOpen] = useState(false);
  const [tempPick, setTempPick] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [coordBusy, setCoordBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);
  /** 저장 버튼 연타 — 같은 장소가 두 번 담기지 않게 한 번만 실행한다. */
  const saveLock = useSubmitLock();
  /** '내 장소' + 를 연달아 눌러도 한 번만 저장되게 하는 잠금 */
  const quickAddBusy = useRef(false);
  /** 연속 추가 — 저장해도 시트를 닫지 않고 검색 화면으로 돌아가 다음 장소를 바로 넣는다. */
  const [continueAdd, setContinueAdd] = useState(() => {
    try {
      return localStorage.getItem('moaplan:place:continue') === '1';
    } catch {
      return false;
    }
  });
  /** 이번 시트에서 연속 추가로 담은 개수 */
  const [addedCount, setAddedCount] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [driverOpen, setDriverOpen] = useState(false);
  const [driverLang, setDriverLangState] = useState<DriverLang>(() => getDriverLang());
  /** 전세계 지도 검색(Photon·카카오·OSM) — 해외 장소도 검색창에서 바로 찾는다. */
  const [remote, setRemote] = useState<PhotonResult[]>([]);
  const [remoteSource, setRemoteSource] = useState<'kakao' | 'photon' | 'osm' | ''>('');
  const [searching, setSearching] = useState(false);
  /**
   * v23.53 — 0건 화면의 **'지역 필터 끄고 전체 검색'** 1탭.
   * 검색은 목적지 도시(150km)·나라 코드로 결과를 솎아 낸다(오사카 일정에서 부천 라멘집을 막는다).
   * 그런데 그 지역에 없는 장소(근처 지점이 없는 체인 등)를 찾을 때는 0건이 되므로,
   * 사용자가 한 번에 필터를 끄고 전국·전세계에서 다시 찾을 수 있게 한다.
   */
  const [broaden, setBroaden] = useState(false);
  /**
   * v23.54 ① — 0건 화면의 **보조 입력 수단 접기('다른 방법으로 추가')**.
   * 0건 화면에 버튼이 6개(지역 필터 끄기·구글맵 검색·지도 앱·지도 링크·직접 입력)나 있어
   * '무엇을 먼저 눌러야 하나'가 안 보인다는 3자 평가(Gemini 1순위)에 따라,
   * 1차 버튼은 '지역 필터 끄고 전체 검색' 하나만 두고 나머지는 이 접기 안으로 넣는다.
   */
  const [moreInputOpen, setMoreInputOpen] = useState(false);
  /** 무료 소스만으로 끝난 1차 결과가 도착했는지 — 느린 이름 변환을 기다리지 않고 0건 화면을 보여 주기 위해. */
  const [partialDone, setPartialDone] = useState(false);
  /**
   * v23.146 ③ — '결과 없음'과 '오프라인/연결 실패'를 구분한다.
   * 무료 검색 소스는 실패해도 빈 결과를 돌려주므로, 실패 순간(lib/netStatus)과 navigator.onLine 을 함께 본다.
   * 연결 실패(online)면 같은 검색어로 다시 시도하는 버튼을 함께 준다.
   */
  const [netState, setNetState] = useState<'ok' | 'offline' | 'failed'>('ok');
  const [searchRetry, setSearchRetry] = useState(0);
  /** v23.55 ③ — '해외 장소 이름 찾는 중…' 안내에서 '기다리지 않기'를 누른 상태(이 검색어에서만). */
  const [nameWaitSkipped, setNameWaitSkipped] = useState(false);
  /** 지도에서 저장한 '내 장소' — 장소 추가 화면에서도 바로 고를 수 있게 */
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  /** 썸네일을 눌러 크게 보는 사진 */
  const [viewer, setViewer] = useState<{ photo: PlacePhoto; name: string; address: string } | null>(null);
  useLang();
  const initialRef = useRef('');
  /** 시트를 열 때의 기본 시간 — 다른 항목이 추가돼 defaultTime 이 바뀌어도 입력 중인 폼을 리셋하지 않는다. */
  const defaultTimeRef = useRef(toTimeInputValue(defaultTime) || '10:00');
  defaultTimeRef.current = toTimeInputValue(defaultTime) || '10:00';
  /** 마지막으로 폼을 채운 항목 — 같은 항목을 다시 열어도 입력 중인 시간을 덮어쓰지 않는다. */
  const loadedItemId = useRef<string | null>(null);

  /** 연속 추가에서 다음 장소의 기본 시간 — 방금 넣은 시간 +90분(자정을 넘으면 23:30). */
  const nextTimeAfter = (saved: string) => {
    if (!saved) return '';
    const next = addMinutes(saved, 90);
    return next <= saved ? '23:30' : next;
  };

  const setContinueMode = (next: boolean) => {
    setContinueAdd(next);
    try {
      localStorage.setItem('moaplan:place:continue', next ? '1' : '0');
    } catch {
      /* 저장을 못 해도 이번 시트에서는 적용된다 */
    }
  };

  useEffect(() => {
    if (!open) {
      loadedItemId.current = null;
      return;
    }
    // 같은 시트가 열린 채 항목만 새로 고침된 경우(실시간 동기화)에는 입력 중인 값을 유지한다.
    if (loadedItemId.current === (item?.id ?? '__new__')) return;
    loadedItemId.current = item?.id ?? '__new__';
    setQuery('');
    setAddedCount(0);
    setConfirmDelete(false);
    setLeaveOpen(false);
    setLinkOpen(false);
    setMoreInputOpen(false);
    setNameWaitSkipped(false);
    setLinkText('');
    setLinkBusy(false);
    setLinkUrl('');
    setCoordOpen(false);
    setTempPick(null);
    setMapCenter(null);
    setCoordBusy(false);
    if (item) {
      setStep('form');
      setTitle(item.title);
      setCategory(item.category);
      setTime(toTimeInputValue(item.time));
      setAddress(item.address);
      setLocalAddress(item.local_address ?? '');
      setMemo(item.memo);
      setCost(item.cost ? String(item.cost) : '');
      setIsCustom(item.is_custom_place);
      setCategoryTouched(true);
      setCoords(
        typeof item.lat === 'number' && typeof item.lng === 'number'
          ? { lat: item.lat, lng: item.lng }
          : null,
      );
    } else {
      setStep('search');
      setTitle('');
      setCategory(readCategoryMemory() ?? 'food');
      setCategoryTouched(false);
      setTime(defaultTimeRef.current);
      setAddress('');
      setLocalAddress('');
      setMemo('');
      setCost('');
      setIsCustom(false);
      setCoords(null);
    }
    // defaultTime 은 '열 때'의 값만 쓴다(입력 중 리셋 방지) — 의존성에서 뺀다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  useEffect(() => {
    if (!open || item) return;
    let alive = true;
    void db
      .listSavedPlaces()
      .then((rows) => {
        if (alive) setSavedPlaces(rows);
      })
      .catch(() => {
        if (alive) setSavedPlaces([]);
      });
    return () => {
      alive = false;
    };
  }, [open, item]);

  /**
   * 시트를 닫으면 '지역 필터 끈 검색'(broaden)도 같이 풀린다 (v23.53 제미나이 교차검증).
   * 예전에는 입력창 onChange 로만 초기화돼서, 필터를 끈 뒤 시트를 닫았다 다시 열면
   * **다음 검색부터 필터가 꺼진 채** 전국·전세계 결과가 섞일 수 있었다.
   */
  useEffect(() => {
    if (open) return;
    setBroaden(false);
    setMoreInputOpen(false);
    setNameWaitSkipped(false);
    setPartialDone(false);
  }, [open]);

  // 이름만 보고 카테고리를 짐작한다 — '내 장소 직접 입력'은 늘 '기타'로 들어가던 문제.
  // 사용자가 카테고리를 직접 고른 뒤에는(직접 수정 포함) 짐작으로 덮어쓰지 않는다.
  useEffect(() => {
    if (!open || item || categoryTouched || !isCustom) return;
    const guess = guessCategory(title);
    if (guess) setCategory(guess);
  }, [open, item, categoryTouched, isCustom, title]);

  // 입력 중 실수로 닫아도 내용이 사라지지 않도록, 시트를 연 시점의 값과 비교한다.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      initialRef.current = JSON.stringify([step, title, category, time, address, localAddress, memo, cost, linkUrl]);
    }, 0);
    return () => window.clearTimeout(timer);
    // 값이 바뀔 때마다 초기값을 다시 잡지 않는다(최초 1회만).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const dirty =
    open && step === 'form' && initialRef.current !== '' &&
    initialRef.current !== JSON.stringify([step, title, category, time, address, localAddress, memo, cost, linkUrl]);

  const requestClose = () => {
    if (dirty) setLeaveOpen(true);
    else onClose();
  };

  /**
   * 검색 기준(v22.9) — 여행 도시 + 그날 일정의 장소 좌표를 함께 본다.
   * 둘 다 없으면 한국 위주(카카오 정확도순)로 동작한다. 힌트 한 줄은 검색창 아래에 보여 준다.
   */
  const dayContextItems = useMemo(
    () => (planItems ?? []).filter((row) => row.day_index === dayIndex),
    [planItems, dayIndex],
  );
  const searchContext = useMemo(
    () =>
      resolvePlaceSearchContext({
        destination: plan?.destination || destination,
        destinationMeta: plan?.destination_meta ?? null,
        dayItems: dayContextItems,
        dayNumber: dayIndex,
      }),
    [plan?.destination, plan?.destination_meta, dayContextItems, dayIndex, destination],
  );
  /** 이 화면이 해외 기준인가 — 일정 목적지뿐 아니라 그날 일정의 좌표까지 본 결과. */
  const overseasSearch = searchContext.scope === 'overseas' || (!plan && overseas);
  /**
   * v23.88 ④ — 장소 입력 예시를 **이 여행지의 실제 장소**로 바꾼다(무료 로컬 큐레이션 재사용 · 외부 호출 0).
   * 예전에는 어느 도시든 '어니언 성수'·'하르파' 같은 고정 예시라 오사카 여행자가 그대로 따라 치기 어려웠다.
   * 오사카면 '도톤보리 · 오사카성', 서울이면 '경복궁 · 서울숲'처럼 추천 랜드마크(suggestLandmarks)를 쓴다.
   * 아는 도시가 아니면 기본 예시로 돌아간다.
   */
  const placeExamples = useMemo(() => {
    const rows = suggestLandmarks(plan?.destination || destination, 3)
      .map((row) => (lang === 'en' ? row.titleEn : row.title))
      .filter(Boolean);
    /* 검색창 placeholder 가 390px 에서 잘리지 않게 두 곳까지·합계 10자 이내로 고른다(예: 도톤보리, 오사카성). */
    const picked: string[] = [];
    for (const name of rows) {
      if (!picked.length) {
        if (name.length <= 10) picked.push(name);
      } else if (picked.join(', ').length + 2 + name.length <= 10) {
        picked.push(name);
      }
      if (picked.length >= 2) break;
    }
    /* 이름이 모두 10자를 넘는 도시(영문 전환·긴 지명)라도 기본 예시(서울 성수)로 떨어지지 않게 첫 추천을 그대로 쓴다. */
    if (!picked.length && rows.length > 0) picked.push(rows[0]);
    return picked;
  }, [plan?.destination, destination, lang]);
  /* 해외 주소 예시도 이 여행지의 첫 추천 랜드마크 영문 주소로 바꾼다(오사카 외 도시에서 오사카 주소가 보이지 않게). */
  const addressExampleText = useMemo(() => {
    const first = suggestLandmarks(plan?.destination || destination, 1)[0];
    return overseasSearch ? (first?.addressEn ?? '1-7-1 Dotonbori, Osaka') : '서울 성동구 아차산로 15';
  }, [plan?.destination, destination, overseasSearch]);
  const searchExampleText = placeExamples.length > 0 ? placeExamples.join(', ') : tr('성수 카페', 'Seongsu cafe');
  const titleExampleText = placeExamples[0] ?? tr('어니언 성수', 'Onion Seongsu');
  const contextCenter = searchContext.center ?? undefined;

  // 해외 일정에서는 추천 목록도 그 나라 장소만 남긴다(서울 동명 식당이 섞이지 않게).
  const results = useMemo(() => {
    // EN 화면에서는 추천 결과 이름·주소를 영문으로(v23.11). 걸러내기는 좌표로 하므로 순서는 그대로 둔다.
    const rows = searchPlaces(query).map(localizePlace);
    return overseasSearch ? rows.filter((row) => !isKoreaPoint(row)) : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, overseasSearch, lang]);

  /**
   * 검색어가 있으면 **실제 검색 결과를 입력창 바로 아래**에 먼저 보여 준다(v23.22).
   * 예전에는 '지도 링크 붙여넣기'·'지도 앱에서 찾기' 카드가 자리를 다 차지해
   * 이치란을 쳐도 결과 1건이 시트 맨 아래에서 반쯤 잘려 보였다.
   */
  const hasQuery = query.trim().length >= 1;
  /**
   * v23.54 ① — **0건 화면**: 검색이 끝났는데 추천(`results`)·지도 검색(`remote`) 결과가 모두 없다.
   * 이 상태에서는 '지역 필터 끄고 전체 검색'만 1차 버튼으로 보이고, 구글맵 검색·지도 앱·
   * 지도 링크·직접 입력은 '다른 방법으로 추가' 접기 안에 둔다.
   */
  const zeroResults =
    query.trim().length >= 2 &&
    results.length === 0 &&
    remote.length === 0 &&
    (partialDone || !searching);
  /**
   * v23.55 ③ — 검색 대기 단계 구분.
   *   · firstSearching: 무료 1차 검색(Photon·Nominatim·Wikidata·카카오) 중
   *   · nameStage: 무료 1차 결과는 이미 왔는데(partialDone) 아직 '찾는 중'이면 **AI 이름 변환** 대기
   *     (해외 한국어 질의를 현지어·영문 이름으로 바꿔 다시 찾는 단계). 0건 화면은 partialDone 직후부터
   *     먼저 뜨고, 여기서는 이름 변환 중임을 따로 알리고 '기다리지 않기'·'다른 방법'을 준다.
   */
  const firstSearching = searching && !partialDone;
  const nameStage = partialDone && searching && !nameWaitSkipped;

  /**
   * 항공편 도착 전·출발 후 시간에 일정을 넣으면 조용히 알려 준다(저장은 막지 않는다).
   * 예: 10:50 도착인 날에 09:00 장소 → "그 전에는 이동이 어려울 수 있어요"
   */
  const flightWarn = useMemo(
    () => flightTimingWarning(plan, dayIndex, step === 'form' ? time : '', item?.flight_id ?? null),
    [plan, dayIndex, time, step, item],
  );

  // 검색 결과(추천·카카오·Photon·OSM) 썸네일 — 실제 사진 → 위치 미니맵 → 카테고리 순으로 채운다.
  const { photos: thumbPhotos, loadingMap: thumbLoading } = usePlaceThumbnails(
    [...results, ...remote].map((row) => ({
      name: row.name,
      lat: row.lat,
      lng: row.lng,
      address: row.address,
      category: row.category,
      ...('placeUrl' in row && row.placeUrl ? { placeUrl: row.placeUrl } : {}),
      ...('website' in row && row.website ? { website: row.website } : {}),
    })),
  );

  /** 썸네일을 누르면 사진 크게 보기 — 사진이 없으면 아무 일도 하지 않는다(미니맵은 확대 의미 없음). */
  const openViewer = (photo: PlacePhoto | null | undefined, name: string, address: string) => {
    if (!photo || photo.kind !== 'photo' || !photo.url) return;
    setViewer({ photo, name, address });
  };

  const pick = (
    name: string,
    cat: ItemCategory,
    addr: string,
    custom: boolean,
    coords?: { lat: number; lng: number },
  ) => {
    setTitle(name);
    setCategory(cat);
    setAddress(addr);
    // 해외 장소의 영문·현지어 주소는 '기사님께 보여주기'에 그대로 쓸 수 있으므로 현지어 주소로도 채운다.
    if (overseasSearch && addr && !/[가-힣]/.test(addr)) setLocalAddress(addr);
    else if (overseasSearch && coords) {
      // 주소가 한국어(예: '일본 오사카부 …')면 좌표로 현지어 주소를 따로 받아 채운다.
      void reverseLocalAddress(coords.lat, coords.lng).then((local) => {
        if (local) setLocalAddress((prev) => prev || local);
      });
    }
    setIsCustom(custom);
    // 다른 장소를 다시 고르면 링크로 받은 좌표·링크는 지운다.
    setCoords(coords ?? null);
    setLinkUrl('');
    setStep('form');
  };

  /** 저장한 장소를 지금 Day·시간에 바로 넣는다(시트 닫기). */
  const addSavedPlaceNow = async (place: SavedPlace) => {
    if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return;
    // '+' 를 연달아 눌러 같은 장소가 두 번 들어가지 않게 한 번만 처리한다.
    if (quickAddBusy.current) return;
    quickAddBusy.current = true;
    try {
      await db.addItem(planId, {
        day_index: dayIndex,
        time: toTimeInputValue(time),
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
      toast.show(tr(`'${place.name}'을(를) 내 장소에서 바로 추가했어요.`, `Added “${place.name}” from your places.`), 'success');
      onSaved();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('추가하지 못했어요.', "Couldn't add it."), 'error');
    } finally {
      quickAddBusy.current = false;
    }
  };

  // 검색어가 바뀌면 지도 검색(국내 카카오 → 해외 Photon → OSM)도 함께 찾는다.
  useEffect(() => {
    const q = query.trim();
    if (!open || step !== 'search' || q.length < 2) {
      setRemote([]);
      setRemoteSource('');
      setSearching(false);
      setNetState('ok');
      return;
    }
    // 필터 끈 검색은 그 검색어에만 적용한다 — 다른 말을 치면 입력창 onChange 가 broaden 을 끈다.
    let alive = true;
    // 새 검색어를 치는 순간 이전 검색 결과를 비운다 — 잠깐 동안 엉뚱한 옛 결과가 남아
    // 잘못 담기던 문제(v23.22 UX 점검 A1). 디바운스 대기 중에도 '찾는 중'을 보여 준다.
    setRemote([]);
    setRemoteSource('');
    setSearching(true);
    setPartialDone(false);
    setNameWaitSkipped(false);
    setNetState('ok');
    const timer = window.setTimeout(() => {
      setSearching(true);
      void (async () => {
        /* v23.146 ③ — 이번 검색에서 새로 실패가 기록됐는지 비교하기 위한 기준값(이전 검색의 실패 잔상 제외). */
        const failuresBefore = searchFailureCount();
        try {
        let rows: PhotonResult[] = [];
        let source: 'kakao' | 'photon' | 'osm' = 'osm';
        const toRows = (found: Awaited<ReturnType<typeof searchOverseasPlaces>>) =>
          found.map((row) => ({
            id: row.id,
            name: row.name,
            address: row.address,
            lat: row.lat,
            lng: row.lng,
            source: 'photon' as const,
            // 해외 결과가 전부 '명소'로 찍히던 문제(A2) — 이름·OSM 태그로 업종을 분류해 함께 넘긴다.
            category:
              categoryOfPlace(row.name, {
                osmKey: 'osmKey' in row ? row.osmKey : undefined,
                osmValue: 'osmValue' in row ? row.osmValue : undefined,
              }) ??
              ('category' in row ? row.category : undefined),
            ...('image' in row && row.image ? { image: row.image } : {}),
            ...('website' in row && row.website ? { website: row.website } : {}),
          }));
        if (overseasSearch) {
          // 해외 일정: 선택한 도시(또는 그날 일정)를 기준으로 한국어 질의를 현지어·영문으로 바꿔 찾는다.
          const found = await searchOverseasPlaces({
            query: q,
            destination,
            // '지역 필터 끄고 전체 검색' — 목적지 150km·나라 코드 필터 없이 전세계에서 찾는다.
            center: broaden ? undefined : contextCenter,
            countryCode: broaden ? '' : searchContext.countryCode,
            /*
             * v23.53 — 무료 소스 결과가 모이는 즉시 화면에 올린다.
             * 이름 변환(Gemini)이 4~9초 걸리는 날에도 '찾는 중…'에 갇히지 않고,
             * 0건이면 '지역 필터 끄고 전체 검색' 1탭이 바로 뜨다.
             */
            onPartial: (partial) => {
              if (!alive) return;
              setPartialDone(true);
              const visibleRows = broaden ? partial : partial.filter((row) => !isKoreaPoint(row));
              if (visibleRows.length > 0) {
                setRemote(toRows(visibleRows).slice(0, 8));
                setRemoteSource('photon');
              }
            },
          });
          if (found.length > 0) {
            rows = toRows(found);
            // 해외 일정은 소스가 OSM·Photon·Wikidata 로 섞여도 '이 여행지의 장소'로 묶어 부른다.
            source = 'photon';
          }
        } else if (/[\uAC00-\uD7A3]/.test(q)) {
          // 국내(또는 미정): 카카오를 중심으로 — 그날 일정·여행 도시 주변이 먼저, 전국 결과도 함께.
          const kakao = await searchKakaoContextual(q, { center: broaden ? undefined : searchContext.center });
          if (kakao.length > 0) {
            rows = kakao.map((row) => ({ ...row, source: 'photon' as const }));
            source = 'kakao';
          } else {
            // 국내 검색이 비었고 한국어로 찾았다면 해외일 수 있다 — 해외 소스(현지어·영문 변환 포함)로 한 번 더 찾는다.
            // (예: 목적지를 안 정한 여행 일정에서 '시부야 라멘'을 찾을 때 시애틀 동명 식당이 먼저 나오던 문제)
            // 카카오 SDK 가 막힌 환경(도메인 제한·키 없음)에서도 그날 동선이 참고되도록 중심을 넘긴다.
            const found = await searchOverseasPlaces({ query: q, destination, center: broaden ? undefined : contextCenter });
            if (found.length > 0) {
              rows = toRows(found);
              source = found[0].source === 'osm' ? 'osm' : 'photon';
            }
          }
        }
        if (rows.length === 0) {
          rows = await searchPhoton(q, contextCenter);
          if (rows.length > 0) source = 'photon';
        }
        if (rows.length === 0) {
          const osm = await searchOsm(q, contextCenter);
          rows = osm.map((row) => ({
            id: row.id,
            name: row.name,
            address: row.address,
            lat: row.lat,
            lng: row.lng,
            source: 'photon' as const,
          }));
          source = 'osm';
        }
        if (!alive) return;
        // 해외 일정인데 나라 정보가 없는 소스가 섞으며 국내 장소가 올라오는 경우를 한 번 더 막는다.
        const visible = overseasSearch && !broaden ? rows.filter((row) => !isKoreaPoint(row)) : rows;
        setRemote(visible.slice(0, 8));
        setRemoteSource(visible.length > 0 ? source : '');
        /* v23.146 ③ — 결과가 비었을 때만: 오프라인인지, 검색 요청이 실패했는지, 정말 결과가 없는지. */
        if (visible.length === 0) setNetState(isOfflineNow() ? 'offline' : searchFailureCount() > failuresBefore ? 'failed' : 'ok');
        else setNetState('ok');
        } catch {
          // 검색 API 가 예외로 끊겨도 '검색 중…'에 갇히지 않는다 — 직접 입력으로 안내한다.
          if (alive) {
            setRemote([]);
            setRemoteSource('');
            setNetState(isOfflineNow() ? 'offline' : 'failed');
          }
        } finally {
          if (alive) setSearching(false);
        }
      })();
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query, open, step, overseasSearch, destination, contextCenter, searchContext.center, searchContext.countryCode, broaden, searchRetry]);

  const save = async () => {
    if (!saveLock.tryEnter()) return;
    try {
      if (!title.trim()) {
        toast.show(tr('장소명을 입력해 주세요.', 'Enter a place name.'), 'error');
        return;
      }
      setSaving(true);
      // 지도에서 찍어 두고 '이 위치로 지정'을 누르지 않은 위치도 저장에 반영한다(교차검증 지적).
      const finalCoords = tempPick ?? coords;
      if (tempPick && !coords) setCoords(tempPick);
      const payload = {
        title: title.trim(),
        category,
        // 시간은 선택 — 비워 두면 '시간 미정'으로 저장되고 그날 맨 뒤에 붙는다.
        time: toTimeInputValue(time),
        address,
        local_address: localAddress.trim(),
        // 링크에서 이름을 못 찾았을 때는 원래 공유 링크를 메모에 남긴다.
        memo:
          linkUrl && !memo.includes(linkUrl)
            ? [memo.trim(), linkUrl].filter(Boolean).join(' ').slice(0, 160)
            : memo.trim(),
        cost: Number(cost.replace(/[^0-9]/g, '')) || 0,
        is_custom_place: isCustom,
        ...(finalCoords ? { lat: finalCoords.lat, lng: finalCoords.lng } : {}),
      };
      if (item) {
        await db.updateItem(item.id, payload);
        const moved = (item.time ?? '') !== (time ?? '');
        toast.show(
          time
            ? moved
              ? tr(`장소를 수정했어요 · ${time} 순서로 옮겼어요.`, `Place updated · moved to ${time}.`)
              : tr('장소를 수정했어요.', 'Place updated.')
            : tr('장소를 수정했어요 · 시간은 미정이에요.', 'Place updated · time left open.'),
          'success',
        );
        onSaved();
        onClose();
      } else {
        await db.addItem(planId, { ...payload, day_index: dayIndex });
        onSaved();
        if (continueAdd) {
          // 연속 추가: 시트를 닫지 않고 다음 장소를 바로 검색한다.
          const nextCount = addedCount + 1;
          setAddedCount(nextCount);
          setStep('search');
          setQuery('');
          setBroaden(false);
          setMoreInputOpen(false);
          setTitle('');
          // 이어서 넣는 장소는 방금 저장한 시간 +90분으로 시작한다(밤 일정은 23:30에서 멈춤).
          // 카테고리는 마지막 선택을 그대로 두고, 이름으로 짐작하는 규칙만 다시 켠다.
          setCategoryTouched(false);
          setTime(nextTimeAfter(time));
          setAddress('');
          setLocalAddress('');
          setMemo('');
          setCost('');
          setIsCustom(false);
          setCoords(null);
          setLinkUrl('');
          setLinkOpen(false);
          setLinkText('');
          initialRef.current = JSON.stringify(['search', '', 'food', nextTimeAfter(time), '', '', '', '', '']);
          toast.show(
            time
              ? tr(`${nextCount}곳 담았어요 · 다음 장소를 검색하세요.`, `${nextCount} added · search the next place.`)
              : tr(
                  `${nextCount}곳 담았어요(맨 뒤) · 다음 장소를 검색하세요.`,
                  `${nextCount} added at the end · search the next place.`,
                ),
            'success',
          );
        } else {
          toast.show(
            time
              ? tr(`장소를 추가했어요 · ${time} 순서에 넣었어요.`, `Place added · slotted in at ${time}.`)
              : tr(
                  '맨 뒤에 추가했어요. 핸들을 끌어 순서를 바꿔 보세요',
                  'Added at the end. Drag the handle to change the order.',
                ),
            'success',
          );
          onClose();
        }
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
      saveLock.release();
    }
  };

  /**
   * 지도 앱에서 복사한 공유 링크(또는 공유 문구)를 읽어 장소 정보를 채운다.
   * - 단축 링크는 서버(Edge Function)가 리다이렉트를 따라가 해석한다.
   * - 서버가 없으면 앱 안에서 주소·이름 줄만이라도 읽어 폼을 채운다.
   */
  const applyLink = async (raw: string) => {
    const text = raw.trim();
    if (!text) {
      toast.show(tr('링크를 붙여넣어 주세요.', 'Paste a link first.'), 'error');
      return;
    }
    setLinkBusy(true);
    try {
      const info = await db.parseMapLink(text);
      let name = (info.name || '').trim();
      let address = (info.address || '').trim();
      const lat = typeof info.lat === 'number' ? info.lat : null;
      const lng = typeof info.lng === 'number' ? info.lng : null;

      if (lat !== null && lng !== null && !address) {
        const reverse = await reverseOsm(lat, lng);
        if (reverse) {
          address = reverse.address;
          if (!name) name = reverse.name;
        }
      }

      if (!name && !address && lat === null) {
        toast.show(
          info.message === 'short_link_needs_server' || isShortMapLink(info.resolved_url || text)
            ? tr(
                '단축 링크를 지금은 열 수 없어요. 지도 앱에서 장소를 열어 공유 → 링크 복사를 다시 해 보시거나, 장소명을 직접 입력해 주세요.',
                "Couldn't open that short link. Copy the link again from the place page, or type the name yourself.",
              )
            : tr(
                '링크에서 장소 정보를 찾지 못했어요. 장소명을 직접 입력해 주세요.',
                "Couldn't find place details in that link. Enter the name yourself.",
              ),
          'error',
        );
        return;
      }

      if (name) {
        setTitle(name);
        setIsCustom(false);
      }
      if (address) setAddress(address);
      if (lat !== null && lng !== null) setCoords({ lat, lng });
      if (!name && info.resolved_url) setLinkUrl(info.resolved_url);
      setStep('form');
      setLinkOpen(false);
      setLinkText('');
      toast.show(
        name
          ? tr('링크에서 장소 정보를 채웠어요.', 'Filled the place details from the link.')
          : tr('링크를 읽었어요. 장소명만 입력해 주세요.', 'Link read. Just add a place name.'),
        'success',
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('링크를 읽지 못했어요.', "Couldn't read the link."), 'error');
    } finally {
      setLinkBusy(false);
    }
  };

  /**
   * 수정 화면에서 좌표를 앱 안에서 고친다(v23.22 ③).
   * 예전에는 '지도 위치 34.66845, 135.50321'을 읽기만 해서, 좌표가 틀리거나 비어 있으면
   * 장소를 지우고 검색으로 다시 추가하는 길밖에 없었다.
   *  - '이름·주소로 찾기': 지금 장소명으로 지도 소스를 다시 조회해 핀을 붙인다.
   *  - '지도에서 위치 고르기': 지도를 펼쳐 원하는 곳을 찍고 그 위치로 지정한다.
   */
  const coordBase = useMemo(
    () => coords ?? tempPick ?? contextCenter ?? searchContext.center ?? areaCenter(plan?.destination || destination),
    [coords, tempPick, contextCenter, searchContext.center, plan?.destination, destination],
  );

  const applyTempPick = () => {
    const target = tempPick;
    if (!target) return;
    setCoords(target);
    setCoordOpen(false);
    setTempPick(null);
    void reverseOsm(target.lat, target.lng).then((row) => {
      if (!row) return;
      setAddress((prev) => prev || row.address);
      if (overseasSearch) setLocalAddress((prev) => prev || row.address);
    });
    toast.show(tr('지도 위치를 바꿨어요 · 저장을 눌러 반영하세요.', 'Map pin updated · tap Save to apply.'), 'success');
  };

  const findCoordsByName = async () => {
    const q = (title.trim() || address.trim()).trim();
    if (q.length < 2) {
      toast.show(tr('장소명이나 주소를 먼저 적어 주세요.', 'Enter a place name or address first.'), 'error');
      return;
    }
    setCoordBusy(true);
    try {
      const usable = (row: { lat?: number; lng?: number }) =>
        typeof row.lat === 'number' && typeof row.lng === 'number' && Number.isFinite(row.lat) && Number.isFinite(row.lng);
      let hit: { lat: number; lng: number; address: string } | null = null;
      if (overseasSearch) {
        const rows = await searchOverseasPlaces({
          query: q,
          center: coordBase,
          destination,
          countryCode: searchContext.countryCode,
        }).catch(() => []);
        const first = rows.find(usable);
        if (first) hit = { lat: first.lat, lng: first.lng, address: first.address || '' };
      } else {
        const rows = await searchKakaoContextual(q, { center: coordBase }).catch(() => []);
        const first = rows.find(usable);
        if (first) hit = { lat: first.lat, lng: first.lng, address: first.address || '' };
        if (!hit) {
          const osm = await searchOsm(q, coordBase).catch(() => []);
          const firstOsm = osm.find(usable);
          if (firstOsm) hit = { lat: firstOsm.lat, lng: firstOsm.lng, address: firstOsm.address || '' };
        }
      }
      if (!hit) {
        toast.show(
          tr('지도에서 이 장소를 찾지 못했어요. 아래 지도에서 직접 위치를 찍어 주세요.', 'Could not find it on the map — pick the spot on the map below.'),
          'error',
        );
        return;
      }
      const found = hit;
      setCoords({ lat: found.lat, lng: found.lng });
      setMapCenter({ lat: found.lat, lng: found.lng });
      if (found.address) {
        setAddress((prev) => prev || found.address);
        if (overseasSearch) setLocalAddress((prev) => prev || found.address);
      }
      toast.show(
        tr(`지도 위치를 찾았어요 · ${found.lat.toFixed(5)}, ${found.lng.toFixed(5)}`, `Map pin found · ${found.lat.toFixed(5)}, ${found.lng.toFixed(5)}`),
        'success',
      );
    } finally {
      setCoordBusy(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await db.deleteItem(item.id);
      toast.show(tr('장소를 삭제했어요.', 'Place deleted.'));
      onSaved();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('삭제하지 못했어요.', "Couldn't delete it."), 'error');
    }
  };

  return (
    <>
    <Sheet
      open={open}
      onClose={requestClose}
      title={item ? tr('장소 수정', 'Edit place') : step === 'search' ? tr('장소 추가', 'Add a place') : tr('장소 정보', 'Place details')}
      size={step === 'search' ? 'tall' : 'default'}
      subtitle={
        step === 'search'
          ? tr('검색하거나 내 장소를 직접 입력할 수 있어요.', 'Search, or enter your own place.')
          : !item && continueAdd
            ? tr(
                `연속 추가 ${addedCount + 1}번째 장소 · ${time || '시간 미정'} · 저장해도 이 창은 열려 있어요`,
                `Place ${addedCount + 1} · ${time || 'time TBD'} · this sheet stays open`,
              )
            : tr('시간과 카테고리를 정리해 두세요.', 'Set the time and category.')
      }
      footer={
        step === 'form' ? (
          <div className="space-y-2">
            {!item && (
              <div
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 transition-colors ${
                  continueAdd ? 'bg-brand-50' : 'bg-[#F7F8FA]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setContinueMode(!continueAdd)}
                  aria-pressed={continueAdd}
                  className="min-w-0 flex-1 text-left"
                  data-testid="place-continue-row"
                >
                  <span className={`block text-[12.5px] font-bold ${continueAdd ? 'text-brand' : 'text-ink-soft'}`}>
                    {tr('연속으로 추가', 'Keep adding')}
                    {addedCount > 0 && (
                      <span className="ml-1 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        {tr(`${addedCount}곳 담음`, `${addedCount} added`)}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-ink-mute">
                    {tr('저장해도 이 창이 열려 있어 다음 장소를 바로 넣어요', 'Stay on this sheet to add the next place')}
                  </span>
                </button>
                <Switch checked={continueAdd} onChange={setContinueMode} label={tr('연속으로 추가', 'Keep adding')} />
              </div>
            )}
            <div className="flex gap-2">
              {item && (
                <button
                  type="button"
                  onClick={remove}
                  className={`flex items-center justify-center gap-1 rounded-xl px-4 text-[13px] font-semibold ${
                    confirmDelete ? 'bg-[#FFECEE] text-[#B92F2F]' : 'bg-[#F2F4F6] text-ink-mute'
                  }`}
                >
                  <Trash2 size={15} /> {confirmDelete ? tr('정말 삭제', 'Really delete') : tr('삭제', 'Delete')}
                </button>
              )}
              <button type="button" className="btn-primary flex-1" disabled={saving} onClick={save} data-testid="place-save">
                {saving ? tr('저장 중…', 'Saving…') : item ? tr('수정 완료', 'Save changes') : tr('이 장소 추가', 'Add this place')}
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {step === 'search' ? (
        /* order-* 로 순서를 잡는다: 검색어가 있으면 결과(order-3)가 입력창 바로 아래,
           지도 링크·지도 앱 같은 부가 카드는 그 아래(order-4·5)로 내려간다(v23.22). */
        <div className="flex flex-col pb-2">
          {/* 검색창은 시트 위에 고정 — 결과 목록이 길어도 항상 손 닿는 곳에 둔다(v23.25). */}
          <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-1 pt-1">
          <div className="relative order-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              className="input pl-10"
              data-testid="place-search-input"
              placeholder={
                overseasSearch
                  ? tr(`현지 장소·주소 검색 (예: ${searchExampleText})`, `Search places (e.g. ${searchExampleText})`)
                  : searchContext.scope === 'korea'
                    ? tr(`한국 장소·지역으로 검색 (예: ${searchExampleText}, 서대문구 나오스시)`, `Search Korean places (e.g. ${searchExampleText}, Naosushi)`)
                    : tr(`장소명, 지역으로 검색 (예: ${searchExampleText})`, `Search by place or area (e.g. ${searchExampleText})`)
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // 다른 말을 치면 '필터 끈 검색'·'이름 변환 건너뛰기'는 풀린다.
                if (broaden) setBroaden(false);
                if (moreInputOpen) setMoreInputOpen(false);
                if (nameWaitSkipped) setNameWaitSkipped(false);
              }}
              autoComplete="off"
              // 시트를 열면 바로 칠 수 있게 — 검색창을 한 번 더 누르게 하지 않는다.
              autoFocus
            />
          </div>
          </div>

          {/* 지금 무엇을 기준으로 찾는지 한 줄로 — 여행 도시·그날 일정·한국 위주 */}
          <p
            className="order-2 mt-2 flex items-center gap-1 rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[10.5px] font-semibold text-ink-soft"
            data-testid="place-search-context"
            data-scope={searchContext.scope}
            data-basis={searchContext.basis}
            data-hint={searchContext.city}
          >
            {tr(searchContext.hint, searchContext.hintEn)}
          </p>

          {/* 지도 앱에서 본 장소를 그대로 붙여넣어 추가 — 검색어가 있으면 한 줄로 접어 아래에 둔다
             v23.54 ① — 0건 화면에서는 '다른 방법으로 추가' 접기를 열었을 때만 보인다. */}
          {(!zeroResults || moreInputOpen) && (
          <div className={`order-4 ${hasQuery ? 'mt-1.5' : 'mt-2'}`}>
            {zeroResults && moreInputOpen && !linkOpen ? (
              /*
               * v23.55 ② — 0건 화면 '다른 방법으로 추가' 안을 **하나의 리스트형 메뉴**로 통일한다.
               * 예전에는 구글맵 링크(테두리 없는 띠) · 지도 링크(반투명 점선 칸) · 내 장소(점선 테두리) ·
               * 지도 앱(작은 칩 줄)이 저마다 다른 모양이라 같은 '보조 수단'으로 읽히지 않았다.
               * 이제 한 카드 안의 같은 모양(아이콘 · 이름 · 꾸리표)인 줄들로 묶고, 지도 앱은 마지막 칸으로 둔다.
               */
              <div className="overflow-hidden rounded-xl border border-[#E9EDF2] bg-white" data-testid="place-more-input-menu">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    [query.trim(), destination].filter(Boolean).join(' '),
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center gap-2 px-2.5 py-2.5 text-left text-[12px] font-bold text-ink active:bg-[#F7F8FA]"
                  data-testid="place-google-maps-search"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-[13px]" aria-hidden>
                    🗺️
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {tr(`구글맵에서 '${query.trim()}' 검색`, `Search “${query.trim()}” on Google Maps`)}
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold text-ink-faint">{tr('새 탭', 'New tab')}</span>
                </a>
                <div className="h-px bg-[#F2F4F6]" aria-hidden />
                <button
                  type="button"
                  onClick={() => setLinkOpen(true)}
                  className="flex w-full items-center gap-2 px-2.5 py-2.5 text-left text-[12px] font-bold text-ink active:bg-[#F7F8FA]"
                  data-testid="place-link-open"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-ink-soft" aria-hidden>
                    <Link2 size={14} />
                  </span>
                  <span className="min-w-0 flex-1">{tr('지도 링크로 추가', 'Add by map link')}</span>
                  <ChevronRight size={14} className="shrink-0 text-ink-faint" aria-hidden />
                </button>
                <div className="h-px bg-[#F2F4F6]" aria-hidden />
                <button
                  type="button"
                  onClick={() => pick(query.trim(), readCategoryMemory() ?? 'etc', '', true)}
                  className="flex w-full items-center gap-2 px-2.5 py-2.5 text-left text-[12px] font-bold text-ink active:bg-[#F7F8FA]"
                  data-testid="place-custom-open"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-brand" aria-hidden>
                    <Plus size={14} />
                  </span>
                  <span className="min-w-0 flex-1">{tr('내 장소로 직접 입력', 'Enter my own place')}</span>
                  <ChevronRight size={14} className="shrink-0 text-ink-faint" aria-hidden />
                </button>
                <div className="h-px bg-[#F2F4F6]" aria-hidden />
                <div className="px-2.5 py-2" data-testid="place-map-apps">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-mute">
                    <Navigation size={11} className="text-brand" aria-hidden /> {tr('지도 앱에서 찾기', 'Find in a map app')}
                  </p>
                  <MapOpenRow
                    className="mt-1.5"
                    size="sm"
                    showLabel={false}
                    target={{ title: query.trim() }}
                    overseas={overseas}
                    testIdPrefix="place-search-map"
                  />
                </div>
              </div>
            ) : !linkOpen ? (
              hasQuery ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLinkOpen(true)}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-[#E5E8EB] bg-white text-[11.5px] font-bold text-ink-soft active:bg-[#F7F8FA]"
                    data-testid="place-link-open"
                  >
                    <Link2 size={13} /> {tr('지도 링크로 추가', 'Add by map link')}
                  </button>
                  <button
                    type="button"
                    onClick={() => pick(query.trim(), readCategoryMemory() ?? 'etc', '', true)}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-dashed border-brand/40 bg-brand-50/40 text-[11.5px] font-bold text-brand-700 active:bg-brand-50"
                    data-testid="place-custom-open"
                  >
                    <Plus size={13} /> {tr('내 장소로 직접 입력', 'Enter my own place')}
                  </button>
                </div>
              ) : (
              <button
                type="button"
                onClick={() => setLinkOpen(true)}
                className="flex w-full items-center gap-2 rounded-xl border border-[#E5E8EB] bg-white p-2.5 text-left active:bg-[#F7F8FA]"
                data-testid="place-link-open"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-ink-soft">
                  <Link2 size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-bold text-ink">{tr('지도 링크 붙여넣기', 'Paste a map link')}</span>
                  <span className="block text-[12px] leading-snug text-ink-soft" data-testid="place-link-desc">
                    {tr(
                      '네이버지도·카카오맵·구글맵 링크를 넣으면 장소 정보가 자동으로 채워져요',
                      'Paste a link from Naver, Kakao or Google Maps and the details fill in.',
                    )}
                  </span>
                </span>
              </button>
              )
            ) : (
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-2.5" data-testid="place-link-panel">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-bold text-brand-700">{tr('지도 링크 붙여넣기', 'Paste a map link')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLinkOpen(false);
                      setLinkText('');
                    }}
                    className="rounded-full p-1 text-ink-faint"
                    aria-label={tr('닫기', 'Close')}
                  >
                    <X size={13} />
                  </button>
                </div>
                <textarea
                  className="input mt-1.5 min-h-[64px] resize-none text-[12px]"
                  placeholder={tr(
                    'https://naver.me/… · http://kko.to/… · https://maps.app.goo.gl/…\n(공유할 때 함께 복사된 장소명·주소 줄을 같이 붙여넣어도 돼요)',
                    'https://naver.me/… · http://kko.to/… · https://maps.app.goo.gl/…\n(Place name and address lines copied with it are fine too)',
                  )}
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  data-testid="place-link-input"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => void applyLink(linkText)}
                  disabled={linkBusy || !linkText.trim()}
                  className="btn-primary mt-1.5 flex items-center justify-center gap-1 py-2.5 text-[12.5px]"
                  data-testid="place-link-apply"
                >
                  {linkBusy ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> : <Link2 size={14} />}
                  {linkBusy ? tr('링크 읽는 중…', 'Reading link…') : tr('링크 읽어서 채우기', 'Read link')}
                </button>
              </div>
            )}
          </div>
          )}

          {query.trim().length > 0 && (!zeroResults || moreInputOpen) && !(zeroResults && moreInputOpen && !linkOpen) && (
            <div className="order-5">
            <MapOpenRow
              className="mt-2"
              size="sm"
              target={{ title: query.trim() }}
              overseas={overseas}
              testIdPrefix="place-search-map"
            />
            </div>
          )}

          <div className="order-3 mt-3 space-y-1">
            {/* v23.55 ③ (교차검증 보정) — 1차 무료 검색 중에만 이 상자를 보여 준다.
                예전 조건(!nameStage)은 '기다리지 않기'를 누른 뒤 nameStage 가 거짓이 되며
                이름 변환을 건너뛰었는데도 '장소를 찾는 중…'이 다시 튀어나왔다. */}
            {hasQuery && firstSearching && results.length === 0 && (
              <div
                className="flex items-center gap-2 rounded-xl bg-[#F7F8FA] px-3 py-3 text-[12px] font-semibold text-ink-mute"
                data-testid="place-searching"
              >
                <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> {tr('장소를 찾는 중…', 'Looking for places…')}
              </div>
            )}
            {hasQuery && nameStage && results.length === 0 && (
              /*
               * v23.55 ③ — 무료 1차 검색이 끝난 뒤에는 **AI 이름 변환 대기**를 따로 보여 준다.
               * 예전에는 이 단계도 '전세계 장소 검색 중…'으로 같은 말을 해, 사용자가 무슨 일이 벌어지는지,
               * 얼마나 더 기다려야 하는지 알 수 없었다. 단계·예상 시간을 밝히고 기다리지 않거나
               * 다른 방법으로 추가할 길을 같이 준다.
               */
              <div
                className="rounded-xl border border-[#DCE9FF] bg-[#F4F8FF] px-3 py-2.5"
                data-testid="place-name-resolving"
                role="status"
              >
                <p className="flex items-center gap-2 text-[12px] font-bold text-brand-700">
                  <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />
                  {tr('해외 장소 이름 찾는 중…', 'Finding the local name…')}
                  <span className="ml-auto rounded-full bg-white px-1.5 py-0.5 text-[9.5px] font-extrabold text-brand" data-testid="place-name-resolving-step">
                    {tr('2단계', 'Step 2')}
                  </span>
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft" data-testid="place-name-resolving-note">
                  {tr(
                    '무료 지도에서 바로 못 찾아 현지어 이름으로 다시 찾고 있어요. 최대 18초 걸려요.',
                    'Not found on the free map yet — retrying with the local name. Up to 18 seconds.',
                  )}
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMoreInputOpen(true)}
                    data-testid="place-name-other-way"
                    className="min-h-[36px] flex-1 rounded-lg bg-white px-2 text-[11px] font-bold text-brand ring-1 ring-[#DCE9FF] active:bg-brand-50"
                  >
                    {tr('다른 방법으로 추가', 'Add another way')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      /* v23.57 ③ — '기다리지 않기'를 누른 사람이 바로 다음 수를 고를 수 있게
                         '다른 방법으로 추가' 메뉴를 그 자리에서 펼쳐 둔다(0건 화면의 보조 입력 4줄). */
                      setNameWaitSkipped(true);
                      setMoreInputOpen(true);
                    }}
                    data-testid="place-name-wait-skip"
                    className="min-h-[36px] shrink-0 rounded-lg bg-white px-2.5 text-[11px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA]"
                  >
                    {tr('기다리지 않기', 'Stop waiting')}
                  </button>
                </div>
              </div>
            )}
            {query.trim().length === 1 && !searching && results.length === 0 && (
              <div
                className="rounded-xl bg-[#FFF8EC] px-3 py-2.5 text-[11.5px] font-semibold leading-relaxed text-[#8A5A12]"
                data-testid="place-no-results"
              >
                {tr(
                  '검색 결과가 없어요. 두 글자 이상으로 찾거나 아래에서 직접 추가해 보세요.',
                  'No results. Try two or more characters, or add it yourself below.',
                )}
              </div>
            )}

            {results.map((place) => {
              const meta = CATEGORY_META[place.category];
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() =>
                    pick(
                      place.name,
                      place.category,
                      place.address,
                      false,
                      typeof place.lat === 'number' && typeof place.lng === 'number'
                        ? { lat: place.lat, lng: place.lng }
                        : undefined,
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors active:bg-[#F7F8FA]"
                  data-testid="place-recommended-result"
                  data-name={place.name}
                  data-category={place.category ?? ''}
                >
                  <span
                    role="button"
                    tabIndex={thumbPhotos[placePhotoKey(place)]?.kind === 'photo' ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      openViewer(thumbPhotos[placePhotoKey(place)], place.name, place.address);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        openViewer(thumbPhotos[placePhotoKey(place)], place.name, place.address);
                      }
                    }}
                    aria-label={tr(`${place.name} 사진 크게 보기`, `View the ${place.name} photo larger`)}
                    className="shrink-0 rounded-box"
                    data-testid="place-thumb-btn"
                  >
                    <PlaceThumb
                      photo={thumbPhotos[placePhotoKey(place)] ?? null}
                      loading={Boolean(thumbLoading[placePhotoKey(place)])}
                      category={place.category}
                      lat={place.lat}
                      lng={place.lng}
                      size={68}
                      alt={place.name}
                      badge
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">{place.name}</span>
                    <span className="mt-0.5 flex items-start gap-0.5 text-[11px] text-ink-mute">
                      <MapPin size={10} className="mt-[3px] shrink-0" />{' '}
                      <span className="line-clamp-2 break-words leading-snug" title={place.address}>{place.address}</span>
                    </span>
                  </span>
                  <span className={`chip ${meta.badge}`}>{categoryLabel(place.category ?? 'etc')}</span>
                </button>
              );
            })}

            {/*
             * v23.56 ① — 이름 변환 대기 카드(place-name-resolving)가 떠 있는 동안에는
             * 아래 출처 줄이 **같은 말을 스피너와 함께 되풀이**해(3자 공통 지적: "2단계 카드 아래
             * '해외 장소 이름 찾는 중…'이 겹쳐 보인다") 대기 안내가 두 개로 갈라졌다.
             * 결과가 아직 0건이면 카드가 그 역할을 하므로 출처 줄을 숨기고,
             * 1차 결과가 이미 있는 경우(카드가 없는 경우)에만 출처 줄이 단계를 알린다.
             */}
            {query.trim().length >= 2 && !(nameStage && results.length === 0) && (
              <div className="mt-1 border-t border-[#F2F4F6] pt-1" data-testid="place-remote-results">
                <p className="flex flex-wrap items-center gap-x-1 px-1 py-1 text-[12px] font-bold text-ink-mute" data-testid="place-remote-source" data-net-state={netState}>
                  {firstSearching || nameStage ? <Loader2 size={10} className="animate-spin motion-reduce:animate-none" /> : '🌐'}
                  {firstSearching
                    ? tr('전세계 장소 검색 중…', 'Searching places worldwide…')
                    : nameStage
                      ? tr('해외 장소 이름 찾는 중…', 'Finding the local name…')
                      : remoteSource === 'kakao'
                      ? tr('카카오맵 검색 결과', 'From Kakao Map')
                      : remoteSource === 'photon'
                        ? overseasSearch
                          ? tr('해외 장소 검색 결과 · OpenStreetMap(오픈스트리트맵)', 'Places for this trip · OpenStreetMap')
                          : tr('전세계 장소 검색 결과 · OpenStreetMap(오픈스트리트맵)', 'Worldwide results · OpenStreetMap')
                        : remoteSource === 'osm'
                          ? tr('OpenStreetMap 검색 결과', 'From OpenStreetMap')
                          : netState === 'offline'
                            ? tr('오프라인이에요 · 연결되면 지도 검색이 다시 돼요', 'You are offline · map search works again once connected')
                            : netState === 'failed'
                              ? tr('지도 검색을 불러오지 못했어요 · 아래에서 직접 입력해 보세요', 'Could not load map results · add it manually below')
                              : zeroResults
                                ? tr("지도 검색 결과가 없어요 · '다른 방법으로 추가'에서 고를 수 있어요", 'No map results · pick one under “Add another way”')
                                : tr('지도 검색 결과가 없어요 · 아래에서 직접 입력할 수 있어요', 'No map results · add it manually below')}
                  {/*
                   * v23.52 ③ — 지도 검색 결과(카카오·Photon·OSM)에는 영업시간·평점이 담기지 않는다.
                   * 3자 평가가 "장소 데이터가 빈약해 보이는데 이유를 모르겠다"고 했고,
                   * 사실은 **데이터 한계**다. 결과 목록 머리에서 한 번만 말해
                   * (행마다 붙이면 8줄이 늘어 밀도가 나빠진다) 오해를 걷어낸다.
                   */}
                  {!searching && Boolean(remoteSource) && (
                    <span className="font-semibold text-ink-mute" data-testid="place-source-note">
                      · {tr('영업시간·평점은 담기지 않아요', 'no hours or ratings')}
                    </span>
                  )}
                </p>
                {/* v23.146 ③ — 연결 실패(온라인)면 같은 검색어로 한 번 더 시도할 수 있게 한다. 오프라인은 연결을 기다린다. */}
                {!searching && !nameStage && netState === 'failed' && remote.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setSearchRetry((n) => n + 1)}
                    className="mt-1 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl border border-[#E9EDF2] bg-white px-2.5 py-2 text-[12px] font-bold text-brand active:bg-[#F7F8FA]"
                    data-testid="place-search-retry"
                  >
                    <RefreshCw size={12} aria-hidden="true" /> {tr('다시 검색', 'Search again')}
                  </button>
                )}
                {remote.map((row) => {
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() =>
                        // 분류를 모르면 '명소'로 단정하지 않는다 — 해외 결과가 전부 명소로 보이던 문제(v23.22 A2).
                        pick(row.name, row.category ?? guessCategory(row.name) ?? 'etc', row.address, false, { lat: row.lat, lng: row.lng })
                      }
                      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left active:bg-[#F7F8FA]"
                      data-testid="place-remote-result"
                      data-name={row.name}
                      data-category={row.category ?? ''}
                      /* 행마다 같은 말을 붙이면 목록이 길어지므로, 읽기 도구에는 행 이름에 담는다(v23.52 ③).
                         출처(카카오·Photon·OSM)마다 이름을 박지 않고, 앱이 담지 않는 것만 말한다. */
                      aria-label={`${row.name} · ${row.address} · ${tr('영업시간·평점 없음', 'no hours or ratings')}`}
                    >
                      <span
                        role="button"
                        tabIndex={thumbPhotos[placePhotoKey(row)]?.kind === 'photo' ? 0 : -1}
                        onClick={(e) => {
                          e.stopPropagation();
                          openViewer(thumbPhotos[placePhotoKey(row)], row.name, row.address);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            openViewer(thumbPhotos[placePhotoKey(row)], row.name, row.address);
                          }
                        }}
                        aria-label={tr(`${row.name} 사진 크게 보기`, `View the ${row.name} photo larger`)}
                        className="shrink-0 rounded-box"
                        data-testid="place-thumb-btn"
                      >
                        <PlaceThumb
                          photo={thumbPhotos[placePhotoKey(row)] ?? null}
                          loading={Boolean(thumbLoading[placePhotoKey(row)])}
                          category={row.category ?? 'etc'}
                          lat={row.lat}
                          lng={row.lng}
                          size={68}
                          alt={row.name}
                          badge
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{row.name}</span>
                        {/* 주소는 '선택' 버튼 앞에서 두 줄까지 — 한 줄 truncate 는 flex 안에서 말줄임(…)도 없이 잘렸다(v23.27). */}
                        <span className="mt-0.5 flex items-start gap-0.5 text-[10.5px] text-ink-mute">
                          <MapPin size={9} className="mt-[3px] shrink-0" />{' '}
                          <span className="line-clamp-2 break-words leading-snug" title={row.address} data-testid="place-remote-address">
                            {row.address}
                          </span>
                        </span>
                      </span>
                      <span className="chip shrink-0 bg-brand-50 text-[10px] text-brand">{tr('선택', 'Use')}</span>
                    </button>
                  );
                })}
                {remote.length === 0 && query.trim().length >= 2 && !broaden && (partialDone || !searching) && (
                  <button
                    type="button"
                    onClick={() => setBroaden(true)}
                    className="mt-1 flex w-full items-center justify-between gap-1 rounded-xl border border-brand/30 bg-brand-50/50 px-2.5 py-2 text-[11.5px] font-bold text-brand-700 active:bg-brand-50"
                    data-testid="place-search-broaden"
                  >
                    <span>🌏 {tr('지역 필터 끄고 전체 검색', 'Search everywhere (turn off area filter)')}</span>
                    <span className="text-[10px] font-semibold text-brand/70">
                      {overseasSearch ? tr('전세계', 'Worldwide') : tr('전국', 'Nationwide')}
                    </span>
                  </button>
                )}
                {broaden && (
                  <p
                    className="mt-1 rounded-lg bg-[#F7F8FA] px-2.5 py-2 text-[10.5px] font-semibold text-ink-mute"
                    data-testid="place-search-broaden-basis"
                  >
                    {tr(
                      '지역 필터를 끄고 전체에서 찾았어요 · 다른 말로도 찾아보세요',
                      'Searched everywhere with the area filter off · try another word too',
                    )}
                  </p>
                )}
                {zeroResults && (
                  <button
                    type="button"
                    onClick={() => setMoreInputOpen((v) => !v)}
                    aria-expanded={moreInputOpen}
                    className="mt-1 flex w-full items-center justify-between gap-1 rounded-xl border border-[#E9EDF2] bg-white px-2.5 py-2 text-[11.5px] font-bold text-ink-soft active:bg-[#F7F8FA]"
                    data-testid="place-more-input-toggle"
                  >
                    <span>{tr('다른 방법으로 추가', 'Add another way')}</span>
                    <span className="text-[10px] font-semibold text-ink-faint">
                      {moreInputOpen ? tr('접기', 'Hide') : tr('펼치기', 'Show')}
                    </span>
                  </button>
                )}
                {/* v23.54 — 0건 화면에서 접기를 열었으면 이름 변환을 기다리는 중이어도 구글맵 검색을 함께 보여 준다. */}
                {remote.length === 0 && query.trim().length >= 2 && (zeroResults ? moreInputOpen && linkOpen : !searching) && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [query.trim(), destination].filter(Boolean).join(' '),
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center justify-between gap-1 rounded-xl border border-[#E9EDF2] bg-white px-2.5 py-2 text-[11.5px] font-bold text-brand active:bg-[#F7F8FA]"
                    data-testid="place-google-maps-search"
                  >
                    <span>🗺️ {tr(`구글맵에서 '${query.trim()}' 검색`, `Search “${query.trim()}” on Google Maps`)}</span>
                    <span className="text-[10px] font-semibold text-ink-faint">{tr('새 탭', 'New tab')}</span>
                  </a>
                )}
              </div>
            )}

            {query.trim().length === 0 && savedPlaces.length > 0 && (
              <div className="rounded-xl border border-[#E9EDF2] bg-white p-2" data-testid="place-saved-places">
                <p className="flex items-center gap-1 px-1 pb-1 text-[11px] font-bold text-ink">
                  <MapPin size={12} className="text-brand" />
                  {tr('내 저장 장소', 'My saved places')}
                  <span className="rounded-full bg-brand-50 px-1.5 text-[9.5px] font-bold text-brand">{savedPlaces.length}</span>
                  <span className="ml-auto text-[9.5px] font-medium text-ink-faint">
                    {tr('＋는 바로 추가', 'Tap + to add now')}
                  </span>
                </p>
                <div className="max-h-[150px] space-y-0.5 overflow-y-auto">
                  {savedPlaces.slice(0, 20).map((place) => (
                    <div key={place.id} className="flex items-stretch gap-1 rounded-lg active:bg-[#F7F8FA]">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof place.lat === 'number' && typeof place.lng === 'number') {
                            pick(place.name ?? '', place.category ?? 'etc', place.address ?? '', true, { lat: place.lat, lng: place.lng });
                            setMemo(place.memo ?? '');
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1.5 text-left"
                        data-testid="place-saved-select"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F7F8FA] text-[13px]">
                          {CATEGORY_META[place.category].emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold text-ink">{place.name}</span>
                          <span className="block truncate text-[10.5px] text-ink-mute">
                            {place.region || place.address || place.memo}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void addSavedPlaceNow(place)}
                        className="w-9 shrink-0 text-[16px] font-black text-brand"
                        aria-label={tr(`${place.name} 바로 추가`, `Add ${place.name} now`)}
                        data-testid="place-saved-quick-add"
                      >
                        +
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {query.trim().length === 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11.5px] font-semibold text-ink-mute">
                  {overseasSearch ? tr('이 여행지에서 찾기', 'Search in this destination') : tr('자주 찾는 장소', 'Frequently used places')}
                </p>
                {(overseasSearch
                  ? [destination.split(' ').filter(Boolean).slice(-1)[0] || destination].filter(Boolean)
                  : lang === 'en'
                    ? ['Seongsu', 'Osaka', 'Jeju']
                    : ['성수', '오사카', '제주']
                ).map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setQuery(area)}
                    className="mr-1.5 rounded-full bg-[#F2F4F6] px-3 py-1.5 text-[12px] font-medium text-ink-soft"
                  >
                    {area}
                  </button>
                ))}
                {overseasSearch && (
                  <p className="text-[12px] leading-relaxed text-ink-soft" data-testid="place-overseas-hint">
                    {tr(
                      '현지어·영문 이름으로 더 잘 찾아져요. 지도에서 직접 골라도 돼요.',
                      'The local or English name finds it best. You can also pick it on the map.',
                    )}
                  </p>
                )}
                {/*
                 * v23.68 ⑤ — 해외 장소 카드에 **앱이 담지 않는 것과 대신 할 수 있는 일**을 한 줄로 적는다
                 * (Gemini 제안: "영업시간·평점은 직접 메모" — 추가 유료 API 없이).
                 * 같은 말을 이미 결과 목록 머리(place-source-note)가 하지만, 입력을 마치고 카드를 저장하는
                 * 이 자리에서는 '그럼 어떻게 하지'가 남는다 — 메모로 적어 두는 길을 바로 옆에 붙인다.
                 */}
                {overseasSearch && (
                  <p className="text-[12px] leading-relaxed text-ink-soft" data-testid="place-overseas-memo-hint">
                    {tr(
                      '영업시간·평점은 담기지 않아요 — 장소 메모에 적어 두면 일정에서 바로 보여요.',
                      'No opening hours or ratings — add them in the place note to see them in your plan.',
                    )}
                  </p>
                )}
                {/*
                 * v23.91 ④ — 장소 정보가 어디에서 오는지 한 줄로 밝힌다(무료 범위 데이터의 출처).
                 * 국내는 카카오맵, 해외는 OpenStreetMap 계열 검색이고, 평점·영업시간이 없는 이유와 이어진다.
                 */}
                <p className="text-[12px] leading-relaxed text-ink-soft" data-testid="place-source-credit">
                  {tr(
                    '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)',
                    'Place data — Kakao Map (Korea) · OpenStreetMap (overseas)',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => pick('', readCategoryMemory() ?? 'etc', '', true)}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl border border-[#E9EDF2] p-3 text-[13px] font-semibold text-ink-soft"
                >
                  <Plus size={16} className="text-brand" /> {tr('내 장소 직접 입력', 'Enter my own place')}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* v23.90 ④ — 필드 간격 16→14px: 390×844 첫 화면에서 '지도 앱에서 찾기' 해외 안내 줄(place-map-abroad-note)이
           고정 푸터 경계에 반쯤 걸쳐 잘려 보이던 것을 막는다(외부 평가 Gemini Pro). 입력 필드는 그대로. */
        <div className="space-y-[12px] pb-2">
          {!item && (
            <button
              type="button"
              onClick={() => setStep('search')}
              className="-ml-1 flex items-center gap-0.5 text-[12.5px] font-semibold text-ink-mute"
            >
              <ChevronLeft size={15} /> {tr('장소 다시 검색', 'Search again')}
            </button>
          )}

          <div>
            <label className="label" htmlFor="place-title">
              {tr('장소명', 'Place name')}
            </label>
            <input
              id="place-title"
              className="input"
              placeholder={tr(`예) ${titleExampleText}`, `e.g. ${titleExampleText}`)}
              value={title}
              maxLength={40}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="place-title"
            />
          </div>

          <div>
            <span className="label">{tr('카테고리', 'Category')}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setCategoryTouched(true);
                      rememberCategory(cat);
                    }}
                    className={`rounded-xl px-2 py-2.5 text-[12px] font-semibold transition-all ${
                      active ? 'bg-ink text-white shadow-sm' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {meta.emoji} {categoryLabel(cat)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="label flex items-center gap-1">
                <label htmlFor="place-time">{tr('시간', 'Time')}</label>
                {/* 11px 글씨의 작은 '미정' 링크(34×15px)는 찾기 어렵고 누르기도 어려웠다.
                    시간은 선택이라는 점이 한눈에 보이게 40px 높이의 토글 단추로 바꿨다(v23.22). */}
                <button
                  type="button"
                  onClick={() => setTime(time ? '' : defaultTimeRef.current || '10:00')}
                  aria-pressed={!time}
                  className={`ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${
                    time ? 'border-[#E5E8EB] bg-white text-ink-mute' : 'border-brand-300 bg-brand-50 text-brand'
                  }`}
                  aria-label={tr('시간을 미정으로 두기 (원하는 사람만 시간 지정)', 'Leave the time open — set a time only if you want')}
                  title={tr('시간을 넣지 않으면 그날 맨 뒤에 추가돼요', 'Without a time it goes to the end of the day')}
                  data-testid="place-time-toggle"
                >
                  🕒 {time ? tr('미정으로', 'No time') : tr('시간 지정', 'Set time')}
                </button>
              </div>
              {time ? (
                <input
                  id="place-time"
                  type="time"
                  className="input px-3"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  data-testid="place-time"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setTime(defaultTimeRef.current)}
                  className="flex h-[42px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[#D5DCE4] bg-[#F7F8FA] text-[11.5px] font-semibold text-ink-mute"
                  data-testid="place-time-unset"
                  aria-label={tr('시간 미정 — 눌러서 시간 넣기', 'Time TBD — tap to set a time')}
                >
                  🕒 {tr('시간 미정', 'Time TBD')}
                </button>
              )}
            </div>
            <div>
              <label className="label" htmlFor="place-cost">
                {tr('예상 비용', 'Estimated cost')} <span className="font-normal text-ink-mute">{tr('(원화 기준)', '(KRW)')}</span>
              </label>
              <input
                id="place-cost"
                className="input px-3 text-right"
                inputMode="numeric"
                placeholder="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
              />
              {/* v23.93 07b — 해외 일정에서도 비용은 원화(KRW)로 환산해 적는 칸임을 한 줄로 알려 준다.
                  v23.94 ③ — 10px·옅은 회색은 잘 안 읽혔다는 지적(Gemini Pro · Haiku 5.5)으로 11px·ink-soft 로 올린다.
                  v23.95 ③ — 최소 12px 상향(leading 15px · mt-0.5) — 390/360 한 줄·잘림 0 실측, 아래 해외 지도 안내 줄이
                  390px 시트 바닥에 잘리지 않게 한다. */}
              {overseasSearch && (
                <p className="mt-0.5 text-[12px] font-medium leading-[15px] text-ink-soft" data-testid="place-cost-hint">
                  {tr('해외도 원화로 환산해 적어요', 'Even overseas, enter KRW')}
                </p>
              )}
            </div>
          </div>
          {flightWarn && (
            <p
              className="-mt-2 flex items-start gap-1 rounded-xl border border-[#F3DFB8] bg-[#FFF8EC] px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-[#8A5A12]"
              data-testid="flight-time-warning"
            >
              <span>{flightTimingMessage(flightWarn, getLang())}</span>
            </p>
          )}
          {!time && (
            <p className="-mt-2 text-[12px] leading-relaxed text-ink-soft" data-testid="place-time-hint">
              {tr(
                '시간을 넣지 않으면 그날 맨 뒤에 추가돼요. 나중에 장소를 눌러 시간을 넣을 수 있어요.',
                'Without a time it is added at the end of the day. Tap the place later to set a time.',
              )}
            </p>
          )}

          <div>
            <label className="label" htmlFor="place-address">
              {tr('주소', 'Address')} <span className="font-normal text-ink-mute">{tr('(선택)', '(optional)')}</span>
            </label>
            <input
              id="place-address"
              className="input"
              placeholder={tr(`예) ${addressExampleText}`, `e.g. ${addressExampleText}`)}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              data-testid="place-address"
            />
          </div>

          <div>
            <label className="label" htmlFor="place-local-address">
              {tr('현지어 주소', 'Local-language address')}{' '}
              <span className="font-normal text-ink-mute">{tr('(선택 · 해외에서 기사님께 보여줄 때)', '(optional · to show the driver abroad)')}</span>
            </label>
            <input
              id="place-local-address"
              className="input px-3"
              placeholder={tr('예) 大阪市中央区難波1-2-3', 'e.g. 1-2-3 Namba, Osaka')}
              value={localAddress}
              onChange={(e) => setLocalAddress(e.target.value)}
              data-testid="place-local-address"
            />
          </div>

          <MapOpenRow
            target={{ title, address, lat: coords?.lat ?? item?.lat, lng: coords?.lng ?? item?.lng }}
            overseas={overseas}
            testIdPrefix="place-map"
          />

          {/* 지도 위치 — 읽기만 하던 줄을 고칠 수 있는 패널로 바꿈(v23.22 ③) */}
          <div className="rounded-2xl border border-[#E9EDF2] bg-[#FBFCFD] p-2.5" data-testid="place-coord-panel">
            <div className="flex items-start gap-1.5">
              <MapPin size={13} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                {coords ? (
                  <p className="text-[11.5px] font-bold text-ink-soft" data-testid="place-coords">
                    {tr('지도 위치', 'Map pin')} · {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </p>
                ) : (
                  <p className="text-[12px] font-semibold text-ink-soft" data-testid="place-coords-missing">
                    {tr('지도 위치 없음 · 지도·거리에 표시되지 않아요', 'No map pin · not shown on the map or distances')}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCoordOpen((v) => !v);
                  setMapCenter((prev) => prev ?? coordBase);
                }}
                aria-expanded={coordOpen}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 text-[11.5px] font-bold text-brand active:bg-brand-50"
                data-testid="place-coord-map-open"
              >
                🗺 {coordOpen ? tr('지도 접기', 'Hide map') : tr('지도에서 위치 고르기', 'Pick on the map')}
              </button>
              <button
                type="button"
                onClick={() => void findCoordsByName()}
                disabled={coordBusy}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E5E8EB] bg-white px-2.5 text-[11.5px] font-bold text-ink-soft active:bg-[#F7F8FA] disabled:opacity-50"
                data-testid="place-coord-refetch"
              >
                {coordBusy ? <Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> : '🔎'}
                {coordBusy ? tr('위치 찾는 중…', 'Finding the pin…') : tr('이름·주소로 찾기', 'Find by name')}
              </button>
              {coords && (
                <button
                  type="button"
                  onClick={() => {
                    setCoords(null);
                    setTempPick(null);
                    toast.show(tr('지도 위치를 지웠어요 · 저장을 눌러 반영하세요.', 'Map pin cleared · tap Save to apply.'));
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold text-ink-mute active:bg-[#F7F8FA]"
                  data-testid="place-coord-clear"
                >
                  {tr('좌표 지우기', 'Clear pin')}
                </button>
              )}
            </div>
            {/*
             * v23.104 ⑤ — 장소 상세에도 데이터 출처 한 줄(카드와 같은 문구 · 12px).
             * 해외는 OpenStreetMap 기반, 국내는 이름·좌표만 저장한다는 사실과 평점·영업시간이 없는 한계를 밝힌다.
             * v23.106 ③ — 카드와 같이 'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정'으로 줄여 390·360에서 한 줄.
             */}
            {/* v23.129 ② — 해외 출처 줄 명도 대비 상향(ink-mute → ink-soft) + '구글맵에서 열기'를 실제 구글맵 검색 딥링크로. */}
            <p className="mt-1.5 text-[12px] leading-snug text-ink-soft" data-testid="place-data-source">
              {overseas ? (
                <>
                  {/* v23.145 ④ — 출처 글자 'OSM' 이 무료 원본 지도 링크(타임라인 카드 출처 줄과 같은 규칙). */}
                  {tr('', 'from ')}
                  {typeof coords?.lat === 'number' && typeof coords?.lng === 'number' ? (
                    <a
                      href={osmSourceUrl(coords.lat, coords.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-brand underline decoration-brand/40 underline-offset-2"
                      data-testid="place-data-source-osm"
                      aria-label={tr(`${title.trim() || '장소'} OpenStreetMap 원본에서 보기`, 'Open on OpenStreetMap')}
                    >
                      OSM
                    </a>
                  ) : (
                    'OSM'
                  )}
                  {tr(' · 평점 없음 · ', ' · no ratings · ')}
                  <a
                    href={mapAppUrl('google', {
                      title: title.trim(),
                      address: address.trim(),
                      lat: coords?.lat ?? null,
                      lng: coords?.lng ?? null,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-brand underline decoration-brand/40 underline-offset-2"
                    data-testid="place-data-source-google"
                    aria-label={tr(`${title.trim() || '장소'} 구글맵에서 열기`, `Open ${title.trim() || 'place'} in Google Maps`)}
                  >
                    {tr('구글맵에서 열기', 'open Google Maps')}
                  </a>
                  {tr(' · 직선거리 추정', ' · straight-line')}
                </>
              ) : (
                tr('이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정', 'name and coordinates only · no ratings or hours · straight-line estimate')
              )}
            </p>
            {coordOpen && (
              <div className="mt-2" data-testid="place-coord-map">
                <MapView
                  center={mapCenter ?? coordBase}
                  zoom={16}
                  picked={tempPick ?? coords}
                  onPick={(lat, lng) => setTempPick({ lat, lng })}
                  onMove={(lat, lng) => setMapCenter({ lat, lng })}
                  draggable
                  fit="none"
                  height={220}
                  label={tr('장소 위치를 고르는 지도', 'Map to pick the place location')}
                  className="rounded-xl border border-[#E9EDF2]"
                  overseas={overseasSearch}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5">
                  <p className="min-w-0 truncate text-[10.5px] text-ink-mute">
                    {tempPick
                      ? `${tr('찍은 위치', 'Picked')} · ${tempPick.lat.toFixed(5)}, ${tempPick.lng.toFixed(5)}`
                      : tr('지도를 탭하면 그 위치에 핀이 꽂혀요', 'Tap the map to drop a pin')}
                  </p>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const center = mapCenter ?? coordBase;
                        setTempPick({ lat: center.lat, lng: center.lng });
                      }}
                      className="rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[10.5px] font-bold text-ink-soft"
                      data-testid="place-coord-center"
                    >
                      {tr('지도 가운데', 'Map center')}
                    </button>
                    <button
                      type="button"
                      onClick={applyTempPick}
                      disabled={!tempPick}
                      className="rounded-lg bg-brand px-2.5 py-1.5 text-[10.5px] font-bold text-white disabled:opacity-40"
                      data-testid="place-coord-apply"
                    >
                      {tr('이 위치로 지정', 'Use this spot')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {linkUrl && (
            <p className="-mt-2 flex items-center gap-1 truncate text-[12px] text-ink-soft" data-testid="place-link-saved">
              <Link2 size={10} className="shrink-0 text-brand" />
              <a href={linkUrl} target="_blank" rel="noreferrer" className="truncate underline decoration-dotted">
                {linkUrl}
              </a>
            </p>
          )}

          {(title.trim() || address.trim() || localAddress.trim()) && (
            <button
              type="button"
              onClick={() => setDriverOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1220] py-2.5 text-[12.5px] font-bold text-white"
              data-testid="place-driver-view"
            >
              🚕 {t('driver.entry')}
            </button>
          )}

          <div>
            <label className="label" htmlFor="place-memo">
              {tr('메모', 'Note')} <span className="font-normal text-ink-mute">{tr('(선택)', '(optional)')}</span>
            </label>
            <textarea
              id="place-memo"
              className="input min-h-[64px] resize-none"
              placeholder={
                overseasSearch
                  ? tr('예) 영업시간 10:00–22:00 · 평점 4.5', 'e.g. Open 10:00–22:00 · rating 4.5')
                  : tr('예) 웨이팅 30분, 2층 창가 자리', 'e.g. 30 min wait, window seat on 2F')
              }
              value={memo}
              maxLength={160}
              onChange={(e) => setMemo(e.target.value)}
            />
            {/*
             * v23.78 ④ — 해외 장소 메모의 경량 입력 보조(Claude: 저비용 완화). 스키마 변경 없이
             * 메모 문자열에 영업시간·평점 칸을 원탭으로 넣어 주는 템플릿 칩 두 개만 둔다 —
             * 사용자가 숫자만 고치면 된다. 이미 그 낱말이 메모에 있으면 다시 넣지 않는다.
             */}
            {overseasSearch && (
              <div className="mt-1 flex flex-wrap items-center gap-1" data-testid="place-memo-overseas-templates">
                <span className="text-[12px] font-semibold text-ink-soft">{tr('빠른 입력', 'Quick add')}</span>
                {[
                  { id: 'hours', snippet: tr('영업시간 00:00–00:00', 'Open 00:00–00:00'), key: tr('영업시간', 'Open') },
                  { id: 'rating', snippet: tr('평점 0.0', 'Rating 0.0'), key: tr('평점', 'Rating') },
                  { id: 'booking', snippet: tr('예약번호 0000', 'Booking no. 0000'), key: tr('예약번호', 'Booking') },
                  { id: 'budget', snippet: tr('예산 00,000원', 'Budget 00,000'), key: tr('예산', 'Budget') },
                ].map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      setMemo((prev) => {
                        if (prev.includes(tpl.key)) return prev;
                        const cur = prev.trim();
                        return (cur ? `${cur} · ${tpl.snippet}` : tpl.snippet).slice(0, 160);
                      })
                    }
                    className="min-h-[28px] rounded-full bg-brand-50 px-2 text-[12px] font-bold text-brand-700 active:bg-brand-100"
                    data-testid={`place-memo-tpl-${tpl.id}`}
                  >
                    + {tpl.snippet}
                  </button>
                ))}
              </div>
            )}
            {/*
             * v23.72 ④ — 해외 장소는 영업시간·평점이 지도에서 오지 않는다(Claude: "그 한 줄을 장소 추가 시점의
             * 입력 안내로 바꿔 사용자가 직접 정보를 채우게"). 검색을 마치고 **이 장소를 입력하는 이 자리**에서
             * 메모와 현지어 주소를 어떻게 쓸지 알려 준다 — 새 필드·외부 호출 없이 안내만 보탠다.
             */}
            {overseasSearch && (
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft" data-testid="place-memo-overseas-hint">
                {tr(
                  '해외 장소는 영업시간·평점이 담기지 않아요 — 메모에 적어 두면 일정에서 바로 보여요(예: 영업시간 10:00–22:00, 평점 4.5). 현지어 주소를 넣어 두면 기사님께 보여주기에서 그대로 써요.',
                  'Overseas places come without opening hours or ratings — note them here to see them in your plan (e.g. Open 10:00–22:00, rating 4.5). A local-language address is used as-is in the driver view.',
                )}
              </p>
            )}
          </div>

          {isCustom && (
            <p className="rounded-xl bg-[#FFF8EC] p-2.5 text-[11px] leading-relaxed text-[#8A5A12]">
              {tr(
                '직접 입력한 장소는 자유 핀으로 저장돼요. 지도 검색이 되지 않을 수 있어요.',
                'A place you enter yourself is saved as a free pin and may not be found in map search.',
              )}
            </p>
          )}
        </div>
      )}
    </Sheet>

    {/* 사진 크게 보기 — 썸네일을 누르면 사진·주소·출처를 함께 보여 준다 */}
    <PlacePhotoViewer
      photo={viewer?.photo ?? null}
      name={viewer?.name ?? ''}
      address={viewer?.address ?? ''}
      onClose={() => setViewer(null)}
    />

    <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} label={tr('작성 중인 내용', 'Unfinished place')}>
      <h2 className="text-[16.5px] font-bold text-ink">{tr('작성 중인 내용이 있어요', 'You have unsaved details')}</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
        {tr(
          '지금 닫으면 방금 입력한 장소명·시간·메모가 저장되지 않고 사라져요.',
          'If you close now, the name, time and note you just entered are lost.',
        )}
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={() => setLeaveOpen(false)}>
          {tr('계속 작성', 'Keep editing')}
        </button>
        <button
          type="button"
          className="flex-1 rounded-xl bg-[#FFF1F2] py-3 text-[13px] font-bold text-[#B92F2F]"
          onClick={() => {
            setLeaveOpen(false);
            onClose();
          }}
          data-testid="place-discard"
        >
          {tr('작성 취소', 'Discard')}
        </button>
      </div>
    </Modal>

    {driverOpen && (
      <DriverScreen
        open
        title={title}
        address={address}
        localAddress={localAddress}
        coords={{ lat: item?.lat ?? null, lng: item?.lng ?? null }}
        time={time}
        lang={driverLang}
        onLang={(next) => {
          setDriverLangState(next);
          setDriverLang(next);
        }}
        onClose={() => setDriverOpen(false)}
        onCopied={() => toast.show(t('driver.copied'), 'success')}
      />
    )}
    </>
  );
}

/**
 * '기사님께 보여주기' 큰 글씨 화면.
 * 장소명·주소는 입력한 그대로 두고, 안내 문구만 8개 언어로 바꿔 보여 준다.
 * 해외여행(일본·대만·중국·베트남·태국·인도네시아)과 국내(한국어) 모두 한 화면에서 전환.
 */
function DriverScreen({
  open,
  title,
  address,
  localAddress,
  coords,
  time,
  lang,
  onLang,
  onClose,
  onCopied,
}: {
  open: boolean;
  title: string;
  address: string;
  localAddress: string;
  coords: { lat: number | null; lng: number | null };
  time: string;
  lang: DriverLang;
  onLang: (next: DriverLang) => void;
  onClose: () => void;
  onCopied: () => void;
}) {
  // 안드로이드 뒤로가기·Esc 로도 닫힌다(큰 글씨 화면에 간힌 채 나가지 못하던 문제).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const unregister = registerOverlay(onClose);
    return () => {
      document.removeEventListener('keydown', onKey);
      unregister();
    };
  }, [open, onClose]);

  if (!open) return null;
  const phrase = DRIVER_PHRASES[lang];
  const place = title.trim() || phrase.placeLabel;
  // 현지어 주소를 적어 두었으면 그것부터, 없으면 평소 주소를 보여 준다.
  const local = localAddress.trim();
  const plain = address.trim();
  const lines = [phrase.please, place, local || plain, `${phrase.arrival} ${time}`].filter(Boolean);
  // ②-6: 좌표만 넘기면 구글맵이 플러스코드만 보여 줘 기사가 목적지 이름을 알 수 없었다.
  // 장소명·현지어 주소를 함께 넘겨 목적지 이름이 뜨게 하고, 둘 다 없을 때만 좌표를 쓴다.
  const mapQuery =
    [title.trim(), local || plain].filter(Boolean).join(', ') ||
    (typeof coords.lat === 'number' && typeof coords.lng === 'number'
      ? `${coords.lat},${coords.lng}`
      : place);
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}&travelmode=driving`;
  // 글자 높이가 큰 태국어·베트남어 성조가 잘리지 않도록 언어별로 넉넉한 줄 간격을 준다.
  // 태국어·베트남어 성조와 일본어·중국어 문장부호가 잘리지 않도록 넉넉한 줄 간격을 준다.
  const tallScript = lang !== 'ko' && lang !== 'en';
  return (
    <div
      className="fixed inset-0 z-[980] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={t('driver.hint')}
      data-testid="driver-screen"
    >
      <div className="flex items-center justify-between px-3 pb-1 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
        <p className="text-[11.5px] font-bold text-ink-faint">{t('driver.hint')}</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-ink-soft active:bg-[#F2F4F6]"
          aria-label={t('common.close')}
        >
          <X size={20} />
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2" role="group" aria-label="Language">
        {DRIVER_LANGS.map((item) => {
          const on = item.code === lang;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => onLang(item.code)}
              aria-pressed={on}
              data-testid={`driver-lang-${item.code}`}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                on ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'
              }`}
            >
              <span className={`text-[9.5px] font-extrabold ${on ? 'text-white/70' : 'text-ink-faint'}`}>{item.short}</span>
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
        <p
          lang={lang}
          className={`text-[17px] font-bold leading-relaxed text-brand ${tallScript ? 'leading-[1.8]' : ''}`}
          data-testid="driver-phrase"
        >
          {phrase.please}
        </p>
        <p className="break-keep text-[34px] font-black leading-[1.25] text-ink">{place}</p>
        {local ? (
          <div>
            <p lang={lang} className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
              {phrase.addressLabel}
            </p>
            <p lang={lang} className="break-words text-[23px] font-bold leading-[1.5] text-ink">
              {local}
            </p>
            {plain && plain !== local && (
              <p className="mt-1 break-words text-[13px] leading-relaxed text-ink-mute">{plain}</p>
            )}
          </div>
        ) : (
          <p className={`break-words text-[21px] font-bold leading-[1.5] text-ink-soft ${tallScript ? 'leading-[1.75]' : ''}`}>
            {plain || phrase.addressHint}
          </p>
        )}
        {!local && lang !== 'ko' && (
          <p
            className="rounded-xl bg-[#FFF9EC] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-[#7A5A12]"
            data-testid="driver-local-address-hint"
          >
            {t('driver.localEmpty')}
          </p>
        )}
        <p lang={lang} className="text-[15px] font-semibold text-ink-mute">
          {phrase.arrival} {time}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl bg-[#EEF5FF] px-3 py-2 text-[11.5px] font-bold text-brand"
            data-testid="driver-maps"
          >
            <MapPin size={13} /> {t('driver.openMaps')}
          </a>
          <span className="inline-flex items-center rounded-xl bg-[#F7F8FA] px-3 py-2 text-[10.5px] font-medium text-ink-faint">
            {t('driver.langNote')}
          </span>
        </div>
      </div>

      <div className="px-4 pb-[calc(env(safe-area-inset-bottom,0px)+14px)]">
        <button
          type="button"
          onClick={() => {
            void copyText(lines.join('\n')).then((ok) => {
              if (ok) onCopied();
            });
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1220] py-3 text-[13px] font-bold text-white"
          data-testid="driver-copy"
        >
          <Copy size={15} /> {t('driver.copy')}
        </button>
      </div>
    </div>
  );
}
