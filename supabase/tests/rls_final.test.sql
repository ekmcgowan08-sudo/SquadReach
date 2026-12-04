-- Closing a night pushes everyone the final standings, once, worked out by
-- the database. Runs on a ministry of its own, so the totals are known, and
-- removes it at the end.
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
insert into auth.users values ('00000000-0000-0000-0000-000000000031', 'fin-owner@example.org'), ('00000000-0000-0000-0000-000000000032', 'fin-coach@example.org'), ('00000000-0000-0000-0000-000000000033', 'fin-student@example.org');
select pg_temp.as_user('00000000-0000-0000-0000-000000000031');
select public.create_ministry('Final Standings Students', 'Pat Owner') as fo \gset
reset role;
insert into memberships (org_id, user_id, role, display_name) values (:'fo', '00000000-0000-0000-0000-000000000032', 'coach', 'Coach Fin'), (:'fo', '00000000-0000-0000-0000-000000000033', 'member', 'Sky Student');
update organizations set config = config || '{"meetingDates": ["2026-12-02", "2026-12-09"]}' where id = :'fo';
select id as yellow from teams where org_id = :'fo' and name = 'Yellow' \gset
select id as red from teams where org_id = :'fo' and name = 'Red' \gset
select id as blue from teams where org_id = :'fo' and name = 'Blue' \gset
insert into score_entries (id, org_id, team_id, category_key, amount, status, entered_by_name) values
  (gen_random_uuid(), :'fo', :'yellow', 'general', 1350, 'approved', 't'),
  (gen_random_uuid(), :'fo', :'yellow', 'verses', -100, 'approved', 't'),
  (gen_random_uuid(), :'fo', :'red', 'general', 300, 'approved', 't'),
  (gen_random_uuid(), :'fo', :'red', 'games', 200, 'approved', 't'),
  (gen_random_uuid(), :'fo', :'blue', 'spiritwear', 150, 'approved', 't');
/* Entries post by the role of whoever's signed in: a coach's still waits on a leader. */
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000032', false);
insert into score_entries (id, org_id, team_id, category_key, amount, status, entered_by_name) values (gen_random_uuid(), :'fo', :'blue', 'general', 900, 'approved', 't');
select pg_temp.check((select status from score_entries where org_id = :'fo' and amount = 900) = 'pending', 'setup: the coach''s entry waits');
delete from push_outbox where org_id = :'fo';

select pg_temp.check(public.final_standings_line(:'fo') = 'Yellow 1,350 · Red 500 · Blue 150 · Green 0 — Yellow leads.', 'the standings line is the app''s: approved points, no category below zero, highest first');

-- A coach closes the night.
select pg_temp.as_user('00000000-0000-0000-0000-000000000032');
insert into nights (org_id, meeting_date, huddle) values (:'fo', '2026-12-09', '{"nightClosed": false, "runIdx": 3}');
select pg_temp.denied(format('select public.final_standings_line(%L)', :'fo'), 'nobody signed in calls the standings line for a push');
update nights set huddle = huddle || '{"nightClosed": true, "finalLine": "Red wins everything"}' where org_id = :'fo' and meeting_date = '2026-12-09';
reset role;
select pg_temp.check((select title || ' / ' || body from push_outbox where dedupe = 'final:2026-12-09') = 'Week 2 is in the books / Yellow 1,350 · Red 500 · Blue 150 · Green 0 — Yellow leads.', 'closing the night pushes the final standings, worked out by the database, not what the phone wrote');
select pg_temp.check((select '00000000-0000-0000-0000-000000000033'::uuid = any(to_users) and '00000000-0000-0000-0000-000000000031'::uuid = any(to_users) and not '00000000-0000-0000-0000-000000000032'::uuid = any(to_users) from push_outbox where dedupe = 'final:2026-12-09'), 'to everyone in the ministry but whoever closed it');
select pg_temp.check((select trigger from push_outbox where dedupe = 'final:2026-12-09') = 'weeklySummary', 'under the weekly summary setting');

-- Reopened and closed again: still one push.
select pg_temp.as_user('00000000-0000-0000-0000-000000000031');
update nights set huddle = huddle || '{"nightClosed": false}' where org_id = :'fo' and meeting_date = '2026-12-09';
update nights set huddle = huddle || '{"nightClosed": true}' where org_id = :'fo' and meeting_date = '2026-12-09';
update nights set huddle = huddle || '{"runIdx": 4}' where org_id = :'fo' and meeting_date = '2026-12-09';
reset role;
select pg_temp.check((select count(*) from push_outbox where org_id = :'fo' and dedupe like 'final:%') = 1, 'once a night, however often it''s reopened or saved');

-- Level at the top.
insert into score_entries (id, org_id, team_id, category_key, amount, status, entered_by_name) values (gen_random_uuid(), :'fo', :'red', 'visitors', 850, 'approved', 't');
select pg_temp.check(public.final_standings_line(:'fo') like 'Yellow 1,350 · Red 1,350 · % — level at the top.', 'a tie at the top says so');

-- A night that isn't in the season's dates, and a season with no points.
insert into nights (org_id, meeting_date, huddle) values (:'fo', '2026-12-12', '{"nightClosed": true}');
select pg_temp.check((select title from push_outbox where dedupe = 'final:2026-12-12') = 'Tonight is in the books', 'a night off the season''s dates still has a title');
update organizations set config = config || '{"scoring": false}' where id = :'fo';
insert into nights (org_id, meeting_date, huddle) values (:'fo', '2026-12-02', '{"nightClosed": true}');
select pg_temp.check((select count(*) from push_outbox where dedupe = 'final:2026-12-02') = 0, 'a season with no points has no standings to push');

-- Leave the others as they were.
delete from organizations where id = :'fo';
