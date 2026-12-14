export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      /* v23.37: 보이는 크기는 44×26 그대로 두고, 손가락이 닿는 영역만 위아래로 넓힌다
         (after 의사요소는 버튼 자신의 히트영역이다 — 레이아웃은 바뀌지 않는다). */
      /* overflow-hidden 이 있으면 after 확장이 잘려 히트영역이 넓어지지 않는다(v23.37 실측:
         바깥 4px 가 HEADER 로 잡혔다) — 노브는 3~21px 안에서만 움직여 넘치지 않는다. */
      className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors duration-200 after:absolute after:-inset-y-[6px] after:inset-x-0 after:content-[''] ${
        checked ? 'bg-brand' : 'bg-[#DDE1E6]'
      }`}
    >
      {/* left를 명시해야 노브가 스위치 안에 있다 — button의 기본 가운데 정렬 때문에 노브가 오른쪽 밖으로 밀려 잘렸다. */}
      <span
        className={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="flex rounded-xl bg-[#F2F4F6] p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 rounded-lg font-semibold transition-all ${
            size === 'sm' ? 'py-1.5 text-[12.5px]' : 'py-2.5 text-[14px]'
          } ${
            value === opt.value
              ? 'bg-white text-ink shadow-[0_1px_3px_rgba(17,24,39,0.08)]'
              : 'text-ink-mute'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
