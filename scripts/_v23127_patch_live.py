p = 'scripts/v23127-live-shots.mjs'
s = open(p).read()

def rep(a, b, count=1):
    global s
    if a not in s:
        raise SystemExit('MISSING: ' + a[:140])
    s = s.replace(a, b, count)

# 1. header + paths
rep('* v23.126 라이브 검사(v23.126 회차) (Vercel 390×844) — 배포본이 0.8.126 (v23.126) 인지 실측하고, 평가용 화면을 촬영한다.',
    '* v23.127 라이브 검사(v23.127 회차) (Vercel 390×844) — 배포본이 0.8.127 (v23.127) 인지 실측하고, 평가용 화면을 촬영한다.\n *   v23.127 — ① 07-second-plan-nudge 토스트를 빈 일정 하단 칩 위로 lift(96px · 겹침 0) ② 05-guest-save-sheet 진행 박스 간격 ③ 05h 토글 라벨↔비행기↔스위치 여백 ④ 03c 배지 좌우 6px·줄 348px')
rep('*   npm run v23126-live-shots', '*   npm run v23127-live-shots')
rep("const OUT = path.join(ROOT, 'qa-results', 'v23126-live');", "const OUT = path.join(ROOT, 'qa-results', 'v23127-live');")
rep("const ONE = path.join(ROOT, 'qa-results', 'v23126-live-1x');", "const ONE = path.join(ROOT, 'qa-results', 'v23127-live-1x');")

# 2. badges live check
rep('  /* v23.126 ② — 배지 줄 여유: 390px 줄을 340px(−mx-1)로 넓히고 간격 2px·좌우 4px 제공자 무관 통일 · 배지 shrink-0·nowrap · 한 줄 여유 ≥ 16px. */',
    '  /* v23.127 ④ — 배지 줄 여유: 390px 줄을 348px(−mx-2)로 넓히고 좌우 6px(px-1.5) · 간격 2px · 배지 shrink-0·nowrap · 한 줄 여유 ≥ 16px. */')
rep("'②b-2 라이브 배지 줄 여유(v23.126 ②) — 390 줄 340px(−mx-1 · 최소 338) · 간격 2px·좌우 여백 4px 제공자 무관 · 배지 4개 nowrap·shrink 0·한 줄(높이 ≤ 24) · 한 줄 여유 ≥ 16px · 넘침 0',\n      metaOpen.body && metaOpen.rows.length === 4 && (metaOpen.rowW ?? 0) >= 338 && (metaOpen.rowW ?? 0) <= 342 && metaOpen.colGap === '2px' && metaOpen.rowGapY === '4px' && metaOpen.flexWrap === 'wrap' &&\n        metaOpen.rows.every((b) => b.padL === '4px' && b.ws === 'nowrap' && b.shrink === '0' && (b.h ?? 99) <= 24) && metaOneRow && slack != null && slack >= 16 && metaOpen.scrollW <= 390,",
    "'②b-2 라이브 배지 줄 여유(v23.127 ④) — 390 줄 348px(−mx-2 · 최소 346) · 간격 2px·좌우 여백 6px(px-1.5) 제공자 무관 · 배지 4개 nowrap·shrink 0·한 줄(높이 ≤ 24) · 한 줄 여유 ≥ 16px · 넘침 0',\n      metaOpen.body && metaOpen.rows.length === 4 && (metaOpen.rowW ?? 0) >= 346 && (metaOpen.rowW ?? 0) <= 350 && metaOpen.colGap === '2px' && metaOpen.rowGapY === '4px' && metaOpen.flexWrap === 'wrap' &&\n        metaOpen.rows.every((b) => b.padL === '6px' && b.ws === 'nowrap' && b.shrink === '0' && (b.h ?? 99) <= 24) && metaOneRow && slack != null && slack >= 16 && metaOpen.scrollW <= 390,")

# 3. toggle live check
rep('      stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,\n      planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,',
    '      stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,\n      planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,\n      liveToPlane: lr && pr ? Math.round(pr.left - lr.right) : null,')
rep('''"②e 라이브 '위치 공유' 토글 아래 '상태만' 라벨 + 여백 정리(v23.126 ① 12px 상향) — 회색 점 제거(kids 1 · dot 0) · 좌우 여백 ≥ 5px · 비행기↔스위치 4px · '상태만' 12px ink-soft(rgb(78, 89, 104)) · 토글 w ≤ 57 · h ≥ 32 · 목적지 ≥ 240(390) · title '위치를 자동으로 보내지 않아요 — …' · aria '위치 공유 (…)' · 넘침 0",''',
    '''"②e 라이브 '위치 공유' 토글 아래 '상태만' 라벨 + 여백 정리(v23.127 ③ — 라벨↔비행기 7px · 비행기↔스위치 6px) — 회색 점 제거(kids 1 · dot 0) · 좌우 여백 ≥ 5px · 비행기↔스위치 ≥ 5px · '상태만' 12px ink-soft(rgb(78, 89, 104)) · 토글 w ≤ 57 · h ≥ 32 · 목적지 ≥ 240(390) · title '위치를 자동으로 보내지 않아요 — …' · aria '위치 공유 (…)' · 넘침 0",''')
rep('(toggleStateLive.live?.w ?? 99) <= 57 && (toggleStateLive.live?.h ?? 0) >= 32 && (toggleStateLive.stateLeftGap ?? 0) >= 5 && (toggleStateLive.planeToSwitch ?? 0) >= 4 && (toggleStateLive.groupRightPad ?? 0) >= 4 && (toggleStateLive.dest?.w ?? 0) >= 240 &&',
    '(toggleStateLive.live?.w ?? 99) <= 57 && (toggleStateLive.live?.h ?? 0) >= 32 && (toggleStateLive.stateLeftGap ?? 0) >= 5 && (toggleStateLive.planeToSwitch ?? 0) >= 5 && (toggleStateLive.liveToPlane ?? 0) >= 6 && (toggleStateLive.groupRightPad ?? 0) >= 4 && (toggleStateLive.dest?.w ?? 0) >= 240 &&')
rep('gap=${toggleStateLive.stateLeftGap} · plane↔switch=${toggleStateLive.planeToSwitch} · rightPad=${toggleStateLive.groupRightPad}',
    'gap=${toggleStateLive.stateLeftGap} · label↔plane=${toggleStateLive.liveToPlane} · plane↔switch=${toggleStateLive.planeToSwitch} · rightPad=${toggleStateLive.groupRightPad}')

# 4. guest sheet progress gaps
rep("""    const prog = document.querySelector('[data-testid="guest-sheet-progress"]');
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, progress: prog ? { text: (prog.innerText ?? '').replace(/\\s+/g, ' ').trim(), step: prog.getAttribute('data-progress'), t: Math.round(prog.getBoundingClientRect().top), b: Math.round(prog.getBoundingClientRect().bottom), fs: parseFloat(getComputedStyle(prog).fontSize) } : null, headline: (dlg?.querySelector('h2')?.innerText ?? '').trim(), finish: document.querySelector('[data-testid="guest-sheet-finish"]') ? true : null, help: document.querySelector('[data-testid="guest-sheet-path-help"]') ? true : null, note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), summary: one('guest-save-summary'), bodyText: (dlg?.innerText ?? '').replace(/\\s+/g, ' ').trim(), count12: ((dlg?.innerText ?? '').match(/1\\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
  });""",
    """    const prog = document.querySelector('[data-testid="guest-sheet-progress"]');
    const b2 = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const gSteps = b2('guest-sheet-steps'); const gNote = b2('guest-sheet-steps-note'); const gNext = b2('guest-sheet-next-step'); const gPath = b2('guest-sheet-backup-path');
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, progress: prog ? { text: (prog.innerText ?? '').replace(/\\s+/g, ' ').trim(), step: prog.getAttribute('data-progress'), t: Math.round(prog.getBoundingClientRect().top), b: Math.round(prog.getBoundingClientRect().bottom), fs: parseFloat(getComputedStyle(prog).fontSize) } : null, headline: (dlg?.querySelector('h2')?.innerText ?? '').trim(), finish: document.querySelector('[data-testid="guest-sheet-finish"]') ? true : null, help: document.querySelector('[data-testid="guest-sheet-path-help"]') ? true : null, note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), summary: one('guest-save-summary'), gaps: { stepsNote: gSteps && gNote ? gNote.t - gSteps.b : null, noteNext: gNote && gNext ? gNext.t - gNote.b : null, nextPath: gNext && gPath ? gPath.t - gNext.b : null }, bodyText: (dlg?.innerText ?? '').replace(/\\s+/g, ' ').trim(), count12: ((dlg?.innerText ?? '').match(/1\\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
  });""")
rep('''    "⑦-116 라이브 05 게스트 시트 한 화면 진행 상태(v23.126 ① — 문장 경량화) — 제목 아래 진행 알약 '계정으로 옮기기 1/2 — 백업 저장'(data-progress=1 · 12px · 요약 위) · 복원 안내 13px 한 줄에 완료 조건 포함 · finish 별도 줄 0 · path-help 0 · 다음 할 일 위 · 시트 h ≤ 743 · 넘침 0",
    Boolean(sheetProgressLive.progress && !sheetProgressLive.finish && !sheetProgressLive.help && sheetProgressLive.note && sheetProgressLive.next && sheetProgressLive.summary) && sheetProgressLive.progress?.text === '계정으로 옮기기 1/2 — 백업 저장' && sheetProgressLive.progress?.step === '1' && sheetProgressLive.progress?.fs === 12 && (sheetProgressLive.progress?.b ?? 9999) <= (sheetProgressLive.summary?.t ?? 0) &&
      /^로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요\\.$/.test(sheetProgressLive.note?.text ?? '') && sheetProgressLive.note?.fs === 13 && (sheetProgressLive.next?.t ?? 0) >= (sheetProgressLive.note?.b ?? 9999) - 1 &&''',
    '''    "⑦-116 라이브 05 게스트 시트 한 화면 진행 상태(v23.127 ② — 진행 박스 간격) — 제목 아래 진행 알약 '계정으로 옮기기 1/2 — 백업 저장'(data-progress=1 · 12px · 요약 위) · 복원 안내 13px 한 줄에 완료 조건 포함 · finish 별도 줄 0 · path-help 0 · 다음 할 일 위 · 칩→안내 ≥ 3 · 안내→1단계 ≥ 6 · 1단계→경로 ≥ 5 · 시트 h ≤ 743 · 넘침 0",
    Boolean(sheetProgressLive.progress && !sheetProgressLive.finish && !sheetProgressLive.help && sheetProgressLive.note && sheetProgressLive.next && sheetProgressLive.summary && sheetProgressLive.gaps) && sheetProgressLive.progress?.text === '계정으로 옮기기 1/2 — 백업 저장' && sheetProgressLive.progress?.step === '1' && sheetProgressLive.progress?.fs === 12 && (sheetProgressLive.progress?.b ?? 9999) <= (sheetProgressLive.summary?.t ?? 0) &&
      /^로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요\\.$/.test(sheetProgressLive.note?.text ?? '') && sheetProgressLive.note?.fs === 13 && (sheetProgressLive.next?.t ?? 0) >= (sheetProgressLive.note?.b ?? 9999) - 1 &&
      (sheetProgressLive.gaps?.stepsNote ?? 0) >= 3 && (sheetProgressLive.gaps?.noteNext ?? 0) >= 6 && (sheetProgressLive.gaps?.nextPath ?? 0) >= 5 &&''')
anchor = 'sheetProgressLive.note?.t} · finish='
idx = s.find(anchor)
if idx < 0: raise SystemExit('MISSING gaps anchor')
s = s[:idx] + 'sheetProgressLive.note?.t} · gaps ${JSON.stringify(sheetProgressLive.gaps)} · finish=' + s[idx+len(anchor):]

# 5. second-plan nudge overlap
rep("""        const t = document.querySelector('[data-testid="toast"]');
        const r = t?.getBoundingClientRect();
        return { text: (t?.innerText ?? '').replace(/\\s+/g, ' ').trim(), rect: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) } : null, second: localStorage.getItem('moaplan.secondPlanNudge.v1'), hash: location.hash, scrollW: document.documentElement.scrollWidth };""",
    """        const t = document.querySelector('[data-testid="toast"]');
        const r = t?.getBoundingClientRect();
        const q = document.querySelector('[data-testid="empty-quick-fill"]')?.getBoundingClientRect();
        const overlap = r && q ? !(r.bottom <= q.top || r.top >= q.bottom || r.right <= q.left || r.left >= q.right) : null;
        return { text: (t?.innerText ?? '').replace(/\\s+/g, ' ').trim(), rect: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) } : null, quick: q ? { top: Math.round(q.top), bottom: Math.round(q.bottom) } : null, overlapQuick: overlap, gapAboveChips: r && q ? Math.round(q.top - r.bottom) : null, second: localStorage.getItem('moaplan.secondPlanNudge.v1'), hash: location.hash, scrollW: document.documentElement.scrollWidth };""")
rep('''"⑫ 라이브 게스트 둘째 일정 백업 권유 토스트(v23.126 ② · 보조 컷 07-second-plan-nudge) — 첫 일정 '이 기기에만 저장돼요 · 1/2 백업 저장' → 둘째 일정 '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요'(4600ms · secondPlanNudge=done) 실화면 · 넘침 0",''',
    '''"⑫ 라이브 게스트 둘째 일정 백업 권유 토스트(v23.126 ② · v23.127 ① lift 96px · 보조 컷 07-second-plan-nudge) — 첫 일정 '이 기기에만 저장돼요 · 1/2 백업 저장' → 둘째 일정 '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요'(4600ms · secondPlanNudge=done) 실화면 · 빈 일정 하단 칩(일행 초대·장소 투표)과 겹침 0(토스트 아래 ≤ 칩 윗변 − 8) · 넘침 0",''')
rep("""        secondNudge.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요' && secondNudge.second === 'done' && Boolean(secondNudge.rect) && (secondNudge.rect?.right ?? 9999) <= 390 && (secondNudge.scrollW ?? 999) <= 390,
      `1st "${firstNudge.text.slice(0, 40)}" second=${firstNudge.second} · 2nd "${secondNudge.text}" second=${secondNudge.second} rect=${JSON.stringify(secondNudge.rect)} · scrollW=${secondNudge.scrollW}`,""",
    """        secondNudge.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원으로 계정에 옮겨 두세요' && secondNudge.second === 'done' && Boolean(secondNudge.rect) && secondNudge.overlapQuick === false && (secondNudge.gapAboveChips ?? -1) >= 8 && (secondNudge.rect?.right ?? 9999) <= 390 && (secondNudge.scrollW ?? 999) <= 390,
      `1st "${firstNudge.text.slice(0, 40)}" second=${firstNudge.second} · 2nd "${secondNudge.text}" second=${secondNudge.second} rect=${JSON.stringify(secondNudge.rect)} quick=${JSON.stringify(secondNudge.quick)} overlap=${secondNudge.overlapQuick} gap=${secondNudge.gapAboveChips} · scrollW=${secondNudge.scrollW}`,""")

open(p, 'w').write(s)
print('live patched ok')

p2 = 'scripts/_mk-v23127-1x.mjs'
s2 = open(p2).read()
s2 = s2.replace('v23126-live/raw', 'v23127-live/raw').replace('v23126-live-1x', 'v23127-live-1x')
open(p2, 'w').write(s2)
print('mk1x patched ok')
