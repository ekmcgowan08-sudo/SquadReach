-- Visitors without the app can play along in ministry time. A leader turns
-- on a code for the night ("GRACE 4821"); the room screen shows it; a
-- visitor types it with a first name on /v and answers like anyone else.
-- They have no account, so everything they do goes through the functions
-- below: they can read what the room screen shows anyway, and answer the
-- activity that's open, under a first name — nothing else. A code lasts
-- one evening, or until a leader stops it, and a leader can take any
-- visitor's answers off the night.

create table public.live_guest_codes (
  code text primary key check (code ~ '^[A-Z]{1,8}[0-9]{4}$'),
  org_id uuid not null references public.organizations(id) on delete cascade,
  meeting_date date not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '12 hours'
);
create index on public.live_guest_codes (org_id, meeting_date);
-- No policies: reached only through the functions below.
alter table public.live_guest_codes enable row level security;

create table public.live_guest_answers (
  org_id uuid not null references public.organizations(id) on delete cascade,
  meeting_date date not null,
  activity_id text not null check (length(activity_id) between 1 and 60),
  -- A random id the visitor's browser keeps for the night; not an account.
  guest_id uuid not null,
  name text not null check (length(name) between 1 and 12),
  side smallint check (side in (0, 1)),
  answer jsonb not null check (pg_column_size(answer) < 2000),
  answered_at timestamptz not null default now(),
  primary key (org_id, meeting_date, activity_id, guest_id)
);
alter table public.live_guest_answers enable row level security;
-- Leaders tally the room, so they read visitors' answers, and can take a
-- visitor's off the night or clear the night to run it again.
create policy live_guest_answers_read on public.live_guest_answers for select
  using (public.has_role(org_id, array['leader','owner']::public.membership_role[]));
create policy live_guest_answers_clear on public.live_guest_answers for delete
  using (public.has_role(org_id, array['leader','owner']::public.membership_role[]));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.live_guest_answers;
  end if;
end $$;

-- A typed code as the database keeps it: letters and digits, upper case.
create or replace function public.live_guest_norm(p_code text)
returns text language sql immutable set search_path = public as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- Turn on a code for the night: the ministry's first word and four digits.
-- A new code retires the night's old one.
create or replace function public.live_guest_open(p_org uuid, p_date date)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_word text;
  v_code text;
begin
  if not public.has_role(p_org, array['leader','owner']::public.membership_role[]) then
    raise exception 'Only a leader lets visitors in.' using errcode = '42501';
  end if;
  delete from public.live_guest_codes where (org_id = p_org and meeting_date = p_date) or expires_at < now();
  select upper(left(regexp_replace(split_part(trim(coalesce(nullif(o.config->>'ministryName', ''), o.name)), ' ', 1), '[^A-Za-z]', '', 'g'), 8))
    into v_word from public.organizations o where o.id = p_org;
  if coalesce(v_word, '') = '' then v_word := 'ROOM'; end if;
  for i in 1..30 loop
    v_code := v_word || lpad(floor(random() * 10000)::int::text, 4, '0');
    insert into public.live_guest_codes (code, org_id, meeting_date) values (v_code, p_org, p_date) on conflict do nothing;
    if found then return v_word || ' ' || right(v_code, 4); end if;
  end loop;
  raise exception 'Couldn’t make a code — try again.';
end $$;
revoke execute on function public.live_guest_open(uuid, date) from public;
grant execute on function public.live_guest_open(uuid, date) to authenticated;

create or replace function public.live_guest_close(p_org uuid, p_date date)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.has_role(p_org, array['leader','owner']::public.membership_role[]) then
    raise exception 'Only a leader stops letting visitors in.' using errcode = '42501';
  end if;
  delete from public.live_guest_codes where org_id = p_org and meeting_date = p_date;
end $$;
revoke execute on function public.live_guest_close(uuid, date) from public;
grant execute on function public.live_guest_close(uuid, date) to authenticated;

-- What a visitor's phone reads, about once a second: the room snapshot —
-- what the room screen shows anyway — and the ministry's name, or null
-- once the code is stopped or the evening is over.
create or replace function public.live_guest_room(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'night', c.meeting_date,
    'ministry', coalesce(nullif(o.config->>'ministryName', ''), o.name),
    'room', r.state
  )
  from public.live_guest_codes c
  join public.organizations o on o.id = c.org_id
  left join public.live_rooms r on r.org_id = c.org_id and r.meeting_date = c.meeting_date
  where c.code = public.live_guest_norm(p_code) and c.expires_at > now()
$$;
revoke execute on function public.live_guest_room(text) from public;
grant execute on function public.live_guest_room(text) to anon, authenticated;

-- A visitor's answer to the activity that's open. The name keeps letters,
-- spaces, apostrophes and hyphens — no links, handles or numbers — and a
-- night takes up to 300 visitors.
create or replace function public.live_guest_answer(p_code text, p_guest uuid, p_name text, p_activity text, p_side smallint, p_answer jsonb)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  c public.live_guest_codes;
  v_name text;
begin
  select * into c from public.live_guest_codes where code = public.live_guest_norm(p_code) and expires_at > now();
  if c.code is null then raise exception 'That code isn’t open tonight.' using errcode = '42501'; end if;
  if p_guest is null then raise exception 'No visitor id.'; end if;
  if not public.live_open(c.org_id, c.meeting_date, p_activity) then raise exception 'That one isn’t open right now.'; end if;
  v_name := btrim(left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>/\\:@.#&=?_+*$%^~`|{}\[\]()0-9"!;,]', '', 'g'), '\s+', ' ', 'g')), 12));
  if v_name = '' then raise exception 'A first name, please.'; end if;
  if p_answer is null or pg_column_size(p_answer) >= 2000 then raise exception 'That answer is too long.'; end if;
  if (select count(distinct guest_id) from public.live_guest_answers where org_id = c.org_id and meeting_date = c.meeting_date and guest_id <> p_guest) >= 300 then
    raise exception 'The room is full of visitors tonight.';
  end if;
  insert into public.live_guest_answers (org_id, meeting_date, activity_id, guest_id, name, side, answer)
    values (c.org_id, c.meeting_date, p_activity, p_guest, v_name, case when p_side in (0, 1) then p_side end, p_answer)
    on conflict (org_id, meeting_date, activity_id, guest_id)
    do update set name = excluded.name, side = excluded.side, answer = excluded.answer, answered_at = now();
end $$;
revoke execute on function public.live_guest_answer(text, uuid, text, text, smallint, jsonb) from public;
grant execute on function public.live_guest_answer(text, uuid, text, text, smallint, jsonb) to anon, authenticated;
