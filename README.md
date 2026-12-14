# SquadRise

Run a student ministry’s season like a league. Squads, live points, check-in,
the volunteer huddle, prayer and follow-up, Bible memory, events, chat and a
projector board, all from one phone.

This is a Next.js app built from the SquadRise design handoff (Nocturne
theme). It runs in two modes:

- **Demo mode** needs no setup. It boots on the seeded “Grace Community
  Students” ministry and keeps everything on this device. The avatar menu
  lets you switch roles, so you can see every screen as a student, captain,
  coach, scorekeeper, leader, owner, parent or congregation member.
- **Supabase mode** turns on when both Supabase environment variables are set.
  You get real sign-in, a real ministry, row-level security and live updates
  across phones.

## Quick start (demo)

```bash
npm install
npm run dev
```

Open http://localhost:3000. On a desktop browser, use the device toolbar at
phone width (the app is laid out for a 390–430px column).

The demo ministry is always the week before its next Wednesday night (week 9
of 9): its dates move forward by whole weeks from the night the seed was
written for (`lib/data/demo-week.ts`), so it never goes stale. Come back a
week later and your demo moves to the new night, which starts fresh.

Things worth trying first:

| Where | What it shows |
| --- | --- |
| `/dashboard` | Home: tonight’s card, standings, races, notices |
| Centre **Score** tab | The score pad. Coaches’ entries wait for approval; scorekeepers’ post at once |
| More → **Walkthrough** (as a leader) | A guided tour of a week, in nine chapters |
| More → **Leader tour** / **Tour the app** | A step-by-step pass over every screen the current role can open |
| More → **Preview a brand-new season** | The same demo as a ministry on its first day: no squads, no roster, the setup checklist and empty states |
| `/dashboard/games` → `/projector` | Start a heat on the phone and watch it on the room screen |
| More → **Prep week**, **Night recap**, **Serving & swaps**, **Message parents**, **Door kiosk** | The week around the night. In demo mode, the “Preview as of” chips move the clock through the week |
| `/f/demo-reid-family` | A parent’s private family link: tonight’s card, permission slips to sign, messages. No account |
| `/console` (as a leader) | The desktop console: home, setup, the season interview and a multi-year plan of seasons, squads, draft & trades, scoring, live control (effects on the room screen), calendar, challenges, Bible & memory, small groups (with drafts from the week's lesson), awards, media, the recording overlay, people (access requests, roster, and a who-can-do-what table read off the real permission checks), notifications, the huddle sheet, reports and their delivery schedule, the walkthrough |
| `/planner` → the compass button | The leader tour: one card that walks a new leader through all thirteen desk screens |
| `/planner` (as a leader) | The desk planner: tonight, prep and recap, people, the seven-year roadmap, the ministry year, season and night, coverage, the liturgical year, settings. ⌘K jumps anywhere |
| `/planner/setup` | The plan’s guided setup: the seven-year range, groups, the night you meet and its breaks, church identity, lanes and goals |
| `/planner/live?tab=run` → **Open the room screen** | Live ministry time. Open an activity and a pretend room answers; the room screen in the other window follows |
| More → **Live** | The same, on the phone: the leader’s console, or the answer pad for everyone else |
| `/b/SR-9K42` | The public parent board, with no sign-in (More → Parent Board Link shows and rotates it) |

To reset the demo, use More → **Reset the demo** (back to week 9), or clear the site’s storage for localhost.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint, including the React Compiler rules |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (scoring, feeds, outbox, game clock, the night cycle, seasons, reports, plan dates and insights, live ministry time) |
| `npm run e2e` | Playwright tests in demo mode (`e2e/`): smoke tests on a phone and at a desk, and axe accessibility scans of about sixty screens (any serious or critical WCAG 2.1 AA finding fails), and the handoff's Pilot QA: every desk screen at 1180, 1280 and 1440px with no sideways scroll, nothing past the window edge, no control wrapped onto two lines, and the nav faded exactly when links are cut off; and the handoff's tap-target walk: every button and link on about forty phone screens and overlays (the recorder, the small-group player, the role sheet, library sheets) at least 44px tall, the memory drill's verse words excepted at 24px. Starts the app itself; set `E2E_BASE_URL` to test a running one, and `E2E_CHROMIUM` to a Chromium binary where the one Playwright expects isn’t installed |
| `npm run db:test` | Applies every migration to a throwaway Postgres and runs the RLS tests in `supabase/tests/*.test.sql`. Needs Postgres 15+ binaries on `PATH` or under `/usr/lib/postgresql/*/bin` |

## Running against Supabase

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
3. Apply the schema. With the Supabase CLI linked to your project, run
   `supabase db push`. You can also paste each file in
   `supabase/migrations/` into the SQL editor, in order:

   | Migration | What it adds |
   | --- | --- |
   | `20261023000000_squadrise.sql` | Every core table with RLS; the RPCs (`create_ministry`, `request_access`, `decide_access`, `public_board`, `rotate_invite_code`, `rsvp_counts` and others); realtime on `score_entries`, `nights`, `chat_messages`, `rsvps`; the private `media` bucket |
   | `20261023120000_night_cycle.sql` | The week around the night: reminders, follow-ups, notes, pickup, door flags, serving schedule, availability, swaps, volunteer invites, families and their private links, permission slips, parent messages; `self_check_in`, `family_view`, `family_sign`, `family_read` |
   | `20261023130000_roles_and_messages.sql` | Only an owner makes an owner; direct messages and the chat directory |
   | `20261023140000_live_ministry_time.sql` | `live_rooms` and `live_answers` for live ministry time (both on realtime); the plan and season-interview documents become leader-only |
   | `20261025090000_doc_revisions.sql` | A revision on every ministry document, `save_doc` (writes only over the revision you saw), and realtime on `ministry_docs` |
   | `20261025100000_report_email.sql` | `report_sends` (each delivery's period claimed once) and `delivery_emails`, which only the server may call |
   | `20261025110000_library_names.sql` | Shared library units can't name a student, guardian or account holder |
   | `20261025120000_live_cast.sql` | Cast links: the room screen on a TV or cast device, for one evening, with no sign-in |
   | `20261025130000_library_reports.sql` | Reports on shared library units: hidden from a ministry that reports one, and from everyone once two do |
   | `20261026100000_planning_center.sql` | `pco_connections` (a ministry's Planning Center tokens, server-only) and `pco_status`; attendance can record a Planning Center check-in |
   | `20261027100000_challenge_weeks.sql` | The weeks each challenge runs in |
   | `20261027110000_award_windows.sql` | `award_vote_open`: votes and nominations only inside an award's voting window |
   | `20261027120000_access_role.sql` | `decide_access` can approve someone as a different role than they asked for (owner only by an owner), kept as `granted_role` |
   | `20261027130000_access_notice.sql` | A decided request keeps who decided it (`decided_by`); `access_notice_emails`, which only the server may call, lists the leaders and owners to tell about a new one |
   | `20261027140000_chat_flags.sql` | `chat_flags`: a thread flagged for a leader, with who flagged it; `chat_flag_seen`; `chat_can` lets leaders read (not post in) a flagged thread |
   | `20261027150000_trips_and_forms.sql` | A slip's kind and trip; trip events and their cost; `rsvp_trip_gate` (no "going" to a trip with a blocking form unsigned); `camp_payments` and `camp_payment_confirm`; `family_view` shows each form's kind |
   | `20261028100000_push.sql` | `push_subscriptions` (one phone, one account: `push_subscribe`, `push_prefs`); `push_outbox`, which only the server reads, filled by triggers on access requests, event proposals, prayer requests, swaps, door flags, chat flags, run-sheet owners and bench asks; `nudges` from a captain or an adult, one of each kind per student a night |
   | `20261028110000_event_nudge.sql` | `event_nudge`: a leader nudges an event's no-replies once a day for the whole ministry (`events.nudged_at`), queuing a push to everyone the event is for who hasn't answered |
   | `20261106100000_prayer_owner.sql` | A prayer request's leader (`assigned_to`); the text readable only through `prayer_bodies()` (its leader, its sender, or the wall); `prayer_take` to take one or hand it on; only its leader posts or holds it |
   | `20261101090000_access_withdraw.sql` | Someone who asked to join can withdraw the request while it's pending (`access_withdraw`); a decided one stays, and the leaders' push goes with a withdrawn one |
   | `20261201090000_prayer_route.sql` | A prayer lead (`organizations.prayer_route`), set only by an owner and only to a leader: new requests go straight to them, whatever the insert said; `prayer_waiting_reminders`, which the schedule's clock runs, pushes the leaders once a day about a request nobody has taken |
   | `20261204090000_final_standings.sql` | `final_standings_line` (the board from the approved points, which only the database calls) and a trigger on `nights`: closing a night pushes everyone the final standings, once a night, under the weekly summary setting; nothing in a season with no points |
   | `20261205090000_live_guests.sql` | Visitors in ministry time: `live_guest_open` / `live_guest_close` (a leader's code for the night), `live_guest_room` and `live_guest_answer`, which a visitor with no account calls with the code — the room snapshot, and an answer to the open activity under a cleaned first name; `live_guest_answers`, which only leaders read or clear |

4. In **Authentication → URL Configuration**:
   - set the Site URL to your deployed origin;
   - add `<origin>/auth/callback` to the redirect URLs.

   Sign-in uses email magic links.
5. Run `npm run dev` (or deploy) and sign in. A first-time user can either:
   - create a ministry and become its owner; or
   - ask to join one with an invite code or a `/join/<code>` link. A leader
     approves the request under **Access requests** (on the phone, or
     Console › People), as asked or as the role that fits. With report
     emails set up (below), every leader and owner with an email on file is
     emailed when someone asks; the request card shows that email.

Set both variables or neither. With only one set, the app stays in demo mode.

The optional services below each take a setting or two. Console › Setup ›
**What this server has switched on** lists them for a leader: which are on,
what each one turns on, and the settings a missing one still needs (by
name only — a value never leaves the server).

### Ideas from Claude (optional)

Set `ANTHROPIC_API_KEY` on the server. Leaders then get “Ask Claude for
ideas” on Planner › Roadmap › Suggestions (`/api/planner/suggest`, one ask per
leader every 30 seconds), and Console › Small groups gets “Build from this
week’s lesson” (`/api/small-groups/draft`, same limit), and Console ›
Scoring gets “Draft the rules from written material”
(`/api/game/rules-draft`). The demo is off for all three unless
`PLANNER_AI_IN_DEMO=1`.

### Report emails (optional)

The console's delivery schedule always lands in people's notifications. To
email it as well:

1. Set `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM` and
   `CRON_SECRET` on the server (see `.env.example`).
2. Call `GET /api/cron/deliveries` every 15 minutes or so with
   `Authorization: Bearer $CRON_SECRET`. On Vercel, `vercel.json` already
   schedules it (sub-daily cron jobs need a paid Vercel plan; elsewhere, any
   scheduler that can make an HTTP request will do).
3. Set the ministry's time zone in Console › Setup. Deliveries go out by that
   clock.

The same call publishes any run sheet scheduled to go out on its own
(Console › Huddle sheet › Publish on a schedule), by the ministry's clock;
an open leader or volunteer screen publishes it too, so the demo works
without a server. The same secret runs `GET /api/cron/media` once a day
(also in `vercel.json`), which removes game film past the ministry's
keep-for days.

Each (delivery, period) is claimed in `report_sends` before anything is sent,
so the job running twice never sends twice, and a period more than a day
overdue is skipped rather than sent late. Recipients are matched to the
email on their account by name. The console shows who had no email on file.
“Send now” emails through the same path.

A delivery can go "when the night closes": tapping End the night at the
debrief sends it straight away (into notifications, and by email through
the same claimed path, once per night), and the 15-minute job sends it if
that phone couldn't.

The same email setup tells a ministry's leaders and owners when someone
asks to join (right after the request is filed). It's best effort: the
request stands whether or not the mail goes.

### Push notifications (optional)

Notifications always show in the app. To push them to phones as well:

1. Make a VAPID key pair: `npx web-push generate-vapid-keys`.
2. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (and
   `SUPABASE_SERVICE_ROLE_KEY`) on the server. `VAPID_SUBJECT` is a contact
   for the push services (`mailto:` or `https:`); without it your site's
   origin is used.
3. Each person turns push on from Notifications on their own phone. On an
   iPhone that needs SquadRise on the Home Screen first; the card says so.

What gets pushed, and to whom, is decided in the database: a trigger on the
row that causes it queues the push with its recipients and wording, so a
phone can't push its own text to anyone. The phone that made the change
asks `/api/push/flush` to send what's waiting, and the 15-minute cron sends
anything a phone didn't. A push more than 15 minutes old is dropped rather
than sent late. Each phone's own notification choices go with its
subscription, so the server filters a push the same way the in-app list
does, and a phone the push service says is gone is forgotten. Signing out
drops this phone's subscription. "Send a test" on Notifications goes the
whole way, through the push service, to your own phones.

### Planning Center (optional)

Register an OAuth application with Planning Center
(api.planningcenteronline.com/oauth/applications), with the redirect URI
`<your origin>/api/pco/callback`, and set `PCO_CLIENT_ID` and
`PCO_CLIENT_SECRET` (plus `SUPABASE_SERVICE_ROLE_KEY`). Then a leader connects
the ministry's own Planning Center from Console › People and can:

- import students into the roster — everyone in the grades the plan serves,
  or one Planning Center list — after a preview of exactly who comes in;
  names already on the roster are skipped and new students arrive without a
  squad;
- pull the night's Planning Center check-ins from Night recap › Attendance
  (coaches can too), which marks matching roster names here and lists the
  check-ins that match nobody.

SquadRise asks only for the `people` and `check_ins` scopes and only reads.
The tokens sit in `pco_connections`, which no client can read; they refresh
themselves, and Disconnect forgets them.

### Plans & Billing, for the vendor (optional)

Pricing is vendor-only. `/vendor` is a calculator over the four candidate
models in `lib/pricing.ts` (flat annual by size band, recommended; per
student; per season; per leader seat), the reasoning for the recommendation,
and what each band includes. Set `VENDOR_EMAILS` to the sign-in emails that
may open it; anyone else, every ministry owner included, gets a 404. With
`SUPABASE_SERVICE_ROLE_KEY` set it also lists every ministry — rostered
students, leaders with a login, seasons saved this year — priced under each
model, with the yearly total. A demo build opens it only with `VENDOR_DEMO=1`.

## How it’s put together

```
app/                 Routes (App Router). /dashboard/* is the phone app,
                     /console the desktop console, /planner the desk planner,
                     /projector and /live/room the room screens, /b/<code> the
                     public board, /f/<token> a family's private link,
                     /login /welcome /join auth.
components/screens/  One file per phone area (night, games, bible, calendar, chat…)
components/console/  The console's tabs
components/planner/  The planner's screens and its shell (nav, ⌘K, undo/redo)
components/live/     Live ministry time: console, room screen, student pad, setup
components/shell/    Phone shell, tab bar, the walkthrough
lib/types/domain.ts  Roles and the role lists every gate reads
lib/permissions.ts   Every gate as a named question (canScore, canApprove…)
lib/screen-map.ts    Every route and its gate, the tab bar and the More index
lib/scoring.ts       Standings, category totals, student ranks — all derived
lib/feeds.ts         Automatic points (attendance, Bible practice, challenges)
lib/game.ts          Game clock, heats, penalties, placement awards
lib/cycle.ts         The week around the night: times, reminders, follow-ups, serving, families
lib/plan.ts          The seven-year plan: years, seasons, nights, teaching, service order
lib/plan-insights.ts Coverage, checks, suggestions and the publish diff — derived, never stored
lib/plan-ai.ts       What Claude is told about the plan, and the checks every idea passes
lib/merge3.ts        Three-way merge for documents leaders edit together (lib/data/doc-sync.ts saves them)
lib/liturgical.ts    Easter (Meeus), Advent and the church year
lib/live.ts          Live ministry time: tallies, scoring, what the room may see
lib/report-builder.ts Reports from an allow-list of fields, and their delivery schedule
lib/server/          Server-only: the scheduled report emails (app/api/cron/deliveries)
lib/store/           Zustand store: award(), the offline outbox, actions
lib/data/            Backend interface, with demo (localStorage) and Supabase versions
supabase/            Migration and RLS tests
public/              Manifest, icons, service worker, offline page
```

Rules the code holds to:

- **Points enter through one door.** Every award goes through `award()` /
  `awardMany()` in `lib/store/app-store.ts` as a ledger entry. Totals are
  always computed from the ledger and never stored. Reversals are new
  entries that point at the one they undo.
- **The same gate on both sides.** The menu row that shows a screen and the
  screen’s own server-side `requireGate` call the same function in
  `lib/permissions.ts`. The database’s RLS policies use the same role lists
  as `lib/types/domain.ts`, and `supabase/tests/rls.test.sql` tests them
  role by role. The More menu reads its rows and gates from
  `lib/screen-map.ts`, and `lib/screen-map.test.ts` reads every `page.tsx`
  to check that table against each route’s own gate — so a row a role can
  see is always a screen it can open. The console’s Walkthrough tab prints
  the same table as the Screen map; the People tab prints Who can do what.
- **Offline is honest.** Points and approval decisions made without signal
  wait in the outbox and send once, by id, when you’re back online. Chat
  messages and RSVPs are held the same way. Anything else that needs a
  connection says so and isn’t faked. Ministry documents (the plan,
  reports, small groups) edited without signal stay on the phone and save
  themselves — merged with anyone else’s — when you’re back; a save that
  fails with signal is tried again after 15 seconds. The ministry’s
  settings (everything the console changes) are held the same way and
  sent as they stand when the signal comes back. The planner says “Not
  saved yet” until it lands; the console header says “Saving…” until
  everything has, then “All changes saved”. The service worker is network-first
  and caches no pages: a stale score during a live event is worse than no
  offline support. The one exception is small-group guides a coach saves
  for offline (Season › Small groups): they're kept in IndexedDB on that
  phone, kept current while the app is open, and the offline page the
  service worker shows when SquadRise can't load lists and plays them on
  its own — for the basement room with no signal.
- **Derived, not stored.** Standings, coverage, plan checks, suggestions and
  what a publish would change are all computed when read. Three statuses
  only — healthy, attention needed, gap — each with its reason, and no
  composite score anywhere. Player stats are the same: a goal is a Games
  entry credited to whoever scored (with the assist in its detail), the
  MVP of a game is another, and goals, assists, MVPs and a game's score
  are all read back from the ledger, so taking a goal back is a reversal
  like any other.
- **Suggest, never act.** Plan suggestions — rule-based, or from Claude on
  request — are drafts with their reason and passage references. Adding one makes a dashed draft; confirming
  it, publishing, and messaging always take a leader’s tap.
- **Per-device preferences** (theme, reduced motion, home sections,
  notification triggers, one-pager paper) live in `localStorage` and apply
  before first paint.

## Decisions made along the way

Where the prototype left a call open, the build took the safer default:

- **Only an owner makes an owner.** Leaders manage everyone else
  (`members_manage_owner`, `members_manage_leader`).
- **Direct messages.** Adults can message each other privately. Any thread
  with a student in it is an open door: leaders can read it but not post in
  it. Students can’t message each other.
- **Forms block trips, never tonight.** A slip has a kind: medical &
  allergies, emergency contact, general permission and trip waivers block;
  a photo release only warns. A waiver can belong to one trip. Until the
  blocking forms are signed a student can't answer "going" to a trip — the
  database refuses it too (`rsvp_trip_gate`) — but they still check in on
  a normal night, and Night recap lists who's here without one so a leader
  can text the parent.
- **Camp money is tracking only.** A trip can carry a cost. A coach or
  leader marks a payment at the door; it stays unconfirmed until a leader
  counts it, and a mistake comes off only before then. "Pay online" is
  drawn but not open — SquadRise takes no cards.
- **A prayer request is read by the leader who has it.** As the handoff
  asks: a queued request waits until a leader takes it, and from then only
  that leader reads it, posts it or holds it. Every other leader sees who
  sent it and who has it; only the leader who has it, or an owner taking it
  over, hands it on, and the audit log keeps who took it. The database
  enforces it — the text isn't readable from the table at all, only through
  `prayer_bodies()` for its leader, its sender, or the wall.
- **Visitors play along with a code, no account.** Off until a leader
  turns it on for the night from the live console ("Give visitors a
  code"). The room screen then shows "No app? Go to <site>/v and type
  GRACE 4821"; a visitor types it and a first name and answers whatever's
  open, like a student's phone. They have no account, so they reach only
  two database functions, which take the code: one reads what the room
  screen shows anyway, the other takes an answer to the open activity. A
  name keeps letters, spaces, apostrophes and hyphens (no links, handles
  or numbers), up to 12; a night takes 300 visitors. The leader sees each
  visitor and can take one off, which removes their answers from the
  screen, and can stop the code; it ends with the evening anyway. A
  visitor's word for the cloud waits for a leader just as a student's does.
- **The film's scoreboard goes where you put it.** Console › Recording
  overlay keeps the top, middle and bottom presets and adds dragging the
  board on the preview, or nudging it with the arrows. A hand placement is
  kept as a share of the room around the board, so it stays on the frame
  whatever shape the clip is or however big the board is set.
- **One push with the final standings, not one per lead change.** "Yellow
  just took the lead" shows on each phone that has SquadRise open, worked
  out from the standings it already has; pushed to closed phones it would
  buzz everyone every few minutes on a busy night. Instead, closing the
  night pushes the whole ministry once: "Week 9 is in the books — Yellow
  1,350 · Red 500 … Yellow leads." The database writes the line from the
  approved points, so whoever closes the night (a coach can), nobody's
  typing reaches everyone; reopening and closing again doesn't push twice,
  and it follows each phone's Weekly summary setting.
- **A prayer lead, if an owner names one.** On Follow-ups an owner can send
  every new request straight to one leader instead of waiting for someone
  to take it. That leader reads everything that comes in, so it's an owner's
  call (the database refuses anyone else, and anyone who isn't a leader),
  and the audit log keeps each change. A prayer lead who stops being a
  leader, or leaves, gets nothing new; requests wait to be taken again. A
  request nobody has taken says how long it has waited, and the schedule's
  clock pushes the leaders about it once a day — never with its words.
- **Nights built ahead.** Console › Huddle saves tonight's run sheet to a
  later night. With a live ministry it's written onto that night's own
  record, so when the night comes it is the run sheet — owners cleared,
  unpublished until a leader sends it. The demo stays in its week 9, so
  there a saved night waits on the shelf with "Use for tonight".
- **A template library with no people in it.** Console › Home lists what's
  been saved to use again — games, small groups, night outlines, event
  types, season builds — and exports just those, with nobody's name on a
  run sheet, to keep or hand to another ministry. Import reads such a file
  back in beside what's there (night outlines stay out: they're dated to
  the other ministry's nights).
- **Squads follow the season builder into a new season.** "How do students
  end up on a squad?" is acted on when a season goes live: kept (dynasty —
  rivalries carry over), back in the draft pool for draft night (captains
  too), dealt at random balanced by grade, or left as they are for the
  pastor to rebalance. The confirm says which before anything moves, and
  making the live season live again moves nobody. Draft & trades has the
  dynasty switch; it writes the live season's answer, so a season started
  from it carries it on, and it's what a season left at the default uses.
  After the student rounds the draft runs coach rounds, picking from the
  coaches on the serving crew with no squad yet; the crew row takes the
  squad, and with a live ministry so does that coach's membership. The
  draft's picks are kept for a recap by squad until the next draft starts
  or a new season goes live.
- **A game goes on the calendar on its night's own entry.** Game setup's
  "Save & add to calendar" puts the game on the next night it runs, for
  everyone (the rules audience only decides who reads the rules), at doors
  from the run sheet and where the game is. If that week is already on the
  calendar the game goes on that entry, RSVPs kept, rather than beside it;
  pressing it again updates the same entry.
- **A season can run with no points.** Answering "No points at all —
  regular programming" in the season interview (or making live a Summer or
  Fall/Winter season from the multi-year plan) turns the leaderboard off
  when that season goes live: Home shows no standings, the centre tab is
  the Bible instead of Score, the score pad, Submit Points, Races and the
  recap card say there's nothing to score, the room screen shows the night
  instead of a board, the parent board drops its rankings, and nobody is
  pushed a lead change. Huddles, the run sheet, attendance and follow-up
  work as usual. Points already on the board stay in the ledger. The
  multi-year plan builds three seasons a year (Winter/Spring scored),
  each year a draft until a leader confirms it.
- **A captain's "text home" goes through a leader.** The design lets a
  captain text a missing student's household. Students never hold a
  family's number, so the captain's tap asks the ministry's leaders, who
  get a push that opens the family's card with the text drafted. A nudge to
  the student themselves is theirs in the app, and pushed if push is on for
  their phone. One of each per student a night — more gets ignored.
- **An undo after the night closes comes with a correction.** Leader
  reports go out when the night is closed at the debrief; reversing a point
  from before that posts a correction notice to leaders (and the audit
  log). Corrections aren't stored — they're reversals after the close of
  entries from before it, read off the ledger (`lib/corrections.ts`).
- **Anyone can flag a chat thread for a leader.** The flag carries their
  name (stamped by the database), every leader and owner is notified, and
  a leader can read a flagged thread from then on — even two adults’
  private messages — but never post in it. Marking it read keeps who read
  it; nobody deletes a flag. Muting a thread is per phone: it still lists,
  it just never counts as unread.
- **Library placements are copies.** Placing a shared unit copies it into
  your ministry with credit to where it came from, so the original can
  change or disappear without breaking your season.
- **Parents get a private link, not an account.** `/f/<token>` shows one
  student’s card, the slips to sign and messages to read, through
  security-definer RPCs that check the token. Rotating it ends the old link.
- **Reports come from an allow-list.** The builder can only reach the fields
  in `REPORT_SOURCES`. A delivery works out its recipients when it sends, so
  a trade or a new captain never leaves a stale mailing list. A send is
  idempotent on (delivery, period).
- **The plan is the leaders’ document.** It holds debrief notes and trivia
  answers, so only leaders read it (the season interview too). Everyone
  else sees what the app publishes from it.
- **Ideas from Claude go through the same gate as every suggestion.** With
  `ANTHROPIC_API_KEY` set, Suggestions has an “Ask Claude for ideas” button.
  The server reads the plan as the signed-in leader (no student names),
  asks for series that fill its gaps in the church's tradition and
  translation, and checks every answer before showing it: passages must be
  real references, no quotations, known coverage tags only, no repeats of
  the plan. Anything that fails is dropped, not repaired. An idea becomes a
  dashed draft only when a leader taps it. If the model declines, a
  fallback model is tried server-side; if that declines too, the leader is
  told so.
- **Small-group drafts keep the same rules.** “Build from this week’s
  lesson” sends the leader's lesson, passage or topic with the room, the
  minutes and the squads' names (never students'). Claude answers with a
  guide, one challenge per squad and a five-day go-deeper week; every part
  is checked (real passage references, no quotations, no video links it
  would have to invent, squads that exist) and anything that fails is
  dropped. Scripture screens carry the reference only: the leader adds the
  text in their own translation. Nothing is saved until a leader saves it.
- **Back goes back.** On the phone, Back returns to whatever opened the
  screen (an event opened from the calendar returns to the calendar); only
  a screen loaded cold falls back to its parent. More keeps a Recent row of
  the deep screens you opened lately once there are two — on this device,
  across reloads, for the role you're in; switching role or signing out
  clears it, and anything the role can't open drops out.
- **Plan items move three ways.** Drag with a mouse; on a touch screen,
  hold a chip for about 0.4s, slide it and lift (a finger that moves sooner
  is a scroll); or focus it and press Alt + arrows. Every move is one undo
  step (⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y).
- **Leaders edit together without overwriting each other.** The plan,
  reports and other ministry documents carry a revision. A save only lands
  over the revision the phone last saw; otherwise it merges onto what's
  there (`lib/merge3.ts`: each side's changes kept, removals honoured unless
  the other side edited the thing, mine wins only when both changed the same
  value) and goes again. Other leaders' saves arrive over realtime and merge
  into unsaved local edits. Undo reverts only its own step.
- **A shared library unit can't name anyone.** Other ministries read the
  library, so sharing shows exactly what will go, and a unit naming a
  student, a guardian or anyone with an account in the ministry is refused —
  on the phone (`lib/library-share.ts`) and by the database
  (`library_units_names`), whichever comes first. Single words aren't
  checked; too many names are also ordinary words.
- **The ministries reading the library are its review.** Nobody checks a
  unit before others can read it. Instead a leader can report another
  ministry's unit (it names a person, isn't right for students, has
  something wrong in it, or something else, with an optional note). It
  leaves that ministry's library at once; once two ministries have reported
  it, it leaves every library but the sharer's. The sharing ministry's
  leaders see each reason and note — never who sent it — and can stop
  sharing the unit; a unit that changes starts over with no reports.
- **Game film is off the server by default.** A clip stays on the phone
  that filmed it. A leader can allow clips in the week album (Console ›
  Media › Game film), with a size limit per clip (80 MB unless changed) and
  a keep-for period (60 days unless changed). `GET /api/cron/media` runs
  daily and removes expired film, file first and then its album row; photos
  are never touched. Supabase's own upload limit (50 MB on the free plan)
  still applies.
- **Notifications: the ministry sets the start, each person has the last
  word.** Console › Notifications says which kinds are on for everyone; a
  person's own switches on the phone override it, and "Back to the
  ministry's settings" drops them. Phones that saved settings before this
  keep only the ones they had turned off.
- **A tournament pays once per win.** Tournament mode (Console › Scoring,
  or the game timer) is single elimination, seeded from the standings
  until the first result. Each win pays the night's base points to Games
  once; correcting a result, or changing an earlier round, takes the
  wins that no longer hold back as reversals. The bracket lives with
  tonight's game, so every phone running it and the room screen agree,
  and a filmed bracket game settles itself when the recording stops.
- **Award voting keeps to its window.** In Console › Awards a leader can
  schedule when voting on each popularity award opens and closes (days in
  the ministry's time zone), or close it by hand. The database refuses a
  vote or a nomination outside the window, on an award that isn't a vote,
  or on one that doesn't exist, so a phone with an old copy can't slip one
  in.
- **Live ministry time.** Answers can only be written while an activity is
  open (with three seconds’ grace after its timer). The database stamps
  each answer’s time and the first name shown, so speed and names can’t be
  faked. The right answer stays off every phone until the reveal, and
  cloud words wait for a leader. Points rank the room for the night; they
  don’t post to the squad board.
- **The room screen goes where the room is.** On a computer with a second
  display, the room window opens on it. A TV or cast device can't sign in,
  so **Cast to a TV** makes a cast link (`/c/…`) that reads only the room
  snapshot — what the room is shown anyway, never answers — for twelve
  hours or until a leader stops it. Chrome offers its cast picker for it;
  any other screen can open the link in its browser.
- **Pricing is vendor-only, and not decided.** No ministry sees a price or
  the calculator; it lives on the founder's `/vendor` admin. The handoff
  recommends the flat annual band (a youth budget is set once a year, and
  per-student pricing charges for the growth the app exists to cause), but
  the numbers are there to test on real churches. Nothing is billed.

## Not built yet / open decisions

- **Congregation members** are a demo persona only. Parents have the family
  link and the public board.
- **Text-message delivery.** The prototype offers Text as a report delivery
  channel. It needs phone numbers on file and a rule for messaging minors
  and their parents, so it's a decision before it's code. Deliveries land in
  notifications, and go by email when that's set up.
- **Signing in through Planning Center.** The prototype also signs people in
  with Planning Center and checks access requests against its people
  database. The app signs in by email link and leaders judge requests;
  using Planning Center for identity would make it a requirement for every
  church, so it's left as a decision. Importing and check-ins work today.
- **Casting from the demo.** The demo's room lives on one device, so it
  has no cast link; open the room screen in another window instead.
