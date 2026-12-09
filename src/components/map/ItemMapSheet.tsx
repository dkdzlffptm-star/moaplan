import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { MapView } from './MapView';
import { MapResizeHandle, useMapHeight } from './MapResizeHandle';
import { MAP_APP_META, MAP_APPS, mapAppText, mapAppUrl, type MapApp } from '../../lib/mapLinks';
import { timeText } from '../../lib/itemOrder';
import { tr } from '../../lib/i18n';
import { areaCenter } from '../../data/places';
import { destinationOverseas, isKoreaPoint } from '../../lib/mapScope';
import type { PlanItem } from '../../types';

type Choice = 'basic' | MapApp;

/**
 * 장소 상세/타임라인에서 여는 '지도로 보기' 시트.
 * 기본 지도(앱 안 지도) · 네이버지도 · 카카오맵 · 구글맵 중에서 골라 볼 수 있다.
 */
export function ItemMapSheet({
  open,
  item,
  destination = '',
  onClose,
}: {
  open: boolean;
  item: PlanItem | null;
  destination?: string;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<Choice>('basic');
  const [mapHeight, setMapHeight, resetMapHeight] = useMapHeight('moaplan.mapHeight.item', 260);

  useEffect(() => {
    if (open) setChoice('basic');
  }, [open, item?.id]);

  const coords =
    item && typeof item.lat === 'number' && typeof item.lng === 'number'
      ? { lat: item.lat, lng: item.lng }
      : null;
  const fallback = useMemo(() => areaCenter(item?.address || destination || ''), [item?.address, destination]);
  const center = coords ?? { lat: fallback.lat, lng: fallback.lng };
  /** 이 장소가 해외면 카카오맵 대신 구글맵으로 그린다(사용자 선택값은 그대로 둔다).
   *  좌표가 없을 때는 장소 주소로만 판단한다(일정 목적지로 추정하면 국내 장소까지 해외로 오판할 수 있다). */
  const overseas = coords ? !isKoreaPoint(coords) : destinationOverseas(item?.address || '');

  if (!item) return null;

  const target = { title: item.title, address: item.address, lat: item.lat, lng: item.lng };
  const tabs: { key: Choice; label: string }[] = [
    { key: 'basic', label: tr('기본 지도', 'Built-in map') },
    ...MAP_APPS.map((app) => ({ key: app as Choice, label: mapAppText(app).label })),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={item.title}
      subtitle={`${timeText(item.time)}${item.address ? ` · ${item.address}` : ''}`}
    >
      <div className="space-y-3 pb-2" data-testid="item-map-sheet">
        <div className="no-scrollbar flex gap-1 overflow-x-auto" role="group" aria-label={tr('지도 선택', 'Choose a map')}>
          {tabs.map((tab) => {
            const active = choice === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setChoice(tab.key)}
                aria-pressed={active}
                data-testid={`item-map-tab-${tab.key}`}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                  active ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {choice === 'basic' ? (
          <>
            <MapView
              center={center}
              zoom={coords ? 16 : 13}
              markers={coords ? [{ id: item.id, lat: coords.lat, lng: coords.lng, index: 1, title: item.title }] : []}
              picked={coords}
              fit={coords ? 'none' : 'markers'}
              height={mapHeight}
              label={tr('장소 지도', 'Place map')}
              className="border border-[#E9EDF2]"
              overseas={overseas}
            />
            <MapResizeHandle
              height={mapHeight}
              onHeight={setMapHeight}
              onReset={resetMapHeight}
              testId="item-map-resize"
            />
            <p className="flex items-start gap-1 rounded-xl bg-[#F7F8FA] px-3 py-2 text-[11px] leading-relaxed text-ink-mute">
              <MapPin size={12} className="mt-0.5 shrink-0 text-brand" />
              {coords
                ? tr(
                    '지도에서 핀을 눌러 장소 정보를 확인할 수 있어요. 다른 지도 앱으로 여는 버튼은 아래에 있어요.',
                    'Tap the pin for details. Buttons below open this place in another map app.',
                  )
                : tr(
                    '이 장소는 좌표가 없어서 이름·주소로 지도를 찾아요. 아래 지도 앱 버튼으로 정확한 위치를 확인해 주세요.',
                    'No coordinates saved for this place. Use the map app buttons below to find it.',
                  )}
            </p>
          </>
        ) : (
          <div className="space-y-2 rounded-2xl border border-[#EEF1F5] p-3">
            <div className="flex items-center gap-2">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-black text-white"
                style={{
                  backgroundColor: MAP_APP_META[choice].color,
                  color: choice === 'kakao' ? '#3C1E1E' : '#FFFFFF',
                }}
                aria-hidden="true"
              >
                {MAP_APP_META[choice].icon}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">{mapAppText(choice).label}</p>
                <p className="truncate text-[11px] text-ink-mute">
                  {item.title}
                  {item.address ? ` · ${item.address}` : ''}
                </p>
              </div>
            </div>
            <a
              href={mapAppUrl(choice, target)}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12.5px] font-bold text-white"
              data-testid={`item-map-open-${choice}`}
            >
              <Navigation size={14} /> {tr('{app}에서 열기', 'Open in {app}', { app: MAP_APP_META[choice].label })}
            </a>
            <p className="flex items-center justify-center gap-1 text-[10.5px] text-ink-faint">
              <ExternalLink size={10} /> {tr('새 창/앱으로 열려요 · 모아플랜 일정은 그대로 남아 있어요', 'Opens in a new tab or app · your plan stays here')}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
