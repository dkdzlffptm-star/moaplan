### 1. 실제 결함 후보

---

#### 결함 1: `confidentOverseas`의 역방향 `form.includes(hit)`로 인한 광역 지명 오핀 (확신도: 상)
- **증상**: 구체적 장소(예: "도쿄 디즈니랜드 호텔", "오사카 유니버설 스튜디오")를 검색할 때, 장소 상세 위치가 아닌 시/도/국가 전체 중심 좌표(예: "도쿄", "오사카" 시청 폴리곤)로 오핀되어 저장됨.
- **재현 조건**:
  1. `resolveItemPlace("오사카 유니버설 스튜디오", ...)` 호출.
  2. 해외 검색 API 결과 배열 첫 머리에 광역 지명 `name: "오사카"` (또는 `"Osaka"`)가 반환됨.
- **코드 근거**: `src/lib/itemPlaceResolve.ts`
  ```ts
  const forms = [query, ...accepted].map(normalize).filter(form => form.length >= (hasHangul(form) ? 2 : 4));
  return forms.some(form => hit.includes(form) || form.includes(hit));
  ```
  `form`은 `"오사카유니버설스튜디오"`, `hit`은 `"오사카"`일 때 `GENERIC_NAMES`에는 도시명("오사카", "도쿄" 등)이 없음.  
  `form.includes(hit)`가 `true`(`"오사카유니버설스튜디오".includes("오사카")`)가 되어 첫 번째 광역 지명을 확정 매칭으로 판정하고 조기 반환함.
- **사용자 영향**: AI 일정 생성 또는 투표 확정 시 테마파크/호텔이 엉뚱하게 오사카 시청이나 도쿄역 한복판 좌표로 꽂혀 동선이 완전히 왜곡됨.
- **수정 방법**:
  `form.includes(hit)` 검사 시 `hit`의 최소 길이를 제한하거나 역방향 포함을 제거하고, `hit.includes(form)` 위주로만 허용하거나 `hit` 단어 일치 비율(Jaccard/Levenshtein)을 검증해야 함.
  ```ts
  // hit이 form에 완전히 먹히는 축약어 매칭은 hit 토큰이 form의 핵심 고유명사일 때만 허용
  return forms.some(form => hit.includes(form) || (hit.length >= 4 && form.startsWith(hit)));
  ```

---

#### 결함 2: `RouteMap.tsx`의 30km 필터로 인한 중간 경유지 탈락 및 '가짜 직행 동선' 생성 (확신도: 상)
- **증상**: 하루 일정에 도시 간 장거리 이동(예: 3곳 이상 방문, 서울-부산 또는 도쿄-하코네)이 포함될 때, 원거리 장소가 `offMap`으로 빠지면서 지도 경로선이 원거리를 건너뛰고 엉뚱하게 바로 이어지며, 상단 총 거리(`dayDistanceKm`)와 지도 표시 거리가 모순을 일으킴.
- **재현 조건**:
  - Day 아이템 3곳 등록: 1번 서울역(실좌표), 2번 부산 센텀시티(실좌표), 3번 용산역(실좌표).
  - 중앙값 `(midLat, midLng)`은 서울권 좌표가 됨.
- **코드 근거**: `src/components/plan/RouteMap.tsx`
  ```ts
  const visible = rows.filter((row) => row.km <= 30);
  const keep = visible.length >= 2 ? visible : rows;
  return { markers: keep.map(...), route: keep..., offMap: rows.filter(r=>!keep.includes(r)).map(...) };
  ```
  서울역과 용산역은 30km 이내이므로 `visible.length === 2`.  
  `visible.length >= 2` 조건을 만족하므로 `keep = visible`이 되어 2번 부산 센텀시티가 `offMap`으로 누락됨.  
  결과적으로 지도는 1번(서울역) -> 3번(용산역)으로 직행 폴리라인을 그려 가짜 동선을 만들고, 상단 총 거리는 1->2->3을 합산한 약 650km를 표시하여 화면 내 수치가 상충함.
- **사용자 영향**: 장거리 여행자가 실제 등록한 일정이 지도에서 제멋대로 누락되고, 경로선이 건너뛰어 연결되어 혼란을 줌.
- **수정 방법**:
  시간 순서상 전후 장소 간 거리(haversine)로 군집을 판별하거나, 단순 중앙값 반경 30km로 잘라내지 말고 순차적 인접 노드 간 거리가 임계값을 넘을 때만 분리해야 함.

---

#### 결함 3: `confidentDomestic`의 단일 광역 지명 토큰 일치로 인한 국내 엉뚱한 장소 확정 (확신도: 중)
- **증상**: "부산역 본전돼지국밥"처럼 지역명이 포함된 식당/명소를 찾을 때, 카카오 검색 결과의 "부산광역시청"이나 "부산대학교" 같은 전혀 다른 장소가 첫 매칭으로 확정됨.
- **재현 조건**:
  - `resolveItemPlace("부산역 돼지국밥", ...)` 호출.
  - 카카오 로컬 API가 키워드 조합 결과로 "부산광역시 수영구 ... 식당" 대신 인지도 높은 "부산..." 기관을 먼저 반환할 때.
- **코드 근거**: `src/lib/itemPlaceResolve.ts`
  ```ts
  function meaningfulTokens(query) { 
    return query.replace(/[^\uAC00-\uD7A3a-zA-Z0-9\s]/g,' ').split(/\s+/)
      .map(t=>t.trim()).filter(t => t.length >= 2 && !GENERIC_TOKENS.has(t)); 
  }
  function confidentDomestic(query, name) {
    const tokens = meaningfulTokens(query);
    if (tokens.length === 0) return false;
    const hit = normalize(name);
    return tokens.some(token => hit.includes(normalize(token)));
  }
  ```
  `GENERIC_TOKENS`에 '부산', '제주', '서울', '강릉' 등 광역 지자체명이 빠져 있어 `tokens`에 `"부산"`이 포함됨.  
  `tokens.some(...)`이므로 hit이 `"부산대학교"`이면 `"부산대학교".includes("부산")`이 참이 되어 즉시 채택됨.
- **사용자 영향**: 사용자가 입력한 식당/카페가 같은 도시의 엉뚱한 관공서나 대학 좌표로 둔갑함.
- **수정 방법**:
  `GENERIC_TOKENS`에 주요 도/시 광역 지명을 추가하거나, `tokens.some` 대신 토큰의 일치율(일치 토큰 수 / 전체 유의미 토큰 수 >= 0.5)을 조건으로 걸어야 함.

---

#### 결함 4: 백업 복원 시 미등록 참여자의 지출 데이터 영구 증발 (확신도: 중)
- **증상**: 과거 백업 JSON 중 멤버 목록에서 나갔거나 삭제된 사용자가 결제자(`payer_id`)로 남아있는 지출 내역이 새 일정으로 복원될 때 아무런 에러 메시지 없이 누락됨.
- **재현 조건**:
  - 백업 JSON의 `expenses` 항목에 존재하는 `payer_id`가 `members` 배열에는 없는 상태 (회원 탈퇴, 내보내기 후 지출 데이터만 남은 백업).
- **코드 근거**: `src/lib/backupRestore.ts`
  ```ts
  const payerId = memberMap.get(expense.payer_id);
  const participantIds = (expense.participant_ids ?? []).map(id => memberMap.get(id)).filter(Boolean);
  if (!payerId || participantIds.length === 0) continue;
  ```
  `payerId` 매핑에 실패하면 `continue`로 건너뜀. `summary` 객체에도 실패 지출 내역이 기록되지 않고 조용히 누락됨.
- **사용자 영향**: 복원 후 일정은 살아났으나 총 지출 금액과 정산 내역이 비어 가계부 정산이 틀어짐.
- **수정 방법**:
  `payerId`가 매핑되지 않을 경우, 복원을 수행하는 현재 소유자(`owner.id`)를 기본 결제자로 대체 매핑하거나 메모에 원 결제자 정보를 남기며 복원해야 함.

---

### 2. 설계상 의도로 보이는 것 / 오탐 분석

1. **`dayDistanceKm`와 `coordOf`의 기준 차이 (실좌표 vs 추정좌표)**
   - **오탐 이유**: `dayDistanceKm`는 사용자에게 노출되는 '실제 이동 거리'이므로 실좌표만 쓰는 것이 "가짜 동선 제거" 원칙에 맞음. 반면 `coordOf`는 좌표가 없을 때 화면 핀을 꽂는 용도가 아니라 해외/국내 판별 및 최단 정렬 내부 가중치를 위한 fallback이므로 분리된 것은 정상 설계임.
2. **`backupRestore.ts`에서 일정 중복 체크 없이 매번 새로 생성하는 점**
   - **오탐 이유**: 요구사항 배경에 "기존 데이터를 지우지 않고 새 일정으로 만든다"라고 명시되어 있음. 덮어쓰기 위험을 방지하기 위한 안전한 동작임.
3. **`resolveItemPlaces`의 `cursor += 1` 동시성 처리**
   - **오탐 이유**: JS 싱글 스레드 특성상 `cursor += 1`은 동기적으로 평가되어 `Promise.all` 내 복수 워커가 동일한 인덱스를 중복 처리하는 race condition이 발생하지 않음.

---

### 3. 놓치기 쉬운 회귀 시나리오 5개

1. **국내 출발 + 해외 도착 혼합 Day의 지도 렌더러 전환 누락**
   - **절차**: 해외 여행 일정 Day 1에 1번 "인천공항 T1"(국내 실좌표 등록), 2번 "나리타공항 도착"(좌표 미등록 텍스트만) 입력 후 Day 1 지도 확인.
   - **검증**: `dayMapOverseas`가 국내 지도로 오판하여 구글맵 대신 카카오맵을 띄우지 않는지 확인.
2. **비로그인 공유 화면 인쇄 시 모바일 래퍼 스크롤 영역 잘림**
   - **절차**: 모바일 브라우저(Safari/Chrome)에서 일정 공유 링크 열기 -> 인쇄 버튼 탭 -> PDF 미리보기 확인.
   - **검증**: `hidden print:block`인 `.print-area`가 부모 요소의 `overflow: hidden`이나 `h-full` 스타일로 인해 첫 페이지만 출력되고 2페이지 이후가 잘리지 않는지 확인.
3. **이름 없는 백업 일정 복원 시 소유자 1인 매핑 실패**
   - **절차**: `members`가 빈 배열(`[]`)이거나 `is_owner: false`만 있는 구버전 백업 JSON 복원 실행.
   - **검증**: `restoreMembers`에서 `owner`를 찾지 못해 모든 지출(`restoreExpenses`)의 `payerId`가 undefined가 되어 지출이 0건 복원되는지 확인.
4. **일반명사 거부 필터로 인한 '전망대'/'케이블카' 고유명소 누락**
   - **절차**: "남산 서울타워 전망대", "우메다 공중정원 전망대"를 AI 코스 추천에 넣고 `resolveItemPlace` 실행.
   - **검증**: `GENERIC_TOKENS`('전망')에 걸려 유의미 토큰이 소실되거나 오핀으로 처리되지 않는지 확인.
5. **백업 복원 시 Day 범위 초과 아이템 렌더링 검증**
   - **절차**: 시작일~종료일이 2일짜리인 일정인데 백업 items에 `day_index: 3` 데이터가 포함된 JSON 복원.
   - **검증**: 화면 Day 탭에 없는 3일차 아이템 때문에 캘린더나 통계 뷰에서 런타임 크래시가 발생하지 않는지 확인.

---

### 4. 성능 및 비용 위험 (무료 API 한도)

1. **AI 코스 다량 장소 생성 시 카카오/해외 검색 API 순간 Rate Limit 초과 위험**
   - `resolveItemPlaces`의 기본 concurrency는 `4`, AI 코스 1일치(보통 15~20곳) 확정 시 최대 4개 워커가 비동기로 즉시 쏟아부음.
   - 한 항목당 `searchKakaoContextual` -> 실패 시 `resolvePlaceQuery`(번역/별칭 후보군) -> `searchOverseasPlaces`로 폭포수(Waterfall) 호출이 일어남.
   - 항목당 최대 3~4회의 외부 HTTP 호출이 발생하므로 17개 항목 처리 시 약 50~70회의 API 요청이 2~3초 사이에 집중됨. 무료 티어의 분당 RPS(초당 요청 수) 제한(카카오 로컬 API 쿼터 등)에 걸려 `HTTP 429 Too Many Requests`가 발생하고 대다수 장소가 `unresolved`로 누락될 위험이 큼.
   - **대책**: 워커 간 `sleep(150~200ms)` throttle을 두거나 기본 concurrency를 2로 낮춰 안정성을 확보해야 함.