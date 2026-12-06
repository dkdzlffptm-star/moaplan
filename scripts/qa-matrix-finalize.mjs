/** 남은(pending) 케이스에 사유를 적고, 실기기/계정 전용 케이스는 blocked 로 표시한다. */
import { readFileSync, writeFileSync } from 'node:fs';
const PATH = '/workspace/work/moaplan/qa_matrix_v233_status.json';
const s = JSON.parse(readFileSync(PATH, 'utf8'));

const blocked = {
  'AUTH-08': '내 계정 실제 탈퇴(2단계) — 테스트 계정이 아닌 보호 계정이라 실행하지 않음',
  'AUTH-12': '구글 OAuth 팝업 차단은 실제 브라우저 팝업 설정 필요(자동화 불가)',
  'PWA-02': '홈 화면 추가 후 standalone 실행은 실제 폰(안드로이드 크롬)에서만 확인 가능',
  'PWA-03': 'safe-area 노치/홈 인디케이터는 실제 기기에서만 확인 가능',
  'PWA-15': '저장 공간 없이 서비스워커 설치 — 기기 저장소 제어 필요(자동화 불가)',
  'PWA-16': '카톡 인앱 브라우저 설치 제약 — 실제 카톡 인앱 브라우저 필요',
  'PWA-17': 'OS 메모리 해제 후 복귀 — 실제 폰 백그라운드 동작 필요',
  'PHOTO-11': '10MB 사진 10장 OOM — 실제 모바일 Safari/Chrome 메모리 환경 필요',
  'SPLIT-08': '영수증 스캔은 실제 영수증 사진과 Gemini 비전 호출이 필요(라이브 AI로는 별도)',
};

const reasons = {
  'AUTH-13': '게스트→구글 로그인 데이터 승계는 OAuth 계정 2개(게스트·구글)로 확인해야 함',
  'HOME-11': '홈 오프라인 팩 목록은 같은 브라우저 세션에서 팩을 저장한 뒤에만 보여 자동 시드가 필요',
  'NEW-08': '사전에 없는 도시 텍스트 저장 흐름은 도시 검색 콤보박스 조작이 필요',
  'NEW-11': '새 일정에서 항공편까지 함께 추가하는 UI 흐름',
  'NEW-17': '항공편 포함 새 일정 생성(공항 일정 2건) UI 흐름',
  'TL-13': '플랜B는 대안 후보가 있는 항목에서만 버튼이 보여 별도 시드 필요',
  'TL-24': '장소 저장 연타는 v23.3 단위/기존 UI에서 1건 잠금 확인(매트릭스 UI 미구현)',
  'TL-25': '같은 장소 2회 추가 UI 흐름',
  'TL-26': '항목 시간을 지워 미정으로 옮기는 편집 시트 조작',
  'TL-27': '공유받은 일정 편집은 참여자 계정 2개 협업 라이브 필요',
  'PLACE-04': '해외 장소 검색(Photon/Nominatim) 네트워크 결과에 의존',
  'PLACE-09': '지도 핀 찍기 저장은 지도 타일 클릭 좌표 조작이 필요',
  'PLACE-10': '시간 지정/미정 토글은 장소 시트 수동 입력 모드에서 별도 확인 필요',
  'PLACE-11': '연속 추가 모드 조작',
  'PLACE-14': '사진 API 실패 시 플레이스홀더는 실패 응답 주입 필요',
  'PLACE-17': '현지 주소 입력·표시 흐름',
  'PLACE-18': '검색 API 차단 상태 주입(라우트 abort) 후 저장 흐름',
  'PLACE-19': '+담기와 장소명 설명 분리는 보관함 담기/상세 시트 조합 확인 필요',
  'PLACE-21': '해외 장소를 국내 일정에 담을 때 도시 전환 제안 배너',
  'MAP-02': '데모 빌드에서 구글/카카오 키 제한으로 제공자 전환이 실제로 바뀌지 않음 — 라이브에서 확인 필요',
  'MAP-07': '오프라인 지도 안내는 타일 차단 상태 주입 필요',
  'MAP-08': '카카오 키 없음/로드 실패 폴백은 키 제거 빌드 필요',
  'MAP-09': '지도 전환 중 콘솔 오류 0은 META-CONSOLE로 전 구간 확인(개별 케이스 미분리)',
  'STASH-04': '지도 핀으로 보관함 담기',
  'STASH-05': '지도 링크 붙여넣기로 담기',
  'STASH-06': '저장한 장소 1탭 담기는 PLACE-13에서 확인(보관함 화면 개별 케이스 미분리)',
  'STASH-10': '초대 링크로 보드 참여는 두 번째 계정 필요',
  'STASH-12': '선택 장소로 코스 생성(AI/빈 날 채우기) 흐름',
  'STASH-13': '코스를 내 일정으로 퍼가기 흐름',
  'EXPLORE-05': '기간 필터는 EXPLORE-05로 실행했으나 결과 개수 단언이 약함(다음 라운드 보강)',
  'EXPLORE-10': '작성자 숨기기 카드 메뉴 조작',
  'EXPLORE-14': '공개 코스 0건은 기본 샘플이 항상 있어 서버 응답 실패 상황에서만 재현',
  'SHARE-03': '공개 코스 발행은 공유 범위 시트의 발행 확인 모달 조작 필요',
  'SHARE-07': '공유 뷰에서 로그인 후 내 일정 복사·복귀 흐름',
  'SHARE-08': '초대 수락은 참여자 계정 2개 협업 라이브 필요',
  'SHARE-13': '아주 긴 공유 링크 잘림 안내는 1,800자 초과 스냅샷 시드 필요',
  'SHARE-16': '핸들 초대는 데모에 다른 프로필이 없어 결과가 없음 — 실서버 계정 2개 필요',
  'SPLIT-04': '차등 분담 합계 불일치 저장 거부 UI 흐름',
  'SPLIT-10': '송금 완료 토글은 이체가 발생하는 지출 조합에서 확인',
  'CHECK-08': '준비물 항목 삭제 UI 흐름',
  'PHOTO-01': '사진 업로드 파일 선택·압축 저장 흐름',
  'PHOTO-02': '캡션 수정 흐름',
  'PHOTO-03': '앨범 그리드 표시',
  'PHOTO-04': '앨범 PDF 내보내기 다운로드',
  'PHOTO-05': '앨범 ZIP 내보내기 다운로드',
  'PHOTO-10': '사진 삭제 후 앨범/PDF 제외',
  'PASS-09': '저장한 팩으로 오프라인 새로고침은 서비스워커 캐시 상태 조작 필요(PWA-07과 동일)',
  'FLIGHT-03': '없는 편명 조회는 라이브 공공데이터 응답에 의존',
  'AI-03': 'AI 서버 오류 응답 주입 필요',
  'AI-04': '오프라인 AI 요청',
  'AI-05': 'AI 결과 적용은 라이브 AI-05에서 버튼 존재 확인(적용 후 타임라인 검증은 미실행)',
  'AI-06': 'AI 적용 되돌리기(undo) 흐름',
  'AI-10': '생성 중 시트 닫기',
  'AI-11': '생성 중 앱 전환·네트워크 변경',
  'SUM-06': '요약 PDF 인쇄 화면 검증',
  'PWA-07': '서비스워커 캐시 후 오프라인 새로고침(SYNC-03에서 셸 복원은 확인)',
  'PWA-12': '다크 모드 색 대비 측정은 시각 판정 필요',
  'SET-04': '유효한 백업 파일 복원은 같은 브라우저에서 다운로드→업로드 왕복 필요',
  'SET-15': '다른 사람 백업 복원 병합은 두 계정 데이터 필요',
  'ROUTE-07': '공유 링크 로그인 복귀 흐름',
  'ROUTE-10': '뒤로가기 연속(시트→화면→홈) 시퀀스',
  'SYNC-04': '다른 멤버 변경 실시간 반영은 계정 2개 협업 라이브 필요',
  'SYNC-11': '소유자 삭제 후 참여자 편집은 계정 2개 협업 라이브 필요',
};

let pending = 0;
let blockedCount = 0;
for (const c of s.cases) {
  if (c.status !== 'pending' && c.status !== 'blocked') continue;
  if (blocked[c.id]) {
    c.status = 'blocked';
    c.notes = blocked[c.id];
    c.evidence = '실기기/계정 전용';
    blockedCount += 1;
  } else {
    c.status = 'pending';
    c.notes = reasons[c.id] ?? `${c.area} 영역 다음 실행 라운드`;
    c.evidence = c.evidence || '미실행';
    pending += 1;
  }
  c.updatedAt = new Date().toISOString();
}
const count = (v) => s.cases.filter((c) => c.status === v).length;
s.summary = { ...s.summary, pass: count('pass'), fail: count('fail'), pending: count('pending'), blocked: count('blocked'), total: s.cases.length };
s.updatedAt = new Date().toISOString();
writeFileSync(PATH, JSON.stringify(s, null, 1));
console.log(`pending ${pending} · blocked ${blockedCount} · pass ${count('pass')} · fail ${count('fail')} / ${s.cases.length}`);
