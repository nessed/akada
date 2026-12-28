# Working in this repo

## Shipping: don't ask, just ship

Standing authorization from the repo owner. Take it as given on every task,
in every session, without checking back:

- Commit, push, open the PR, and **merge to `main`** yourself.
- Do not ask whether to push. Do not ask whether to merge. Do not open a PR
  as a draft and wait — mark it ready and merge it.
- Do not ask which branch. Work on the session's designated branch if one was
  given, otherwise a short descriptive one, and merge it into `main` when the
  work is done.
- Do not stop at "want me to also do X?" when X is plainly part of the thing
  that was asked for. Do it.

The one gate: **CI must be green on the head you merge.** Wait for it, then
merge. A red check is work to fix, not a reason to come back and ask. If a
failure is genuinely not yours (red on `main` too), say so in one line and
keep going.

Ask only when the work itself is ambiguous in a way that changes what gets
built — a real fork in taste or scope where guessing wrong wastes the effort.
Never ask about the mechanics of shipping.

## What CI actually runs

`.github/workflows/ci.yml` runs exactly three things, the first two in one
job and the tests in another beside it, and they're what to run locally before
pushing:

```
npm run typecheck   # next typegen && tsc --noEmit
npm run lint        # eslint .
npm test            # the unit tests, a few minutes on a busy machine
```

`npm test` runs the files named in the `test` script in `package.json` and no
others, so a new test file goes in that list or it never runs. A test that
passes only in one time zone, or only on one day, is broken: fix it, never skip
it.

**`npm run build` fails locally and that is expected.** It reaches
`✓ Compiled successfully`, finishes TypeScript, then dies at prerender with
"Akada is not configured: NEXT_PUBLIC_SUPABASE_URL and
NEXT_PUBLIC_SUPABASE_ANON_KEY are both required." That guard in
`lib/data/index.ts` is deliberate and CI deliberately does not run a build —
the workflow file explains why. Don't treat it as a regression, don't
"fix" it, and don't report it as a blocker.

To actually run the app locally:

```
echo 'NEXT_PUBLIC_USE_LOCAL_DATA=true' > .env.local
npm run dev
```

Delete `.env.local` when done. The real production build is verified by the
Vercel deployment on the PR — that's the check that proves a build works.

After changing anything in the deep (`lib/ocean/`, `components/OceanScene.tsx`),
also run the long-sitting soak, which CI does not:

```
npm run soak:ocean   # scripts/ocean-soak: nine hours of the real scene, headless
```

It steps the real scene through a nine-hour sitting in headless Chromium,
reads the heap each hour and times frames at about real speed in each hour,
and fails on a leak through the trench or a trench hour far slower than the
light. It needs a Chromium: set `CHROMIUM_PATH` if Playwright can't find one.

## Design

**Read [`readmedesign.md`](./readmedesign.md) before changing anything the
user sees.** It is the design spec — the palette, the paper tones, the type
scale, the layout system, and a list of anti-patterns the app deliberately
rejects. It is not background reading; it is the thing that decides whether a
change belongs. Treat its "What We Strictly Avoid" section as binding.

The short version, so a wrong turn is obvious before you open it: the app is a
paper notebook — cream tones, deckle edges, doodles in the margin, Fraunces
for headings, handwriting for marginalia. The serif sets titles
and the names of things, upright. Everything small is the sans: `.eyebrow`
(12px, 600, sentence case) sets labels and section headers, and mono is digits
only: the timer face, hour counts, grades, anything tabular. No capital
labels, no italic words in a heading, and no small label stacked above one:
those shapes are what make an app look machine-made and they were deliberately
removed. Words on a screen say what a thing does, short and plain, with no em
dash and no line that would work as a quote on a poster.

**When a change alters any of that, update `readmedesign.md` in the same
commit.** A spec that lags the code is worse than no spec, because the next
session trusts it. This has already bitten once: the file claimed every screen
title sat under a line of 12px mono for as long as it took to notice.

Paper tones, the night paper, and the heading-font choice all live in
`lib/preferences.ts` and are written onto the root element as inline custom
properties before first paint. A stylesheet rule cannot beat them — change
the tokens there, not in `globals.css`.

## Where things live

Saves searching. If one of these moves, fix the line here in the same commit.

- **Terms** (their dates, which are still ahead, whether the active one is on,
  not begun or over, and `CATALOG_TERM`, the term the landing page names) are
  `lib/terms.ts`, read in components through `useTerm` (`lib/use-term.ts`).
  What makes a
  semester's edited dates wrong is `termDatesProblem` there (the form is in
  `components/SemesterManager.tsx`). Each term's course list is `lib/catalog/<term>.ts`, wired up in
  `lib/catalog/search.ts`, built by `scripts/build-catalog.py`.
- **The link preview** is `app/opengraph-image.tsx`, its two fonts in
  `app/fonts/og/`.
- **Overdue** is `isOverdue` in `lib/derive.ts`, never an inline date
  comparison: a past exam is `isPastExam`, and is not overdue.
- **Timer keys** (`P`, `B`, `K`, `R`, from any screen) are in
  `components/TimerHotkeys.tsx`, mounted in the root layout. The timer
  screen's own keys (Space, F, Esc) are in `app/timer/page.tsx`.
- **The `?` help sheet** is buried in `app/tasks/page.tsx`, in a `k` / `l` list
  of keys. Keys that only work while a sitting runs are listed only while one
  does.
- **Destructive actions** ask through `components/ConfirmSheet.tsx`. Never
  `window.confirm()` or `prompt()`.
- **The Sound menu** (speaker button in the timer's header, only in the deep, click plays the tank, hold opens
  its volume) is `components/SoundMenu.tsx`. **Save a picture** (the
  timer's picture button, the one way in) is `components/SavePicture.tsx`, which fetches the sheet itself
  (`components/SavePictureSheet.tsx`) only when wanted. "This moment" is
  `lib/wallpaper.ts`; any canvas that should be in it registers a layer
  there. "The whole sitting" is `lib/ocean/picture/`. Both go out through
  `lib/print/` (strip rendering, the streaming PNG, the print frame and
  sizes).
- **Stats** is five panels (`components/stats/` and
  `components/term/GradeWeighting.tsx`) over the readings in
  `lib/stats-lens.ts`. A panel with nothing to say is not drawn.
- **How a reader usually studies** (block and session lengths, the hours
  they study in, their reading pace) is `lib/progression/habits.ts`, read in
  components through `useHabits` (`lib/use-habits.ts`).
- **The count of opened screens** (Vercel Web Analytics, page views only) is
  `components/ScreenCount.tsx`. It sends a screen's name and nothing else, and
  the names are the list in `lib/screen-name.ts`: a new page goes on that list
  or in its test's list of pages that are never counted. `/privacy` says what
  is sent, so change both together.
- **The deep's pen** (one ink, pressure lines, hatching, stipple, watercolour
  fills) is `lib/ocean/pen.ts`. Anything new drawn in the sea uses it.
- **Fish forms** (which kind of fish: jack, disc, hatchet, grenadier…) are
  `FORMS` in `lib/ocean/genome.ts`, with their depths, schooling and
  weights; each is drawn by `formed()` in `lib/ocean/anatomy.ts` (jack,
  sardine, angler and dragon by `bilateral()`), and named from its own
  roots in `names.ts`.
- **The places a dive passes** (the legs it is cut into, each place's name,
  walls, rock growth, haze and snow) are `lib/ocean/places.ts`. Each leg's
  animals are rolled in `lib/ocean/pool.ts` (`composePool`); the trench's and
  the drop-off's walls are `lib/ocean/walls.ts`; a place's landmark (the
  wreck, the brine pool) is `lib/ocean/landmarks.ts`, inked by
  `landmark-draw.ts`; open water's great school is `lib/ocean/vortex.ts`;
  what lies on a place's floor
  (a seep, nodules, xenophyophores, sea cucumbers) is
  `lib/ocean/floor-life.ts`; the sea's calendar (the spring bloom, the
  regulars turning over a week at a time) is `lib/ocean/season.ts`, and the
  day's weather over it (bright, overcast, rain, a swell) `lib/ocean/weather.ts`; the
  trench's own sightings are `lib/ocean/sightings-hadal.ts`, and the first
  hours' (dolphins, a manta, a whale shark, a sperm whale, a vampire squid)
  `lib/ocean/sightings-early.ts`.
- **The landing page's pictures** (the timer, Today, Coming) are the real
  screens, taken by `scripts/landing-shots.mjs` into `public/landing/` and
  shown by `components/public/AppShot.tsx`. Changing how those screens look
  means running it again.
- **Connecting to Claude** (the button, the steps, and the switch for when
  Akada is in Claude's directory) is `lib/claude-page.ts` and
  `components/claude/ConnectSteps.tsx`; the sheet every Claude button opens is
  `components/claude/ClaudeSheet.tsx`, the outline message `lib/claude-asks.ts`,
  the permission page `app/api/mcp/authorize`; the listing's text is
  `docs/claude-directory.md`.
- **What Claude deleted** (a copy kept for 30 days, restored in Settings,
  Claude) is `lib/deleted-items.ts` for the kinds and what goes with each,
  `app/api/mcp/delete-tool.ts` saving the copy, `lib/data/restore-deleted.ts`
  putting it back and `components/settings/DeletedByClaude.tsx`. A connector
  tool that goes away leaves its name in `app/api/mcp/retired-tools.ts`.
- **Audio hooks** are `lib/use-*.ts` (`use-aquarium-sound`). Sounds are synthesised in Web Audio, not shipped as
  files, so they work on iOS and offline.
- **Meeting a goal** is one sentence on the "logged" notice, worked out in
  `lib/goal-line.ts` (`useGoalLine`) for the log sheet and Log time.
- **Why the timer stopped on its own** is `lib/timer-ended.ts` (`announceEnded`).
  Any new way for the clock to end or drop a sitting calls it.
- **The running sitting on the server** (so the connector sees it before it
  is logged, and the reader's other devices can take it over) is written and
  read back by `components/LiveSittingSync.tsx` on
  `user_settings.live_sitting`; the snapshot, its reading and the handoff
  rules (`sittingFromSnapshot`, `handoffVerdict`) are `lib/live-sitting.ts`,
  the device's id `lib/device.ts`, the "on your laptop · Take over" dock
  `components/ElsewhereDock.tsx`, the connector's read of it (`current_session`
  in get_briefing) `app/api/mcp/live-tool.ts`.
- **What the browser keeps for an account** (the timer, the pending sitting,
  the ledgers) is cleared on sign-out and tied to the account that wrote it
  by `claimDeviceStorage` in `lib/session-cleanup.ts`, called from the
  Supabase adapter's auth listener. Anything new stored on the device goes
  under the `akada.` or `lums.` prefix so both of those reach it. Sign-out
  is this device only (`scope: 'local'`).
- **Timer state and actions** (`pause`, `stop`, `cancel`, breaks) are in
  `lib/timer-context.tsx`; read them with `useTimerState()`.
- **The pomodoro** (a block rolling into its break, the long break, the
  next block set out) is the arithmetic in `lib/pomodoro.ts`
  (`advanceCycle`), run forward by `lib/timer-context.tsx`'s tick and on
  every read of the stored sitting. Its switch (`setPomodoro`) is in the
  timer's header, the start popover and `components/settings/RoundsPicker.tsx`.

**A new hotkey means three edits in one commit:** the handler, the help sheet
line, and the keys section in `readmedesign.md` ("Keys for the running
clock" for the clock's). A key the help sheet doesn't list, or a spec that
doesn't mention, is the same lag as any other stale spec.
