너는 여행 일정 공유 앱 '모아플랜'(React + TypeScript, 모바일 390×844, Supabase 백엔드 + 데모 로컬 백엔드)의 시니어 QA다.
아래 실제 코드 조각을 근거로 **실제로 재현되는 결함**만 찾아라. 추측은 '가설'로 표시하고, 각 항목에 재현 절차(입력값·순서)와 기대/실제를 적어라. 이미 방어된 것은 '오탐'으로 정리하라. 한국어로 답하라.

## 제품 계약(요약)
- 일정은 Day(1..N) × 항목(장소/메모)로 구성. 항목 시간은 'HH:mm' 문자열 또는 빈 값(시간 미정). 정렬: Day → sort_order → 시간, 시간 미정은 같은 Day 안에서 시간 있는 항목 뒤.
- 다국어: 앱 UI 한국어/English. '기사님께 보여주기'는 앱 언어와 별개로 8개 언어(ko/en/ja/zh-TW/zh-CN/vi/th/id) 현지어 문구 5개(please·arrival·addressHint·placeLabel·addressLabel)를 보여준다. 언어 이름은 그 언어로 적는다(한국어=한국어, English=English) — 의도된 설계.
- 공유 링크 슬러그: `slugifyAscii` 는 `asciiSlugBase(text)` + '-' + 무작위 4자(충돌 방지). 무작위성은 설계다.
- 제출 잠금: `createSubmitLock`(전역 1개) / `createKeyedLock`(키별). 잠금은 응답을 기다리는 동안 유지되고 finally 에서 풀린다.
- 여행 패스(PRO): 체험 7일 / 패스 30일, `until`(종료 시각) 이후 무료. `daysLeft = ceil((until-now)/1일)`.
- 도시 추정: 좌표가 해외이고 사전 도시 150km 이내면 그 도시. `nearestDestination()` 자체는 거리 제한 없이 '가장 가까운' 도시만 돌려주고, 150km 게이트는 호출부(`guessDestinationFromPlace`)가 건다.
- 탐색(Explore) 코스 → '내 일정으로 퍼가기' → 사본 일정(언어에 맞는 제목·장소명·메모). 카드 '길 찾기' → 카카오/네이버/구글에 도착지(장소명+좌표) 전달.
- 오프라인 팩: 사용자가 저장한 사본. 백업/복원은 `moaplan.*` 로컬 상태 통째 교체.

## 검토할 6개 주제
1) **타임라인 정렬·시간 미정**: 아래 ordering/timeline 코드에서 'HH:mm' 형식이 아닌 값('9:5', '24:00', '09:60', '오전 9시', '')이나 sort_order 중복·음수, 같은 시각 다수, Day 경계를 넘는 삽입에서 순서가 흔들리거나 항목이 사라지는 경로가 있는가? 드래그로 순서를 바꾼 직후 시간을 고치면 sort_order 와 시간이 충돌하는가?
2) **다국어·입력 경계**: 8개 언어 기사님 문구에서 빠진 필드·플레이스홀더 불일치·번역 누락(예: ja 에 영어), EN 화면에 남는 한국어(주소·포토북 캡션·동적 문구), 아주 긴 입력(이모지 50개·결합 문자)에서 글자 수 제한이 깨지거나 잘린 이모지가 깨지는가?
3) **패스·게이팅**: 종료 60초 전/후, 기기 시계를 뒤로 돌림, 두 탭 동시 사용, 로컬 권한과 서버 권한(`restoreEntitlement`) 불일치, 무료로 돌아간 뒤 오프라인 팩·포토북·PDF·AI 코스 입구가 남아 동작하는가?
4) **도시·날씨·탐색 사본**: 좌표 없는 해외 장소, 국경 근처(150km 경계), 같은 도시 여러 표기, 날씨 준비물 중복, 탐색 코스 퍼가기 직후 길찾기가 사본 장소를 제대로 가리키는가?
5) **동명이인·정산 표기**: 같은 이름 참여자 2명이 있을 때 정산 '보낼 돈' 줄이 '민우 → 민우'로 보이는 문제, 송금 완료 키 충돌, 투표 명단 혼동. id 기반인지 이름 기반인지 확인하라.
6) **오프라인·백업·잠금**: 오프라인 팩 저장→일정 삭제→팩 열기, 백업 복원 직후 잠금 상태, `votePoll` 처럼 `tryEnter` 뒤 조기 return 으로 **잠금이 풀리지 않는** 경로, 연타·동시 요청.

## 실제 코드(발췌)

```ts
// src/lib/submitLock.ts
export function createKeyedLock() {
  const busy = new Set<string>();
  return {
    isBusy(key: string) { return busy.has(key); },
    tryEnter(key: string) { if (busy.has(key)) return false; busy.add(key); return true; },
    release(key: string) { busy.delete(key); },
    get size() { return busy.size; },
  };
}
// src/components/plan/PlanScreen.tsx
const votePoll = (pollId: string, optionIds: string[]) => {
  if (!plan) return;
  if (!actionLocks.tryEnter(`vote:${pollId}`)) return;
  const target = (plan.polls ?? []).find((poll) => poll.id === pollId);
  if (!target) return;                       // ← release 없이 반환
  if (target.closed) { toast.show('마감된 투표예요…'); actionLocks.release(`vote:${pollId}`); return; }
  void (async () => { try { const polls = await db.votePoll(...); setPlan(...); } catch { ... } finally { actionLocks.release(`vote:${pollId}`); } })();
};
```

```ts
// src/lib/format.ts
export function asciiSlugBase(text: string, fallback = 'board'): string {
  const base = romanizeHangul(text).toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim()
    .replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/g, '');
  return base || fallback;
}
export function slugifyAscii(text: string, fallback = 'board'): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `${asciiSlugBase(text, fallback)}-${rand}`;
}
export function clampTime(t: string): string {
  const m = t.match(/(\d{1,2})[:시.]?\s*(\d{1,2})?/);
  if (!m) return '';
  let h = Number(m[1]); let min = m[2] ? Number(m[2]) : 0;
  if (!Number.isFinite(h) || h > 23) h = 9;
  if (!Number.isFinite(min) || min > 59) min = 0;
  return `${`${h}`.padStart(2,'0')}:${`${min}`.padStart(2,'0')}`;
}
```

```ts
// src/lib/scheduleSummary.ts
export function clipText(text: string, limit: number): string {
  const value = String(text ?? '');
  const units = graphemeSegmenter ? [...graphemeSegmenter.segment(value)].map((r) => r.segment) : [...value];
  if (units.length <= limit) return value;
  return `${units.slice(0, Math.max(1, limit - 1)).join('').trimEnd()}…`;
}
```

```ts
// src/lib/pro.ts
function readUntil(): Date | null {
  const stored = parseDate(read(UNTIL_KEY));
  if (stored) return stored;
  if (read(KEY) !== 'pro') return null;
  const since = readSince() ?? new Date();
  const migrated = new Date(since.getTime() + PRO_TRIAL_DAYS * 86400000);
  write(UNTIL_KEY, migrated.toISOString()); write(KIND_KEY, read(KIND_KEY)); return migrated;
}
function computeActive(): boolean {
  const until = readUntil();
  if (read(KEY) !== 'pro' || !until) return false;
  return until.getTime() > Date.now();
}
export function getProInfo(): ProInfo {
  const until = readUntil(); const active = computeActive();
  const daysLeft = until ? Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400000)) : null;
  return { pro: active, daysLeft, expired: Boolean(until && until.getTime() <= Date.now()), ... };
}
export function restoreEntitlement(untilISO?: string | null, kind?: string | null): boolean {
  const until = parseDate(untilISO ?? null);
  if (!until || until.getTime() <= Date.now()) return false;
  const local = getProInfo();
  if (local.pro && local.until && local.until.getTime() >= until.getTime()) return false;
  write(KEY, 'pro'); write(UNTIL_KEY, until.toISOString()); write(KIND_KEY, kind === 'pass' ? 'pass' : 'trial'); return true;
}
```

```ts
// src/lib/destinationGuess.ts
export function nearestDestination(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best = null;
  for (const dest of DESTINATIONS) { const km = distanceKm(lat, lng, dest.lat, dest.lng); if (!best || km < best.km) best = { dest, km }; }
  return best;
}
export function guessDestinationFromPlace(place) {
  if (!place) return null;
  const lat = Number(place.lat); const lng = Number(place.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    if (isKoreaPoint({ lat, lng })) { const near = nearestDestination(lat, lng); return near && near.dest.scope === 'domestic' && near.km <= NEAREST_CITY_KM ? near.dest : null; }
    const near = nearestDestination(lat, lng);
    if (near && near.km <= NEAREST_CITY_KM) return near.dest;
  }
  // (이어서 주소 → 현지 주소 → 장소명 사전 매칭)
}
export function guessOverseasDestinationFromItems(items) { /* 표 많은 도시, 동률이면 나중 장소 */ }
```

## 출력 형식
- 각 주제마다: [실결함 후보] / [오탐·이미 방어] 구분, 근거 코드 줄, 재현 절차, 기대 vs 실제, 심각도(상/중/하), 고치는 방법 한 줄.
- 전체에서 가장 위험한 3개를 맨 위에 요약.
- 코드에 없는 것을 상상해 단정하지 말고, 확인 필요는 '확인 필요'로 표시하라.
