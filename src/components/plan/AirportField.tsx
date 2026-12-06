import { useEffect, useMemo, useRef, useState } from 'react';
import { Plane } from 'lucide-react';
import { searchAirports, findAirport, type Airport } from '../../lib/airports';
import { useTranslate } from '../../lib/i18n';

/**
 * 공항 입력칸 + 전 세계 공항 자동완성.
 *
 * - 도시명(한글·영문)·공항명·IATA 코드로 찾는다('삿포로', 'sapporo', 'CTS').
 * - 고르면 항공편 카드에 저장하는 표기(`CTS 신치토세공항`)로 채운다.
 * - 목록에 없는 곳도 그대로 적을 수 있다(자유 입력 유지) — 지도에 없는 소규모 공항 대비.
 */
export function AirportField({
  value,
  onChange,
  label,
  placeholder,
  testid,
  hint,
  autoFocus,
}: {
  value: string;
  onChange: (next: string) => void;
  /** 화면 낭독기용 이름 (예: '출발 공항') */
  label: string;
  placeholder?: string;
  testid?: string;
  /** 입력칸 아래 작은 안내 */
  hint?: string;
  autoFocus?: boolean;
}) {
  const tr = useTranslate();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const picked = useMemo(() => findAirport(value), [value]);
  const term = /^[A-Za-z]{3}\b/.test(query.trim()) ? query.trim().slice(0, 3) : query;
  const hits: Airport[] = open ? searchAirports(term, 7) : [];

  const choose = (airport: Airport) => {
    const text = `${airport.code} ${airport.name}`;
    setQuery(text);
    onChange(text);
    setOpen(false);
  };

  const type = (next: string) => {
    setQuery(next);
    onChange(next);
    setOpen(true);
    setActive(0);
  };

  return (
    <div className="relative" ref={boxRef}>
      <input
        className="input py-2.5"
        value={query}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        data-testid={testid}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        onChange={(e) => type(e.target.value)}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 140)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => Math.min(hits.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter') {
            if (open && hits[active]) {
              e.preventDefault();
              choose(hits[active]);
            }
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {hint && <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{hint}</p>}
      {!hint && picked && open === false && (
        <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-600" data-testid={testid ? `${testid}-ok` : undefined}>
          <Plane size={9} /> {tr('공항 확인됨 · 현지 시간대 적용', 'Airport found · local timezone applied')}
        </p>
      )}
      {open && (
        <div
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-[220px] overflow-y-auto rounded-xl border border-[#E3EBF7] bg-white p-1 shadow-sheet"
          data-testid={testid ? `${testid}-list` : undefined}
        >
          {hits.length === 0 ? (
            <p className="px-2 py-2 text-[10.5px] leading-relaxed text-ink-faint">
              {term.trim().length < 1
                ? tr('도시·공항 이름이나 IATA 코드를 적어 주세요. (예: 삿포로, CTS)', 'Type a city, airport or IATA code (e.g. Sapporo, CTS)')
                : tr('목록에 없으면 그대로 적어도 돼요.', 'Not in the list? Just type it as it is.')}
            </p>
          ) : (
            hits.map((airport, index) => (
              <button
                key={airport.code}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(airport)}
                data-testid={testid ? `${testid}-option-${airport.code}` : undefined}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left ${
                  index === active ? 'bg-brand-50' : 'active:bg-[#F7F8FA]'
                }`}
              >
                <span className="w-[34px] shrink-0 rounded bg-[#EEF2F8] py-0.5 text-center font-mono text-[10.5px] font-extrabold text-ink-soft">
                  {airport.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-bold text-ink">
                    {airport.city} · {airport.name}
                  </span>
                  <span className="block truncate text-[9.5px] text-ink-faint">
                    {airport.tz.replace(/_/g, ' ')}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
