# Connect Akada to Claude

Akada exposes a remote MCP endpoint that lets Claude add courses to the active semester, find them, and add tasks to them.

## Before connecting

Deploy the current `main` branch to Vercel and set these Production environment variables:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The deployed Akada origin, with no trailing slash. |
| `AKADA_MCP_TOKEN_SECRET` | A random value of at least 32 characters. Keep it stable; changing it invalidates existing connector credentials. |

Redeploy after adding or changing an environment variable.

The user-facing version of this page is `/docs` on the site.

## How the connector signs in

Akada is its own OAuth 2.1 authorization server for `/api/mcp`. Nothing is
stored in the database: every client id, code and token is sealed with
AES-256-GCM under `AKADA_MCP_TOKEN_SECRET` (`lib/mcp-auth.ts`).

| Piece | Where |
| --- | --- |
| Protected resource metadata (RFC 9728) | `/.well-known/oauth-protected-resource/mcp`, also `/.well-known/oauth-protected-resource/api/mcp` and `/.well-known/oauth-protected-resource` for clients that probe |
| Authorization server metadata (RFC 8414) | `/.well-known/oauth-authorization-server`, issuer = the address asked on: `NEXT_PUBLIC_SITE_URL`, or the other production address (`app/api/mcp/_shared.ts`) |
| Dynamic client registration (RFC 7591) | `POST /api/mcp/register`. Only known callbacks: `https://claude.ai/api/mcp/auth_callback`, ChatGPT's (`https://chatgpt.com/connector/oauth/<id>`, `…/connector_platform_oauth_redirect`, `platform.openai.com/apps-manage/oauth`), Gemini's, and `http://localhost` / `127.0.0.1` `/callback` or `/oauth/callback` on any port (Claude Code, Gemini CLI) |
| Authorization + consent | `GET/POST /api/mcp/authorize`. PKCE S256 required. The user must be signed in to Akada, then confirms their password, which starts a Supabase session that only the connector refreshes |
| Token | `POST /api/mcp/token`, form-encoded, public client (`none`). `authorization_code` and `refresh_token` grants |

- **Unauthenticated calls** to `/api/mcp` get `401` with
  `WWW-Authenticate: Bearer resource_metadata="…/mcp", scope="akada.tasks.read akada.tasks.write"`.
- **Audience (RFC 8707).** `resource` is optional, but if sent to authorize or
  token it must be the `/api/mcp` URL, or the answer is `invalid_target`. The
  code and both tokens carry it and `/api/mcp` rejects a token minted for
  anything else. Tokens from before this change carry none and are accepted.
- **Per-user data.** The access token wraps the user's own Supabase JWT, so
  every query runs as that user under RLS and also filters on `user_id`. Each
  call re-checks the JWT with `auth.getUser()` and that it belongs to the
  token's user. The service-role key is never used.
- **Expiry and refresh.** Access tokens live for the shorter of an hour and
  the Supabase session they wrap. Refresh tokens last 30 days and rotate on
  every use, since Supabase rotates the refresh token inside them. A dead
  Supabase session answers `invalid_grant`, which makes Claude reconnect.
- **Scopes.** `akada.tasks.read` alone gets only the tools annotated
  `readOnlyHint`; everything else is switched off for that token
  (`app/api/mcp/scopes.ts`). Claude asks for both.
- **Annotations.** Every tool has a `title`. `get_`/`find_`/`list_` tools are
  `readOnlyHint`, `delete_` tools and `update_note` (it can replace a whole
  note) are `destructiveHint: true`, the rest are `destructiveHint: false`.
  `app/api/mcp/scopes.test.ts` enforces this, and that `/docs` lists the same
  tools with the same hints.
- **Revoking.** Removing the connector in Claude drops its tokens. Deleting
  the Akada account, or ending the user's sessions in the Supabase dashboard,
  kills it server side on the next call.

## Add the connector in Claude

1. In Claude, open **Customize -> Connectors -> Add custom connector**.
2. Enter the MCP server URL:

   ```text
   https://your-akada-domain/api/mcp
   ```

3. Select **Always required** authentication.
4. Select **No client ID -- register one automatically**.
5. Leave Additional request headers empty.
6. Add the connector, click **Connect**, sign in to Akada, and select **Allow connection**.
7. Enable Akada for a chat through the chat's Connectors menu.

Connecting asks you to confirm your Akada password. That gives the connector a
session of its own instead of sharing this browser's, which is what keeps it
signed in. You should only ever have to do this once. Signing out of Akada
normally does not disconnect Claude, but revoking all sessions does.

The connector has 28 tools. What each does, in the words a student reads, is
the list on `/docs` (`app/docs/tools.ts`), which `scopes.test.ts` holds to the
server tool for tool. This page covers what that list does not: inputs, and why
a tool behaves as it does.

| About | Tools |
| --- | --- |
| Courses and tasks | `get_briefing`, `find_course`, `add_courses`, `update_course`, `get_tasks`, `create_tasks`, `update_tasks`, `complete_tasks` |
| Study time | `log_study_session`, `update_study_session`, `list_study_sessions`, `get_weekly_stats`, `get_focus_pattern` |
| Grades | `get_grades`, `set_grading_scheme`, `record_grade` |
| Notes | `save_note`, `list_notes`, `get_note`, `update_note` |
| Quizzes | `send_quiz`, `list_quizzes`, `get_quiz`, `grade_quiz` |
| Weak points | `get_weak_points`, `record_weak_points`, `resolve_weak_point` |
| Deleting | `delete_items` |

In Claude's connector permissions, any tool that writes can be set to **Needs
approval** if you want to review each change before it is made.

**Tools that are gone.** There were 45 until December 2026. A chat opened
before then may still call an old name; it is told, in a sentence, which tool
does the job now (`app/api/mcp/retired-tools.ts`). Those names are not in the
list, so take a tool out by adding its name there.

---

## How the server introduces itself

Three things reach Claude before it calls a single tool, and they are what
turn 28 tools into something that behaves like one planner.

**Instructions.** The `initialize` reply carries a short playbook
(`app/api/mcp/instructions.ts`): what `get_briefing` answers, where ids come
from, the loops and the tool that closes each (a new course, outline in, work
finished, session done, quiz, marks back), what is done in the app
instead, how dates work, and that only what was asked for is deleted. How
Claude should behave belongs here. A tool's description says what that tool
does and nothing about when to reach for it, which is a rule of Claude's
directory, and it is kept short: the whole list is sent with every
conversation. `app/api/mcp/tool-list.test.ts` checks both the wording and that
ids go out as plain strings, not with their pattern.

**`get_briefing` first.** It is registered first so it is the first tool a
client lists. See below.

**Prompts.** `app/api/mcp/prompts.ts` registers six, which Claude shows under
Akada in its **+** menu and Claude Code as slash commands:

| Prompt | Arguments | Needs write scope |
| --- | --- | --- |
| `plan_week` | none | no |
| `study_now` | `minutes` (optional) | no |
| `import_outline` | `course` | yes |
| `test_me` | `course` (optional) | yes |
| `exam_prep` | `course` | yes |
| `log_sitting` | none | yes |

A `course` argument completes from the student's own course codes in the
active semester. The ones that write are not offered on a read-only grant,
where the tools they name are switched off. `/docs` lists them from
`PROMPTS` in `app/docs/tools.ts`, and `prompts.test.ts` fails if the two
disagree.

## The student's day

The server runs in UTC, and the student does not. The app writes two columns
onto `user_settings` from the student's own device, `time_zone` (the IANA
zone the browser reports), whenever it changes, and `day_ending_hour`
(Settings, "My day ends at"), when the student picks one
(`components/ClockSync.tsx`, `lib/day-end.ts`). A browser where no hour has
been picked takes the account's and never writes its own. The connector
turns them back into a date with `lib/student-day.ts`, so a sitting logged at
1am, "this week" on a Monday morning and the briefing all
land on the day the app would put them on.

In order of precedence: the stored clock, then a `date` the model passes, then
UTC. A project that has not run the
`20260927010000_add_student_clock` migration (or the latest `schema.sql`)
simply has no clock and keeps dating in UTC, as it always did.

## Available MCP Tools

### `get_briefing`
- **Title**: Read where the student stands today
- **Annotations**: `readOnlyHint: true`
- **Parameters**: none.
- **What it is**: one read of everything Today knows, on the student's own
  day, joined in the one place the app never joins it (`lib/briefing.ts` does
  the reading; `app/api/mcp/briefing-tool.ts` loads and formats it):
  - `up_next`: what Today's Up next would show (`readUpNext` in
    `lib/up-next.ts`, the same ranking Today runs, on the same record: each
    task's place in its course's list, and each sitting's rest, recovery and
    chain of blocks from `session_segments`, read back the way the app's
    adapter reads them). Usually a task; in the run-up to an exam, when
    nothing on the course's list leads up to it, the course itself, with
    `task` null and `title` reading "Before Midterm I".
    - `why`: in progress, overdue, due today, due soon, high priority with no
      date, and now also exam prep (work lifted into an exam's run-up, or the
      course before its exam), next on the list and due later. The old values
      keep their meaning; in progress now has the ten-minute floor the pick
      has.
    - `reason`: the line Today prints under the title, such as "you were on
      this yesterday · 2 days overdue".
    - `session_minutes`: the length Today's Start offers, before Today
      shortens it to fit what is left of the evening. Until the student has
      enough timed blocks for their usual length to settle (four, in the
      course or across all of them), Today starts from the length last
      picked in the start popover on that device; the briefing cannot see
      that and uses 45 (25 for a first session back after four quiet days).
    - `prepares_for`: the exam or major piece the work leads up to (`id`,
      `title`, `due_date`, `days`), or null.
    - `others`: the two Today offers under Or, each with its own `why`,
      `reason` (one clause), `title`, `session_minutes`, `task` and `course`.
    - Three things Today reads are per device, and the briefing cannot see
      them: what was set aside with Not now, which Or row was put up instead,
      and (before block lengths settle) the length last started. The briefing
      can differ from Today there, and in the evening trim above, and nowhere
      else.
  - `up_next_quiet`: null whenever `up_next` is not. `up_next` is null when
    all the open work, exams aside, is dated more than three weeks out, or no
    work is open. Today is never empty then (its quiet state): it names a
    course worth a session and offers a Start for it, and this carries the
    same thing: `why` (`far` or `nothing-open`; `set-aside` is per device and
    never reaches here), `heading` and `reason` (Today's two lines, "Apart
    from exams, no work is due before 29 Oct." and "MATH 101 is next, for Midterm I"; `reason`
    is null when there is nothing true to say about the course),
    `session_minutes`, `course`, and `prepares_for` when an exam or major
    piece within three weeks is why.
  - `overdue` and `due_this_week`.
  - `coming`: exams and weighted work (`countdowns`), each with its course's
    open weak points, and whether the course has an accepted grading scheme.
  - `week`: hours against each course's goal, how far short, and days since
    each course was last studied; the day's hours and daily goal.
  - `reading_backlog`, `weak_points`, `quizzes_awaiting_marking`.
  - `current_session`: the session on the timer. See below.
  - `loose_ends`: grading proposals waiting to be accepted, courses without a
    scheme, courses with nothing on the list, and whether any exam has been
    entered at all.
  - `about_the_student`: reading pace, sittings, study days and median sitting
    length over 28 days, the last four weeks' hours, and practice paper
    scores per course. So advice is sized to how the student actually works.
  - `suggestions`: up to eight loose ends, most costly first, each naming the
    tool that deals with it. An account with no courses gets one line first,
    saying it is empty and that `add_courses` fills it.
  - `day_known_from` is `device` when the stored clock was used, `utc` when
    there is none yet (with a `day_note` saying so).
- A project without the weak points or quizzes tables still gets a
  briefing; those parts read as unavailable rather than failing the call.

### `find_course`
- **Title**: Find an Akada course
- **Description**: List the courses in the student’s active semester, or search them by code or name.
- **Annotations**: `readOnlyHint: true`
- **Parameters**:
  - `query` (`string`, optional, up to 120 chars): Search query (e.g. `"CS 101"`, `"Intro"`). Left out, every course is listed. A code matches however it is spaced, so `"CS2001"` finds CS 2001, and a code typed in full returns that course alone.
- **Output**: The matching courses in dashboard order, each with `id`, `code`, `name`, `credits` (null when nobody gave them), and `weekly_study_goal_hours`. With no match, a `message` naming the courses there are.

### `add_courses`
- **Title**: Add courses to Akada
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `courses` (`array` of 1-12 objects):
    - `code` (`string`, 1-18 chars): As the university writes it.
    - `name` (`string`, optional, up to 90 chars) and `credits` (`number`, optional, 0-12). For a code in the LUMS course list (`lib/catalog/`) both can be left out and are filled from it. Otherwise a name is needed.
    - `weekly_goal_hours` (`number`, optional, 0.5-40). Left out, it is two hours a credit, the rule onboarding uses (`weeklyGoalForCredits`).
  - `term` (optional): `label`, and `start` and `end` (`YYYY-MM-DD`, both or neither). Dates that are not LUMS's mean another university, so the LUMS list is not used in that call.
- **Output**: `term`, `added` and `skipped` courses (each `id`, `code`, `name`, `credits`, `weekly_study_goal_hours`), `filled_from_lums_list` (codes whose name or credits came from the list), and a `message`.

Which term the courses go into is `lib/term-plan.ts`:
- A term with courses in it stays the term, always. Naming another one is refused, and the reply says it is started in Settings, Semester.
- An Akada with no courses is set to the term named, or the one running or coming next. The blank term the app makes on its own, or an empty one that has ended, is filled in rather than left beside a second one.
- No term at all: one is made and opened the way onboarding does.

The account is marked as set up once a course is in. Without that the app
would send the student through setup, which starts a term of its own and
leaves these courses out of sight.

Codes are compared without spaces, dashes or case, so sending the same courses
again adds nothing. Names are checked before anything is written. Every read
and write is on the student's own token, so row security applies as it does
to the other tools.

### `update_course`
- **Title**: Change an Akada course
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**: `course_id` (UUID), then any of `code`, `name`, `credits` and `weekly_goal_hours`, with the limits `add_courses` has. Only the fields given change: new credits do not move the goal.
- **Output**: the `course` as it now stands, and a `message`. A code another course in the term has, however it is spaced, is refused.

### `create_tasks`
- **Title**: Add study tasks to Akada
- **Description**: Add extracted readings, assignments, or preparation tasks to exactly one active-semester Akada course. A task with the same title and due date as one already on the course, finished or not, is skipped. The same title on another date is a new task.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `course_id` (`string`, UUID): Target course ID in the active semester.
  - `tasks` (`array` of 1-40 objects):
    - `title` (`string`, 1-160 chars): Task name.
    - `due_date` (`string`, optional, format `YYYY-MM-DD`): Explicit due date.
    - `priority` (`"high" | "normal"`, default: `"normal"`).
    - `description` (`string`, optional, up to 5000 chars): Notes that belong with the task, shown in the task reading view.
    - `subtasks` (`array` of up to 50 strings, optional): The pieces of the task, each one a title the student ticks off inside the task. Ids are generated here, and every piece starts unticked.
    - `kind` (`"task" | "reading" | "exam"`, default: `"task"`): What the task is. An exam is what the Coming panel counts down to; a reading feeds the reading backlog.
    - `weight` (`number`, optional, 0-100): What the piece is worth as a percentage of the course, only when the source states it.
    - `pages` (`integer`, optional, 1-10000): How long a reading runs, only when the source gives it.
- **Output**: Structured list of created tasks (`id`, `title`, `due_date`, `priority`, `description`, `subtasks`, `kind`, `weight`, `pages`) and count of skipped duplicates. `already_done` names the skipped ones that are finished, and `message` says how to have one again.

`description`, `subtasks`, `kind`, `weight` and `pages` are columns added by a
later `supabase/schema.sql`, so they are only named in the insert when a
request actually uses them, and then on every row of the batch at once (a key
some rows omit is written as NULL, and three of them are `not null`). A
project that has not re-run the schema keeps creating plain tasks; a request
that asks for notes, pieces or a kind against such a project fails with the
reason rather than quietly saving an exam as a plain task.

The description tells the model two things it kept getting wrong. A midterm
has to be created as an `exam`, or every part of Akada that counts down to one
cannot see it. And finished work is ticked with `complete_tasks` on the task
already on the list, never recorded by creating a second copy marked done,
which leaves the original sitting there as overdue.

### `update_tasks`
- **Title**: Change study tasks in Akada
- **Description**: Patch tasks that already exist in the active semester. Only the named fields change. Both `description` and `subtasks` replace what is there rather than merging, so send the whole value the task should end up with.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `tasks` (`array` of 1-20 objects):
    - `task_id` (`string`, UUID): The task to change, as returned by `get_tasks`.
    - `title` (`string`, optional, 1-160 chars).
    - `due_date` (`string | null`, optional, format `YYYY-MM-DD`): `null` clears the date.
    - `priority` (`"high" | "normal"`, optional).
    - `description` (`string`, optional, up to 5000 chars): Replaces the task's notes.
    - `subtasks` (`array` of up to 50 `{ title, completed }` objects, optional): Replaces the whole list of pieces.
    - `kind` (`"task" | "reading" | "exam"`, optional).
    - `weight` (`number | null`, optional, 0-100): `null` clears it.
    - `pages` (`integer | null`, optional, 1-10000): `null` clears it.
- **Output**: Each changed task with its `id`, `title`, `due_date`, `priority`, `description`, `subtasks`, `completed`, `kind`, `weight`, `pages`, and `course`.

### `complete_tasks`
- **Title**: Tick Akada tasks off
- **Description**: Mark tasks in the active semester as done, or put them back on the list. One statement for the whole set.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `task_ids` (`array` of 1-20 UUIDs): Tasks to change, as returned by `get_tasks`.
  - `completed` (`boolean`, default: `true`): `false` reopens them.
- **Output**: `completed`, plus each task's `id`, `title`, `due_date`, `completed`, `completed_at`, and `course`. A `message` says how many were already that way.

A task already in the state asked for is left alone, by both tools, so ticking
last week's reading again does not move it into this week. Ticking a task the
student had skipped takes the skip off, and its pages count from then on.

Both tools refuse the whole request unless every id names a task the signed-in
student owns in their active semester, checked through the owning course rather
than the denormalized `tasks.semester_id`.

### Notes: `save_note`, `list_notes`, `get_note`, `update_note`

Notes live in the `notes` table (see `supabase/schema.sql`), are not scoped to a semester, and are what the Notes screen reads. `save_note` carries a short form of Markd's format rules (`lib/notes/format.ts`) in its description, so an assistant writes a note in the same shape the copy-paste AI prompt asks for, without the student pasting anything.

- **`save_note`** (`destructiveHint: false`): `markdown` (the whole note, up to 200,000 chars), optional `title` (read off the `#` heading when left out) and `course_id`. Stored with `source: "mcp"`. Returns the note's id, tally of checks and a `url` to open it.
- **`list_notes`** (`readOnlyHint: true`): optional `query` (title or text), `course_id`, `limit` (1-50, default 20). Newest first.
- **`get_note`** (`readOnlyHint: true`): `note_id`. Returns the markdown and `check_questions`: each `[!CHECK]` block's `index`, `question`, `answer` and `result` (`got`, `not_yet` or null).
- **`update_note`** (`destructiveHint: true`, since a replace loses the old text): `note_id`, then `markdown` (replace) or `append` (add to the end), `title`, `course_id` (null unlinks). A rewrite drops results for checks that no longer exist.

Things to ask Claude once it's connected:
- "Make me notes on chapter 3 of this PDF and put them in Akada under ECON 240."
- "Quiz me on my Harrod-Domar note." (reads the checks, asks one at a time, and what was missed becomes a weak point)
- "Add three harder check questions to that note."
- "Which of my notes have checks I keep missing?"

### Quizzes: `send_quiz`, `list_quizzes`, `get_quiz`, `grade_quiz`

Quizzes live in the `quizzes` table (see `supabase/schema.sql`). The assistant writes the quiz as plain text in the format `lib/quiz/format.ts` sets out (`# Title`, numbered questions, `A)`…`F)` options, `Answer: B`, optional `Why: ...`; a question with no options is a written one and carries `Model answer: ...` and optionally `Marks: 3`), and `parseQuiz` in the same file reads it. A short form of the rules is `send_quiz`'s description; text that doesn't parse is refused with every problem listed by question number and the whole format, so the assistant fixes and resends it.

- **`send_quiz`** (`destructiveHint: false`): `quiz` (the text), optional `course_id`, `task_id` (the chapter or reading it tests), `note_id`. A task or note fills in its course. A question that retests a weak point ends with its own line, `Weak point: <id>`, with an id from `get_weak_points`; an id that is not the student's sends nothing. Returns the quiz's id and a `url` (`/notes/quiz?q=...`).
- **`list_quizzes`** (`readOnlyHint: true`): optional `course_id`, `task_id`, `limit` (1-50, default 20). Newest first, with `last_score` and `best_score` (multiple choice), `last_written`, and `awaiting_marking` when the latest sitting has written answers nobody has marked.
- **`get_quiz`** (`readOnlyHint: true`): `quiz_id`. Multiple-choice questions with options, `answer`, `why`, the latest sitting's `last_pick` and `last_correct`; written ones with `model_answer`, `marks`, `student_answer` and any `mark`. Plus `history` of marks.
- **`grade_quiz`** (`idempotentHint: true`): `quiz_id`, `grades` of `{ number, score, feedback }`, one per written question, `score` from 0 to its marks. It marks the latest sitting. Multiple choice is marked by Akada and refused here. When every question tied to a weak point was got right, written ones in full, that weak point is marked fixed and named in `weak_points_fixed`; one missed again since the sitting stays open.

The student takes the quiz in Akada. Multiple choice is marked the moment they hand it in; written answers are kept and wait for `grade_quiz`, and the marks and feedback show on the same page once they land. Every sitting is kept on the quiz (last 30), so `get_quiz` sees it straight after.

Things to ask Claude once it's connected:
- "Here's chapter 5, quiz me on it in Akada, 10 questions, file it under the chapter 5 reading."
- "I finished the quiz, grade it." (list_quizzes → get_quiz → grade_quiz, then goes over the MCQ and written marks together)
- "How did I do on that quiz? Go over the ones I missed."

### Weak points: `record_weak_points`, `get_weak_points`, `resolve_weak_point`

Weak points live in the `weak_points` table (see `supabase/schema.sql`, section 3d, and `supabase/migrations/20260926220000_add_weak_points.sql`). After marking a quiz the assistant writes one item per distinct confusion it found; the rule for "the same confusion" is in `lib/weak-points.ts`: the same `confusion` (either side first, "a vs b" is "b vs a") or a near-identical `summary` in the same course counts again on the existing row (`times_missed + 1`, `last_seen_at` now, reopened if it was fixed) instead of adding another.

- **`record_weak_points`**: `course_id`, optional `quiz_id` and `task_id`, `items` of `{ section, page_ref, summary, confusion?, error_type }`, `error_type` one of concept, assumption, algebra, graph, evidence, command_word, careless. Two items in one call that are the same confusion count once.
- **`get_weak_points`** (`readOnlyHint: true`): optional `course_id` (every course this semester without it), `status` (`open` by default, `fixed`, `all`), optional `section` (takes sub-sections: `1` includes `1.3`), `limit`. Ranked by `times_missed` then `last_seen_at`, each with the quiz and task it came from.
- **`resolve_weak_point`** (`idempotentHint: true`): `id`. Only after the student gets it right on a retest. One marked fixed by mistake is reopened by recording it again.

The student sees them on the course page, grouped by section with a fixed toggle and a two-tap delete, and on Today, the top five per course, when that course has an exam within 7 days.

- "I'm doing the MGMT midterm on Friday, what do I keep getting wrong?"
- "Quiz me on my open weak points for chapter 1."

### `log_study_session`
- **Title**: Log study time in Akada
- **Description**: Record time actually spent on one active-semester course, optionally against a task, with a note about what the sitting covered.
- **Annotations**: `destructiveHint: false`, `idempotentHint: false`
- **Parameters**:
  - `course_id` (`string`, UUID): Target course in the active semester.
  - `duration_minutes` (`integer`, 1-1080): Minutes studied. The ceiling is `MAX_SESSION_SECONDS` in `lib/session-safety.ts`, which the `sessions_duration_seconds_range` constraint also enforces.
  - `date` (`string`, optional, format `YYYY-MM-DD`): Defaults to today. The server clock is UTC, so a student writing up a late-night sitting should pass their own date.
  - `task_id` (`string`, optional, UUID): Must belong to the same course. `sessions.task_id` is only `on delete set null`, so a mismatched pair would otherwise read back as time spent on the wrong course.
  - `note` (`string`, optional, up to 800 chars): `SESSION_NOTE_MAX` in `lib/planner-safety.ts`.
  - `break_minutes` (`integer`, optional): Rest taken during the sitting. Reported separately and never added into `duration_minutes`, because the weekly goal and the run both read that column and would inflate together. Omitted from the insert when it is zero, so the write still runs against a project that has not re-run `supabase/schema.sql`.
  - `score` and `score_out_of` (`number`, or a numeric string like `"1,350"`, optional, both or neither): What a practice paper done in the sitting scored, e.g. `4.5` and `8`. `score_out_of` is above 0 and at most 10000 (`MAX_SCORE_OUT_OF` in `lib/session-safety.ts`), and the score is never more than it was out of, which the `sessions_score_range` constraint also enforces. Half a score, or one that does not add up, is never guessed at and never costs the sitting: the hours are logged without it and `message` says why. Only named in the insert when given, so a sitting without one still writes on a project that has not re-run `supabase/schema.sql`, and one with a score there is written again without it.
  - `second_session` (`boolean`, optional): `true` only when the student did two sessions alike in every detail.
- **Output**: The session's `id`, `date`, `duration_minutes`, `duration_seconds`, `break_minutes`, `note`, `task_id`, and `course`, plus `score` and `score_out_of` when it had one.

The same course, day, minutes, task, note, break and score sent again within
ten minutes of being logged is read as the same call sent twice: nothing is
written, and the reply is the session already there with `already_logged: true`
and a `message` that says to send it again with `second_session: true` if there
really were two.

`semester_id` is filled by the `sessions_set_semester_id` trigger in
`supabase/schema.sql`, exactly as the app's own `addSession` relies on.

### `current_session`, in `get_briefing`
- **Where it comes from**: the timer lives in the browser, so the app writes a snapshot of the running sitting onto `user_settings.live_sitting` (jsonb) when it starts, is paused or resumed, a break starts or ends, a block's note is written, or it stops, and every ten minutes while it is open (`components/LiveSittingSync.tsx`, `lib/live-sitting.ts`). It writes null once the sitting is logged or discarded, and a device only ever clears what it wrote itself, so a phone opened with nothing on the clock never wipes the laptop's sitting. The snapshot carries when the stretch in progress started counting, so the server works the time out to the second rather than reporting the last write.
- **Output**: `current_session`, null when nothing is on the clock, otherwise its `state` (`focus`, `break`, `paused`, or `stopped` when it waits on the log sheet), `course`, `task`, `date`, `started_at`, `focus_seconds`/`focus_minutes` and `break_seconds`/`break_minutes` (breaks never counted as focus), `current_stretch_seconds` and its target, `blocks_done`, `breaks_taken`, `block_notes`, `last_synced_at`, and `quiet`. `quiet` means the app has not written for 25 minutes: the page was likely shut, and the figures are as of `last_synced_at` rather than run on through hours nobody saw. A snapshot two days old is not reported at all.
- `get_briefing` counts its focus in the week's and today's hours the way Today does (never in the pick). The sitting is not a session: the app logs it when the student finishes, so it must never be logged again through `log_study_session`.
- Needs `supabase/migrations/20261013090000_add_live_sitting.sql` (or a re-run of `supabase/schema.sql`). Without the column the app's write is a quiet no-op and the briefing reports nothing on the clock.

### `update_study_session`
- **Title**: Fix a study session's note in Akada
- **Description**: Fix or rewrite the note on a session that is already logged. For logging a new sitting, use `log_study_session`.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `session_id` (`string`, UUID): The sitting to change. It comes back as `id` from `log_study_session`, and on each row of `list_study_sessions`.
  - `note` (`string`, up to 800 chars): Replaces the whole note, same ceiling as `log_study_session` (`SESSION_NOTE_MAX` in `lib/planner-safety.ts`). An empty string clears it.
- Only the note is ever written. Date, minutes, break, task and score stay as they were logged.
- Ownership is checked the way the task tools check it through `loadOwnTasks`: the row has to carry the student's `user_id`, and its course has to be in their active semester. A session that does not exist, belongs to someone else, or sits in another semester gets the same error rather than a silent no-op, and the update itself repeats the `user_id` filter.
- **Output**: The updated session in the same shape `log_study_session` returns (`id`, `date`, `duration_minutes`, `duration_seconds`, `break_minutes`, `note`, `task_id`, `course`, plus `score` and `score_out_of` when it has one), and a `message`.

### `get_weekly_stats`
- **Title**: Read an Akada study week
- **Description**: How one week went: hours per course against each course's weekly goal, and tasks closed inside the week.
- **Annotations**: `readOnlyHint: true`
- **Parameters**:
  - `week_offset` (`integer`, -12 to 0, default: `0`): 0 for this week, -1 for last week.
  - `course_id` (`string`, optional, UUID): Narrow every figure to one course.
- **Output**: `week` (`from`, `to`, `offset`), per-course `hours_logged` / `break_hours` / `weekly_study_goal_hours` / `goal_met`, `totals`, and the titles closed that week.

`hours_logged` is focus only. `break_hours` sits beside it and never moves
`goal_met`: a goal is met on time worked.

Monday-first, matching `weekBounds` in `lib/derive.ts`, so a number read here
and a number on the Stats screen agree.

### `get_focus_pattern`
- **Title**: Read Akada study habits
- **Description**: How the student studies rather than how much. Block lengths, how often a block runs to the end of what it was set to, how long breaks run against how long they were meant to, how much focus comes before the first break, and when in the day the work happens.
- **Annotations**: `readOnlyHint: true`
- **Parameters**:
  - `days` (`integer`, 1-180, default: `28`): How far back to read.
  - `course_id` (`string`, optional, UUID): Narrow to one course.
- **Output**: `window`, `totals` (sittings, focus hours, break hours, break share), `blocks` (count, average, median, longest, how many had a set length, how many ran to the end, completion rate), `breaks` (the same plus `ran_over`, `overrun_rate` and `avg_overrun_minutes`), `rhythm` (focus before the first break, blocks per sitting, focus-to-break ratio), `by_hour`, `by_course`, and `recent_sittings`.

`recent_sittings` is what each block actually covered, written by the student
on the break straight after it: newest first, capped at 20, and only sittings
where at least one block was written about. It is what lets a question about
rhythm and a question about content be answered together. The last block of a
sitting has no break after it and so never appears; the session's own note
covers it.

Reads `session_segments`, which the timer writes for a sitting it ran through
continuous mode. Time logged after the fact contributes its totals but has no
chain, so `sittings_with_a_recorded_shape` is normally lower than
`totals.sittings`. On a project that has not re-run `supabase/schema.sql` the
table is absent; the tool returns the totals it can and says so rather than
failing the call.

`avg_overrun_minutes` is the figure a break total on its own can never give:
negative means breaks are habitually cut short, positive means a five-minute
break is really a nineteen-minute one.

### `get_grades`
- **Title**: Read a course’s grading and marks
- **Annotations**: `readOnlyHint: true`
- **Parameters**:
  - `course_id` (`string`, UUID).
  - `target_percent` (0-100, optional): the course mark being aimed for.
  - `solve_for` (optional): one unmarked component, e.g. `"Final"`. Needs `target_percent`.
  - `assume_percent` (0-100, optional): with `solve_for`, how the other unmarked pieces are assumed to go. Defaults to the exact average so far.
- **Output**: `schema_version` (`akada.grades.v1`), `course`, `accepted` (`components` with their marks, `basis`, `drop_rules`), `pending` (a proposal, or `null`), `standing` (as `record_grade` returns it), `floor_percent` (nothing else scores), `ceiling_percent` (everything left comes back full), `outstanding` components, `target` (`needed_average_percent`, `status`), `solve_for` (`needed_percent`, `needed_score` out of the component's `out_of`, `status`), and a `message`.

`accepted` is what the app projects from. `pending` is a scheme proposed by
`set_grading_scheme` that the student has not accepted yet, and nothing in Akada
reads it. A course with no accepted scheme still answers how it stands; only a
target is refused.

`status` is `secured`, `reachable` or `out_of_reach`. Needed values are not
clamped: 112% is how "cannot be reached" is said. The maths is
`gradeProjection` in `lib/derive.ts`, built on the same `gradeStanding` the
course card uses, drop rules included. Akada never assigns letters, so the tool
description tells the model to take an A-'s cutoff from the course outline or
ask for it.

### `set_grading_scheme`
- **Title**: Propose how an Akada course is graded
- **Description**: Record how a course is graded, read off an outline or syllabus the student has attached. Writes a **proposal**, not a live scheme.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `course_id` (`string`, UUID): The course this scheme belongs to.
  - `components` (array, 1-40): `label` (1-120 chars), `weight` (0-100, a percentage of the course), and optional `group` shared by items a drop rule covers.
  - `basis` (`"absolute" | "relative"`): A fixed scale, or curved against the class.
  - `drop_rules` (array, up to 20, default `[]`): `group` and `keep`, e.g. `{ "group": "quizzes", "keep": 6 }` for "best 6 of 7".
  - `note` (`string`, up to 600 chars): Anything the outline was vague or silent about. Shown to the student under the rows.
  - `source` (`string`, up to 200 chars): Where it came from, e.g. the outline's file name.
- **Output**: `proposed: true`, the `course`, the `components` / `basis` / `drop_rules` as stored, `total_weight`, and a `message` telling the model to send the student to the course page.

Example, for seven quizzes where the best six count:

```json
{
  "course_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "components": [
    { "label": "Quiz 1", "weight": 5, "group": "quizzes" },
    { "label": "Quiz 2", "weight": 5, "group": "quizzes" },
    { "label": "Midterm", "weight": 30 },
    { "label": "Final", "weight": 40 }
  ],
  "basis": "absolute",
  "drop_rules": [{ "group": "quizzes", "keep": 6 }],
  "note": "The outline does not say whether the final is cumulative.",
  "source": "MATH 101 outline.pdf"
}
```

#### Nothing is projected until the student accepts

`set_grading_scheme` writes to `courses.grading.pending`. It never touches
`courses.assessments`, and `gradeStanding` in `lib/derive.ts` reads only the
accepted scheme, so a proposal cannot move a number on any screen. The course
page shows it with **Accept** and **Discard**; accepting copies it across and
clears the proposal, discarding only clears it. Calling the tool again
replaces an unaccepted proposal and leaves an accepted scheme alone.

This is also why the tool description tells the model to send the student to
the course page rather than reporting the grading as saved.

#### Where the prompt comes from

The student does not write the prompt. **Ask Claude to read the outline**
on the course page copies `outlinePrompt` from `lib/claude-asks.ts`, the same
message every outline button uses. It names the course by its code, never an id
or a tool, asks for the deadlines and the grading together, and tells the model
to ask for the outline if it cannot see one. A model that
starts from the course code alone produces a scheme that looks plausible and
is invented, which is the failure this whole path is shaped to avoid.

#### Drop rules

A rule naming a group no component is in, or keeping more items than the group
holds, is rejected with a message rather than written, because either would
silently do nothing and the student would have no way to see why.

A group's total is the `keep` heaviest pieces in it, so seven 5% quizzes
keeping six come to 30%. Which piece is dropped is decided by score, worst
first, among the pieces that have come back, so the lowest marks already in
are the ones dropped. One mark always stays counting, and any drops left over
come off the pieces still to come.

### `get_tasks`
`get_tasks` takes, beside `course_id` and `include_completed`:
- `due_after` / `due_before` (`YYYY-MM-DD`, both inclusive). Either one leaves out tasks with no due date.
- `priority` (`"high" | "normal"`) and `kind` (`"exam" | "reading" | "task"`).
- `limit` (1-100, default 100), applied after sorting.
Tasks come soonest first, undated ones last.

Filtering happens after the same `select('*')` read the app makes, so a
project without the `kind` column still answers. When a filter is set,
`meta.filters` echoes it; when `limit` cut the list, `meta.matching` says how
many matched before it.

### `record_grade`
- **Title**: Record marks in Akada
- **Description**: Write marks the student got back into one course's **accepted** grading scheme, e.g. 17/20 on Quiz 3.
- **Annotations**: `destructiveHint: false`, `idempotentHint: true`
- **Parameters**:
  - `course_id` (`string`, UUID).
  - `grades` (array, 1-40): `component` (the label from `get_grades`), `score` (a number, or `null` to clear a mark), optional `out_of` (defaults to what the component holds).
- **Output**: `recorded`, the course's `components`, and a `standing` block: `percent_so_far` (out of what is marked, as the course card reads it), `secured_percent` (out of the whole course), `marked_weight`, `unmarked_weight`, `total_weight`, `basis`, and the labels a drop rule is currently leaving out.

A label is matched exactly first, then by containment ("final" finds "Final
exam"), and one that matches more than one component is refused rather than
guessed. Every mark is checked through `cleanScore` before anything is written,
so one bad mark writes none. All of a course's marks are one column, so they are
written only if they are still the ones that were read, and read again if not:
several calls at once each keep their mark. A course with only a pending proposal is refused
until the student accepts it.

### `list_study_sessions`
- **Title**: List Akada study sessions
- **Annotations**: `readOnlyHint: true`
- **Parameters**:
  - `course_id` (UUID, optional).
  - `from`, `to` (`YYYY-MM-DD`, optional, both inclusive): the session's own `date`, which is the student's calendar day it was logged on. `from` later than `to` is refused.
  - `limit` (`integer`, 1 to 200, default 50).
  - `cursor` (`string`, optional): `next_cursor` from the previous page. Send the same filters with it.
- **Output**: `sessions`, newest first, each `id`, `date`, `duration_seconds`, `note`, `course` (`id`, `code`, `name`); `meta` (`total` matched across all pages, `count` on this page, and the `course_id`, `from` and `to` it was read with); and `next_cursor` only when there are more.

Only the student's own sessions in the active semester, and a `course_id`
outside it is refused. The cursor is a keyset on date, then `created_at`, then
id, so a session logged while paging back does not shift later pages.

### `delete_items`
- **Title**: Delete from Akada
- **Annotations**: `destructiveHint: true`
- **Parameters**: `kind` (`task`, `study_session`, `note`, `quiz`, `weak_point` or `course`) and `ids` (1-20 UUIDs from the matching read).
- **Output**: `deleted` (what went, enough to name it), `restorable`, and a `message`.

All or nothing: one id that is not the student's, or a task or session from
another semester, and nothing is deleted.

**What it deletes can be restored for 30 days**, in Settings, Claude ("Deleted
by Claude"). A copy of each row goes to `deleted_items` first, with a session's
blocks and the ids of whatever pointed at it, and only then is the row deleted.
If the copy cannot be saved, nothing is deleted. Restoring puts the row back
under its own id, so restoring twice cannot make two; one whose course is gone
says so. Copies past 30 days are removed as new ones come in and when Settings
reads the list, since a free project has no scheduled jobs.

The table is `supabase/migrations/20261228120000_add_deleted_items.sql`, also in
`supabase/schema.sql`. Until it has been run, a delete is permanent and the
reply says so.

**A course** is not kept, so it is deleted only while there is nothing in it
that cannot be put back. With study sessions or marks logged, or with the timer
running on it, nothing is deleted: the reply says how many hours, marks and
tasks would go and that the student can remove it in Settings, Courses. Asked to
"remove it", Claude used to wipe the course and its hours without saying they
were there, and the approval prompt does not show them either. Tasks and weak
points go with the course row in the database, so a failure leaves everything as
it was; notes and quizzes stay, unfiled.
