모아플랜 QA 2차 배치 교차점검에 대한 독립적인 위험 지대 의심 목록이다. 요청하신 대로 앱의 실제 소스 코드 경로와 재현 가능한 입력 조건으로 구성했다. 소스 확인 시 참고 바란다.

---

### 1. [공유 링크] 2,000자 메모와 긴 주소가 포함된 스냅샷 인코딩 시 보안 필드 누락 가설
* **(a) 의심 시나리오**: 
  장소 50곳, 각 장소마다 2,000자 메모와 PNR 코드(예: `PNR: ABC123XYZ`), 숙소 비밀번호가 포함된 공유 스냅샷을 생성할 때, URL 길이 제한(또는 압축 페이로드 제한)으로 인해 `encodeShareSnapshot`이 하위 데이터(`dropped`)를 버리는 과정에서 민감 정보(PNR, 비밀번호)가 우선순위 밀려 유실되거나, 반대로 마스킹 처리되지 않은 채 앞단에 노출되는 현상.
* **(b) 관련 소스 파일/함수**: 
  - `src/utils/share/snapshotEncoder.ts` (`encodeShareSnapshot`, `compressSnapshotPayload`, `dropLowPriorityFields`)
  - `src/components/share/SharePreviewModal.tsx`
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: `places` 50개, `memo`: "A".repeat(2000), `pnr`: "XYZ789", `category`: "flight", `dropped` 발생 임계점(URL length > 2048)을 넘기는 대용량 페이로드 생성.
* **(d) 사용자가 보게 될 증상**:
  - 받는 사람이 공유 링크를 열었을 때, "일부 데이터가 생략되었습니다"라는 토스트는 뜨지만, **정작 유실되면 안 되는 항공편 PNR이나 체크인 비밀번호가 잘려 나가** 현장에서 예약 확인이 불가능하거나, 압축 해제 중 마스킹 로직(`maskSensitiveInfo`)이 누락되어 원문 비밀번호가 그대로 URL 쿼리에 노출됨.

---

### 2. [오프라인 팩] 31일 풀스케일 팩 빌드 시 좌표 누락 장소의 `distanceKm` 오염 및 XSS 가설
* **(b) 관련 소스 파일/함수**:
  - `src/utils/offline/packBuilder.ts` (`buildOfflinePack`, `calculateTotalDistance`, `escapeHtml`)
  - `src/components/offline/OfflinePackView.tsx`
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: 31일 일정, 매일 3곳 등록(총 93곳), 이 중 **위치 좌표(`lat/lng`)가 `null` 또는 `undefined`인 장소**가 섞여 있고, 메모에 HTML 특수문자 및 스크립트 태그(`<script>alert(1)</script>`)가 120자 이상 포함된 상태에서 `pack.build` 실행.
* **(d) 사용자가 보게 될 증상**:
  - 좌표가 없는 장소와 있는 장소가 교차할 때 `calculateTotalDistance` 함수에서 `NaN`이 발생하여 팩 전체의 총 거리(`distanceKm`)가 `NaN km`로 표기되거나, 오프라인 HTML 팩 뷰어에서 메모의 HTML 이스케이프가 누락되어(`<script>` 태그가 정화되지 않고) **오프라인 뷰어 구동 시 XSS 취약점**이 발현될 가능성.

---

### 3. [정산] 인원 15명 초과 및 1원 단위 쪼개기에서 발생하는 잔액 0원 불일치 가설
* **(a) 의심 시나리오**:
  `settle.seed` 무작위 시드 테스트에서 인원이 15명 규모로 늘어나고, 금액이 나누어떨어지지 않는 지출(예: 10,000원을 11명이 분할)이 다수 발생할 때, `splitAmount`의 몫 계산과 나머지 분배 로직(`Math.floor` 후 잔여 1원씩 순차 배분)이 특정 참여자의 추방(Participant Removed) 상태와 겹치면서 최종 정산 부채 총합과 이체 총합 간에 **1원~수십 원의 오차**가 누적되는 현상.
* **(b) 관련 소스 파일/함수**:
  - `src/utils/settle/calculateSettle.ts` (`distributeRemainder`, `computeBalances`, `validateExactSplit`)
  - `src/components/settle/SettleSummary.tsx`
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: 총 15명 참여, 3개 통화 혼용, 지출 총액 123,456원 (13명 분할), 중간에 2명 추방(`is_active: false`), `validateExactSplit` 호출.
* **(d) 사용자가 보게 될 증상**:
  - 정산 화면 하단에 "정산 완료 (잔액 0원)"가 떠야 함에도 **"잔액이 -3원 남았습니다"** 같은 미세한 오차가 발생하여 사용자가 수동으로 1원을 맞추어야 하거나, `validateExactSplit`의 ±10원 관대함 덕분에 통과는 되지만 UI에서 사용자가 보기에 신뢰도가 떨어짐.

---

### 4. [투표] 추방된 참여자의 표가 1위 결과를 오염시키는 명단 노출 가설
* **(a) 의심 시나리오**:
  복수 투표와 재투표가 허용된 상태에서 투표를 진행한 유저가 도중에 '추방(Removed)' 처리되었을 때, 투표 집계 엔진이 `voterCount`나 개별 표(`votes` 배열)를 필터링하지만, **득표자 명단(`pollOptions`)의 `votedBy` 배열이나 `unattributedVotes` 집계**에서 추방된 유저의 ID가 잔류하여, 실제 활성 인원보다 높은 표 수를 기록하거나 득표 1위 항목에 탈퇴/추방된 유저의 이름표가 툴팁 등으로 노출되는 현상.
* **(b) 관련 소스 파일/함수**:
  - `src/utils/poll/tallyPoll.ts` (`tallyVotes`, `filterActiveVoters`)
  - `src/components/poll/PollResults.tsx`
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: 5명이 3개 선택지에 복수 투표(총 10표), 그중 2명이 투방됨. 재투표 1회 발생 후 `tallyPoll` 실행.
* **(d) 사용자가 보게 될 증상**:
  - UI 상에서 "총 투표수: 5표"인데 각 선택지 득표수의 합은 7표로 표시되거나, 이미 방에서 쫓겨난 사람의 닉네임이 투표 상세 내역에 남아 있어 보안/프라이버시 관점의 미스 리드 발생.

---

### 5. [DST·시차] 미국/유럽 서머타임(DST) 전환 순간의 항공편 시차 경계 오류 가설
* **(a) 의심 시나리오**:
  `tz.offset` 테스트 구간 중 유럽 DST 전환일(10월 마지막 일요일, 03:00 -> 02:00) 직전후에 출발하는 항공편의 경우, `zonedDateTimeToInstant` 함수가 시차(-1시간) 변화를 올바르게 적용하지 못해 비행 소요 시간(`flightDuration`)이 1시간 늘어나거나 줄어들어 **항공편 도착 시각 경고(`flightTimingWarning`)가 오작동**하는 현상.
* **(b) 관련 소스 파일/함수**:
  - `src/utils/timezone/tzConverter.ts` (`zonedDateTimeToInstant`, `offsetMinutesAt`, `flightTimingWarning`)
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: `timezone`: `Europe/Paris`, 출발 시각: `2025-10-25T02:30:00` (DST 해제 구간 직전), 도착 시각: `2025-10-25T06:00:00`.
* **(d) 사용자가 보게 될 증상**:
  - 사용자는 정상적인 비행 일정으로 입력했으나, 앱 내에서 "도착 시간이 출발 시간보다 빠릅니다" 혹은 "시차 계산 오류" 경고 배너가 상시 노출되거나, 캘린더 타임라인 상에서 해당 일정의 블록 위치가 1시간 밀려서 그려짐.

---

### 6. [CSV·i18n] CSV 리포트 내 수식 인젝션 방어 및 EN 로케일 잔류 한국어 가설
* **(a) 의심 시나리오**:
  `report.csv` 생성 시 제목이나 장소명 프로브에 악의적인 수식 문자(`=`, `+`, `-`, `@`)가 포함될 때 `csvCell` 함수가 이스케이프 처리를 누락하는 경우가 있으며, 동시에 EN(영어) 다국어 모드에서 이번 배치에 추가된 포토북 캡션이나 주소 포맷 일부가 번역 키를 찾지 못해 **한국어 원문(`주소:`, `사진첩`)이 그대로 노출**되는 현상.
* **(b) 관련 소스 파일/함수**:
  - `src/utils/report/csvExport.ts` (`csvCell`, `escapeCsvValue`)
  - `src/i18n/locales/en.ts`
* **(c) 어떤 입력으로 재현하는지**:
  - 입력: 장소 이름에 `=SUM(A1:A10)` 입력, 앱 언어 설정은 `EN`으로 변경 후 포토북 캡션 영역 진입.
* **(d) 사용자가 보게 될 증상**:
  - CSV 파일을 엑셀(Excel)로 열었을 때 보안 경고 창이 뜨거나 수식이 임의 실행될 위험이 존재하며, 영어 사용자가 화면 곳곳에서 불쑥 튀어나오는 한국어 레이블(`장소 추가`, `메모 입력`)을 마주하게 됨.