#!/usr/bin/env python3
"""v23.97 회차(round 53) progress.json 갱신 — 단위 10라운드 3차 1,900(누적 5,700/19,068) + A10 14라운드 2차 180(14라운드 360/1,004) + 3자 외부 평가 전원 복원(Gemini Pro 이미지 10장 1차 8.1→보조 컷 8장 최종 8.2 · GPT-6 Luna 7.9 · Claude Haiku 5.5 7.4)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T20:45:00.000Z'  # 2026-12-21 05:45 KST
VERSION = '0.8.97 (v23.97)'

pick = json.loads(Path('qa-results/round10b3-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r14b2-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 128, 'live.rpc': 26, 'live.limit': 26}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.97-r10b3', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 3차 — 10라운드 1·2차(round10b1+round10b2 3,800)를 제외한 잔여 15,268에서 축별 비례 층화 1,900건(seed 0x10b3 · qa-results/round10b3-ids.json, scripts/_pick-round10b3-unit.mjs, 1·2차와 겹침 0), 475×4 --only(r10b3-c1~c4). 앱 결함 0. 10라운드 누적 5,700/19,068.',
})
d['batches'].append({
    'batch': 'v23.97-a10-r14b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 14라운드 2차 — 1,004 풀에서 14라운드 1차(180 — a10-r14b1-ids.json)를 제외한 잔여 824에서 층화 180건(rls 128·rpc 26·limit 26 · seed 0x14b2 · qa-results/a10-r14b2-ids.json, scripts/_pick-round14b2.mjs) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r14b2-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 14라운드 누적 360/1,004.',
})

d['rounds'].append({
    'round': 53,
    'batch': 'v23.97-r10b3 / a10-r14b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b3-ids.json — 10라운드 1·2차(3,800) 제외 잔여 15,268에서 축별 비례 층화 1,900건(scripts/_pick-round10b3-unit.mjs · seed 0x10b3 셔플 · 1·2차와 겹침 0) → 475×4 --only(r10b3-c1~c4) → qa-results/round10b3-c1~c4.json (batch v23.97-r10b3-c1~c4). 앱 결함 0. 10라운드 누적 5,700/19,068.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r14b2-c1.json', 'qa-results/a10-r14b2-c2.json'],
            'note': 'A10 실서버 14라운드 2차 — 1,004 풀에서 14라운드 1차 180건 제외 잔여 824에서 층화 180건(rls 128·rpc 26·limit 26, qa-results/a10-r14b2-ids.json, scripts/_pick-round14b2.mjs) → 90×2(--no-cleanup, accounts a10-r14b2-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 14라운드 누적 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤(204×4 · 안전망 0) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.97 — 외부 평가 v23.95 후속 무료 범위 후보 5건: ① 마이 경고 카드 버튼 우선순위 통일(SettingsScreen guest-warn-actions — 1/2 백업 저장 주 강조(#3186FF·min-h 44px·data-emphasis=primary·exportBackup) → 2/2 Google로 로그인 보조(흰 배경 ring #E5E8EB·44px·secondary) + 나중에(44px) · 데모 고지 12px · GuestSaveSheet 와 같은 순서) · ② 토스트 아래 힌트 경량화(Toast toast-first-hint — bg #191F28/85 알약 제거 → 그림자 없는 옅은 흰 유리 rounded-full bg-white/80 px-2 12px ink-soft backdrop-blur-sm · 교차검증 [중] 반영 · 위치 38px·spacer 56px·2회 제한 유지) · ③ 지도 로딩 중 '기본 지도로 바로 보기'(GoogleMapView map-loading-skip — 로딩 알약 안 연한 파랑 알약 버튼, setFailed(true)+onUnavailable() 즉시 OSM 전환 · after:-inset-y-[15px] 44px 누름 띠 · role=status 를 스피너·문구 span 으로 분리 · 라이브 클릭 google→basic 실측) · ④ 페이월 포토북 행 2열 리듬(ProModal — col-span-2 grid grid-cols-2 gap-x-1 두 칸 24px '포토북 사진 담기' | '30장↑ 무제한', 윗줄 열선 정렬 · li 5개 유지) · ⑤ 평가 고정 세트 보강(v2397-live-shots·_mk-v2397-1x — 10장 유지 + 보조 컷 02-guest-strip·08-faq-toast 추가, 07-place-search·07b·08-restore-preview·09-place-detail·06-me-version·01-plan-empty 유지 · 라이브 66건에 ⑧-2c 360px 경고 카드·⑥-3 포토북 정렬·⑤f-4 기본 지도 클릭 추가). 버전 0.8.97 (v23.97)/moaplan-v23.97 · v2397 단위 7/7·화면 25/25·라이브 66/66 · 구계약 갱신(버전 리터럴 41 unit·v2353~57·v2384/v2385 regex 0\\.8\\.96 · v2390/v2346/v2347 배너 높이 285 · v2394/v2395 힌트 12px · v2370 slice 3700 · v2395-unit 포토북·힌트 계약).",
    'evals': {
        'gemini': 8.2,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) 1차 8.1 + 보조 컷 8장 2번째 메시지 보정 8.2 (대화 df74ac86d3c67268 · 프롬프트 3,840자 3분할)',
        'gemini_first': 8.1,
        'gpt6luna': 7.9,
        'claude': 7.4,
        'avg': 7.8,
        'prev_avg': 8.0,
        'note': '3자 전원 복원 — Gemini Pro 이미지 10장 1차 8.1(8.2/8.3/8.1/7.8/8.0/8.1 · 직전 v23.95 1차 8.0 ▲0.1) → 보조 컷 8장(02-guest-strip·08-faq-toast 포함) 확인 후 최종 8.2(8.3/8.3/8.2/7.9/8.0/8.2 · v23.94 최종 8.2 유지). Duck.ai GPT-6 Luna 텍스트 7.9(7.8/8.4/7.9/8.0/7.3 · v23.94 7.8 ▲0.1) · Claude Haiku 5.5 텍스트 7.4(7.2/7.8/7.6/8.0/6.3 · v23.94 7.5 ▼0.1 · 텍스트 전용 보수 평가 명시) → 3자 평균 7.8(v23.94 3자 평균 7.8 유지, 직전 v23.95 는 Gemini 단독 8.0). 직전 후보 5건(Gemini 이미지): ① 마이 경고 카드 우선순위 해소 · ② 힌트 경량화 해소 · ③ 기본 지도로 바로 보기 해소 · ④ 포토북 2열 리듬 해소 · ⑤ 보조 컷 8장 직접 확인 해소(종합 8.1→8.2). 교차검증 Gemini Pro 코드 diff: [상]0/[중]1/[하]1 → 힌트 옅은 흰 유리 추가 · role=status 분리+44px 누름 띠 · 360px ⑧-2c 실측 반영 후 재검증·재배포.',
    },
})

d['note_v2397'] = (
    "v23.97 (0.8.97) — 무료 범위 UX 4묶음(후보 5건)+교차검증: 마이 경고 카드 버튼 우선순위 통일('1/2 백업 저장' 주 강조 44px → '2/2 Google로 로그인' 보조 44px + '나중에') · "
    "토스트 아래 힌트 짙은 알약 → 그림자 없는 옅은 흰 유리 12px ink-soft 캡션 줄(교차검증 [중]) · 지도 로딩 알약 안 '기본 지도로 바로 보기' 보조 버튼(44px 누름 띠 · role=status 분리 · 즉시 OSM 전환 라이브 실측) · "
    "페이월 '패스에서 열려요' 포토북 행 24px 두 칸 2열 정렬 · 평가 보조 컷 02-guest-strip·08-faq-toast 추가. "
    "단위 10라운드 3차 1,900/1,900(잔여 15,268 · 475×4 · 누적 5,700/19,068) · A10 14라운드 2차 180/180(90×2 · rls 128·rpc 26·limit 26 · 14라운드 360/1,004). "
    "v2397 단위 7/7·화면 25/25·라이브 66/66(게스트 204 · DB 7) · 회귀 단위 63종·화면 61종(v2335·v2337~v2397 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과 · build:demo 복원. "
    "Gemini Pro 교차검증 [상]0/[중]1/[하]1 → 힌트 옅은 흰 유리·role=status 분리+44px 누름 띠·360px 실측 반영 후 재검증·재배포. "
    "3자 외부 평가 전원 복원: Gemini Pro 이미지 10장 1차 8.1 → 보조 컷 8장 최종 8.2(8.3/8.3/8.2/7.9/8.0/8.2) · Duck.ai GPT-6 Luna 7.9(7.8/8.4/7.9/8.0/7.3·7.9) · Claude Haiku 5.5 7.4(7.2/7.8/7.6/8.0/6.3·7.4) → 3자 평균 7.8(v23.94 7.8 유지). "
    "배포 main 54604c1 → Vercel assets/index-dlJQRcy2.js · gh-pages b22b1cf assets/index-T_YZ1NgP.js, 둘 다 0.8.97 (v23.97)·SW moaplan-v23.97."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
