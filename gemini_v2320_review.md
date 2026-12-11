v23.20 수정 diff를 검토한 결과, 실제 결함이 될 수 있는 유효 가설 5개를 도출했습니다.

---

### 가설 1. [심각도: 상] 기사님 화면 구글맵 링크에서 실제 좌표(`lat, lng`)가 텍스트에 밀려 완전히 누락됨 (길안내 위치 왜곡)

- **(a) 재현 경로**:
  1. 해외 일정의 장소 상세에서 정확한 핀(좌표)이 지정된 장소를 연 뒤 '기사님께 보여주기' 화면 진입.
  2. 하단 '구글맵으로 길안내' 버튼 클릭.
  3. 구글맵이 정확한 좌표가 아닌 장소명+주소 텍스트로 검색을 수행하여 다른 지점을 안내하거나 '결과를 찾을 수 없음' 에러 발생.
- **(b) 근거 파일·행**: `src/components/plan/PlaceSheet.tsx` 1372~1378행
  ```ts
  const mapQuery =
    [title.trim(), local || plain].filter(Boolean).join(', ') ||
    (typeof coords.lat === 'number' && typeof coords.lng === 'number'
      ? `${coords.lat},${coords.lng}`
      : place);
  ```
  단락 평가(`||`) 우선순위로 인해 `title`이나 주소가 한 글자라도 있으면 뒤쪽의 `coords.lat, coords.lng` 평가문으로 진입하지 못함. 구글맵 Directions API에 좌표 대신 텍스트만 넘어가 정확한 위치 안내가 불가능해짐.
- **(c) 심각도**: 상
- **(d) 확인 방법**:
  위경도 좌표(예: `lat: 35.6585, lng: 139.7454`)와 장소명("도쿄타워")을 가진 항목에서 기사님 화면의 `mapsUrl`을 확인했을 때 `destination=35.6585,139.7454`가 아닌 텍스트가 인코딩되어 들어가는지 확인.

---

### 가설 2. [심각도: 상] 해외 장소 신뢰도 판정(`confidentOverseas`)의 역방향 포함 검사로 인한 엉뚱한 POI 오매칭 핀 부여

- **(a) 재현 경로**:
  1. AI 일정 생성 또는 플랜B 교체 시 긴 이름의 해외 장소(예: "오사카성 천수각 전망대", "신주쿠 가부키초 라멘 맛집")를 선택.
  2. 지도 소스(Photon/OSM)가 반환한 검색 결과 중 우연히 이름이 "전망대", "라멘", "Bar", "Spa" 등 일반명사이거나 1~2글자인 장소가 반환됨.
  3. 전혀 엉뚱한 장소임에도 좌표가 확정되어 지도 핀이 잘못 찍힘.
- **(b) 근거 파일·행**: `src/lib/itemPlaceResolve.ts` 136~140행
  ```ts
  function confidentOverseas(query: string, name: string, accepted: string[]): boolean {
    const hit = normalize(name);
    if (!hit) return false;
    const forms = [query, ...accepted].map(normalize).filter((form) => form.length >= (hasHangul(form) ? 2 : 4));
    return forms.some((form) => hit.includes(form) || form.includes(hit));
  }
  ```
  `forms`에는 최소 길이 검증이 있으나, 검색 결과인 `hit`에는 최소 길이 및 불용어 검증이 전혀 없음. 따라서 `form.includes(hit)` 검사 시 `hit`이 "성", "탑", "bar" 등 짧은 단어일 때 긴 검색어 `form`에 포함되기만 하면 무조건 `true`를 반환함.
- **(c) 심각도**: 상
- **(d) 확인 방법**:
  단위 테스트에서 `confidentOverseas("오사카성 천수각", "성", [])` 또는 `confidentOverseas("Shinjuku Jazz Bar", "bar", [])`를 실행하여 `true`가 반환되는지 확인.

---

### 가설 3. [심각도: 중] 마이페이지 백업 복원 시 서버 데이터(`data`)가 있으면 로컬 설정값(`entries`)이 누락됨

- **(a) 재현 경로**:
  1. v23.20 버전에서 계정 백업 파일(.json) 내보내기 수행 (파일 내에 `data`와 `items`가 모두 저장됨).
  2. 기기 언어 설정이나 테마를 변경한 후, 방금 저장한 백업 파일을 복원.
  3. 일정과 보관함은 복원되지만, 백업 시점에 저장되었던 로컬 설정(언어, 지도 설정, 테마 등)은 전혀 복원되지 않고 현재 상태로 유지됨.
- **(b) 근거 파일·행**: `src/components/SettingsScreen.tsx` 267~302행
  ```ts
  if (data && dataHasContent) {
    const summary = await restoreBackupData(data);
    ...
    window.setTimeout(() => window.location.reload(), 1400);
    return; // ← 여기서 함수가 종료됨!
  }
  // entries를 복원하는 코드는 return문 아래(305행~)에 배치되어 있음
  ```
  `dataHasContent`가 참이면 `restoreBackupData`만 실행하고 즉시 `return`해 버려 아래쪽의 `entries.forEach(([key, value]) => localStorage.setItem(key, value))` 로직이 영원히 실행되지 않음.
- **(c) 심각도**: 중
- **(d) 확인 방법**:
  `items`에 `moaplan.theme: "dark"`가 포함된 백업 파일을 라이트 모드 상태에서 복원한 후 리로드되었을 때 테마가 다크 모드로 변경되지 않고 무시되는지 확인.

---

### 가설 4. [심각도: 중] 비로그인 공유 화면 인쇄 시 기존 화면 요소가 숨겨지지 않아 인쇄물이 이중/중복 출력됨

- **(a) 재현 경로**:
  1. 비로그인 공유 화면(`ShareScreen`)에서 우측 하단의 '인쇄' 버튼을 클릭하거나 `Ctrl+P`/`Cmd+P` 실행.
  2. 인쇄 미리보기 화면 확인.
  3. 상단 헤더, 일정 탭, 동선 지도, 참여하기 폼 등 모바일 웹 UI와 새로 추가된 `.print-area`가 한 페이지에 동시에 겹치거나 이어져서 출력됨.
- **(b) 근거 파일·행**: `src/components/ShareScreen.tsx` 517~532행, 781~821행
  인쇄 전용 영역은 `<section className="print-area hidden print:block">`로 추가되었으나, 기존 `ShareScreen`의 상단 `<header>`, `<main>` 내의 dayItems 뷰어, 지도(`RouteMap`), 하단 고정 CTA 바 등에 `print:hidden` 클래스가 지정되어 있지 않음 (전역 `@media print` 스타일에서 숨겨주지 않는 한 화면 전체가 그대로 인쇄물에 노출됨 [추측: 전역 print CSS에 ShareScreen 대상 숨김 규칙 없음]).
- **(c) 심각도**: 중
- **(d) 확인 방법**:
  브라우저 DevTools 렌더링 탭에서 `Emulate CSS media type: print`를 설정한 후, 화면 상의 카드/버튼들과 인쇄 전용 영역이 둘 다 렌더링되는지 확인.

---

### 가설 5. [심각도: 중] 일정 백업 복원(`restoreMembers`) 시 기존 소유자와 백업 작성자 본인(`is_me`)이 동일 ID로 병합되어 정산 내역 왜곡

- **(a) 재현 경로**:
  1. 사용자 A가 소유하고 사용자 B(나)가 참여자로 있던 공유 일정(지출 내역에 A가 결제하고 B가 참여한 항목 포함)을 내보내기/백업.
  2. B 계정에서 해당 백업을 복원.
  3. `restoreExpenses` 수행 시 결제자(A)와 참여자(B)가 모두 복원 실행자의 새 `owner.id`로 동일하게 매핑됨.
  4. 복원된 일정의 지출 내역에서 1인 결제/1인 참여로 변질되어 정산 계산이 망가짐.
- **(b) 근거 파일·행**: `src/lib/backupRestore.ts` 49~57행
  ```ts
  const owner = current.find((member) => member.is_me || member.is_owner) ?? current[0];
  for (const old of oldMembers) {
    const isOwner = old.is_owner || old.role === 'owner' || old.is_me;
    if (isOwner && owner) {
      map.set(old.id, owner.id);
      continue;
    }
  ```
  `isOwner` 조건에 `old.is_owner`뿐 아니라 `old.is_me`가 함께 묶여 있어, 백업 데이터 내에 이전 소유자 레코드와 내 레코드가 별도로 존재할 경우 둘 다 동일한 신규 `owner.id`로 덮어씌워짐.
- **(c) 심각도**: 중
- **(d) 확인 방법**:
  `oldMembers`에 `{ id: 'm1', is_owner: true, name: 'A' }`와 `{ id: 'm2', is_me: true, name: 'B' }`를 넣고 `restoreMembers`를 호출했을 때, `memberMap.get('m1') === memberMap.get('m2')`가 성립하는지 확인.