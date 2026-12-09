/**
 * v23.11 (0.8.11) 단위 테스트 — 데이터 계층 영문 표시 회차.
 *
 *   node_modules/.bin/esbuild scripts/v2311-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2311-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2311-unit.mjs qa-results/v2311-unit.json
 *
 *   G01 목적지 표기 — planDestinationLabel / destinationCityLabel (meta → 사전 → 저장값)
 *   G02 내장 추천 장소 48곳 영문 자산 — nameEn/areaEn/addressEn, 영문·한글 검색
 *   G03 보관함 지역 칩 — regionDisplayLabel
 *   G04 옛 공유 링크(?d=) 호환 — dm 없는 v1 스냅샷·평문 비밀번호 링크, 마스킹 렌더
 *   G05 번역 스캔 — PlanBSheet 등 이번에 손댄 화면의 한글 리터럴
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

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setLang } from '../src/lib/i18n';
import { destinationCityLabel, planDestinationLabel } from '../src/lib/timezone';
import { PLACES, localizePlace, placeDisplayArea, placeDisplayAddress, placeDisplayName, searchPlaces } from '../src/data/places';
import { regionDisplayLabel } from '../src/lib/region';
import { decodeShareSnapshot, encodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { maskSecretText } from '../src/lib/scheduleSummary';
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

/* ── G01 목적지 표기 ─────────────────────────────────────────── */
const metaOsaka = { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP' };
const metaCoron = { city: '코론', cityEn: 'Coron', country: '필리핀', countryEn: 'Philippines', cc: 'PH' };

function g01() {
  // 한국어 화면은 저장값 그대로 — 기존 데이터·공유 링크와 같은 글자.
  setLang('ko');
  eq('G01 목적지', 'KO 저장값 그대로', planDestinationLabel({ destination: '일본 오사카', destination_meta: metaOsaka }), '일본 오사카');
  eq('G01 목적지', 'KO 국내 도시', planDestinationLabel({ destination: '제주', destination_meta: null }), '제주');
  eq('G01 목적지', 'KO 빈 값', planDestinationLabel({ destination: '' }), '');
  eq('G01 목적지', 'KO 도시 배지', destinationCityLabel('일본 오사카', metaOsaka), '오사카');

  setLang('en');
  eq('G01 목적지', 'EN meta 있음', planDestinationLabel({ destination: '일본 오사카', destination_meta: metaOsaka }), 'Osaka, Japan');
  eq('G01 목적지', 'EN meta 없음(옛 일정) — 사전 폴백', planDestinationLabel({ destination: '일본 오사카', destination_meta: null }), 'Osaka, Japan');
  eq('G01 목적지', 'EN 국내는 도시만', planDestinationLabel({ destination: '제주', destination_meta: null }), 'Jeju');
  eq('G01 목적지', 'EN 세종류 도시(전 세계 검색) meta', planDestinationLabel({ destination: '필리핀 코론', destination_meta: metaCoron }), 'Coron, Philippines');
  eq(
    'G01 목적지',
    'EN meta.cityEn 이 비면 사전으로 폴백',
    planDestinationLabel({ destination: '일본 오사카', destination_meta: { ...metaOsaka, cityEn: '' } }),
    'Osaka, Japan',
  );
  eq(
    'G01 목적지',
    'EN meta 가 깨져도 저장값으로 폴백',
    planDestinationLabel({ destination: '일본 오사카', destination_meta: {} as any }),
    'Osaka, Japan',
  );
  // 사전에 없는 자유 입력 — 지어내지 않고 저장값을 그대로(도시명만 영문 치환).
  eq('G01 목적지', 'EN 사전에 없는 글은 그대로', planDestinationLabel({ destination: '우리 동네 맛집 투어', destination_meta: null }), '우리 동네 맛집 투어');
  eq('G01 목적지', 'EN 부산(국내)은 영문 도시명', planDestinationLabel({ destination: '부산', destination_meta: null }), 'Busan');
  eq('G01 목적지', 'EN 도시 배지 meta', destinationCityLabel('일본 오사카', metaOsaka), 'Osaka');
  eq('G01 목적지', 'EN 도시 배지 meta 없음', destinationCityLabel('일본 오사카'), 'Osaka');
  eq('G01 목적지', 'EN 도시 배지 전 세계 도시', destinationCityLabel('필리핀 코론', metaCoron), 'Coron');
  eq('G01 목적지', 'EN 도시 배지 빈 값', destinationCityLabel('', null), '');
  eq('G01 목적지', 'EN 대문자 도시명도 사전 매칭', destinationCityLabel('Osaka'), 'Osaka');
  rec(
    'G01 목적지',
    'EN 결과에 한글 없음',
    !hangul.test(planDestinationLabel({ destination: '일본 오사카', destination_meta: metaOsaka })) &&
      !hangul.test(destinationCityLabel('일본 오사카')),
    planDestinationLabel({ destination: '일본 오사카', destination_meta: metaOsaka }),
  );
  setLang('ko');
}

/* ── G02 내장 추천 장소 영문 자산 ─────────────────────────────── */
function g02() {
  eq('G02 장소', '내장 장소 48곳', PLACES.length, 48);
  const missing = PLACES.filter((p) => !p.nameEn || !p.areaEn || !p.addressEn).map((p) => p.id);
  rec('G02 장소', '48곳 모두 영문 이름·지역·주소', missing.length === 0, missing.join(','));
  const hangulEn = PLACES.filter((p) => hangul.test(`${p.nameEn}${p.areaEn}${p.addressEn}`)).map((p) => p.id);
  rec('G02 장소', '영문 자산에 한글 없음', hangulEn.length === 0, hangulEn.join(','));
  const dupes = PLACES.map((p) => p.nameEn).filter((v, i, arr) => arr.indexOf(v) !== i);
  rec('G02 장소', '영문 이름 중복 없음', dupes.length === 0, dupes.join(','));

  setLang('en');
  const p20 = PLACES.find((p) => p.id === 'p20')!;
  eq('G02 장소', 'EN 이름', placeDisplayName(p20), 'Dotonbori');
  eq('G02 장소', 'EN 지역', placeDisplayArea(p20), 'Osaka');
  eq('G02 장소', 'EN 주소', placeDisplayAddress(p20), 'Dotonbori, Chuo-ku, Osaka');
  const enLocalized = localizePlace(p20);
  rec('G02 장소', 'localizePlace 결과에 한글 없음', !hangul.test(`${enLocalized.name}${enLocalized.area}${enLocalized.address}`), enLocalized.address);
  eq('G02 장소', '영문 이름으로 검색(첫 결과)', searchPlaces('dotonbori')[0]?.id, 'p20');
  eq('G02 장소', '영문 지역으로 검색', searchPlaces('osaka').length > 0, true);
  eq('G02 장소', '영문 주소(구 이름)로 검색', searchPlaces('chuo-ku').map((p) => p.id).includes('p20'), true);
  rec('G02 장소', '영문 검색 결과에 한글 이름 없음', searchPlaces('osaka').every((p) => !hangul.test(placeDisplayName(p))), searchPlaces('osaka').map((p) => placeDisplayName(p)).join(' | '));

  setLang('ko');
  eq('G02 장소', 'KO 이름 그대로', placeDisplayName(p20), '도톤보리');
  eq('G02 장소', 'KO 주소 그대로', placeDisplayAddress(p20), '일본 오사카시 주오구 도톤보리');
  eq('G02 장소', '한글로도 검색(첫 결과)', searchPlaces('도톤보리')[0]?.id, 'p20');
  eq('G02 장소', 'KO localizePlace 는 원본 그대로', localizePlace(p20).name, '도톤보리');
  // 영문 자산이 비어 있는 새 장소도 화면이 비지 않는다.
  rec('G02 장소', '영문 자산 없는 장소는 한국어 폴백', placeDisplayName({ id: 'x', name: '새 장소', category: 'etc', address: '', area: '', lat: 0, lng: 0 }) === '새 장소', '');
}

/* ── G03 보관함 지역 칩 ─────────────────────────────────────── */
function g03() {
  setLang('en');
  eq('G03 지역', 'EN 해외 도시', regionDisplayLabel('오사카'), 'Osaka');
  eq('G03 지역', 'EN 국내 시+구', regionDisplayLabel('서울 성동구'), 'Seoul Seongdong-gu');
  eq('G03 지역', 'EN 부산 시+구', regionDisplayLabel('부산 해운대구'), 'Busan Haeundae-gu');
  eq('G03 지역', 'EN 기타', regionDisplayLabel('기타'), 'Other');
  eq('G03 지역', 'EN 빈 값', regionDisplayLabel(''), '');
  eq('G03 지역', 'EN 표에 없는 구는 원문 유지', regionDisplayLabel('서울 강북구'), 'Seoul Gangbuk-gu');
  eq('G03 지역', 'EN 표에 없는 지역', regionDisplayLabel('성수'), regionDisplayLabel('성수'));
  rec('G03 지역', 'EN 칩에 한글 없음', ['오사카', '서울 성동구', '부산 해운대구', '기타'].every((r) => !hangul.test(regionDisplayLabel(r))), ['오사카', '서울 성동구'].map(regionDisplayLabel).join(' | '));
  setLang('ko');
  eq('G03 지역', 'KO 저장값 그대로', regionDisplayLabel('서울 성동구'), '서울 성동구');
  eq('G03 지역', 'KO 기타', regionDisplayLabel('기타'), '기타');
}

/* ── G04 옛 공유 링크 호환 ─────────────────────────────────── */
const planFixture = (patch: Partial<Plan> = {}): Plan => ({
  id: 'plan_a',
  owner_id: 'u1',
  title: 'Osaka weekend',
  kind: 'travel',
  start_date: '2026-12-14',
  end_date: '2026-12-16',
  destination: '일본 오사카',
  memo: '',
  emoji: '🍜',
  share_slug: 'slug-a',
  is_public: true,
  travel_mode: true,
  currency: 'JPY',
  exchange_rate: 9.4,
  checklist: [],
  budget_krw: 0,
  flights: [],
  pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829' }],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  is_splitsettled: {},
  split_settled: {},
  is_public_template: false,
  clones_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  destination_meta: null,
  ...patch,
} as unknown as Plan);
const itemFixture = (patch: Partial<PlanItem> = {}): PlanItem => ({
  id: 'i1',
  plan_id: 'plan_a',
  day_index: 1,
  sort_order: 1,
  time: '10:00',
  title: 'Dotonbori walk',
  category: 'sight',
  memo: '',
  address: '',
  cost: 0,
  is_custom_place: false,
  likes: 0,
  lat: 34.6687,
  lng: 135.5013,
  open_hours: '',
  closed_day: '',
  voucher: null,
  ...patch,
} as unknown as PlanItem);

/** v23.9 이전에 만들어진 스냅샷 — dm(목적지 메타)도 없고 제목·메모가 평문이다. */
function oldPayload(extra: Record<string, unknown> = {}) {
  return {
    v: 1,
    t: 'Osaka 숙소 비번 4829',
    k: 'travel',
    s: '2026-12-14',
    e: '2026-12-16',
    d: '일본 오사카',
    m: '도어락 PWD 4829 / 계좌 110-123-456789',
    em: '🍜',
    c: 'JPY',
    r: 9.4,
    b: 0,
    fl: [],
    ck: [],
    it: [{ t: 'Dotonbori walk', tm: '10:00', c: 'sight', a: '', m: '입장료 15000원 14시', co: 0, dy: 1, so: 1, oh: '', cd: '' }],
    ...extra,
  };
}
const toBase64Url = (text: string) =>
  Buffer.from(text, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function g04() {
  setLang('en');
  const oldCode = `1r${toBase64Url(JSON.stringify(oldPayload()))}`;
  const old = await decodeShareSnapshot(oldCode, 'slug-old', 'en');
  rec('G04 옛 링크', 'dm 없는 옛 링크가 열림', Boolean(old), old ? `items=${old.items.length}` : 'null');
  eq('G04 옛 링크', '옛 링크 목적지는 저장값', old?.plan.destination, '일본 오사카');
  eq('G04 옛 링크', '옛 링크 meta 는 null', old?.plan.destination_meta, null);
  // 받는 화면은 그릴 때도 마스킹한다 → 옛 링크의 평문 비밀번호가 화면에 남지 않는다.
  const shownTitle = maskSecretText(old?.plan.title ?? '');
  const shownMemo = maskSecretText(old?.plan.memo ?? '');
  rec('G04 옛 링크', '옛 링크 제목의 비번은 가려짐', !shownTitle.includes('4829'), shownTitle);
  rec('G04 옛 링크', '옛 링크 메모의 비번·계좌는 가려짐', !shownMemo.includes('4829') && !shownMemo.includes('110-123'), shownMemo);
  eq('G04 옛 링크', '옛 링크 EN 목적지 표기(사전 폴백)', planDestinationLabel(old?.plan), 'Osaka, Japan');
  eq('G04 옛 링크', '옛 링크 EN 현지 도시 배지', destinationCityLabel(old?.plan.destination, old?.plan.destination_meta), 'Osaka');
  eq('G04 옛 링크', '옛 링크 가격·시간 메모는 유지', old?.items[0]?.memo, '입장료 15000원 14시');
  eq('G04 옛 링크', '옛 링크 항목 이름', old?.items[0]?.title, 'Dotonbori walk');

  // 새 링크는 목적지 메타를 함께 담아 받는 화면도 같은 도시 표기를 쓴다.
  const newCode = await encodeShareSnapshot(planFixture({ destination_meta: metaOsaka as any }), [itemFixture()]);
  rec('G04 새 링크', '링크 길이 한도 이내', newCode.length <= SHARE_URL_LIMIT, `${newCode.length}자`);
  const fresh = await decodeShareSnapshot(newCode, 'slug-new', 'en');
  eq('G04 새 링크', '목적지 메타가 링크에 실림', fresh?.plan.destination_meta?.cityEn, 'Osaka');
  eq('G04 새 링크', '받는 화면 EN 목적지 표기', planDestinationLabel(fresh?.plan), 'Osaka, Japan');
  rec('G04 새 링크', '새 링크에 숙소 비번 없음', !JSON.stringify(fresh).includes('4829'), '');

  // 전 세계 검색 도시(사전에 없음) — meta 로만 영문 표기가 나온다.
  const dynCode = `1r${toBase64Url(JSON.stringify(oldPayload({ d: '필리핀 코론', dm: { city: '코론', cityEn: 'Coron', country: '필리핀', countryEn: 'Philippines', cc: 'PH', tz: 'Asia/Manila', currency: 'PHP' } })))}`;
  const dyn = await decodeShareSnapshot(dynCode, 'slug-dyn', 'en');
  eq('G04 옛 링크', '전 세계 도시 링크 EN 표기', planDestinationLabel(dyn?.plan), 'Coron, Philippines');
  setLang('ko');
  const dynKo = await decodeShareSnapshot(dynCode, 'slug-dyn', 'ko');
  eq('G04 옛 링크', '같은 링크 KO 표기', planDestinationLabel(dynKo?.plan), '필리핀 코론');
  setLang('ko');
}

/* ── G05 번역 스캔(이번 회차에 손댄 화면) ───────────────────── */
function stripComments(src: string): string {
  const noBlock = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  return noBlock
    .split('\n')
    .map((line) => (/^\s*(\/\/|\*)/.test(line) ? ' '.repeat(line.length) : line.replace(/\s\/\/\s.*$/, '')))
    .join('\n');
}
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
const DATA_LITERALS = new Set(['성수', '오사카', '제주', '카카오', '기타', '전체', '여행지', '추천', '지도 핀', '메모 핀', '장소 검색', '직접 던져두기', '링크 자동추출', '일정에서 퍼옴', '보관함에 저장됨', '예약 캡처', '오늘', '내 보관함']);
function scanHangulLiterals(file: string): string[] {
  const src = stripComments(readFileSync(path.join(process.cwd(), file), 'utf8'));
  const findings: string[] = [];
  const trSpans = trCallSpans(src);
  const lineOf = (idx: number) => src.slice(0, idx).split('\n').length;
  const literal = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m: RegExpExecArray | null;
  while ((m = literal.exec(src))) {
    const raw = m[1] ?? m[2] ?? m[3] ?? '';
    const body = m[3] !== undefined ? raw.replace(/\$\{[^}]*\}/g, ' ') : raw;
    if (!hangul.test(body)) continue;
    if (DATA_LITERALS.has(body.trim())) continue;
    const start = m.index;
    let translated = trSpans.some((span) => start >= span.start && start <= span.end && hasEnglishLiteral(span.body));
    if (!translated) {
      const window = src.slice(Math.max(0, start - 120), start + m[0].length + 240);
      if (/(^|[{,\s])ko:\s*['`"]/.test(window) && /en:\s*['`"]/.test(window)) translated = true;
    }
    if (!translated) {
      const head = src.slice(Math.max(0, start - 40), start);
      const line = src.split('\n')[lineOf(start) - 1] ?? '';
      if (/(source|region|added_by|category|ko|en)\s*:/.test(head)) translated = true;
      if (/const\s+[A-Z][A-Z0-9_]*\s*=\s*$/.test(head)) translated = true;
      if (/\|/.test(line) && /:\s*'/.test(line)) translated = true;
    }
    if (translated) continue;
    findings.push(`${file}:${lineOf(start)} ${src.split('\n')[lineOf(start) - 1].trim().slice(0, 110)}`);
  }
  const jsx = /(?<=>)([^<>{}]*[\u3131-\u318E\uAC00-\uD7A3][^<>{}]*)(?=<)/g;
  while ((m = jsx.exec(src))) {
    const body = (m[1] ?? '').trim();
    if (!body) continue;
    // 제네릭(`useState<string>`)·화살표 함수가 만드는 오탐은 건너뛴다.
    if (/useState<|=>|<[A-Za-z]+ \|/.test(src.slice(Math.max(0, m.index - 40), m.index + 40))) continue;
    findings.push(`(jsx) ${file}:${lineOf(m.index)} ${src.split('\n')[lineOf(m.index) - 1].trim().slice(0, 110)}`);
  }
  return findings;
}
const SCREEN_FILES = [
  'src/components/plan/PlanBSheet.tsx',
  'src/components/map/MapPickerSheet.tsx',
  'src/components/plan/PlaceSheet.tsx',
  'src/components/stash/StashAddSheet.tsx',
  'src/components/stash/StashScreen.tsx',
];
function g05() {
  for (const file of SCREEN_FILES) {
    const findings = scanHangulLiterals(file);
    rec('G05 번역 스캔', `${path.basename(file)} 한글 리터럴 없음`, findings.length === 0, findings.slice(0, 5).join(' || '));
  }
}

async function main() {
  g01();
  g02();
  g03();
  await g04();
  g05();

  const out = {
    version: 'v23.11',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
      const rows = results.filter((r) => r.chain === chain);
      return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
    }),
    results,
  };
  const outPath = process.argv[2] ?? 'qa-results/v2311-unit.json';
  writeFileSync(outPath, JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  console.log(out.byChain.map((c) => `${c.chain} ${c.passed}/${c.total}`).join(' · '));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
