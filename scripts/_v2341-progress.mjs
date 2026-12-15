import { readFileSync, writeFileSync } from 'node:fs';

const f = 'qa-matrix/progress.json';
const p = JSON.parse(readFileSync(f, 'utf8'));
p.updated_at = '2026-12-15T02:10:00Z';
p.version = '0.8.41 (v23.41)';
p.batches = [
  ...(p.batches ?? []),
  {
    batch: 'v23.41-r4b4',
    size: 2316,
    passed: 2316,
    failed: 0,
    axes: ['A01', 'A02', 'A03', 'A05', 'A06', 'A07', 'A08', 'A09', 'A12'],
    at: '2026-12-15T02:12:00Z',
    note: '4라운드 4차 — 1·2·3차(1,827+3,141+2,836)와 겹치지 않는 새 표본 2,316(query: round4b4-ids.json). A04·A11은 풀 소진. 실패 0.',
  },
  {
    batch: 'v23.41-a10-r4b2',
    size: 200,
    passed: 200,
    failed: 0,
    axes: ['A10'],
    at: '2026-12-15T02:25:00Z',
    note: 'A10 실서버 4라운드 2차 — rls 120·rpc 40·limit 40 층화(r4b1 160건 제외 + 최근 실행이 가장 오래된 케이스 우선), 100+100 두 회차, 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204, auth.users 6개 복귀. A10 4라운드 360/1,004.',
  },
];
p.note_v2341 =
  'v23.41 (0.8.41) — 4라운드 4차 단위 2,316 + A10 4라운드 2차 200. 화면 수정: ① 홈 카드별 일행 초대 버튼(32px, 일정+공유 시트) ② 약속 라이브 압축(카드 197→150px, 타임라인 첫 항목 y481→434, 내 상태 칩에 꺾쇠) ③ 지도 번호 핀 터치 상자 36px·흰 번호 대비 3.52→4.95:1 ④ 공유 시트 내보내기 27→32px(+44px 히트) ⑤ 카톡 요약 미리보기 10.5→11.5px. 검사: v2341 단위 7/7·화면 12/12, UI 42/0, QA 49/49, 페이지 44/44, v2334 13/13, v2335 23/23, v2337 13/13, v2338 10/10, v2339 12/12, v2340 11/11, 길찾기 26/26·라이브 17/17, 초대 46/46, 회귀 단위 31묶음 통과.';
writeFileSync(f, JSON.stringify(p, null, 1));
console.log('ok', p.batches.slice(-2).map((b) => b.batch).join(','));
