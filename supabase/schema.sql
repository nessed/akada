-- ============================================================================
-- Akada. Supabase schema (source of truth)
--
-- Run this whole file in the Supabase SQL Editor (Dashboard > SQL Editor >
-- New query). It is idempotent: safe to run against a fresh project and safe
-- to re-run against an existing one. Nothing here drops data.
--
-- Several statements can fail on an existing database that has drifted. Each
-- is called out inline with the query to run first.
--
-- supabase/migrations/ holds the changes that were applied to production
-- directly (through the Supabase MCP) and recorded there as migrations, so
-- the repo's migration history matches the project's. Everything in them is
-- also in this file.
-- ============================================================================

-- ============================================================
-- 1. COURSES
-- ============================================================
create table if not exists courses (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid(),
  code              text not null,
  name              text not null,
  color             text not null,
  tint              text,
  weekly_goal_hours numeric not null default 6,
  created_at        timestamptz not null default now()
);

alter table courses enable row level security;

-- Which semester a course belongs to. Nullable: see section 4a for why, and
-- section 5 for how existing rows get backfilled.
alter table courses add column if not exists semester_id uuid;

-- Optional catalog details, filled in when a course is picked from the
-- add-course search and left null for a manually typed one. All nullable and
-- purely additive: existing rows stay valid untouched, and the course card
-- renders only the fields that are present.
alter table courses add column if not exists credits      numeric;
alter table courses add column if not exists section      text;
alter table courses add column if not exists instructor   text;
alter table courses add column if not exists meeting_time text;

-- The order the student dragged their course cards into on the dashboard,
-- smallest first, scoped to (user_id, semester_id). Nullable and purely
-- additive: a row that predates it, or a deploy running against a database
-- that has not had this file re-run, simply has no explicit order, and
-- lib/data/course-order.ts falls back to oldest-course-first exactly as
-- before. Existing rows are numbered by section 6, no manual step.
alter table courses add column if not exists sort_order integer;

-- How a course is marked: [{ id, label, weight, score, outOf }, …]. Held as
-- one document rather than a table of its own because it is only ever read
-- and written whole, with the course, exactly like tasks.subtasks above. A
-- course with an empty array simply does not draw a grade panel.
alter table courses add column if not exists assessments jsonb not null default '[]'::jsonb;

-- How the course is marked beyond the list of pieces: the basis it is graded
-- on, any "best 6 of 7" drop rules, and a scheme proposed through the MCP
-- connector that the student has not accepted yet. One column for the same
-- reason assessments is one: it is only ever read and written whole, with the
-- course. Additive with a default, so an older deploy reading these rows
-- simply does not see it. Nothing projects a grade from a pending scheme.
alter table courses add column if not exists grading jsonb not null default '{}'::jsonb;

-- ============================================================
-- 2. TASKS  (FK -> courses)
-- ============================================================
create table if not exists tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid(),
  course_id    uuid not null references courses(id) on delete cascade,
  title        text not null,
  due_date     date,
  priority     text not null default 'normal' check (priority in ('high', 'normal')),
  completed    boolean not null default false,
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

alter table tasks enable row level security;

-- Task reading view / MCP context. Additive so older rows receive a harmless
-- empty value and can be progressively enriched from the app.
alter table tasks add column if not exists description text not null default '';
alter table tasks add column if not exists subtasks jsonb not null default '[]'::jsonb;

-- Denormalized copy of the owning course's semester_id, kept in sync by the
-- trigger in section 6. Lets the app filter tasks by semester with a plain
-- .eq() instead of a join through courses on every read.
alter table tasks add column if not exists semester_id uuid;

-- What a row on the list actually is, and what it is worth. A reading carries
-- a page count and feeds the backlog; an exam is circled on the month and
-- counted down to; `weight` is the percentage of the course a piece is worth,
-- which is what lets the app say how much of a grade is still unmarked.
-- Additive, so every row written before this reads as a plain, unweighted
-- task and nothing changes meaning underneath anyone.
alter table tasks add column if not exists kind text not null default 'task'
  check (kind in ('task', 'reading', 'exam'));
alter table tasks add column if not exists weight numeric
  check (weight is null or (weight >= 0 and weight <= 100));
alter table tasks add column if not exists pages integer
  check (pages is null or (pages >= 1 and pages <= 10000));

-- The order the student dragged a course's tasks into, smallest first, scoped
-- to the task's course. Nullable and purely additive, like courses.sort_order:
-- a task nobody has placed has none, and lib/data/task-order.ts puts it after
-- the placed ones in the "what matters" order the list always had. No
-- backfill, because that fallback already is the order every list showed.
alter table tasks add column if not exists sort_order integer;

-- How a finished task was finished (supabase/migrations/…_add_task_completed_via).
-- `session` is the log sheet's "Mark the task done"; `skip` is a task taken off
-- the list without being done, which never feeds recall, pages, a study day or
-- Finished early. A plain tick, and every row written before this, is null.
alter table tasks add column if not exists completed_via text;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tasks_completed_via_check'
  ) then
    alter table tasks add constraint tasks_completed_via_check
      check (completed_via is null or completed_via in ('session', 'skip'));
  end if;
end $$;

-- The same three columns went onto production through the MCP as the
-- migration add_task_kind_weight_pages (supabase/migrations/), with a page
-- count of at least 1. An earlier version of this file allowed 0. A zero
-- was never a real count: cleanPages in lib/planner-safety.ts already read
-- it as "not set", so it is cleared to the null it always meant and the
-- bound is brought into line. Nothing happens where it already says 1.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'tasks_pages_check'
      and pg_get_constraintdef(oid) like '%pages >= 0%'
  ) then
    update tasks set pages = null where pages < 1;
    alter table tasks drop constraint tasks_pages_check;
    alter table tasks add constraint tasks_pages_check
      check (pages is null or (pages >= 1 and pages <= 10000));
  end if;
end $$;

-- ============================================================
-- 3. SESSIONS  (FK -> courses, FK -> tasks)
-- ============================================================
create table if not exists sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid(),
  course_id        uuid not null references courses(id) on delete cascade,
  task_id          uuid references tasks(id) on delete set null,
  date             date not null,
  duration_seconds integer not null,
  note             text not null default '',
  created_at       timestamptz not null default now()
);

alter table sessions enable row level security;

-- Same denormalization as tasks.semester_id, same trigger keeps it in sync.
alter table sessions add column if not exists semester_id uuid;

-- Continuous mode's rest total. `duration_seconds` stays focus-only on
-- purpose: the weekly goal, the streak and every hour count in the app read
-- that column, so folding rest into it would inflate all of them at once.
-- Denormalized here for the same reason semester_id is, so a week still reads
-- in one query; the shape of the chain lives in session_segments.
alter table sessions add column if not exists break_seconds integer not null default 0;

-- A sitting spent on a practice paper can say how the paper went: what was
-- scored, out of what. The one number in the record that is an outcome rather
-- than time put in, so it is optional, rare and never inferred. Both or
-- neither, checked by sessions_score_range below. Additive and nullable, so a
-- deploy against a database that has not re-run this file simply never names
-- the columns, and a sitting without a score writes the insert it always did.
alter table sessions add column if not exists score numeric;
alter table sessions add column if not exists score_out_of numeric;

-- Why a sitting was closed for the student rather than by them, when it was
-- and they kept it anyway (supabase/migrations/…_add_session_recovery):
-- `idle` held after no input, `away` recovered after the page went unseen,
-- `break` a break past its ceiling, `max` the 18h limit. The hours still
-- count; records and habit medians leave these out. Null for every sitting
-- ended by hand, and for every row written before this.
alter table sessions add column if not exists recovery text;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sessions_recovery_check'
  ) then
    alter table sessions add constraint sessions_recovery_check
      check (recovery is null or recovery in ('idle', 'away', 'break', 'max'));
  end if;
end $$;

-- The timer's own id for the sitting a session was logged from. A sitting can
-- move between devices (lib/live-sitting.ts); if it ever ends up stopped on
-- both, the second save finds the first row here instead of writing the
-- hours twice. Null for sittings logged by hand or through the connector,
-- and for every row written before this.
alter table sessions add column if not exists sitting_id text;
create unique index if not exists sessions_user_sitting_id_key
  on sessions (user_id, sitting_id) where sitting_id is not null;

-- ============================================================
-- 3a. SESSION SEGMENTS  (FK -> sessions)
--
-- One row per stretch of a continuous sitting: a focus block, or the break
-- after it. Keeping only a break total on `sessions` was the cheaper option
-- and cannot answer the question the feature exists for, because three
-- five-minute breaks and one fifteen-minute break are the same total and are
-- not the same afternoon.
--
-- `target_seconds` is what the stretch was armed for, against `seconds` for
-- what it actually ran. A break set to five minutes that took nineteen is the
-- most useful pair of numbers in the table.
--
-- The app writes these when a continuous sitting is logged and reads them back
-- onto the sitting on every load (lib/data/segment-rows), which is what the
-- habits layer's block and break readings are made from. MCP's
-- get_focus_pattern reads the same rows.
-- ============================================================
create table if not exists session_segments (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid(),
  session_id     uuid not null references sessions(id) on delete cascade,
  kind           text not null check (kind in ('focus', 'break')),
  ordinal        smallint not null,
  started_at     timestamptz not null,
  seconds        integer not null,
  target_seconds integer,
  created_at     timestamptz not null default now()
);

-- What the block covered, written on the break straight after it while the
-- answer is still there. Added after the table, so a project that ran the
-- first version of this script picks it up on the next run. Breaks store ''.
alter table session_segments add column if not exists note text not null default '';

alter table session_segments enable row level security;

-- ============================================================
-- 3b. RECALL  (FK -> courses)
--
-- What the student is keeping, and how each recall of it went. Everything
-- else in the schema records the hours going in; this is the one table that
-- records what came out of them.
--
-- One row per thing kept, keyed by `item_key` (unique per person): 'task:'
-- plus a task id for a whole task, 'step:' plus 'taskId:subtaskId' for one
-- ticked step, 'note:' or 'own:' plus a random tail for a line somebody
-- wrote. A finished reading has no row until it is first answered or let go;
-- the app reads finished readings straight off tasks, which is what lets a
-- term already under way arrive with its readings in recall.
--
-- `history` is the answers, [{ on: 'YYYY-MM-DD', verdict: 'clear' | 'hazy' |
-- 'gone' }, ...], oldest first. There is deliberately no due date column:
-- when a thing next comes up is worked out from its answers on every read
-- (lib/recall), so there is no schedule to drift out of step with the history
-- that produced it. One jsonb document for the same reason subtasks is one:
-- it is only ever read and written whole, with its item.
--
-- `ref` is the task, or 'taskId:subtaskId', as text rather than a foreign
-- key. The prompt is stored so a kept thing survives its task being deleted,
-- which is the point of having kept it.
-- ============================================================
create table if not exists recall_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid(),
  course_id   uuid not null references courses(id) on delete cascade,
  semester_id uuid,
  item_key    text not null,
  prompt      text not null,
  source      text not null default 'own'
    check (source in ('reading', 'task', 'step', 'note', 'own')),
  ref         text,
  history     jsonb not null default '[]'::jsonb,
  -- Taken out of recall on purpose. Kept as a row rather than deleted, so a
  -- finished reading that was let go does not walk straight back in.
  let_go      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table recall_items enable row level security;

-- ============================================================
-- 3b. NOTES
--
-- Study notes, the markdown the Notes screen reads (it was Markd, which kept
-- them in the browser). Not semester-scoped: a note belongs to the student
-- and only loosely to a course, so deleting the course unlinks the note
-- rather than taking it. `checks` holds the self-check results by position,
-- {"0":"got","1":"miss"}, written whole. `source` says whether it was
-- written here, opened from a file, or sent by an assistant over MCP.
-- ============================================================
create table if not exists notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id   uuid references courses(id) on delete set null,
  title       text not null,
  markdown    text not null,
  checks      jsonb not null default '{}'::jsonb,
  source      text not null default 'app' check (source in ('app', 'import', 'mcp')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- The same ceilings lib/notes/limits.ts holds the app and the connector to.
  constraint notes_title_length check (char_length(title) between 1 and 300),
  constraint notes_markdown_length check (char_length(markdown) between 1 and 200000),
  constraint notes_checks_object check (jsonb_typeof(checks) = 'object')
);

alter table notes enable row level security;

-- Added after notes shipped. `task_id` is the task a note is studied under,
-- so a timer started from the note runs on it; deleting the task unlinks the
-- note. `reads` is every read-through timed from the top on that task's
-- clock, [{"seconds":840,"words":2400,"at":"..."}], newest last and kept to
-- the last 30. It is what the reader's own pace is worked out from.
alter table notes add column if not exists task_id uuid references tasks(id) on delete set null;
alter table notes add column if not exists reads jsonb not null default '[]'::jsonb;
do $$ begin
  alter table notes add constraint notes_reads_array check (jsonb_typeof(reads) = 'array');
exception when duplicate_object then null; end $$;

-- ============================================================
-- 3c. QUIZZES  (FK -> courses, tasks, notes)
--
-- Multiple-choice quizzes an assistant sends over MCP, parsed from the text
-- format in lib/quiz/format.ts. Filed under a course and optionally the task
-- (a chapter, a reading) or note they test; deleting any of those unfiles
-- the quiz rather than taking it. `questions` is
-- [{"prompt":"...","options":["...","..."],"answer":1,"explain":"..."}],
-- `attempts` every sitting in Akada, oldest first, kept to the last 30:
-- [{"at":"...","picks":[1,0,-1],"score":1,"total":3}]. `timer_minutes` is how
-- long the assistant judged the paper should take, null when it sent none;
-- whether a given sitting actually runs timed is the student's own call,
-- kept only on their device.
-- ============================================================
create table if not exists quizzes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id     uuid references courses(id) on delete set null,
  task_id       uuid references tasks(id) on delete set null,
  note_id       uuid references notes(id) on delete set null,
  title         text not null,
  context       text,
  questions     jsonb not null,
  attempts      jsonb not null default '[]'::jsonb,
  timer_minutes integer,
  source        text not null default 'mcp' check (source in ('mcp')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint quizzes_title_length check (char_length(title) between 1 and 300),
  constraint quizzes_context_length check (context is null or char_length(context) <= 300),
  constraint quizzes_questions_array check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 50),
  constraint quizzes_attempts_array check (jsonb_typeof(attempts) = 'array'),
  constraint quizzes_timer_minutes_range check (timer_minutes is null or timer_minutes between 1 and 180)
);

alter table quizzes enable row level security;

-- ============================================================
-- 3d. WEAK POINTS  (FK -> courses, tasks, quizzes)
--
-- What a student keeps getting wrong in a course, one row per distinct
-- confusion, written by an assistant over MCP after it marks a quiz and read
-- back before exams. The same confusion found again bumps times_missed on
-- the row it already has (the rule is in lib/weak-points.ts). Deleting the
-- course takes them; deleting the quiz or task only unlinks them.
-- ============================================================
create table if not exists weak_points (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id     uuid not null references courses(id) on delete cascade,
  task_id       uuid references tasks(id) on delete set null,
  quiz_id       uuid references quizzes(id) on delete set null,
  section       text not null default '',
  page_ref      text not null default '',
  summary       text not null,
  confusion     text,
  error_type    text not null check (error_type in ('concept', 'assumption', 'algebra', 'graph', 'evidence', 'command_word', 'careless')),
  times_missed  integer not null default 1 check (times_missed >= 1),
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  status        text not null default 'open' check (status in ('open', 'fixed')),
  fixed_at      timestamptz,
  constraint weak_points_summary_length check (char_length(summary) between 1 and 300),
  constraint weak_points_confusion_length check (confusion is null or char_length(confusion) <= 200),
  constraint weak_points_section_length check (char_length(section) <= 40),
  constraint weak_points_page_ref_length check (char_length(page_ref) <= 40),
  constraint weak_points_fixed_at check ((status = 'fixed') = (fixed_at is not null))
);

alter table weak_points enable row level security;

-- ============================================================
-- 3e. DELETED ITEMS
--
-- What an assistant deleted for a student over MCP (delete_items), kept for
-- 30 days so it can be restored in Settings, Claude. `saved` is the row as it
-- was, a session's blocks, and what pointed at it (lib/deleted-items.ts).
-- Nothing else in the app reads or writes this table.
-- ============================================================
create table if not exists deleted_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('task', 'study_session', 'note', 'quiz', 'weak_point')),
  item_id     uuid not null,
  title       text not null default '',
  course_code text not null default '',
  saved       jsonb not null check (jsonb_typeof(saved) = 'object'),
  deleted_at  timestamptz not null default now()
);

alter table deleted_items enable row level security;
revoke all on table deleted_items from anon;
grant select, insert, update, delete on table deleted_items to authenticated;

-- Copies go after 30 days. There is no scheduled job on a free project, so
-- each new copy clears out the old ones, whoever they belong to, a few hundred
-- at a time. It runs as the owner because row level security would only let it
-- see the caller's; it takes no input and nobody can call it on its own.
create or replace function public.akada_clear_old_deleted_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.deleted_items
  where id in (
    select id from public.deleted_items
    where deleted_at < now() - interval '30 days'
    order by deleted_at
    limit 500
    for update skip locked
  );
  return null;
end;
$$;

revoke all on function public.akada_clear_old_deleted_items() from public, anon, authenticated;

drop trigger if exists deleted_items_clear_old on deleted_items;
create trigger deleted_items_clear_old
  after insert on deleted_items
  for each statement execute function public.akada_clear_old_deleted_items();

-- ============================================================
-- 4. SEMESTERS
--
-- A user now has many semesters, not one. The table used to be keyed
-- user_id-primary-key (exactly one row per user, upserted in place); it is
-- now id-primary-key with a user_id column, so a user can accumulate a
-- history of terms instead of overwriting the same row every time.
-- ============================================================

-- 4a. Migrate the old shape in place, if it's still there. Detected by the
-- absence of the `id` column, which only the new shape has. The one existing
-- row per user becomes their first migrated semester, with a label guessed
-- from its start date (or, lacking one, from when it was last touched) using
-- the same season-naming convention the Stats page already uses.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'semesters'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'semesters' and column_name = 'id'
  ) then
    alter table semesters rename to semesters_pre_v2;

    create table semesters (
      id         uuid primary key default gen_random_uuid(),
      user_id    uuid not null,
      label      text not null default '',
      start_date date,
      end_date   date,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    insert into semesters (user_id, label, start_date, end_date, created_at, updated_at)
    select
      user_id,
      (case
        when extract(month from coalesce(start_date, updated_at::date)) <= 5 then 'Spring '
        when extract(month from coalesce(start_date, updated_at::date)) <= 8 then 'Summer '
        else 'Fall '
      end) || extract(year from coalesce(start_date, updated_at::date))::text,
      start_date,
      end_date,
      updated_at,
      updated_at
    from semesters_pre_v2;

    drop table semesters_pre_v2;
  elsif not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'semesters'
  ) then
    create table semesters (
      id         uuid primary key default gen_random_uuid(),
      user_id    uuid not null,
      label      text not null default '',
      start_date date,
      end_date   date,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
  end if;
end $$;

alter table semesters enable row level security;

create index if not exists semesters_user_id_idx on semesters (user_id);

-- ============================================================
-- 5. USER SETTINGS  (one row per user, upserted)
-- ============================================================
create table if not exists user_settings (
  user_id             uuid primary key default auth.uid(),
  onboarding_complete boolean not null default false,
  display_name        text not null default '',
  daily_goal_hours    numeric not null default 4,
  avatar_url          text not null default '',
  updated_at          timestamptz not null default now()
);

alter table user_settings enable row level security;

-- Columns added after the first release. Kept as executable statements rather
-- than commented-out notes so this file stays the source of truth.
alter table user_settings add column if not exists display_name     text    not null default '';
alter table user_settings add column if not exists daily_goal_hours numeric not null default 4;
alter table user_settings add column if not exists avatar_url       text    not null default '';

-- Which semester new courses, tasks and study sessions go into. The
-- Dashboard, Tasks and Timer pages always operate on this one; switching it
-- (lib/data/*.ts: createSemester) is how "start a new semester" works, -- everything from the old semester stays exactly where it was, just no
-- longer the default view. Past semesters are reachable read-only from
-- Settings → Semester.
alter table user_settings add column if not exists active_semester_id uuid;

-- The student's clock, written by the app from their own device: the IANA
-- time zone the browser reports, and the hour (0 to 11) their day ends at from
-- Settings > "Day ends at". Both otherwise live only in the browser,
-- which left the connector's server working out "today" in UTC: a sitting
-- logged at 1am in Lahore was dated the day before, and Monday morning read
-- as last week. The connector reads these to date what it writes on the day
-- the app would. Empty and 0 mean nothing has been written yet, and the
-- connector falls back to UTC as it always did.
alter table user_settings add column if not exists time_zone       text     not null default '';
alter table user_settings add column if not exists day_ending_hour smallint not null default 0;

-- The sitting on the timer, before it is a session. The timer lives in the
-- browser, so a sitting three hours in was invisible to the connector until
-- it was logged. The app writes a snapshot here as the sitting changes shape
-- (start, pause, break, stop) and every ten minutes while it is open, and
-- null once it is logged or discarded (lib/live-sitting.ts). Overwritten in
-- place, never a record: the session row is the record.
alter table user_settings add column if not exists live_sitting jsonb;

-- ============================================================
-- 5b. PROGRESSION INSTRUMENTATION
--
-- Two small tables that record how the progression layer behaved, so that it
-- can be judged rather than assumed. Neither is read by the app: nothing on
-- any screen depends on a row here, and the progression layer itself is
-- derived from sessions and tasks on read. Dropping both tables costs the
-- product nothing except the ability to check its own work.
--
-- mark_candidates: every Next Mark candidate considered on an impression,
-- including the ones that lost, and whether a session followed within the
-- hour. Ranking is hand written today. This is the training data that makes
-- it learnable later, and it is written now because it cannot be collected
-- retroactively.
--
-- trust_pulse: one question, asked occasionally. Does this term still feel
-- like an honest record of your work? It is a primary metric, not a nicety:
-- if retention climbs while this answer falls, the system is manufacturing
-- false records and the feature gets rolled back.
-- ============================================================
create table if not exists mark_candidates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid(),
  shown_at    timestamptz not null default now(),
  surface     text not null,
  -- The candidate list as ranked, with the shown one flagged. One row per
  -- impression rather than per candidate, because the losers are only
  -- meaningful next to the winner they lost to.
  candidates  jsonb not null default '[]'::jsonb,
  shown_id    text,
  -- Filled in later by the client if a session starts within the hour. Null
  -- means no session followed, or the question has not been answered yet.
  followed_at timestamptz
);

alter table mark_candidates enable row level security;

create table if not exists trust_pulse (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid(),
  asked_on   date not null default current_date,
  -- The answer to "does this term still feel like an honest record of your
  -- work?". Null is a dismissal, which is itself worth keeping: a question
  -- everybody closes is a question nobody wants asked.
  answer     text check (answer is null or answer in ('yes', 'mostly', 'no')),
  created_at timestamptz not null default now(),
  unique (user_id, asked_on)
);

alter table trust_pulse enable row level security;

-- ============================================================
-- 6. BACKFILL + KEEP-IN-SYNC FOR SEMESTER SCOPING
-- ============================================================

-- One-time backfill: attach every pre-existing course to its user's (single,
-- pre-migration) semester, then cascade that onto tasks and sessions through
-- their course, then point active_semester_id at the same place so existing
-- users land exactly where they already were.
update courses c
set semester_id = s.id
from semesters s
where c.semester_id is null
  and s.id = (
    select id from semesters where user_id = c.user_id order by created_at desc limit 1
  );

update tasks t
set semester_id = c.semester_id
from courses c
where t.semester_id is null and t.course_id = c.id;

-- One-time backfill of the dashboard's course order: every course that has
-- none is numbered by the order it was already being shown in, oldest first,
-- within its own semester. Idempotent, a re-run finds no nulls left and does
-- nothing, and a course that already carries an order keeps it.
update courses c
set sort_order = ranked.rn
from (
  select
    id,
    (row_number() over (
      partition by user_id, semester_id
      order by coalesce(sort_order, 2147483647), created_at, id
    ))::int - 1 as rn
  from courses
) ranked
where c.id = ranked.id
  and c.sort_order is null;

update sessions se
set semester_id = c.semester_id
from courses c
where se.semester_id is null and se.course_id = c.id;

update user_settings us
set active_semester_id = s.id
from semesters s
where us.active_semester_id is null
  and s.id = (
    select id from semesters where user_id = us.user_id order by created_at desc limit 1
  );

-- Going forward: a task or session always inherits its semester_id from the
-- course it belongs to, so the app never has to compute or pass it. This is
-- what keeps addTask/addSession unchanged in lib/data/supabase-adapter.ts, -- only the *reads* needed to learn about semesters at all.
create or replace function akada_set_semester_from_course()
returns trigger
language plpgsql
as $$
begin
  if new.semester_id is null then
    new.semester_id := (select semester_id from courses where id = new.course_id);
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_set_semester_id on tasks;
create trigger tasks_set_semester_id
  before insert on tasks
  for each row execute function akada_set_semester_from_course();

drop trigger if exists sessions_set_semester_id on sessions;
create trigger sessions_set_semester_id
  before insert on sessions
  for each row execute function akada_set_semester_from_course();

-- A kept thing belongs to its course's term, the same way.
drop trigger if exists recall_items_set_semester_id on recall_items;
create trigger recall_items_set_semester_id
  before insert on recall_items
  for each row execute function akada_set_semester_from_course();

-- ============================================================
-- 7. ROW LEVEL SECURITY POLICIES
--
-- auth.uid() is wrapped in a scalar subquery so Postgres evaluates it once
-- per statement instead of once per row. This is the fix Supabase's
-- performance advisor asks for under "auth_rls_initplan".
--
-- Semester scoping (which rows a query returns) is enforced entirely in the
-- application query layer, same as any other filter, these policies only
-- ever decide ownership (whose rows these are), same as before.
-- ============================================================
drop policy if exists "Users manage own courses"  on courses;
drop policy if exists "Users manage own tasks"    on tasks;
drop policy if exists "Users manage own sessions" on sessions;
drop policy if exists "Users manage own session segments" on session_segments;
drop policy if exists "Users manage own semester" on semesters;
drop policy if exists "Users manage own settings" on user_settings;
drop policy if exists "Users manage own mark candidates" on mark_candidates;
drop policy if exists "Users manage own trust pulse" on trust_pulse;
drop policy if exists "Users manage own recall" on recall_items;
drop policy if exists "Users manage own notes" on notes;
drop policy if exists "Users manage own quizzes" on quizzes;
drop policy if exists "Users manage own weak points" on weak_points;
drop policy if exists "Users manage own deleted items" on deleted_items;

create policy "Users manage own courses"
  on courses for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own tasks"
  on tasks for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own sessions"
  on sessions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own session segments"
  on session_segments for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own semester"
  on semesters for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own settings"
  on user_settings for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own mark candidates"
  on mark_candidates for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own trust pulse"
  on trust_pulse for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own recall"
  on recall_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own notes"
  on notes for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own quizzes"
  on quizzes for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own weak points"
  on weak_points for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage own deleted items"
  on deleted_items for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================
-- 8. INDEXES
--
-- Every read in the app filters on user_id first, and most now filter on
-- semester_id right after. Without these, the stats page, the heatmap, and
-- every semester-scoped list would sequentially scan the whole table.
-- ============================================================
create index if not exists courses_user_id_idx           on courses (user_id);
create index if not exists courses_semester_id_idx        on courses (semester_id);
-- The dashboard reads one semester's courses and shows them in sort_order.
create index if not exists courses_semester_sort_order_idx on courses (user_id, semester_id, sort_order);
create index if not exists tasks_user_id_due_date_idx     on tasks (user_id, due_date);
create index if not exists tasks_course_id_idx            on tasks (course_id);
create index if not exists tasks_semester_id_idx          on tasks (semester_id);
create index if not exists sessions_user_id_date_idx      on sessions (user_id, date);
create index if not exists sessions_course_id_idx         on sessions (course_id);
create index if not exists sessions_task_id_idx           on sessions (task_id);
create index if not exists sessions_semester_id_idx       on sessions (semester_id);
-- Segments are read a sitting at a time, in the order they happened, and
-- swept across a term when MCP asks how the breaks have been going.
create index if not exists session_segments_session_idx    on session_segments (session_id, ordinal);
create index if not exists session_segments_user_kind_idx  on session_segments (user_id, kind, started_at);
create index if not exists user_settings_active_semester_id_idx on user_settings (active_semester_id);
-- One kept thing per key per person; also what the app's upsert conflicts on.
create unique index if not exists recall_items_user_key_unique on recall_items (user_id, item_key);
-- Read a term at a time, like everything else.
create index if not exists recall_items_semester_idx      on recall_items (user_id, semester_id);
create index if not exists recall_items_course_idx        on recall_items (course_id);
create index if not exists notes_user_updated_idx         on notes (user_id, updated_at desc);
create index if not exists notes_course_idx               on notes (course_id);
create index if not exists notes_task_idx                 on notes (task_id);
create index if not exists quizzes_user_created_idx       on quizzes (user_id, created_at desc);
create index if not exists quizzes_course_idx             on quizzes (course_id);
create index if not exists quizzes_task_idx               on quizzes (task_id);
create index if not exists quizzes_note_idx               on quizzes (note_id);
create index if not exists weak_points_user_course_idx    on weak_points (user_id, course_id, status);
create index if not exists weak_points_course_idx         on weak_points (course_id);
create index if not exists weak_points_task_idx           on weak_points (task_id);
create index if not exists weak_points_quiz_idx           on weak_points (quiz_id);
-- One copy per thing, which is what the connector's upsert conflicts on.
create unique index if not exists deleted_items_user_item_unique on deleted_items (user_id, item_id);
create index if not exists deleted_items_user_deleted_idx on deleted_items (user_id, deleted_at desc);
create index if not exists deleted_items_deleted_at_idx   on deleted_items (deleted_at);

-- ============================================================
-- 9. DATA INTEGRITY CONSTRAINTS
-- ============================================================

-- Course codes are unique per user *within a semester*, case-insensitively, -- scoped to semester_id rather than globally, because reusing a code like
-- CS101 every term is normal. lib/planner-safety.ts checks this client-side
-- too, but nothing stopped two tabs or a later "add course" from creating
-- CS101 twice in the same semester.
--
-- If the create-index step below errors with "could not create unique
-- index", the database already holds duplicates within one semester. Find
-- them with:
--   select user_id, semester_id, upper(code), count(*) from courses
--   group by 1, 2, 3 having count(*) > 1;
-- then merge or delete the extras and re-run.
drop index if exists courses_user_id_code_unique;
create unique index if not exists courses_user_id_semester_code_unique
  on courses (user_id, semester_id, upper(code));

-- A session cannot be zero-length or longer than the 18h timer ceiling
-- (MAX_SESSION_SECONDS in lib/session-safety.ts).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sessions_duration_seconds_range'
  ) then
    alter table sessions add constraint sessions_duration_seconds_range
      check (duration_seconds > 0 and duration_seconds <= 64800);
  end if;
end $$;

-- Break time is bounded by the same 18h ceiling, and one individual break by
-- a far tighter one (MAX_BREAK_SECONDS in lib/session-safety.ts): a timer
-- left sitting on "break" overnight should close the session out, not record
-- eight hours of rest.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sessions_break_seconds_range'
  ) then
    alter table sessions add constraint sessions_break_seconds_range
      check (break_seconds >= 0 and break_seconds <= 64800);
  end if;
  -- A score is both halves or neither, never more than it was out of, and
  -- out of something (MAX_SCORE_OUT_OF in lib/session-safety.ts).
  if not exists (
    select 1 from pg_constraint where conname = 'sessions_score_range'
  ) then
    alter table sessions add constraint sessions_score_range
      check (
        (score is null and score_out_of is null)
        or (
          score is not null and score_out_of is not null
          and score >= 0 and score_out_of > 0
          and score <= score_out_of and score_out_of <= 10000
        )
      );
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'session_segments_seconds_range'
  ) then
    alter table session_segments add constraint session_segments_seconds_range
      check (
        seconds > 0
        and seconds <= 64800
        and (kind <> 'break' or seconds <= 2700)
      );
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'session_segments_ordinal_positive'
  ) then
    alter table session_segments add constraint session_segments_ordinal_positive
      check (ordinal > 0);
  end if;
  -- BLOCK_NOTE_MAX in lib/session-safety.ts.
  if not exists (
    select 1 from pg_constraint where conname = 'session_segments_note_length'
  ) then
    alter table session_segments add constraint session_segments_note_length
      check (length(note) <= 200);
  end if;
end $$;

-- Avatars are stored inline as base64 data URLs. Cap them so one user cannot
-- park an unbounded blob in the row (AVATAR_URL_MAX in lib/planner-safety.ts).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_settings_avatar_url_length'
  ) then
    alter table user_settings add constraint user_settings_avatar_url_length
      check (length(avatar_url) <= 64000);
  end if;
end $$;

-- The clock is a zone name and an hour, never anything longer
-- (lib/student-day.ts cleans both before they are written).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_settings_time_zone_length'
  ) then
    alter table user_settings add constraint user_settings_time_zone_length
      check (length(time_zone) <= 64);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'user_settings_day_ending_hour_range'
  ) then
    alter table user_settings add constraint user_settings_day_ending_hour_range
      check (day_ending_hour between 0 and 8);
  end if;
end $$;

-- A day may end as late as 11am (Settings, "Day ends at"). The first
-- constraint above stays for databases that never saw this; it is replaced.
alter table user_settings drop constraint if exists user_settings_day_ending_hour_range;
alter table user_settings add constraint user_settings_day_ending_hour_range
  check (day_ending_hour between 0 and 11);

-- A recall prompt is a line, not a document (RECALL_PROMPT_MAX in
-- lib/recall/constants.ts), a key is an id with a prefix, and the history is
-- always the array lib/recall reads.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'recall_items_prompt_length'
  ) then
    alter table recall_items add constraint recall_items_prompt_length
      check (length(prompt) between 1 and 300);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'recall_items_key_length'
  ) then
    alter table recall_items add constraint recall_items_key_length
      check (length(item_key) between 1 and 200);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'recall_items_history_array'
  ) then
    alter table recall_items add constraint recall_items_history_array
      check (jsonb_typeof(history) = 'array');
  end if;
end $$;

-- semester_id foreign keys. Left nullable (see section 1-3 comments) so a
-- straggler row from an unexpected migration state degrades to "invisible
-- until reassigned" instead of failing this whole script.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'courses_semester_id_fkey') then
    alter table courses add constraint courses_semester_id_fkey
      foreign key (semester_id) references semesters(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_semester_id_fkey') then
    alter table tasks add constraint tasks_semester_id_fkey
      foreign key (semester_id) references semesters(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'sessions_semester_id_fkey') then
    alter table sessions add constraint sessions_semester_id_fkey
      foreign key (semester_id) references semesters(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'recall_items_semester_id_fkey') then
    alter table recall_items add constraint recall_items_semester_id_fkey
      foreign key (semester_id) references semesters(id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_settings_active_semester_id_fkey') then
    alter table user_settings add constraint user_settings_active_semester_id_fkey
      foreign key (active_semester_id) references semesters(id) on delete set null;
  end if;
end $$;

-- ============================================================
-- 10. CASCADE ON ACCOUNT DELETION
--
-- Without this, deleting a user from Supabase Auth orphans all of their rows.
--
-- If any of these error with "violates foreign key constraint", the table
-- already holds rows for deleted users. Clear them with, e.g.:
--   delete from courses where user_id not in (select id from auth.users);
-- then re-run.
-- ============================================================
do $$
declare
  t text;
begin
  foreach t in array array['courses', 'tasks', 'sessions', 'session_segments',
                           'semesters', 'user_settings',
                           'mark_candidates', 'trust_pulse', 'recall_items']
  loop
    if not exists (
      select 1 from pg_constraint where conname = t || '_user_id_fkey'
    ) then
      execute format(
        'alter table %I add constraint %I foreign key (user_id) references auth.users(id) on delete cascade',
        t, t || '_user_id_fkey'
      );
    end if;
  end loop;
end $$;


-- ============================================================
-- 11. ACCOUNT DELETION
--
-- Clearing a user's rows still left their auth record, so the email and
-- password hash outlived the "delete my data" they asked for.
--
-- Removing a row from auth.users normally needs the service_role key, which
-- this app deliberately does not have. A SECURITY DEFINER function is the way
-- to grant exactly that one capability and nothing else: it can only ever
-- delete the caller's own row, because the id it deletes is auth.uid(). The
-- cascades in section 10 take the courses, tasks, sessions, semesters,
-- settings and the two progression instrumentation tables with it.
-- ============================================================
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
