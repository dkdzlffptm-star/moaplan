#!/usr/bin/env python3
"""v23.126 회차(round 83) progress.json 갱신 — 단위 13라운드 11차 1,674(13라운드 22,437/22,437 100% 완주) + A10 19라운드 5차 284(19r 1,004/1,004 완주) + 3자 외부 평가(Gemini Pro 이미지 20장 9.0 · GPT-6 Luna 8.4 · Haiku 5.5 8.2 → 평균 8.5 · 목표 9.5)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-25T03:30:00.000Z'  # 2026-12-25 12:30 KST 부근 (11:00 정기 회차 실행 기록)
VERSION = '0.8.126 (v23.126)'

pick = json.loads(Path('qa-results/round13b11-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] if isinstance(v, dict) else v for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1674, per_axis
a10 = json.loads(Path('qa-results/a10-r19b5-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 284, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.126-r13b11', 'size': 1674, 'passed': 1674, 'failed': 0,
    'axes': list(per_axis.keys()), 'at': AT,
    'note': '단위 13라운드 11차 — 13라운드 1~10차(20,763) 제외 잔여 풀 1,674건 전량(seed 0x13bb · qa-results/round13b11-ids.json, scripts/_pick-round13b11-unit.mjs · 419×3+417 순차 청크 · 13라운드 22,437/22,437 100% 완주). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.126-a10-r19b5', 'size': 284, 'passed': 284, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 19라운드 5차 — 19r1~4(720) 제외 잔여 284 전량(rls 198·rpc 41·limit 45 · seed 0x19b5 · qa-results/a10-r19b5-ids.json · scripts/_pick-round19b5.mjs · 143+141). 종료 시 게스트 204×3 정리 + verify:accounts --sweep → auth.users 7. 19라운드 1,004/1,004 완주.',
})

d['rounds'].append({
    'round': 83,
    'batch': 'v23.126-r13b11 / a10-r19b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1674, 'passed': 1674, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round13b11-ids.json — 13라운드 1~10차(20,763) 제외 잔여 풀 1,674건 전량(scripts/_pick-round13b11-unit.mjs · seed 0x13bb · 겹침 0) → 419×3+417 순차 청크(round13b11-c1~c4.json, 모두 통과). 13라운드 22,437/22,437 완주.',
    },
    'live': {
        'a10': {
            'executed': 284, 'passed': 284, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r19b5-c1.json', 'qa-results/a10-r19b5-c2.json'],
            'note': '19라운드 5차 — 19r1~4(720) 제외 잔여 284 전량(rls 198·rpc 41·limit 45 · seed 0x19b5). c1(143) + c2(141) → 게스트 204×3 정리 + sweep → 7. 19라운드 1,004/1,004 완주.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — A10 19r5 게스트 204×3 정리 + sweep → 7 · directions:live 게스트 204 · invite 게스트 204×4 → 7 · 라이브 검사 게스트 204 · 종료 verify:accounts --sweep → 7.',
    'ux': "v23.126 — v23.125 3자 평가(평균 8.4) 후보 4건(무료·웹 범위): ① 게스트 저장 시트 문장 경량화 — 완료 조건(finish)을 복원 안내 13px 한 줄에 합침('로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요.') · 경로 도움 줄(path-help) 제거(사실은 '자세히 보기' 안 안전 조치 문단 끝에 유지) · 시트 h 469(390)/484(360) · 첫 화면 문장 종결 2곳 ② 홈 하단 컨트롤 시각적 무게 정리 — 백업 내보내기·홈 화면 추가를 보조 텍스트 링크(underline · ink-soft · 그림자/테두리/흰 배경 0 · 32px 터치)로, 예시 일정 토글도 카드 껍데기 제거(36px 유지) → '+ 새 일정' FAB 부각 ③ 지도 폴백 힌트 사용자 언어 축약 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' (31자 · 구글/카카오 동일 · en 포함) ④ 페이월 '자세한 이용 안내' 2·3묶음 위 얇은 구분선(1px #EEF1F5)+pt 6px · 12px/18px·불릿 3묶음·약관 유지 · 아코디언 h 444 ≤ 450. 신규 검사 v23126 단위 7/7·화면 10/10·라이브 142/142(1x 44장) · 구계약 갱신(버전 리터럴·지도 힌트·게스트 시트 13px 문구 계약). 교차검증 gemini-3.8-flash 실결함 없음 [상]0[중]0[하]0 승인.",
    'evals': {
        'gemini': 9.0,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 이미지 20장(1x 390 메인 10 + 보조 6 + 360×800 4) · 1차 10장 8.9 → 2차 20장 최종 9.0 (대화 691c1f48011d3cf5 · 최종 9.1/9.2/8.8/9.0/9.0/9.0) · 후보 ①②③④ PASS · ⑤ 확인 불가(실기기·URL 생성)',
        'gemini_first': 8.9,
        'gpt6luna': 8.4,
        'claude': 8.2,
        'avg': 8.5,
        'prev_avg': 8.4,
        'goal': 9.5,
        'note': '3자 전원 실시 — Gemini Pro 이미지 20장 9.0(9.1/9.2/8.8/9.0/9.0/9.0 · ▲0.4) · GPT-6 Luna 텍스트 8.4(8.6/8.8/8.2/8.5/7.9/8.4 · ▲0.1) · Haiku 5.5 텍스트 8.2(7.8/8.6/8.2/8.5/7.4/8.2 · 0.0) → 3자 평균 8.5(▲0.1 · 평균 8.533). 사용자 지시(2026-12-25 12:26)로 목표가 9.5로 상향 — 기존 목표 8.5는 처음 달성. 병목: 실결제 없는 베타(수익 검증 부재) · 게스트→계정 수동 이관 · 지도 의존성/OSM 폴백·해외 데이터 · (Gemini) 05-guest-save-sheet 진행 박스 잔여 밀도 · 05h 토글 간격 · 07-second-plan-nudge 토스트가 하단 칩을 잠시 덮음. 다음 후보: ① 07-second-plan-nudge 토스트 위치 조정 ② 게스트 시트 진행 박스 간격·1단계 소제목 아이콘 정리 ③ 05h 위치 공유/상태만 토글 간격 ④ 03c 배지 4개 좌우 여백 ⑤ 외부 지도 링크 실기기 확인(사용자 몫).',
    },
})

d['note_v23126'] = (
    "v23.126 (0.8.126) — v23.125 3자 평가(평균 8.4) 후보 4건(무료·웹 범위): "
    "① 게스트 저장 시트 문장 경량화 — 완료 조건을 복원 안내 13px 한 줄에 합침 · path-help 제거(사실은 자세히 보기 안) · h 469/484 "
    "② 홈 하단 컨트롤 시각적 무게 정리 — 백업 내보내기·홈 화면 추가·예시 일정 토글을 보조 텍스트 링크로(그림자/테두리/흰 배경 0 · 32/36px 터치) · '+ 새 일정' FAB 부각 "
    "③ 지도 폴백 힌트 사용자 언어 축약('지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 31자 · 구글/카카오 동일) "
    "④ 페이월 '자세한 이용 안내' 3묶음 스캔성(2·3묶음 border-t #EEF1F5 + pt 6px · 12px/18px 유지 · h 444 ≤ 450). "
    "교차검증(gemini-3.8-flash · 10.8s · tokens 7,327 · diff 208줄) [상]0[중]0[하]0 — 실결함 없음 승인. "
    "단위 13라운드 11차 1,674/1,674(잔여 전량 · 419×3+417 · 누적 13라운드 22,437/22,437 100% 완주) · A10 19라운드 5차 284/284(rls 198·rpc 41·limit 45 · 143+141 · 19r 1,004/1,004 완주). "
    "v23126 단위 7/7·화면 10/10·라이브 142/142(게스트 204 · 1x 44장 · DB 7) · 화면 회귀 90/90 · 단위 93종 실패 0 · directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44·v2334 13. "
    "3자 외부 평가: Gemini Pro 이미지 20장 9.0(9.1/9.2/8.8/9.0/9.0/9.0 · 1차 8.9 → 2차 9.0 · 후보 ①②③④ PASS · ⑤ 확인 불가) · GPT-6 Luna 8.4(8.6/8.8/8.2/8.5/7.9/8.4) · Haiku 5.5 8.2(7.8/8.6/8.2/8.5/7.4/8.2) → 3자 평균 8.5(▲0.1 · 8.533) · 사용자 지시로 목표 9.5 상향(기존 목표 8.5 첫 달성 · 9.5까지 −1.0). "
    "배포 main 3c2e320 → Vercel assets/index-Dm4SIM5_.js · gh-pages assets/index--cx_Dspc.js, 둘 다 0.8.126 (v23.126)·SW moaplan-v23.126."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
