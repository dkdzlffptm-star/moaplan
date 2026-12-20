#!/usr/bin/env python3
"""v23.94 회차(round 51) progress.json 갱신 — 단위 10라운드 1차 1,900 + A10 13라운드 5차 잔여 284 전수(13라운드 1,004/1,004 100% 완주) + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T14:40:00.000Z'  # 23:40 KST
VERSION = '0.8.94 (v23.94)'

pick = json.loads(Path('qa-results/round10b1-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
by_family = {'live.rls': 284}
assert sum(by_family.values()) == 284

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.94-r10b1', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 1차 — 9라운드(19,068/19,068) 완주 뒤 새 순환. 19,068(비A10) 풀 전체에서 축별 비례 층화 1,900건(seed 0x10b1 · 축 안 시드 셔플 뒤 균등 간격, qa-results/round10b1-ids.json, scripts/_pick-round10b1-unit.mjs), 475×4 --only(r10b1-c1~c4). 앱 결함 0. 10라운드 누적 1,900/19,068.',
})
d['batches'].append({
    'batch': 'v23.94-a10-r13b5', 'size': 284, 'passed': 284, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 13라운드 5차(완주) — 1,004 풀에서 13라운드 1~4차(720)를 제외한 잔여 284건 전수(rls 284, qa-results/a10-r13b5-ids.json, scripts/_pick-round13b5.mjs) → 142×2(chunk1·chunk2, --no-cleanup, accounts a10-r13b5-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. **13라운드 1,004/1,004 100% 완주(잔여 0)**.',
})

d['rounds'].append({
    'round': 51,
    'batch': 'v23.94-r10b1 / a10-r13b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b1-ids.json — 9라운드 완주 뒤 새 순환: 19,068(비A10) 풀 전체에서 축별 비례 층화 1,900건(scripts/_pick-round10b1-unit.mjs · seed 0x10b1 셔플) → 475×4 --only(r10b1-c1~c4) → qa-results/round10b1-c1~c4.json (batch v23.94-r10b1-c1~c4). 앱 결함 0. 10라운드 누적 1,900/19,068.',
    },
    'live': {
        'a10': {
            'executed': 284, 'passed': 284, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r13b5-c1.json', 'qa-results/a10-r13b5-c2.json'],
            'note': 'A10 실서버 13라운드 5차 — 1,004 풀에서 13라운드 1~4차(720) 제외 잔여 284건 전수(rls 284, qa-results/a10-r13b5-ids.json, scripts/_pick-round13b5.mjs) → 142×2(--no-cleanup, accounts a10-r13b5-accounts.json) → _a10-cleanup 204×3 → auth.users 7. **13라운드 1,004/1,004 100% 완주(잔여 0)**.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤(204×4 · 안전망 0) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.94 — 외부 평가 v23.93 후속 무료 범위 후보 6건: ① 지도 하단 각주 1줄 통합 — RouteMap map-note-detail 한 줄 '도보 4km/h 추정 · 구간 탭 시 길찾기'(12px ink-mute role=note), map-transit-limit 은 그 안 span, title '구간 탭 시 외부 지도 길찾기 · 대중교통·운전은 미계산' 보존, 390/360 한 줄(h=17/14), 옛 13px 한계 문단 삭제 · ② 페이월 가격 경계 — ProModal 옵션 카드 '베타 무료' + 12px 보조 줄 '정식 3,900원'(pro-option-price-sub), 기준 줄 둘째 줄 '정식 출시 후 유료 전환 예정', 3,900원 약관 밖 1곳 유지 · ③ 08 복원 미리보기 '복원될 일정' 11px 캡션 라벨(restore-preview-titles-label) + 12.5px text-ink 별도 줄 목록(restore-preview-titles-list) 흰 ring 상자 · 07b 해외 원화 안내 place-cost-hint 11px font-medium leading-[14px] text-ink-soft(mt-0.5, 390 시트 해외 안내 줄 690~706 ≤ 708 유지) · ④ 토스트 조작법 첫 1~2회 — Toast localStorage moaplan.toastHint.v1 카운터, 상단 알약 첫 2회에 toast-first-hint '누르면 닫기 · 길게 누르면 유지'(10px aria-hidden) + data-top-toast='hint' spacer 60px(38+2+20), 3회째 '1'(38px) · 게스트 띠 '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요' · ⑤ 지도 로딩 veil(bg-white/55, Leaflet z-[1] 아래 · Google z-[400], 알약 z-[500]) + 로더 스피너(Loader2 animate-spin 10px).",
    'evals': {
        'gemini': 8.2, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 4장(2번째 메시지) + 프롬프트 3,820자 (대화 3c35689e71f1aae2)',
        'gpt6luna': 7.8, 'claude': 7.5, 'avg': 7.8, 'prev_avg': 7.7,
        'note': 'Gemini Pro 이미지 최종 8.2(8.2/8.4/8.1/8.0/8.0 · 1차 10장 8.1 → 보조 컷 4장 반영 8.2) · Duck.ai GPT-6 Luna 텍스트 7.8(7.8/8.4/7.8/7.6/7.2) · Duck.ai Claude Haiku 5.5 텍스트 7.5(7.0/8.0/7.3/7.8/6.5). 3자 평균 7.8(비반올림 7.73→7.83 · 항목 평균 7.7/8.3/7.7/7.8/7.2/7.8). 직전 후보 6건: ①지도 하단 1줄 해소 3/3 · ②페이월 베타 무료/정식 3,900원 해소 3/3 · ③08 라벨·목록+07b 11px 해소 2·부분 1(11px 여전히 작음) · ④토스트 첫 조작 힌트 해소 3/3 · ⑤로딩 veil·스피너 해소 2·부분 1(데모 키 폴백 빈도) · ⑥게스트 띠 백업 한 줄 해소 2·부분 1(10장 컷에 직접 노출 안 됨). 새 후보: 베타 종료 시점 표기 · 게스트 백업 띠 탭→백업 저장 직행 · 최소 글자 12px 상향·힌트 재확인 경로 · 05h 첫 화면 밀도·지도 각주 대비 · 페이월 상단 요약부 압축 · 무료 한도·팀 패스 경계 표현 일관성. 조건: 구글맵 데모 키 한도 소진 — 05h 로딩(veil·스피너·알약)·03/03c OSM 폴백 실측.',
    },
})

d['note_v2394'] = (
    "v23.94 (0.8.94) — 무료 범위 UX 6건+교차검증: 지도 하단 각주 1줄 통합('도보 4km/h 추정 · 구간 탭 시 길찾기' 12px · title·배지에 미계산 고지 보존) · "
    "페이월 '베타 무료'+'정식 3,900원' 보조 줄·기준 줄 '정식 출시 후 유료 전환 예정'(3,900원 약관 밖 1곳) · "
    "08 복원 미리보기 '복원될 일정' 11px 캡션 + 12.5px 제목 목록 별도 줄 · 07b 해외 원화 안내 11px ink-soft · "
    "토스트 조작법 첫 1~2회 힌트(toast-first-hint · data-top-toast=hint spacer 60px) · 게스트 띠 '로그인 전 백업 파일을 받아 두세요' · "
    "지도 로딩 veil(bg-white/55)+Loader2 스피너. "
    "단위 10라운드 1차 1,900/1,900(새 순환 · 475×4 · 누적 1,900/19,068) · A10 13라운드 5차 잔여 284/284 전수(142×2) → 13라운드 1,004/1,004 100% 완주(잔여 0). "
    "v2394 단위 8/8·화면 19/19·라이브 59/59(게스트 204 · DB 7) · 회귀 단위 61종·화면 누적 59종(v2335~v2394 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과 · build:demo 복원. "
    "Gemini Pro 교차검증 [상]0/[중]0/[하]0 — 배포 가능(수정 없음). "
    "3자 외부 평가 Gemini Pro 이미지 8.2(1차 8.1 → 보조 컷 4장 반영 8.2) + GPT-6 Luna 7.8 + Claude Haiku 5.5 7.5 → 평균 7.8(비반올림 7.83 · 직전 7.7 대비 ▲0.1 · 8.0 목표 미달). "
    "배포 main 99320b7 → Vercel assets/index-CBqEuS9h.js · gh-pages 4006258 assets/index-DdVLwN7V.js, 둘 다 0.8.94 (v23.94)·SW moaplan-v23.94."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
