#!/usr/bin/env python3
"""v23.88 회차(round 45) progress.json 갱신 — 9라운드 5차 단위 1,900 + A10 12라운드 4차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T04:05:00.000Z'  # 13:05 KST
VERSION = '0.8.88 (v23.88)'

per_axis = {'A01': 357, 'A02': 147, 'A03': 132, 'A04': 22, 'A05': 669, 'A06': 196, 'A07': 117, 'A08': 76, 'A09': 96, 'A11': 42, 'A12': 46}
assert sum(per_axis.values()) == 1900

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.88-r9b5', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 5차(단위) — 9라운드 1~4차(7,600) 제외 잔여 11,468건에서 축별 비례 층화 1,900건(qa-results/round9b5-ids.json, scripts/_pick-round9b5-unit.mjs), 475×4 --only(r9b5-c1~c4). 앱 결함 0. 9라운드 누적 9,500/19,068(잔여 9,568).',
})
d['batches'].append({
    'batch': 'v23.88-a10-r12b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 12라운드 4차 — 12라운드 1~3차(540) 제외 잔여 464건에서 층화 180건(rls 137·rpc 28·limit 15, qa-results/a10-r12b4-ids.json, scripts/_pick-round12b4.mjs), 91+89 두 회차. 게스트 3개 재사용(--no-cleanup) → 종료 시 _a10-cleanup 204×3, auth.users 7 복귀. 12라운드 누적 720/1,004(잔여 284).',
})

d['rounds'].append({
    'round': 45,
    'batch': 'v23.88-r9b5 / a10-r12b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b5-ids.json — 19,068(비A10) 풀에서 9라운드 1~4차(7,600, round9b1~round9b4-ids.json)를 제외한 잔여 11,468건에서 축별 비례 층화 1,900건(scripts/_pick-round9b5-unit.mjs) → 475×4 --only(r9b5-c1~c4) → qa-results/round9b5-c1~c4.json (batch v23.88-r9b5-c1~c4). 앱 결함 0. 9라운드 누적 9,500/19,068(잔여 9,568).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': {'live.rls': 137, 'live.rpc': 28, 'live.limit': 15},
            'files': ['qa-results/a10-r12b4-c1.json', 'qa-results/a10-r12b4-c2.json'],
            'note': 'A10 실서버 12라운드 4차 — 1,004 풀에서 12라운드 1~3차(540)를 제외한 잔여 464건에서 층화 180건(qa-results/a10-r12b4-ids.json, scripts/_pick-round12b4.mjs) → 91+89 두 회차(--no-cleanup, accounts a10-r12b4-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 12라운드 누적 720/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 정리(보호 외 익명 3 삭제) · A10 종료(204×3) · invite·화면 검사 뒤 sweep(보호 외 0) · directions:live 뒤(204) · 라이브 검사 뒤(204) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.88 — 외부 평가 v23.87 후속 무료 범위 4건: ① 홈 고정 헤더·필터 바 불투명(반투명+backdrop-blur 제거 · 필터 바 sticky top 53px 로 헤더 아래 3px 틈 제거 · 다크 테마 dark:border-white/10) — 반투명 비침 잘림 해결 · ② 지도 안내 정돈(토글 '지도 안내' · 출처 배지 map-source-badge '● 지도 · OSM' 상시 · 4km/h 각주 map-note-detail + 외부 지도 길찾기 map-external-directions 한 줄 고정(터치 32px) · 대중교통 미계산 한 줄과 한 묶음 · 접힘 note 158px·펼침 204px) · ③ 게스트 복원 '1/2 → 2/2' 2단계(진행 막대 2칸 · 단계 칩 2개 · next-step {nextStep}/2 · 버튼 배지 1/2·2/2(스크린리더 낭독) · 경로·상태 문구 · 홈 백업/가져오기 카드 2단계 · GuestRestorePrompt) · ④ 장소 입력 예시 여행지 맞춤(PlaceSheet suggestLandmarks 10자 상한 + 긴 이름 폴백 + 주소 addressEn 연동 · TimelineTab empty-search-example · 평가 세트 ② 컷 = 05h-landmark-followup).",
    'evals': {
        'gemini': 7.6, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 프롬프트 3,360자 (대화 336f564cec84ac22)',
        'gpt6luna': 7.6, 'claude': 7.5, 'avg': 7.6, 'prev_avg': 7.4,
        'note': 'Gemini Pro 이미지 7.6(7.8/8.0/7.6/7.3/7.7) · Duck.ai GPT-6 Luna 텍스트 7.6(7.6/8.2/7.4/7.7/6.9) · Duck.ai Claude Haiku 5.5 텍스트 7.5(7.5/8.0/7.3/7.8/6.8). 3자 평균 7.6(v23.87 7.4 대비 +0.2 — Gemini +0.1, GPT +0.3, Claude +0.1). 직전 4건 판정: ①헤더 비침 해소(3/3) ②지도 안내 해소(이미지 실측) ③1/2→2/2 해소(3/3) ④장소 예시 부분(② 컷 확인 · 예시 화면 컷 없음). 새 후보: ⑧↔⑨ 로그인 안내 문구 불일치 · ② 상단 배너 4단 중첩 · 각주 2줄 줄바꿈 밀도 · 외부 길찾기 터치 44px · 지도 타일 로딩·토스트 겹침 · 단계 표기 반복 정리 · 장소 예시 커버리지.',
    },
})

d['note_v2388'] = (
    "v23.88 (0.8.88) — 무료 범위 UX 4건: 홈 고정 헤더·필터 바 불투명(반투명 비침 제거 · 필터 top 53px · 다크 테두리) · "
    "지도 안내 정돈(출처 배지 '지도 · OSM' 상시 · 4km/h 각주 + 외부 지도 길찾기 고정 · 한계 줄 한 묶음 · 접힘 158px/펼침 204px) · "
    "게스트 복원 '1/2 → 2/2' 2단계(막대 2칸·칩 2개·버튼 배지·경로·상태·홈 카드) · 장소 입력 예시 여행지 맞춤(10자 상한·폴백·addressEn)+빈 일정 예시 줄+평가 세트 ② 컷 05h-landmark-followup. "
    "9라운드 5차 1,900/1,900(누적 9,500/19,068) · A10 12라운드 4차 180/180(누적 720/1,004) · v2388 단위 6/6·화면 16/16·라이브 46/46(게스트 204) · "
    "회귀 단위 55종·화면 누적 53종(v2334 실서버 13/13 + v2335~v2388 데모 52종)·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과. "
    "Gemini Pro 교차검증 실제 결함 3건([하] 다크 테마 경계선 · 단계 배지 aria-hidden · 장소 예시 폴백) + 제안 2건(터치 32px · 주소 addressEn) 반영 후 재배포. "
    "3자 외부 평가 Gemini Pro 이미지 7.6 + GPT-6 Luna 7.6 + Claude Haiku 5.5 7.5 → 평균 7.6(v23.87 7.4, +0.2). "
    "배포 main dd403d8 → Vercel assets/index-BUWjrA6x.js · gh-pages assets/index-cNav8HNA.js, 둘 다 0.8.88 (v23.88)·SW moaplan-v23.88."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
