-- Core account-progress schema. Apply ordered files in supabase/migrations for additional cloud features.
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;
grant select, insert, update on public.user_progress to authenticated;

drop policy if exists "Users can read own progress" on public.user_progress;
create policy "Users can read own progress"
  on public.user_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own progress" on public.user_progress;
create policy "Users can insert own progress"
  on public.user_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own progress" on public.user_progress;
create policy "Users can update own progress"
  on public.user_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Privacy-minimal global scoreboard: only display name and aggregate cross count are returned.
create or replace function public.get_tournament_leaderboard(limit_rows integer default 100)
returns table (
  place bigint,
  display_name text,
  stitched_crosses bigint,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  with accounts as (
    select
      up.user_id,
      left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), 'Участница'), 40) as display_name,
      up.updated_at,
      coalesce((
        select sum(counted.cross_count)
        from jsonb_array_elements(
          case
            when jsonb_typeof(up.data -> 'hobbyleague:schemes') = 'array'
              then up.data -> 'hobbyleague:schemes'
            else '[]'::jsonb
          end
        ) as schemes(value)
        cross join lateral (
          select
            case
              when (schemes.value ->> 'width') ~ '^[1-9][0-9]{0,5}$'
               and (schemes.value ->> 'height') ~ '^[1-9][0-9]{0,5}$'
                then least((schemes.value ->> 'width')::bigint * (schemes.value ->> 'height')::bigint, 1000000)
              else 0
            end as cell_count,
            case
              when coalesce(schemes.value ->> 'stitched', '') ~ '^[A-Za-z0-9+/]*={0,2}$'
               and length(coalesce(schemes.value ->> 'stitched', '')) % 4 = 0
                then decode(coalesce(schemes.value ->> 'stitched', ''), 'base64')
              else decode('', 'base64')
            end as bitset
        ) as decoded
        cross join lateral (
          select count(*)::bigint as cross_count
          from generate_series(
            0::bigint,
            least(decoded.cell_count, octet_length(decoded.bitset)::bigint * 8) - 1
          ) as bits(idx)
          where (get_byte(decoded.bitset, (bits.idx / 8)::integer) & (1 << (bits.idx % 8)::integer)) <> 0
        ) as counted
      ), 0)::bigint as stitched_crosses
    from public.user_progress as up
    join auth.users as u on u.id = up.user_id
  ),
  ranked as (
    select
      row_number() over (order by accounts.stitched_crosses desc, accounts.updated_at asc) as place,
      accounts.display_name,
      accounts.stitched_crosses,
      accounts.updated_at
    from accounts
    where accounts.stitched_crosses > 0
  )
  select ranked.place, ranked.display_name, ranked.stitched_crosses, ranked.updated_at
  from ranked
  order by ranked.place
  limit greatest(1, least(coalesce(limit_rows, 100), 100));
$function$;

revoke all on function public.get_tournament_leaderboard(integer) from public;
grant execute on function public.get_tournament_leaderboard(integer) to authenticated;

-- Shared tournament ownership, league directory/membership, and protected role management.

create table if not exists public.community_tournaments (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  event jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.community_tournaments enable row level security;
grant select, insert, update, delete on public.community_tournaments to authenticated;
drop policy if exists "Participants can read published tournaments" on public.community_tournaments;
create policy "Participants can read published tournaments"
  on public.community_tournaments for select to authenticated
  using (
    coalesce(event ->> 'status', 'active') <> 'draft'
    or owner_id = (select auth.uid())
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
drop policy if exists "Organizers can create own tournaments" on public.community_tournaments;
create policy "Organizers can create own tournaments"
  on public.community_tournaments for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'organizer')
  );
drop policy if exists "Organizers can update own tournaments" on public.community_tournaments;
create policy "Organizers can update own tournaments"
  on public.community_tournaments for update to authenticated
  using (
    (owner_id = (select auth.uid()) and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'organizer'))
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    (owner_id = (select auth.uid()) and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'organizer'))
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
drop policy if exists "Organizers can delete own tournaments" on public.community_tournaments;
create policy "Organizers can delete own tournaments"
  on public.community_tournaments for delete to authenticated
  using (
    (owner_id = (select auth.uid()) and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'organizer'))
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create table if not exists public.community_leagues (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  level text not null check (char_length(btrim(level)) between 1 and 40),
  motto text not null default '' check (char_length(motto) <= 160),
  announcement text not null default '' check (char_length(announcement) <= 2000),
  accepts_new_members boolean not null default false,
  join_conditions text not null default '' check (char_length(join_conditions) <= 1200),
  bonus_description text not null default '' check (char_length(bonus_description) <= 800),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_league_members (
  league_id uuid not null references public.community_leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null check (status in ('pending', 'active', 'rejected')),
  created_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

alter table public.community_leagues enable row level security;
alter table public.community_league_members enable row level security;
grant select on public.community_leagues to authenticated;
grant select on public.community_league_members to authenticated;
drop policy if exists "Authenticated users can read leagues" on public.community_leagues;
create policy "Authenticated users can read leagues"
  on public.community_leagues for select to authenticated using (true);
drop policy if exists "Users can read own league memberships and league-owner requests" on public.community_league_members;
create policy "Users can read own league memberships and league-owner requests"
  on public.community_league_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.community_leagues as league
      where league.id = league_id
        and (league.owner_id = (select auth.uid()) or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    )
  );

create or replace function public.set_community_account_role(target_email text, target_role text)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_user_id uuid;
  current_role text;
begin
  if coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') <> 'admin' then
    raise exception 'Only an administrator can assign organizer roles' using errcode = '42501';
  end if;
  if target_role is null or target_role not in ('organizer', 'member') then
    raise exception 'Role must be organizer or member' using errcode = '22023';
  end if;
  select id, raw_app_meta_data ->> 'role' into target_user_id, current_role
    from auth.users
    where lower(email) = lower(btrim(target_email))
      and email_confirmed_at is not null;
  if target_user_id is null then
    raise exception 'No confirmed account found for that email' using errcode = 'P0002';
  end if;
  if current_role = 'admin' or target_user_id = auth.uid() then
    raise exception 'Administrator role cannot be changed through organizer management' using errcode = '42501';
  end if;
  update auth.users
    set raw_app_meta_data = jsonb_set(coalesce(raw_app_meta_data, '{}'::jsonb), '{role}', to_jsonb(target_role), true)
    where id = target_user_id;
  return target_role;
end;
$function$;
revoke all on function public.set_community_account_role(text, text) from public;
grant execute on function public.set_community_account_role(text, text) to authenticated;

create or replace function public.get_community_leagues()
returns table (
  id uuid,
  name text,
  level text,
  owner_id uuid,
  owner_name text,
  motto text,
  announcement text,
  accepts_new_members boolean,
  join_conditions text,
  bonus_description text,
  participant_count bigint,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    league.id,
    league.name,
    league.level,
    league.owner_id,
    left(coalesce(nullif(btrim(owner.raw_user_meta_data ->> 'full_name'), ''), 'Участница'), 40),
    league.motto,
    league.announcement,
    league.accepts_new_members,
    league.join_conditions,
    league.bonus_description,
    count(members.user_id) filter (where members.status = 'active')::bigint,
    league.created_at,
    league.updated_at
  from public.community_leagues as league
  join auth.users as owner on owner.id = league.owner_id
  left join public.community_league_members as members on members.league_id = league.id
  where auth.uid() is not null
  group by league.id, owner.id
  order by league.level, league.name;
$function$;
revoke all on function public.get_community_leagues() from public;
grant execute on function public.get_community_leagues() to authenticated;

create or replace function public.save_community_league(
  p_id uuid,
  p_name text,
  p_level text,
  p_motto text,
  p_announcement text,
  p_accepts_new_members boolean,
  p_join_conditions text,
  p_bonus_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  saved_id uuid;
  current_owner uuid;
  is_admin boolean := coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin';
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_id is null then
    if not is_admin then
      raise exception 'Only an administrator can create a league' using errcode = '42501';
    end if;
    insert into public.community_leagues (owner_id, name, level, motto, announcement, accepts_new_members, join_conditions, bonus_description)
    values (auth.uid(), btrim(p_name), btrim(p_level), coalesce(p_motto, ''), coalesce(p_announcement, ''), coalesce(p_accepts_new_members, false), coalesce(p_join_conditions, ''), coalesce(p_bonus_description, ''))
    returning id into saved_id;
    return saved_id;
  end if;
  select owner_id into current_owner from public.community_leagues where id = p_id for update;
  if current_owner is null then
    raise exception 'League not found' using errcode = 'P0002';
  end if;
  if not is_admin and current_owner <> auth.uid() then
    raise exception 'Only the league owner or administrator can edit it' using errcode = '42501';
  end if;
  update public.community_leagues
    set name = btrim(p_name), level = btrim(p_level), motto = coalesce(p_motto, ''), announcement = coalesce(p_announcement, ''),
        accepts_new_members = coalesce(p_accepts_new_members, false), join_conditions = coalesce(p_join_conditions, ''),
        bonus_description = coalesce(p_bonus_description, ''), updated_at = now()
    where id = p_id
    returning id into saved_id;
  return saved_id;
end;
$function$;
revoke all on function public.save_community_league(uuid, text, text, text, text, boolean, text, text) from public;
grant execute on function public.save_community_league(uuid, text, text, text, text, boolean, text, text) to authenticated;

create or replace function public.request_to_join_community_league(p_league_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  is_open boolean;
  current_status text;
  league_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select accepts_new_members, owner_id into is_open, league_owner from public.community_leagues where id = p_league_id;
  if is_open is null then
    raise exception 'League not found' using errcode = 'P0002';
  end if;
  if league_owner = auth.uid() then
    raise exception 'The league owner cannot apply to their own league' using errcode = '42501';
  end if;
  if not is_open then
    raise exception 'This league is not accepting new members' using errcode = 'P0001';
  end if;
  insert into public.community_league_members (league_id, user_id, status)
  values (p_league_id, auth.uid(), 'pending')
  on conflict (league_id, user_id) do update set status = 'pending', created_at = now()
  where public.community_league_members.status = 'rejected';
  select status into current_status from public.community_league_members where league_id = p_league_id and user_id = auth.uid();
  return current_status;
end;
$function$;
revoke all on function public.request_to_join_community_league(uuid) from public;
grant execute on function public.request_to_join_community_league(uuid) to authenticated;

create or replace function public.review_community_league_request(p_league_id uuid, p_user_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_owner uuid;
begin
  select owner_id into current_owner from public.community_leagues where id = p_league_id;
  if current_owner is null then
    raise exception 'League not found' using errcode = 'P0002';
  end if;
  if auth.uid() is null or (current_owner <> auth.uid() and coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') <> 'admin') then
    raise exception 'Only the league owner or administrator can review requests' using errcode = '42501';
  end if;
  update public.community_league_members
    set status = case when p_approved then 'active' else 'rejected' end
    where league_id = p_league_id and user_id = p_user_id and status = 'pending';
end;
$function$;
revoke all on function public.review_community_league_request(uuid, uuid, boolean) from public;
grant execute on function public.review_community_league_request(uuid, uuid, boolean) to authenticated;

create or replace function public.get_community_league_requests(p_league_id uuid)
returns table (user_id uuid, display_name text, requested_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  current_owner uuid;
begin
  select owner_id into current_owner from public.community_leagues where id = p_league_id;
  if current_owner is null then
    raise exception 'League not found' using errcode = 'P0002';
  end if;
  if auth.uid() is null or (current_owner <> auth.uid() and coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') <> 'admin') then
    raise exception 'Only the league owner or administrator can view requests' using errcode = '42501';
  end if;
  return query
    select members.user_id,
      left(coalesce(nullif(btrim(users.raw_user_meta_data ->> 'full_name'), ''), 'Участница'), 40),
      members.created_at
    from public.community_league_members as members
    join auth.users as users on users.id = members.user_id
    where members.league_id = p_league_id and members.status = 'pending'
    order by members.created_at;
end;
$function$;
revoke all on function public.get_community_league_requests(uuid) from public;
grant execute on function public.get_community_league_requests(uuid) to authenticated;
