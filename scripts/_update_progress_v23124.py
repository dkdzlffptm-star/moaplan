#!/usr/bin/env python3
"""v23.125 회차(round 81) progress.json 갱신 — 단위 13라운드 9차 3,000(누적 23,441 유지) + A10 19라운드 3차 180(19r 540/1,004) + 3자 외부 평가(Gemini Pro 이미지 20장 8.6 · GPT-6 Luna 8.3 · Haiku 5.5 8.1 → 평균 8.3)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-24T16:40:00.000Z'  # 2026-12-25 01:40 KST
VERSION = '0.8.125 (v23.125)'

pick = json.loads(Path('qa-results/round13b9-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] if isinstance(v, dict) else v for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 3000, per_axis
a10 = json.loads(Path('qa-results/a10-r19b3-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.125-r13b9', 'size': 3000, 'passed': 3000, 'failed': 0,
    'axes': list(per_axis.keys()), 'at': AT,
    'note': '단위 13라운드 9차 — 13라운드 1~8차(15,863) 제외 풀 6,574에서 축별 비례 층화 3,000건(seed 0x13b9 · qa-results/round13b9-ids.json, scripts/_pick-round13b9-unit.mjs · 750×4 순차 청크 · 누적 23,441/23,441 유지). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.125-a10-r19b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 19라운드 3차 — 19r1·19r2(360) 제외 풀 644에서 가족별 비례 층화 180(rls 126·limit 28·rpc 26 · seed 0x19b3 · qa-results/a10-r19b3-ids.json · 90+90 · 141s·155s). 종료 시 게스트 204 정리 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 81,
    'batch': 'v23.125-r13b9 / a10-r19b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 3000, 'passed': 3000, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round13b9-ids.json — 13라운드 1~8차(15,863) 제외 풀 6,574에서 축별 비례 층화 3,000건(scripts/_pick-round13b9-unit.mjs · seed 0x13b9 · 겹침 0) → 750×4 순차 청크(round13b9-c1~c4.json, 모두 750/750).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r19b3-c1.json', 'qa-results/a10-r19b3-c2.json'],
            'note': '19라운드 3차 — 19r1·19r2(360) 제외 풀 644에서 층화 180(rls 126·limit 28·rpc 26 · seed 0x19b3). c1(90 · 141s) + c2(90 · 155s) → 게스트 204 정리 + sweep → 7. 19라운드 누적 540/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — A10 19r3 게스트 3×2회는 각 회차 종료 시 204 정리 · directions:live 게스트 204 · invite 게스트 204×4 → 7 · 라이브 검사 게스트 204 · 종료 verify:accounts --sweep → 7.',
    'ux': "v23.125 — v23.123 3자 평가(평균 8.3) 후보 5건(무료·웹 범위): ① 로그인 화면 게스트 백업 한 줄을 3단계 순서 '게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원'(en 동일 뜻 · 12px semibold brand-700 · readGuestImportHint 있을 때만 · 390/360 2줄 h 41)으로 바꾸고 라이브 캡처 login-guest-backup-note 를 평가 세트에 추가(대조군 확인) ② 게스트 이관 안내 3단계 행동 순서 정렬 — 마이 힌트 \"게스트 때 백업해 두었다면 — 백업 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요.\" · 게스트 시트·로그인 화면과 같은 순서 말 ③ 지도 폴백 한계 근접 배치 — OSM 폴백 상자(map-meta-head) 가운데에 '이동시간은 추정' 칩(map-fallback-estimate · 12px bold ink-soft · whitespace-nowrap · title 어림값 근거) · 390/360 상자 h 28(≤32) · 칩 85×16 · 같은 한 줄 · 잘림 0 ④ 무료 한도 vs 팀 패스 한 카드 비교 — 코드 변경 없음(pro-compare-glance 에 이미 무료→팀 패스 범례·5항목 숫자·CSV·PDF·최대 10명) ⑤ 게스트 둘째 일정 백업 권유 — lib/guestNudge takeSecondPlanNudge(SECOND_PLAN_NUDGE_KEY · 게스트·≥2·기기당 1회) · NewPlanSheet 두 경로 else-if(첫 일정 토스트와 배타) · '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요'(4600ms). 신규 검사 v23124 단위 8/8·화면 16/16·라이브 138/138 · 구계약 갱신(verify:qa 목록 경합 대기 · v23123·v2379·v2373·v2388·버전 리터럴). 교차검증 [상]0[중]1[하]2 승인.",
    'evals': {
        'gemini': 8.6,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · Helium · 이미지 20장(1x 10 + 보조 6 + 360 4 · login-guest-backup-note 포함) · 1차 10장 8.5 → 2차 20장 최종 8.6 (대화 cc586334feea0fb3 · 최종 8.6/8.7/8.6/8.7/8.4/8.6) · 후보 ①③④ PASS · ② 부분(마이 백업·복원 카드 3단계 문구 미노출) · ⑤ 확인 불가(토스트 실화면 없음)',
        'gemini_first': 8.5,
        'gpt6luna': 8.3,
        'claude': 8.1,
        'avg': 8.3,
        'prev_avg': 8.3,
        'note': '3자 전원 실시 — Gemini Pro 이미지 20장 8.6(8.8/8.7/8.6/8.7/8.4/8.6 · ▼0.1) · GPT-6 Luna 텍스트 8.3(8.4/8.6/8.1/8.4/7.8/8.3 · ▲0.1) · Haiku 5.5 텍스트 8.1(8.1/8.5/8.0/8.3/7.4/8.1 · ▲0.1) → 3자 평균 8.3(0.0 · 평균 8.333) · 목표 8.5까지 −0.2. 병목: 실결제 없는 베타(수익 검증 부재) · 게스트→계정 수동 이관 · 지도 의존성/OSM 폴백·해외 데이터. 다음 후보: ① 마이 백업·복원 카드 첫 줄에 3단계 순서 상시 노출 ② 둘째 일정 토스트 라이브 캡처 추가 ③ 복원 완료 배너·게스트 시트 문장 경량화 ④ 외부 지도 길찾기 링크 출발지·도착지 미리 채우기 ⑤ 페이월 상단 두 칸·하단 표 중복 정리.',
    },
})

d['note_v23124'] = (
    "v23.125 (0.8.125) — v23.123 3자 평가(평균 8.3) 후보 5건(무료·웹 범위): "
    "① 로그인 화면 게스트 백업 한 줄 3단계 문구('게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원' · 2줄 h 41) + 라이브 캡처 login-guest-backup-note 를 평가 세트에 포함 "
    "② 게스트 이관 안내 3단계 순서 정렬(마이 힌트 \"게스트 때 백업해 두었다면 — 백업 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요.\" · 게스트 시트·로그인 화면과 같은 말) "
    "③ 지도 폴백 상자 안 '이동시간은 추정' 칩(map-fallback-estimate · 390/360 상자 h 28 · 칩 85×16 · 같은 한 줄) "
    "④ 무료 한도 vs 팀 패스 한 카드 비교 — 코드 변경 없음(기존 pro-compare-glance 확인) "
    "⑤ 게스트 둘째 일정 백업 권유(takeSecondPlanNudge · 게스트·≥2·기기당 1회 · '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요' 4600ms · 첫 일정 토스트와 배타). "
    "교차검증(gemini-3.8-flash · 211.3s · diff 213줄) [상]0[중]1[하]2 승인(중1 반영 — 개수 무관 문구). "
    "단위 13라운드 9차 3,000/3,000(풀 6,574 · 750×4 · 누적 23,441 유지) · A10 19라운드 3차 180/180(rls 126·limit 28·rpc 26 · 90+90 · 19r 540/1,004). "
    "v23124 단위 8/8·화면 16/16·라이브 138/138(게스트 204 · 1x 43장 · DB 7) · 화면 회귀 88/88 · 단위 91종 실패 0 · directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44·v2334 13. "
    "3자 외부 평가: Gemini Pro 이미지 20장 8.6(8.8/8.7/8.6/8.7/8.4/8.6 · 후보 ①③④ PASS · ② 부분 · ⑤ 확인 불가) · GPT-6 Luna 8.3(8.4/8.6/8.1/8.4/7.8/8.3) · Haiku 5.5 8.1(8.1/8.5/8.0/8.3/7.4/8.1) → 3자 평균 8.3(0.0 · 목표 8.5까지 −0.2). "
    "배포 main c05b88a → Vercel assets/index-URjkNLIh.js · gh-pages assets/index-C-AQB7pX.js, 둘 다 0.8.125 (v23.125)·SW moaplan-v23.125."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
