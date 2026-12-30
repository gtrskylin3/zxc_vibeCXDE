-- Pudge Raid. Run in Supabase SQL Editor as the project owner.
begin;
create schema if not exists raid_private;
revoke all on schema raid_private from public, anon, authenticated;

create table if not exists raid_private.players (
  player_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  mmr bigint not null default 0 check (mmr >= 0),
  best_wave integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists raid_unique_name on raid_private.players (lower(nickname));
create index if not exists raid_ranking on raid_private.players (mmr desc, created_at, player_id);
create table if not exists raid_private.matches (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references raid_private.players on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  wave integer,
  pudges integer,
  bosses integer,
  gain bigint
);
create unique index if not exists raid_active on raid_private.matches(player_id) where finished_at is null;
create index if not exists raid_history on raid_private.matches(player_id, started_at desc);
alter table raid_private.players enable row level security;
alter table raid_private.matches enable row level security;
revoke all on raid_private.players, raid_private.matches from public, anon, authenticated;

create or replace function public.raid_top()
returns table(nickname text, mmr bigint)
language sql stable security definer set search_path = '' as $$
  select nickname, mmr from raid_private.players where mmr > 0
  order by mmr desc, created_at, player_id limit 10;
$$;

create or replace function public.raid_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nickname',nickname,'mmr',mmr)
  from raid_private.players where player_id=auth.uid();
$$;

create or replace function public.raid_start(p_nickname text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  nick text := normalize(btrim(p_nickname), NFC);
  player raid_private.players;
  match_id uuid;
begin
  if uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if nick is null or char_length(nick) not between 1 and 18
     or nick !~ '^[A-Za-zА-Яа-яЁё0-9_. -]+$' or nick ~ '  ' then
    raise exception 'INVALID_NAME';
  end if;
  insert into raid_private.players(player_id,nickname) values(uid,nick)
    on conflict do nothing;
  select * into player from raid_private.players where player_id=uid for update;
  if not found then raise exception 'NAME_TAKEN'; end if;
  if player.nickname <> nick then raise exception 'NAME_LOCKED'; end if;
  -- Starting another raid invalidates an abandoned run, including in another tab.
  delete from raid_private.matches where player_id=uid and finished_at is null;
  insert into raid_private.matches(player_id) values(uid) returning id into match_id;
  return jsonb_build_object('id',match_id,'nickname',player.nickname,'mmr',player.mmr);
end;
$$;

create or replace function public.raid_finish(p_id uuid,p_wave integer,p_pudges integer,p_bosses integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  run raid_private.matches;
  total bigint;
  previous bigint;
  completed_bosses bigint;
  min_kills bigint;
  reward bigint;
begin
  if uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select mmr into total from raid_private.players where player_id=uid for update;
  select * into run from raid_private.matches where id=p_id and player_id=uid for update;
  if not found then raise exception 'UNKNOWN_RAID'; end if;
  if run.finished_at is not null then
    return jsonb_build_object('mmr',total,'gain',run.gain);
  end if;
  if p_wave is null or p_wave not between 1 and 50000 or p_pudges is null or p_bosses is null then
    raise exception 'INVALID_RESULT';
  end if;
  -- Ordinary wave k has 3+2k Pudges. Every fifth wave replaces them with one boss.
  previous := p_wave-1;
  completed_bosses := previous/5;
  min_kills := previous*(previous+4) - 5*completed_bosses*(completed_bosses+1) - 3*completed_bosses;
  if p_bosses <> completed_bosses or p_pudges < min_kills
     or p_pudges > min_kills + (case when p_wave%5=0 then 0 else 2+2*p_wave end)
     or extract(epoch from now()-run.started_at) < previous*4.8 + greatest(0,p_pudges::bigint-p_wave)*0.5 then
    raise exception 'INVALID_RESULT';
  end if;
  reward := p_pudges::bigint*10 + p_bosses::bigint*50;
  update raid_private.matches set finished_at=now(), wave=p_wave, pudges=p_pudges,
    bosses=p_bosses,gain=reward where id=run.id;
  update raid_private.players set mmr=mmr+reward,best_wave=greatest(best_wave,p_wave)
    where player_id=uid returning mmr into total;
  return jsonb_build_object('mmr',total,'gain',reward);
end;
$$;
revoke execute on function public.raid_top(), public.raid_profile(), public.raid_start(text),
  public.raid_finish(uuid,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.raid_top() to anon,authenticated;
grant execute on function public.raid_profile(),public.raid_start(text),
  public.raid_finish(uuid,integer,integer,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
