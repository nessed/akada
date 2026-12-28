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

The address below shows as Akada's own in the app only once
`NEXT_PUBLIC_SITE_URL` in Vercel is `https://www.akada.study` and the site has
been redeployed. Supabase's redirect URLs must list it first, or sign-up and
password reset from it go astray.

## Answers for the form

**Connection.** `https://www.akada.study/api/mcp`

**Name.** Akada

**One-liner** (200 characters at most).
Your study planner in Claude. Attach a course outline and every deadline goes in, ask what to do next, log study time, and be quizzed on what you have read.

**Description** (2,000 at most).
Akada is a study planner for university students: what is due in each course, the hours put in, grades, notes, and what you keep getting wrong.

With Akada connected, Claude can:

- Add your courses and set up your term, so an empty account is ready in one message, and change a course's weekly goal later.
- Read a course outline you attach and add every assignment, reading, quiz and exam with its date and weight. Nothing is guessed: what the outline leaves out, Claude tells you.
- Read off how a course is graded and propose it. It counts only once you accept it in Akada.
- Tell you what to do next, how the week stands against your goals, and what you need on the final.
- Log a study session, tick work off, and record marks you got back.
- Quiz you from memory on what you have studied, send a written quiz to Akada, mark it, and keep a list of what you mixed up.
- Save study notes.

You need a free Akada account, from www.akada.study. It takes a few minutes. Course lists with sections are built in for LUMS, and courses at any other university can be added by name.

Claude sees only your own planner. Tools that delete are marked as such, so Claude can ask first.

**Categories.** Education, Productivity (or the nearest offered).

**Documentation.** `https://www.akada.study/docs`

**Privacy policy.** `https://www.akada.study/privacy`

**Support contact.** The address in `lib/contact.ts`.

**Icon.** `public/icon-512.png`

**Slug.** `akada`. Permanent once published.

**Use cases.** Turning course outlines into a dated term plan; deciding what to study next; logging study time; quizzes that are marked, and practice on what went wrong; working out the grade still needed.

**Before connecting.** A free Akada account. Courses can be added from Claude.

**Reads or writes.** Both.

**Authentication.** Required. OAuth 2.0 with dynamic client registration and PKCE.

**Data handling.** The API is Akada's own. No health data, no sponsored content, no payments, no image, video or audio generation.

**Test & launch.** The connector has 45 tools. 43 were run against a full local copy (real schema, real OAuth) in December 2026 and answered; wrong ids and dates came back as explained errors. `add_courses` and `update_course` came after that, and `find_course` and `delete_course` were rewritten. Those four have only their own tests behind them, so run them on a full copy too. The form asks you to confirm you have run them yourself, so use Akada in Claude on the live site first.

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
