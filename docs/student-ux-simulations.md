# Three Pakistani student simulations: Akada from discovery to first study session

Date: 28 December 2026. These are fictional cognitive walkthroughs, not interviews, measured conversion rates, or three real account tests. All student quotations are invented think-aloud dialogue. Backgrounds are scenario assumptions, not claims about Pakistani students generally.

## Evidence and limits

I inspected the live landing page at https://www.akada.study, the `/claude` guide, the mobile signup screen, and the outbound Claude link through its logged-out destination. The Claude guide was checked at 390 × 844 CSS pixels and had no horizontal document overflow. That does not establish complete mobile usability or actual Android app switching.

Authenticated onboarding, prompt copying, permission copy, task import instructions, connection-state handling, and session completion were inspected in repository source. No real account was created, no outline was imported, and no study session was saved. Claude's signed-in warning, consent round trip, free-account entitlement, and import accuracy remain unverified. Repository comments mentioning earlier students are not treated as independently verified research.

Each simulation follows discovery → signup → courses/term → connector decision → import or fallback → first session → next visit. Where the student would abandon, the natural journey ends there; an explicitly assisted continuation explores the remaining experience.

## Simulation 1 — Ayesha: interested, phone first, unfamiliar with Claude

**Scenario:** 18, first-year LUMS student, from Multan and living on campus. Uses WhatsApp, Gmail, the university LMS and occasional ChatGPT. Android phone now; laptop available later. A friend sends Akada in a class group. Has an ECON 100 outline PDF in WhatsApp. Wants to stop missing quizzes, not learn another tool.

1. **Landing.** “Okay, all my deadlines in one place. That's useful.” The LUMS positioning and course examples establish relevance. “Hand Claude your outlines” introduces an unfamiliar name before the explanation further down the page. She interprets Claude as possibly an Akada feature.
2. **Signup.** Name, email and password are familiar. “Does this need my LUMS email?” The `you@school.edu` placeholder can imply a restriction. If email confirmation is required, moving to Gmail is the first context switch. Completion here is assumed for the simulation.
3. **Courses and term.** She searches ECON 100, chooses a section and adds other courses. The source supports automatic addition when a listed section is chosen. She accepts the preselected term after checking it. The weekly goals may surprise her, but the two-hours-per-credit explanation gives them meaning.
4. **Deadlines.** “Hand Claude your course outlines” promises the exact result she wants. “Like ChatGPT” and “free account” help. She selects **Show me how**, which opens the Claude sheet over Today.
5. **Handoff.** “Open Akada in Claude” takes her to a separate login. “Maine account abhi banaya tha — phir login?” She thought she had completed account setup. The guide does explain that Claude is separate, but on the public page that explanation comes after the setup steps. The unfamiliar login is where that information is needed.
6. **Natural ending.** She returns to Akada, closes the sheet, and postpones setup until she has her laptop. She may enter one quiz manually. Akada may retain her as a planner user, but its main advantage has not been experienced. This is a hypothesized abandonment point, not an observed abandonment.
7. **Assisted continuation.** A facilitator clarifies that Claude is a separate AI app, helps her complete the connection, and reminds her to return for the copied message. She attaches the PDF in Claude, pastes the message and submits it. She needs an explicit reminder to return to Akada and check a real deadline; “connected” alone is not success.
8. **First session and next visit.** Assuming import succeeds, she checks one quiz date against the PDF, starts a study block from Today, finishes and saves the log. Tomorrow she can use Today without knowing the word connector. For her next outline, however, she may look for an upload button inside Akada unless the import route remains obvious.

**Learning:** Explain the second app before opening it. Give her a resumable, one-course setup journey. A manual escape route is valuable, but it should not silently become the end of connector adoption.

## Simulation 2 — Hamza: knows ChatGPT, busy, wants the fastest result

**Scenario:** 21, LUMS economics student from Lahore. Uses ChatGPT on a laptop, with no existing Claude account. Has several outline PDFs, while changed deadlines arrive through LMS announcements and class WhatsApp groups. Has ten minutes before leaving for class.

1. **Landing.** “If it reads all these outlines, I'm in.” The outcome is clear and the example makes it credible. “Never type a deadline” creates an expectation of complete automation.
2. **Signup and courses.** He completes the familiar form, picks courses quickly, and checks the term. The course search is a strong fit for this scenario. No actual signup or onboarding completion was performed during this review.
3. **Connector decision.** “Why Claude? I already have ChatGPT.” The comparison explains what Claude is but can also imply that either app will perform the same connected workflow. He needs one short answer: this automatic planner connection is set up through Claude.
4. **Setup.** Because the payoff is large, he persists through a second account and the documented Continue → Add → Connect → Akada password → Allow connection sequence. He will skim explanatory text. If the deep link fails to prefill, the “Nothing filled in?” fallback exposes “Server URL,” a term he has no reason to understand.
5. **Import attempt.** He clicks **Copy the message** and expects the work to begin. The sheet does say to open a new chat and paste it, but copying is only an intermediate action. He attaches multiple outlines because the generated prompt mentions his courses and “read each one,” while the public guide recommends one course at a time.
6. **Incomplete source material.** A quiz is described as “Week 6” and a changed deadline exists only in a WhatsApp message. The prompt correctly tells Claude not to guess missing dates or weights. Therefore the desired outcome is a partial import with unresolved items, not silently inventing a complete term. “Never type a deadline” has overpromised this case.
7. **Natural ending.** Assuming the import works, he sees tasks on Today and considers setup complete. He may miss the separate course-page acceptance of the grading scheme or forget that some dates were unresolved. He starts a block, finishes and saves it. This is a conditional successful simulation, not a verified import.
8. **Next visit.** A professor moves a quiz. “Will Akada update itself?” There is no basis in this reviewed flow to assume automatic LMS or WhatsApp synchronization. He must supply the change. If that distinction is hidden, the planner can feel unreliable even when it is behaving as designed.

**Learning:** Show a completed import as a receipt: what was added, what needs checking, and where to review grading. Make the first run one course. Explain that new announcements must be supplied separately. The continuing value is asking Claude about a planner it can read and update, not just one-time PDF extraction.

## Simulation 3 — Zainab: confident with AI, careful about access

**Scenario:** 22, LUMS senior from Karachi. Uses Claude already, understands that apps can share data, but has never added a custom connector. Uses a laptop and wants control over changes to her courses and grades.

1. **Landing.** “This could save me a lot of setup.” She reads **See how Claude fills it in** before creating an account. The illustrated before/after and data explanation help her understand the benefit.
2. **Signup and courses.** She signs up, verifies her courses and term, and chooses the Claude route. She already has the second account, so her largest obstacle is trust rather than terminology.
3. **Connection.** She expects a permission request. The guide says Claude shows a caution “the same one for every app added from a link.” She wants to know what access means, not simply that the warning is normal.
4. **Domain change.** The live setup link embeds `https://akada.vercel.app/api/mcp` even though she started on `www.akada.study`. “Is this the same Akada?” The mismatch is observed; its effect on her is simulated. It is not proof that authorization fails or that the endpoint is unsafe.
5. **Consent.** The source requires her Akada password again and explicitly says Claude never sees it. That explanation helps. She wants the access summary, recognizable account identity, and cancellation option visible before agreeing. Do not remove the security step merely to shorten onboarding.
6. **Natural ending.** In this cautious scenario, she pauses before allowing access until the unexpected domain is explained. This is a rational trust decision, not lack of digital literacy.
7. **Assisted continuation.** After independently confirming the service identity, she connects, sends one outline, checks the imported dates and accepts the proposed grading scheme on the course page. She starts, finishes and saves a study session. She then asks Claude what to study next: this is where the connection becomes more valuable than an ordinary planner.
8. **Next visit and recovery.** Later she removes Akada in Claude, then tries an Ask Claude action in Akada. The code remembers that she has connected before; it does not establish that the connection currently works. The sheet can therefore show the returning-user prompt while the link is no longer usable. The existing “How to connect” route is useful, but a clear reconnect path would make recovery easier.

**Learning:** Trust needs consistent identity, specific permissions and honest connection state. “Connected before,” “working now,” and “outline imported” are three different facts.

## What the simulations suggest changing first

### 1. Make one successful import the onboarding goal

Use a visible sequence: **Link Claude → Send one outline → Check your deadlines**. Keep progress when users leave for another tab. Only mark each stage complete from evidence appropriate to it. A copied prompt or an old authorization timestamp does not prove an import happened.

Suggested introduction:

> **Let Claude add your deadlines**
>
> Claude is a separate AI app, like ChatGPT. Link it to Akada so it can read your planner and add the deadlines it finds in your course outline. You'll open Claude, allow access, then send one outline. Keep this tab open so you can come back and check the result.

Keep the supported free-account explanation, but verify actual provider eligibility before promising that every new account can complete setup. Do not imply unlimited free usage.

### 2. Resolve the live domain mismatch

Check production site-origin configuration and the intended connector endpoint. Align the public identity where supported and test existing connections before changing a deployed address. If a different hostname is necessary, explain it before the user sees it. This review does not prescribe blindly replacing an endpoint.

### 3. Put trust information beside the outgoing action

Say what access allows in the actual permission scope, which account is being connected, where the Akada password is entered, and how to disconnect. Keep warnings meaningful. Suggested short explanation: “A connector is the link that lets Claude read and update your Akada planner when you ask.” Use the word when it matches Claude's UI, not as the feature headline.

### 4. Give the first import a clear finish

After an import, provide a route to **Review imported deadlines**, identify uncertain or missing dates, and surface **Review grading scheme**. Prefer “Add deadlines from your outline” over absolute promises such as “Never type a deadline.” Keep the existing no-guessing prompt. A review screen is a proposal here, not something verified to exist already.

### 5. Make phone setup resumable and reconnection explicit

Offer a prominent “Continue setup” entry on Today after postponement, retain the chosen course, and keep the next action short. Existing setup drafts and the empty-Today Claude entry are useful foundations. Keep manual entry available. Do not show a current-health claim based only on `claude_connected_at`.

## Strengths to preserve

- Outcome-led landing page and concrete course-outline example.
- “Claude is an AI app, like ChatGPT” explanation and low-jargon setup.
- Prefilled connection link, with advanced fallback tucked away.
- Consistent shared Ask Claude sheet, visible prompt, clipboard failure recovery.
- Manual entry, setup drafts, sensible course defaults and useful empty Today state.
- Prompt instructs the model not to invent dates or weights; grading changes require acceptance.

## Turn these hypotheses into real student evidence

Recruit three students matching the familiarity patterns above; do not show them these scripts first. All three personas are intentionally within the current LUMS positioning. If expansion beyond LUMS is intended, run a separate non-LUMS test: the landing page itself may signal that the product is not for them.

Give each student a fictional course outline with dated work, one ambiguous date and a clearly stated grading scheme. Use test accounts. Task: “Get this course ready for the week, then record a short study session.” Do not mention connectors or explain the interface before they try it.

Record the first point they request help, whether they can explain why Claude is opening, whether they finish one import, whether they find the ambiguous date and grading review, and whether they save their first session. Measure elapsed time during those real tests, not from this written simulation. Separate unaided and assisted completion.

Then introduce one changed deadline and, separately, a disconnected Claude account. Ask them to recover. On the next day, ask them to add another outline without coaching. This tests retained understanding, not just following instructions once.

Use neutral prompts: “What do you expect this button to do?”, “What would you do next?”, “How do you know it worked?” Avoid “Was the connector confusing?” or “Do you trust it?” which lead the student.

For each change, success means the relevant student completes the step unaided and accurately explains the result. Three participants can reveal usability problems; they cannot establish a population conversion rate.

## Source map

- Live pages: `/`, `/auth?mode=signup`, `/claude`; outbound Claude login preserves the prefilled connector URL in its return path.
- `app/page.tsx`: positioning, promises and first-run explanation.
- `app/onboarding/page.tsx`: four steps, course defaults, manual/later paths and sheet handoff.
- `components/claude/ConnectSteps.tsx`: outgoing link, documented steps and manual fallback.
- `components/claude/ClaudeSheet.tsx`: first-use vs returning-use experience and copy/open-chat handoff.
- `lib/claude-asks.ts`: outline prompt and missing-data instruction.
- `lib/claude-page.ts`, `lib/site-url.ts`: connection address construction.
- `lib/use-claude-connected.ts`: historical authorization marker.
- `app/api/mcp/authorize/route.ts`: user-facing consent and password explanation only.
- `components/course/GradeStanding.tsx`: grading proposal acceptance.
- `app/timer/page.tsx`, `components/PendingSessionLogSheet.tsx`, `components/SessionLogModal.tsx`: finish/save sequence.

## Changes following the launch-readiness discussion

The owner confirmed that this launch is LUMS-first; international expansion comes later.
The simulations above describe the inspected baseline, before the following changes:

- Shared connection steps now explain the separate Claude account before opening it and distinguish linking from importing.
- Copy success exposes an explicit Open Claude to paste action and says the message has not been sent. Copy again remains available.
- Outline requests start with one course and provide return links to check dates and review grading. These do not claim a successful import.
- Reconnect instructions remain available even for previously connected accounts.
- The public guide explains how changed LMS/class-chat deadlines reach the planner; the landing-page promise no longer says never type a deadline.

Still requiring a real signed-in launch rehearsal: signup/email round trip, free Claude account eligibility, prefilled connector after login, permission approval, first import, unresolved-date handling, grading acceptance, first saved session and reconnect. The production hostname mismatch also needs deployment-configuration review. The simulated student test plan above remains necessary; code checks cannot substitute for it.

Follow-up: `docs/claude-directory.md` identifies `akada.vercel.app` as the established connector address and warns that moving it requires continuity for existing users. The shared steps now explain that original address when it is the configured endpoint, before students open Claude. The endpoint itself is unchanged. Signup also uses a neutral email placeholder, avoiding the implication that a university email is required. Deployment configuration has not been changed or verified through Vercel access.
