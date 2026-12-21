#!/usr/bin/env python3
"""v23.100 회차(round 57) progress.json 갱신 — 단위 10라운드 7차 1,900(누적 13,300/19,068) + A10 15라운드 1차 180(15라운드 180/1,004) + 3자 외부 평가(Gemini Pro 이미지 21장 8.4 · GPT-6 Luna 8.1 · Haiku 5.5 8.1 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T07:40:00.000Z'  # 2026-12-21 16:40 KST
VERSION = '0.8.100 (v23.100)'

pick = json.loads(Path('qa-results/round10b7-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert pick['pool_total'] == 7668
a10 = json.loads(Path('qa-results/a10-r15b1-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.100-r10b7', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 7차 — 10라운드 1~6차(11,400)를 제외한 잔여 7,668에서 축별 비례 층화 1,900건(seed 0x10b7 · qa-results/round10b7-ids.json, scripts/_pick-round10b7-unit.mjs · 475×4 청크 · 누적 13,300/19,068). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.100-a10-r15b1', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 1차 — 1,004 풀 전체에서 층화(rls 116·rpc 24·limit 40 · qa-results/a10-r15b1-ids.json, scripts/_pick-round15b1.mjs · 90+90 두 회차 175s·135s · --accounts a10-r15b1-accounts.json --no-cleanup → _a10-cleanup 204×3 · 15라운드 180/1,004). 전부 통과.',
})

d['rounds'].append({
    'round': 57,
    'batch': 'v23.100-r10b7 / a10-r15b1',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b7-ids.json — 10라운드 1~6차(11,400) 제외 잔여 7,668에서 축별 비례 층화 1,900건(scripts/_pick-round10b7-unit.mjs · seed 0x10b7 셔플 · 이전 차수와 겹침 0) → 475×4 청크(round10b7-c1~c4.json, batch v23.101-r10b7-c1~c4) 전부 DONE 475/475.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b1-c1.json', 'qa-results/a10-r15b1-c2.json'],
            'note': 'A10 실서버 15라운드 1차 — 1,004 풀 전체에서 층화(rls 116·rpc 24·limit 40, qa-results/a10-r15b1-ids.json, scripts/_pick-round15b1.mjs). 90+90 두 회차(175s·135s, accounts a10-r15b1-accounts.json · --no-cleanup, DB 7→10→10) → _a10-cleanup 204×3 → auth.users 7(보호 7/7 · 보호 외 0). 15라운드 180/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 15r1차 게스트 3 생성→10 · _a10-cleanup 204×3 → 7 · v2334 7 · directions:live 17/17 게스트 삭제 204 → 7 · invite 47/47 → 7 · v23100 라이브 검사 2회(각 게스트 1 생성 → delete_my_account 204) → 7 · 종료 verify:accounts 7.',
    'ux': "v23.100 — v23.99 3자 평가 후속 무료 범위 UX + 교차검증 반영: ① 04b 홈 예시 일정 정렬(HomeScreen ownUpcomingAll/exampleUpcomingAll 분리 · hero = ownUpcomingAll[0] ?? (hasOwnPlan ? null : exampleUpcomingAll[0]) — 내 일정 ≥1이면 내 일정이 최상단 히어로, 예시는 히어로 포함 모두 AI 코스 아래 home-example-group 접힘 묶음, 첫 방문만 펼침) ② 10-share-guest-transfer 중복 축약(게스트 노란 상자 하나에 share-store-note 12px 한 줄 '이 기기에만 자동 저장돼요 · 공유 전에 1/2 백업 저장 → 2/2 로그인 → 복원' + 32px '백업·복원 안내' · 계정 사용자만 회색 줄) + 카톡 요약 미리보기 잘림 해소(summaryPreview 앞 110자+…·'요약 전체 보기' 토글 summary-toggle · p-2.5 pb-3.5 · max-h 180 제거) ③ 08-restore-preview 목록 가독성(SettingsScreen ul[restore-preview-titles-list] > li 불릿 한 줄씩 + li[restore-preview-titles-more] '+ N건') ④ 05c SamplePreviewSheet 하단 12px ink-soft ⑤ 날씨 실패 폴백 보조 컷(11-weather-fallback · Open-Meteo 429 mock) + 카톡 요약 보조 컷(10b-share-summary). 라이브 스크립트 ④-f 홈 로딩 대기·날씨 재시도 문서 새로고침 보정. 교차검증 [중]3(aria-controls id 누락·이모지 경계 Array.from 절단·복원 '+ N건' 선행 공백)/[하]2(공유 시트 닫힘 시 summaryExpanded 초기화·복원 li key) 반영.",
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 21장(고정 10 + 보조 11, 390px 1x) 1차 고정 10장 8.3 → 보조 10장 → 11-weather-fallback 최종 8.4 (대화 8459c0f62b49fbf0 · 최종 8.4/8.5/8.4/8.2/8.3/8.4)',
        'gemini_first': 8.3,
        'gpt6luna': 8.1,
        'claude': 8.1,
        'avg': 8.2,
        'prev_avg': 8.0,
        'note': '3자 전원 실시 — Gemini Pro 이미지 21장 최종 8.4(8.4/8.5/8.4/8.2/8.3/8.4 · ▲0.1). Duck.ai GPT-6 Luna 텍스트 8.1(8.2/8.7/8.1/8.0/7.4/8.1 · ▼0.1, 화면 없는 보수 평가). Duck.ai Claude Haiku 5.5 텍스트 8.1(7.8/8.4/7.9/8.3/7.2/8.1 · ▲0.6). 3자 평균 8.2(▲0.2) · 목표 8.5까지 −0.3. 후보 5건: ① 04b 정렬 해소(최상위 병목) ② 공유 통합·요약 잘림 해소 ③ 복원 불릿 해소 ④ 05c 12px 양호 ⑤ 날씨 폴백 캡처 양호(마지막 성공값·시각은 미반영). 새 후보(v23.101): ① 첫 일정 저장 순간 백업 안내 한 줄 ② 날씨 폴백에 마지막 성공 값·갱신 시각·재시도 결과 ③ 05-guest-save-sheet 정보 층위 단순화 ④ 이동 추정치 의미 표시 강화 ⑤ 베타 결제 고지 회귀 확인.',
    },
})

d['note_v23100'] = (
    "v23.100 (0.8.100) — v23.99 평가 후속 무료 범위 UX + 교차검증 [중]3/[하]2: 04b 홈 예시 일정 정렬(내 일정 ≥1이면 내 일정이 최상단 히어로, 예시는 히어로 포함 모두 AI 코스 아래 접힘) · "
    "공유 시트 게스트 안내 한 상자 통합 + 카톡 요약 미리보기 110자+…·'요약 전체 보기'(잘림 해소) · 복원 미리보기 불릿 목록 · 05c 하단 12px · 날씨 폴백 보조 컷. "
    "교차검증(Gemini Pro · diff 7파일) [상]0/[중]3/[하]2 → 전부 반영. "
    "단위 10라운드 7차 1,900/1,900(잔여 7,668 · 475×4 · 누적 13,300/19,068) · A10 15라운드 1차 180/180(90×2 · rls 116·rpc 24·limit 40 · 15라운드 180/1,004). "
    "v23100 단위 8/8·화면 20/20·라이브 79/79(게스트 204 · DB 7) · 회귀 단위 66종·화면 65종(v2335·v2337~v23100 데모)·v2334 13/13·directions 26/26·directions:live 17/17·invite 47/47·ui 42/0·qa 49/49·pages 44/44. "
    "3자 외부 평가: Gemini Pro 이미지 21장 최종 8.4(8.4/8.5/8.4/8.2/8.3/8.4) · GPT-6 Luna 8.1(8.2/8.7/8.1/8.0/7.4/8.1) · Haiku 5.5 8.1(7.8/8.4/7.9/8.3/7.2/8.1) → 3자 평균 8.2(▲0.2 · 목표 8.5까지 −0.3). "
    "배포 main 1ab5b17 → Vercel assets/index-DXBvv0Zx.js · gh-pages assets/index-CmaTp52S.js, 둘 다 0.8.100 (v23.100)·SW moaplan-v23.100."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
