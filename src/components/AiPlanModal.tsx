import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, MapPin, RefreshCw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { Segmented } from './ui/Controls';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { generatePlan } from '../services/aiService';
import { CATEGORY_META, type GeneratedPlan, type Plan, type PlanKind } from '../types';
import { addDays, dayCount as daySpan, todayISO } from '../lib/date';
import { resolveItemPlaces } from '../lib/itemPlaceResolve';
import { won, wonCompact } from '../lib/format';
import { categoryLabel, useTranslate } from '../lib/i18n';

/** 한 줄 요청 예시 — 화면 언어에 맞춰 보여 준다. */
const LINE_EXAMPLES: { ko: string; en: string }[] = [
  { ko: '오사카 2박 3일 먹방 & 감성 여행', en: 'Osaka 3 days: food tour and photo spots' },
  { ko: '성수동에서 브런치 먹고 카페 투어', en: 'Brunch and cafe hopping in Seongsu' },
  { ko: '부산 당일치기 맛집 코스', en: 'Busan day trip: best local food' },
];

/** 카톡 붙여넣기 예시 — 언어별로 따로 둔다(예시 자체가 입력값이 되기 때문). */
const CHAT_SAMPLE: { ko: string; en: string } = {
  ko: `1일차
10:00 공항 도착
12:00 호텔 체크인하고 짐 맡기기
14:00 구로몬 시장에서 먹거리
18:00 도톤보리 야경
20:00 오코노미야키 저녁

2일차
09:00 유니버설 스튜디오 재팬
18:30 신사이바시 쇼핑
20:30 회전초밥`,
  en: `Day 1
10:00 Arrive at the airport
12:00 Hotel check-in, drop the bags
14:00 Kuromon market snacks
18:00 Dotonbori at night
20:00 Okonomiyaki dinner

Day 2
09:00 Universal Studios Japan
18:30 Shinsaibashi shopping
20:30 Conveyor-belt sushi`,
};

const LOADING_STEPS: { ko: string; en: string }[] = [
  { ko: '요청을 분석하고 있어요', en: 'Reading your request' },
  { ko: '동선에 맞는 장소를 고르는 중', en: 'Picking places that fit the route' },
  { ko: '이동 시간을 계산하는 중', en: 'Working out travel time' },
  { ko: '타임라인을 정리하고 있어요', en: 'Building the timeline' },
];

export function AiPlanModal({
  open,
  onClose,
  onSaved,
  targetPlan,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (plan: Plan) => void;
  /** 이미 있는(비어 있는) 일정을 채울 때 — 새 일정을 만들지 않고 이 일정에 장소만 담는다. */
  targetPlan?: Plan | null;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const targetDays = targetPlan ? daySpan(targetPlan.start_date, targetPlan.end_date) : 0;
  const [tab, setTab] = useState<'line' | 'chat'>('line');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<PlanKind>('travel');
  const [days, setDays] = useState(3);
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [result, setResult] = useState<GeneratedPlan | null>(null);
  const [saving, setSaving] = useState(false);
  /** 좌표·주소를 찾는 동안(최대 20초) — 저장 버튼에 그대로 알린다. */
  const [locating, setLocating] = useState(false);
  /** 미리보기에서 고른 항목 — key = `${day_index}-${index}` */
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  /** 저장 직후 5초 되돌리기 상태 */
  const [undoState, setUndoState] = useState<{ ids: string[]; count: number; planId: string } | null>(null);
  const [undoing, setUndoing] = useState(false);
  const undoTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab('line');
    setText('');
    setKind(targetPlan?.kind ?? 'travel');
    setDays(targetDays > 0 ? targetDays : 3);
    setResult(null);
    setLoading(false);
    setSaving(false);
    setSelectedKeys(new Set());
  }, [open, targetPlan?.kind, targetDays]);

  useEffect(() => {
    if (!loading) return;
    setStepIndex(0);
    const timer = window.setInterval(() => {
      setStepIndex((i) => Math.min(LOADING_STEPS.length - 1, i + 1));
    }, 420);
    return () => window.clearInterval(timer);
  }, [loading]);

  const totalCost = useMemo(
    () => (result ? result.items.reduce((sum, item) => sum + item.cost, 0) : 0),
    [result],
  );

  const grouped = useMemo(() => {
    if (!result) return [];
    const map = new Map<number, GeneratedPlan['items']>();
    result.items.forEach((item) => {
      const list = map.get(item.day_index) ?? [];
      list.push(item);
      map.set(item.day_index, list);
    });
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [result]);

  // 새 초안이 오면 모든 항목을 기본 선택한다.
  useEffect(() => {
    if (!result) {
      setSelectedKeys(new Set());
      return;
    }
    const next = new Set<string>();
    grouped.forEach(([day, list]) => list.forEach((_, idx) => next.add(`${day}-${idx}`)));
    setSelectedKeys(next);
  }, [result, grouped]);

  useEffect(() => {
    return () => {
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    };
  }, []);

  const toggleItem = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleDay = (day: number, count: number) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      const keys = Array.from({ length: count }, (_, idx) => `${day}-${idx}`);
      const all = keys.every((k) => next.has(k));
      keys.forEach((k) => (all ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  const undo = async () => {
    if (!undoState || undoing) return;
    if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    undoTimer.current = null;
    setUndoing(true);
    try {
      await Promise.all(undoState.ids.map((id) => db.deleteItem(id)));
      // 되돌리기는 일정 화면 밖(모달)에서 지우므로, 열려 있는 일정 화면이 스스로 다시 읽게 알린다.
      window.dispatchEvent(new CustomEvent('moaplan:data-changed', { detail: { planId: undoState.planId } }));
      setUndoState(null);
      toast.show(tr('방금 담은 항목을 되돌렸어요.', 'Reverted the items just added.'), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('되돌리지 못했어요.', "Couldn't undo."), 'error');
    } finally {
      setUndoing(false);
    }
  };

  const run = async () => {
    const input = text.trim();
    if (input.length < 4) {
      toast.show(tr('하고 싶은 일정을 조금 더 자세히 적어 주세요.', 'Describe the plan a little more.'), 'error');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const generated = await generatePlan({ mode: tab, text: input, kind, days });
      setResult(generated);
      // Gemini를 못 쓴 이유가 있으면 조용히 넘기지 않는다(오프라인·한도·서버 오류).
      if (generated.fallback_reason === 'offline') {
        toast.show(tr('오프라인이에요. 앱 내 생성기로 코스를 만들었어요 — 연결되면 다시 시도해 보세요.', 'You are offline. The course came from the built-in generator — try again when connected.'));
      } else if (generated.fallback_reason === 'quota') {
        toast.show(tr('지금 AI 사용량이 많아 앱 내 생성기로 만들었어요. 잠시 후 다시 시도해 주세요.', 'AI usage is high right now, so the built-in generator made the course. Please try again shortly.'));
      } else if (generated.fallback_reason === 'server') {
        toast.show(tr('AI 서버에 연결하지 못해 앱 내 생성기로 만들었어요. 다시 시도해 주세요.', 'Could not reach the AI server, so the built-in generator made the course. Please try again.'));
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('코스를 만들지 못했어요.', "Couldn't build the course."), 'error');
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!result || saving || selectedKeys.size === 0) return;
    setSaving(true);
    const createdIds: string[] = [];
    try {
      // ①-1·②-1: 이름만 있던 AI 코스 장소에 실제 좌표·주소를 붙인다.
      // 찾는 동안(최대 20초) 버튼이 '지도 위치 찾는 중…' 으로 바뀌고, 못 찾은 곳은 좌표 없이 담는다.
      const selectedItems = grouped.flatMap(([day, list]) =>
        list.filter((_, idx) => selectedKeys.has(`${day}-${idx}`)),
      );
      setLocating(true);
      const located = await resolveItemPlaces(
        selectedItems.map((item) => item.title),
        {
          plan: targetPlan ?? { destination: result.destination },
          destination: result.destination,
        },
        { concurrency: 5, budgetMs: 20000 },
      ).catch(() => ({ found: new Map(), unresolved: selectedItems.map((item) => item.title), timedOut: false }));
      setLocating(false);

      const start = kind === 'travel' ? addDays(todayISO(), 14) : upcomingSaturday();
      const end = addDays(start, Math.max(0, days - 1));
      // 비어 있는 일정을 채우는 경우: 새 일정을 만들지 않고 그 일정에 장소만 담는다.
      const plan = targetPlan
        ? targetPlan
        : await db.createPlan({
            title: result.title,
            kind,
            start_date: start,
            end_date: end,
            destination: result.destination,
            memo: result.summary,
            emoji: kind === 'travel' ? '✈️' : '✨',
          });
      const dayLimit = targetPlan ? Math.max(1, daySpan(targetPlan.start_date, targetPlan.end_date)) : days;
      // 고른 항목만 담는다(체크 해제한 장소는 건너뛴다).
      for (const [day, list] of grouped) {
        for (let idx = 0; idx < list.length; idx += 1) {
          if (!selectedKeys.has(`${day}-${idx}`)) continue;
          const item = list[idx];
          const geo = located.found.get(item.title.trim());
          const created = await db.addItem(plan.id, {
            day_index: targetPlan ? Math.min(Math.max(1, item.day_index), dayLimit) : item.day_index,
            time: item.time,
            title: item.title,
            category: item.category,
            memo: item.memo,
            cost: item.cost,
            is_custom_place: false,
            // 해석에 성공한 곳만 좌표·주소를 저장한다 — 실패하면 예전처럼 이름만 담는다.
            lat: geo?.lat ?? null,
            lng: geo?.lng ?? null,
            address: geo?.address ?? '',
            local_address: geo?.localAddress ?? '',
          });
          createdIds.push(created.id);
        }
      }
      onSaved(plan);
      onClose();
      // 찾지 못한 장소가 있으면 조용히 넘기지 않는다 — 지도·거리에서 빠진 이유를 알려 준다.
      if (located.unresolved.length > 0) {
        window.setTimeout(() => {
          toast.show(
            tr(
              `지도 위치를 찾지 못한 ${located.unresolved.length}곳은 좌표 없이 담았어요. 장소를 눌러 지도에서 위치를 지정할 수 있어요.`,
              `${located.unresolved.length} place${located.unresolved.length === 1 ? '' : 's'} had no map match and were saved without coordinates. Tap a place to set its pin.`,
            ),
            'default',
            { duration: 6000 },
          );
        }, 400);
      }
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
      setUndoState({ ids: createdIds, count: createdIds.length, planId: plan.id });
      undoTimer.current = window.setTimeout(() => {
        setUndoState(null);
        undoTimer.current = null;
      }, 5000);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('일정을 저장하지 못했어요.', "Couldn't save the plan."), 'error');
    } finally {
      setSaving(false);
      setLocating(false);
    }
  };

  const dayCount = result ? new Set(result.items.map((i) => i.day_index)).size : 0;

  return (
    <>
    <Sheet
      open={open}
      onClose={onClose}
      title={targetPlan ? tr('AI 10초 코스로 채우기', 'Fill with a 10-sec AI course') : tr('AI 10초 코스', 'AI course in 10 sec')}
      subtitle={
        targetPlan
          ? tr(
              `한 줄로 요청하면 “${targetPlan.title}”에 장소가 담겨요.`,
              `Describe the trip and places are added to “${targetPlan.title}”.`,
            )
          : tr('한 줄 요청이나 카톡 대화를 붙여넣으면 일정표가 완성돼요.', 'One line of request or a pasted chat becomes a full itinerary.')
      }
      footer={
        result ? (
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setResult(null)}>
              <RefreshCw size={15} /> {tr('다시 만들기', 'Start over')}
            </button>
            <button
              type="button"
              className="btn-primary flex-[1.4]"
              disabled={saving || selectedKeys.size === 0}
              onClick={save}
              data-testid="ai-apply"
            >
              {locating
                ? tr('지도 위치 찾는 중…', 'Finding map pins…')
                : saving
                  ? tr('저장 중…', 'Saving…')
                  : tr(`선택 ${selectedKeys.size}개 반영`, `Apply ${selectedKeys.size}`)}
            </button>
          </div>
        ) : (
          <button type="button" className="btn-primary" disabled={loading} onClick={run}>
            {loading ? tr('코스 생성 중…', 'Building the course…') : <><Wand2 size={17} /> {tr('AI 10초 코스 만들기', 'Make an AI course')}</>}
          </button>
        )
      }
    >
      {result ? (
        <div className="animate-fade-up space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F5F1FF] p-4">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-brand">
              <Sparkles size={13} /> {tr('AI가 만든 코스', 'Made by AI')}
              <span className="rounded bg-white/70 px-1 py-0.5 text-[9px] font-bold text-ink-mute">
                {result.source === 'gemini' ? 'Gemini' : tr('앱 내 생성기', 'Built-in generator')}
              </span>
            </div>
            <h3 className="mt-1.5 text-[18px] font-extrabold leading-snug text-ink">{result.title}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{result.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-ink-mute">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> {tr(
                  `${dayCount}일 · ${result.items.length}개 장소`,
                  `${dayCount} day${dayCount === 1 ? '' : 's'} · ${result.items.length} place${result.items.length === 1 ? '' : 's'}`,
                )}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} /> {result.destination}
              </span>
              <span>{tr('예상 비용', 'Estimated cost')} {won(totalCost)}</span>
            </div>
          </div>

          <div className="space-y-4">
            {grouped.map(([day, list]) => {
              const allSelected = list.length > 0 && list.every((_, idx) => selectedKeys.has(`${day}-${idx}`));
              return (
                <div key={day}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="rounded-lg bg-ink px-2 py-1 text-[11px] font-bold text-white">DAY {day}</span>
                    <span className="text-[12px] font-semibold text-ink-mute">{tr(`${list.length}개 일정`, `${list.length} stops`)}</span>
                    <button
                      type="button"
                      onClick={() => toggleDay(day, list.length)}
                      className="ml-auto text-[11px] font-bold text-brand"
                      data-testid={`ai-day-toggle-${day}`}
                    >
                      {allSelected ? tr('전체 해제', 'Deselect all') : tr('전체 선택', 'Select all')}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {list.map((item, idx) => {
                      const meta = CATEGORY_META[item.category];
                      const key = `${day}-${idx}`;
                      const checked = selectedKeys.has(key);
                      return (
                        <label
                          key={`${day}-${idx}-${item.title}`}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl p-2.5 ring-1 transition-colors ${
                            checked ? 'bg-white ring-[#EEF1F5]' : 'bg-[#F7F8FA] opacity-60 ring-[#F1F4F8]'
                          }`}
                          data-testid="ai-item-row"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(key)}
                            className="h-4 w-4 shrink-0 rounded border-[#D5DCE4] accent-[#3186FF]"
                            aria-label={item.title}
                          />
                          <span className="w-9 shrink-0 text-[11.5px] font-bold tabular-nums text-ink-mute">{item.time}</span>
                          <span className={`chip shrink-0 ${meta.badge}`}>
                            {meta.emoji} {categoryLabel(item.category)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-ink">{item.title}</p>
                            {item.memo && <p className="mt-0.5 truncate text-[11px] text-ink-mute">{item.memo}</p>}
                          </div>
                          {item.cost > 0 && (
                            <span className="shrink-0 text-[11.5px] font-semibold text-ink-soft">{wonCompact(item.cost)}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-center text-[10.5px] leading-relaxed text-ink-faint">
            {tr('실제 영업시간·가격은 방문 전에 확인해 주세요. 생성 후 언제든 수정할 수 있어요.', 'Check real opening hours and prices before you go. You can edit everything afterwards.')}
          </p>
        </div>
      ) : loading ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center py-8">
          <div className="relative flex h-16 w-16 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/15" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-float">
              <Sparkles size={26} />
            </span>
          </div>
          <p className="mt-5 text-[15px] font-bold text-ink">{tr(LOADING_STEPS[stepIndex].ko, LOADING_STEPS[stepIndex].en)}</p>
          <p className="mt-1 text-[12px] text-ink-mute">{tr('잠시만 기다려 주세요. 10초면 충분해요.', 'Just a moment — about 10 seconds.')}</p>
          <div className="mt-5 h-1.5 w-40 overflow-hidden rounded-full bg-[#EEF1F5]">
            <div
              className="h-full rounded-full bg-brand transition-all duration-500"
              style={{ width: `${((stepIndex + 1) / LOADING_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-1">
          <Segmented
            value={tab}
            onChange={(next) => setTab(next)}
            options={[
              { value: 'line' as const, label: tr('한 줄 요청', 'One line') },
              { value: 'chat' as const, label: tr('카톡·텍스트 붙여넣기', 'Paste a chat') },
            ]}
          />

          <div>
            <textarea
              className="input min-h-[124px] resize-none leading-relaxed"
              placeholder={
                tab === 'line'
                  ? tr('예) 오사카 2박 3일 먹방 여행, 유니버설은 둘째 날에', 'e.g. 3 days in Osaka, Universal on day 2')
                  : tr('카톡이나 메모에 적어 둔 일정을 그대로 붙여넣어 주세요.\n예) 1일차 10:00 공항 도착 …', 'Paste the itinerary you already wrote in a chat or note.\nDay 1 10:00 arrive at the airport …')
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1200}
            />
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10.5px] text-ink-faint">{`${text.length} / 1,200${tr('자', ' chars')}`}</span>
              {tab === 'chat' && (
                <button type="button" className="text-[11px] font-semibold text-brand" onClick={() => setText(tr(CHAT_SAMPLE.ko, CHAT_SAMPLE.en))}>
                  {tr('예시 붙여넣기', 'Paste an example')}
                </button>
              )}
            </div>
          </div>

          {tab === 'line' && (
            <div className="flex flex-wrap gap-1.5">
              {LINE_EXAMPLES.map((example) => (
                <button
                  key={example.ko}
                  type="button"
                  onClick={() => setText(tr(example.ko, example.en))}
                  className="rounded-full border border-[#E5E8EB] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-ink-soft active:bg-[#F7F8FA]"
                >
                  {tr(example.ko, example.en)}
                </button>
              ))}
            </div>
          )}

          {!targetPlan && (
            <>
          <div>
            <span className="label">{tr('일정 종류', 'Plan type')}</span>
            <Segmented
              size="sm"
              value={kind}
              onChange={(next) => setKind(next)}
              options={[
                { value: 'daily' as PlanKind, label: tr('일상 · 하루', 'Everyday') },
                { value: 'travel' as PlanKind, label: tr('여행', 'Travel') },
              ]}
            />
          </div>

          <div>
            <span className="label">{tr('일수', 'Days')}</span>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
                    days === d ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                  }`}
                >
                  {tr(`${d}일`, `${d} day${d > 1 ? 's' : ''}`)}
                </button>
              ))}
            </div>
          </div>
            </>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-[#F7F8FA] p-3 text-[11.5px] leading-relaxed text-ink-mute">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-brand" />
            <span>
              {dataMode === 'supabase' ? (
                tr(
                  'Gemini가 요청·취향·동선을 고려해 초안을 만들어요. 실제 영업시간·예약은 방문 전에 한 번 더 확인해 주세요. 네트워크나 AI 사용량 문제로 응답이 없으면 앱 내 생성기가 대신 만들어요.',
                  'Gemini drafts the course from your request, taste and route. Check real opening hours and bookings before you go. If the network or AI quota fails, the built-in generator takes over.',
                )
              ) : (
                tr(
                  '지금은 데모라 기기 안 규칙 기반 생성기로 코스를 만들어요. 조건·취향·실제 영업시간까지 반영하는 Gemini AI는 실서버 연결 후 동작합니다.',
                  'This demo builds the course with a rule-based generator on the device. Gemini, which considers your conditions, taste and real opening hours, runs once the live server is connected.',
                )
              )}
            </span>
          </div>
        </div>
      )}
    </Sheet>
    {undoState && (
      <div
        role="status"
        data-testid="ai-undo-bar"
        className="fixed bottom-5 left-1/2 z-[950] flex w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-[12.5px] text-white shadow-float"
      >
        <span className="truncate">{tr(`${undoState.count}개 항목을 담았어요.`, `Added ${undoState.count} items.`)}</span>
        <button
          type="button"
          onClick={() => void undo()}
          disabled={undoing}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11.5px] font-bold text-white disabled:opacity-50"
        >
          <Undo2 size={13} /> {tr('되돌리기', 'Undo')}
        </button>
      </div>
    )}
    </>
  );
}

function upcomingSaturday(): string {
  const today = todayISO();
  const d = new Date(`${today}T00:00:00`);
  const add = (6 - d.getDay() + 7) % 7;
  return addDays(today, add === 0 ? 7 : add);
}
