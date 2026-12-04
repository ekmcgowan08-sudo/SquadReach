-- When a night is closed, everyone in the ministry gets one push with the
-- final standings — instead of a push at every lead change, which on a busy
-- night would buzz every phone every few minutes. The database works the
-- line out from the approved points itself, so whoever closes the night,
-- nothing typed on a phone goes to everyone. A season with no points has
-- no standings, and no push.

-- The standings as the app reckons them: each squad's approved points by
-- category, a category never below zero, highest total first.
create or replace function public.final_standings_line(p_org uuid)
returns text language sql stable security definer set search_path = public as $$
  with by_cat as (
    select t.id, t.name, t.sort, greatest(0, coalesce(sum(e.amount), 0)) as v
    from public.teams t
    left join public.score_entries e on e.team_id = t.id and e.org_id = p_org and e.status = 'approved'
    where t.org_id = p_org and not t.archived
    group by t.id, t.name, t.sort, e.category_key
  ), tot as (
    select name, sort, sum(v)::bigint as total from by_cat group by id, name, sort
  ), ranked as (
    select name, total, row_number() over (order by total desc, sort) as n from tot
  )
  select case when count(*) = 0 then null else
    string_agg(name || ' ' || to_char(total, 'FM999,999,999,990'), ' · ' order by n)
    || ' — '
    || case when count(*) > 1 and max(total) filter (where n = 1) = max(total) filter (where n = 2) then 'level at the top.'
            else max(name) filter (where n = 1) || ' leads.' end
  end
  from ranked;
$$;
revoke execute on function public.final_standings_line(uuid) from public, anon, authenticated;

create or replace function public.push_on_close() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_cfg jsonb;
  v_week int;
  v_line text;
begin
  if not coalesce((new.huddle->>'nightClosed')::boolean, false) then return new; end if;
  if tg_op = 'UPDATE' and coalesce((old.huddle->>'nightClosed')::boolean, false) then return new; end if;
  select config into v_cfg from public.organizations where id = new.org_id;
  if coalesce(v_cfg->>'scoring', 'true') = 'false' then return new; end if;
  v_line := public.final_standings_line(new.org_id);
  if v_line is null then return new; end if;
  select i::int into v_week from jsonb_array_elements_text(case when jsonb_typeof(v_cfg->'meetingDates') = 'array' then v_cfg->'meetingDates' else '[]'::jsonb end) with ordinality as x(day, i)
    where x.day = new.meeting_date::text limit 1;
  /* Once a night: closing it again after a reopen doesn't push again. */
  perform public.push_enqueue(new.org_id, public.push_users(new.org_id, enum_range(null::public.membership_role)), 'weeklySummary',
    coalesce('Week ' || v_week || ' is in the books', 'Tonight is in the books'), v_line, '/dashboard', 'final:' || new.meeting_date);
  return new;
end $$;
drop trigger if exists push_on_close on public.nights;
create trigger push_on_close after insert or update of huddle on public.nights for each row execute function public.push_on_close();
