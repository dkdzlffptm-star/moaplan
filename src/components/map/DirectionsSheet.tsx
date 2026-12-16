import { useEffect, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useTranslate } from '../../lib/i18n';
import { MAP_APP_META, directionUrlForApp, mapAppText, type MapApp, type MapTarget } from '../../lib/mapLinks';
import { peekPosition, requestPosition, type CurrentPosition } from '../../lib/position';

/** 국내 길 안내는 카카오맵을 기본으로 보여 준다(대중교통·도보 안내가 정확). */
const PREFERRED: MapApp[] = ['kakao', 'naver', 'google'];

/**
 * 국내 장소 '길 찾기' — 어느 지도 앱으로 안내를 열지 한 번에 고른다.
 *
 * 해외 일정·해외 장소는 이 시트를 거치지 않고 구글맵 길 안내로 바로 열린다(타임라인 카드).
 * 여기서는 지금 있는 곳 → 장소로 가는 길 안내 주소를 앱별로 만들어 눌러 준다.
 *
 * v23.16: 출발지(현재 위치)를 시트를 연 직후에 한 번 받아 둔다. 출발지가 비어 있으면
 * 카카오맵 웹은 경로를 그리지 못하고("오늘은 어디로 안내할까요?") 네이버지도는 빈 칸만 남아
 * **도착지가 화면에 뜨지 않았다**(2026-12-11 사용자 제보). 위치를 못 받으면 종전처럼
 * 도착지만 넘기고, 지도 앱이 스스로 현재 위치를 채운다.
 */
export function DirectionsSheet({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  /** null 이면 시트를 그리지 않는다(카드가 사라진 뒤 남은 상태) */
  target: MapTarget | null;
}) {
  const tr = useTranslate();
  const [here, setHere] = useState<CurrentPosition | null>(() => peekPosition());

  useEffect(() => {
    if (!open) return;
    setHere(peekPosition());
    let alive = true;
    void requestPosition().then((pos) => {
      if (alive && pos) setHere(pos);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  if (!open || !target) return null;

  const from: MapTarget | undefined = here ? { title: tr('현재위치', 'Current location'), lat: here.lat, lng: here.lng } : undefined;
  const label = here
    ? tr('지금 있는 곳에서 출발해요', 'Starts from where you are now')
    : tr('지도 앱이 현재 위치에서 출발해요', 'The map app starts from your current location');

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('길 찾기', 'Directions')}
      subtitle={tr('쓰는 지도 앱을 고르면 바로 길 안내가 열려요.', 'Pick a map app to open directions right away.')}
    >
      <div className="space-y-2 pb-2" data-testid="directions-sheet">
        <div className="rounded-2xl bg-[#F7F8FA] px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
            <MapPin size={14} className="shrink-0 text-brand" />
            <span className="truncate" data-testid="directions-target">{target.title || tr('이름 없는 장소', 'Unnamed place')}</span>
          </p>
          {target.address && (
            <p className="mt-0.5 line-clamp-2 pl-5 text-[10.5px] leading-relaxed text-ink-mute">{target.address}</p>
          )}
          <p className="mt-1 flex items-center gap-1 pl-5 text-[10px] font-semibold text-ink-faint">
            <Navigation size={10} /> <span data-testid="directions-origin">{label}</span>
          </p>
        </div>

        {PREFERRED.map((app: MapApp, index) => (
          <a
            key={app}
            href={directionUrlForApp(app, target, { from })}
            target="_blank"
            rel="noreferrer"
            onClick={() => window.setTimeout(onClose, 120)}
            className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-3 transition-colors active:bg-[#F2F6FC] ${
              index === 0 ? 'border-brand-200 bg-brand-50/60' : 'border-[#E5E8EB] bg-white'
            }`}
            data-testid={`directions-${app}`}
            aria-label={tr(`${MAP_APP_META[app].label}으로 길 찾기`, `Directions with ${mapAppText(app).label}`)}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black"
              style={{ backgroundColor: MAP_APP_META[app].color, color: app === 'kakao' ? '#3C1E1E' : '#FFFFFF' }}
              aria-hidden="true"
            >
              {MAP_APP_META[app].icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-extrabold text-ink">{mapAppText(app).label}</span>
              <span className="block text-[10px] font-semibold text-ink-mute">
                {app === 'kakao'
                  ? tr('대중교통·도보 안내가 가장 정확해요', 'Most accurate transit & walking')
                  : app === 'naver'
                    ? tr('길 안내 · 도보·대중교통', 'Directions · walk & transit')
                    : tr('해외에서도 같은 화면', 'Same screen overseas')}
              </span>
            </span>
            <ExternalLink size={13} className="shrink-0 text-ink-faint" />
          </a>
        ))}

        <p className="px-1 pt-0.5 text-[10px] leading-relaxed text-ink-faint" data-testid="directions-transit-note">
          {/* v23.51 ① — 이 앱이 계산하는 것과 지도 앱에 넘기는 것을 구분해 말한다(대중교통 '미지원' 고지). */}
          {tr(
            '이 앱은 도보 거리만 어림해요 · 대중교통·운전 경로는 아래 지도 앱이 실제 경로로 안내해요.',
            'This app estimates walking distance only — transit and driving routes come from the map apps below.',
          )}
        </p>
        <p className="px-1 pt-0.5 text-[10px] leading-relaxed text-ink-faint">
          {tr(
            '지도 앱이 설치되어 있으면 앱으로, 없으면 웹 지도로 열려요. 장소명만 있고 좌표가 없으면 이름으로 찾은 뒤 길 안내를 눌러 주세요.',
            'Opens the app when installed, otherwise the web map. With a name but no coordinates, search opens first.',
          )}
        </p>
      </div>
    </Sheet>
  );
}
