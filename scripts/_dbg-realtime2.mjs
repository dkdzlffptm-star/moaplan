import { createClient } from '@supabase/supabase-js';
import { publicEnv } from './qa-v99-lib.mjs';

const env = publicEnv();
const a = createClient(env.url, env.key, { auth: { persistSession: false } });
const b = createClient(env.url, env.key, { auth: { persistSession: false } });
const { data: ua } = await a.auth.signInAnonymously();
const { data: ub } = await b.auth.signInAnonymously();
console.log('A', ua.user.id, 'B', ub.user.id);

const { data: plan, error: perr } = await a
  .from('plans')
  .insert({ owner_id: ua.user.id, title: 'RT 테스트2', kind: 'daily', start_date: '2026-12-05', end_date: '2026-12-05', share_slug: `rt2-${Date.now()}` })
  .select()
  .single();
console.log('plan', plan?.id, perr?.message);
const { error: me } = await a.from('plan_members').insert({ plan_id: plan.id, user_id: ua.user.id, name: 'A테스터', role: 'owner' });
console.log('owner member', me?.message ?? 'ok');
const { error: mem } = await a.from('plan_members').insert({ plan_id: plan.id, user_id: ub.user.id, name: 'B테스터', role: 'member' });
console.log('B member insert(owner가 추가)', mem?.message ?? 'ok');

const events = [];
const ch = a
  .channel(`rt2-${plan.id}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_items', filter: `plan_id=eq.${plan.id}` }, (p) => {
    events.push(p.eventType);
    console.log('EVENT', p.eventType, p.new?.title);
  })
  .subscribe((s, e) => console.log('status', s, e?.message ?? ''));
await new Promise((r) => setTimeout(r, 4000));

const { error: ierr } = await b.from('plan_items').insert({ plan_id: plan.id, day_index: 1, sort_order: 0, time: '10:00', title: 'B가 넣은 장소', category: 'sight' });
console.log('B item insert', ierr?.message ?? 'ok');
await new Promise((r) => setTimeout(r, 7000));
console.log('events:', events);

await a.from('plans').delete().eq('id', plan.id);
for (const c of [a, b]) {
  const s = await c.auth.getSession();
  await fetch(`${env.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.key, Authorization: `Bearer ${s.data.session.access_token}`, 'Content-Type': 'application/json' }, body: '{}' });
}
await a.removeAllChannels();
process.exit(0);
