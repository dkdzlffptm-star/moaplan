import { useEffect, useMemo, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';
import { popularDestinations, searchDestinations, type DestinationScope, type TripDestination } from '../../data/destinations';
import { prepareDestination, searchGlobalCities } from '../../lib/globalCities';
import { useTranslate } from '../../lib/i18n';

export type DestinationScopeChoice = 'none' | DestinationScope;

/** 입력이 멈춘 뒤 실시간 검색을 보내는 시간 — 너무 짧으면 타이핑마다 서버를 두드린다. */
const DEBOUNCE_MS = 320;

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\s+/g, '');

/**
 * 나라·도시 고르기 — 새 일정 화면과 일정 안 '목적지 변경' 시트가 같은 모양을 쓰도록 한 곳에 모았다.
 *
 * 미정 / 국내 / 해외 → 인기 칩 → 직접 입력 순서.
 *  - 1차(즉시): 사전(`searchDestinations`) 결과를 바로 보여 준다(지연 없음).
 *  - 2차(실시간): 입력이 320ms 멈추면 **전 세계 도시 검색**(`lib/globalCities.ts`)을 함께 돌려
 *    사전에 없는 소도시·휴양지도 국가·국기·통화와 함께 고를 수 있게 한다.
 *    고른 도시는 좌표로 현지 시간대를 확정해(`prepareDestination`) 넘긴다.
 *
 * 고른 뒤의 요약(통화·공항·현지 시각)은 부르는 쪽이 그린다 — 화면마다 보여 줄 것이 다르기 때문.
 */
export function DestinationChooser({
  scope,
  onScope,
  value,
  onChoose,
  onClear,
  query,
  onQuery,
  testIdPrefix = 'dest',
  placeholder,
  noneHint,
}: {
  scope: DestinationScopeChoice;
  onScope: (next: DestinationScopeChoice) => void;
  value: TripDestination | null;
  onChoose: (dest: TripDestination) => void;
  onClear: () => void;
  query: string;
  onQuery: (next: string) => void;
  /** 화면별 test-id 접두어 — 예: `newplan-dest`, `destpicker` */
  testIdPrefix?: string;
  placeholder?: { domestic: string; overseas: string };
  /** '미정'을 골랐을 때 한 줄로 남기는 안내 */
  noneHint?: string;
}) {
  const tr = useTranslate();
  const suggestions = useMemo(
    () => (query.trim().length >= 1 ? searchDestinations(query, scope === 'none' ? undefined : scope) : []),
    [query, scope],
  );
  const [global, setGlobal] = useState<TripDestination[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);

  // 실시간 전 세계 검색 — 해외(또는 아직 미정)일 때만, 사전 결과와 별개로 돌린다.
  useEffect(() => {
    const q = query.trim();
    if (scope === 'domestic' || q.length < 2) {
      setGlobal([]);
      setGlobalLoading(false);
      return;
    }
    let alive = true;
    setGlobalLoading(true);
    const timer = setTimeout(() => {
      searchGlobalCities(q, { limit: 6 })
        .then((rows) => {
          if (alive) setGlobal(rows);
        })
        .catch(() => {
          if (alive) setGlobal([]);
        })
        .finally(() => {
          if (alive) setGlobalLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, scope]);

  /** 사전 결과에 이미 있는 도시는 전 세계 결과에서 빼 중복을 막는다. */
  const globalRows = useMemo(() => {
    const known = new Set(suggestions.map((dest) => `${normalize(dest.city)}|${normalize(dest.country)}`));
    return global.filter((dest) => !known.has(`${normalize(dest.city)}|${normalize(dest.country)}`));
  }, [global, suggestions]);

  const choose = async (dest: TripDestination) => {
    if (picking) return;
    setPicking(dest.id);
    try {
      const prepared = await prepareDestination(dest);
      onChoose(prepared);
      setGlobal([]);
    } finally {
      setPicking(null);
    }
  };

  const chipBase =
    'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors';
  const chipOn = 'border-brand bg-brand text-white';
  const chipOff = 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F7F8FA]';
  const rowBase = 'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left active:bg-[#F7F8FA]';

  /**
   * 1탭 인기 도시 — 아직 미정일 때는 **국내·해외를 섞어** 보여 준다(사용자 편의성, v22.9).
   * 서울·부산·제주·도쿄·오사카는 장소 검색·현지 시간·통화가 바로 맞춰지는 대표 도시다.
   */
  const quickChips = useMemo(() => {
    if (scope !== 'none') return popularDestinations(scope);
    const pick = (list: TripDestination[], ids: string[]) =>
      ids
        .map((id) => list.find((dest) => dest.id === id))
        .filter((dest): dest is TripDestination => Boolean(dest));
    return [
      ...pick(popularDestinations('domestic'), ['seoul', 'busan', 'jeju']),
      ...pick(popularDestinations('overseas'), ['tokyo', 'osaka']),
    ];
  }, [scope]);

  const renderRow = (dest: TripDestination, kind: 'dict' | 'global') => (
    <button
      key={dest.id}
      type="button"
      data-testid={`${testIdPrefix}-${kind === 'dict' ? 'suggest' : 'global'}-${dest.id}`}
      disabled={Boolean(picking)}
      onClick={() => (kind === 'dict' ? void choose(dest) : void choose(dest))}
      className={`${rowBase} ${picking === dest.id ? 'opacity-60' : ''}`}
    >
      <span className="text-[14px]">{dest.flag}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-bold text-ink">
          {dest.countryLevel ? tr(`${dest.city} 전체`, `${dest.cityEn} (country)`) : dest.city}
        </span>
        <span className="block truncate text-[10.5px] text-ink-mute">
          {dest.countryLevel
            ? tr('나라 전체 · 통화·현지 시간만 연동', 'Country only · currency and time')
            : `${dest.country} · ${dest.currency}`}
        </span>
      </span>
      {picking === dest.id ? (
        <Loader2 size={13} className="shrink-0 animate-spin motion-reduce:animate-none text-brand" />
      ) : kind === 'global' ? (
        <span className="shrink-0 rounded-md bg-[#EEF5FF] px-1.5 py-0.5 text-[9.5px] font-extrabold text-brand">
          {tr('전 세계', 'Worldwide')}
        </span>
      ) : null}
    </button>
  );

  return (
    <div data-testid={testIdPrefix}>
      <div className="flex gap-1.5" role="group" aria-label={tr('목적지 구분', 'Destination type')}>
        {[
          { value: 'none' as const, ko: '미정', en: 'Not set' },
          { value: 'domestic' as const, ko: '국내', en: 'Korea' },
          { value: 'overseas' as const, ko: '해외', en: 'Overseas' },
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            data-testid={`${testIdPrefix}-scope-${opt.value}`}
            aria-pressed={scope === opt.value}
            onClick={() => onScope(opt.value)}
            className={`flex-1 rounded-xl border py-2 text-[12.5px] font-bold transition-colors ${
              scope === opt.value
                ? 'border-brand bg-brand-50 text-brand'
                : 'border-[#E5E8EB] bg-white text-ink-mute active:bg-[#F7F8FA]'
            }`}
          >
            {tr(opt.ko, opt.en)}
          </button>
        ))}
      </div>

      {scope === 'none' && !value && noneHint && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute" data-testid={`${testIdPrefix}-none-hint`}>
          {noneHint}
        </p>
      )}

      {scope === 'domestic' && !value && (
        <p
          className="mt-1.5 rounded-lg bg-[#F7F8FA] px-2.5 py-1.5 text-[10.5px] font-semibold leading-relaxed text-ink-soft"
          data-testid={`${testIdPrefix}-domestic-none-hint`}
        >
          {tr(
            '🇰🇷 국내(위치 미정) · 장소 검색은 한국 위주로 동작해요',
            '🇰🇷 Korea without a city · place search runs Korea-first',
          )}
        </p>
      )}

      <div className="mt-2 space-y-2">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" data-testid={`${testIdPrefix}-chips`}>
          {quickChips.map((dest) => {
            const on = value?.id === dest.id;
            return (
              <button
                key={dest.id}
                type="button"
                data-testid={`${testIdPrefix}-${dest.id}`}
                aria-pressed={on}
                onClick={() => (on ? onClear() : onChoose(dest))}
                className={`${chipBase} ${on ? chipOn : chipOff}`}
              >
                <span className="text-[12px]">{dest.flag}</span>
                {dest.city}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <input
            className="input px-3 py-2.5 text-[13px]"
            placeholder={
              scope === 'overseas'
                ? placeholder?.overseas ?? tr('전 세계 도시·나라 검색 (예: 코론, 그린델발트)', 'Search any city (e.g. Coron)')
                : scope === 'domestic'
                  ? placeholder?.domestic ?? tr('도시 직접 입력 (예: 여수, 전주)', 'Type a city (e.g. Yeosu)')
                  : tr('도시·나라 검색 (예: 오사카, 제주, 코론)', 'Search a city (e.g. Osaka, Jeju, Coron)')
            }
            value={query}
            maxLength={30}
            aria-label={tr('나라·도시 입력', 'Country or city')}
            data-testid={`${testIdPrefix}-input`}
            onChange={(e) => onQuery(e.target.value)}
          />
          {(suggestions.length > 0 || globalRows.length > 0 || globalLoading || (scope !== 'domestic' && query.trim().length >= 2)) && (
            <div
              className="mt-1.5 space-y-1 rounded-xl border border-[#E9EDF2] bg-white p-1 shadow-card"
              data-testid={`${testIdPrefix}-suggest`}
            >
              {suggestions.map((dest) => renderRow(dest, 'dict'))}

              {scope !== 'domestic' && (globalRows.length > 0 || globalLoading) && (
                <div className="rounded-lg bg-[#FAFBFC] px-2 py-1" data-testid={`${testIdPrefix}-global`}>
                  <p className="flex items-center gap-1 text-[9.5px] font-extrabold tracking-wide text-ink-faint">
                    <Globe2 size={10} className="shrink-0 text-brand" />
                    {tr('전 세계 도시', 'Cities worldwide')}
                    {globalLoading && <Loader2 size={10} className="animate-spin motion-reduce:animate-none text-brand" />}
                  </p>
                  {globalRows.map((dest) => renderRow(dest, 'global'))}
                </div>
              )}

              {scope !== 'domestic' && !globalLoading && globalRows.length === 0 && suggestions.length === 0 && (
                <p className="px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-mute" data-testid={`${testIdPrefix}-global-empty`}>
                  {tr(
                    `‘${query.trim()}’을(를) 지도에서 찾지 못했어요. 그 이름 그대로 목적지로 쓸 수 있고, 나중에 도시를 바꿀 수 있어요.`,
                    `We couldn't find “${query.trim()}” on the map. You can still use the name as your destination.`,
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
