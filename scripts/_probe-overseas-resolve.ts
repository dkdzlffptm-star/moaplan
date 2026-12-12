/* 제미나이 가설 검증용 — 브라우저 전역(window/localStorage)을 흉내 내고
 * itemPlaceResolve 의 해외 확정 규칙이 도시/행정구역 결과를 장소로 확정하는지 실제 네트워크로 확인한다.
 */
const g = globalThis as any;
g.window = g;
const memory = new Map<string, string>();
g.localStorage = {
  getItem: (k: string) => (memory.has(k) ? memory.get(k)! : null),
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
};

const { resolveItemPlace } = await import('../src/lib/itemPlaceResolve');
const { searchOverseasPlaces } = await import('../src/lib/overseasSearch');

const cases = [
  { name: '오사카 유니버설 스튜디오', destination: '오사카' },
  { name: '도톤보리', destination: '오사카' },
  { name: '난바 파크스', destination: '오사카' },
  { name: '하코네 온천', destination: '도쿄' },
  { name: '호텔 체크인', destination: '오사카' },
  { name: '시부야 스카이 전망대', destination: '도쿄' },
];

for (const c of cases) {
  const plan: any = { destination: c.destination, destination_meta: null };
  const rows = await searchOverseasPlaces({ query: c.name, destination: c.destination }).catch(() => [] as any[]);
  const top = rows.slice(0, 6).map((r: any) => `${r.name}(${r.lat?.toFixed(3)},${r.lng?.toFixed(3)},${r.source})`);
  const resolved = await resolveItemPlace(c.name, { plan }).catch(() => null);
  console.log(`\n[${c.name}] 후보 ${rows.length}: ${top.join(' | ')}`);
  console.log(`  → 확정: ${resolved ? `${resolved.name} (${resolved.lat.toFixed(4)},${resolved.lng.toFixed(4)}) ${resolved.source}` : '없음(좌표 없이 저장)'}`);
}
