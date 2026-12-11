### 가장 위험한 결함 TOP 3 요약
1. **[주제 6] `votePoll` 대상 미발견 시 영구 잠금(Lock Leak)**: 삭제된 투표 또는 동기화 지연 상태에서 투표 시도 시 lock이 영구 해제되지 않아 이후 동일 ID에 대한 모든 액션이 차단됨 (`PlanScreen.tsx`).
2. **[주제 4] 한일 국경 인근 해외 장소의 국내 도시 오추정**: `isKoreaPoint` 통과 후 해외 분기에서 `scope === 'overseas'` 검증이 누락되어, 쓰시마(대마도) 등 한국 150km 이내 해외 좌표가 '부산' 등 국내 도시로 잘못 분류됨 (`destinationGuess.ts`).
3. **[주제 3] 클라이언트 시계 조작을 통한 PRO 라이선스 영구 우회**: 권한 만료 판정을 순수 클라이언트 `Date.now()`에만 의존하여 단말기 시계를 과거로 변경 시 유료 기능이 무제한 활성화됨 (`pro.ts`).

---

### 주제 1) 타임라인 정렬 · 시간 미정

#### [실결함 후보]
- **항목**: 비시간성 텍스트 입력 시 임의 시간 왜곡 파싱
- **근거 코드 줄**: `src/lib/format.ts` `clampTime`
  ```ts
  const m = t.match(/(\d{1,2})[:시.]?\s*(\d{1,2})?/);
  ```
- **재현 절차**:
  1. 일정 항목의 시간/메모 란에 "제2터미널" 또는 "3호차" 입력 후 저장.
  2. `clampTime("제2터미널")` 실행.
- **기대 vs 실제**:
  - 기대: 온전한 시간 포맷이 아니므로 빈 값 `""`(시간 미정)으로 처리되어야 함.
  - 실제: `m[1]="2"`, `m[2]=undefined`로 매칭되어 `"02:00"`으로 강제 변환되어 새벽 2시 일정으로 배치됨.
- **심각도**: 중
- **고치는 방법**: 정규식을 문자열 시작/끝 경계를 포함한 완결형 `^(\d{1,2})(?:[:시.]\s*(\d{1,2})?)?$` 형태로 엄격히 검증하도록 수정.

#### [오탐 · 이미 방어]
- **항목**: '24:00', '09:60' 입력에 따른 자릿수 및 포맷 파괴
- **근거 코드 줄**: `src/lib/format.ts` `if (!Number.isFinite(h) || h > 23) h = 9; if (... min > 59) min = 0;`
- **방어 내용**: 24시는 9시로, 60분은 0분으로 clamp되며 padStart를 통해 항상 `HH:mm` 5자리 규격 반환이 보장됨.

#### [가설 · 확인 필요]
- **드래그 앤 드롭 후 시간 수정 시 순서 충돌**: 제품 계약상 정렬 기준이 `Day → sort_order → 시간`으로 명시되어 있음. 사용자가 타임라인에서 시간을 수정하더라도 1순위 정렬 키인 `sort_order`가 재계산되지 않는다면 시간 순서대로 타임라인이 재배치되지 않는 결함 발생 가능 (타임라인 re-sort 트리거 구현부 확인 필요).

---

### 주제 2) 다국어 · 입력 경계

#### [실결함 후보]
- **항목**: `clipText` limit=1 전달 시 limit 초과 반환 결함
- **근거 코드 줄**: `src/lib/scheduleSummary.ts`
  ```ts
  return `${units.slice(0, Math.max(1, limit - 1)).join('').trimEnd()}…`;
  ```
- **재현 절차**:
  1. 2글자 이상의 문자열과 `limit = 1`을 인수로 `clipText("제주", 1)` 호출.
- **기대 vs 실제**:
  - 기대: 최대 1글자 길이 제한을 준수하여 1글자 이하 반환.
  - 실제: `Math.max(1, 0)`에 의해 1글자("제")를 자른 뒤 말줄임표("…")를 붙여 결과가 `"제…"`(2글자)가 되어 `limit` 초과.
- **심각도**: 하
- **고치는 방법**: `limit <= 1`인 경우 말줄임표 추가 없이 `units.slice(0, limit).join('')`을 반환하도록 예외 분기 처리.

#### [오탐 · 이미 방어]
- **항목**: 긴 이모지(결합 문자, ZWJ 시퀀스) 입력 시 글자 깨짐
- **근거 코드 줄**: `src/lib/scheduleSummary.ts` `const units = graphemeSegmenter ? [...graphemeSegmenter.segment(value)].map(...) : [...value];`
- **방어 내용**: `Intl.Segmenter` 기반 분절을 사용하여 복합 이모지 및 결합 문자가 깨지지 않고 올바른 자소 단위로 분절됨.

---

### 주제 3) 패스 · 게이팅

#### [실결함 후보]
- **항목**: 기기 시계 변조를 통한 PRO 만료 영구 우회
- **근거 코드 줄**: `src/lib/pro.ts` `computeActive`
  ```ts
  return until.getTime() > Date.now();
  ```
- **재현 절차**:
  1. 7일 체험 또는 패스 기간이 만료된 계정 준비.
  2. 모바일 OS 설정에서 날짜를 1년 전 과거로 수동 변경.
  3. 앱 재접속 후 `getProInfo()` 호출.
- **기대 vs 실제**:
  - 기대: 서버 동기화 시간 또는 마지막 확인 타임스탬프 역행 감지를 통해 무료(만료) 상태 유지.
  - 실제: `Date.now()`가 과거로 잡혀 `until.getTime() > Date.now()`가 참이 되며 PRO 기능이 무제한 활성화됨.
- **심각도**: 상
- **고치는 방법**: 서버 응답의 표준시 헤더(`Date`)를 기준으로 만료를 판정하거나 로컬 저장 시 `lastVerifiedTime`보다 이전 시간으로 역행할 경우 만료 처리하는 로직 추가.

#### [오탐 · 이미 방어]
- **항목**: 만료 직후 `daysLeft` 계산 시 음수 노출
- **근거 코드 줄**: `src/lib/pro.ts` `Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400000))`
- **방어 내용**: 만료 시각이 지나더라도 `Math.max(0, ...)`으로 인해 음수가 되지 않고 0이 반환됨.

---

### 주제 4) 도시 · 날씨 · 탐색 사본

#### [실결함 후보]
- **항목**: 한일 국경 인근 해외 장소 등록 시 국내 도시 매칭 결함
- **근거 코드 줄**: `src/lib/destinationGuess.ts` `guessDestinationFromPlace`
  ```ts
  if (isKoreaPoint({ lat, lng })) { ... }
  const near = nearestDestination(lat, lng);
  if (near && near.km <= NEAREST_CITY_KM) return near.dest;
  ```
- **재현 절차**:
  1. 일본 쓰시마(대마도, 약 34.20, 129.29 - 부산과의 거리 약 50km) 좌표를 가진 장소 생성.
  2. `guessDestinationFromPlace(place)` 실행.
- **기대 vs 실제**:
  - 기대: `isKoreaPoint`가 false이므로 해외 도시 중 매칭을 시도하거나, 150km 내 해외 사전에 도시가 없으면 null 반환.
  - 실제: `nearestDestination`이 `scope` 구분 없이 최단거리인 국내 도시(부산, ~50km)를 반환하고, 해외 분기에서 `near.dest.scope === 'overseas'` 검사가 없어 장소 도시가 '부산'으로 판정됨.
- **심각도**: 상
- **고치는 방법**: 해외 분기 검증식에 scope 조건을 추가: `if (near && near.dest.scope === 'overseas' && near.km <= NEAREST_CITY_KM) return near.dest;`

#### [오탐 · 이미 방어]
- **항목**: 좌표 없는 장소 처리 시 크래시
- **근거 코드 줄**: `src/lib/destinationGuess.ts` `if (Number.isFinite(lat) && Number.isFinite(lng))`
- **방어 내용**: 좌표가 유효하지 않으면 조기 우회하여 주소/장소명 텍스트 기반 폴백 매칭으로 정상 유입됨.

---

### 주제 5) 동명이인 · 정산 표기

#### [가설 · 확인 필요]
- **항목**: 동명이인 참여자 존재 시 정산 송금 내역 및 완료 여부 키 충돌
- **근거 코드 줄**: *제시된 코드 발췌에 정산 및 참여자 목록 구현부 누락*
- **재현 시나리오(가설)**:
  1. 일정에 이름이 같은 참여자 2명("민우", "민우") 초대.
  2. A 민우가 B 민우에게 송금해야 하는 정산 결과 생성.
- **확인 필요**: 정산 UI의 송금 관계(`senderId -> receiverId`)와 완료 체크 상태 관리 키가 고유 `userId/memberId`가 아닌 `displayName`을 키로 사용할 경우 '민우 → 민우' 표기 혼선 및 완료 토글 시 두 사용자가 동시 완료 처리되는 버그 발생 가능. 송금 상태 저장 키가 고유 ID 기반인지 확인 필요.

---

### 주제 6) 오프라인 · 백업 · 잠금

#### [실결함 후보]
- **항목**: `votePoll`에서 대상 Poll 미존재 시 잠금 영구 누수 (Lock Leak)
- **근거 코드 줄**: `src/components/plan/PlanScreen.tsx`
  ```ts
  if (!actionLocks.tryEnter(`vote:${pollId}`)) return;
  const target = (plan.polls ?? []).find((poll) => poll.id === pollId);
  if (!target) return; // ← release() 누락!
  ```
- **재현 절차**:
  1. 클라이언트 캐시에는 남아있으나 `plan.polls` 배열에 존재하지 않는 임의의 `pollId`로 `votePoll(pollId, ['opt1'])` 호출.
  2. 조기 return 후, 데이터 동기화로 정상적인 `pollId`가 로드된 뒤 다시 `votePoll(pollId, ['opt1'])` 재시도.
- **기대 vs 실제**:
  - 기대: 첫 번째 실패 후 잠금이 반환되어 다음 호출 시 정상 투표 진입 가능.
  - 실제: `release` 없이 return되어 `createKeyedLock`의 `busy` Set에 `vote:${pollId}`가 영구 잔존. 이후 해당 투표에 대한 모든 시도가 `tryEnter`에서 무조건 차단됨.
- **심각도**: 상
- **고치는 방법**: `if (!target) { actionLocks.release(`vote:${pollId}`); return; }` 추가.

#### [오탐 · 이미 방어]
- **항목**: 마감된 투표 연타 시 잠금 잔류
- **근거 코드 줄**: `src/components/plan/PlanScreen.tsx` `if (target.closed) { toast.show(...); actionLocks.release(...); return; }`
- **방어 내용**: `target.closed` 검증 분기에서는 toast 출력 후 `actionLocks.release`를 명시적으로 호출하고 탈출하므로 잠금 누수가 발생하지 않음.