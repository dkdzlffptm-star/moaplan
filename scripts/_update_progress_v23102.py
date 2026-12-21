#!/usr/bin/env python3
"""v23.102 회차(round 59) progress.json 갱신 — 단위 10라운드 9차 1,900(누적 17,100/19,068) + A10 15라운드 3차 180(15라운드 540/1,004) + 3자 외부 평가(Gemini Pro 이미지 24장 8.4 · GPT-6 Luna 8.3 · Haiku 5.5 7.8 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T11:50:00.000Z'  # 2026-12-21 20:50 KST
VERSION = '0.8.102 (v23.102)'

pick = json.loads(Path('qa-results/round10b9-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert pick['pool_total'] == 3868
a10 = json.loads(Path('qa-results/a10-r15b3-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.102-r10b9', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 9차 — 10라운드 1~8차(15,200)를 제외한 잔여 3,868에서 축별 비례 층화 1,900건(seed 0x10b9 · qa-results/round10b9-ids.json, scripts/_pick-round10b9-unit.mjs · 475×4 청크 · 누적 17,100/19,068 · 잔여 1,968). 전부 통과(A01 356·A02 146·A03 133·A04 22·A05 668·A06 196·A07 117·A08 76·A09 96·A11 43·A12 47).',
})
d['batches'].append({
    'batch': 'v23.102-a10-r15b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 3차 — 15r1·2차(360)를 제외한 잔여 644에서 층화(rls 116·rpc 24·limit 40 · qa-results/a10-r15b3-ids.json, scripts/_pick-round15b3.mjs · 90+90 두 회차 184s·163s · --accounts a10-r15b3-accounts.json --no-cleanup → _a10-cleanup 204×3 · 15라운드 누적 540/1,004 · 잔여 464). 전부 통과 · 보호 7계정 유지.',
})

d['rounds'].append({
    'round': 59,
    'batch': 'v23.102-r10b9 / a10-r15b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b9-ids.json — 10라운드 1~8차(15,200) 제외 잔여 3,868에서 축별 비례 층화 1,900건(scripts/_pick-round10b9-unit.mjs · seed 0x10b9 셔플 · 이전 차수와 겹침 0) → 475×4 청크(round10b9-c1~c4.json · qa-results/_round10b9-c1~c4.log · 전부 통과 · 누적 17,100/19,068).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b3-c1.json', 'qa-results/a10-r15b3-c2.json'],
            'note': 'A10 실서버 15라운드 3차 — 15r1·2차 제외 잔여 644에서 층화(rls 116·rpc 24·limit 40, qa-results/a10-r15b3-ids.json, scripts/_pick-round15b3.mjs). 90+90 두 회차(184s·163s, accounts a10-r15b3-accounts.json · --no-cleanup → _a10-cleanup 204×3). 15라운드 누적 540/1,004(잔여 464).',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 15r3차 게스트 3 생성→10 · _a10-cleanup 204×3 → 7 · v23102 라이브 검사 88/88(게스트 1 생성→204) → 7 · directions:live 게스트 204 → 7 · verify:invite 게스트 4건 204 → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.102 — v23.101 3자 평가 후속 무료 범위 UX + 교차검증 반영: ① retryWeather 실패·성공 토스트 placement top(하단 CTA 가림 0) ② RouteMap 메타 펼침 자동 스크롤(상승 에지·rootRef 한정 · 배지 근거 열 때도, outline: rootRef querySelector + nav.fixed.inset-x-0.bottom-0 overlapPx>0 scrollBy) ③ GuestSaveSheet next-step 파란 상자·backup-path 흰 테두리 상자 제거(텍스트 계층 유지·testid·role=status) ④ 로그인 전환 직후 마이 me-login-restore-hint 한 줄(shouldOfferGuestImport(!user.is_guest ? readGuestImportHint() : null) · !restoreNotice && !readLastBackupAt() · 기존 me-guest-restore-hint 유지) ⑤ ProModal pro-unlock-legend(무료 → 팀 패스 12px shrink-0 whitespace-nowrap) + 무료 한도 ink-soft 700 / 무제한 brand 800 두 span(대비 4.5:1↑ · innerText 유지) ⑥ TimelineTab 랜드마크 후속 안내 중 timeline-summary 숨김(!(landmarkFollowUp && budget===0 && !editing)). 교차검증 반영: RouteMap 상승 에지·의존성 [metaOpen, show] · badgeDetail 재보정, TimelineTab 예산·편집 중 유지, ProModal nowrap, SettingsScreen 중복 방지.',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 24장(고정 10 + 보조 10 + 마지막 4, 390px 1x) 1차 10장 8.3 → 보조 10장 8.4 → 마지막 4장 최종 8.4 (대화 fa4bcf3766bd825b · 8.4/8.5/8.5/8.4/8.3/8.4).',
        'gemini_first': 8.3,
        'gpt6luna': 8.3,
        'claude': 7.8,
        'avg': 8.2,
        'prev_avg': 8.3,
        'note': '3자 전원 실시 — Gemini Pro 이미지 24장 최종 8.4(8.4/8.5/8.5/8.4/8.3/8.4 · 0.0). Duck.ai GPT-6 Luna 텍스트 8.3(8.2/8.7/8.2/8.1/7.8/8.3 · ▼0.1). Duck.ai Claude Haiku 5.5 텍스트 7.8(7.8/8.3/7.9/8.2/7.0/7.8 · ▼0.2). 3자 평균 8.2(▼0.1 · 목표 8.5까지 −0.3) — 후보 6건 중 4건 해결 확인·1건 부분(④ 로그인 전환 캡처 없음)·1건 텍스트 확인. 병목: 게스트 자동 이관 부재 · 외부 무료 API 의존 · 레이아웃 안정성(수정 7건=미고정 신호)·상단 띠/토스트 밀도. 다음 후보: 14 토스트 문구 말줄임 제거 · 05b 베타 고지 중복 축약·포토북 행 정렬 · 상단 띠 2겹 · 레이아웃 공통 상수·390/360 겹침 체크리스트 · 게스트 전환 안내 상시화 · 로그인 전환 캡처 추가 · 외부 API 요청 묶기·캐시.',
    },
})

d['note_v23102'] = (
    'v23.102 (0.8.102) — v23.101 평가 후속 무료 범위 UX + 교차검증 [중]2/[하]3 반영: 날씨 재시도 토스트 상단(CTA 가림 0) · 03c 지도 메타 펼침·배지 근거 자동 스크롤(구간 칩 탭바 위) · GuestSaveSheet 상자 중첩 제거 · 로그인 직후 마이 복원 안내 한 줄 · 페이월 무료→팀 패스 범례·색 분리 · 랜드마크 후속 안내 중 요약 카드 숨김. '
    '교차검증(Gemini Pro · diff 5파일 +6,771/−7) [상]0/[중]2/[하]3 → [중] 전부 반영(상승 에지·rootRef·예산/편집 중 유지), [하] nowrap·중복 방지 반영. '
    '단위 10라운드 9차 1,900/1,900(잔여 3,868 · 475×4 · 누적 17,100/19,068) · A10 15라운드 3차 180/180(90×2 · rls 116·rpc 24·limit 40 · 15라운드 540/1,004). '
    'v23102 단위 8/8·화면 45/45·라이브 88/88(게스트 204 · DB 7) · 회귀 단위 66종·화면 67/67(구 66+v23102)·v2334 13/13·directions 26/26·directions:live 17/17·invite 47/47·ui 42/0·qa 49/49(1차 플레이크 1건 재실행 통과)·pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 24장 최종 8.4(8.4/8.5/8.5/8.4/8.3/8.4) · GPT-6 Luna 8.3(8.2/8.7/8.2/8.1/7.8/8.3) · Haiku 5.5 7.8(7.8/8.3/7.9/8.2/7.0/7.8) → 3자 평균 8.2(▼0.1 · 목표 8.5까지 −0.3). '
    '배포 main f444496 + 보강 238fd8c → Vercel assets/index-TRDD7R5l.js · gh-pages assets/index-CO4IhAEj.js, 둘 다 0.8.102 (v23.102)·SW moaplan-v23.102.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
