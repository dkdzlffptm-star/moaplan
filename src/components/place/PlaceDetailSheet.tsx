import { Check, Loader2, MapPin, Plus } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { PlaceThumb } from './PlaceThumb';
import { usePlaceThumbnails } from '../../hooks/usePlaceThumbnails';
import { MapOpenRow } from '../map/MapOpenRow';
import { placePhotoKey } from '../../lib/placePhoto';
import { regionFromAddress } from '../../lib/region';
import { categoryLabel, useTranslate } from '../../lib/i18n';
import { CATEGORY_META, type ItemCategory } from '../../types';

/**
 * 검색 결과의 장소명을 눌렀을 때 여는 **장소 설명 시트**.
 *
 * - 카드 본문(장소명)을 누르면 바로 담기지 않고 이 시트가 열린다.
 * - 사진(없으면 위치 미니맵), 카테고리, 지역, 전체 주소, 좌표, 지도 앱 열기까지 한 화면에 모은다.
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
  /** 검색 출처 — '카카오'·'Photon'·'OSM'·'추천' 같은 짧은 표시 */
  source?: string;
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
  const hasCoords = typeof place?.lat === 'number' && typeof place?.lng === 'number';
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
  const coords = hasCoords ? `${place?.lat?.toFixed(5)}, ${place?.lng?.toFixed(5)}` : '';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('장소 설명', 'Place details')}
      subtitle={place ? tr('아래 버튼을 눌러야 보관함에 담겨요', 'Use the button below to save it') : undefined}
      footer={
        place ? (
          saved ? (
            <button
              type="button"
              disabled
              className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-50 py-3 text-[13.5px] font-bold text-brand"
              data-testid={`${testIdPrefix}-saved`}
            >
              <Check size={16} /> {tr('담김', 'Saved')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSave}
              disabled={busy || !onSave}
              className="btn-primary flex w-full items-center justify-center gap-1.5 py-3 text-[13.5px]"
              data-testid={`${testIdPrefix}-save`}
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              {busy ? tr('담는 중…', 'Saving…') : tr('이 장소 담기', 'Save this place')}
            </button>
          )
        ) : undefined
      }
    >
      {place && (
        <div className="space-y-3 pb-1" data-testid={`${testIdPrefix}-sheet`} data-place-name={place.name}>
          <div className="flex items-start gap-3">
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
            <div className="min-w-0 flex-1 pt-0.5">
              <h3 className="text-[16px] font-extrabold leading-snug text-ink" data-testid={`${testIdPrefix}-name`}>
                {place.name}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[10.5px] font-bold text-ink-soft">
                  {CATEGORY_META[place.category ?? 'etc'].emoji} {categoryLabel(place.category ?? 'etc')}
                </span>
                {region && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand">
                    <MapPin size={9} /> {region}
                  </span>
                )}
                {place.source && (
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[9.5px] font-bold text-ink-faint">
                    {place.source}
                  </span>
                )}
              </div>
              {place.address && (
                <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-ink-mute" data-testid={`${testIdPrefix}-address`}>
                  {place.address}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11.5px]">
            <div className="flex items-start gap-2">
              <span className="w-9 shrink-0 font-bold text-ink-mute">{tr('주소', 'Address')}</span>
              <span className="min-w-0 flex-1 break-words text-ink-soft" data-testid={`${testIdPrefix}-full-address`}>
                {place.address?.trim() || tr('주소 정보 없음', 'No address')}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-9 shrink-0 font-bold text-ink-mute">{tr('좌표', 'Coords')}</span>
              <span className="min-w-0 flex-1 text-ink-soft" data-testid={`${testIdPrefix}-coords`}>
                {coords || tr('좌표 없음', 'No coordinates')}
              </span>
            </div>
          </div>

          <MapOpenRow
            target={{ title: place.name, address: place.address, lat: place.lat, lng: place.lng }}
            size="sm"
            testIdPrefix={`${testIdPrefix}-open`}
          />
        </div>
      )}
    </Sheet>
  );
}
