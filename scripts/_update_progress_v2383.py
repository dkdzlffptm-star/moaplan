import json

p = 'qa-matrix/progress.json'
d = json.load(open(p, encoding='utf8'))
d['updated_at'] = '2026-12-19T10:50:00.000Z'
d['version'] = '0.8.83 (v23.83)'

entry = {
    'round': 40,
    'batch': 'v23.83-r8b10 / a10-r11b4',
    'at': '2026-12-19T10:50:00.000Z',
    'version': '0.8.83 (v23.83)',
    'unit': {
        'executed': 168,
        'passed': 168,
        'failed': 0,
        'per_axis': {'A01': 31, 'A02': 12, 'A03': 11, 'A04': 2, 'A05': 59, 'A06': 17, 'A07': 11, 'A08': 7, 'A09': 9, 'A11': 4, 'A12': 5},
        'selection': 'qa-results/round8b10-ids.json — 19,068(비A10) 풀에서 8라운드 1~9차(18,900건)를 제외한 잔여 168건 전량(scripts/_pick-round8b10-unit.mjs) → 1청크 --only(round8b10-c1.json, batch v23.83-r8b10-c1). 앱 결함 0. 8라운드 19,068/19,068 100% 완주(잔여 0).',
    },
    'live': {
        'a10': {
            'executed': 180,
            'passed': 180,
            'failed': 0,
            'byFamily': {'live.rls': 136, 'live.rpc': 28, 'live.limit': 16},
            'files': ['qa-results/a10-r11b4-c1.json', 'qa-results/a10-r11b4-c2.json'],
            'note': 'A10 실서버 11라운드 4차 — 1,004 풀에서 11라운드 1~3차(540건)를 제외한 잔여 464건에서 층화 180건(scripts/_pick-round11b4.mjs, live.rls 136·live.rpc 28·live.limit 16) → 90+90 두 회차(159s·137s). 게스트 3개 _a10-cleanup delete_my_account 204×3 → DB 7. 11라운드 누적 720/1,004, 잔여 284.',
        }
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작·A10 종료(204×3)·배포 전·라이브 검사 뒤(204 + --sweep 잔존 익명 1)·최종 확인.',
    'ux': 'v23.83 — ① TravelBar 칩 줄 가로 스크롤 → flex-wrap(390·360 모두 2줄 67px, scrollW==clientW, 참고 배지 잘림 0, 예보 밖은 짧게 화면+aria). ② GuestSaveSheet 복원 문장 초록 카드 한 곳(시트 550/603px, 스크롤 0). ③ 페이월 패스에서 열려요 2열 5칸(28px·미리보기 26px) + 중복 한눈에 3행 표 제거(카드 172/188px). ④ 빈 일정 요약 카드 조건부·안내 한 줄(25px)·빈 카드 여백 축소(CTA y 505→444). 신규 v2383 단위 6/6·화면 11/11·라이브 38/38.',
    'evals': {'gemini': 7.6, 'gpt6luna': 7.5, 'claude': 6.8, 'avg': 7.3},
}
d['rounds'].append(entry)
d['note_v2383'] = "v23.83 (0.8.83) — TravelBar 칩 줄 줄바꿈(잘림 0)·게스트 시트 복원 문장 1곳 압축·페이월 '패스에서 열려요' 2열 5칸(28px)·중복 '한눈에' 표 제거·빈 일정 요약 카드 조건부·안내 한 줄·빈 카드 여백 축소. 8라운드 10차 168/168 완주(19,068/19,068) · A10 r11b4 180/180(누적 720/1,004) · 3자 평균 7.3(Gemini Pro 계정 7.6 · GPT-6 Luna 7.5 · Claude Haiku 5.5 6.8)."
d['batches'].append({
    'batch': 'v23.83-r8b10',
    'size': 168,
    'passed': 168,
    'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': '2026-12-19T10:50:00.000Z',
    'note': '8라운드 10차(완주) · 8라운드 1~9차(18,900건) 제외 잔여 168건 전량 --only 실행 → 8라운드 19,068/19,068 완주(잔여 0). 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.83-a10-r11b4',
    'size': 180,
    'passed': 180,
    'failed': 0,
    'axes': ['A10'],
    'at': '2026-12-19T10:50:00.000Z',
    'note': 'A10 실서버 11라운드 4차 — rls 136·rpc 28·limit 16, 90+90 두 회차(159s·137s). 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204×3, auth.users 7. 11라운드 누적 720/1,004.',
})
json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('rounds', len(d['rounds']), 'last', d['rounds'][-1]['batch'])
