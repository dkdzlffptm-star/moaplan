#!/usr/bin/env python3
"""v23.99 회차(round 56) progress.json 갱신 — 단위 10라운드 6차 1,900(누적 11,400/19,068) + A10 14라운드 5차 완주 284(14라운드 1,004/1,004) + 3자 외부 평가(Gemini Pro 이미지 19장 8.3 · GPT-6 Luna 8.2 · Haiku 5.5 7.5 → 평균 8.0)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T05:30:00.000Z'  # 2026-12-21 14:30 KST
VERSION = '0.8.99 (v23.99)'

pick = json.loads(Path('qa-results/round10b6-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r14b5-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 284 and by_family == {'live.rls': 200, 'live.rpc': 42, 'live.limit': 42}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.99-r10b6', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 6차 — 10라운드 1~5차(round10b1~b5 9,500)를 제외한 잔여 9,568에서 축별 비례 층화 1,900건(seed 0x10b6 · qa-results/round10b6-ids.json, scripts/_pick-round10b6-unit.mjs · 475×4 청크 · 누적 11,400/19,068). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.99-a10-r14b5', 'size': 284, 'passed': 284, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 14라운드 5차(완주) — 1,004 풀에서 14라운드 1~4차(720 — a10-r14b1~b4)를 제외한 잔여 284건 전수(rls 200·rpc 42·limit 42 · qa-results/a10-r14b5-ids.json, scripts/_pick-round14b5.mjs · 71×4 파트 · --accounts a10-r14b5-accounts.json --no-cleanup → _a10-cleanup 204×3 · 14라운드 1,004/1,004 100% 완주). 전부 통과.',
})

d['rounds'].append({
    'round': 56,
    'batch': 'v23.99-r10b6 / a10-r14b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b6-ids.json — 10라운드 1~5차(9,500) 제외 잔여 9,568에서 축별 비례 층화 1,900건(scripts/_pick-round10b6-unit.mjs · seed 0x10b6 셔플 · 1~5차와 겹침 0) → 475×4 청크(round10b6-c1~c4.json, batch v23.99-r10b6-c1~c4) 전부 DONE 475/475.',
    },
    'live': {
        'a10': {
            'executed': 284, 'passed': 284, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r14b5-part1.json', 'qa-results/a10-r14b5-part2.json', 'qa-results/a10-r14b5-part3.json', 'qa-results/a10-r14b5-part4.json'],
            'note': 'A10 실서버 14라운드 5차(완주) — 1,004 풀에서 14라운드 1~4차 720건 제외 잔여 284건 전수(rls 200·rpc 42·limit 42, qa-results/a10-r14b5-ids.json, scripts/_pick-round14b5.mjs). 71×4 파트(accounts a10-r14b5-accounts.json · --no-cleanup → _a10-cleanup 204×3). 71+71+71+71=284 통과 · 14라운드 1,004/1,004 100% 완주.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 part1 게스트 3 생성→10 · A10 종료 _a10-cleanup 204×3 → 7 · verify:accounts 7 · directions:live 204 · invite 브라우저 게스트 4·A/B 204 → 7 · 라이브 검사 뒤 게스트 delete_my_account 204 → 7 · 종료 verify:accounts 7.',
    'ux': "v23.99 — v23.98 3자 평가 후속 무료 범위 UX 6묶음 + 교차검증 반영: ① 페이월 CTA 아래 고지·칩 한 상자 한 문장(ProModal pro-cta-note-row rounded-xl bg-[#FFF9EC] px-2 py-1 ring-[#FBE7B5] · pro-beta-note 12.5px bold #6B4A08 '누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요' · 금액 3,900원 1곳·베타 1곳 계약 유지) ② 날씨 무료 API 실패 폴백(weather ForecastInfo.failed · 실패 fallback 캐시 미저장 · ChecklistTab checklist-weather-fallback '날씨를 잠시 불러올 수 없어요' + checklist-weather-retry '다시 시도' 32px · TravelBar 실패 문구 · PlanScreen retryWeather/weatherRetrying · 정상 복귀 시 기존 checklist-weather 카드) ③ 05c SamplePreviewSheet 하단 11px ink-soft 대비 상향(sample-preview-footer) ④ 04b HomeScreen 예시 일정 AI 코스 아래로 이동 + 내 일정 있으면 기본 접힘 토글('예시 일정 N개 더 보기/접기' · aria-controls 펼침일 때만) ⑤ 03c RouteMap 메타 아코디언 컴팩트(mt-1·mb-0.5·gap-0.5·px-1.5 py-0·py-[1px]·leading-[15px] badge-detail·mt-0.5 각주 · 기본 줄 leading-snug 유지) ⑥ 게스트 이전 안내 재노출(공유 시트 share-guest-transfer 상자 + share-store-reopen '백업·복원 안내' 32px · share-store-note 12px · SettingsScreen guest-warn-login-note 한 줄). 신규 검사 v2399 단위 8/8·화면 17/17·라이브 76/76 · 구계약 갱신(버전 리터럴·CTA 고지 한 상자·RouteMap 여백·접힌 예시 펼치기·05c 11px). 교차검증 [하]2 반영.",
    'evals': {
        'gemini': 8.3,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 19장(고정 10 + 보조 9, 390px 1x) 1차 10장 8.3 + 보조 컷 9장 2번째 메시지 최종 8.3 (대화 364fca8c2d973ce7 · 1차 8.4/8.5/8.2/8.0/8.3/8.3 → 최종 8.4/8.5/8.3/8.1/8.3/8.3)',
        'gemini_first': 8.3,
        'gpt6luna': 8.2,
        'claude': 7.5,
        'avg': 8.0,
        'prev_avg': 8.1,
        'note': '3자 전원 실시 — Gemini Pro 이미지 10장 1차 8.3(8.4/8.5/8.2/8.0/8.3/8.3) → 보조 컷 9장 포함 최종 8.3(8.4/8.5/8.3/8.1/8.3/8.3 · v23.98 8.3 유지). Duck.ai GPT-6 Luna 텍스트 8.2(8.2/8.7/8.1/8.2/7.9/8.2 · 유지). Duck.ai Claude Haiku 5.5 텍스트 7.5(7.0/8.0/7.4/8.2/6.6/7.5 · ▼0.3). 3자 평균 8.0(▼0.1) · 목표 8.5까지 −0.5. Gemini: ①③⑤⑥ 양호, ④ 부분 반영(04b에서 예시 히어로 성수동이 최상단에 남음 → v23.100 1순위), 공유 시트 파란 방패 줄 중복·카톡 요약 미리보기 잘림·복원 미리보기 가운뎃점 나열 새 지적. 새 후보: ① 04b 예시 일정 정렬 충돌 ② 10-share-guest-transfer 중복 축약·요약 미리보기 잘림 ③ 08-restore-preview 일정 목록 줄바꿈 ④ 05-guest-save-sheet 정보 층위 ⑤ 11px→12px ⑥ 날씨 폴백 마지막 성공 값·실패 캡처 ⑦ 첫 일정 저장 순간 백업 안내 ⑧ 자동 이관(보류) ⑨ 실결제 검증(범위 밖).',
    },
})

d['note_v2398'] = d.get('note_v2398', '')
d['note_v2399'] = (
    "v23.99 (0.8.99) — v23.98 평가 후속 무료 범위 UX 6묶음+교차검증 [하]2: 페이월 CTA 아래 고지·칩 한 상자 한 문장('누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요') · "
    "날씨 무료 API 실패 폴백+다시 시도(weather.failed · ChecklistTab checklist-weather-fallback/retry · TravelBar · retryWeather) · 05c 하단 11px ink-soft 대비 · "
    "04b 홈 예시 일정 AI 아래로 이동+내 일정 있으면 기본 접힘(토글·aria-controls) · 03c 지도 메타 컴팩트 · 게스트 공유 시트 이전 안내 상자+백업·복원 안내 32px+마이 경고 카드 한 줄. "
    "교차검증(Gemini Pro · diff 12파일) [상]0/[중]0/[하]2(aria-controls 대상·retryWeather 경합 가드 → 반영). "
    "단위 10라운드 6차 1,900/1,900(잔여 9,568 · 475×4 · 누적 11,400/19,068) · A10 14라운드 5차 완주 284/284(71×4 · rls 200·rpc 42·limit 42 · 14라운드 1,004/1,004 100%). "
    "v2399 단위 8/8·화면 17/17·라이브 76/76(게스트 204 · DB 7) · 회귀 단위 66종·화면 64종(v2335·v2337~v2399 데모)·v2334 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44. "
    "3자 외부 평가: Gemini Pro 이미지 19장 1차 8.3 → 최종 8.3(8.4/8.5/8.3/8.1/8.3/8.3) · GPT-6 Luna 8.2(8.2/8.7/8.1/8.2/7.9/8.2) · Haiku 5.5 7.5(7.0/8.0/7.4/8.2/6.6/7.5) → 3자 평균 8.0(▼0.1 · 목표 8.5까지 −0.5). "
    "배포 main cc93b97 → Vercel assets/index-BlLkvAex.js · gh-pages assets/index-BVCS42Su.js, 둘 다 0.8.99 (v23.99)·SW moaplan-v23.99."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
