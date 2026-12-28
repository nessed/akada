# Listing Akada in Claude's connector directory

Once Akada is listed, a student searches "Akada" in Claude, or presses **Open
Akada in Claude** in the app, then presses Connect. No form.

Submitted by the owner at <https://claude.ai/directory/manage> (any paid Claude
plan), **Submit new**, **MCP connector**. A scan checks it and by default
approves it as a Community connector. It is then listed by pressing
**Publish**. Some submissions also get a person's review, with no fixed time.
Rules: <https://claude.com/docs/connectors/building/submission>, read December
2026.

## Before submitting

Run `supabase/migrations/20261228120000_add_deleted_items.sql` on the live
project. Until then what Claude deletes is gone for good, and the description
below, `/docs` and `/privacy` all promise 30 days.

The address below shows as Akada's own in the app only once
`NEXT_PUBLIC_SITE_URL` in Vercel is `https://www.akada.study` and the site has
been redeployed. Supabase's redirect URLs must list it first, or sign-up and
password reset from it go astray.

## Answers for the form

**Connection.** `https://www.akada.study/api/mcp`

**Name.** Akada

**One-liner** (200 characters at most).
Your study planner in Claude. Attach a course outline and every deadline goes in, ask what to do next, log study time, and be quizzed on your weak points.

**Description** (2,000 at most).
Akada is a study planner for university students: what is due in each course, the hours put in, grades, notes, and what you keep getting wrong.

With Akada connected, Claude can:

- Add your courses and set up your term, so an empty account is ready in one message, and change a course's weekly goal later.
- Read a course outline you attach and add every assignment, reading, quiz and exam with its date and weight. Nothing is guessed: what the outline leaves out, Claude tells you.
- Read off how a course is graded and propose it. It counts only once you accept it in Akada.
- Tell you what to do next, how the week stands against your goals, and what you need on the final.
- Log a study session, tick work off, and record marks you got back.
- Quiz you in the chat, or send a quiz to Akada and mark it. What you get wrong goes on a list of weak points, and comes off it when you get it right.
- Save study notes.

You need a free Akada account, from www.akada.study. It takes a few minutes. Course lists with sections are built in for LUMS, and courses at any other university can be added by name.

Claude sees only your own planner. One tool deletes, and it is marked as such, so Claude can ask first. Tasks, sessions, notes, quizzes and weak points it deletes can be restored for 30 days in Akada, under Settings, Claude.

**Categories.** Education, Productivity (or the nearest offered).

**Documentation.** `https://www.akada.study/docs`

**Privacy policy.** `https://www.akada.study/privacy`

**Support contact.** The address in `lib/contact.ts`.

**Icon.** `public/icon-512.png`

**Slug.** `akada`. Permanent once published.

**Use cases.** Turning course outlines into a dated term plan; deciding what to study next; logging study time; quizzes that are marked, and practice on what went wrong; working out the grade still needed.

**Example requests.** For the form's example prompts. Each works with the tools as they are now.

1. *(with the outline attached)* "Put everything from this ECON 100 outline into Akada: every quiz, assignment, reading and exam, with its date and what it is worth, and how the course is graded." Uses `find_course`, `create_tasks`, `set_grading_scheme`.
2. "What do I have due this week, and what should I start first?" Uses `get_briefing`.
3. "I got 17 out of 20 on Quiz 2 in ECON 100, write it in. What do I need on the final to finish on 85?" Uses `find_course`, `record_grade`, `get_grades`. The course needs a grading scheme the student has accepted.
4. "Log two hours on CS 200 from this afternoon. I did problem set 3." Uses `find_course`, `get_tasks`, `log_study_session`, `complete_tasks`.
5. "Make a ten-question quiz from my notes on chapter 4 and send it to Akada." Uses `list_notes`, `get_note`, `send_quiz`.
6. "I finished the quiz. Mark it and tell me what to go back over." Uses `list_quizzes`, `get_quiz`, `grade_quiz`, `record_weak_points`.
7. "Quiz me on what I keep getting wrong in ECON 100." Uses `find_course`, `get_weak_points`, `resolve_weak_point`, `record_weak_points`.

**Before connecting.** A free Akada account. Courses can be added from Claude.

**Reads or writes.** Both.

**Authentication.** Required. OAuth 2.0 with dynamic client registration and PKCE.

**Data handling.** The API is Akada's own. No health data, no sponsored content, no payments, no image, video or audio generation.

**Test & launch.** The connector has 28 tools: 12 only read, 14 write, and 2 are marked destructive (`delete_items`, and `update_note`, which can replace a note). The list was cut from 45 in December 2026. All 28 were run in December 2026 against a local copy of the real schema with row security, the course refused for having hours in it and the restore included; the sign-in has not been run again since. The form asks you to confirm you have run them yourself, so go through the example requests in Claude on the live site first, then ask it to delete a test task and restore it in Settings, Claude.

**Compliance.** Seven acknowledgments, for the owner to read and tick.

## After it is published

1. Open the listing address and check it: `https://claude.ai/directory/connectors/akada`.
2. Set `DIRECTORY_SLUG` in `lib/claude-page.ts` to `'akada'`. The button goes to the listing, the warning about Claude's own warning goes, and the buttons to press become `CONNECT_PRESSES`' shorter list. Press through it once and fix that list if Claude's names differ.
3. Update the line in `README.md` that says Akada is added from a link.

## Worth settling first

- **The address.** Submit `https://www.akada.study/api/mcp`, with the `www`.
  The bare domain redirects, and a client may not follow a redirect on a POST
  or keep its token across one. `https://akada.vercel.app/api/mcp` keeps
  answering for people who connected there (`originFor` in
  `app/api/mcp/_shared.ts`), so never redirect `/api/mcp` or `/.well-known/`
  on either.
- **Verified review** is Anthropic's choice, not something this form asks for.
  If it comes, a reviewer emails for a test account.
