#!/usr/bin/env python3
"""v23.125 회차(round 82) progress.json 갱신 — 단위 13라운드 10차 1,900(누적 23,441 유지) + A10 19라운드 4차 180(19r 720/1,004) + 3자 외부 평가(Gemini Pro 이미지 20장 8.6 · GPT-6 Luna 8.3 · Haiku 5.5 8.2 → 평균 8.4)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-25T09:10:00.000Z'  # 2026-12-25 18:10 KST 부근 (04:00 정기 회차 실행 기록)
VERSION = '0.8.125 (v23.125)'

pick = json.loads(Path('qa-results/round13b10-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] if isinstance(v, dict) else v for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r19b4-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.125-r13b10', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()), 'at': AT,
    'note': '단위 13라운드 10차 — 13라운드 1~9차(18,863) 제외 풀 3,574에서 축별 비례 층화 1,900건(seed 0x13ba · qa-results/round13b10-ids.json, scripts/_pick-round13b10-unit.mjs · 475×4 순차 청크 · 누적 23,441/23,441 유지). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.125-a10-r19b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 19라운드 4차 — 19r1~3(540) 제외 풀 464에서 가족별 비례 층화 180(rls 126·rpc 25·limit 29 · seed 0x19b4 · qa-results/a10-r19b4-ids.json · scripts/_pick-round19b4.mjs · 91+89). 종료 시 게스트 204×3 정리 + verify:accounts --sweep → auth.users 7. 19라운드 누적 720/1,004.',
})

d['rounds'].append({
    'round': 82,
    'batch': 'v23.125-r13b10 / a10-r19b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round13b10-ids.json — 13라운드 1~9차(18,863) 제외 풀 3,574에서 축별 비례 층화 1,900건(scripts/_pick-round13b10-unit.mjs · seed 0x13ba · 겹침 0) → 475×4 순차 청크(round13b10-c1~c4.json, 모두 475/475).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r19b4-c1.json', 'qa-results/a10-r19b4-c2.json'],
            'note': '19라운드 4차 — 19r1~3(540) 제외 풀 464에서 층화 180(rls 126·rpc 25·limit 29 · seed 0x19b4). c1(91) + c2(89) → 게스트 204×3 정리 + sweep → 7. 19라운드 누적 720/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — A10 19r4 게스트 204×3 정리 + sweep → 7 · directions:live 게스트 204 · invite 게스트 204×4 → 7 · 라이브 검사 게스트 204·새 게스트 204 · 종료 verify:accounts --sweep → 7.',
    'ux': "v23.125 — v23.124 3자 평가(평균 8.3) 후보 5건(무료·웹 범위): ① 마이 백업·복원 카드 제목 아래 첫 줄 '게스트 일정: 백업 저장 → 로그인 → 여기서 복원'(en 'Guest plans: save backup → sign in → restore here' · 12px semibold brand-700 · h 17 · 조건부 두 안내와 배타) ② 게스트 둘째 일정 백업 권유 토스트 실화면 캡처 07-second-plan-nudge 를 평가 세트에 포함 ③ 복원 완료 배너 경량화 — 요약 한 문장 · 버튼 한 줄 · h 223→161(−27.8%) ④ googleRouteUrl 출발·도착 장소명 텍스트 + directionUrlForApp google 이름-only from(2자↑) — verify:directions 26/26 불변 ⑤ 페이월 유료 칸 '총무 정산을 파일로 남겨요' 다이어트 · 신규 검사 v23125 단위 8/8·화면 14/14·라이브 141/141(1x 44장) · 구계약 갱신(v23120·v2381·v2382·v2343·v2384·v2385 check/unit). 교차검증 [상]0[중]1[하]2 승인.",
    'evals': {
        'gemini': 8.6,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 이미지 20장(1x 10 + 보조 6 + 360 4 · 07-second-plan-nudge 포함) · 1차 10장 8.5 → 2차 20장 최종 8.6 (대화 2f960c2fd9d0b2bf · 최종 8.6/8.7/8.4/8.7/8.6/8.6) · 후보 ①②③⑤ PASS · ④ 확인 불가(URL 생성은 스크린샷으로 검증 불가)',
        'gemini_first': 8.5,
        'gpt6luna': 8.3,
        'claude': 8.2,
        'avg': 8.4,
        'prev_avg': 8.3,
        'note': '3자 전원 실시 — Gemini Pro 이미지 20장 8.6(8.6/8.7/8.4/8.7/8.6/8.6 · 0.0) · GPT-6 Luna 텍스트 8.3(8.4/8.7/8.1/8.3/7.8/8.3 · 0.0) · Haiku 5.5 텍스트 8.2(8.2/8.6/8.4/8.5/7.6/8.2 · ▲0.1) → 3자 평균 8.4(▲0.1 · 평균 8.367) · 목표 8.5까지 −0.1. 병목: 실결제 없는 베타(수익 검증 부재) · 게스트→계정 수동 이관 · 지도 의존성/OSM 폴백·해외 데이터 · 게스트 저장 시트 문장 밀도(Gemini). 다음 후보: ① 게스트 저장 시트 문장 경량화 ② 홈 하단 컨트롤 시각적 무게 정리 ③ 폴백 힌트 사용자 언어로 축약 ④ 페이월 상세 안내 스캔성 ⑤ 외부 지도 링크 실제 기기 확인(사용자 몫).',
    },
})

d['note_v23125'] = (
    "v23.125 (0.8.125) — v23.124 3자 평가(평균 8.3) 후보 5건(무료·웹 범위): "
    "① 마이 백업·복원 카드 첫 줄 3단계 순서 상시 노출('게스트 일정: 백업 저장 → 로그인 → 여기서 복원' · 12px h 17 · 조건부 두 안내와 배타) "
    "② 둘째 일정 백업 권유 토스트 실화면 캡처 07-second-plan-nudge 평가 세트 포함 "
    "③ 복원 완료 배너 경량화(요약 한 문장 · 버튼 한 줄 · h 223→161 −27.8%) "
    "④ 외부 지도 길찾기 링크 출발·도착 장소명 텍스트(googleRouteUrl · directionUrlForApp google 이름-only from 2자↑ · verify:directions 26/26 불변) "
    "⑤ 페이월 유료 칸 문구 다이어트('총무 정산을 파일로 남겨요' · 항목명은 아래 격자 한 곳). "
    "교차검증(gemini-3.8-flash · 131.5s · tokens 19,247 · diff 235줄) [상]0[중]1[하]2 승인(중1·하2 반영). "
    "단위 13라운드 10차 1,900/1,900(풀 3,574 · 475×4 · 누적 23,441 유지) · A10 19라운드 4차 180/180(rls 126·rpc 25·limit 29 · 91+89 · 19r 720/1,004). "
    "v23125 단위 8/8·화면 14/14·라이브 141/141(게스트 204 · 1x 44장 · DB 7) · 화면 회귀 89/89 · 단위 92종 실패 0 · directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44·v2334 13. "
    "3자 외부 평가: Gemini Pro 이미지 20장 8.6(8.6/8.7/8.4/8.7/8.6/8.6 · 후보 ①②③⑤ PASS · ④ 확인 불가) · GPT-6 Luna 8.3(8.4/8.7/8.1/8.3/7.8/8.3) · Haiku 5.5 8.2(8.2/8.6/8.4/8.5/7.6/8.2) → 3자 평균 8.4(+0.1) · 목표 8.5 −0.1. "
    "배포 main f19faa1 → Vercel assets/index-DbF-_JU8.js · gh-pages assets/index-CjE-AZ1g.js, 둘 다 0.8.125 (v23.125)·SW moaplan-v23.125."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
