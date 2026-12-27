import { useEffect, useState } from 'react';
import { Check, ExternalLink, Info, Loader2, MapPin, Maximize2, Plus } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { PlaceThumb } from './PlaceThumb';
import { usePlaceThumbnails } from '../../hooks/usePlaceThumbnails';
import { MapOpenRow } from '../map/MapOpenRow';
import { PlaceFullMap } from '../map/PlaceFullMap';
import { placePhotoKey } from '../../lib/placePhoto';
import { regionFromAddress } from '../../lib/region';
import { isKoreaPoint } from '../../lib/mapScope';
import { categoryLabel, useTranslate } from '../../lib/i18n';
import { CATEGORY_META, type ItemCategory } from '../../types';

/**
 * 검색 결과의 장소명을 눌렀을 때 여는 **장소 설명 시트**.
 *
 * - 카드 본문(장소명)을 누르면 바로 담기지 않고 이 시트가 열린다.
 * - 사진(없으면 위치 미니맵), 카테고리, 지역, 전체 주소, 좌표, 지도 앱 열기까지 한 화면에 모은다.
 * - 작은 지도(미니맵)를 누르거나 **`지도 크게 보기`** 를 누르면 **전체 화면 지도**(`PlaceFullMap`)가 열린다.
 *   그 지도만 닫히고 이 시트는 그대로 남아 `이 장소 담기` 를 계속 쓸 수 있다.
 * - 담기는 **아래 `이 장소 담기` 버튼**으로만 한다(이미 담았으면 `담김 ✓`).
 * - `StashAddSheet`(보관함 장소 담기)와 `MapPickerSheet`(지도에서 보관함에 담기)가 함께 쓴다.
 */
export interface PlaceDetailValue {
  name: string;
  address?: string;
  category?: ItemCategory;
  lat?: number | null;
  lng?: number | null;
  region?: string;
  /** 검색 출처 — '카카오'·'Photon'·'OSM'·'추천' 같은 짧은 표시(코드값도 받는다) */
  source?: string;
}

/**
 * v23.92 ④ — 장소 상세에도 출처를 읽기 쉬운 이름으로 보여 준다(짧은 코드·약어를 그대로 노출하지 않는다).
 * 호출자가 'kakao'·'osm' 같은 코드를 넘기거나 이미 번역된 라벨('카카오'·'오픈지도')을 넘길 수 있어 둘 다 받는다.
 */
function placeSourceInfo(tr: (ko: string, en: string) => string, source: string): { pill: string; full: string } {
  const s = source.trim();
  if (s === '카카오' || s === 'kakao' || s === 'Kakao') return { pill: tr('카카오맵', 'Kakao Map'), full: tr('국내 카카오맵', 'Kakao Map (Korea)') };
  if (s === 'OSM' || s === 'osm' || s === 'Photon' || s === 'photon' || s === '오픈지도' || s === 'Open map') {
    return { pill: tr('OpenStreetMap', 'OpenStreetMap'), full: tr('해외 OpenStreetMap', 'OpenStreetMap (overseas)') };
  }
  if (s === '추천' || s === 'local' || s === 'Suggested' || s === 'curated') return { pill: tr('추천 장소', 'Suggested'), full: tr('앱 추천 목록', 'App suggestions') };
  if (s === 'Wikidata' || s === 'wikidata' || s === '명소' || s === 'Landmark') return { pill: tr('Wikidata 명소', 'Wikidata landmark'), full: tr('Wikidata 명소', 'Wikidata landmark') };
  return { pill: s, full: s };
}

export function PlaceDetailSheet({
  open,
  onClose,
  place,
  saved = false,
  busy = false,
  onSave,
  testIdPrefix = 'place-detail',
}: {
  open: boolean;
  onClose: () => void;
  place: PlaceDetailValue | null;
  saved?: boolean;
  busy?: boolean;
  onSave?: () => void;
  testIdPrefix?: string;
}) {
  const tr = useTranslate();
  const [mapOpen, setMapOpen] = useState(false);
  const hasCoords = typeof place?.lat === 'number' && typeof place?.lng === 'number';
  /** 해외 좌표면 '지도 앱에서 찾기'에서 국내 전용 카카오 탭을 숨긴다(v23.20 ③-3). */
  const overseas = hasCoords && !isKoreaPoint({ lat: place.lat as number, lng: place.lng as number });
  const thumbs = usePlaceThumbnails(
    open && place
      ? [
          {
            name: place.name,
            address: place.address,
            category: place.category,
            lat: place.lat ?? undefined,
            lng: place.lng ?? undefined,
          },
        ]
      : [],
    0,
  );
  const photo = place ? thumbs.photos[placePhotoKey({ name: place.name, lat: place.lat ?? undefined, lng: place.lng ?? undefined })] ?? null : null;
  const photoLoading = place
    ? Boolean(thumbs.loadingMap[placePhotoKey({ name: place.name, lat: place.lat ?? undefined, lng: place.lng ?? undefined })])
    : false;
  const region = place ? place.region?.trim() || regionFromAddress(place.address ?? '') : '';
  const sourceInfo = place?.source?.trim() ? placeSourceInfo(tr, place.source ?? '') : null;
  const coords = hasCoords ? `${place?.lat?.toFixed(5)}, ${place?.lng?.toFixed(5)}` : '';
  /** 사진이 아니라 '지도 위치' 미니맵이 보이는 중일 때만 썸네일 자체를 지도 열기 버튼으로 쓴다. */
  const thumbIsMiniMap = hasCoords && !photo;

  // 시트가 닫히면(다른 장소를 골라도) 전체 지도를 남겨 두지 않는다.
  useEffect(() => {
    if (!open) setMapOpen(false);
  }, [open]);

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={tr('장소 설명', 'Place details')}
        subtitle={place ? tr('아래 버튼을 눌러야 보관함에 담겨요', 'Use the button below to save it') : undefined}
        escapeDisabled={mapOpen}
        footer={
          place ? (
            saved ? (
              <button
                type="button"
                disabled
                className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-50 py-3 text-[13.5px] font-bold text-brand"
                data-testid={`${testIdPrefix}-saved`}
              >
                <Check size={16} aria-hidden="true" /> {tr('담김', 'Saved')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSave}
                disabled={busy || !onSave}
                className="btn-primary flex w-full items-center justify-center gap-1.5 py-3 text-[13.5px]"
                data-testid={`${testIdPrefix}-save`}
              >
                {busy ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {busy ? tr('담는 중…', 'Saving…') : tr('이 장소 담기', 'Save this place')}
              </button>
            )
          ) : undefined
        }
      >
        {place && (
          <div className="space-y-3 pb-1" data-testid={`${testIdPrefix}-sheet`} data-place-name={place.name}>
            <div className="flex items-start gap-3">
              {thumbIsMiniMap ? (
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="relative shrink-0 rounded-xl active:opacity-90"
                  aria-label={tr('지도 크게 보기', 'Open full map')}
                  data-testid={`${testIdPrefix}-thumb-map`}
                >
                  <PlaceThumb
                    photo={photo}
                    loading={photoLoading}
                    category={place.category ?? 'etc'}
                    lat={place.lat}
                    lng={place.lng}
                    size={96}
                    alt={place.name}
                    className="rounded-xl"
                    badge
                  />
                  <span className="pointer-events-none absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#0B1220]/60 text-white shadow-sm">
                    <Maximize2 size={12} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <PlaceThumb
                  photo={photo}
                  loading={photoLoading}
                  category={place.category ?? 'etc'}
                  lat={place.lat}
                  lng={place.lng}
                  size={96}
                  alt={place.name}
                  className="rounded-xl"
                  badge
                />
              )}
              <div className="min-w-0 flex-1 pt-0.5">
                <h3 className="text-[16px] font-extrabold leading-snug text-ink" data-testid={`${testIdPrefix}-name`}>
                  {place.name}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[12px] font-bold text-ink-soft">
                    {CATEGORY_META[place.category ?? 'etc'].emoji} {categoryLabel(place.category ?? 'etc')}
                  </span>
                  {region && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-50 px-2 py-0.5 text-[12px] font-bold text-brand">
                      <MapPin size={9} aria-hidden="true" /> {region}
                    </span>
                  )}
                  {sourceInfo && (
                    <span className="rounded-full bg-subtle px-2 py-0.5 text-[12px] font-bold text-ink-soft" data-testid={`${testIdPrefix}-source-pill`}>
                      {sourceInfo.pill}
                    </span>
                  )}
                </div>
                {place.address && (
                  <p className="mt-1.5 break-words text-[12px] leading-relaxed text-ink-soft" data-testid={`${testIdPrefix}-address`}>
                    {place.address}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[12.5px]">
              <div className="flex items-start gap-2">
                <span className="w-9 shrink-0 font-bold text-ink-mute">{tr('주소', 'Address')}</span>
                <span className="min-w-0 flex-1 break-words text-ink" data-testid={`${testIdPrefix}-full-address`}>
                  {place.address?.trim() || tr('주소 정보 없음', 'No address')}
                </span>
              </div>
              {sourceInfo && (
                <div className="flex items-start gap-2">
                  <span className="w-9 shrink-0 font-bold text-ink-mute">{tr('출처', 'Source')}</span>
                  <span className="min-w-0 flex-1 break-words text-ink" data-testid={`${testIdPrefix}-source`}>
                    {sourceInfo.full}
                  </span>
                </div>
              )}
              <div className="flex items-start gap-2">
                <span className="w-9 shrink-0 font-bold text-ink-mute">{tr('좌표', 'Coords')}</span>
                <span className="min-w-0 flex-1 text-ink" data-testid={`${testIdPrefix}-coords`}>
                  {coords || tr('좌표 없음', 'No coordinates')}
                </span>
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="-my-1 inline-flex shrink-0 items-center gap-0.5 self-center rounded-full border border-[#E5E8EB] bg-white px-2 py-1 text-[12px] font-bold text-brand active:bg-brand-50"
                  data-testid={`${testIdPrefix}-map-expand`}
                >
                  <Maximize2 size={10} strokeWidth={2.6} aria-hidden="true" /> {tr('지도 크게 보기', 'Full map')}
                </button>
              </div>
              <p
                className="flex items-start gap-1 border-t border-[#E5E8EB] pt-1.5 text-[12px] leading-snug text-ink-soft"
                data-testid={`${testIdPrefix}-memo-hint`}
              >
                <Info size={13} className="mt-[1px] shrink-0 text-ink-mute" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  {tr(
                    '영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요.',
                    'Opening hours and ratings are not included — add them in the note to see them in your plan.',
                  )}
                </span>
              </p>
              {/* v23.144 ④ — 해외(OSM 기반) 장소는 평점·영업시간이 없으니, 이 정보가 나온 OpenStreetMap 원본을 바로 열 수 있게 한다. */}
              {overseas && hasCoords && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${place?.lat}&mlon=${place?.lng}#map=17/${place?.lat}/${place?.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[32px] items-center gap-1 text-[12px] font-bold text-brand underline decoration-brand/40 underline-offset-2"
                  data-testid={`${testIdPrefix}-osm-source`}
                  aria-label={tr(`${place?.name ?? '장소'} OpenStreetMap 원본에서 보기`, `Open ${place?.name ?? 'place'} on OpenStreetMap`)}
                >
                  <ExternalLink size={12} aria-hidden="true" /> {tr('OpenStreetMap 원본에서 보기', 'Open on OpenStreetMap')}
                </a>
              )}
            </div>

            <MapOpenRow
              target={{ title: place.name, address: place.address, lat: place.lat, lng: place.lng }}
              size="sm"
              overseas={overseas}
              testIdPrefix={`${testIdPrefix}-open`}
            />
          </div>
        )}
      </Sheet>

      {place && (
        <PlaceFullMap
          open={open && mapOpen}
          onClose={() => setMapOpen(false)}
          name={place.name}
          address={place.address}
          lat={place.lat}
          lng={place.lng}
          testIdPrefix={`${testIdPrefix}-full-map`}
        />
      )}
    </>
  );
}
