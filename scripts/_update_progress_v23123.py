#!/usr/bin/env python3
"""v23.123 회차(round 80) progress.json 갱신 — 단위 13라운드 8차 1,900(누적 23,441 유지) + A10 19라운드 2차 180(19r 360/1,004) + 3자 외부 평가(Gemini Pro 이미지 20장 8.7 · GPT-6 Luna 8.2 · Haiku 5.5 8.0 → 평균 8.3)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-24T15:15:00.000Z'  # 2026-12-25 00:15 KST
VERSION = '0.8.123 (v23.123)'

pick = json.loads(Path('qa-results/round13b8-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] if isinstance(v, dict) else v for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r19b2-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.123-r13b8', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()), 'at': AT,
    'note': '단위 13라운드 8차 — 13라운드 1~7차(12,063) 제외 풀 8,474에서 축별 비례 층화 1,900건(seed 0x13b8 · qa-results/round13b8-ids.json, scripts/_pick-round13b8-unit.mjs · 475×4 순차 청크 · 누적 23,441/23,441 유지). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.123-a10-r19b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 19라운드 2차 — 19r1(180) 제외 풀 824에서 가족별 비례 층화 180(rls 125·limit 29·rpc 26 · seed 0x19b2 · qa-results/a10-r19b2-ids.json · 91+89 · 174s·159s). _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 80,
    'batch': 'v23.123-r13b8 / a10-r19b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round13b8-ids.json — 13라운드 1~7차(12,063) 제외 풀 8,474에서 축별 비례 층화 1,900건(scripts/_pick-round13b8-unit.mjs · seed 0x13b8 · 겹침 0) → 475×4 순차 청크(round13b8-c1~c4.json, 모두 475/475).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r19b2-c1.json', 'qa-results/a10-r19b2-c2.json'],
            'note': '19라운드 2차 — 19r1(180) 제외 풀 824에서 층화 180(rls 125·limit 29·rpc 26 · seed 0x19b2). c1(91 · 174s) + c2(89 · 159s · stale accounts 파일 교체 후 새 게스트 3명) → cleanup 204×3 + sweep → 7. 19라운드 누적 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — A10 19r2 게스트 3+3(첫 c2 실패분 정리) → cleanup 204×3 + sweep 7 · directions:live 게스트 204 · invite 게스트 204×4 → 7 · 라이브 검사 게스트 204 · 종료 verify:accounts 7.',
    'ux': "v23.123 — v23.122 3자 평가 후보 6건(무료·웹 범위): ① '상태만' 첫 토스트가 하단 고정 액션 바를 덮던 문제 — layout.ts toastLiftAboveActionBar(barTop, vh, toastBottom) 로 누른 순간의 액션 바 윗변 기준 16px 위에 띄움(Toast lift 옵션 · 390 실측 토스트 634~698 · 바 윗변 715 · 여백 17 · 겹침 −17) ② 페이월 CTA 아래 중복 고지 통합 — 녹색 '실제 결제 없음' 줄 제거, 노란 상자 하나에 [실결제 없음] 누르면 바로 켜져요 + '30일 뒤 자동으로 무료 플랜으로 돌아가요'(pro-cta-after 12px bold #0B6B4F h 17 · 상자 h 45 · 중복 문구 0) ③ 마이 패스 카드 하단 결제 상태 줄(06c-me-pro-beta-note) · AI 한도 도달 베타 줄(07b-ai-limit-beta) 캡처를 평가 세트에 포함(포토북 탭은 v23.25 미마운트 — 정직 기록) ④ 로그인 화면 진입 시 게스트 백업 한 줄(login-guest-backup-note · readGuestImportHint 있을 때만 · role=note) ⑤ 05h 두 줄 라벨 위계 — 첫 줄 '위치 공유' 10→12px bold(둘째 줄 '상태만' 12px semibold 와 굵기·색으로 위계 · 목적지 390 244≥240 · 토글 55×32) ⑥ 지도 폴백 힌트 '구글맵 연결이 안 돼 기본 지도(OSM) · 연결 시 자동 전환'(360 283≤290 한 줄 · en 유지 · RouteMap max-[380px] 여백). 신규 검사 v23123 단위 8/8·화면 13/13·라이브 135/135 · 구계약 갱신 다수. 교차검증 [상]0[중]0[하]2 승인.",
    'evals': {
        'gemini': 8.7,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · Helium · 이미지 20장(1x 10 + 보조 10) · 1차 10장 8.6 → 2차 20장 최종 8.7 (대화 2f3829364732f460 · 최종 8.7/8.9/8.8/8.6/8.5/8.7) · 후보 ①③⑤⑥ PASS · ② PASS · ④ 확인 불가(로그인 화면 캡처 없음)',
        'gemini_first': 8.6,
        'gpt6luna': 8.2,
        'claude': 8.0,
        'avg': 8.3,
        'prev_avg': 8.0,
        'note': '3자 전원 실시 — Gemini Pro 이미지 20장 8.7(8.7/8.9/8.8/8.6/8.5/8.7 · ▲0.1) · GPT-6 Luna 텍스트 8.2(8.2/8.6/8.1/8.3/7.6/8.2 · 유지) · Haiku 5.5 텍스트 8.0(8.2/8.4/8.0/8.5/7.3/8.0 · ▲0.8 — 토스트·고지 통합·위계·폴백 문구 기록 덕에 크게 상승) → 3자 평균 8.3(▲0.3) · 목표 8.5까지 −0.2. 병목: 게스트→계정 수동 이관 · 지도 API 한도/OSM 폴백 · 실결제·수익 검증 부재. 다음 후보: ① 로그인 화면 게스트 백업 한 줄(login-guest-backup-note)을 평가 캡처 세트에 포함 ② 게스트 이관 안내를 백업→로그인→복원 순서로 연결 ③ 지도 폴백 전환 시점 가벼운 알림/한계 문구 근접 배치 ④ 무료 한도 vs 팀 패스 비교 정리 ⑤ 게스트 백업 안내 시점 최적화.',
    },
})

d['note_v23123'] = (
    "v23.123 (0.8.123) — v23.122 3자 평가(평균 8.0) 후보 6건(무료·웹 범위): "
    "① '상태만' 첫 토스트를 하단 액션 바 위 16px 로(toastLiftAboveActionBar · 실측 634~698 · 바 윗변 715 · 겹침 −17) "
    "② 페이월 CTA 아래 고지 통합(녹색 줄 제거 · 노란 상자 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요 · pro-cta-after · h 45) "
    "③ 06c-me-pro-beta-note·07b-ai-limit-beta 캡처 추가(포토북 탭 미마운트 정직 기록) "
    "④ 로그인 화면 게스트 백업 한 줄(login-guest-backup-note · 게스트 기록 있을 때만) "
    "⑤ 05h 첫 줄 '위치 공유' 12px bold 위계(목적지 244≥240 · 토글 55×32) "
    "⑥ 지도 폴백 힌트 '… 기본 지도(OSM) · 연결 시 자동 전환'(360 283≤290 한 줄). "
    "교차검증(gemini-3.5-flash-lite 대체 · diff 365줄) [상]0[중]0[하]2 승인. "
    "단위 13라운드 8차 1,900/1,900(풀 8,474 · 475×4 · 누적 23,441 유지) · A10 19라운드 2차 180/180(rls 125·limit 29·rpc 26 · 91+89 · 19r 360/1,004). "
    "v23123 단위 8/8·화면 13/13·라이브 135/135(게스트 204 · 1x 42장 · DB 7) · 화면 회귀 88/88 · 단위 90종 실패 0 · directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44·v2334 13. "
    "3자 외부 평가: Gemini Pro 이미지 20장 8.7(8.7/8.9/8.8/8.6/8.5/8.7 · 후보 ①③⑤⑥ PASS · ② PASS · ④ 로그인 화면 캡처 없어 확인 불가) · GPT-6 Luna 8.2(8.2/8.6/8.1/8.3/7.6/8.2) · Haiku 5.5 8.0(8.2/8.4/8.0/8.5/7.3/8.0) → 3자 평균 8.3(▲0.3 · 목표 8.5까지 −0.2). "
    "배포 main e7f510c → Vercel assets/index-JLonwX9j.js · gh-pages assets/index-COXMn9DX.js, 둘 다 0.8.123 (v23.123)·SW moaplan-v23.123."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
