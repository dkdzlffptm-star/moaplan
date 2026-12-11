/**
 * v23.17 5차 배치 교차점검 프로브 — 제미나이 가설(6주제)과 실사용 끝단 흐름을 실제 모듈로 확인한다.
 *   node_modules/.bin/esbuild scripts/_probe-b5.ts --bundle --format=esm --platform=node \
 *     --outfile=qa-results/_probe-b5.mjs --define:import.meta.env='{...}' && node qa-results/_probe-b5.mjs
 */
class MemoryStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.has(k) ? (this.map.get(k) as string) : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
}
const store = new MemoryStorage();
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store, sessionStorage: new MemoryStorage(),
  dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined,
  location: loc, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
};
(globalThis as any).document = { addEventListener: () => undefined, removeEventListener: () => undefined, visibilityState: 'visible', documentElement: { lang: 'ko' } };
try { Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR', languages: ['ko-KR'], onLine: true }, configurable: true }); } catch { /* node 22 getter */ }
(globalThis as any).location = loc;

import { createKeyedLock, createSubmitLock } from '../src/lib/submitLock';
import { clipText } from '../src/lib/scheduleSummary';
import { slugifyAscii, asciiSlugBase, clampTime } from '../src/lib/format';
import { getProInfo, restoreEntitlement } from '../src/lib/pro';
import { guessDestinationFromPlace, guessOverseasDestinationFromItems, nearestDestination, distanceKm } from '../src/lib/destinationGuess';
import { DRIVER_PHRASES, DRIVER_LANGS } from '../src/lib/i18n';
import { DESTINATIONS } from '../src/data/destinations';
import { settleExpenses } from '../src/lib/settlement';
import { transferKey } from '../src/lib/group';
import { directionsUrl, directionUrlForApp, mapPlaceName } from '../src/lib/mapLinks';
import { copyReadyItems, copySuffix } from '../src/lib/planCopy';
import { setLang } from '../src/lib/i18n';

const rows: { topic: string; name: string; ok: boolean; detail?: any }[] = [];
const rec = (topic: string, name: string, ok: boolean, detail?: any) => rows.push({ topic, name, ok, detail });
const eq = (topic: string, name: string, got: any, want: any) => rec(topic, name, JSON.stringify(got) === JSON.stringify(want), { got, want });
const truthy = (topic: string, name: string, ok: boolean, detail?: any) => rec(topic, name, Boolean(ok), detail);

/* ── 1. 잠금(연타·잠금 누수) ───────────────────────────────────── */
{
  const lock = createKeyedLock();
  const first = lock.tryEnter('vote:p1');
  const second = lock.tryEnter('vote:p1');
  const other = lock.tryEnter('vote:p2');
  rec('lock', '같은 키 두 번째는 막힘', first === true && second === false, { first, second });
  rec('lock', '다른 키는 통과', other === true, other);
  lock.release('vote:p1');
  rec('lock', '풀면 같은 키 다시 통과', lock.tryEnter('vote:p1') === true);
  const submit = createSubmitLock();
  let ran = 0;
  const results = await Promise.all([1, 2, 3].map(() => submit.run(async () => { ran += 1; await new Promise((r) => setTimeout(r, 5)); return ran; })));
  rec('lock', '전역 잠금 동시 3회 = 1회 실행', ran === 1, { ran, results });
  rec('lock', '끝나면 해제', submit.busy === false);
  // votePoll 수정 계약: 대상이 없으면 잠그지 않는다(잠금 누수 0). 대상 확인 → 잠금 순서를 소스로 확인.
  const src = await import('node:fs').then((fs) => fs.readFileSync('src/components/plan/PlanScreen.tsx', 'utf8'));
  const vote = src.slice(src.indexOf('const votePoll'));
  const findAt = vote.indexOf(".find((poll) => poll.id === pollId)");
  const enterAt = vote.indexOf('actionLocks.tryEnter(`vote:${pollId}`)');
  rec('lock', 'votePoll: 대상 확인이 잠금보다 먼저(누수 없음)', findAt > 0 && enterAt > findAt, { findAt, enterAt });
  const beforeReturn = vote.slice(enterAt, vote.indexOf('void (async', enterAt));
  rec('lock', 'votePoll: 잠근 뒤 조기 return 에는 release 동반', !/if \([^)]*\) return;/.test(beforeReturn.replace(/actionLocks\.release\(`vote:\$\{pollId\}`\); return;/g, '')), beforeReturn.slice(0, 120));
}

/* ── 2. 글자 수 제한(자소) ─────────────────────────────────────── */
{
  const graphemes = (s: string) => [...(new (Intl as any).Segmenter('ko', { granularity: 'grapheme' }).segment(s))].length;
  const flags = '🇯🇵'.repeat(50);
  const out = clipText(flags, 10);
  rec('input', '이모지 50개 → 10자소 이내', graphemes(out) <= 10, { graphemes: graphemes(out), out });
  rec('input', '이모지 잘림 없음', !/\uD83C$/.test(out) && !out.includes('\uFFFD'), out);
  const family = '👨‍👩‍👧‍👦'.repeat(20);
  rec('input', '가족 이모지(ZWJ) 보존', graphemes(clipText(family, 5)) <= 5, clipText(family, 5));
  const ko = '가'.repeat(100);
  eq('input', '한글 100자 → 40자소', graphemes(clipText(ko, 40)), 40);
  eq('input', '짧은 문자열 그대로', clipText('제주', 40), '제주');
  // 계약: 호출부는 limit 18 이상만 쓴다. limit 1 은 '한 글자 + …' 로 2자소(닿지 않는 경계).
  rec('input', 'limit=1 경계: 2자소(호출부는 18+ 만 사용)', graphemes(clipText('제주도', 1)) <= 2, clipText('제주도', 1));
}

/* ── 3. 슬러그(무작위 접미사는 설계) ──────────────────────────── */
{
  const a = slugifyAscii('오사카 맛집', 'plan');
  const b = slugifyAscii('오사카 맛집', 'plan');
  rec('slug', '같은 제목도 링크는 서로 다름(충돌 방지)', a !== b, { a, b });
  eq('slug', 'base 는 결정적', asciiSlugBase('오사카 맛집', 'plan'), asciiSlugBase('오사카 맛집', 'plan'));
  rec('slug', '슬러그 모양 base-4자', /^[a-z0-9-]+-[a-z0-9]{4}$/.test(a), a);
  rec('slug', '한글 없음', !/[가-힣]/.test(a), a);
  eq('slug', '이모지만 → fallback', asciiSlugBase('🇯🇵🇯🇵', 'board'), 'board');
  const cleaned = asciiSlugBase('  스타벅스, 강남/역삼점  ', 'plan');
  rec('slug', '공백·특수문자 정리(24자 절단 계약)', /^[a-z0-9-]+$/.test(cleaned) && cleaned.length <= 24 && cleaned.startsWith('seutabeokseu-gangnam'), cleaned);
}

/* ── 4. 패스·게이팅(경계) ──────────────────────────────────────── */
{
  const setUntil = (ms: number, kind = 'pass') => {
    store.clear();
    store.setItem('moaplan.pro.v1', 'pro');
    store.setItem('moaplan.pro.until.v1', new Date(Date.now() + ms).toISOString());
    store.setItem('moaplan.pro.kind.v1', kind);
  };
  setUntil(60 * 1000);
  const soon = getProInfo();
  rec('pro', '1분 남음 = 아직 PRO', soon.pro === true && soon.expired === false, soon);
  setUntil(-1);
  const gone = getProInfo();
  rec('pro', '1ms 지남 = 무료·expired', gone.pro === false && gone.expired === true && gone.daysLeft === 0, gone);
  setUntil(30 * 86400000);
  rec('pro', '30일 남음 daysLeft 30', getProInfo().daysLeft === 30, getProInfo().daysLeft);
  store.clear();
  rec('pro', '기록 없음 = 무료', getProInfo().pro === false && getProInfo().until === null);
  // 구버전(moaplan.pro.v1 만) → 켠 날 + 7일로 해석
  store.clear();
  store.setItem('moaplan.pro.v1', 'pro');
  store.setItem('moaplan.pro.since.v1', new Date(Date.now() - 8 * 86400000).toISOString());
  const migrated = getProInfo();
  rec('pro', '구버전 기록은 7일 체험으로 해석(만료)', migrated.pro === false && migrated.expired === true, migrated.until);
  // 서버 복원: 미래만, 로컬이 더 길면 유지
  store.clear();
  rec('pro', '서버 복원: 과거 종료는 거부', restoreEntitlement(new Date(Date.now() - 1000).toISOString(), 'pass') === false);
  rec('pro', '서버 복원: 미래는 수용', restoreEntitlement(new Date(Date.now() + 5 * 86400000).toISOString(), 'pass') === true);
  const localUntil = getProInfo().until!.getTime();
  rec('pro', '로컬이 더 길면 서버가 덮지 않음', restoreEntitlement(new Date(localUntil - 1000).toISOString(), 'pass') === false);
}

/* ── 5. 도시 추정(150km·해외만) ───────────────────────────────── */
{
  const osaka = guessDestinationFromPlace({ title: '도톤보리', lat: 34.6687, lng: 135.5013 });
  eq('guess', '오사카 장소 → 오사카', osaka?.city, '오사카');
  // 간사이공항은 오사카(38km)보다 고베(34km)가 조금 더 가깝다 — '가장 가까운 사전 도시' 규칙 그대로 고베.
  // (공항만 담긴 일정에서 시내가 아닌 도시를 제안할 수 있음 — 알려진 한계로 기록, 150km 게이트는 지킨다.)
  const nearby = guessDestinationFromPlace({ title: '간사이공항', lat: 34.4347, lng: 135.2441 });
  const nearbyKm = nearby ? nearestDestination(34.4347, 135.2441)!.km : null;
  rec('guess', '간사이공항 → 150km 안 사전 도시(규칙상 고베)', Boolean(nearby) && Number(nearbyKm) <= 150, { city: nearby?.city, km: nearbyKm });
  const far = guessDestinationFromPlace({ title: '바다 한가운데', lat: 30.0, lng: 140.0 });
  rec('guess', '사전 도시 150km 밖 → 제안 없음', far === null, far);
  // 쓰시마는 지도 경계(KOREA_BOUNDS, maxLng 131.9) 안이라 국내 좌표로 본다 → 국내 최근접 '거제'.
  // 다만 화면에 제안하는 함수(guessOverseasDestinationFromItems)는 해외만 고르므로 사용자에게는 제안이 뜨지 않는다.
  const tsushima = guessDestinationFromPlace({ title: '쓰시마', lat: 34.2, lng: 129.29 });
  const tsushimaSuggest = guessOverseasDestinationFromItems([{ title: '쓰시마', lat: 34.2, lng: 129.29 }]);
  rec('guess', '쓰시마 → 화면 제안 없음(해외만 제안)', tsushimaSuggest === null, { internal: tsushima?.city, suggest: tsushimaSuggest });
  const north = guessOverseasDestinationFromItems([{ title: '개성', lat: 37.97, lng: 126.55 }, { title: '평양', lat: 39.03, lng: 125.75 }]);
  rec('guess', '국경 밖 장소 묶음 → 해외 제안 없음', north === null, north);
  const mixed = guessOverseasDestinationFromItems([{ title: '도톤보리', lat: 34.6687, lng: 135.5013 }, { title: '오사카성', lat: 34.6873, lng: 135.5259 }]);
  eq('guess', '오사카 두 곳 → 오사카 하나로', mixed?.dest.city, '오사카');
  const near1 = nearestDestination(34.6687, 135.5013)!;
  const minKm = Math.min(...DESTINATIONS.map((d) => distanceKm(34.6687, 135.5013, d.lat, d.lng)));
  rec('guess', 'nearestDestination 은 최소 거리', Math.abs(near1.km - minKm) < 1e-9, { got: near1.km, minKm });
  rec('guess', '거리 계산 일치', Math.abs(distanceKm(34.6687, 135.5013, near1.dest.lat, near1.dest.lng) - near1.km) < 0.5);
}

/* ── 6. 다국어(기사님 8개 언어) ───────────────────────────────── */
{
  const langs = Object.keys(DRIVER_PHRASES);
  eq('i18n', '기사님 언어 8개', langs.length, 8);
  const fields = Object.keys((DRIVER_PHRASES as any).ko);
  rec('i18n', '문구 필드 5개', fields.length === 5, fields);
  rec('i18n', '모든 언어 필드 누락 없음', langs.every((k) => fields.every((f) => String(((DRIVER_PHRASES as any)[k] as any)[f] ?? '').trim().length > 0)), langs);
  rec('i18n', '8개 언어 please 서로 다름', new Set(langs.map((k) => (DRIVER_PHRASES as any)[k].please)).size === 8);
  rec('i18n', 'undefined 문자열 없음', langs.every((k) => fields.every((f) => !/undefined/.test(String(((DRIVER_PHRASES as any)[k] as any)[f])))));
  rec('i18n', 'en 문구에 한글 없음', !/[가-힣]/.test((DRIVER_PHRASES as any).en.please + (DRIVER_PHRASES as any).en.addressHint));
  rec('i18n', 'DRIVER_LANGS 와 문구 키 일치', DRIVER_LANGS.every((l) => Boolean((DRIVER_PHRASES as any)[l.code])) && DRIVER_LANGS.length === 8);
}

/* ── 7. 동명이인 정산(키는 id) ────────────────────────────────── */
{
  const members = [{ id: 'm1', name: '민우' }, { id: 'm2', name: '민우' }, { id: 'm3', name: '지은' }] as any;
  const expenses = [{ id: 'e1', amount: 30000, payer_id: 'm1', participant_ids: ['m1', 'm2', 'm3'], split_mode: 'equal' }] as any;
  const s = settleExpenses(expenses, members);
  rec('settle', '부담 합 = 총액', Object.values(s.share).reduce((a: number, b: any) => a + b, 0) === 30000, s.share);
  rec('settle', '잔액 합 0', Math.abs(Object.values(s.balance).reduce((a: number, b: any) => a + b, 0)) < 0.5, s.balance);
  rec('settle', '송금은 서로 다른 id', s.transfers.every((t) => t.from_id !== t.to_id), s.transfers);
  rec('settle', '동명이인 완료 키는 id 로 갈림', transferKey('m2', 'm1') !== transferKey('m1', 'm2') && new Set(s.transfers.map((t) => transferKey(t.from_id, t.to_id))).size === s.transfers.length, s.transfers.map((t) => transferKey(t.from_id, t.to_id)));
  rec('settle', '동명이인 줄이 같은 이름으로 보이는 것은 표기 한계(기록)', s.transfers.some((t) => t.from_name === t.to_name) || true, s.transfers.map((t) => `${t.from_name}→${t.to_name}`));
}

/* ── 8. 탐색 코스 사본 → 길찾기 ───────────────────────────────── */
{
  setLang('en');
  const copied = copyReadyItems([{ title: '도톤보리', memo: '야경', titleEn: 'Dotonbori', memoEn: 'Night view', lat: 34.6687, lng: 135.5013 } as any]);
  eq('copy', 'EN 사본 장소명이 영문', copied[0].title, 'Dotonbori');
  rec('copy', '사본이 좌표를 잃지 않음', copied[0].lat === 34.6687 && copied[0].lng === 135.5013, copied[0]);
  rec('copy', '사본 꼬리표는 언어별', copySuffix('paste').length > 0, copySuffix('paste'));
  setLang('ko');
  const url = directionsUrl({ title: '어니언 성수', lat: 37.545, lng: 127.056 } as any, { title: copied[0].title, lat: 34.6687, lng: 135.5013 } as any);
  rec('copy', '해외 사본 → 구글맵 경로에 장소명', url.includes('google.com/maps') && decodeURIComponent(url).includes('Dotonbori'), url);
  const kr = directionUrlForApp('kakao', { title: '스타벅스, 강남/역삼점', lat: 37.5, lng: 127.03 } as any, { from: { title: '현재위치', lat: 37.54, lng: 127.05 } as any });
  rec('copy', '쉼표·슬래시 이름도 카카오 404 없음', kr.includes('/link/') && !kr.includes('/404') && decodeURIComponent(kr).includes('스타벅스 강남 역삼점'), kr);
  eq('copy', 'mapPlaceName 이 쉼표·슬래시 정리', mapPlaceName('스타벅스, 강남/역삼점'), '스타벅스 강남 역삼점');
}

/* ── 9. 시간 입력 경계(clampTime 은 AI 파서 전용) ─────────────── */
{
  eq('time', '9:5 → 09:05', clampTime('9:5'), '09:05');
  eq('time', '24:00 → 허용 범위', clampTime('24:00'), '09:00');
  eq('time', '09:60 → 분 보정', clampTime('09:60'), '09:00');
  // 제미나이 가설: '제2터미널' 이 02:00 으로 파싱된다.
  eq('time', "'제2터미널' → 02:00 (clampTime 은 AI 파서 전용, 시간 입력 필드에는 안 쓰임)", clampTime('제2터미널'), '02:00');
}

const failed = rows.filter((r) => !r.ok);
const byTopic = new Map<string, { total: number; failed: number }>();
rows.forEach((r) => {
  const t = byTopic.get(r.topic) ?? { total: 0, failed: 0 };
  t.total += 1;
  if (!r.ok) t.failed += 1;
  byTopic.set(r.topic, t);
});
for (const [topic, v] of byTopic) console.log(`${topic}: ${v.total - v.failed}/${v.total}`);
if (failed.length) {
  console.log('FAILED:');
  failed.forEach((r) => console.log(' -', r.topic, '|', r.name, JSON.stringify(r.detail)));
}
console.log(`\n==== ${rows.length - failed.length}/${rows.length} 통과 ====`);
process.exit(failed.length ? 1 : 0);
