-- One free, unique Default card for each defeated legacy faction leader.
-- The reward is idempotent per authenticated player and boss.

create extension if not exists pgcrypto;

alter table public.sognatore_card_transactions
  drop constraint if exists sognatore_card_transactions_transaction_type_check;

alter table public.sognatore_card_transactions
  add constraint sognatore_card_transactions_transaction_type_check
  check (transaction_type in ('PACK', 'MARKET', 'TRADE', 'ADVENTURE_BOSS'));

create table if not exists public.sognatore_adventure_boss_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  leader_id text not null check (leader_id in (
    'demone', 'robot', 'natura', 'nuvola', 'umano', 'luce',
    'dolce', 'marino', 'orso', 'mago', 'salato'
  )),
  card_instance_id uuid not null unique references public.sognatore_card_instances(id),
  created_at timestamptz not null default now(),
  unique (user_id, leader_id)
);

create index if not exists sognatore_adventure_boss_rewards_user_idx
  on public.sognatore_adventure_boss_rewards(user_id, created_at desc);

alter table public.sognatore_adventure_boss_rewards enable row level security;

drop policy if exists "adventure boss rewards readable by owner"
  on public.sognatore_adventure_boss_rewards;

create policy "adventure boss rewards readable by owner"
  on public.sognatore_adventure_boss_rewards
  for select to authenticated
  using (user_id = auth.uid());

grant select on public.sognatore_adventure_boss_rewards to authenticated;

create or replace function public.sognatore_adventure_boss_reward(p_leader_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_existing record;
  v_card record;
  v_reward_id uuid;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  if p_leader_id not in (
    'demone', 'robot', 'natura', 'nuvola', 'umano', 'luce',
    'dolce', 'marino', 'orso', 'mago', 'salato'
  ) then
    raise exception 'INVALID_ADVENTURE_BOSS';
  end if;

  -- Serialize boss rewards so the same unowned serial cannot be assigned twice.
  perform pg_advisory_xact_lock(hashtext('sognatore_adventure_boss_reward'));

  select r.id as reward_id, i.id as card_instance_id, i.card_id,
         i.serial_number, i.rarity
    into v_existing
    from public.sognatore_adventure_boss_rewards r
    join public.sognatore_card_instances i on i.id = r.card_instance_id
   where r.user_id = v_user and r.leader_id = p_leader_id;

  if found then
    return jsonb_build_object(
      'awarded', false,
      'already_claimed', true,
      'leader_id', p_leader_id,
      'card_instance_id', v_existing.card_instance_id,
      'card_id', v_existing.card_id,
      'serial_number', v_existing.serial_number,
      'rarity', v_existing.rarity
    );
  end if;

  select i.id, i.card_id, i.serial_number, i.rarity
    into v_card
    from public.sognatore_card_instances i
   where i.owner_id is null
     and i.rarity in ('COMUNE', 'RARA')
   order by random()
   limit 1
   for update skip locked;

  if not found then
    raise exception 'ADVENTURE_CARD_POOL_EXHAUSTED';
  end if;

  update public.sognatore_card_instances
     set owner_id = v_user
   where id = v_card.id;

  insert into public.sognatore_adventure_boss_rewards(user_id, leader_id, card_instance_id)
  values (v_user, p_leader_id, v_card.id)
  returning id into v_reward_id;

  insert into public.sognatore_card_transactions(
    card_instance_id, from_user_id, to_user_id, transaction_type, reference_id
  ) values (
    v_card.id, null, v_user, 'ADVENTURE_BOSS', v_reward_id
  );

  return jsonb_build_object(
    'awarded', true,
    'already_claimed', false,
    'leader_id', p_leader_id,
    'card_instance_id', v_card.id,
    'card_id', v_card.card_id,
    'serial_number', v_card.serial_number,
    'rarity', v_card.rarity
  );
end;
$$;

revoke all on function public.sognatore_adventure_boss_reward(text) from public;
revoke all on function public.sognatore_adventure_boss_reward(text) from anon;
grant execute on function public.sognatore_adventure_boss_reward(text) to authenticated;
