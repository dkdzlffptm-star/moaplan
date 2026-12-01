import { createClient } from '@supabase/supabase-js';
import { publicEnv } from './qa-v99-lib.mjs';

const env = publicEnv();
const a = createClient(env.url, env.key, { auth: { persistSession: false } });
const b = createClient(env.url, env.key, { auth: { persistSession: false } });

const { data: ua } = await a.auth.signInAnonymously();
const { data: ub } = await b.auth.signInAnonymously();
console.log('anon A', ua.user?.id, 'B', ub.user?.id);

// A가 일정 하나 만들고
const { data: plan, error: perr } = await a.from('plans').insert({ owner_id: ua.user.id, title: 'RT 테스트', kind: 'daily', share_slug: 'rt-test-' + Date.now(), start_date: '2026-12-05', end_date: '2026-12-05' }).select().single();
console.log('plan', plan?.id, perr?.message);
// 멤버 행 생성(트리거가 owner 멤버를 만드는지 확인)
const { data: members } = await a.from('plan_members').select('name,role,user_id').eq('plan_id', plan.id);
console.log('members', members);

const events = [];
const ch = a
  .channel(`rt-test-${plan.id}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_items', filter: `plan_id=eq.${plan.id}` }, (payload) => {
    events.push(payload.eventType);
    console.log('EVENT', payload.eventType, payload.new?.title);
  })
  .subscribe((status, err) => console.log('status', status, err?.message ?? ''));

await new Promise((r) => setTimeout(r, 4000));

// B가 참여 (RLS 상 plan_members insert 가능해야 함) 후 아이템 추가
const { error: jerr } = await b.from('plan_members').insert({ plan_id: plan.id, user_id: ub.user.id, name: 'B테스터', role: 'member' });
console.log('B join', jerr?.message ?? 'ok');
const { error: ierr } = await b.from('plan_items').insert({ plan_id: plan.id, day_index: 1, sort_order: 0, time: '10:00', title: 'B가 넣은 장소', category: 'sight' });
console.log('B item insert', ierr?.message ?? 'ok');

await new Promise((r) => setTimeout(r, 6000));
console.log('received events:', events);

// 정리
await a.from('plans').delete().eq('id', plan.id);
await a.auth.admin?.signOut?.().catch(() => undefined);
await fetch(`${env.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.key, Authorization: `Bearer ${ua.session.access_token}`, 'Content-Type': 'application/json' }, body: '{}' });
await fetch(`${env.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.key, Authorization: `Bearer ${ub.session.access_token}`, 'Content-Type': 'application/json' }, body: '{}' });
await a.removeAllChannels();
process.exit(0);
