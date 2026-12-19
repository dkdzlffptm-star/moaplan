import json

p = 'qa-matrix/progress.json'
d = json.load(open(p, encoding='utf8'))
d['updated_at'] = '2026-12-19T13:30:00.000Z'
d['version'] = '0.8.85 (v23.85)'

entry = {
    'round': 42,
    'batch': 'v23.85-r9b2 / a10-r12b1',
    'at': '2026-12-19T13:30:00.000Z',
    'version': '0.8.85 (v23.85)',
    'unit': {
        'executed': 1900,
        'passed': 1900,
        'failed': 0,
        'per_axis': {'A01': 357, 'A02': 147, 'A03': 134, 'A04': 21, 'A05': 669, 'A06': 196, 'A07': 117, 'A08': 75, 'A09': 96, 'A11': 42, 'A12': 46},
        'selection': 'qa-results/round9b2-ids.json — 19,068(비A10) 풀에서 9라운드 1차(1,900, round9b1-ids.json)를 제외한 잔여 17,168건에서 축별 비례 층화 1,900건(scripts/_pick-round9b2-unit.mjs) → 475×4 --only 청크(round9b2-c1~c4.json, batch v23.85-r9b2-c1~c4). 9라운드 2차. 9라운드 누적 3,800/19,068.',
    },
    'live': {
        'a10': {
            'executed': 180,
            'passed': 180,
            'failed': 0,
            'byFamily': {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40},
            'files': ['qa-results/a10-r12b1-c1.json', 'qa-results/a10-r12b1-c2.json'],
            'note': 'A10 실서버 12라운드 1차 — 새 순환 12라운드 첫 회차. 1,004 풀에서 층화 180건(qa-results/a10-r12b1-ids.json, scripts/_pick-round12b1.mjs, 시드 0x12b1) → 90+90 두 회차(156s·162s, --accounts --no-cleanup) → _a10-cleanup delete_my_account 204×3 → DB 7. 12라운드 누적 180/1,004.',
        }
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작·A10 종료(204×3)·directions:live 뒤·라이브 검사 뒤(204)·최종 확인.',
    'ux': 'v23.85 — ① 지도 안내 펼침 높이 압축: map-note py-1.5 · badges mb-1 · badge-detail/note-detail py-0.5 · route-map-segments py-1.5 (13px·문구 유지; map-meta-body mt-1.5 유지로 배지 after 누름 확장이 토글을 덮던 회귀 방지). 라이브 03c 첫 구간 칩 737~769 ≤ 하단 탭 777(잘림 0), map-note 115→187(직전 119→199), 03c 208. ② 마이 백업·복원 카드에 복원 시험 한 줄(me-backup-trial-hint 12px: "복원 전에 저장한 파일로 바로 시험해 볼 수 있어요 — 복원해도 지금 일정은 그대로 남아요."). ③ 페이월 베타 상태 두 줄 분리: pro-status-now "지금은 베타 무료 체험 중"(초록 점) · pro-status-launch "정식 출시 후 팀 패스 3,900원 예정"(호박 점) — Gemini 교차검증 [하] 반영해 라벨 알약 제거·색 점 + flex-wrap, CTA 아래 한 줄 "누르면 30일 체험이 켜져요", 칩 "베타 · 실결제 없이 30일" 유지, 3,900원 1회, 모달 여백 2~4px 축소로 카드 610 ≤ CTA 642. ④ 평가 컷: ⑧ 06a-me-top(마이 상단 백업·복원 카드) · ⑦ 05b 이용 안내 펼침.',
    'evals': {
        'gemini': 7.5,
        'gemini_model': 'gemini-3.8-flash 무료 API · 이미지 10장 (Pro 브라우저 세션은 사용량 크레딧 소진)',
        'alt_a': 7.9,
        'alt_b': 8.3,
        'gpt6luna': None,
        'claude': None,
        'avg': 7.9,
        'prev_avg': 7.2,
        'note': 'Duck.ai(GPT-6 Luna·Claude Haiku 5.5) 접속 불가(브라우저 크레딧 소진 + 직접 HTTP 418 ERR_BN_LIMIT) → 텍스트 전용 대체 평가자 2개(gemini-3-flash-preview 7.9 · gemini-3.5-flash-lite 8.3)로 대체. 조건이 달라 v23.84 평균 7.2와 직접 비교 금지. 이미지 실측 Gemini 3.8 Flash 7.5(직전 Pro 7.5와 같은 점수대), 직전 지적 6건 중 5건 해소·1건 보류 유지 판정.',
    },
}
d['rounds'].append(entry)
d['note_v2385'] = "v23.85 (0.8.85) — 지도 안내 펼침 높이 압축(첫 구간 칩 잘림 0) · 마이 백업·복원 카드 복원 시험 한 줄 · 페이월 베타 상태 두 줄 분리(지금은 베타 무료 체험 중 / 정식 출시 후 팀 패스 3,900원 예정 · 색 점) · 평가 ⑧ 06a-me-top · ⑦ 05b 이용 안내 펼침 · 9라운드 2차 1,900/1,900 · A10 12라운드 1차 180/180 · 교차검증 [하] 1건 반영 · 평가 Gemini 3.8 Flash(이미지) 7.5 + 대체 텍스트 2개 7.9·8.3 (Duck.ai 접속 불가)."
d['batches'].append({
    'batch': 'v23.85-r9b2',
    'size': 1900,
    'passed': 1900,
    'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': '2026-12-19T13:30:00.000Z',
    'note': '9라운드 2차(단위) — 9라운드 1차(1,900) 제외 잔여 17,168건에서 축별 비례 층화 1,900건, 475×4 --only. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.85-a10-r12b1',
    'size': 180,
    'passed': 180,
    'failed': 0,
    'axes': ['A10'],
    'at': '2026-12-19T13:30:00.000Z',
    'note': 'A10 실서버 12라운드 1차 — rls 116·rpc 24·limit 40, 90+90 두 회차(156s·162s). 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204×3, auth.users 7. 12라운드 누적 180/1,004.',
})
json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('rounds', len(d['rounds']), 'last', d['rounds'][-1]['batch'])
