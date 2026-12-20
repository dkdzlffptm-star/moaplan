#!/usr/bin/env python3
"""v23.89 회차(round 46) progress.json 갱신 — 9라운드 6차 단위 1,900 + A10 12라운드 5차 284(전수·12라운드 100% 완주) + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T05:30:00.000Z'  # 14:30 KST
VERSION = '0.8.89 (v23.89)'

per_axis = {'A01': 357, 'A02': 146, 'A03': 133, 'A04': 22, 'A05': 669, 'A06': 196, 'A07': 117, 'A08': 76, 'A09': 96, 'A11': 42, 'A12': 46}
assert sum(per_axis.values()) == 1900
by_family = {'live.rls': 215, 'live.rpc': 44, 'live.limit': 25}
assert sum(by_family.values()) == 284

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.89-r9b6', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 6차(단위) — 9라운드 1~5차(9,500) 제외 잔여 9,568건에서 축별 비례 층화 1,900건(qa-results/round9b6-ids.json, scripts/_pick-round9b6-unit.mjs), 475×4 --only(r9b6-c1~c4). 앱 결함 0. 9라운드 누적 11,400/19,068(잔여 7,668).',
})
d['batches'].append({
    'batch': 'v23.89-a10-r12b5', 'size': 284, 'passed': 284, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 12라운드 5차 — 12라운드 1~4차(720) 제외 잔여 284건 전수(rls 215·rpc 44·limit 25, qa-results/a10-r12b5-ids.json, scripts/_pick-round12b5.mjs) → 71×4 파트(--no-cleanup, accounts a10-r12b5-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 12라운드 누적 1,004/1,004 100% 완주.',
})

d['rounds'].append({
    'round': 46,
    'batch': 'v23.89-r9b6 / a10-r12b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b6-ids.json — 19,068(비A10) 풀에서 9라운드 1~5차(9,500, round9b1~round9b5-ids.json)를 제외한 잔여 9,568건에서 축별 비례 층화 1,900건(scripts/_pick-round9b6-unit.mjs) → 475×4 --only(r9b6-c1~c4) → qa-results/round9b6-c1~c4.json (batch v23.89-r9b6-c1~c4). 앱 결함 0. 9라운드 누적 11,400/19,068(잔여 7,668).',
    },
    'live': {
        'a10': {
            'executed': 284, 'passed': 284, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r12b5-c1.json', 'qa-results/a10-r12b5-c2.json', 'qa-results/a10-r12b5-c3.json', 'qa-results/a10-r12b5-c4.json'],
            'note': 'A10 실서버 12라운드 5차 — 1,004 풀에서 12라운드 1~4차(720)를 제외한 잔여 284건 전수(qa-results/a10-r12b5-ids.json, scripts/_pick-round12b5.mjs) → 71×4 파트(--no-cleanup, accounts a10-r12b5-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 12라운드 누적 1,004/1,004 100% 완주.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 확인(보호 7/7) · A10 종료(_a10-cleanup 204×3 → 7) · 라이브 검사 뒤(204 → 7) · directions:live 뒤(204 → 7) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.89 — 외부 평가 v23.88 후속 무료 범위: ① 마이↔홈↔게스트 시트 로그인 안내 문구 일원화('1/2 백업 저장 → 2/2 Google 로그인 → 복원' · 마이 배너 본문 i18n 교체 · 버튼 'Google로 연결'→'Google로 로그인' · 홈 첫 진입 토스트·공유 시트 저장 안내) · ② GuestSaveSheet 단계 토큰 1/2·2/2 반복 압축(다음 할 일 숫자 배지→Info 아이콘 data-step 유지 · 경로·steps-note·상태·접기 요약·자세히 문단 토큰 제거 · 접기 요약 2/2 알약→LogIn 아이콘 · 칩과 버튼 배지만) · ② 랜드마크 후속 안내 중 위치 공유 말풍선·게스트 띠 잠시 숨김(닫으면 복귀) · 지도 타일 로딩 안내를 하단 가운데 알약으로(Leaflet·GoogleMapView, 실패 문구는 조건부 줄바꿈) · ④ 지도 각주 한 줄('도보 4km/h 직선거리 어림값') + 한계 줄('구간을 누르면 지도 앱 길찾기 · 대중교통·운전은 미계산') + 외부 지도 길찾기 보이는 30px·누름 44px(after ±7px) · ⑤ 장소 검색/직접 입력 보조 컷 2장(07-place-search · 07b-place-manual).",
    'evals': {
        'gemini': 7.9, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 2장(2번째 메시지) + 프롬프트 4,012자 (대화 d16cb9ec6b784183)',
        'gpt6luna': 7.6, 'claude': 7.1, 'avg': 7.5, 'prev_avg': 7.6,
        'note': 'Gemini Pro 이미지 7.9(8.1/8.2/7.7/7.7/7.6 · 보조 컷 반영 전 1차 7.8) · Duck.ai GPT-6 Luna 텍스트 7.6(7.5/8.2/7.4/7.6/7.0) · Duck.ai Claude Haiku 5.5 텍스트 7.1(6.9/7.8/7.2/7.4/6.3). 3자 평균 7.5(v23.88 7.6 대비 −0.1 — Gemini +0.3, GPT ±0.0, Claude −0.4: 텍스트 기준 문장 길이·경고 숨김 역설·단계 번호 본문 부재 지적). 직전 7건 판정: ①문구 일치 해소(3/3) ②상단 중첩 해소(이미지 실측) ③각주 정리 해소(3/3) ④터치 44px 해소(실측) ⑤로딩·토스트 부분 ⑥토큰 반복 해소(이미지 실측) ⑦보조 컷 해소(이미지 실측). 새 후보: 하단 완료 토스트가 지도 중앙 덮음 · 배너 4줄·카카오 안내 반복으로 문장 길어짐 · 후속 안내 중 기기 저장 경고 숨김 역설 · 본문 단계 번호 부재 · 외부 길찾기 보이는 높이 얇음 · 07b 하단 안내 잘림 · 복원 전 미리보기·장소 출처 표기.',
    },
})

d['note_v2389'] = (
    "v23.89 (0.8.89) — 무료 범위 UX: 마이↔홈↔시트 로그인 안내 일원화('1/2 백업 저장 → 2/2 Google 로그인 → 복원', 버튼 'Google로 로그인') · "
    "게스트 시트 단계 토큰 1/2·2/2 압축(Info·LogIn 아이콘, 경로·상태·접기·자세히 토큰 제거, 칩+버튼 배지만) · 랜드마크 후속 안내 중 위치 공유 말풍선·게스트 띠 잠시 숨김 · "
    "지도 타일 로딩 안내를 하단 가운데 알약으로 · 지도 각주 '도보 4km/h 직선거리 어림값'·한계 '…대중교통·운전은 미계산' 한 줄 + 외부 길찾기 30px(누름 44px) · "
    "장소 검색·직접 입력 보조 컷(07-place-search·07b-place-manual). "
    "9라운드 6차 1,900/1,900(누적 11,400/19,068) · A10 12라운드 5차 284/284(잔여 전수 → 12라운드 1,004/1,004 100% 완주) · v2389 단위 7/7·화면 18/18·라이브 49/49(게스트 204) · "
    "회귀 단위 56종·화면 누적 54종(v2335~v2389 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과. "
    "Gemini Pro 교차검증 [하] 라벨 불일치 반영 + Leaflet 실패 문구 줄바꿈 반영 · 히트박스 겹침 0 실측 확인(④-c) 후 재배포. "
    "3자 외부 평가 Gemini Pro 이미지 7.9 + GPT-6 Luna 7.6 + Claude Haiku 5.5 7.1 → 평균 7.5(v23.88 7.6, −0.1). "
    "배포 main 12ef52a → Vercel assets/index-BOwBi8ML.js · gh-pages assets/index-B7a04vR5.js, 둘 다 0.8.89 (v23.89)·SW moaplan-v23.89."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
