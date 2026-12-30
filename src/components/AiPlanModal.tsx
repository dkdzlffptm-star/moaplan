import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Loader2, MapPin, RefreshCw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { Segmented } from './ui/Controls';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { generatePlan } from '../services/aiService';
import { CATEGORY_META, type GeneratedPlan, type Plan, type PlanItem, type PlanKind } from '../types';
import { addDays, dayCount as daySpan, todayISO } from '../lib/date';
import { analyzeItemTitle, resolveItemPlaces } from '../lib/itemPlaceResolve';
import { addMinutes, won, wonCompact } from '../lib/format';
import { AI_FREE_TRIES, aiTriesUsed, recordAiTry } from '../lib/freeLimits';
import { usePro } from '../lib/pro';
import { ProModal } from './ProModal';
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
  existingItems = [],
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (plan: Plan) => void;
  /** 이미 있는(비어 있는) 일정을 채울 때 — 새 일정을 만들지 않고 이 일정에 장소만 담는다. */
  targetPlan?: Plan | null;
  /** 그 일정의 지금 항목 — 이미 있는 Day에 덮어쓰지 않고 '추가'만 한다는 것을 미리 보여 준다. */
  existingItems?: PlanItem[];
}) {
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  /** 무료 AI 코스 한도(계정당 2회) — 기기 기준으로 세고, 팀 패스면 세지 않는다. */
  const [userId, setUserId] = useState('');
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [aiUsed, setAiUsed] = useState(0);
  const targetDays = targetPlan ? daySpan(targetPlan.start_date, targetPlan.end_date) : 0;
  const [tab, setTab] = useState<'line' | 'chat'>('line');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<PlanKind>('travel');
  const [days, setDays] = useState(3);
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [result, setResult] = useState<GeneratedPlan | null>(null);
  const [saving, setSaving] = useState(false);
  /** 좌표·주소를 찾는 동안 — n/전체 진행률과 취소를 함께 보여 준다(v23.22 ①-1). */
  const [locating, setLocating] = useState(false);
  const [locateProgress, setLocateProgress] = useState<{ done: number; total: number } | null>(null);
  /** 취소 뒤에는 위치 찾기를 건너뛰고 그대로 담는다 */
  const [skipLocate, setSkipLocate] = useState(false);
  const locateAbort = useRef<AbortController | null>(null);
  /** 취소해도 이미 찾은 좌표는 버리지 않는다 — 다시 누를 때 그 좌표로 담는다. */
  const partialFound = useRef<{ found: Map<string, { lat: number; lng: number; address: string; localAddress: string }>; unresolved: string[]; timedOut: boolean } | null>(null);
  /** 이 일정에 담을 Day — '둘째 날'만 요청해도 3일치가 깔리지 않게(v23.22 ①-3). */
  const [dayTarget, setDayTarget] = useState(1);
  /** 요청 문장에서 읽은 Day — 결과를 그 Day로만 담을지 정한다 */
  const [dayHint, setDayHint] = useState<number | null>(null);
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
    setDayTarget(1);
    setDayHint(null);
    setResult(null);
    setLoading(false);
    setSaving(false);
    setLocating(false);
    setLocateProgress(null);
    setSkipLocate(false);
    locateAbort.current = null;
    setSelectedKeys(new Set());
  }, [open, targetPlan?.kind, targetDays]);

  useEffect(() => {
    if (!open) return;
    void db.getUser().then((me) => {
      const id = me?.id ?? 'anon';
      setUserId(id);
      setAiUsed(aiTriesUsed(id));
    }).catch(() => undefined);
  }, [open, pro]);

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

  /**
   * 실제로 담을 항목 — 이 일정을 채울 때(targetPlan)는 Day를 하나로 모은다(v23.22 ①-3).
   * '둘째 날'만 부탁했는데 모델이 3일치를 돌려줘도, 그 Day 블록만 골라 지정한 Day에 넣는다.
   * 기존 항목은 건드리지 않는다(지우는 경로 자체가 없다).
   */
  const itemsForApply = useMemo<GeneratedPlan['items']>(() => {
    if (!result) return [];
    if (!targetPlan) return result.items;
    if (dayHint && result.items.some((row) => row.day_index === dayHint)) {
      return result.items
        .filter((row) => row.day_index === dayHint)
        .map((row) => ({ ...row, day_index: dayTarget }));
    }
    const distinct = new Set(result.items.map((row) => row.day_index));
    if (distinct.size <= 1) return result.items.map((row) => ({ ...row, day_index: dayTarget }));
    return result.items;
  }, [result, targetPlan, dayHint, dayTarget]);

  const grouped = useMemo(() => {
    if (!result) return [];
    const map = new Map<number, GeneratedPlan['items']>();
    itemsForApply.forEach((item) => {
      const list = map.get(item.day_index) ?? [];
      list.push(item);
      map.set(item.day_index, list);
    });
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [result, itemsForApply]);

  /** 그 Day에 이미 있던 항목 — 덮어쓰지 않고 더한다는 사실을 미리 보여 준다. */
  const existingInDay = useMemo(
    () => (targetPlan ? existingItems.filter((row) => row.day_index === dayTarget) : []),
    [targetPlan, existingItems, dayTarget],
  );

  /** 행위·일반명사라 지도 핀을 찍지 않는 항목 — 담기 전에 알려 준다. */
  const unpinnable = useMemo(
    () => grouped.flatMap(([, list]) => list.map((item) => item.title)).filter((title) => !analyzeItemTitle(title).pinAllowed),
    [grouped],
  );

  /** 이미 그 Day에 있는 시간과 겹치는 새 항목 수 — 저장할 때 5분씩 밀어 넣는다. */
  const collisionCount = useMemo(() => {
    if (!targetPlan) return 0;
    const taken = new Set(existingInDay.map((row) => (row.time ?? '').trim()).filter(Boolean));
    return grouped
      .flatMap(([day, list]) => list.filter((_, idx) => selectedKeys.has(`${day}-${idx}`)))
      .filter((item) => item.time && taken.has(item.time)).length;
  }, [targetPlan, existingInDay, grouped, selectedKeys]);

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
      toast.show(tr('방금 담은 장소를 되돌렸어요.', 'Reverted the places just added.'), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('되돌리지 못했어요.', "Couldn't undo."), 'error');
    } finally {
      setUndoing(false);
    }
  };

  const aiLimitReached = !pro && aiUsed >= AI_FREE_TRIES;

  const run = async () => {
    if (aiLimitReached) {
      setPaywallOpen(true);
      return;
    }
    const input = text.trim();
    if (input.length < 4) {
      toast.show(tr('하고 싶은 일정을 조금 더 자세히 적어 주세요.', 'Describe the plan a little more.'), 'error');
      return;
    }
    setLoading(true);
    setResult(null);
    // 한 줄 요청에 '둘째 날' 같은 말이 있으면 그 Day에만 담는다(카톡 붙여넣기는 글 자체가 일정이다).
    const hint = tab === 'line' ? parseDayHint(input) : null;
    setDayHint(hint && targetPlan && hint <= Math.max(1, targetDays) ? hint : null);
    if (hint && targetPlan) {
      const maxDay = Math.max(1, targetDays);
      setDayTarget(Math.min(maxDay, Math.max(1, hint)));
    }
    try {
      const generated = await generatePlan({ mode: tab, text: input, kind, days });
      if (!pro) setAiUsed(recordAiTry(userId));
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
      // ①-1: 이름만 있던 AI 코스 장소에 실제 좌표·주소를 붙인다.
      // 찾는 동안 'n/전체 위치 찾는 중'과 [취소]를 보여 주고, 장소당 7초·전체 14초로 끊는다.
      const selectedItems = grouped.flatMap(([day, list]) =>
        list.filter((_, idx) => selectedKeys.has(`${day}-${idx}`)),
      );
      let located: { found: Map<string, { lat: number; lng: number; address: string; localAddress: string }>; unresolved: string[]; timedOut: boolean } = {
        found: new Map(),
        unresolved: selectedItems.map((item) => item.title),
        timedOut: false,
      };
      if (skipLocate && partialFound.current) {
        located = partialFound.current;
      } else if (!skipLocate) {
        const controller = new AbortController();
        locateAbort.current = controller;
        setLocating(true);
        setLocateProgress({ done: 0, total: new Set(selectedItems.map((item) => item.title.trim())).size });
        // 취소는 '즉시' — 진행 중인 조회가 늦게 끝나도 화면이 기다리지 않는다.
        const canceledPromise = new Promise<null>((resolve) => {
          controller.signal.addEventListener('abort', () => resolve(null), { once: true });
        });
        const locatePromise = resolveItemPlaces(
          selectedItems.map((item) => item.title),
          {
            plan: targetPlan ?? { destination: result.destination },
            destination: result.destination,
          },
          {
            concurrency: 6,
            budgetMs: 14000,
            itemTimeoutMs: 7000,
            signal: controller.signal,
            onProgress: (done, total) => setLocateProgress({ done, total }),
          },
        ).catch(() => ({
          found: new Map(),
          unresolved: selectedItems.map((item) => item.title),
          timedOut: false,
        }));
        const settled = await Promise.race([locatePromise, canceledPromise]);
        // 취소했어도 조회는 계속 진행된다 — 끝나면 결과를 들고 있다가 다음 반영에 쓴다.
        void locatePromise.then((res) => {
          if (res.found.size > 0) partialFound.current = res;
        }).catch(() => undefined);
        setLocating(false);
        setLocateProgress(null);
        locateAbort.current = null;
        if (settled) located = settled;
        // 취소했으면 아무것도 담지 않고 미리보기로 돌아간다 — 다시 누르면 좌표 없이 그대로 담는다.
        if (controller.signal.aborted) {
          setSkipLocate(true);
          toast.show(
            tr('위치 찾기를 멈췄어요. 다시 누르면 지금까지 찾은 위치로 담아요.', 'Stopped finding pins. Press again to apply with whatever pins were found.'),
            'default',
            { duration: 5000 },
          );
          return;
        }
      }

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
      // 이미 각 Day에 있는 시간 — 새 항목이 같은 시간에 겹치면 5분씩 뒤로 밀어 순서가 엉키지 않게 한다.
      // 여러 Day가 섞여 담기는 경우(빈 일정 채우기)도 있어 Day별로 따로 센다(교차검증 지적).
      const takenByDay = new Map<number, Set<string>>();
      if (targetPlan) {
        for (const row of existingItems) {
          const key = row.day_index;
          const set = takenByDay.get(key) ?? new Set<string>();
          if ((row.time ?? '').trim()) set.add(row.time.trim());
          takenByDay.set(key, set);
        }
      }
      // 고른 항목만 담는다(체크 해제한 장소는 건너뛴다).
      for (const [day, list] of grouped) {
        for (let idx = 0; idx < list.length; idx += 1) {
          if (!selectedKeys.has(`${day}-${idx}`)) continue;
          const item = list[idx];
          const geo = located.found.get(item.title.trim());
          const itemDay = targetPlan ? Math.min(Math.max(1, item.day_index), dayLimit) : item.day_index;
          const takenTimes = takenByDay.get(itemDay) ?? new Set<string>();
          let time = item.time;
          if (targetPlan && time && takenTimes.has(time)) {
            for (let step = 1; step <= 6; step += 1) {
              const shifted = addMinutes(time, 5 * step);
              if (shifted <= time) break;
              if (!takenTimes.has(shifted)) {
                time = shifted;
                break;
              }
            }
          }
          if (time) takenTimes.add(time);
          takenByDay.set(itemDay, takenTimes);
          const created = await db.addItem(plan.id, {
            day_index: targetPlan ? Math.min(Math.max(1, item.day_index), dayLimit) : item.day_index,
            time,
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
              `지도 위치를 찾지 못한 ${located.unresolved.length}곳은 좌표 없이 담았어요. 장소를 눌러 '지도에서 위치 고르기'로 지정할 수 있어요.`,
              `${located.unresolved.length} place${located.unresolved.length === 1 ? '' : 's'} had no map match and were saved without coordinates. Tap a place and use 'Pick on the map'.`,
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
          locating ? (
            /* 위치 찾는 중 — 멈춘 것처럼 보이지 않게 n/전체와 취소를 함께 보여 준다(v23.22 ①-1). */
            <div className="space-y-2" data-testid="ai-locating">
              <div className="flex items-center justify-between text-[11.5px] font-bold text-brand">
                <span className="inline-flex items-center gap-1">
                  <Loader2 size={13} className="animate-spin motion-reduce:animate-none" />
                  {tr(
                    `${locateProgress?.done ?? 0}/${locateProgress?.total ?? 0} 위치 찾는 중…`,
                    `Finding pins ${locateProgress?.done ?? 0}/${locateProgress?.total ?? 0}…`,
                  )}
                </span>
                <span className="font-semibold text-ink-faint">{tr('최대 14초', 'up to 14s')}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      ((locateProgress?.done ?? 0) / Math.max(1, locateProgress?.total ?? 1)) * 100,
                    )}%`,
                  }}
                />
              </div>
              <button
                type="button"
                className="btn-ghost w-full"
                onClick={() => locateAbort.current?.abort()}
                data-testid="ai-locate-cancel"
              >
                {tr('위치 찾기 취소', 'Stop finding pins')}
              </button>
            </div>
          ) : (
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setResult(null)}>
              <RefreshCw size={15} /> {tr('다시 만들기', 'Start over')}
            </button>
            <button
              type="button"
              className="btn-primary flex-[1.4]"
              disabled={saving || selectedKeys.size === 0}
              onClick={() => void save()}
              data-testid="ai-apply"
            >
              {saving
                ? tr('저장 중…', 'Saving…')
                : skipLocate
                  ? tr(`선택 ${selectedKeys.size}개 그대로 반영`, `Apply ${selectedKeys.size} as is`)
                  : tr(`선택 ${selectedKeys.size}개 반영`, `Apply ${selectedKeys.size}`)}
            </button>
          </div>
          )
        ) : (
          <>
          <button type="button" className="btn-primary" disabled={loading} onClick={run} data-testid="ai-run">
            {loading ? tr('코스 생성 중…', 'Building the course…') : <><Wand2 size={17} /> {tr('AI 10초 코스 만들기', 'Make an AI course')}</>}
          </button>
          {!pro && (
            <p className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold text-ink-mute" data-testid="ai-free-limit">
              <span>
                {tr(
                  // 기기 기준으로 센다(베타) — 다른 폰에서는 따로 센다.
                  // v23.65 ④ — 3자 평가: "한도가 있다는 말은 많은데 남은 횟수가 안 보인다".
                  // 사용한 횟수 옆에 **남은 횟수**를 같은 자리에서 말한다(계산은 aiTriesLeft 하나로).
                  `무료 AI 코스 ${Math.min(aiUsed, AI_FREE_TRIES)}/${AI_FREE_TRIES}회 사용 · 남은 ${Math.max(0, AI_FREE_TRIES - aiUsed)}회 · 이 기기 기준 · 팀 패스는 무제한`,
                  `Free AI courses ${Math.min(aiUsed, AI_FREE_TRIES)}/${AI_FREE_TRIES} used · ${Math.max(0, AI_FREE_TRIES - aiUsed)} left · on this device · unlimited with Team Pass`,
                )}
              </span>
              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className="shrink-0 rounded-lg bg-[#FFF3D6] px-2 py-1 text-[10.5px] font-bold text-[#8A5A12]"
                data-testid="ai-limit-paywall"
              >
                {tr('팀 패스 보기', 'Team Pass')}
              </button>
            </p>
          )}
          {/*
           * v23.66 ③ — **차감 시점**을 한 줄로 적는다(3자 지적: "언제 줄어드는지 모른다").
           * 실제 코드와 같은 사실만 적는다: `recordAiTry` 는 `generatePlan` 이 끝난 뒤(위 `run`)
           * 한 번 호출되므로, 결과를 담지 않아도 1회가 줄어든다(실패·앱 내 생성기 대체도 차감).
           */}
          {!pro && (
            <p className="mt-1 text-[10px] leading-snug text-ink-faint" data-testid="ai-free-limit-when">
              {tr(
                '차감 시점: 코스를 만들면 1회(담지 않아도) · 다시 만들면 또 1회',
                'Counts once per built course, even if you do not add it — rebuilding counts again',
              )}
            </p>
          )}
          {/*
           * v23.119 ⑤ — 무료 AI 코스가 1회 남았을 때 미리 알린다(한도 임박 경고·백업 권유).
           * 한도에 닿은 뒤(ai-limit-reached)에야 알리던 것을 한 번 남은 시점으로 앞당겼다. 숫자는 AI_FREE_TRIES(2).
           */}
          {!pro && !aiLimitReached && AI_FREE_TRIES - aiUsed === 1 && (
            <p
              className="mt-1.5 rounded-xl bg-[#FFF9EC] px-3 py-1.5 text-[12px] font-semibold leading-snug text-[#7A5A12]"
              data-testid="ai-limit-soon"
              role="status"
            >
              {tr(
                '무료 AI 코스가 1회 남았어요 — 다음 한 번으로 이 기기의 무료 코스가 끝나요. 만든 일정은 마이 › 백업 파일로 받아 둘 수 있어요.',
                'One free AI course left — the next one uses up the free courses on this device. Save a backup file from My to keep what you make.',
              )}
            </p>
          )}
          {aiLimitReached && (
            <p className="mt-1.5 rounded-xl bg-[#FFF9EC] px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#7A5A12]" data-testid="ai-limit-reached">
              {tr(
                '무료 AI 코스 2회를 다 썼어요. 팀 패스를 켜면 이 일정에서 횟수 제한 없이 다시 짤 수 있어요.',
                'You used both free AI courses. With Team Pass you can rebuild this plan as often as you like.',
              )}
              {/* v23.122 ⑤ — 영수증 한도 도달(receipt-limit-beta)에는 있는 '베타 · 실결제 없음 · 30일 체험' 줄이 AI 쪽에만 없었다. 같은 모양·문구로 병기한다. */}
              <span
                className="mt-1 block rounded-lg bg-white/70 px-2 py-[3px] text-[12px] font-bold text-[#6B4A08]"
                data-testid="ai-limit-beta"
              >
                {tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')}
              </span>
            </p>
          )}
          </>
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

          {/* 담을 Day — 이미 항목이 있는 Day에 3일치를 다시 깔지 않게(v23.22 ①-3) */}
          {targetPlan && (
            <div className="rounded-2xl border border-[#E9EDF2] bg-white p-3" data-testid="ai-day-target">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[12px] font-bold text-ink">{tr('담을 Day', 'Day to fill')}</p>
                {dayHint && (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand">
                    {tr(`요청에서 읽음: ${dayHint}일차`, `From your request: day ${dayHint}`)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {Array.from({ length: Math.max(1, targetDays) }, (_, idx) => idx + 1).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDayTarget(d)}
                    aria-pressed={dayTarget === d}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold ${
                      dayTarget === d ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                    data-testid={`ai-day-target-${d}`}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute" data-testid="ai-existing-note">
                {existingInDay.length > 0
                  ? tr(
                      `이 Day에 이미 ${existingInDay.length}곳이 있어요 — 기존 장소는 그대로 두고 새 장소만 더해요.`,
                      `Day ${dayTarget} already has ${existingInDay.length} stops — nothing is removed, the new ones are added.`,
                    )
                  : tr('이 Day는 비어 있어요.', 'This day is empty.')}
                {collisionCount > 0 &&
                  tr(
                    ` · 시간이 겹치는 ${collisionCount}건은 5분씩 뒤로 밀어 담아요.`,
                    ` · ${collisionCount} time clash${collisionCount === 1 ? '' : 'es'} get pushed 5 minutes later.`,
                  )}
              </p>
            </div>
          )}

          {/* 핀을 찍지 않는 항목을 담기 전에 미리 알린다 — 행위·일반명사(v23.22 ①-2) */}
          {unpinnable.length > 0 && (
            <p
              className="rounded-xl bg-[#FFF8EC] px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#8A5A12]"
              data-testid="ai-unpinnable-note"
            >
              {tr(
                `‘${unpinnable.slice(0, 2).join('’, ‘')}’${unpinnable.length > 2 ? ` 등 ${unpinnable.length}곳` : ''}은 이동·행위라 지도 핀 없이 담아요(동선·거리에서 빠짐).`,
                `“${unpinnable.slice(0, 2).join('”, “')}”${unpinnable.length > 2 ? ` and ${unpinnable.length - 2} more` : ''} are activities, so they are kept without a map pin (left out of routes and distances).`,
              )}
            </p>
          )}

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
                      className="ml-auto -my-1 inline-flex min-h-[28px] items-center px-2 text-[11px] font-bold text-brand"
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
      /* 하단 탭바(700) 위·시트(900) 아래 — 일정 화면에서는 탭을 가리지 않고,
         시트를 열면 시트가 이 바를 덮어 저장 버튼을 가리지 않는다(v23.36). */
      <div
        role="status"
        data-testid="ai-undo-bar"
        className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] left-1/2 z-[890] flex w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-[12.5px] text-white shadow-float"
      >
        <span className="truncate">{tr(`${undoState.count}개 항목을 담았어요.`, `Added ${undoState.count} items.`)}</span>
        <button
          type="button"
          onClick={() => void undo()}
          disabled={undoing}
          className="pointer-events-auto inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
        >
          <Undo2 size={13} /> {tr('되돌리기', 'Undo')}
        </button>
      </div>
    )}
    <ProModal
      open={paywallOpen}
      onClose={() => setPaywallOpen(false)}
      headline={tr('이 일정에서 AI 코스를 횟수 제한 없이', 'AI courses without a cap on this plan')}
    />
    </>
  );
}

function upcomingSaturday(): string {
  const today = todayISO();
  const d = new Date(`${today}T00:00:00`);
  const add = (6 - d.getDay() + 7) % 7;
  return addDays(today, add === 0 ? 7 : add);
}

/**
 * '둘째 날'·'2일차'·'Day 2'에서 Day 번호를 읽는다(v23.22 ①-3).
 * 카톡 붙여넣기(chat)는 글 안의 '1일차/2일차'가 일정 자체라 읽지 않는다 — 한 줄 요청에서만 쓴다.
 */
export function parseDayHint(text: string): number | null {
  const t = (text ?? '').toLowerCase();
  if (!t) return null;
  const ordinal: Record<string, number> = { 첫: 1, 첫째: 1, 둘: 2, 둘째: 2, 셋: 3, 셋째: 3, 넷: 4, 넷째: 4, 다섯: 5, 다섯째: 5, 여섯: 6, 여섯째: 6 };
  const ko = t.match(/(첫|둘|셋|넷|다섯|여섯)(째|번째)\s*날?/);
  if (ko) return ordinal[ko[1]] ?? null;
  const ilcha = t.match(/(\d{1,2})\s*일\s*(차|째)/);
  if (ilcha) return Math.min(14, Math.max(1, Number(ilcha[1])));
  const day = t.match(/day\s*(\d{1,2})/);
  if (day) return Math.min(14, Math.max(1, Number(day[1])));
  const nth = t.match(/(\d{1,2})(st|nd|rd|th)\s*day/);
  if (nth) return Math.min(14, Math.max(1, Number(nth[1])));
  return null;
}
