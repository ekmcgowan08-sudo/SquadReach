-- New prayer requests can go straight to a prayer lead an owner chooses, and
-- one nobody has taken is pushed to the leaders again once a day. Runs after
-- rls_prayer.test.sql, on the same ministry, and leaves it with no prayer lead.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.check(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FAILED: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;
create or replace function pg_temp.denied(stmt text, msg text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAILED: %', msg;
exception when others then
  if sqlerrm like 'FAILED%' then raise; end if;
  raise notice 'ok - %', msg;
end $$;
set client_min_messages = notice;

reset role;
select id as org from organizations where name = 'Grace Community Students' \gset
insert into auth.users values ('00000000-0000-0000-0000-000000000023', 'pat@example.org'), ('00000000-0000-0000-0000-000000000024', 'quinn@example.org');
insert into memberships (org_id, user_id, role, display_name) values (:'org', '00000000-0000-0000-0000-000000000023', 'leader', 'Pat Prayer'), (:'org', '00000000-0000-0000-0000-000000000024', 'leader', 'Quinn Leader');
select id as m_pat from memberships where user_id = '00000000-0000-0000-0000-000000000023' \gset
select id as m_quinn from memberships where user_id = '00000000-0000-0000-0000-000000000024' \gset
select id as m_coach from memberships where org_id = :'org' and user_id = '00000000-0000-0000-0000-000000000002' order by created_at limit 1 \gset
delete from push_outbox;

-- ── choosing the prayer lead ───────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-000000000024');
select pg_temp.denied(format('update organizations set prayer_route = %L where id = %L', :'m_quinn', :'org'), 'a leader can''t make themselves the one who reads every request');
reset role;
select pg_temp.check((select prayer_route from organizations where id = :'org') is null, 'so nothing changed');

select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select pg_temp.denied(format('update organizations set prayer_route = %L where id = %L', :'m_coach', :'org'), 'it only goes to a leader');
update organizations set prayer_route = :'m_pat', prayer_route_name = 'Somebody else' where id = :'org';
reset role;
select pg_temp.check((select prayer_route_name from organizations where id = :'org') = 'Pat Prayer', 'an owner makes a leader the prayer lead, under their own name');
select pg_temp.check((select count(*) from activity_log where org_id = :'org' and line = 'New prayer requests go straight to Pat Prayer') = 1, 'and the audit log keeps it');

-- A leader saving the ministry's settings leaves it as it is.
select pg_temp.as_user('00000000-0000-0000-0000-000000000024');
update organizations set config = config, prayer_route_name = 'Quinn Leader' where id = :'org';
reset role;
select pg_temp.check((select prayer_route = :'m_pat' and prayer_route_name = 'Pat Prayer' from organizations where id = :'org'), 'a settings save doesn''t touch it, or rename it');

-- ── a new request goes straight to them ────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
insert into prayer_requests (org_id, author, who, body, assigned_to, assigned_name)
  values (:'org', public.my_membership(:'org'), 'Ellison Reid', 'Pray for my exams next week please.', :'m_quinn', 'Quinn Leader') returning id as req \gset
reset role;
select pg_temp.check((select assigned_to = :'m_pat' and assigned_name = 'Pat Prayer' from prayer_requests where id = :'req'), 'it goes to the prayer lead, whatever the sender put in');
select pg_temp.check((select title from push_outbox where dedupe = 'prayer:' || :'req') = 'A prayer request for you', 'the push says it''s theirs');
select pg_temp.check((select to_users = array['00000000-0000-0000-0000-000000000023']::uuid[] from push_outbox where dedupe = 'prayer:' || :'req'), 'and goes to them alone');

select set_config('t.org', :'org', false);
select pg_temp.as_user('00000000-0000-0000-0000-000000000023');
select pg_temp.check((select mine and body = 'Pray for my exams next week please.' from public.prayer_bodies(current_setting('t.org')::uuid) where id = :'req'), 'the prayer lead reads it, as theirs to decide');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000024');
select pg_temp.check((select count(*) from public.prayer_bodies(current_setting('t.org')::uuid) where id = :'req') = 0, 'another leader doesn''t');
reset role;

-- A prayer lead who stops being a leader gets nothing new.
update memberships set role = 'coach' where id = :'m_pat';
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
insert into prayer_requests (org_id, author, who, body) values (:'org', public.my_membership(:'org'), 'Ellison Reid', 'Pray for my friend Jordan, he is sick.') returning id as req2 \gset
reset role;
select pg_temp.check((select assigned_to is null from prayer_requests where id = :'req2'), 'a prayer lead who is no longer a leader gets nothing; it waits to be taken');
select pg_temp.check((select title from push_outbox where dedupe = 'prayer:' || :'req2') = 'New prayer request', 'and every leader is told');
update memberships set role = 'leader' where id = :'m_pat';

-- ── waiting a day ──────────────────────────────────────────────────────
update prayer_requests set created_at = now() - interval '50 hours' where id = :'req2';
update prayer_requests set created_at = now() - interval '50 hours' where id = :'req';
select public.prayer_waiting_reminders();
select pg_temp.check((select reminded_at is not null from prayer_requests where id = :'req2'), 'a request nobody has taken in a day is pushed again');
select pg_temp.check((select title || ' / ' || body from push_outbox where dedupe like 'prayer-wait:' || :'req2' || ':%') = 'A prayer request is still waiting / Nobody has taken it for 2 days. Take it to read it — then only you do.', 'saying how long it has waited, and nothing it says');
select pg_temp.check((select bool_and(m.role in ('leader', 'owner')) from push_outbox o, unnest(o.to_users) u, memberships m where o.dedupe like 'prayer-wait:' || :'req2' || ':%' and m.org_id = :'org' and m.user_id = u), 'to the leaders');
select pg_temp.check((select reminded_at is null from prayer_requests where id = :'req'), 'one with its leader isn''t');
select public.prayer_waiting_reminders();
select pg_temp.check((select count(*) from push_outbox where dedupe like 'prayer-wait:' || :'req2' || ':%') = 1, 'and it''s once a day, however often the clock runs');

select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select pg_temp.denied('select public.prayer_waiting_reminders()', 'nobody signed in runs the reminders');
reset role;

-- ── the prayer lead leaves ─────────────────────────────────────────────
-- Removed as a leader who isn't an owner would be (signed in as one; the
-- row goes as the People screen's remove does).
select pg_temp.as_user('00000000-0000-0000-0000-000000000024');
reset role;
delete from memberships where id = :'m_pat';
select pg_temp.check((select prayer_route is null and prayer_route_name is null from organizations where id = :'org'), 'removing the prayer lead clears it, whoever removes them');
select pg_temp.check((select count(*) from activity_log where org_id = :'org' and line like 'New prayer requests wait for a leader to take them — Pat Prayer is no longer here') = 1, 'and the log says why');

-- Leave the ministry's people as the later tests expect them.
delete from prayer_requests where id in (:'req', :'req2');
delete from memberships where user_id in ('00000000-0000-0000-0000-000000000023', '00000000-0000-0000-0000-000000000024');
