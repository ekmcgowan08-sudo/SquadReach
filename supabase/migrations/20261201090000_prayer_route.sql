-- New prayer requests can go straight to one leader — a prayer lead —
-- instead of waiting for someone to take them. That leader reads every
-- request that comes in, so only an owner chooses who, and the audit log
-- keeps each change. A request nobody has taken is pushed to the leaders
-- again once a day while it waits.
alter table public.organizations
  add column if not exists prayer_route uuid references public.memberships(id) on delete set null,
  add column if not exists prayer_route_name text;
alter table public.prayer_requests add column if not exists reminded_at timestamptz;

-- Leaders edit the organization row for everything else; this column only
-- changes for an owner, only to a leader here, and its name is the
-- membership's own.
create or replace function public.prayer_route_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  if new.prayer_route is not distinct from old.prayer_route then
    new.prayer_route_name := old.prayer_route_name;
    return new;
  end if;
  /* The prayer lead's membership was removed: the foreign key clears it. */
  if new.prayer_route is null and not exists (select 1 from public.memberships where id = old.prayer_route) then
    new.prayer_route_name := null;
    insert into public.activity_log (org_id, actor, line)
      values (new.id, public.my_membership(new.id), 'New prayer requests wait for a leader to take them — ' || coalesce(old.prayer_route_name, 'the prayer lead') || ' is no longer here');
    return new;
  end if;
  if not public.has_role(new.id, array['owner']::public.membership_role[]) then
    raise exception 'only an owner chooses who gets every prayer request';
  end if;
  if new.prayer_route is not null then
    select display_name into v_name from public.memberships
      where id = new.prayer_route and org_id = new.id and role in ('leader', 'owner');
    if v_name is null then raise exception 'prayer requests can only go to a leader here'; end if;
  end if;
  new.prayer_route_name := v_name;
  insert into public.activity_log (org_id, actor, line)
    values (new.id, public.my_membership(new.id), case when v_name is null then 'New prayer requests wait for a leader to take them' else 'New prayer requests go straight to ' || v_name end);
  return new;
end $$;
drop trigger if exists prayer_route_guard on public.organizations;
create trigger prayer_route_guard before update on public.organizations for each row execute function public.prayer_route_guard();

-- Who a new request is with is the ministry's choice, never the sender's:
-- whatever came in the insert is replaced. A prayer lead who is no longer a
-- leader gets nothing, and the request waits to be taken.
create or replace function public.prayer_route_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_to uuid;
  v_name text;
begin
  select o.prayer_route into v_to from public.organizations o where o.id = new.org_id;
  select m.display_name into v_name from public.memberships m
    where m.id = v_to and m.org_id = new.org_id and m.role in ('leader', 'owner');
  new.assigned_to := case when v_name is null then null else v_to end;
  new.assigned_name := v_name;
  new.reminded_at := null;
  return new;
end $$;
drop trigger if exists prayer_route_new on public.prayer_requests;
create trigger prayer_route_new before insert on public.prayer_requests for each row execute function public.prayer_route_new();

-- A request that went straight to its leader is pushed to them alone.
create or replace function public.push_on_prayer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'queued' then return new; end if;
  if new.assigned_to is not null then
    perform public.push_enqueue(new.org_id, (select coalesce(array_agg(user_id), '{}') from public.memberships where id = new.assigned_to), 'prayer',
      'A prayer request for you', 'It comes straight to you — only you read it.', '/dashboard/follow-ups', 'prayer:' || new.id);
  else
    perform public.push_enqueue(new.org_id, public.push_users(new.org_id, array['leader','owner']::public.membership_role[]), 'prayer',
      'New prayer request', 'Take it to read it — nothing is public until it’s posted.', '/dashboard/follow-ups', 'prayer:' || new.id);
  end if;
  return new;
end $$;

-- Run by the schedule's clock: every request still waiting for a leader a
-- day after it came in is pushed to the leaders again, at most once a day.
create or replace function public.prayer_waiting_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_days int;
  n int := 0;
begin
  for r in
    select id, org_id, created_at from public.prayer_requests
    where status = 'queued' and assigned_to is null
      and created_at < now() - interval '24 hours'
      and (reminded_at is null or reminded_at < now() - interval '23 hours')
    for update skip locked
  loop
    v_days := greatest(1, floor(extract(epoch from now() - r.created_at) / 86400)::int);
    perform public.push_enqueue(r.org_id, public.push_users(r.org_id, array['leader','owner']::public.membership_role[]), 'prayer',
      'A prayer request is still waiting',
      'Nobody has taken it for ' || case when v_days = 1 then 'a day' else v_days || ' days' end || '. Take it to read it — then only you do.',
      '/dashboard/follow-ups', 'prayer-wait:' || r.id || ':' || to_char(now(), 'YYYY-MM-DD'));
    update public.prayer_requests set reminded_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.prayer_waiting_reminders() from public, anon, authenticated;
