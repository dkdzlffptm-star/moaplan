import json

p = 'qa-matrix/progress.json'
d = json.load(open(p, encoding='utf8'))
d['updated_at'] = '2026-12-19T12:10:00.000Z'
d['version'] = '0.8.84 (v23.84)'

entry = {
    'round': 41,
    'batch': 'v23.84-r9b1 / a10-r11b5',
    'at': '2026-12-19T12:10:00.000Z',
    'version': '0.8.84 (v23.84)',
    'unit': {
        'executed': 1900,
        'passed': 1900,
        'failed': 0,
        'per_axis': {'A01': 357, 'A02': 147, 'A03': 134, 'A04': 21, 'A05': 669, 'A06': 196, 'A07': 118, 'A08': 75, 'A09': 95, 'A11': 42, 'A12': 46},
        'selection': 'qa-results/round9b1-ids.json — 19,068(비A10) 풀에서 축별 비례 층화 1,900건(scripts/_pick-round9b1-unit.mjs, 8라운드와 다른 반스텝 오프셋) → 475×4 --only 청크(round9b1-c1~c4.json, batch v23.84-r9b1-c1~c4). 9라운드 1차.',
    },
    'live': {
        'a10': {
            'executed': 284,
            'passed': 284,
            'failed': 0,
            'byFamily': {'live.rls': 216, 'live.rpc': 44, 'live.limit': 24},
            'files': ['qa-results/a10-r11b5-c1.json', 'qa-results/a10-r11b5-c2.json', 'qa-results/a10-r11b5-c3.json'],
            'note': 'A10 실서버 11라운드 5차 — 1,004 풀에서 11라운드 1~4차(720건)를 제외한 잔여 284건 전량(qa-results/a10-r11b5-ids.json, live.rls 216·live.rpc 44·live.limit 24) → 95+95+94 셋(182s·164s·145s, --accounts --no-cleanup) → _a10-cleanup delete_my_account 204×3. 11라운드 1,004/1,004 완주(잔여 0).',
        }
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작·A10 종료(204×3)·라이브 검사 뒤(204)·최종 확인.',
    'ux': 'v23.84 — ① 복원 경로 1탭: 마이 상단 me-backup-card(백업 파일 저장·백업 파일에서 복원 각 44px 버튼), 고급은 저장소·앱 버전만, 경로 문구 "마이 › \'백업 파일에서 복원\'"(영문 포함) 통일. ② 홈 카드 레이아웃 통일: 히어로·목록 카드 같은 INVITE_PILL_CLASS(\'일행 초대\' 알약)·EXAMPLE_BADGE_CLASS(\'예시\' 흰 알약)·협업 상태 상단 줄 오른쪽(0=ink-soft·활성=brand-700), 목록 카드 메타 pr-[48px]·gap-x-2로 360px 한 줄(128·148px). ③ 중요 고지 13px 상향(게스트 시트 4곳·지도 3곳·마이 경고·데모 안내 12px ink-soft·복원 안내 시트) + 게스트 시트 1/2단계 구분선(시트 576/598px, 스크롤 0). ④ 페이월 접힌 5행 비교표(pro-compare-toggle) 제거 → 2열 격자 CSV·PDF/저장·열람 완결, 견본 미리보기 한 줄 28px(히트 44px)·\'정산 리포트 ↗\'/\'오프라인 팩 ↗\', 카드 213/229px, ⑦ 컷 개선.',
    'evals': {'gemini': 7.5, 'gpt6luna': 7.3, 'claude': 6.9, 'avg': 7.2},
}
d['rounds'].append(entry)
d['note_v2384'] = "v23.84 (0.8.84) — 복원 1탭(마이 상단 백업·복원 카드)·홈 카드 레이아웃 통일·중요 고지 13px 상향·페이월 5행 비교표 제거(2열 격자 완결·견본 미리보기 한 줄) · 9라운드 1차 1,900/1,900 · A10 11라운드 1,004/1,004 완주 · 교차검증 3건 수정 · 3자 평균 7.2 (Gemini Pro 7.5 · GPT-6 Luna 7.3 · Claude 6.9)."
d['batches'].append({
    'batch': 'v23.84-r9b1',
    'size': 1900,
    'passed': 1900,
    'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': '2026-12-19T12:10:00.000Z',
    'note': '9라운드 1차(단위) — 19,068 풀 축별 비례 층화 1,900건, 475×4 --only. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.84-a10-r11b5',
    'size': 284,
    'passed': 284,
    'failed': 0,
    'axes': ['A10'],
    'at': '2026-12-19T12:10:00.000Z',
    'note': 'A10 실서버 11라운드 5차(잔여 전량) — rls 216·rpc 44·limit 24, 95+95+94 셋(182s·164s·145s). 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204×3, auth.users 7. 11라운드 1,004/1,004 완주(잔여 0).',
})
json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('rounds', len(d['rounds']), 'last', d['rounds'][-1]['batch'])
