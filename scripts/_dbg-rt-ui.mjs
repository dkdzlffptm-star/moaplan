import { launch, persona, createPlan, inviteByHandle, acceptInvite, addPlaceByMap } from './qa-v99-lib.mjs';

const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const a = await persona(browser, null, { name: `실시간A${RUN}`, handle: `rta${RUN}` });
const b = await persona(browser, null, { name: `실시간B${RUN}`, handle: `rtb${RUN}` });
await createPlan(a.page, { title: `실시간 확인 ${RUN}`, days: 2, destination: '서울' });
await addPlaceByMap(a.page, '경복궁');
await inviteByHandle(a.page, `rtb${RUN}`);
const acc = await acceptInvite(b.page);
console.log('accepted', acc.accepted);

// A 페이지의 WebSocket 프레임 관찰
const frames = [];
a.page.on('websocket', (ws) => {
  console.log('[ws]', ws.url().slice(0, 80));
  ws.on('framereceived', (f) => {
    const text = typeof f.payload === 'string' ? f.payload : '[bin]';
    if (text.includes('plan_items') || text.includes('postgres_changes') || text.includes('phx_reply')) frames.push(text.slice(0, 200));
  });
  ws.on('framesent', (f) => {
    const text = typeof f.payload === 'string' ? f.payload : '[bin]';
    if (text.includes('phx_join') || text.includes('postgres_changes')) frames.push(`SENT ${text.slice(0, 160)}`);
  });
  ws.on('close', () => console.log('[ws closed]'));
});

await a.page.reload({ waitUntil: 'domcontentloaded' });
await a.page.waitForTimeout(5000);

await addPlaceByMap(b.page, '남산타워');
const started = Date.now();
for (let i = 0; i < 20; i += 1) {
  await new Promise((r) => setTimeout(r, 2000));
  const text = (await a.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const has = text.includes('남산');
  console.log(`t+${Math.round((Date.now() - started) / 1000)}s 남산표시=${has}`);
  if (has) break;
}
console.log('ws frames:', frames.length);
console.log(frames.slice(0, 12).join('\n---\n'));
await browser.close();
