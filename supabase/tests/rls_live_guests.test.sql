-- Visitors in ministry time: a leader turns on the night's code; a visitor
-- with no account reads the room and answers the open activity through it,
-- and nothing else. Runs after rls.test.sql, on the same ministry.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.as_visitor() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  execute 'set role anon';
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
insert into live_rooms (org_id, meeting_date, state) values (:'org', current_date, '{"night":"tonight","open":"a1","endsAt":null,"view":"activity"}')
  on conflict (org_id, meeting_date) do update set state = excluded.state;
select set_config('t.org', :'org', false);

-- ── turning it on ──────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select pg_temp.denied(format('select live_guest_open(%L, current_date)', :'org'), 'a coach can''t let visitors in');
reset role;
select pg_temp.as_visitor();
select pg_temp.denied(format('select live_guest_open(%L, current_date)', :'org'), 'nor can someone signed in as nobody');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select live_guest_open(:'org', current_date) as code \gset
select pg_temp.check(:'code' ~ '^GRACE [0-9]{4}$', 'a leader turns on a code: the ministry''s first word and four digits');
select live_guest_open(:'org', current_date) as code2 \gset
reset role;
select pg_temp.check((select count(*) from live_guest_codes where org_id = :'org') = 1, 'a new code retires the night''s old one');

-- ── a visitor ──────────────────────────────────────────────────────────
select pg_temp.as_visitor();
select pg_temp.check(:'code' = :'code2' or live_guest_room(:'code') is null, 'the retired code reads nothing');
select pg_temp.check((live_guest_room(lower(replace(:'code2', ' ', ''))))->'room'->>'open' = 'a1', 'typed any way, the code reads the room');
select pg_temp.denied('select count(*) from live_guest_codes', 'but the codes themselves can''t be listed');
select live_guest_answer(:'code2', '11111111-1111-1111-1111-111111111111', '  Sam <b> 99 @sam.gg ', 'a1', 0::smallint, '{"choice": 2}');
reset role;
select pg_temp.check((select name from live_guest_answers where guest_id = '11111111-1111-1111-1111-111111111111') = 'Sam b samgg', 'the name keeps letters and spaces — no tags, numbers or handles — cut to 12');
select pg_temp.as_visitor();
select pg_temp.denied(format($$select live_guest_answer(%L, '11111111-1111-1111-1111-111111111111', 'Sam', 'a2', null, '{"choice": 1}')$$, :'code2'), 'only the activity that''s open takes an answer');
select pg_temp.denied($$select live_guest_answer('GRACE0000', '11111111-1111-1111-1111-111111111111', 'Sam', 'a1', null, '{"choice": 1}')$$, 'a made-up code answers nothing');
select pg_temp.denied(format($$select live_guest_answer(%L, '22222222-2222-2222-2222-222222222222', '<<123>>', 'a1', null, '{"choice": 1}')$$, :'code2'), 'a name with no letters is turned away');
select pg_temp.denied('select count(*) from live_guest_answers', 'a visitor reads nobody''s answers');
select pg_temp.denied(format($$insert into live_guest_answers (org_id, meeting_date, activity_id, guest_id, name, answer) values (%L, current_date, 'a1', gen_random_uuid(), 'X', '{}')$$, :'org'), 'or writes one but through the code');
select live_guest_answer(:'code2', '11111111-1111-1111-1111-111111111111', 'Sam', 'a1', null, '{"choice": 3}');
reset role;
select pg_temp.check((select name from live_guest_answers where guest_id = '11111111-1111-1111-1111-111111111111') = 'Sam', 'answering again can fix the name');
select pg_temp.check((select count(*) from live_guest_answers where org_id = :'org') = 1 and (select answer->>'choice' from live_guest_answers where org_id = :'org') = '3', 'one answer a visitor per activity, which they can change while it''s open');

-- ── leaders ────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select pg_temp.check((select count(*) from live_guest_answers) = 0, 'a student doesn''t read visitors'' answers');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select pg_temp.check((select count(*) from live_guest_answers where org_id = current_setting('t.org')::uuid) = 1, 'a leader reads them to tally the room');
delete from live_guest_answers where org_id = current_setting('t.org')::uuid and guest_id = '11111111-1111-1111-1111-111111111111';
select pg_temp.check((select count(*) from live_guest_answers where org_id = current_setting('t.org')::uuid) = 0, 'and can take a visitor''s off the night');
reset role;

-- Closed, the activity takes nothing; stopped, the code reads nothing.
update live_rooms set state = state || '{"open": null}' where org_id = :'org' and meeting_date = current_date;
select pg_temp.as_visitor();
select pg_temp.denied(format($$select live_guest_answer(%L, '11111111-1111-1111-1111-111111111111', 'Sam', 'a1', null, '{"choice": 1}')$$, :'code2'), 'once it closes, no more answers');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select pg_temp.denied(format('select live_guest_close(%L, current_date)', :'org'), 'a student can''t stop it');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select live_guest_close(:'org', current_date);
reset role;
select pg_temp.as_visitor();
select pg_temp.check(live_guest_room(:'code2') is null, 'a leader stops the code, and it reads nothing');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select live_guest_open(:'org', current_date) as code3 \gset
reset role;
update live_guest_codes set expires_at = now() - interval '1 minute' where org_id = :'org';
select pg_temp.as_visitor();
select pg_temp.check(live_guest_room(:'code3') is null, 'and one from an evening that''s over reads nothing either');
reset role;
delete from live_guest_codes where org_id = :'org';
delete from live_rooms where org_id = :'org' and meeting_date = current_date;
