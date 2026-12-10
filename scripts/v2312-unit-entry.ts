/**
 * v23.12 (0.8.12) 단위 테스트 — 데이터 표기 확장 + 복제·정산 파생 규칙.
 *
 *   node_modules/.bin/esbuild scripts/v2312-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2312-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2312-unit.mjs qa-results/v2312-unit.json
 *
 *   H01 dataText — 공항 접미어·주요 국제 공항/도시 영문 표기
 *   H02 탐색 내장 코스 영문 자산 — titleEn/regionEn/tagsEn, 한글 없음, 원본 보존
 *   H03 nightLabel — 1박 단수 / 2박 복수 / 당일 / KO 원문
 *   H04 freshPollsForCopy — 복제본 투표는 표·득표수 0
 *   H05 정산 리포트 — '송금 완료'는 그때의 금액과 지금 금액이 같을 때만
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
  /* ignore */
}
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  documentElement: { lang: 'ko' },
  title: '',
};

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { setLang, dataText } from '../src/lib/i18n';
import { nightLabel } from '../src/lib/date';
import { buildTemplates } from '../src/data/samples';
import { freshPollsForCopy } from '../src/lib/polls';
import { buildSettlementReport } from '../src/lib/settlementReport';
import type { Expense, Member, Plan, PlanPoll } from '../src/types';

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

/* ── H01 dataText ─────────────────────────────────────────── */
function h01() {
  setLang('ko');
  eq('H01 dataText', 'KO 는 원문 그대로', dataText('ICN 인천국제공항'), 'ICN 인천국제공항');

  setLang('en');
  eq('H01 dataText', '공항 접미어 — 인천국제공항', dataText('ICN 인천국제공항'), 'ICN Incheon International Airport');
  eq('H01 dataText', '공항 접미어 — 간사이국제공항', dataText('KIX 간사이국제공항'), 'KIX Kansai International Airport');
  eq('H01 dataText', '고유 공항명 — 수완나품', dataText('BKK 수완나품국제공항'), 'BKK Suvarnabhumi International Airport');
  eq('H01 dataText', '고유 공항명 — 취리히', dataText('ZRH 취리히국제공항'), 'ZRH Zurich International Airport');
  eq('H01 dataText', '고유 공항명 — 이스탄불(국제 없음)', dataText('IST 이스탄불공항'), 'IST Istanbul Airport');
  eq('H01 dataText', '고유 공항명 — 존에프케네디', dataText('JFK 존에프케네디국제공항'), 'JFK John F. Kennedy International Airport');
  eq('H01 dataText', '도시명 — 취리히', dataText('취리히'), 'Zurich');
  eq('H01 dataText', '도시명 — 이스탄불', dataText('이스탄불'), 'Istanbul');
  eq('H01 dataText', '도시명 — 쿠알라룸푸르', dataText('쿠알라룸푸르'), 'Kuala Lumpur');
  eq('H01 dataText', '도시명 — 호놀룰루', dataText('호놀룰루'), 'Honolulu');
  eq('H01 dataText', '도시명 — 코타키나발루', dataText('코타키나발루'), 'Kota Kinabalu');
  rec('H01 dataText', '공항 표기에 한글이 남지 않음', !hangul.test(dataText('HNL 호놀룰루국제공항')), dataText('HNL 호놀룰루국제공항'));
  rec('H01 dataText', '겹공백·공백 앞 구두점 정리', !/ {2,}/.test(dataText('NRT  나리타국제공항')), dataText('NRT  나리타국제공항'));
  eq('H01 dataText', '사전에 없는 글은 그대로', dataText('우리 동네 맛집 투어'), '우리 동네 맛집 투어');
  eq('H01 dataText', '기존 표기 회귀 — 시간', dataText('1시간 30분'), '1h 30m');
  eq('H01 dataText', '기존 표기 회귀 — 날씨(긴 문구 먼저)', dataText('대체로 맑음'), 'Mostly clear');
  eq('H01 dataText', '기존 표기 회귀 — 수하물', dataText('위탁 23kg'), '23kg checked');
  eq('H01 dataText', '기존 표기 회귀 — 항공사', dataText('대한항공'), 'Korean Air');
}

/* ── H02 탐색 내장 코스 영문 자산 ─────────────────────────── */
function h02() {
  const templates = buildTemplates();
  rec('H02 탐색 자산', '내장 코스 12개', templates.length === 12, String(templates.length));
  rec('H02 탐색 자산', '모든 코스에 titleEn', templates.every((t) => Boolean(t.titleEn && t.titleEn.trim())), templates.filter((t) => !t.titleEn).map((t) => t.id).join(','));
  rec('H02 탐색 자산', '모든 코스에 regionEn', templates.every((t) => Boolean(t.regionEn && t.regionEn.trim())), templates.filter((t) => !t.regionEn).map((t) => t.id).join(','));
  rec('H02 탐색 자산', '모든 코스에 tagsEn 3개', templates.every((t) => (t.tagsEn ?? []).length === 3), templates.filter((t) => (t.tagsEn ?? []).length !== 3).map((t) => t.id).join(','));
  rec('H02 탐색 자산', 'titleEn 에 한글 없음', templates.every((t) => !hangul.test(t.titleEn ?? '')), templates.filter((t) => hangul.test(t.titleEn ?? '')).map((t) => `${t.id}:${t.titleEn}`).join(' | '));
  rec('H02 탐색 자산', 'regionEn 에 한글 없음', templates.every((t) => !hangul.test(t.regionEn ?? '')), '');
  rec('H02 탐색 자산', 'tagsEn 에 한글 없음', templates.every((t) => (t.tagsEn ?? []).every((tag) => !hangul.test(tag))), '');
  // 원본(한국어) 저장값은 그대로 — 공유 링크·검색 호환
  rec('H02 탐색 자산', '한국어 제목·태그는 그대로', templates.every((t) => hangul.test(t.plan.title) && (t.tags ?? []).length === 3), '');
  rec('H02 탐색 자산', 'titleEn 이 한국어 제목과 다름', templates.every((t) => t.titleEn !== t.plan.title), '');
  const ids = templates.map((t) => t.id);
  rec('H02 탐색 자산', '코스 id 중복 없음', new Set(ids).size === ids.length, '');
  const tplItems = templates.flatMap((t) => t.items);
  rec('H02 탐색 자산', '코스 장소 52곳 모두 titleEn', tplItems.length > 40 && tplItems.every((i) => Boolean(i.titleEn && i.titleEn.trim())), `${tplItems.filter((i) => !i.titleEn).map((i) => i.title).slice(0, 3).join(',')} (${tplItems.length})`);
  rec('H02 탐색 자산', '장소 titleEn 에 한글 없음', tplItems.every((i) => !hangul.test(i.titleEn ?? '')), tplItems.filter((i) => hangul.test(i.titleEn ?? '')).map((i) => i.titleEn).slice(0, 3).join(' | '));
  rec('H02 탐색 자산', '장소 한국어 이름은 그대로', tplItems.every((i) => hangul.test(i.title)), '');
}

/* ── H03 nightLabel ───────────────────────────────────────── */
function h03() {
  setLang('en');
  eq('H03 nightLabel', 'EN 1박 → 1 night 단수', nightLabel('2026-12-14', '2026-12-15'), '1 night · 2 days');
  eq('H03 nightLabel', 'EN 2박 → 복수', nightLabel('2026-12-14', '2026-12-16'), '2 nights · 3 days');
  eq('H03 nightLabel', 'EN 당일', nightLabel('2026-12-14', '2026-12-14'), 'day trip');
  setLang('ko');
  eq('H03 nightLabel', 'KO 1박 2일', nightLabel('2026-12-14', '2026-12-15'), '1박 2일');
  eq('H03 nightLabel', 'KO 당일', nightLabel('2026-12-14', '2026-12-14'), '당일');
}

/* ── H04 freshPollsForCopy ────────────────────────────────── */
function h04() {
  const polls: PlanPoll[] = [
    {
      id: 'poll1',
      question: 'Dinner?',
      multi: true,
      closed: false,
      created_at: '2026-12-01T00:00:00Z',
      options: [
        { id: 'o1', name: 'Ramen', category: 'food', votes: 2, cost: 0 },
        { id: 'o2', name: 'Sushi', category: 'food', votes: 1, cost: 0 },
      ],
      ballots: [{ voter: 'Jiwon', voter_id: 'u1', option_ids: ['o1'], voted_at: '2026-12-01T00:00:00Z' }],
    },
  ];
  const copy = freshPollsForCopy(polls);
  rec('H04 복제 투표', '새 id', copy[0].id !== 'poll1' && Boolean(copy[0].id), copy[0].id);
  eq('H04 복제 투표', '표 기록 비움', copy[0].ballots.length, 0);
  eq('H04 복제 투표', '득표수 0', copy[0].options.map((o) => o.votes), [0, 0]);
  eq('H04 복제 투표', '질문·옵션 이름 유지', [copy[0].question, copy[0].options.map((o) => o.name)], ['Dinner?', ['Ramen', 'Sushi']]);
  eq('H04 복제 투표', '원본은 그대로', [polls[0].ballots.length, polls[0].options.map((o) => o.votes)], [1, [2, 1]]);
  eq('H04 복제 투표', '빈 목록', freshPollsForCopy(undefined).length, 0);
}

/* ── H05 정산 리포트 — 금액이 바뀐 '송금 완료' ──────────────── */
const member = (id: string, name: string, is_me = false): Member => ({
  id, plan_id: 'p1', user_id: null, name, is_me, is_owner: is_me, role: is_me ? 'owner' : 'member', live_status: '준비중',
});
const plan = { id: 'p1', title: 'Split test', currency: 'KRW', exchange_rate: 1 } as Plan;

function h05() {
  const members = [member('m1', 'Me', true), member('m2', 'Jiwon')];
  const base: Expense = {
    id: 'e1', plan_id: 'p1', payer_id: 'm1', title: 'Hotel', amount: 100000, participant_ids: ['m1', 'm2'],
    category: 'stay', split_mode: 'equal', created_at: '2026-12-01T00:00:00Z',
  };
  const report = buildSettlementReport({ plan, members, expenses: [base] });
  const transfer = report.transfers[0];
  rec('H05 정산 리포트', '송금 한 건 계산', report.transfers.length === 1 && transfer.amount === 50000, JSON.stringify(report.transfers));

  const key = `${transfer.from_id}>${transfer.to_id}`;
  const matching = buildSettlementReport({ plan, members, expenses: [base], settled: { [key]: { amount: 50000 } } });
  eq('H05 정산 리포트', '금액이 같으면 완료', matching.transfers[0].done, true);

  const stale = buildSettlementReport({ plan, members, expenses: [base], settled: { [key]: { amount: 40000 } } });
  eq('H05 정산 리포트', '금액이 달라지면 완료 아님', stale.transfers[0].done, false);

  const legacy = buildSettlementReport({ plan, members, expenses: [base], settled: { [key]: { done_at: '2026-12-01T00:00:00Z' } } });
  eq('H05 정산 리포트', '금액 없는 옛 기록은 완료 유지', legacy.transfers[0].done, true);

  const changed = buildSettlementReport({
    plan,
    members,
    expenses: [{ ...base, amount: 140000 }],
    settled: { [key]: { amount: 50000 } },
  });
  eq('H05 정산 리포트', '지출이 늘면 새 금액으로 계산', changed.transfers[0].amount, 70000);
  eq('H05 정산 리포트', '지출이 늘면 완료 해제', changed.transfers[0].done, false);
}

h01();
h02();
h03();
h04();
h05();

const out = {
  version: 'v23.12',
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
    const rows = results.filter((r) => r.chain === chain);
    return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
  }),
  results,
};
const target = process.argv[2] ?? 'qa-results/v2312-unit.json';
writeFileSync(path.resolve(process.cwd(), target), JSON.stringify(out, null, 1));
console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
for (const row of out.byChain) console.log(`${row.chain} ${row.passed}/${row.total}`);
if (out.failed) process.exitCode = 1;
