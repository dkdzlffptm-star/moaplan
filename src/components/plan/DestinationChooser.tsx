import { useMemo } from 'react';
import { popularDestinations, searchDestinations, type DestinationScope, type TripDestination } from '../../data/destinations';
import { useTranslate } from '../../lib/i18n';

export type DestinationScopeChoice = 'none' | DestinationScope;

/**
 * 나라·도시 고르기 — 새 일정 화면과 일정 안 '목적지 변경' 시트가 같은 모양을 쓰도록 한 곳에 모았다.
 *
 * 미정 / 국내 / 해외 → 인기 칩 → 직접 입력(사전 검색) 순서.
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
  const chipBase =
    'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors';
  const chipOn = 'border-brand bg-brand text-white';
  const chipOff = 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F7F8FA]';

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

      {scope === 'none' && noneHint && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute" data-testid={`${testIdPrefix}-none-hint`}>
          {noneHint}
        </p>
      )}

      {scope !== 'none' && (
        <div className="mt-2 space-y-2">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" data-testid={`${testIdPrefix}-chips`}>
            {popularDestinations(scope).map((dest) => {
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
                  ? placeholder?.overseas ?? tr('나라·도시 직접 입력 (예: 다낭, 타이베이, 파리)', 'Type a country or city (e.g. Da Nang)')
                  : placeholder?.domestic ?? tr('도시 직접 입력 (예: 여수, 전주)', 'Type a city (e.g. Yeosu)')
              }
              value={query}
              maxLength={20}
              aria-label={tr('나라·도시 입력', 'Country or city')}
              data-testid={`${testIdPrefix}-input`}
              onChange={(e) => onQuery(e.target.value)}
            />
            {suggestions.length > 0 && (
              <div
                className="mt-1.5 space-y-1 rounded-xl border border-[#E9EDF2] bg-white p-1 shadow-card"
                data-testid={`${testIdPrefix}-suggest`}
              >
                {suggestions.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    data-testid={`${testIdPrefix}-suggest-${dest.id}`}
                    onClick={() => onChoose(dest)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left active:bg-[#F7F8FA]"
                  >
                    <span className="text-[14px]">{dest.flag}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-bold text-ink">
                        {dest.countryLevel ? tr(`${dest.city} 전체`, `${dest.cityEn} (country)`) : dest.city}
                      </span>
                      <span className="block text-[10.5px] text-ink-mute">
                        {dest.countryLevel ? tr(`나라 전체 · 통화·현지 시간만 연동`, `Country only · currency and time`) : `${dest.country} · ${dest.currency}`}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
