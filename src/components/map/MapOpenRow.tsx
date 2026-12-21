import { ExternalLink, Navigation } from 'lucide-react';
import { MAP_APPS, MAP_APP_META, mapAppText, mapAppUrl, type MapApp, type MapTarget } from '../../lib/mapLinks';
import { isKoreaPoint } from '../../lib/mapScope';
import { tr } from '../../lib/i18n';
import { MAP_TEXT } from '../../lib/mapCopy';

/**
 * 장소를 네이버지도 · 카카오맵 · 구글맵에서 바로 찾아 열어 주는 버튼 줄.
 *
 * - 좌표가 있으면 그 자리에 핀을 찍어 열고, 없으면 장소명·주소로 검색해 연다.
 * - 모바일에서는 각 지도 서비스의 앱 링크로 이어져 지도 앱이 바로 뜬다.
 */
export function MapOpenRow({
  target,
  size = 'md',
  showLabel = true,
  className = '',
  testIdPrefix = 'map-open',
  overseas,
}: {
  target: MapTarget;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
  testIdPrefix?: string;
  /** 해외 장소면 국내 전용 카카오맵 탭을 숨긴다(v23.20 ③-3). 없으면 좌표로 판단한다. */
  overseas?: boolean;
}) {
  const query = [target.title, target.address].filter(Boolean).join(' ').trim();
  const disabled = !query && !(typeof target.lat === 'number' && typeof target.lng === 'number');
  const compact = size === 'sm';
  const hasCoords = typeof target.lat === 'number' && typeof target.lng === 'number';
  // 좌표가 있으면 그 좌표로 판단한다(v23.22) — 해외 일정에 담은 국내 장소에 카카오맵이 사라지고,
  // 국내 일정에 담은 해외 장소에는 카카오(국내 전용)가 남던 문제. 좌표가 없을 때만 목적지를 따른다.
  const abroad = hasCoords
    ? !isKoreaPoint({ lat: target.lat as number, lng: target.lng as number })
    : Boolean(overseas);
  // 카카오맵 JS/SDK 는 대한민국 영토만 지원한다 — 해외에서 탭을 열어 두면 빈 화면이 된다.
  const apps: MapApp[] = abroad ? MAP_APPS.filter((app) => app !== 'kakao') : MAP_APPS;

  return (
    <div className={className} data-testid={`${testIdPrefix}-row`}>
      {showLabel && (
        <p className="mb-1.5 flex items-center gap-1 text-[12px] font-bold text-ink-soft">
          <Navigation size={12} className="shrink-0 text-brand" aria-hidden="true" />
          {tr('지도 앱에서 찾기', 'Find in a map app')}
        </p>
      )}
      <div className="flex gap-1.5">
        {apps.map((app) => (
          <a
            key={app}
            href={disabled ? undefined : mapAppUrl(app, target)}
            target="_blank"
            rel="noreferrer"
            aria-disabled={disabled || undefined}
            onClick={(event) => {
              if (disabled) event.preventDefault();
            }}
            className={`flex flex-1 items-center justify-center gap-1 rounded-xl border text-[11.5px] font-bold transition-colors ${
              compact ? 'py-1.5' : 'py-2.5'
            } ${disabled ? 'pointer-events-none border-[#EEF1F5] text-ink-faint opacity-60' : 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F7F8FA]'}`}
            data-testid={`${testIdPrefix}-${app}`}
          >
            <span
              className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black text-white"
              style={{ backgroundColor: MAP_APP_META[app].color, color: app === 'kakao' ? '#3C1E1E' : '#FFFFFF' }}
              aria-hidden="true"
            >
              {MAP_APP_META[app].icon}
            </span>
            {mapAppText(app).short}
            <ExternalLink size={9} className="opacity-60" aria-hidden="true" />
          </a>
        ))}
      </div>
      {abroad && (
        <p className="mt-1 text-[12px] leading-snug text-ink-soft" data-testid={`${testIdPrefix}-abroad-note`}>
          {tr(MAP_TEXT.abroadMapRow.ko, MAP_TEXT.abroadMapRow.en)}
        </p>
      )}
    </div>
  );
}

/** 지도 앱 이름 (문구용) */
export function mapAppLabel(app: MapApp): string {
  return mapAppText(app).label;
}
