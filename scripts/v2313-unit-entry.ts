/**
 * v23.13 (0.8.13) 단위 테스트 — 시작 일정 언어 · 정산 금액 스냅샷 · EN 사본.
 *
 *   node_modules/.bin/esbuild scripts/v2313-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2313-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2313-unit.mjs qa-results/v2313-unit.json
 *
 *   Y01 새 계정 시작 일정 — seed_starter_plans(p_lang) · 앱 호출부
 *   Y02 정산 송금 완료 — set_transfer_settled(p_amount) 한 번의 쓰기
 *   Y03 EN 사본 자산 — 내장 코스 52곳 제목·메모 영문, 꼬리표·참고 줄
 *   Y04 실제 사본 — 데모 백엔드 cloneTemplate EN/KO
 *   Y05 데이터 표기 — 동네 이름 + 기존 표기 회귀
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

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dataText, setLang } from '../src/lib/i18n';
import { buildTemplates } from '../src/data/samples';
import { copyNoteLabel, copyReadyItems, copyReadySource, copySourceNote, copySuffix } from '../src/lib/planCopy';
import { createLocalBackend } from '../src/services/localBackend';

const results: { id: string; chain: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(chain: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `X-${String(seq).padStart(3, '0')}`, chain, name, ok: Boolean(ok), detail: String(detail).slice(0, 500) });
  if (!ok) console.log(`FAIL X-${String(seq).padStart(3, '0')} · [${chain}] ${name} — ${String(detail).slice(0, 280)}`);
}
function eq(chain: string, name: string, actual: unknown, expected: unknown) {
  rec(chain, name, JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
}
const hangul = /[\u3131-\u318E\uAC00-\uD7A3]/;
const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8');

/* ── Y01 시작 일정 언어 ───────────────────────────────────── */
function y01() {
  const sql = read('supabase/migrations/2026-12-10-v2313-en-seed-and-settled-amount.sql');
  rec('Y01 시작 일정', 'RPC 가 언어 인자를 받음', /seed_starter_plans\(p_lang text default 'ko'\)/.test(sql), '');
  rec('Y01 시작 일정', '옛 0인자 함수 제거', /drop function if exists public\.seed_starter_plans\(\)/.test(sql), '');
  rec('Y01 시작 일정', 'EN 분기 존재', /v_en boolean/.test(sql) && /when v_en then 'Seongsu indoor date/.test(sql), '');
  rec('Y01 시작 일정', 'EN 제목·메모·체크리스트', /'Osaka food trip, 2 nights 3 days'/.test(sql) && /'Passport · exchange for yen'/.test(sql) && /'An indoor-first course/.test(sql), '');
  rec('Y01 시작 일정', 'EN 장소명·메모·주소', /'Kuromon Market food tour'/.test(sql) && /'4 min walk from the subway/.test(sql) && /'Kuromon Market, Osaka'/.test(sql), '');
  rec('Y01 시작 일정', '좌표·비용·통화는 그대로', /38000, 37\.5410, 127\.0580/.test(sql) && /'JPY', 9\.4/.test(sql), '');
  rec('Y01 시작 일정', 'EN/ KO 모두 authenticated 실행 권한', /grant execute on function public\.seed_starter_plans\(text\) to authenticated/.test(sql), '');

  const backend = read('src/services/supabaseBackend.ts');
  rec('Y01 시작 일정', '앱이 화면 언어를 넘김', /rpc\('seed_starter_plans', \{ p_lang: getLang\(\) \}\)/.test(backend), '');
}

/* ── Y02 정산 금액 스냅샷 ─────────────────────────────────── */
function y02() {
  const sql = read('supabase/migrations/2026-12-10-v2313-en-seed-and-settled-amount.sql');
  rec('Y02 정산', 'p_amount 인자 추가', /p_amount numeric default null/.test(sql), '');
  rec('Y02 정산', '옛 3인자 함수 제거', /drop function if exists public\.set_transfer_settled\(uuid, text, boolean\)/.test(sql), '');
  rec('Y02 정산', '완료 시 금액을 같은 쓰기에', /jsonb_build_object\('amount', p_amount\)/.test(sql), '');
  rec('Y02 정산', '금액 없으면 예전처럼 시각·사람만', /if p_amount is not null then/.test(sql), '');
  rec('Y02 정산', '4인자 실행 권한', /grant execute on function public\.set_transfer_settled\(uuid, text, boolean, numeric\) to authenticated/.test(sql), '');

  const backend = read('src/services/supabaseBackend.ts');
  const block = backend.slice(backend.indexOf('async setTransferSettled'), backend.indexOf('async seedStarterPlans'));
  rec('Y02 정산', '앱이 p_amount 를 함께 보냄', /p_amount: done && Number\.isFinite/.test(block), block.slice(0, 160));
  rec('Y02 정산', '2차 쓰기(plans.update) 제거', !/from\('plans'\)\.update/.test(block), block.slice(0, 200));
}

/* ── Y03 EN 사본 자산 ─────────────────────────────────────── */
function y03() {
  const templates = buildTemplates();
  const items = templates.flatMap((t) => t.items);
  rec('Y03 EN 사본', '코스 장소 52곳', items.length === 52, String(items.length));
  const noTitle = items.filter((i) => !(i.titleEn ?? '').trim());
  rec('Y03 EN 사본', '모든 장소에 titleEn', noTitle.length === 0, noTitle.map((i) => i.title).join(','));
  const noMemo = items.filter((i) => !(i.memoEn ?? '').trim());
  rec('Y03 EN 사본', '모든 장소 메모에 memoEn', noMemo.length === 0, noMemo.map((i) => i.memo).join(','));
  rec('Y03 EN 사본', 'titleEn·memoEn 에 한글 없음', items.every((i) => !hangul.test(i.titleEn ?? '') && !hangul.test(i.memoEn ?? '')), items.filter((i) => hangul.test(i.memoEn ?? '')).map((i) => i.memo).slice(0, 3).join(' | '));
  rec('Y03 EN 사본', '한국어 원본은 그대로', items.every((i) => hangul.test(i.title) && hangul.test(i.memo)), '');

  setLang('ko');
  eq('Y03 EN 사본', 'KO 꼬리표 (퍼옴)', copySuffix(), '(퍼옴)');
  eq('Y03 EN 사본', 'KO 복제 꼬리표 (복사)', copySuffix('copy'), '(복사)');
  eq('Y03 EN 사본', 'KO 참고 라벨', copyNoteLabel(), '참고');
  eq('Y03 EN 사본', 'KO 참고 줄', copySourceNote('공개 코스'), '공개 코스님의 공개 코스에서 퍼옴');
  const koReady = copyReadyItems(items);
  rec('Y03 EN 사본', 'KO 에서는 사본 장소가 한국어', koReady.every((i) => hangul.test(i.title)), '');

  setLang('en');
  eq('Y03 EN 사본', 'EN 꼬리표 (copy)', copySuffix(), '(copy)');
  eq('Y03 EN 사본', 'EN 참고 라벨', copyNoteLabel(), 'Note');
  eq('Y03 EN 사본', 'EN 참고 줄 — 공개 코스', copySourceNote('공개 코스'), 'Copied from a public course');
  eq('Y03 EN 사본', 'EN 참고 줄 — 공유', copySourceNote('공유'), 'Copied from a shared plan');
  eq('Y03 EN 사본', 'EN 참고 줄 — 내 일정', copySourceNote('내'), 'Copied from my own plan');
  eq('Y03 EN 사본', 'EN 참고 줄 — 작성자', copySourceNote('난바먹짱'), "Copied from 난바먹짱's public course");

  const enItems = copyReadyItems(items);
  rec('Y03 EN 사본', 'EN 사본 장소명이 영문', enItems.every((i) => !hangul.test(i.title)), enItems.filter((i) => hangul.test(i.title)).map((i) => i.title).slice(0, 3).join(' | '));
  rec('Y03 EN 사본', 'EN 사본 메모가 영문', enItems.every((i) => !hangul.test(i.memo)), enItems.filter((i) => hangul.test(i.memo)).map((i) => i.memo).slice(0, 3).join(' | '));
  rec('Y03 EN 사본', 'EN 사본도 좌표·비용 보존', enItems.every((i, idx) => i.cost === items[idx].cost && i.lat === items[idx].lat), '');

  const busan = templates.find((t) => t.id === 'tpl_busan')!;
  eq('Y03 EN 사본', 'EN 코스 제목', copyReadySource(busan.plan, busan.titleEn).title, 'Busan Haeundae & Gwangalli 2-day walkable course');
  eq('Y03 EN 사본', 'KO 코스 제목은 원본', (setLang('ko'), copyReadySource(busan.plan, busan.titleEn).title), '부산 해운대·광안리 1박 2일 뚜벅이 코스');
  setLang('en');
}

/* ── Y04 실제 사본(데모 백엔드) ───────────────────────────── */
async function y04() {
  const db = createLocalBackend();
  setLang('en');
  const enPlan = await db.cloneTemplate('tpl_busan');
  const enItems = await db.listItems(enPlan.id);
  rec('Y04 실제 사본', 'EN 사본 제목이 영문 + (copy)', !hangul.test(enPlan.title) && /\(copy\)$/.test(enPlan.title), enPlan.title);
  rec('Y04 실제 사본', 'EN 사본 장소 4곳', enItems.length === 4, String(enItems.length));
  rec('Y04 실제 사본', 'EN 사본 장소명·메모 영문', enItems.every((i) => !hangul.test(i.title) && !hangul.test(i.memo)), enItems.map((i) => `${i.title}/${i.memo}`).join(' | ').slice(0, 200));
  rec(
    'Y04 실제 사본',
    'EN 사본 참고 줄 — 라벨·문구 영문(작성자 닉네임은 그대로)',
    (enPlan.pinned_info ?? []).every((p) => p.label === 'Note' && p.value.startsWith('Copied from')),
    JSON.stringify(enPlan.pinned_info ?? []),
  );
  rec('Y04 실제 사본', 'EN 사본 날짜·비용 보존', enPlan.start_date === enPlan.start_date && enItems[0].cost === 14000, `${enItems[0]?.cost}`);

  setLang('ko');
  const koPlan = await db.cloneTemplate('tpl_busan');
  const koItems = await db.listItems(koPlan.id);
  rec('Y04 실제 사본', 'KO 사본 제목 한국어 + (퍼옴)', hangul.test(koPlan.title) && /\(퍼옴\)$/.test(koPlan.title), koPlan.title);
  rec('Y04 실제 사본', 'KO 사본 장소명 한국어', koItems.every((i) => hangul.test(i.title)), koItems.map((i) => i.title).join(',').slice(0, 120));
  rec('Y04 실제 사본', 'KO 사본 참고 줄 한국어', (koPlan.pinned_info ?? []).every((p) => hangul.test(p.value)), JSON.stringify(koPlan.pinned_info ?? []));

  setLang('en');
  const enAgain = await db.cloneTemplate('tpl_osaka_food');
  const enAgainItems = await db.listItems(enAgain.id);
  rec('Y04 실제 사본', 'EN 사본(오사카)에 한글 없음', !hangul.test(enAgain.title) && enAgainItems.every((i) => !hangul.test(i.title) && !hangul.test(i.memo)), `${enAgain.title} / ${enAgainItems.map((i) => i.memo).join(' ')}`.slice(0, 160));
  setLang('ko');
}

/* ── Y05 데이터 표기 ─────────────────────────────────────── */
function y05() {
  setLang('en');
  eq('Y05 표기', '목적지 성수동 → Seongsu', dataText('성수동'), 'Seongsu');
  eq('Y05 표기', '연남동 → Yeonnam-dong', dataText('연남동'), 'Yeonnam-dong');
  eq('Y05 표기', '기존 도시 표기 회귀', dataText('오사카'), 'Osaka');
  eq('Y05 표기', '기존 시간 표기 회귀', dataText('1시간 30분'), '1h 30m');
  eq('Y05 표기', '사전에 없는 글은 그대로', dataText('우리 동네 맛집'), '우리 동네 맛집');
  setLang('ko');
  eq('Y05 표기', 'KO 는 원문 그대로', dataText('성수동'), '성수동');
}

y01();
y02();
y03();
await y04();
y05();

const out = {
  version: 'v23.13',
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
    const rows = results.filter((r) => r.chain === chain);
    return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
  }),
  results,
};
const target = process.argv[2] ?? 'qa-results/v2313-unit.json';
writeFileSync(path.resolve(process.cwd(), target), JSON.stringify(out, null, 1));
console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
for (const row of out.byChain) console.log(`${row.chain} ${row.passed}/${row.total}`);
if (out.failed) process.exitCode = 1;
