/**
 * 가족 단톡방용 '일정 요약 텍스트'.
 *
 * 공유 시트에서 한 번 눌러 클립보드에 담고, 카톡 단톡방에 그대로 붙여넣을 수 있게
 * 날짜(Day)·시간 순서로 장소를 정리한 읽기 좋은 글을 만든다.
 *
 * 보안 원칙(v23.0):
 * - 항공편 예약번호(PNR)·좌석, 바우처 코드, 숙소 비밀번호·와이파이 같은 공용 민감정보는
 *   **만들지 않는 값**이다(구조에서 아예 읽지 않는다). 메모에 우연히 같은 값이 적혀 있으면
 *   마지막에 지운다.
 * - 지출·정산·투표·좋아요 같은 내부 값도 싣지 않는다.
 */
import type { ChecklistEntry, FlightCard, Plan, PlanItem } from '../types';
import { sortPlanItems } from './itemOrder';

export type SummaryLang = 'ko' | 'en';

export interface ScheduleSummaryInput {
  plan: Pick<Plan, 'title' | 'start_date' | 'end_date' | 'destination' | 'flights' | 'pinned_info' | 'checklist'>;
  /** 일정의 모든 Day 항목 (Day 하나만 넘기면 그 날 것만 나온다) */
  items: PlanItem[];
  lang?: SummaryLang;
  /** 공유 링크가 켜져 있을 때만 넘긴다 */
  shareUrl?: string;
  /** Day 하나에 넣는 최대 장소 수 (넘으면 '외 N곳'으로 줄인다) */
  maxPerDay?: number;
  /** 메모 한 줄 최대 길이 */
  memoLimit?: number;
}

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 숙소 비밀번호·와이파이처럼 단톡방에 남으면 안 되는 항목인지 (라벨 기준) */
const SENSITIVE_LABEL = /(비번|비밀번호|암호|password|passcode|pin\b|code|와이파이|wifi|wi-fi|key\b)/i;

/** 마스킹 표기 — 길이를 알려 주지 않는다. */
export const SECRET_MASK = '•••';

/**
 * 라벨 뒤에 붙은 비밀번호·PIN 값을 가린다.
 *
 * `숙소 비번 4829`, `비밀번호: 1234*`, `도어락은 0421`, `Wi-Fi pw: namba2026`,
 * `PIN 8271`, `booking code AB12CD`, `계좌 110-123-456789`, `예약번호 PNR1234`
 * 처럼 라벨·조사·구분자가 제각각이어도 값만 지운다.
 * 라벨 자체는 남겨, 읽는 사람이 '무엇이 가려졌는지' 알 수 있게 한다.
 */
/**
 * 값은 **숫자를 하나라도 품은 토큰**만 가린다.
 * 그래서 '비밀번호는 프론트에 적혀 있어요' 같은 안내 문장은 건드리지 않고,
 * '12가3456'·'namba2026'·'4829*' 같은 실제 비밀번호만 지운다.
 */
// 비밀번호에는 괄호·마침표·물음표·대괄호·전각 기호도 흔히 들어간다.
// 예전에는 이 글자에서 값 자르기가 멈춰 'Abc(1234)'·'p@ss.word~1'·'[4829]' 가 그대로 남았다(v23.7).
const SECRET_VALUE =
  // 값은 '공백·쉼표 전까지의 한 토큰'으로 본다 — 괄호·마침표·대괄호·전각 기호가 들어간
  // 비밀번호(Abc(1234), p@ss.word~1, [4829])도 숫자가 하나 있으면 가린다(v23.7).
  '((?=[^\\s,;]*\\d)[^\\s,;]{2,})';

const SECRET_PATTERNS: RegExp[] = [
  // 한국어·영문 라벨 + 조사·연결어(은/는/이/가/값/번호/pw/is) + 구분자 + 값
  new RegExp(
    '((?:숙소\\s*)?비번|비밀번호|암호|패스워드|도어락|출입\\s*코드|현관\\s*비번|와이파이|게이트\\s*비번' +
      '|password|passcode|pass\\s*code|pincode|pin(?:\\s*(?:code|no\\.?|number))?|pwd|pw|wifi|wi-?fi|door\\s*(?:code|pw)' +
      // v23.9: 계좌·예약번호·여권번호도 링크를 받은 사람에게 그대로 남으면 안 되는 값이다.
      '|(?:입금\\s*)?계좌(?:\\s*번호)?|account(?:\\s*(?:number|no\\.?|num))?|acct\\.?|bank\\s*account' +
      '|예약\\s*(?:번호|코드)|booking\\s*(?:code|ref(?:erence)?|number|no\\.?)|confirmation\\s*(?:number|no\\.?|code|#)?|pnr' +
      '|여권\\s*(?:번호)?|passport(?:\\s*(?:number|no\\.?))?)' +
      '\\s*(?:은|는|이|가|값|번호|비번|비밀번호|pw|pwd|password|pass|was|is)?\\s*[:：=#]?\\s*' +
      SECRET_VALUE,
    'gi',
  ),
];

/** 민감 라벨이 없어도 비밀번호 모양인 값(도어락 '4829*')은 가린다. */
const DOOR_CODE = /\b\d{4,8}\*/g;

/**
 * 요약문에서 비밀번호·PIN 패턴을 지운다.
 * 라벨은 남기고 값만 `•••` 로 바꿔, 단톡방에 붙여도 비밀번호가 남지 않게 한다.
 */
export function maskSecretText(text: string): string {
  let out = String(text ?? '');
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match, label: string) => `${label} ${SECRET_MASK}`);
  }
  out = out.replace(DOOR_CODE, SECRET_MASK);
  return out;
}

function parseISO(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** '12.05(토)' · 'Dec 5 (Sat)' */
export function summaryDate(iso: string, lang: SummaryLang = 'ko'): string {
  const d = parseISO(iso);
  if (!d) return iso ?? '';
  const week = lang === 'en' ? WEEKDAYS_EN[d.getDay()] : WEEKDAYS_KO[d.getDay()];
  return lang === 'en'
    ? `${MONTHS_EN[d.getMonth()]} ${d.getDate()} (${week})`
    : `${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${week})`;
}

/** '2026.12.05(토)' · 'Dec 5, 2026 (Sat)' */
export function summaryFullDate(iso: string, lang: SummaryLang = 'ko'): string {
  const d = parseISO(iso);
  if (!d) return iso ?? '';
  const week = lang === 'en' ? WEEKDAYS_EN[d.getDay()] : WEEKDAYS_KO[d.getDay()];
  return lang === 'en'
    ? `${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} (${week})`
    : `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${week})`;
}

/** 1 이상의 여행 일수 */
export function summaryDayCount(start: string, end: string): number {
  const a = parseISO(start);
  const b = parseISO(end);
  if (!a || !b) return 1;
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86400000) + 1);
}

function nightsLabel(start: string, end: string, lang: SummaryLang): string {
  const days = summaryDayCount(start, end);
  const nights = days - 1;
  if (nights <= 0) return lang === 'en' ? 'Day trip' : '당일';
  return lang === 'en' ? `${nights} night${nights > 1 ? 's' : ''}, ${days} days` : `${nights}박 ${days}일`;
}

/** 공항 표기에서 IATA 코드만 떼어 낸다. 'ICN 인천 T2' → '인천 T2' */
function airportName(value: string): string {
  return (value ?? '').replace(/^\s*[A-Z]{3}\b[\s·-]*/, '').trim() || (value ?? '');
}

const graphemeSegmenter: { segment: (text: string) => Iterable<{ segment: string }> } | null = (() => {
  try {
    const Segmenter = (Intl as unknown as { Segmenter?: new (locale: string, options: { granularity: string }) => { segment: (text: string) => Iterable<{ segment: string }> } }).Segmenter;
    return Segmenter ? new Segmenter('ko', { granularity: 'grapheme' }) : null;
  } catch {
    return null;
  }
})();

/**
 * 글자 단위(이모지·가족 이모지·결합 문자)를 자르지 않고 limit 글자까지만 남긴다.
 * `slice` 는 UTF-16 코드 단위로 잘라 '😀' 반쪽(\uD83D)만 남기는 일이 있었다(v23.7).
 */
export function clipText(text: string, limit: number): string {
  const value = String(text ?? '');
  const units = graphemeSegmenter ? [...graphemeSegmenter.segment(value)].map((row) => row.segment) : [...value];
  if (units.length <= limit) return value;
  return `${units.slice(0, Math.max(1, limit - 1)).join('').trimEnd()}…`;
}

function oneLine(text: string, limit: number): string {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  if ([...flat].length <= limit) return flat;
  return clipText(flat, limit);
}

function flightLine(flight: FlightCard, lang: SummaryLang): string {
  const leg = lang === 'en' ? ({ 출국편: 'Outbound', 귀국편: 'Return', 경유편: 'Transit' } as const)[flight.leg] ?? flight.leg : flight.leg;
  const dep = airportName(flight.dep_airport);
  const arr = airportName(flight.arr_airport);
  const arrow = '→';
  const code = [flight.code, flight.airline].filter(Boolean).join(' ');
  return `· ${leg} ${code} ${dep} ${flight.dep_time} ${arrow} ${arr} ${flight.arr_time}`.replace(/\s+/g, ' ').trim();
}

/** 민감 라벨의 값들 — 메모에 같은 값이 적혀 있으면 마지막에 지운다. */
function sensitiveValues(pinned: Plan['pinned_info'] | undefined): string[] {
  return (pinned ?? [])
    .filter((entry) => entry && SENSITIVE_LABEL.test(entry.label ?? ''))
    .map((entry) => String(entry.value ?? '').trim())
    .filter((value) => value.length >= 2 && value.length <= 40);
}

function scrub(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret) continue;
    out = out.split(secret).join(SECRET_MASK);
  }
  return maskSecretText(out);
}

/**
 * 카톡에 붙여넣을 일정 요약을 만든다.
 * 항공편 → 날짜별 장소(시간순) → 준비물 → 공유 링크 순서.
 */
export function buildScheduleSummary({
  plan,
  items,
  lang = 'ko',
  shareUrl,
  maxPerDay = 20,
  memoLimit = 40,
}: ScheduleSummaryInput): string {
  const lines: string[] = [];
  const days = summaryDayCount(plan.start_date, plan.end_date);
  const placeItems = sortPlanItems(items.filter((item) => !item.flight_id));
  // 기간이 줄어 보이지 않는 Day 의 장소 — 빠졌다는 사실을 숨기지 않고 한 줄로 알린다(v23.8).
  const outOfRange = placeItems.filter((item) => item.day_index < 1 || item.day_index > days);

  const headerBits: string[] = [];
  headerBits.push(
    days > 1
      ? `${summaryFullDate(plan.start_date, lang)} ~ ${summaryFullDate(plan.end_date, lang)}`
      : summaryFullDate(plan.start_date, lang),
  );
  headerBits.push(nightsLabel(plan.start_date, plan.end_date, lang));
  if (plan.destination?.trim()) headerBits.push(plan.destination.trim());

  lines.push(`📋 ${oneLine(plan.title || (lang === 'en' ? 'Trip plan' : '일정'), 80) || (lang === 'en' ? 'Trip plan' : '일정')}`);
  lines.push(headerBits.join(' · '));

  const flights = (plan.flights ?? []).filter((flight) => flight && (flight.code || flight.dep_time));
  if (flights.length > 0) {
    lines.push('');
    lines.push(lang === 'en' ? '✈️ Flights' : '✈️ 항공편');
    flights.forEach((flight) => lines.push(flightLine(flight, lang)));
  }

  let emptyDays = 0;
  for (let day = 1; day <= days; day += 1) {
    const dayItems = placeItems.filter((item) => item.day_index === day);
    if (dayItems.length === 0) {
      emptyDays += 1;
      continue;
    }
    const iso = isoForDay(plan.start_date, day);
    lines.push('');
    lines.push(`Day ${day} · ${summaryDate(iso, lang)}`);
    dayItems.slice(0, maxPerDay).forEach((item) => {
      const time = (item.time ?? '').trim();
      const timeText = time || (lang === 'en' ? 'Time TBD' : '시간 미정');
      const note = item.memo_pin && !item.lat ? '📝 ' : '';
      const memo = item.memo ? ` — ${oneLine(item.memo, memoLimit)}` : '';
      lines.push(`· ${timeText} ${note}${oneLine(item.title || (lang === 'en' ? 'Place' : '장소'), 60)}${memo}`);
    });
    if (dayItems.length > maxPerDay) {
      lines.push(
        lang === 'en'
          ? `· …${dayItems.length - maxPerDay} more`
          : `· 외 ${dayItems.length - maxPerDay}곳`,
      );
    }
  }

  if (placeItems.length === 0 || emptyDays === days) {
    lines.push('');
    lines.push(lang === 'en' ? '· No places added yet.' : '· 아직 넣은 장소가 없어요.');
  }
  if (outOfRange.length > 0) {
    lines.push('');
    lines.push(
      lang === 'en'
        ? `· ${outOfRange.length} place(s) are outside these dates, so they are not included.`
        : `· 기간(${days}일) 밖 Day의 장소 ${outOfRange.length}곳은 담지 않았어요.`,
    );
  }

  const pending = pendingChecklist(plan.checklist ?? []);
  if (pending.length > 0) {
    lines.push('');
    lines.push(lang === 'en' ? '🎒 To pack' : '🎒 준비물');
    const shown = pending.slice(0, 8).map((entry) =>
      entry.assignee && !/^(공통|Common)$/.test(entry.assignee)
        ? `${entry.text}(${entry.assignee})`
        : entry.text,
    );
    lines.push(`· ${shown.join(' · ')}`);
    if (pending.length > shown.length) {
      lines.push(lang === 'en' ? `· …${pending.length - shown.length} more` : `· 외 ${pending.length - shown.length}개`);
    }
  } else if ((plan.checklist ?? []).length > 0) {
    lines.push('');
    lines.push(lang === 'en' ? '🎒 To pack: all ready' : '🎒 준비물: 모두 챙겼어요');
  }

  lines.push('');
  if (shareUrl) {
    lines.push(lang === 'en' ? `See the full plan: ${shareUrl}` : `일정 자세히 보기: ${shareUrl}`);
  }
  lines.push(lang === 'en' ? '📍 Made with MoaPlan.' : '📍 모아플랜에서 만든 일정이에요.');

  return scrub(lines.join('\n'), sensitiveValues(plan.pinned_info));
}

function isoForDay(start: string, day: number): string {
  const d = parseISO(start);
  if (!d) return start;
  d.setDate(d.getDate() + (Math.max(1, day) - 1));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function pendingChecklist(checklist: ChecklistEntry[]): ChecklistEntry[] {
  return checklist.filter((entry) => entry && !entry.done && String(entry.text ?? '').trim().length > 0);
}
