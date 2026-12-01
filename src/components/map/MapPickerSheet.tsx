import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search, Sparkles, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { MapView } from './MapView';
import { MapProviderSwitch } from './MapProviderSwitch';
import { MapAutoNotice } from './MapAutoNotice';
import type { MapMarker } from './LeafletMap';
import { db } from '../../services/db';
import { areaCenter, nearbyPlaces, searchPlaces, type PlaceResult } from '../../data/places';
import { reverseGeocode, searchKakao, searchOsm, type GeoResult, type KakaoResult } from '../../lib/geocode';
import { googleMapsAvailable, kakaoMapsAvailable, useEffectiveMapChoice, type MapChoice } from '../../lib/mapProvider';
import { MapOpenRow } from './MapOpenRow';
import { CATEGORY_META, CATEGORY_ORDER, type ItemCategory, type Plan, type PlanItem } from '../../types';
import { addDays, dayCount, formatShort } from '../../lib/date';
import { useTranslate } from '../../lib/i18n';
import { anyOverseas, dayCoords, destinationOverseas, isKoreaPoint } from '../../lib/mapScope';

type Suggestion =
  | (PlaceResult & { source: 'local' })
  | (GeoResult & { category?: ItemCategory })
  | (KakaoResult & { category?: ItemCategory });

function regionFromAddress(address: string): string {
  const parts = address.split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return '기타';
  const city = parts.find((part) => /(특별시|광역시|도)$/.test(part));
  const district = parts.find((part) => /(구|군)$/.test(part));
  const dong = parts.find((part) => /(동|읍|면|리)$/.test(part));
  const shortCity = city?.replace(/(특별시|광역시)$/, '') ?? '';
  if (shortCity && district) return `${shortCity} ${district}`;
  if (district) return district;
  if (dong) return dong;
  if (city) return city;
  return '기타';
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
  const canSwitchMap = googleMapsAvailable() || kakaoMapsAvailable();
  const days = plan ? dayCount(plan.start_date, plan.end_date) : 1;
  const baseCenter = useMemo(() => areaCenter(plan?.destination ?? ''), [plan?.destination]);

  const [center, setCenter] = useState({ lat: baseCenter.lat, lng: baseCenter.lng });
  const [pick, setPick] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<ItemCategory>('sight');
  const [memo, setMemo] = useState('');
  const [cost, setCost] = useState('');
  const [region, setRegion] = useState('');
  const [time, setTime] = useState(defaultTime);
  const [day, setDay] = useState(dayIndex);
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<Suggestion[]>([]);
  const [searchSource, setSearchSource] = useState<'kakao' | 'osm' | ''>('');
  const [searching, setSearching] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickedPlaceId, setPickedPlaceId] = useState('');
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
    setTime(defaultTime);
    setDay(dayIndex);
    setRegion('');
    setCenter({ lat: baseCenter.lat, lng: baseCenter.lng });
    setPickedPlaceId('');
    nameTouched.current = false;
  }, [open, mode, defaultTime, dayIndex, baseCenter.lat, baseCenter.lng]);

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
      let source: 'kakao' | 'osm' = 'osm';
      if (!overseas) {
        rows = await searchKakao(q, near);
        source = 'kakao';
      }
      if (rows.length === 0) {
        rows = await searchOsm(q, near);
        source = 'osm';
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
    setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    setGeoLoading(true);
    // 지도 제공자가 구글맵이면 구글 역지오코딩(도로명 주소) 먼저, 실패하면 OSM.
    const found = await reverseGeocode(lat, lng);
    setGeoLoading(false);
    if (found) {
      setAddress(found.address);
      if (!nameTouched.current || !name.trim()) {
        const generic = /(동|구|시|읍|면|리)$/.test(found.name) || found.name.length <= 2;
        setName(generic ? `${found.name} 근처` : found.name);
      }
      if (mode === 'stash') setRegion((prev) => prev || regionFromAddress(found.address));
    } else if (!nameTouched.current) {
      setName('지도에서 고른 장소');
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
    setAddress(placeAddress || `${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`);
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

  const nearby = useMemo(() => {
    const anchor = pick ?? center;
    return nearbyPlaces(anchor.lat, anchor.lng, 5);
  }, [pick, center]);

  /** 검색 결과가 없을 때 — 지도 가운데에 바로 핀을 꽂는다(이름만 적으면 저장). */
  const pinCenter = async () => {
    setQuery('');
    setRemote([]);
    setSearchSource('');
    await handleMapPick(center.lat, center.lng);
  };

  const save = async () => {
    if (!pick) {
      toast.show(tr('지도를 탭해 위치를 먼저 골라 주세요.', 'Tap the map to pick a location first.'), 'error');
      return;
    }
    if (!name.trim()) {
      toast.show(tr('장소명을 입력해 주세요.', 'Enter a place name.'), 'error');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'plan' && plan) {
        await db.addItem(plan.id, {
          day_index: day,
          // 시간은 선택 — 비워 두면 '시간 미정'으로 그날 맨 뒤에 붙는다.
          time,
          title: name.trim(),
          category,
          memo: memo.trim(),
          address: address.trim(),
          cost: Number(cost.replace(/[^0-9]/g, '')) || 0,
          is_custom_place: false,
          lat: pick.lat,
          lng: pick.lng,
        });
        toast.show(
          time
            ? `Day ${day} ${time}에 '${name.trim()}'을(를) 지도에서 추가했어요.`
            : tr(
                `'${name.trim()}'(을)를 Day ${day} 맨 뒤에 추가했어요. 핸들을 끌어 순서를 바꿔 보세요`,
                `Added '${name.trim()}' at the end of Day ${day}. Drag the handle to change the order.`,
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
          name: name.trim(),
          region: region.trim() || regionFromAddress(address) || '기타',
          category,
          source: '지도 핀',
          memo: memo.trim() || '지도에서 찍은 장소',
          cost: Number(cost.replace(/[^0-9]/g, '')) || 0,
          lat: pick.lat,
          lng: pick.lng,
        });
        toast.show(`'${name.trim()}'을(를) 지도 핀으로 보관함에 저장했어요.`, 'success');
      }
      onSaved({ name: name.trim(), day });
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const markers: MapMarker[] = existingMarkers;

  const suggestions: Suggestion[] = [
    ...localResults.map((row) => ({ ...row, source: 'local' as const })),
    ...remote.filter((row) => !localResults.some((local) => Math.abs(local.lat - row.lat) < 0.0002 && Math.abs(local.lng - row.lng) < 0.0002)),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={mode === 'plan' ? '지도에서 장소 추가' : '지도에서 보관함에 추가'}
      subtitle={
        mode === 'plan'
          ? '지도를 탭하거나, 지도를 옮긴 뒤 가운데 선택을 눌러 핀을 찍으면 그 자리에 일정 장소가 추가돼요.'
          : '지도에서 핀을 찍고 메모·카테고리를 적어 공동 보관함에 바로 저장해요.'
      }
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
              ? '저장 중…'
              : mode === 'plan'
                ? `Day ${day} ${time || tr('시간 미정', 'TBD')} 일정에 추가`
                : '공동 보관함에 저장'}
          </button>
          <p className="text-center text-[10.5px] text-ink-faint">
            {pick ? `${pick.lat.toFixed(5)}, ${pick.lng.toFixed(5)}` : '아직 위치를 고르지 않았어요'} ·
            {mapChoice === 'google'
              ? tr('지도 데이터 © Google', 'Map data © Google')
              : mapChoice === 'kakao'
                ? tr('지도 데이터 © Kakao', 'Map data © Kakao')
                : tr('지도 데이터 © OpenStreetMap', 'Map data © OpenStreetMap')}
          </p>
        </div>
      }
    >
      <div className="space-y-3 pb-2" data-testid="map-picker" data-picker-mode={mode} data-picked-place-id={pickedPlaceId}>
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            className="input pl-9 pr-9"
            placeholder="장소·주소 검색 (예: 경복궁, 성수 카페)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="지도 장소 검색"
            data-testid="map-picker-search"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint"
              aria-label="검색어 지우기"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {query.trim().length > 0 && (
          <div className="max-h-[168px] space-y-0.5 overflow-y-auto rounded-xl border border-[#EEF1F5] bg-white p-1">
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
            {suggestions.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => selectSuggestion(row)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left active:bg-[#F7F8FA]"
                data-testid="map-picker-result"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-[13px]">
                  {row.category ? CATEGORY_META[row.category].emoji : '🌐'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-ink">{row.name}</span>
                  <span className="block truncate text-[10.5px] text-ink-mute">{row.address}</span>
                </span>
                <span className="shrink-0 text-[9px] font-bold text-ink-faint">
                  {row.source === 'local' ? '추천' : row.source === 'kakao' ? '카카오' : 'OSM'}
                </span>
              </button>
            ))}
            {searching && (
              <p className="flex items-center gap-1 px-3 py-1.5 text-[10.5px] text-ink-faint">
                <Loader2 size={11} className="animate-spin" />
                {tr('장소 검색 중…', 'Searching places…')}
              </p>
            )}
            {!searching && searchSource === 'kakao' && remote.length > 0 && (
              <p className="px-2.5 py-1 text-[9.5px] text-ink-faint">{tr('카카오맵 장소 검색 결과', 'Results from Kakao Map')}</p>
            )}
          </div>
        )}

        <div className="relative" data-map-scope={overseas ? 'overseas' : 'domestic'} data-map-active={activeMap ?? ''}>
          <MapView
            center={center}
            zoom={baseCenter.zoom}
            markers={markers}
            picked={pick}
            onPick={(lat, lng) => void handleMapPick(lat, lng)}
            onPlacePick={(place) => void handlePlacePick(place)}
            onMove={(lat, lng) => setCenter({ lat, lng })}
            draggable
            fit="none"
            height={264}
            label="장소를 고르는 지도"
            className="border border-[#E9EDF2]"
            overseas={overseas}
            onProvider={setActiveMap}
          />
          {canSwitchMap && !overseas && (
            <MapProviderSwitch
              testIdPrefix="map-picker-provider"
              className="absolute left-2 top-2 z-[500]"
              overseas={overseas}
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
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3 py-2">
          <p className="min-w-0 truncate text-[11px] text-ink-mute">
            {pick ? (
              <>
                <strong className="text-ink">선택 위치</strong> · {geoLoading ? '주소 확인 중…' : address || '지도 핀'}
              </>
            ) : (
              '지도를 탭하면 그 위치에 핀이 꽂혀요'
            )}
          </p>
          <button
            type="button"
            onClick={() => void handleMapPick(center.lat, center.lng)}
            className="shrink-0 rounded-lg bg-brand px-2.5 py-1.5 text-[10.5px] font-bold text-white"
            data-testid="map-picker-center"
          >
            지도 가운데 선택
          </button>
        </div>

        <div>
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-ink-mute">
            <Sparkles size={11} className="text-brand" /> 주변 추천 스팟
          </p>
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
        </div>

        <div className="space-y-3 border-t border-[#F2F4F6] pt-3">
          <div>
            <label className="label" htmlFor="map-picker-name">
              장소명
            </label>
            <input
              id="map-picker-name"
              className="input"
              placeholder="지도에서 고른 장소 이름"
              value={name}
              maxLength={40}
              onChange={(e) => {
                nameTouched.current = true;
                setName(e.target.value);
              }}
              data-testid="map-picker-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="map-picker-address">
                주소 <span className="font-normal text-ink-faint">(선택)</span>
              </label>
              <input
                id="map-picker-address"
                className="input"
                placeholder="지도 주소"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                data-testid="map-picker-address"
              />
            </div>
            <div>
              <label className="label" htmlFor="map-picker-cost">
                예상 비용 <span className="font-normal text-ink-faint">(원)</span>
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
            <span className="label">카테고리</span>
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
                    {meta.emoji} {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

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
                  <label htmlFor="map-picker-time">시간</label>
                  <span className="font-normal text-ink-faint">(선택)</span>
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
                      시간 미정으로 두기
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTime(defaultTime || '10:00')}
                    className="flex h-[42px] w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[#D5DCE4] bg-[#F7F8FA] text-[11.5px] font-semibold text-ink-mute"
                    data-testid="map-picker-time-unset"
                  >
                    🕒 {tr('시간 미정', 'Time TBD')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="map-picker-region">
                지역
              </label>
              <input
                id="map-picker-region"
                className="input"
                placeholder="예: 성수동, 오사카"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                data-testid="map-picker-region"
              />
            </div>
          )}

          <div>
            <label className="label" htmlFor="map-picker-memo">
              메모 <span className="font-normal text-ink-faint">(선택)</span>
            </label>
            <input
              id="map-picker-memo"
              className="input"
              placeholder={mode === 'plan' ? '예) 웨이팅 30분, 2층 창가' : '예) 트러플 뇨끼 필수'}
              value={memo}
              maxLength={120}
              onChange={(e) => setMemo(e.target.value)}
              data-testid="map-picker-memo"
            />
          </div>

          {mode === 'plan' && (
            <MapOpenRow
              target={{ title: name, address, lat: pick?.lat, lng: pick?.lng }}
              size="sm"
              testIdPrefix="map-picker-open"
            />
          )}
        </div>
      </div>
    </Sheet>
  );
}
