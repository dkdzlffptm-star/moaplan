import json

p = 'qa-matrix/progress.json'
d = json.load(open(p, encoding='utf8'))
d['updated_at'] = '2026-12-19T20:35:00.000Z'
d['version'] = '0.8.86 (v23.86)'

entry = {
    'round': 43,
    'batch': 'v23.86-r9b3 / a10-r12b2',
    'at': '2026-12-19T20:35:00.000Z',
    'version': '0.8.86 (v23.86)',
    'unit': {
        'executed': 1900,
        'passed': 1900,
        'failed': 0,
        'per_axis': {'A01': 357, 'A02': 147, 'A03': 134, 'A04': 21, 'A05': 669, 'A06': 196, 'A07': 117, 'A08': 75, 'A09': 96, 'A11': 42, 'A12': 46},
        'selection': 'qa-results/round9b3-ids.json — 19,068(비A10) 풀에서 9라운드 1~2차(3,800, round9b1/round9b2-ids.json)를 제외한 잔여 15,268건에서 축별 비례 층화 1,900건(scripts/_pick-round9b3-unit.mjs) → 475×4 --only 청크(round9b3-c1~c4.json, batch v23.86-r9b3-c1~c4). 9라운드 3차. 9라운드 누적 5,700/19,068, 잔여 13,368.',
    },
    'live': {
        'a10': {
            'executed': 180,
            'passed': 180,
            'failed': 0,
            'byFamily': {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40},
            'files': ['qa-results/a10-r12b2-c1.json', 'qa-results/a10-r12b2-c2.json'],
            'note': 'A10 실서버 12라운드 2차 — 1,004 풀에서 12라운드 1차(180)를 제외한 잔여 824건에서 층화 180건(qa-results/a10-r12b2-ids.json, scripts/_pick-round12b2.mjs, 시드 0x12b2) → 90+90 두 회차(166s·142s, --accounts qa-results/a10-r12b2-accounts.json --no-cleanup) → _a10-cleanup delete_my_account 204×3 → DB 7. 12라운드 누적 360/1,004, 잔여 644.',
        }
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작·A10 종료(204×3)·directions:live 뒤(204)·라이브 검사 뒤(204)·최종 확인(총 5회 PASS).',
    'ux': 'v23.86 — ① GuestSaveSheet 설명서형 3단 블록 다이어트: 첫 화면 = guest-save-summary(AlertTriangle · 13px 제목 "이 휴대폰의 임시 게스트 계정에만 저장돼요" + 12px "브라우저 기록·사이트 데이터를 지우거나 기기를 바꾸면 사라져요.") + details guest-sheet-more("자세히 보기 — 저장 위치 · 사라질 때 · 안전하게 남기기", 접힘 기본, 안에 guest-save-where/risk/keep 12px = 기존 3단 사실 그대로) + 초록 카드(단계 칩·경로·확인 유지). 라이브 시트 h 634→577px(390×844), 내부 스크롤 0. ② ProModal·RouteMap 수식어 감축(3,900원·VAT·청약철회·Google Play·아이폰·패스 복원·4km/h·영업시간·평점 미포함·대중교통 길안내·사실 유지; 지도 안내 펼침 208px, 첫 구간 칩 잘림 0). ③ PlanScreen quickAddLandmark 토스트 "Day N에 추가했어요 · {장소}"(3초) · 투표 확정 토스트 정리. ④ HomeScreen 목록 카드 메타 줄 mt-1.5 · gap-y-1 · leading-4 · 아이콘 gap-1, 히어로 메타 알약 leading-4. ⑤ ChecklistTab 해외여행 기본팩: isOverseasPlan(plan) || (travel && destination KRW 아님) → overseas 팩 노출, 항목 "유심·eSIM·로밍" 추가, 빈 목록 CTA "해외여행 기본팩 N개 한 번에 담기"(checklist-empty-overseas-pack). Gemini 교차검증 제안 1 반영(국내 travel_mode 제주 등 KRW 에서 해외팩 숨김).',
    'evals': {
        'gemini': 7.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 프롬프트 3,354자 (대화 405b2f2856ee0ded)',
        'gpt6luna': 7.5,
        'claude': 6.5,
        'avg': 7.2,
        'prev_avg': 7.2,
        'note': 'v23.84 와 같은 3자 구성 복귀(브라우저 정상). Gemini Pro 이미지 7.5(7.6/8.2/7.8/6.9/7.1) · Duck.ai GPT-6 Luna 텍스트 7.5(7.6/8.2/7.4/7.2/6.6) · Duck.ai Claude Haiku 5.5 텍스트 6.5(7.0/7.5/6.5/6.5/5.0). 3자 평균 7.2 = v23.84 7.2 유지. 직전(v23.85) 지적 6건: 텍스트 과밀 부분 해소(⑨), 소소한 제안 부분~해소(홈 메타 확인), 나머지 4건 보류 유지.',
    },
}
d['rounds'].append(entry)
d['note_v2386'] = "v23.86 (0.8.86) — 게스트 저장 시트 설명서형 3단 블록 다이어트(핵심 경고 13px 한 블록 + '자세히 보기' 접기, 라이브 634→577px·스크롤 0) · 페이월·지도 배지 수식어 감축(사실·계약 유지) · 빈 일정 랜드마크 토스트 'Day N에 추가했어요 · 장소'(3초) · 홈 카드 메타 줄 간격 정돈 · 해외여행 준비물 기본팩(로밍 추가·해외 목적지 노출·1탭 CTA) · 9라운드 3차 1,900/1,900(누적 5,700) · A10 12라운드 2차 180/180(누적 360) · 교차검증 실제 결함 0(제안 1 반영) · 3자 평가 Gemini Pro 이미지 7.5 + GPT-6 Luna 7.5 + Claude Haiku 5.5 6.5 → 평균 7.2(v23.84 와 동일)."
d['batches'].append({
    'batch': 'v23.86-r9b3',
    'size': 1900,
    'passed': 1900,
    'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': '2026-12-19T20:35:00.000Z',
    'note': '9라운드 3차(단위) — 9라운드 1~2차(3,800) 제외 잔여 15,268건에서 축별 비례 층화 1,900건, 475×4 --only. 앱 결함 0. 9라운드 누적 5,700/19,068.',
})
d['batches'].append({
    'batch': 'v23.86-a10-r12b2',
    'size': 180,
    'passed': 180,
    'failed': 0,
    'axes': ['A10'],
    'at': '2026-12-19T20:35:00.000Z',
    'note': 'A10 실서버 12라운드 2차 — 12라운드 1차(180) 제외 잔여 824건에서 층화 180건(rls 116·rpc 24·limit 40), 90+90 두 회차(166s·142s). 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204×3, auth.users 7. 12라운드 누적 360/1,004, 잔여 644.',
})
json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('rounds', len(d['rounds']), 'last', d['rounds'][-1]['batch'])
