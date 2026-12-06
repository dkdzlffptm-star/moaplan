import json

s = json.load(open('qa_matrix_v233_status.json', encoding='utf-8'))
lines = ['', '---', '', '## 실행 결과 — 2026-12-07 (v23.4 반영)', '']
lines.append(f"- **통과 {s['summary']['pass']} / {s['summary']['total']}** · 대기(pending) {s['summary']['pending']} · 실기기/계정 전용(blocked) {s['summary']['blocked']} · 실패(fail) {s['summary']['fail']}")
lines += [
    '- 단위 실행: `scripts/qa-matrix-unit-entry.ts` → 129/129',
    '- UI 실행: `scripts/qa-matrix-ui.mjs` (390×844 데모, 16개 파트) → 208개 단언 전부 통과',
    '- 라이브 실행: `scripts/qa-matrix-live.mjs` (실서버 게스트) → AI 코스 13곳·항공편 조회·서버 저장·공유 링크 비로그인 열람 확인 후 테스트 계정 삭제(204). DB에 `박성우`·`게스트` 2계정만 남음',
    '- 회귀: v23.3 단위 140/140 · `verify:qa` 49/49 · `verify:ui` 42/42 · v23.3 UI timeline 10/10 · flight 6/6',
    '- v23.3 UI home 4건은 2026-12-06 기준 기대값이 오늘(12-07)과 하루 어긋나 실패(기능 회귀 아님, 종료 15→16·카드 11→10)',
    '',
    '### 이번 실행에서 찾아 고친 실제 결함',
    '| # | 증상(재현) | 원인 | 보완 |',
    '| --- | --- | --- | --- |',
    "| 1 | 장소를 직접 입력해 저장하면 타임라인이 `Cannot read properties of undefined (reading 'trim')`로 하얗게 죽음 | `TimelineTab`이 `item.address.trim()`을 무조건 호출, 새 장소는 address가 undefined | `(item.address ?? '').trim()` + 로컬/서버 `normalizeItem`에서 title·memo·address 기본값 보장 |",
    "| 2 | 보관함에 좌표 있는 장소가 하나라도 있으면 보관함 화면이 `undefined.slice`로 죽음 | `StashScreen` 지도 핀이 `s.name.slice()` 호출, 구버전/누락 데이터는 name 없음 | `(s.name ?? '').slice()` + 표시명 폴백 |",
    '| 3 | 새 일정에서 날짜를 비우고 저장하면 날짜 없는 일정이 생성됨 | `NewPlanSheet.submit`에 빈 날짜 검증 없음 | 시작·종료일 없으면 안내 후 저장 차단 |',
    '| 4 | 저장 장소 선택 시 이름/주소가 없으면 장소 시트가 죽음 | `pick(place.name, place.category, place.address)`에 폴백 없음 | 빈 문자열·`etc` 폴백 |',
    '| 5 | 보관함 지역 칩이 `서울 성동구`가 아니라 `성동구`로 표시 | `regionFromAddress`가 `특별시|광역시|도`만 시/도로 인식 | 서울·부산 등 짧은 시/도 이름도 인식 |',
    '',
    '### 영역별 진행',
    '',
    '| 영역 | 통과/전체 | 대기 | 실기기 |',
    '| --- | ---: | ---: | ---: |',
]
for a in s['areas']:
    lst = [c for c in s['cases'] if c['area'] == a['id']]
    lines.append(f"| {a['id']} {a['name']} | {sum(1 for c in lst if c['status']=='pass')}/{len(lst)} | {sum(1 for c in lst if c['status']=='pending')} | {sum(1 for c in lst if c['status']=='blocked')} |")
lines += ['', '### 다음 실행에서 이어갈 케이스 (pending 사유 포함)', '']
by_area = {}
for c in s['cases']:
    if c['status'] == 'pending':
        by_area.setdefault(c['area'], []).append(c)
for area, lst in by_area.items():
    lines.append(f'- **{area}**')
    for c in lst:
        lines.append(f"  - `{c['id']}` {c['scenario']} — {c['notes']}")
lines += ['', '### 실기기/계정 전용 (blocked)']
for c in s['cases']:
    if c['status'] == 'blocked':
        lines.append(f"- `{c['id']}` {c['scenario']} — {c['notes']}")

with open('qa_matrix_v233.md', 'a', encoding='utf-8') as f:
    f.write('\n' + '\n'.join(lines) + '\n')
print('appended', len(lines), 'lines')
