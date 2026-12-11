/**
 * v23.9 (0.8.9) 케이스별 집중 테스트 — 4축(다국어 EN·공유/프라이버시·오프라인·생활형).
 *
 *   node_modules/.bin/esbuild scripts/v239-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v239-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v239-unit.mjs qa-results/v239-unit.json
 *
 *   E01 i18n 사전·인라인 문구 정합성
 *   E02 EN 요약·스냅샷 문구
 *   S01 민감정보 마스킹 규칙
 *   S02 공유 스냅샷 프라이버시(메모·체크리스트·PNR)
 *   S03 링크 길이·경량화·잘림 안내
 *   S04 링크 견고성(변조·절단·버전)
 *   O01 오프라인 팩(문구·이스케이프·서명·개수)
 *   O02 서비스워커 캐시 버전
 *   L01 생활형 시나리오(1인 당일치기·8인 다통화·30일·수동 환율)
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
const session = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = session;
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: session,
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
(globalThis as any).window.navigator = { language: 'ko-KR' };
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

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { setLang, t } from '../src/lib/i18n';
import { buildScheduleSummary, clipText, maskSecretText } from '../src/lib/scheduleSummary';
import { encodeShareSnapshot, decodeShareSnapshot, SHARE_URL_LIMIT, SHARE_URL_WARN } from '../src/lib/sharePayload';
import { buildOfflinePack, buildOfflinePackHtml, offlinePackSignature } from '../src/lib/offlinePack';
import { settleExpenses } from '../src/lib/settlement';
import { buildSettlementReport, settlementReportCsv } from '../src/lib/settlementReport';
import { dayCount, dday, formatRange } from '../src/lib/date';
import { APP_VERSION, BUILD_TAG } from '../src/lib/version';
import type { Expense, FlightCard, Member, Plan, PlanItem } from '../src/types';

const results: { id: string; chain: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(chain: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `V-${String(seq).padStart(3, '0')}`, chain, name, ok: Boolean(ok), detail: String(detail).slice(0, 500) });
  if (!ok) console.log(`FAIL V-${String(seq).padStart(3, '0')} · [${chain}] ${name} — ${String(detail).slice(0, 280)}`);
}
function eq(chain: string, name: string, actual: unknown, expected: unknown) {
  rec(chain, name, JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
}
function ok(chain: string, name: string, value: unknown, detail = '') {
  rec(chain, name, Boolean(value), detail);
}
const hangul = /[\uac00-\ud7a3]/;

function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v239',
    owner_id: 'owner',
    title: '오사카 4박 5일',
    kind: 'travel',
    start_date: '2026-12-14',
    end_date: '2026-12-18',
    destination: '일본 오사카',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v239',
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
function itemFixture(patch: Partial<PlanItem>): PlanItem {
  return {
    id: `it_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v239',
    day_index: 1,
    sort_order: 1,
    time: '10:00',
    title: '장소',
    category: 'etc',
    memo: '',
    address: '',
    cost: 0,
    is_custom_place: false,
    likes: 0,
    lat: null,
    lng: null,
    open_hours: '',
    closed_day: '연중무휴',
    voucher: null,
    memo_pin: false,
    flight_id: null,
    flight_leg: null,
    ...patch,
  } as PlanItem;
}
function memberFixture(id: string, name: string, patch: Partial<Member> = {}): Member {
  return { id, plan_id: 'plan_v239', user_id: null, name, is_me: false, role: 'member', ...patch } as Member;
}
function expenseFixture(patch: Partial<Expense>): Expense {
  return {
    id: `e_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v239',
    payer_id: 'm1',
    title: '지출',
    amount: 0,
    participant_ids: ['m1'],
    category: 'etc',
    split_mode: 'equal',
    created_at: '2026-12-14T00:00:00Z',
    ...patch,
  } as Expense;
}
function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

/* ── E01 i18n 사전·인라인 문구 정합성 ───────────────────────── */
function scanSourceFiles(): { file: string; text: string }[] {
  const root = path.join(process.cwd(), 'src');
  const files: { file: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push({ file: path.relative(process.cwd(), full), text: readFileSync(full, 'utf8') });
    }
  };
  walk(root);
  return files;
}
function e01() {
  const files = scanSourceFiles();
  const missing: string[] = [];
  const koreanEn: string[] = [];
  let used = 0;
  let pairs = 0;
  for (const { file, text } of files) {
    for (const m of text.matchAll(/(?<![A-Za-z_.])t\('([^']+)'/g)) {
      used += 1;
      const key = m[1];
      if (t(key) === key) missing.push(`${file}:${key}`);
    }
    for (const m of text.matchAll(/tr\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'/g)) {
      pairs += 1;
      // '명'·'개' 같은 단위 접미사는 영어에서 붙는 말이 없어 빈 문자열이 정상이다.
      const unitSuffix = /^[\s]*[명개곳건일박회차]?[\s]*$/.test(m[1]);
      if (!m[2].trim() && !unitSuffix) koreanEn.push(`${file}:empty:${m[1].slice(0, 30)}`);
      if (hangul.test(m[2])) koreanEn.push(`${file}:${m[2].slice(0, 40)}`);
    }
  }
  rec('E01 i18n', 't() 키 사용 수집', used > 150, `${used}회 호출`);
  rec('E01 i18n', '사전에 없는 키 없음', missing.length === 0, missing.slice(0, 5).join(' | '));
  rec('E01 i18n', 'tr() 인라인 쌍 수집', pairs > 1000, `${pairs}쌍`);
  rec('E01 i18n', 'tr() English 비어 있지 않음·한글 없음', koreanEn.length === 0, koreanEn.slice(0, 5).join(' | '));
  // 언어 전환: 사전 문구와 인라인 문구가 실제로 바뀐다.
  setLang('ko');
  const ko = t('share.shared');
  setLang('en');
  const en = t('share.shared');
  rec('E01 i18n', 't() 언어 전환 동작', ko === '공유된 일정' && en === 'Shared plan', `${ko} / ${en}`);
  setLang('ko');
}

/* ── E02 EN 요약·스냅샷 문구 ───────────────────────────────── */
async function e02() {
  const enPlan = planFixture({
    title: 'Osaka 4 nights',
    destination: 'Osaka, Japan',
    start_date: '2026-12-14',
    end_date: '2026-12-18',
    currency: 'JPY',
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
      } as FlightCard,
    ],
    checklist: [{ id: 'c1', text: 'Passport', done: false }],
  });
  const enItems = [
    itemFixture({ title: 'Dotonbori', time: '15:00', memo: 'Takoyaki' }),
    itemFixture({ day_index: 2, title: 'Universal Studios', time: '' }),
    itemFixture({ day_index: 6, title: 'Outside range place', time: '10:00' }),
  ];
  setLang('en');
  const enSummary = buildScheduleSummary({ plan: enPlan, items: enItems, lang: 'en' });
  rec('E02 EN', '영문 요약에 한글 없음', !hangul.test(enSummary), enSummary.split('\n').filter((l) => hangul.test(l)).slice(0, 2).join(' | '));
  rec('E02 EN', '항공편 Outbound 표기', enSummary.includes('Outbound KE723'), enSummary.split('\n').find((l) => l.includes('KE723')) ?? '');
  rec('E02 EN', '시간 미정 Time TBD', enSummary.includes('Time TBD Universal Studios'), '');
  rec('E02 EN', '기간 밖 장소 영문 안내', /outside these dates/.test(enSummary) && /1 place/.test(enSummary), enSummary.split('\n').find((l) => l.includes('outside')) ?? '');
  rec('E02 EN', '준비물 영문', enSummary.includes('To pack') && enSummary.includes('Passport'), '');
  rec('E02 EN', '푸터 영문', enSummary.includes('Made with MoaPlan'), '');
  const enEmpty = buildScheduleSummary({ plan: planFixture({ title: '', destination: '', checklist: [] }), items: [], lang: 'en' });
  rec('E02 EN', '빈 제목 Trip plan', enEmpty.startsWith('📋 Trip plan'), enEmpty.split('\n')[0]);
  rec('E02 EN', '빈 일정 안내 영문', enEmpty.includes('No places added yet'), '');
  const koEmpty = buildScheduleSummary({ plan: planFixture({ title: '' }), items: [itemFixture({ title: '' })], lang: 'ko' });
  rec('E02 KO', '빈 제목 일정', koEmpty.startsWith('📋 일정'), koEmpty.split('\n')[0]);
  rec('E02 KO', '빈 장소명 장소', /· 10:00 장소/.test(koEmpty), '');

  // 스냅샷: 제목·장소명이 비어도, 받는 사람 언어로 대체 문구가 나온다.
  const snapPlan = planFixture({ title: '', destination: '', start_date: '2026-12-14', end_date: '2026-12-15' });
  const code = await encodeShareSnapshot(snapPlan, [itemFixture({ title: '' })]);
  const enDecoded = await decodeShareSnapshot(code, 's', 'en');
  const koDecoded = await decodeShareSnapshot(code, 's', 'ko');
  eq('E02 EN', '빈 제목 스냅샷 EN', enDecoded?.plan.title, 'Shared plan');
  eq('E02 EN', '빈 제목 스냅샷 KO', koDecoded?.plan.title, '공유된 일정');
  eq('E02 EN', '빈 장소명 스냅샷 EN', enDecoded?.items[0]?.title, 'Place');
  eq('E02 EN', '빈 장소명 스냅샷 KO', koDecoded?.items[0]?.title, '장소');
  setLang('ko');
}

/* ── S01 민감정보 마스킹 ───────────────────────────────────── */
function s01() {
  const mustMask = [
    '숙소 비번 4829',
    '비밀번호: Abc(1234)',
    '도어락 0421',
    'Wi-Fi pw: namba2026',
    'PIN 8271',
    '출입 코드 0421',
    'booking code AB12CD',
    '계좌 110-123-456789',
    '계좌번호 110-22-333333',
    '입금 계좌: 1102-345-678901',
    'Acct 110-123-456789',
    'account number 110-123-456789',
    '예약번호 PNR1234',
    '예약 번호: 12345678',
    'confirmation # A1B2C3D',
    '여권번호 M12345678',
  ];
  for (const text of mustMask) {
    const out = maskSecretText(text);
    rec('S01 마스킹', `가림: ${text}`, out.includes('•••') && !/\d{3,}/.test(out.replace(/[^\d]/g, '')), out);
  }
  const keep = ['비밀번호는 프론트에 적혀 있어요', '4번 출구 3호선', '좌석 32A', '열쇠는 경비실', '계좌 이체는 N빵으로'];
  for (const text of keep) {
    const out = maskSecretText(text);
    rec('S01 마스킹', `유지: ${text}`, out === text, out);
  }
  const once = maskSecretText('숙소 비번 4829');
  rec('S01 마스킹', '두 번 적용해도 같음', maskSecretText(once) === once, `${once} → ${maskSecretText(once)}`);
  rec('S01 마스킹', '마스크 표기 길이 비노출', once.includes('•••') && !/4829/.test(once), once);
}

/* ── S02 공유 스냅샷 프라이버시 ────────────────────────────── */
async function s02() {
  const secretPlan = planFixture({
    title: '숙소 비번 4829 오사카',
    memo: '숙소 비번 4829 / 계좌 110-123-456789',
    checklist: [{ id: 'c1', text: '현관 비밀번호 0421', done: false }],
    flights: [
      {
        id: 'f1',
        code: 'KE723',
        airline: '대한항공',
        leg: '출국편',
        dep_airport: 'ICN 인천국제공항',
        dep_time: '09:00',
        arr_airport: 'KIX 간사이국제공항',
        arr_time: '11:10',
        duration: '',
        gate: '22',
        seat: '32A',
        baggage: '',
        ref: 'PNR1234',
      } as FlightCard,
    ],
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
  });
  const secretItems = [
    itemFixture({
      title: '숙소 비번 4829 도톤보리',
      memo: '숙소 비번 4829 / 도어락 0421 / 예약번호 PNR1234',
      voucher: { code: 'VC-999', note: '입장 18:00' } as PlanItem['voucher'],
    }),
  ];
  const code = await encodeShareSnapshot(secretPlan, secretItems);
  const decoded = await decodeShareSnapshot(code, 's', 'ko');
  const memo = decoded?.items[0]?.memo ?? '';
  rec('S02 스냅샷', '장소 메모 비밀번호 가림', memo.includes('•••') && !memo.includes('4829'), memo);
  rec('S02 스냅샷', '장소 메모 도어락 가림', !memo.includes('0421'), memo);
  rec('S02 스냅샷', '장소 메모 예약번호 가림', !memo.includes('PNR1234'), memo);
  const planMemo = decoded?.plan.memo ?? '';
  rec('S02 스냅샷', '일정 메모 비밀번호 가림', !planMemo.includes('4829'), planMemo);
  rec('S02 스냅샷', '일정 메모 계좌 가림', !/110-123-456789/.test(planMemo), planMemo);
  rec('S02 스냅샷', '체크리스트 비밀번호 가림', !JSON.stringify(decoded?.plan.checklist ?? []).includes('0421'), JSON.stringify(decoded?.plan.checklist));
  rec('S02 스냅샷', '일정 제목 비밀번호 가림', !(decoded?.plan.title ?? '').includes('4829') && (decoded?.plan.title ?? '').includes('•••'), decoded?.plan.title ?? '');
  rec('S02 스냅샷', '장소 제목(간단 메모) 비밀번호 가림', !(decoded?.items[0]?.title ?? '').includes('4829'), decoded?.items[0]?.title ?? '');
  eq('S02 스냅샷', '항공편 PNR 빈 값', decoded?.plan.flights?.[0]?.ref, '');
  eq('S02 스냅샷', '고정 공용정보 미포함', decoded?.plan.pinned_info, []);
  eq('S02 스냅샷', '바우처 미포함', decoded?.items[0]?.voucher, null);
  rec('S02 스냅샷', '지출·정산 미포함', !JSON.stringify(decoded?.plan ?? {}).includes('expense') && !('expenses' in (decoded?.plan ?? {})), '');

  // 카톡 요약과 스냅샷이 같은 비밀을 같이 가린다.
  const sumKo = buildScheduleSummary({ plan: secretPlan, items: secretItems, lang: 'ko' });
  rec('S02 일관성', '요약·스냅샷 모두 4829 없음', !sumKo.includes('4829') && !memo.includes('4829'), '');
  rec('S02 일관성', '요약·스냅샷 모두 계좌 없음', !/110-123-456789/.test(sumKo) && !/110-123-456789/.test(planMemo), '');
  rec('S02 일관성', '요약·스냅샷 모두 PNR 없음', !sumKo.includes('PNR1234') && !memo.includes('PNR1234'), '');
  setLang('ko');
}

/* ── S03 링크 길이·경량화 ──────────────────────────────────── */
async function s03() {
  ok('S03 링크', '900자 안내 임계값 상수', SHARE_URL_WARN === 900, String(SHARE_URL_WARN));
  ok('S03 링크', '1800자 한도 상수', SHARE_URL_LIMIT === 1800, String(SHARE_URL_LIMIT));
  const bigPlan = planFixture({
    title: '긴 여행',
    start_date: '2026-12-14',
    end_date: '2027-01-12',
    memo: '메모 '.repeat(80),
    destination_meta: { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, tz: 'Asia/Tokyo', currency: 'JPY' },
  });
  const bigItems: PlanItem[] = [];
  for (let day = 1; day <= 30; day += 1) {
    for (let n = 1; n <= 6; n += 1) {
      bigItems.push(
        itemFixture({
          day_index: day,
          sort_order: n,
          time: `${String(8 + n).padStart(2, '0')}:00`,
          title: `장소 ${day}-${n} 오사카 도톤보리 근처 맛집`,
          memo: `메모 ${'가'.repeat(60)}`,
          address: '오사카부 오사카시 주오구 도톤보리 1-1-1',
          lat: 34.6687 + n * 0.001,
          lng: 135.5013 + n * 0.001,
        }),
      );
    }
  }
  const code = await encodeShareSnapshot(bigPlan, bigItems);
  rec('S03 링크', '180개 장소 링크가 1800자 이하', code.length <= SHARE_URL_LIMIT, `${code.length}자`);
  const decoded = await decodeShareSnapshot(code, 's', 'ko');
  rec('S03 링크', '경량화 표시', Boolean(decoded?.trimmed), `trimmed=${decoded?.trimmed}`);
  rec('S03 링크', '잘린 장소 수 안내', (decoded?.dropped ?? 0) > 0, `dropped=${decoded?.dropped}`);
  rec('S03 링크', '잘린 만큼만 담김', (decoded?.items.length ?? 0) < bigItems.length && (decoded?.items.length ?? 0) > 0, `${decoded?.items.length}/${bigItems.length}`);
  rec('S03 링크', '경량화 링크도 현지 시간대 유지', decoded?.plan.destination_meta?.tz === 'Asia/Tokyo', String(decoded?.plan.destination_meta?.tz));
  const smallCode = await encodeShareSnapshot(planFixture(), [itemFixture({})]);
  rec('S03 링크', '작은 일정은 900자 미만(안내 미노출)', smallCode.length < SHARE_URL_WARN, `${smallCode.length}자`);
  const warn = buildScheduleSummary({ plan: bigPlan, items: bigItems, lang: 'ko', shareUrl: `https://x/?d=${code}` });
  rec('S03 링크', '요약 링크 줄 포함', warn.includes('일정 자세히 보기'), '');
  rec('S03 링크', '요약에 NaN·Infinity 없음', !/NaN|Infinity/.test(warn), '');
}

/* ── S04 링크 견고성 ──────────────────────────────────────── */
async function s04() {
  const code = await encodeShareSnapshot(planFixture(), [itemFixture({})]);
  eq('S04 견고성', '빈 코드', await decodeShareSnapshot('', 's'), null);
  eq('S04 견고성', '짧은 코드', await decodeShareSnapshot('1zab', 's'), null);
  eq('S04 견고성', '모르는 버전 2z', await decodeShareSnapshot(`2z${code.slice(2)}`, 's'), null);
  const tampered = `${code.slice(0, 20)}X${code.slice(21)}`;
  const tamperedResult = await decodeShareSnapshot(tampered, 's').catch(() => null);
  eq('S04 견고성', '변조 코드는 null(크래시 없음)', tamperedResult, null);
  const truncated = code.slice(0, Math.floor(code.length / 2));
  const truncatedResult = await decodeShareSnapshot(truncated, 's').catch(() => null);
  eq('S04 견고성', '절단 코드는 null', truncatedResult, null);
  const raw = `1r${Buffer.from(JSON.stringify({ v: 1, t: 'Raw', k: 'daily', s: '2026-12-14', e: '2026-12-14', it: [] })).toString('base64url')}`;
  const rawDecoded = await decodeShareSnapshot(raw, 's', 'en');
  eq('S04 견고성', '1r 원문 링크 호환', rawDecoded?.plan.title, 'Raw');
  const zeroDay = await decodeShareSnapshot(
    `1r${Buffer.from(JSON.stringify({ v: 1, t: '', k: 'travel', s: '2026-12-14', e: '2026-12-13', it: [] })).toString('base64url')}`,
    's',
    'ko',
  );
  rec('S04 견고성', '역전된 기간 링크도 열림', Boolean(zeroDay?.plan), String(zeroDay?.plan?.start_date));
}

/* ── O01 오프라인 팩 ─────────────────────────────────────── */
function o01() {
  const plan = planFixture({
    title: '오사카 <script>alert(1)</script>',
    memo: '가족 여행',
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
    checklist: [{ id: 'c1', text: '여권', done: false }],
    flights: [
      {
        id: 'f1',
        code: 'KE723',
        airline: '대한항공',
        leg: '출국편',
        dep_airport: 'ICN 인천국제공항',
        dep_time: '09:00',
        arr_airport: 'KIX 간사이국제공항',
        arr_time: '11:10',
        duration: '',
        gate: '22',
        seat: '32A',
        baggage: '',
        ref: 'PNR1234',
      } as FlightCard,
    ],
  });
  const items = [
    itemFixture({ day_index: 1, title: '도톤보리', memo: '숙소 비번 4829', lat: 34.6687, lng: 135.5013 }),
    itemFixture({ day_index: 6, title: '기간 밖 장소' }),
  ];
  const expenses = [expenseFixture({ amount: 12000 })];
  const pack = buildOfflinePack(plan, items, expenses, [memberFixture('m1', '성우', { is_me: true })], '성우', 'u1');
  eq('O01 오프라인', '장소 수는 기간 안 장소만', pack.placeCount, 1);
  eq('O01 오프라인', '고정 정보 포함(내 기기용)', pack.pins[0]?.value, '4829');
  eq('O01 오프라인', 'Day 수', pack.days.length, 5);
  const sig1 = offlinePackSignature(pack);
  const sig2 = offlinePackSignature(pack);
  rec('O01 오프라인', '서명은 같은 팩에서 동일', sig1 === sig2, '');
  const changed = { ...pack, days: pack.days.map((d, i) => (i === 0 ? { ...d, stops: d.stops.map((s) => ({ ...s, time: '11:00' })) } : d)) };
  rec('O01 오프라인', '시간이 바뀌면 서명도 바뀜', offlinePackSignature(changed) !== sig1, '');
  setLang('ko');
  const htmlKo = buildOfflinePackHtml(pack);
  setLang('en');
  const htmlEn = buildOfflinePackHtml(pack);
  setLang('ko');
  rec('O01 오프라인', 'HTML 제목 이스케이프', !/<script>alert/.test(htmlKo), '');
  rec('O01 오프라인', 'HTML에 외부 스크립트 없음', !/<script\s+src/i.test(htmlKo) && !/https?:\/\/[^"']+\.(js|css)/i.test(htmlKo), '');
  rec('O01 오프라인', 'KO 팩 문구 한글', htmlKo.includes('오프라인 팩') && htmlKo.includes('숙소 비번'), '');
  rec('O01 오프라인', 'EN 팩 문구 영문·한글 없음(제목/고정값 제외)', htmlEn.includes('Offline pack') && !/준비물|동선 스케치|일정 없음/.test(htmlEn), '');
  rec('O01 오프라인', 'EN 팩 고정 정보 라벨', htmlEn.includes('Pinned info'), '');
}

/* ── O02 서비스워커 캐시 버전 ────────────────────────────── */
function o02() {
  const root = process.cwd();
  const sw = readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };
  eq('O02 SW', 'package.json 버전', pkg.version, APP_VERSION);
  const version = /const VERSION = '([^']+)'/.exec(sw)?.[1] ?? '';
  eq('O02 SW', 'SW 캐시 이름', version, `moaplan-${BUILD_TAG}`);
  rec('O02 SW', 'SW가 앱 껍데기 프리캐시', /SHELL_INDEX/.test(sw) && /cache\.put\(SHELL/.test(sw), '');
  rec('O02 SW', '옛 캐시 삭제', /keys\.filter\(\(key\) => key !== VERSION\)/.test(sw), '');
  rec('O02 SW', '캐시 이름이 현재 버전과 일치', version === `moaplan-${BUILD_TAG}`, version);
  const dist = path.join(root, 'dist');
  if (existsSync(dist)) {
    const distSw = readFileSync(path.join(dist, 'sw.js'), 'utf8');
    rec('O02 SW', 'dist/sw.js가 public과 동일', distSw === sw, '');
  }
}

/* ── O03 서버 요청 가드(오프라인·응답 없음) ─────────────── */
function o03() {
  const src = readFileSync(path.join(process.cwd(), 'src/services/supabaseClient.ts'), 'utf8');
  rec('O03 요청 가드', '오프라인이면 즉시 실패', /navigator\.onLine === false/.test(src) && /offlineMessage\(\)/.test(src), '');
  rec('O03 요청 가드', '요청 타임아웃 있음', /AbortController/.test(src) && /REQUEST_TIMEOUT_MS/.test(src), '');
  rec('O03 요청 가드', '타임아웃 20초', /REQUEST_TIMEOUT_MS = 20000/.test(src), '');
  rec('O03 요청 가드', '한국어·English 안내', /오프라인 상태예요/.test(src) && /You are offline/.test(src) && /서버 응답이 없어요/.test(src) && /not responding/.test(src), '');
  rec('O03 요청 가드', 'supabase 클라이언트에 적용', /global: \{ fetch: guardedFetch \}/.test(src), '');
}

/* ── L01 생활형 시나리오 ─────────────────────────────────── */
async function l01() {
  // 1인 당일치기 국내
  const soloPlan = planFixture({ title: '서울 당일치기', kind: 'daily', destination: '서울', start_date: '2026-12-20', end_date: '2026-12-20', currency: 'KRW', exchange_rate: 1, travel_mode: false });
  const soloMembers = [memberFixture('m1', '성우', { is_me: true, is_owner: true, role: 'owner' })];
  const soloExpenses = [expenseFixture({ payer_id: 'm1', amount: 18000, participant_ids: ['m1'], title: '국밥' })];
  const solo = buildSettlementReport({ plan: soloPlan, members: soloMembers, expenses: soloExpenses });
  eq('L01 생활', '당일 일수', dayCount(soloPlan.start_date, soloPlan.end_date), 1);
  eq('L01 생활', '1인 이체 없음', solo.transfers.length, 0);
  eq('L01 생활', '1인 총 지출', solo.totalKrw, 18000);
  eq('L01 생활', '1인 1인당', solo.perPerson, 18000);
  rec('L01 생활', '1인 리포트 NaN 없음', !/NaN|Infinity/.test(settlementReportCsv(solo)), '');
  const soloSummary = buildScheduleSummary({ plan: soloPlan, items: [itemFixture({ title: '경복궁' })], lang: 'ko' });
  rec('L01 생활', '당일 요약 당일 표기', soloSummary.includes('당일') && soloSummary.includes('Day 1'), soloSummary.split('\n')[1]);
  const enSolo = buildScheduleSummary({ plan: soloPlan, items: [itemFixture({ title: 'Gyeongbokgung' })], lang: 'en' });
  rec('L01 생활', 'EN 당일 Day trip', enSolo.includes('Day trip'), enSolo.split('\n')[1]);

  // 8인 해외 USD 다통화
  const members = Array.from({ length: 8 }, (_, i) => memberFixture(`m${i + 1}`, `친구${i + 1}`, { is_me: i === 0 }));
  const expenses = [
    expenseFixture({ payer_id: 'm1', amount: 120000, participant_ids: members.map((m) => m.id), title: '숙소', original_currency: 'USD', original_amount: 88.9, applied_rate: 1350 }),
    expenseFixture({ payer_id: 'm2', amount: 54000, participant_ids: members.map((m) => m.id), title: '렌터카', original_currency: 'USD', original_amount: 40, applied_rate: 1350 }),
    expenseFixture({ payer_id: 'm3', amount: 36000, participant_ids: members.slice(0, 4).map((m) => m.id), title: '저녁', original_currency: 'JPY', original_amount: 3800, applied_rate: 9.5 }),
    expenseFixture({ payer_id: 'm4', amount: 8000, participant_ids: members.slice(2, 6).map((m) => m.id), title: '카페', original_currency: 'USD', original_amount: 6, applied_rate: 1350 }),
    expenseFixture({ payer_id: 'm5', amount: 20000, participant_ids: members.map((m) => m.id), title: '기념품' }),
  ];
  const group = buildSettlementReport({ plan: planFixture({ title: '괌 8인', destination: '괌', currency: 'USD', exchange_rate: 1350 }), members, expenses });
  const balances = group.members.map((m) => m.balance);
  eq('L01 생활', '8인 잔액 합 0', sum(balances), 0);
  eq('L01 생활', '8인 참여자 수', group.members.length, 8);
  rec('L01 생활', '다통화 3종 집계', group.currencies.length === 3, group.currencies.map((c) => c.code).join(','));
  rec('L01 생활', '다통화 총액 원화', group.totalKrw === 238000, String(group.totalKrw));
  const csv = settlementReportCsv(group);
  const reportSrc = readFileSync(path.join(process.cwd(), 'src/lib/settlementReport.ts'), 'utf8');
  rec('L01 생활', 'CSV 다운로드에 UTF-8 BOM', /\\uFEFF' \+ csv/.test(reportSrc) && csv.length > 100, '');
  rec('L01 생활', 'CSV에 참여자·금액·NaN 없음', !/NaN|Infinity/.test(csv) && csv.includes('친구1'), '');
  const settle = settleExpenses(expenses, members);
  rec('L01 생활', '최소 이체 잔액 합 0', Math.round(sum(Object.values(settle.balance)) * 100) / 100 === 0, JSON.stringify(settle.balance));

  // 30일 장기
  const longPlan = planFixture({ title: '유럽 30일', start_date: '2027-01-01', end_date: '2027-01-30', destination: '프랑스 파리' });
  eq('L01 생활', '30일 일수', dayCount(longPlan.start_date, longPlan.end_date), 30);
  const longSummary = buildScheduleSummary({ plan: longPlan, items: [itemFixture({ day_index: 30, title: '마지막 날' })], lang: 'ko' });
  rec('L01 생활', '30일 요약 Day 30', longSummary.includes('Day 30') && longSummary.includes('마지막 날'), '');
  rec('L01 생활', '30일 요약 29박 30일', longSummary.includes('29박 30일'), longSummary.split('\n')[1]);
  const startDday = dday('2027-01-01', '2027-01-01' as unknown as string);
  const ddayLabel = (startDday as unknown as { label?: string })?.label ?? String(startDday);
  rec('L01 생활', 'D-day 계산', /D-\d+/.test(ddayLabel) || /D-DAY/.test(ddayLabel), JSON.stringify(startDday));

  // 수동 환율 지출 → 정산 반영
  const manualPlan = planFixture({ title: '도쿄', destination: '일본 도쿄', currency: 'JPY', exchange_rate: 9.8 });
  const manualExpenses = [expenseFixture({ payer_id: 'm1', amount: 49000, participant_ids: ['m1', 'm2'], original_currency: 'JPY', original_amount: 5000, applied_rate: 9.8 })];
  const manual = buildSettlementReport({ plan: manualPlan, members: [memberFixture('m1', 'A'), memberFixture('m2', 'B')], expenses: manualExpenses });
  eq('L01 생활', '수동 환율 원화 환산', manual.totalKrw, 49000);
  eq('L01 생활', '수동 환율 기록', manual.currencies[0]?.rate, 9.8);
  eq('L01 생활', '2인 균등 분담', manual.perPerson, 24500);
  rec('L01 생활', '기간 표기', formatRange(manualPlan.start_date, manualPlan.end_date).includes('12'), formatRange(manualPlan.start_date, manualPlan.end_date));
}

/* ── R01 기존 회귀(요약·정산·링크) ────────────────────────── */
async function r01() {
  const plan = planFixture({ checklist: [{ id: 'c1', text: '여권', done: false }, { id: 'c2', text: '충전기', done: true }] });
  const items = [itemFixture({ title: '도톤보리', time: '15:00', memo: '타코야키' })];
  const summary = buildScheduleSummary({ plan, items, lang: 'ko' });
  rec('R01 회귀', '요약 Day·시간·메모', summary.includes('Day 1') && summary.includes('15:00 도톤보리 — 타코야키'), '');
  rec('R01 회귀', '준비물 미완료만', summary.includes('여권') && !summary.includes('충전기'), '');
  eq('R01 회귀', 'clipText 이모지 보존', clipText('😀😀😀', 3), '😀😀😀');
  const code = await encodeShareSnapshot(plan, items);
  const decoded = await decodeShareSnapshot(code, 's', 'ko');
  eq('R01 회귀', '스냅샷 항목 왕복', decoded?.items[0]?.title, '도톤보리');
  eq('R01 회귀', '스냅샷 체크리스트 왕복', decoded?.plan.checklist.length, 2);
  const split = settleExpenses(
    [expenseFixture({ payer_id: 'm1', amount: 100000, participant_ids: ['m1', 'm2', 'm3'] })],
    [memberFixture('m1', 'A'), memberFixture('m2', 'B'), memberFixture('m3', 'C')],
  );
  eq('R01 회귀', '3인 균등 잔액 합 0', sum(Object.values(split.balance)), 0);
  rec('R01 회귀', '이체 금액 양수', split.transfers.every((tr) => tr.amount > 0), JSON.stringify(split.transfers));
}

async function main() {
  e01();
  await e02();
  s01();
  await s02();
  await s03();
  await s04();
  o01();
  o02();
  o03();
  await l01();
  await r01();

  const out = {
    version: 'v23.9',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
      const rows = results.filter((r) => r.chain === chain);
      return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
    }),
    results,
  };
  const outPath = process.argv[2] ?? 'qa-results/v239-unit.json';
  const { writeFileSync } = await import('node:fs');
  writeFileSync(outPath, JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  console.log(out.byChain.map((c) => `${c.chain} ${c.passed}/${c.total}`).join(' · '));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
