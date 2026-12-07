-- A privacy-minimal global scoreboard based on cross stitches in cloud-synced schemes.
-- The function returns only display names, scores, rank, and progress update time.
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
