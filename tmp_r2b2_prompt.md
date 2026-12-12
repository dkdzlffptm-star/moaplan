너는 모아플랜(React + TypeScript + Supabase, 모바일 퍼스트 일정·여행 앱)의 코드 리뷰어다. 아래는 v23.20(0.8.20)에서 새로 들어간 코드다. 라이브 https://dkdzlffptm-star.github.io/moaplan/ 에 배포됐고, 단위 20,072건·실서버 1,004건·실브라우저 흐름이 통과한 상태다.

목표: **실제로 재현되는 결함**을 찾는 것. 추측성 지적은 코드 근거(어느 줄이 어떤 입력에서 어떻게 깨지는지)를 함께 적어라. 오탐이면 내가 코드로 반박할 테니, 확신도를 상/중/하로 표시하라.

특히 이 네 가지를 파고들어라.
1. backupRestore.ts — 백업 JSON을 **새 일정**으로 복원할 때 (소유자 매핑·중복 이름·day_index 범위 밖·지출 참여자·부분 실패 시 되돌리기·두 번 복원)
2. itemPlaceResolve.ts — AI 코스/투표 확정/플랜B 이름에 실제 좌표 붙이기 (일반명사 거부·동명 장소 오핀·일정 목적지와 다른 도시 항목·시간 예산/동시성)
3. ShareScreen.tsx + RouteMap.tsx — 공유 화면 지도·인쇄(PDF)와 '가짜 동선 제거'
4. geo.ts 의 realCoordsOf/dayDistanceKm 와 mapScope.ts 의 dayMapOverseas 가 서로 다른 좌표 기준(실좌표 vs 추정좌표)을 쓰는 것이 화면에서 모순을 만들지

=== src/lib/geo.ts (발췌) ===
export function realCoordsOf(item: { lat?: number | null; lng?: number | null }): [number, number] | null {
  const lat = item.lat; const lng = item.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}
// coordOf(): 좌표가 비면 목적지 중심 + 인덱스 오프셋으로 '추정' 좌표를 만든다(화면 수치에는 쓰지 않음, Day 국내/해외 판별·최단 동선 정렬 내부 계산에만).
export function coordOf(plan, item, index): [number, number] {
  if (typeof item.lat === 'number' && typeof item.lng === 'number') return [item.lat, item.lng];
  const base = destinationCenter(plan.destination);
  const baseLat = base?.lat ?? 37.54444; const baseLng = base?.lng ?? 127.05611;
  const scale = base ? 0.004 : 0.0022; const offset = (index + 1) * scale;
  return [baseLat + offset * (index % 2 === 0 ? 1 : -0.6), baseLng + offset * (index % 2 === 0 ? 0.7 : -1)];
}
export function dayDistanceKm(_plan, items): number {
  let km = 0; let prev = null;
  for (const item of items) { const coord = realCoordsOf(item); if (!coord) continue; if (prev) km += haversineKm(prev[0], prev[1], coord[0], coord[1]); prev = coord; }
  return km;
}

=== src/lib/mapScope.ts (발췌) ===
function dayCoords(plan, dayItems) { return dayItems.map((item, idx) => { const [lat, lng] = coordOf(plan, item, idx); return { lat, lng }; }); }
export function dayMapOverseas(plan, dayItems) { if (dayItems.length === 0) return destinationOverseas(plan.destination); return anyOverseas(dayCoords(plan, dayItems)); }

=== src/components/plan/RouteMap.tsx (발췌) ===
const located = useMemo(() => items.map((item, idx) => ({ item, idx, coord: realCoordsOf(item) })).filter((row) => Boolean(row.coord)), [items]);
const missingCount = items.length - located.length;
const totalKm = useMemo(() => dayDistanceKm(plan, items), [plan, items]);
const { markers, route, offMap } = useMemo(() => {
  if (located.length === 0) return { markers: [], route: [], offMap: [] };
  const coords = located.map((row) => row.coord);
  const midLat = coords.map((c) => c[0]).sort((a,b)=>a-b)[Math.floor(coords.length/2)];
  const midLng = coords.map((c) => c[1]).sort((a,b)=>a-b)[Math.floor(coords.length/2)];
  const rows = located.map((row) => ({ ...row, km: haversineKm(midLat, midLng, row.coord[0], row.coord[1]) }));
  const visible = rows.filter((row) => row.km <= 30);
  const keep = visible.length >= 2 ? visible : rows;
  return { markers: keep.map(...번호 핀...), route: keep..., offMap: rows.filter(r=>!keep.includes(r)).map(...) };
}, [located]);
// 화면: 총 거리(dayDistanceKm) + '좌표가 없는 N곳은 지도·거리에서 빠져 있어요' 안내

=== src/components/ShareScreen.tsx (발췌) ===
{/* 공유받은 사람도 지도 핀·동선을 볼 수 있게 — 좌표 없는 장소는 지도·거리에서 빠진다. */}
{dayItems.length > 0 && (<div className="mt-2" data-testid="share-route-map"><RouteMap plan={plan} items={dayItems} day={day} show={mapOpen} onToggle={() => setMapOpen(p=>!p)} /></div>)}

{/* 인쇄(PDF 저장)용 — 화면에서는 숨기고 인쇄에서만 보인다. */}
<section className="print-area hidden print:block" data-testid="share-print-area">
  <h1>{maskSecretText(plan.title)}</h1>
  <p>{formatRange(plan.start_date, plan.end_date)}{plan.destination ? ` · ${planDestinationLabel(plan)}` : ''} · {tr(`장소 ${items.length}곳`)}</p>
  {plan.memo && <p>{maskSecretText(plan.memo)}</p>}
  {Array.from({length: days}, (_, idx) => idx+1).map((d) => {
    const list = items.filter(item => item.day_index === d).sort(compareDayItems);
    const locatedCount = list.filter(item => realCoordsOf(item)).length;
    return (<div key={`print-day-${d}`} className="mt-3 break-inside-avoid">
      <p>Day {d} · {formatShort(addDays(plan.start_date, d-1))}{list.length ? ` · 장소 ${list.length}곳` : ''}{list.length > locatedCount ? ` (지도 ${locatedCount}곳)` : ''}</p>
      {list.length === 0 ? <p>{t('share.emptyDay')}</p> : <div>{list.map(item => <p key={item.id}><strong>{timeText(item.time)}</strong> {maskSecretText(item.title)}{item.address ? ` · ${item.address}` : ''}</p>)}</div>}
    </div>);
  })}
</section>
// 인쇄 버튼: <button data-testid="share-print" onClick={() => window.print()}>인쇄</button>
// 전역 인쇄 CSS: @media print { body > *:not(.print-root) ... } 대신 .print-area{display:none} + @media print { .print-area{display:block} 나머지 숨김 } 구조. 시트(Sheet)는 createPortal 로 document.body 에 붙는다(z-900).

=== src/lib/itemPlaceResolve.ts ===
const MAX_DOMESTIC_KM = 100; const MAX_OVERSEAS_KM = 150;
const GENERIC_TOKENS = new Set(['호텔','체크인','체크아웃','공항','도착','출발','점심','저녁','아침','식사','투어','시장','카페','맛집','쇼핑','산책','전망','관광','여행','역','버스','기차','숙소','브런치','라멘','스시','초밥','맥주','바','클럽','쇼','공연','박물관','미술관','공원','해변','해수욕장','전시','전시관','관람','입장','이동','리조트','몰','마트','편의점','약국','병원','은행','환전','휴식','자유시간','일정','코스','근처','주변','현지','맛있는','유명한','추천']);
function meaningfulTokens(query) { return query.replace(/[^\uAC00-\uD7A3a-zA-Z0-9\s]/g,' ').split(/\s+/).map(t=>t.trim()).filter(t => t.length >= 2 && !GENERIC_TOKENS.has(t)); }
function nearCenter(hit, center, maxKm) { if (!center) return true; return haversineKm(center.lat, center.lng, hit.lat, hit.lng) <= maxKm; }
function confidentDomestic(query, name) { const tokens = meaningfulTokens(query); if (tokens.length === 0) return false; const hit = normalize(name); if (!hit) return false; return tokens.some(token => hit.includes(normalize(token))); }
const GENERIC_NAMES = new Set(['역','성','산','강','섬','몰','바','공원','시장','호텔','카페','식당','해변','거리','마트','station','park','market','hotel','cafe','bar','spa','mall','street','road','beach','tower','museum','gallery','restaurant','shop','store','temple','shrine','castle','bridge']);
function confidentOverseas(query, name, accepted) {
  const hit = normalize(name); if (!hit) return false;
  if (hit.length < (hasHangul(hit) ? 2 : 4)) return false;
  if (GENERIC_NAMES.has(hit)) return false;
  const forms = [query, ...accepted].map(normalize).filter(form => form.length >= (hasHangul(form) ? 2 : 4));
  return forms.some(form => hit.includes(form) || form.includes(hit));
}
export async function resolveItemPlace(name, options): Promise<ResolvedItemPlace | null> {
  const query = clean(name); if (query.length < 2) return null;
  const destination = clean(options.destination) || clean(options.plan.destination);
  const context = resolvePlaceSearchContext({ destination, destinationMeta: options.plan.destination_meta ?? null, dayItems: options.dayItems ?? [], dayNumber: options.dayNumber ?? 1 });
  const center = context.center ? { lat: context.center.lat, lng: context.center.lng } : undefined;
  if (context.scope !== 'overseas') {
    const kakao = await searchKakaoContextual(query, { center }).catch(() => []);
    const hit = kakao.find(row => confidentDomestic(query, row.name) && nearCenter(row, center, MAX_DOMESTIC_KM));
    if (hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lng)) return { lat: hit.lat, lng: hit.lng, address: clean(hit.address), localAddress: '', name: clean(hit.name) || query, source: 'kakao' };
  }
  let accepted = [];
  if (hasHangul(query)) { const candidates = await resolvePlaceQuery(query, destination).catch(() => []); accepted = candidates.flatMap(c => [c.local_name, c.en_name, ...c.aliases]).filter(Boolean); }
  const found = await searchOverseasPlaces({ query, center, destination, countryCode: context.countryCode, signal: options.signal }).catch(() => []);
  const maxKm = context.scope === 'overseas' ? MAX_OVERSEAS_KM : MAX_DOMESTIC_KM;
  const match = found.find(hit => Number.isFinite(hit.lat) && Number.isFinite(hit.lng) && nearCenter(hit, center, maxKm) && confidentOverseas(query, hit.name, accepted));
  if (match) { const address = clean('address' in match ? match.address : ''); return { lat: match.lat, lng: match.lng, address, localAddress: address, name: clean(match.name) || query, source: match.source }; }
  return null;
}
export async function resolveItemPlaces(names, options, opts = {}) {
  const unique = [...new Set(names.map(clean).filter(n => n.length >= 2))];
  const concurrency = Math.max(1, Math.min(6, opts.concurrency ?? 4));
  const budgetMs = Math.max(2000, opts.budgetMs ?? 15000);
  const deadline = Date.now() + budgetMs; let timedOut = false; let cursor = 0;
  const worker = async () => { while (cursor < unique.length) { const name = unique[cursor]; cursor += 1; if (Date.now() >= deadline) { timedOut = true; unresolved.push(name); continue; } try { const hit = await resolveItemPlace(name, options); if (hit) found.set(name, hit); else unresolved.push(name); } catch { unresolved.push(name); } } };
  await Promise.all(Array.from({length: Math.min(concurrency, unique.length)}, () => worker()));
  return { found, unresolved, timedOut };
}

=== src/lib/backupRestore.ts ===
async function restoreMembers(planId, oldMembers): Promise<Map<string,string>> {
  const map = new Map(); let current = [];
  try { current = await db.listMembers(planId); } catch { current = []; }
  const owner = current.find(m => m.is_me || m.is_owner) ?? current[0];
  for (const old of oldMembers) {
    const isOwner = old.is_owner || old.role === 'owner' || old.is_me;
    if (isOwner && owner) { map.set(old.id, owner.id); continue; }
    const name = (old.name ?? '').trim(); if (!name) continue;
    const existing = current.find(m => m.name.trim() === name) ?? (await db.listMembers(planId).catch(() => [])).find(m => m.name.trim() === name);
    if (existing) { map.set(old.id, existing.id); continue; }
    try { const added = await db.addMember(planId, name); current = [...current, added]; map.set(old.id, added.id); } catch { /* 이름만 있던 참여자 실패는 무시 */ }
  }
  return map;
}
async function restoreExpenses(planId, oldExpenses, memberMap) {
  let restored = 0;
  for (const expense of oldExpenses) {
    const payerId = memberMap.get(expense.payer_id);
    const participantIds = (expense.participant_ids ?? []).map(id => memberMap.get(id)).filter(Boolean);
    if (!payerId || participantIds.length === 0) continue;
    const exactAmounts = expense.exact_amounts ? Object.fromEntries(Object.entries(expense.exact_amounts).map(([id, amount]) => [memberMap.get(id), amount]).filter(row => Boolean(row[0]))) : undefined;
    try { await db.addExpense(planId, { payer_id: payerId, title: expense.title, amount: expense.amount, participant_ids: participantIds, category: expense.category, split_mode: expense.split_mode, exact_amounts: exactAmounts, original_amount: expense.original_amount, original_currency: expense.original_currency, applied_rate: expense.applied_rate }); restored += 1; } catch { }
  }
  return restored;
}
async function restoreOnePlan(bundle) {
  const plan = bundle.plan;
  const created = await db.createPlan({ title: plan.title, kind: plan.kind === 'daily' ? 'daily' : 'travel', start_date: plan.start_date, end_date: plan.end_date || plan.start_date, destination: plan.destination ?? '', destination_meta: plan.destination_meta ?? null, memo: plan.memo ?? '', emoji: plan.emoji ?? '', travel_mode: plan.travel_mode, currency: plan.currency, exchange_rate: plan.exchange_rate });
  try {
    await db.updatePlan(created.id, { checklist: plan.checklist ?? [], budget_krw: plan.budget_krw ?? 0, flights: plan.flights ?? [], pinned_info: plan.pinned_info ?? [], polls: plan.polls ?? [], photos: plan.photos ?? [], cover_photo_id: plan.cover_photo_id ?? null, share_guests: plan.share_guests ?? [], is_public: plan.is_public !== false });
    const dayNumbers = [...new Set(bundle.items.map(i => i.day_index))].sort((a,b)=>a-b);
    for (const day of dayNumbers) {
      const rows = bundle.items.filter(i => i.day_index === day).sort((a,b) => a.sort_order - b.sort_order || (a.time ?? '').localeCompare(b.time ?? ''));
      const createdIds = [];
      for (const item of rows) { const added = await db.addItem(created.id, { day_index: day, time: item.time ?? '', title: item.title, ... lat: item.lat ?? null, lng: item.lng ?? null, ... flight_id: item.flight_id ?? null, flight_leg: item.flight_leg ?? null }); createdIds.push(added.id); if (item.voucher) await db.updateItem(added.id, { voucher: item.voucher }).catch(()=>undefined); }
      if (createdIds.length > 1) await db.reorderItems(created.id, day, createdIds).catch(()=>undefined);
    }
    const memberMap = await restoreMembers(created.id, bundle.members ?? []);
    const expenses = await restoreExpenses(created.id, bundle.expenses ?? [], memberMap);
    return { items: bundle.items.length, expenses };
  } catch (error) { await db.deletePlan(created.id).catch(()=>undefined); throw error; }
}
export async function restoreBackupData(data) {
  for (const bundle of data.plans ?? []) { try { ... summary.plans += 1; } catch { summary.failed.push(bundle.plan.title || '이름 없는 일정'); } }
  for (const bundle of data.boards ?? []) { try { const board = await db.createBoard({ name: bundle.board.name, members: (bundle.board.members ?? []).filter(Boolean) }); for (const stash of bundle.items) { try { await db.addStash({...}); } catch {} } } catch { summary.failed.push(...); } }
  for (const place of data.saved_places ?? []) { try { await db.addSavedPlace({...}); summary.places += 1; } catch {} }
  return summary;
}

=== 배경 규칙(앱의 의도) ===
- 복원은 **기존 데이터를 지우지 않고 새 일정으로** 만든다. 되돌릴 수 없는 동작은 사용자 확인 없이 하지 않는다.
- 좌표는 지도 소스만 확정한다. AI·추정 좌표로 핀이나 거리 수치를 만들지 않는다(가짜 동선 사고 뒤의 원칙).
- 공유 링크를 받은 비로그인 사용자도 일정표를 인쇄·PDF 로 가질 수 있다.
- 무료 사용자도 모든 기본 기능을 쓸 수 있어야 한다(지도 API 비용 때문에 무료 한도 안에서만).

=== 요청 ===
아래 형식으로 답하라.
1) 실제 결함 후보 (확신도 상/중/하) — 각각: 증상, 재현 조건(입력·단계), 코드 근거(함수·줄), 사용자 영향, 고치는 방법 1~2줄.
2) 설계상 의도로 보이는 것 / 오탐 (왜 문제가 아닌지)
3) 이번 배포에서 놓치기 쉬운 회귀 시나리오 5개(테스트로 만들 수 있는 구체 절차)
4) 새로 생긴 코드 중 성능·비용 위험(예: AI 코스 17곳 동시 검색이 무료 API 한도를 태우는지)
한국어로, 코드 인용은 그대로 두고 간결하게.
