/**
 * v23.10 (0.8.10) 단위 테스트 — 이번 회차 축.
 *
 *   node_modules/.bin/esbuild scripts/v2310-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2310-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2310-unit.mjs qa-results/v2310-unit.json
 *
 *   F01 남은 EN 화면 7종 번역 누락 스캔(코드에 박힌 한글 리터럴)
 *   F02 화면 문구 자산(닫기 라벨·원화 표기·지도 앱 이름)
 *   F03 민감정보 마스킹 매트릭스(가려야 할 것/그대로 둬야 할 것)
 *   F04 공유 스냅샷 마스킹 회귀(제목·메모·체크리스트·길이·잘림)
 */
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: new MemoryStorage(),
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: loc,
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
  history: { pushState: () => undefined, replaceState: () => undefined },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
};
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR', onLine: true }, configurable: true });
} catch {
  /* 브라우저 흉내만 내면 되므로 실패해도 넘어간다 */
}
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  documentElement: { lang: 'ko' },
  title: '',
};

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { getLang, setLang, t } from '../src/lib/i18n';
import { mapAppText } from '../src/lib/mapLinks';
import { maskSecretText } from '../src/lib/scheduleSummary';
import { decodeShareSnapshot, encodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { won } from '../src/lib/format';
import type { Plan, PlanItem } from '../src/types';

const results: { id: string; chain: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(chain: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `W-${String(seq).padStart(3, '0')}`, chain, name, ok: Boolean(ok), detail: String(detail).slice(0, 500) });
  if (!ok) console.log(`FAIL W-${String(seq).padStart(3, '0')} · [${chain}] ${name} — ${String(detail).slice(0, 280)}`);
}
function eq(chain: string, name: string, actual: unknown, expected: unknown) {
  rec(chain, name, JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
}
const hangul = /[\u3131-\u318E\uAC00-\uD7A3]/;

/* ── F01 코드에 박힌 한글 리터럴 스캔 ─────────────────────────── */
/**
 * 화면 문구가 `tr('한국어', 'English')` 밖에 남아 있으면 EN 화면에 한글이 보인다.
 * 주석은 제외하고, 문자열 리터럴·JSX 텍스트에서 한글을 찾는다.
 * - `tr(` 바로 뒤 첫 인자이고 두 번째 인자에 한글이 없으면 번역된 것으로 본다.
 * - 언어별 문구 표(`{ ko: '...', en: '...' }`)는 ko/en 쌍이 함께 있으므로 통과시킨다.
 */
function stripComments(src: string): string {
  const noBlock = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  return noBlock
    .split('\n')
    .map((line) => (/^\s*(\/\/|\*)/.test(line) ? ' '.repeat(line.length) : line.replace(/\s\/\/\s.*$/, '')))
    .join('\n');
}

/**
 * `tr(` 호출의 인자 범위를 괄호 균형으로 찾는다 — 인자 안에 한글 리터럴과
 * 영문 리터럴이 함께 있으면 번역된 문구로 본다(삼항·템플릿 인자도 잡힌다).
 */
function trCallSpans(src: string): { start: number; end: number; body: string }[] {
  const spans: { start: number; end: number; body: string }[] = [];
  for (const match of src.matchAll(/(?<![A-Za-z_$.])tr\(/g)) {
    const open = (match.index ?? 0) + 2;
    let depth = 0;
    let quote: string | null = null;
    for (let i = open; i < src.length; i += 1) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') i += 1;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        continue;
      }
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) {
          spans.push({ start: open, end: i, body: src.slice(open, i) });
          break;
        }
      }
    }
  }
  return spans;
}
const hasEnglishLiteral = (body: string) => {
  for (const m of body.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    const text = m[1] ?? m[2] ?? m[3] ?? '';
    if (text.trim() && !hangul.test(text)) return true;
  }
  return false;
};

function scanHangulLiterals(file: string): string[] {
  const src = stripComments(readFileSync(path.join(process.cwd(), file), 'utf8'));
  const findings: string[] = [];
  const trSpans = trCallSpans(src);
  const lineOf = (idx: number) => src.slice(0, idx).split('\n').length;
  const literal = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m: RegExpExecArray | null;
  while ((m = literal.exec(src))) {
    const raw = m[1] ?? m[2] ?? m[3] ?? '';
    // 템플릿 안의 `${...}` 는 식(대개 tr(...))이므로 본문에서 떼고 본다.
    const body = m[3] !== undefined ? raw.replace(/\$\{[^}]*\}/g, ' ') : raw;
    if (!hangul.test(body)) continue;
    if (DATA_LITERALS.has(body.trim())) continue;
    const start = m.index;
    // tr( ... ) 안에 있으면서 그 호출에 영문 리터럴이 함께 있으면 번역된 문구다.
    let translated = trSpans.some((span) => start >= span.start && start <= span.end && hasEnglishLiteral(span.body));
    // `{ ko: '...', en: '...' }` 문구 표 — ko/en 두 벌이 함께 있다.
    if (!translated) {
      const window = src.slice(Math.max(0, start - 120), start + m[0].length + 240);
      if (/(^|[{,\s])ko:\s*['`"]/.test(window) && /en:\s*['`"]/.test(window)) translated = true;
    }
    // 저장값·분류값(데이터) — 번역 대상이 아니라 값으로만 쓰는 상수·속성·타입 유니온
    if (!translated) {
      const head = src.slice(Math.max(0, start - 40), start);
      const line = src.split('\n')[lineOf(start) - 1] ?? '';
      if (/(source|region|added_by|category|ko|en)\s*:/.test(head)) translated = true;
      // 데이터를 담는 대문자 상수(예: IMAGE_ONLY_CODE = '예약 캡처')
      if (/const\s+[A-Z][A-Z0-9_]*\s*=\s*$/.test(head)) translated = true;
      if (/\|/.test(line) && /:\s*'/.test(line)) translated = true;
    }
    // 직렬화·저장값(예: '예약 캡처')처럼 데이터로만 쓰는 상수는 DATA_ 주석으로 표시해 둔다.
    if (translated) continue;
    findings.push(`${file}:${lineOf(start)} ${src.split('\n')[lineOf(start) - 1].trim().slice(0, 110)}`);
  }
  // JSX 텍스트 노드
  const jsx = /(?<=>)([^<>{}]*[\u3131-\u318E\uAC00-\uD7A3][^<>{}]*)(?=<)/g;
  while ((m = jsx.exec(src))) {
    const body = (m[1] ?? '').trim();
    if (!body) continue;
    findings.push(`(jsx) ${file}:${lineOf(m.index)} ${src.split('\n')[lineOf(m.index) - 1].trim().slice(0, 110)}`);
  }
  return findings;
}

/** 번역 대상이 아니라 저장·분류 값으로만 쓰는 데이터 토큰(보관함 출처·지역 등). */
const DATA_LITERALS = new Set([
  '추천', '카카오', '지도 핀', '메모 핀', '장소 검색', '직접 던져두기', '링크 자동추출', '일정에서 퍼옴',
  '기타', '여행지', '보관함에 저장됨', '예약 캡처',
]);

const SCREEN_FILES = [
  'src/components/plan/VoucherSheet.tsx',
  'src/components/map/MapPickerSheet.tsx',
  'src/components/AiPlanModal.tsx',
  'src/components/plan/ReceiptScanSheet.tsx',
  'src/components/plan/BulkReorderSheet.tsx',
  'src/components/ProModal.tsx',
  'src/components/stash/StashAddSheet.tsx',
  'src/components/ui/Sheet.tsx',
  'src/components/plan/CurrencyConvertCard.tsx',
];

function f01() {
  for (const file of SCREEN_FILES) {
    const findings = scanHangulLiterals(file);
    rec('F01 번역 스캔', `${path.basename(file)} 한글 리터럴 없음`, findings.length === 0, findings.slice(0, 6).join(' || '));
  }
  const total = SCREEN_FILES.reduce((sum, file) => sum + scanHangulLiterals(file).length, 0);
  rec('F01 번역 스캔', '9개 파일 합계 0건', total === 0, `${total}건`);
}

/* ── F02 문구 자산 ─────────────────────────────────────────── */
function f02() {
  setLang('ko');
  eq('F02 문구', '닫기 라벨 KO', t('common.close'), '닫기');
  eq('F02 문구', '지도 앱 이름 KO', mapAppText('naver').label, '네이버지도');
  eq('F02 문구', '원화 표기 KO', won(96000), '96,000원');
  setLang('en');
  eq('F02 문구', '닫기 라벨 EN', t('common.close'), 'Close');
  eq('F02 문구', '지도 앱 이름 EN', mapAppText('kakao').label, 'Kakao Map');
  eq('F02 문구', '지도 앱 이름 EN(google)', mapAppText('google').label, 'Google Maps');
  eq('F02 문구', '원화 표기 EN', won(96000), '₩96,000');
  eq('F02 문구', '언어 상태 EN', getLang(), 'en');
  setLang('ko');
}

/* ── F03 마스킹 매트릭스 ────────────────────────────────────── */
function f03() {
  const shouldMask: [string, string, string][] = [
    ['숙소 비번', '숙소 비번 4829', '4829'],
    ['도어락', '도어락은 0421', '0421'],
    ['와이파이 영문', 'Wi-Fi pw: namba2026', 'namba2026'],
    ['PIN', 'PIN 8271', '8271'],
    ['예약번호', '예약번호 PNR1234', 'PNR1234'],
    ['예약코드 영문', 'booking code AB12CD', 'AB12CD'],
    ['confirmation #', 'confirmation # A1B2C3D', 'A1B2C3D'],
    ['계좌', '계좌 110-123-456789', '110-123-456789'],
    ['여권번호', '여권번호 M12345678', 'M12345678'],
    ['괄호 비번', '비밀번호: Abc(1234)', 'Abc(1234)'],
    ['도어락 별표', '도어락 4829*', '4829'],
    // v23.10: 라벨과 값 사이에 영문 약어가 끼어도 가린다(PWD 누락)
    ['PWD 단독', 'PWD 1234', '1234'],
    ['도어락 PWD', '도어락 PWD: #1234', '1234'],
    ['Room door code', 'Room 302 door code 7788', '7788'],
    ['한글 비번 + 조사', '현관 비번 12가3456!', '12가3456'],
  ];
  const shouldKeep: [string, string][] = [
    ['입장료·시간', '입장료 15000원 14시 집합'],
    ['호텔 방번호', '게스트하우스 Room 302'],
    ['지점명', '스타벅스 강남역 2호점'],
    ['인원·가격', '오후 3시 소고기 2인분 1인 45000원'],
    ['키·몸무게', '키 175cm 몸무게 70kg'],
    ['환전 금액', '환전 50만원 찾기'],
    ['항공편', 'KE723 09:00 인천 → 간사이 11:10'],
    ['날짜·장소', '2026.12.14(월) 10:00 도톤보리'],
    ['안내 문장', '숙소 비밀번호는 프론트에 적혀 있어요'],
    ['계좌이체', '계좌이체 50000원 했어요'],
  ];
  for (const [name, input, secret] of shouldMask) {
    const out = maskSecretText(input);
    rec('F03 마스킹', `${name}: 값이 가려짐`, !out.includes(secret) && out.includes('•••'), out);
  }
  for (const [name, input] of shouldKeep) {
    const out = maskSecretText(input);
    rec('F03 마스킹', `${name}: 원문 유지`, out === input, out);
  }
}

/* ── F04 공유 스냅샷 마스킹 회귀 ───────────────────────────── */
function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v2310',
    owner_id: 'owner',
    title: 'Osaka weekend',
    kind: 'travel',
    start_date: '2026-12-14',
    end_date: '2026-12-16',
    destination: 'Osaka',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v2310',
    is_public: true,
    travel_mode: true,
    currency: 'JPY',
    exchange_rate: 9.4,
    checklist: [],
    budget_krw: 0,
    flights: [],
    pinned_info: [],
    polls: [],
    photos: [],
    live_status: {},
    share_guests: [],
    split_settled: {},
    is_public_template: false,
    clones_count: 0,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  };
  return { ...base, ...patch } as Plan;
}
function itemFixture(patch: Partial<PlanItem> = {}): PlanItem {
  return {
    id: `it_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v2310',
    day_index: 1,
    sort_order: 1,
    time: '10:00',
    title: 'Dotonbori',
    category: 'etc',
    memo: '',
    address: '',
    cost: 0,
    is_custom_place: false,
    likes: 0,
    lat: null,
    lng: null,
    open_hours: '',
    closed_day: '',
    voucher: null,
    memo_pin: false,
    flight_id: null,
    flight_leg: null,
    ...patch,
  } as PlanItem;
}

async function f04() {
  const plan = planFixture({
    title: 'Osaka 비번 4829 weekend',
    memo: 'Hotel door code 4829 / Wi-Fi pw: namba2026 / PWD 9988',
    checklist: [
      { id: 'c1', text: 'Passport', done: false },
      { id: 'c2', text: '도어락 0421 확인', done: true },
    ],
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
    flights: [
      {
        id: 'f1',
        code: 'KE723',
        airline: 'Korean Air',
        leg: '출국편',
        dep_airport: 'ICN Incheon',
        dep_time: '09:00',
        arr_airport: 'KIX Kansai',
        arr_time: '11:10',
        duration: '',
        gate: '22',
        seat: '32A',
        baggage: '',
        ref: 'PNR1234',
      },
    ],
  });
  const items = [
    itemFixture({ id: 'i1', title: 'Dotonbori walk 👨‍👩‍👧‍👦', memo: 'Riverside photos · 예약번호 PNR1234' }),
    itemFixture({ id: 'i2', title: 'Kuromon market', memo: 'Try the tuna 2,000엔' }),
    itemFixture({ id: 'i3', title: '', memo: '빈 제목 대체 확인' }),
  ];
  const code = await encodeShareSnapshot(plan, items);
  rec('F04 스냅샷', '링크 한도 이내', code.length <= SHARE_URL_LIMIT, `${code.length} / ${SHARE_URL_LIMIT}`);
  const decoded = await decodeShareSnapshot(code, 'slug2310', 'en');
  const title = decoded?.plan.title ?? '';
  rec('F04 스냅샷', '제목의 비밀번호는 가림', !title.includes('4829') && title.includes('weekend'), title);
  const memo = decoded?.plan.memo ?? '';
  rec('F04 스냅샷', '일정 메모의 도어락·와이파이·PWD 모두 가림', !/4829|namba2026|9988/.test(memo) && memo.includes('•••'), memo);
  rec('F04 스냅샷', '일정 메모의 보통 글 유지', memo.includes('Hotel door code'), memo);
  const itemMemo = decoded?.items[0].memo ?? '';
  rec('F04 스냅샷', '장소 메모 예약번호 가림', !itemMemo.includes('PNR1234'), itemMemo);
  rec('F04 스냅샷', '장소 메모 보통 글 유지', itemMemo.includes('Riverside'), itemMemo);
  rec('F04 스냅샷', '장소 제목 이모지 유지', (decoded?.items[0].title ?? '').includes('👨‍👩‍👧‍👦'), decoded?.items[0].title ?? '');
  rec('F04 스냅샷', '가격 문구는 그대로', (decoded?.items[1].memo ?? '').includes('2,000엔'), decoded?.items[1].memo ?? '');
  eq(
    'F04 스냅샷',
    '체크리스트 가림·보존',
    decoded?.plan.checklist.map((c) => [c.text.includes('0421'), c.text.includes('•••'), c.done]),
    [[false, false, false], [false, true, true]],
  );
  eq('F04 스냅샷', '숙소 비밀번호(pinned) 미포함', decoded?.plan.pinned_info.length, 0);
  eq('F04 스냅샷', 'PNR 미포함', decoded?.plan.flights[0]?.ref, '');
  eq('F04 스냅샷', '빈 제목 EN 대체 문구', decoded?.items[2]?.title, 'Place');
  // 깨진 코드·구버전
  eq('F04 스냅샷', '깨진 코드는 null', await decodeShareSnapshot('1z!!!!'), null);
  // 마스킹이 길이를 늘리지 않는다(1800자 한도 여유)
  const many = Array.from({ length: 40 }, (_, i) => itemFixture({ id: `b${i}`, sort_order: i, title: `Stop ${i}`, memo: '도어락 0421 / 비번 4829' }));
  const longCode = await encodeShareSnapshot(planFixture({ memo: '도어락 0421 '.repeat(30) }), many);
  rec('F04 스냅샷', '마스킹 후에도 링크 한도 이내', longCode.length <= SHARE_URL_LIMIT, `${longCode.length}자`);
  const longDecoded = await decodeShareSnapshot(longCode, 'slug-long', 'en');
  rec('F04 스냅샷', '긴 링크도 정상 해독', (longDecoded?.items.length ?? 0) > 0, `items=${longDecoded?.items.length}, dropped=${longDecoded?.dropped ?? 0}`);
  rec('F04 스냅샷', '긴 링크에도 비밀번호 없음', !JSON.stringify(longDecoded).includes('0421'), '');
}

async function main() {
  f01();
  f02();
  f03();
  await f04();

  const out = {
    version: 'v23.10',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
      const rows = results.filter((r) => r.chain === chain);
      return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
    }),
    results,
  };
  const outPath = process.argv[2] ?? 'qa-results/v2310-unit.json';
  const { writeFileSync } = await import('node:fs');
  writeFileSync(outPath, JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  console.log(out.byChain.map((c) => `${c.chain} ${c.passed}/${c.total}`).join(' · '));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
