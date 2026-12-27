import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  CloudOff,
  Copy,
  Crown,
  Lock,
  MapPin,
  Plane,
  Clock,
  Ticket,
} from 'lucide-react';
import type { OfflinePack, OfflineStop } from '../../lib/offlinePack';
import { sketchPoints } from '../../lib/offlinePack';
import { CATEGORY_META } from '../../types';
import { useToast } from '../ui/Toast';
import { copyText } from '../../lib/format';
import { getLang, tr } from '../../lib/i18n';
import { destinationCityLabel, planTimezone, utcOffsetLabel } from '../../lib/timezone';

/* v23.143 ① — Day 색 점·번호에 흰 글씨를 얹어도 AA 4.5:1 이상(흰 바탕 5.2~7.1:1). */
const DAY_COLORS = ['#175FD6', '#C2410C', '#0B6E3B', '#6D28D9', '#B5480A', '#0E7490'];

function weekday(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const ko = ['일', '월', '화', '수', '목', '금', '토'];
  const en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return getLang() === 'en' ? en[d.getDay()] : ko[d.getDay()];
}

function walkLabel(km: number): string {
  const min = Math.round((km / 4) * 60);
  if (min < 1) return tr('1분 이내', 'under 1 min');
  if (min < 60) return tr(`도보 약 ${min}분`, `~${min} min walk`);
  const h = Math.floor(min / 60);
  return tr(`도보 약 ${h}시간 ${min % 60}분`, `~${h}h ${min % 60}m walk`);
}

/** 외부 타일 없이 좌표만으로 그리는 오프라인 동선 스케치. */
export function OfflineMapSketch({ pack }: { pack: OfflinePack }) {
  const { pts, path } = useMemo(() => sketchPoints(pack, 320, 190, 22), [pack]);
  if (pts.length === 0) {
    return (
      <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[11.5px] leading-relaxed text-ink-mute">
        {tr(
          '좌표가 있는 장소가 없어 동선 스케치를 그리지 못했어요. 장소에 지도 위치를 지정하면 여기에 표시돼요.',
          'No stops have coordinates, so there is no route sketch. Set a map location on a place to see it here.',
        )}
      </p>
    );
  }
  const days = [...new Set(pack.days.map((d) => d.day))];
  return (
    <div data-testid="offline-pack-map">
      <svg viewBox="0 0 320 190" className="w-full rounded-xl bg-[#F3F6FA]" role="img" aria-label={tr('오프라인 동선 스케치', 'Offline route sketch')}>
        <rect x="0" y="0" width="320" height="190" rx="12" fill="#F3F6FA" />
        <path d={path} fill="none" stroke="#9FB3C8" strokeWidth={2} strokeDasharray="5 4" />
        {days.map((dayNo) => {
          const color = DAY_COLORS[(dayNo - 1) % DAY_COLORS.length];
          return pts
            .filter((p) => p.day === dayNo)
            .sort((a, b) => a.order - b.order)
            .map((p) => (
              <g key={`${p.day}-${p.id}`}>
                <circle cx={p.x} cy={p.y} r={10} fill={color} stroke="#fff" strokeWidth={2} />
                <text x={p.x} y={p.y + 3.4} fontSize={9} fontWeight={700} fill="#fff" textAnchor="middle">
                  {p.order}
                </text>
              </g>
            ));
        })}
      </svg>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
        {days.map((dayNo) => (
          <span key={dayNo} className="flex items-center gap-1 text-[10px] font-semibold text-ink-mute">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DAY_COLORS[(dayNo - 1) % DAY_COLORS.length] }} />
            Day {dayNo}
          </span>
        ))}
        <span className="text-[10px] text-ink-faint">{tr('좌표를 이은 개략도', 'Rough sketch of coordinates')}</span>
      </div>
    </div>
  );
}

function StopRow({ stop, color }: { stop: OfflineStop; color: string }) {
  const toast = useToast();
  const meta = CATEGORY_META[(stop.category as keyof typeof CATEGORY_META) ?? 'etc'] ?? CATEGORY_META.etc;
  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    toast.show(ok ? tr(`${label} 복사했어요.`, `Copied ${label}.`) : tr('복사에 실패했어요.', 'Copy failed.'), ok ? 'success' : 'error');
  };
  return (
    <div className="flex gap-2.5 border-t border-[#F2F4F6] py-2.5 first:border-t-0" data-testid="offline-pack-stop">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ backgroundColor: color }}>
        {stop.order}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold leading-snug text-ink">
          <span className="mr-1 text-[12px] font-extrabold text-brand">{stop.time || tr('시간 미정', 'TBD')}</span>
          {stop.title}
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-ink-faint">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
          {meta.label}
          {stop.openHours ? <span>· {stop.openHours}</span> : null}
          {stop.closedDay ? <span>· {tr('휴무', 'closed')} {stop.closedDay}</span> : null}
        </p>
        {stop.localAddress ? (
          <button
            type="button"
            onClick={() => void copy(stop.localAddress, tr('현지어 주소를', 'local address'))}
            className="mt-1 flex w-full items-start gap-1 rounded-lg bg-[#EEF5FF] px-2 py-1 text-left text-[11px] font-semibold leading-snug text-brand"
            data-testid="offline-pack-local-address"
          >
            <span className="min-w-0 flex-1">{stop.localAddress}</span>
            <Copy size={10} className="mt-0.5 shrink-0 opacity-60" />
          </button>
        ) : null}
        {stop.address && stop.address !== stop.localAddress ? <p className="mt-1 text-[10.5px] leading-snug text-ink-mute">{stop.address}</p> : null}
        {stop.memo ? <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-ink-soft">{stop.memo}</p> : null}
        {stop.voucherCode ? (
          <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#FFF9EC] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#7A5A12]">
            <Ticket size={10} /> {tr('예약', 'Booking')} {stop.voucherCode}
            {stop.voucherNote ? <span className="font-normal">· {stop.voucherNote}</span> : null}
          </p>
        ) : null}
        {stop.nextKm != null && stop.nextKm > 0 ? (
          <p className="mt-1 text-[10px] font-medium text-ink-faint">
            → {stop.nextKm}km · {walkLabel(stop.nextKm)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * 오프라인 팩 전체 화면. 저장된 팩(또는 미리보기)을 네트워크 없이 그린다.
 * 미리보기일 때만 하단에 팀 패스 안내를 붙인다.
 */
export function OfflinePackView({
  pack,
  preview = false,
  onClose,
  onSave,
  onUpgrade,
}: {
  pack: OfflinePack;
  preview?: boolean;
  onClose: () => void;
  onSave?: () => void;
  onUpgrade?: () => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  // 예전에 저장한 팩에는 시간대가 없을 수 있다 — 목적지로 다시 계산해 안내한다.
  const packTz = pack.timezone || planTimezone({ destination: pack.destination });
  const packTzLabel = pack.timezoneLabel || `${destinationCityLabel(pack.destination)} · ${utcOffsetLabel(packTz)}`;
  const savedLabel = new Date(pack.savedAt).toLocaleString(getLang() === 'en' ? 'en-US' : 'ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <div className="app-shell relative" data-testid="offline-pack-view">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/95 px-2 pb-2 backdrop-blur-md">
        <div className="flex items-center gap-1">
          <button type="button" onClick={onClose} className="icon-btn" aria-label={tr('닫기', 'Close')}>
            <ChevronLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10.5px] font-extrabold tracking-wide text-brand">
              <CloudOff size={11} /> {preview ? tr('오프라인 팩 미리보기', 'OFFLINE PACK PREVIEW') : tr('오프라인 팩', 'OFFLINE PACK')}
            </p>
            <h1 className="truncate text-[16px] font-extrabold tracking-tight text-ink">{pack.title}</h1>
          </div>
          {preview ? (
            <span className="shrink-0 rounded-full bg-[#FFF3D6] px-2 py-1 text-[10px] font-extrabold text-[#7A5200]">PREVIEW</span>
          ) : (
            <span className="shrink-0 rounded-full bg-[#E8F7EF] px-2 py-1 text-[10px] font-extrabold text-[#0B6E3B]">
              {tr('오프라인', 'OFFLINE')}
            </span>
          )}
        </div>
        <p className="tnum px-2 text-[11px] text-ink-mute">
          {pack.startDate} ~ {pack.endDate}
          {pack.destination ? ` · ${pack.destination}` : ''} · {tr(`장소 ${pack.placeCount}곳`, `${pack.placeCount} places`)}
        </p>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+96px)] pt-3">
        <p className="mb-2 flex items-center gap-1.5 rounded-xl bg-[#F2F7FF] px-3 py-2 text-[11px] font-bold leading-relaxed text-brand" data-testid="offline-pack-timezone">
          <Clock size={12} className="shrink-0" />
          {tr(`모든 시간은 여행지 현지 시각 기준이에요 · ${packTzLabel}`, `All times are local to the destination · ${packTzLabel}`)}
        </p>
        <p className="mb-3 rounded-xl bg-[#EEF5FF] px-3 py-2 text-[11px] font-semibold leading-relaxed text-brand" data-testid="offline-pack-banner">
          {preview
            ? tr(
                '이 화면 그대로 저장돼요. 저장하면 인터넷이 끊겨도 일정·숙소 비번·동선을 열 수 있어요.',
                'This is exactly what gets saved. Save it to open plans, door codes and routes without internet.',
              )
            : tr(
                `인터넷 없이 여는 사본이에요 · ${savedLabel} 저장`,
                `A copy that opens without internet · saved ${savedLabel}`,
              )}
        </p>

        {pack.days.map((day) => {
          const color = DAY_COLORS[(day.day - 1) % DAY_COLORS.length];
          const isCollapsed = collapsed[day.day];
          return (
            <section key={day.day} className="card mb-2.5 overflow-hidden" data-testid="offline-pack-day">
              <button
                type="button"
                onClick={() => setCollapsed((prev) => ({ ...prev, [day.day]: !prev[day.day] }))}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left"
                aria-expanded={!isCollapsed}
                aria-controls={`offline-pack-day-${day.day}-body`}
              >
                <span className="rounded-md px-1.5 py-0.5 text-[11px] font-extrabold text-white" style={{ backgroundColor: color }}>
                  Day {day.day}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-ink-soft">
                  {day.date} ({weekday(day.date)})
                </span>
                {day.distanceKm > 0 ? (
                  <span className="shrink-0 text-[10px] font-semibold text-ink-faint">
                    {day.distanceKm}km · {walkLabel(day.distanceKm)}
                  </span>
                ) : null}
                {isCollapsed ? <ChevronDown size={14} className="shrink-0 text-ink-faint" /> : <ChevronUp size={14} className="shrink-0 text-ink-faint" />}
              </button>
              {/* v23.48 ② (교차검증 반영) — aria-controls 가 가리키는 본문은 접혀 있어도 DOM 에 남긴다
                  (hidden). 언마운트하면 보조기기가 가리키는 id 가 사라져 '없는 대상'이 된다. */}
              <div className="px-3.5 pb-2" id={`offline-pack-day-${day.day}-body`} hidden={isCollapsed}>
                {day.stops.length === 0 ? (
                  <p className="py-2 text-center text-[11.5px] text-ink-faint">{tr('일정 없음', 'No stops')}</p>
                ) : (
                  day.stops.map((stop) => <StopRow key={stop.id} stop={stop} color={color} />)
                )}
              </div>
            </section>
          );
        })}

        {pack.flights.length > 0 && (
          <section className="card mb-2.5 p-3.5">
            <h2 className="mb-1.5 flex items-center gap-1 text-[12.5px] font-extrabold text-ink">
              <Plane size={13} className="text-brand" /> {tr('항공편', 'Flights')}
            </h2>
            {pack.flights.map((f, idx) => (
              <div key={`${f.code}-${idx}`} className="border-t border-[#F2F4F6] py-1.5 first:border-t-0">
                <p className="text-[12px] font-bold text-ink">
                  <span className="text-brand">{f.leg}</span> {f.code}
                  {f.airline ? <span className="ml-1 text-[10.5px] font-medium text-ink-mute">{f.airline}</span> : null}
                </p>
                <p className="tnum text-[11px] text-ink-soft">
                  {f.depAirport} {f.depTime} → {f.arrAirport} {f.arrTime}
                </p>
                {f.gate || f.seat || f.ref ? (
                  <p className="text-[10px] text-ink-faint">
                    {f.gate ? tr(`게이트 ${f.gate}`, `Gate ${f.gate}`) : ''}
                    {f.gate && f.seat ? ' · ' : ''}
                    {f.seat ? tr(`좌석 ${f.seat}`, `Seat ${f.seat}`) : ''}
                    {(f.gate || f.seat) && f.ref ? ' · ' : ''}
                    {f.ref ? tr(`예약 ${f.ref}`, `PNR ${f.ref}`) : ''}
                  </p>
                ) : null}
              </div>
            ))}
          </section>
        )}

        {pack.pins.length > 0 && (
          <section className="card mb-2.5 border-[#F5E0AE] bg-[#FFF9EC] p-3.5" data-testid="offline-pack-pinned">
            <h2 className="mb-1.5 flex items-center gap-1 text-[12.5px] font-extrabold text-[#7A5A12]">
              <Lock size={13} /> {tr('고정 정보 (숙소 비번·와이파이)', 'Pinned info (door code, Wi-Fi)')}
            </h2>
            {pack.pins.map((p, idx) => (
              <button
                key={`${p.label}-${idx}`}
                type="button"
                onClick={async () => {
                  await copyText(p.value);
                }}
                className="flex w-full items-start gap-2 border-t border-[#F5E9CE] py-1.5 text-left first:border-t-0"
              >
                <span className="min-w-0 flex-1 text-[11.5px] text-[#7A5A12]">
                  <b className="font-bold">{p.label}</b> · <span className="font-semibold">{p.value}</span>
                </span>
                <Copy size={10} className="mt-0.5 shrink-0 text-[#7A5200] opacity-60" />
              </button>
            ))}
          </section>
        )}

        <section className="card mb-2.5 p-3.5">
          <h2 className="mb-2 flex items-center gap-1 text-[12.5px] font-extrabold text-ink">
            <MapPin size={13} className="text-brand" /> {tr('동선 스케치', 'Route sketch')}
          </h2>
          <OfflineMapSketch pack={pack} />
        </section>

        {pack.checklist.length > 0 && (
          <section className="card mb-2.5 p-3.5">
            <h2 className="mb-1.5 flex items-center gap-1 text-[12.5px] font-extrabold text-ink">
              <Clock size={13} className="text-brand" /> {tr('준비물', 'Checklist')}
            </h2>
            <ul className="space-y-0.5">
              {pack.checklist.map((c, idx) => (
                <li key={`${c.text}-${idx}`} className={`text-[11.5px] ${c.done ? 'text-ink-faint line-through' : 'text-ink-soft'}`}>
                  {c.done ? '☑' : '☐'} {c.text}
                </li>
              ))}
            </ul>
          </section>
        )}

        {pack.memo ? (
          <section className="card mb-2.5 p-3.5">
            <h2 className="mb-1 text-[12.5px] font-extrabold text-ink">{tr('일정 메모', 'Plan note')}</h2>
            <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-ink-soft">{pack.memo}</p>
          </section>
        ) : null}

        <p className="mt-2 rounded-xl bg-[#FFF9EC] px-3 py-2 text-[10.5px] leading-relaxed text-[#7A5A12]">
          {tr(
            '이 사본에는 숙소 비밀번호·예약번호가 들어 있어요. 화면을 캡처해 다른 사람에게 보내지 마세요.',
            'This copy includes door codes and booking numbers. Do not screenshot or share it.',
          )}
        </p>
      </main>

      {preview && (
        <div className="sticky bottom-0 z-30 border-t border-[#EEF1F5] bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-2.5 backdrop-blur">
          <button type="button" className="btn-primary" onClick={onSave ?? onUpgrade} data-testid="offline-pack-preview-cta">
            <Crown size={16} />
            {tr('팀 패스로 이 팩을 저장하기', 'Save this pack with Team Pass')}
          </button>
          <p className="mt-1 text-center text-[10px] text-ink-faint">
            {tr('베타 무료 · 30일 · 정식 출시 후 3,900원 1회', 'Free in beta · 30 days · ₩3,900 once after launch')}
          </p>
        </div>
      )}
    </div>
  );
}
