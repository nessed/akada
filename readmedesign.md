# Akada. UI & Aesthetic Design Choices

This document outlines the core visual philosophy, UI elements, and styling choices behind the Akada Study Planner. The app is designed to feel like a "quiet place to study"-minimalist, organic, and distraction-free, mimicking the tactile feel of a high-quality physical notebook.

## 🎨 Visual Philosophy & Aesthetic
Akada's design moves away from the stark, high-contrast flat designs typical of modern software. Instead, it leans into a **warm, organic "notebook" aesthetic**. It feels tangible, calming, and personal, utilizing soft paper tones, ink-like typography, and soothing pastel accents.

### 🚫 What We Strictly Avoid (The Anti-Patterns)
To maintain the soul of the app, we actively reject standard SaaS UI/UX "best practices" that add noise, urgency, or digital clutter. If an interface element wouldn't look right drawn with pen and highlighter on premium paper, it doesn't belong here:
- **No Heavy UI Chrome:** We avoid thick borders, solid-filled high-contrast buttons (except for the single primary timer action), and harsh drop shadows. Elements should feel like light pencil marks or faint highlighter on a page.
- **No Over-Explaining, after the first time:** We avoid explicit, wordy labels (e.g., "0.0h logged out of 9h goal") on the screens a reader lives in. But a quiet screen only works for someone who already knows it, and for a long time this rule was read as "never explain anything", which left every new reader to find the app out by poking. A thing is explained **once, in place, the first time a reader meets it**, and then it goes quiet for good. See "Explained once".
- **No Clutter & Cramping:** Generous whitespace is a strict requirement. We do not compress or compact elements just to fit more on a screen. 
- **No Alarmist Indicators:** We avoid bright red badges, aggressive error alerts, or high-contrast strikethroughs. For example, completed tasks gently fade, and overdue items use muted tones rather than screaming for attention.
- **No Label Over a Heading:** A small label stacked above a large serif title is the shape every generated app arrives in, whatever face the label is in. A heading stands on its own. The date, the week and the counts sit beside a screen title as one plain muted line. Mono is for digits.
- **No Capital Labels, Italic Words in Headings or Coloured Full Stops:** `.eyebrow` is sentence case. A heading is upright all through and ends without a stop in another colour.
- **No Lines That Try to Sound Wise:** Say what it does. Short, common words. If a line would work as a quote on a poster, cut it. No em dashes, no "X, not Y", no film or craft comparisons, no praise. Nothing a student can read mentions the database.
- **No Generic Dashboard Components:** We avoid typical software widgets like text-heavy progress bars, thick tab underlines, or loud "empty state" placeholder blocks.

## 🖌️ Color Palette
The color system is heavily curated to resemble premium paper, ink, and mild highlighters.

### Core Foundation (Paper & Ink)
The foundation is not one palette but four, the **paper tone** a reader picks
in Settings › Look & feel, plus the `Night` paper. **The app ships on `Night`**: a new
reader, or anyone whose stored record names no tone, lands on the dark page,
and the manifest's `theme_color` is its ground. `Paper`, `Warm`, `Stone` and
`White` are the daylight alternatives, one tap away in Look & feel. Every value
below is the `Paper` tone, the reference the others are described against. The
authority for all of them is `PAPER_TONES` in `lib/preferences.ts`; `Paper` is
mirrored into `:root` in `globals.css` only as the no-script fallback, since
the bootstrap script writes the chosen tone (night by default) before first
paint.

- **Backgrounds (`bg`, `bg-tint`, `paper`, `paper-2`, `desk`)**: `#F5F1E8`,
  `#EDE7D8`, `#FBF8EF`, `#F7F3E6`, `#E8E2D5`. `desk` is what the page lies on
  at desktop widths, under the rail (see Layout). Warm cream throughout, cards are a lighter cream, not
  white. True `#FFFFFF` appears only in the `Stone` and `White` tones.
  `bg-tint` is the wash a selection, a hover or a progress track is filled
  with. Most of those are drawn on a `paper` card
  rather than on the ground, so a tone's tint has to stay a readable step off
  its `paper`, in whichever direction its ink lies.
- **Lines (`line`, `line-soft`, `line-strong`)**: `#DDD6C2`, `#EAE4D3`,
  `#C9C0A8`. Borders and dividers resemble the faint ruled lines of a notebook
  rather than harsh digital borders.
- **Text (`ink`, `ink-soft`, `muted`, `muted-soft`)**: `#1A1714`, `#4B4640`,
  `#6A6456`, `#807969`. Instead of pure black, text relies on deep, warm
  charcoals, mimicking pen ink and reducing eye strain. `muted` carries every
  label and caption and reaches 4.5:1 on every ground of every tone (4.56 at
  the lowest, on the `Warm` desk; 4.74 on `Night`). `muted-soft` does not, so
  it is for icons, marks and rules and never for words.
- **Primary (`primary`)**: resolves to `ink`. The "Sage" accent in Look & feel
  swaps it for the sage pastel.

### The Pastel Highlighter Palette
For course categorization and tags, Akada uses a beautifully crafted palette of muted pastels. Each color is paired with a soft "tint" version used for backgrounds, while the strong value is used for borders, rules and marks. It is never the colour of a word: on cream a pastel reads at 1.5 to 2:1, so a course's name is ink with the course's mark beside it.

`PASTEL_PALETTE` in `lib/utils.ts` is the source of truth, it is what a course
is actually coloured with. The `--sage`…`--mauve` variables in `globals.css`
mirror it exactly, for the places that need a pastel without owning a course.
If the two ever disagree again, `lib/utils.ts` wins.

The strong value below is the course's colour and is the same object on every
paper. The **tint is not**: it is a wash derived from a page, and the night
paper needs a different one, so nothing paints with the hex a course record
stores. Fill through `resolveTint(color, tint)`, which hands back the
`--sage-tint`…`--mauve-tint` custom property for that pastel; the stored hex
is only ever read to recognise which pastel was meant. Painting with it
directly is what left the night page covered in near-white blocks with cream
writing on them.
- **Sage**: `#A8B89B`
- **Rose**: `#D4A5A5`
- **Lavender**: `#B5A8C9`
- **Peach**: `#E2B594`
- **Sky**: `#A8BCC9`
- **Clay**: `#C99B7E`
- **Butter**: `#D9C58C`
- **Mint**: `#9FC1B0`
- **Slate**: `#9AA3AB`
- **Mauve**: `#B89BAA`

### The Alarm Ramp (muted terracotta, never red)
Two semantic ramps carry everything the interface would otherwise say in red.
They are warm clays, and that is the point, see "No Alarmist Indicators".
- **`warn` / `warnSoft` / `warnTint`**: `#9C4A2A`, `#7D5F28`, `#F4ECDC`. The
  quiet tone: an overdue date, a course that has gone untouched.
- **`priority` / `prioritySoft` / `priorityTint`**: `#9B4A3B`, `#9B4F36`,
  `#F4DCD2`. Inline errors, high-priority tasks, destructive affordances.

## 🖋️ Typography
Typography in Akada blends modern readability with classic literary elegance.
- **Sans-Serif (`Inter`)**: Used for the majority of the UI, providing clean, highly legible structure.
- **Serif (`Fraunces`)**: Applied to headings, quotes, or focal points to give the application an elegant, editorial, and sophisticated character. It is the default; **Cormorant Garamond**, **Lora** and **Merriweather** are selectable in Look & feel and swap in through `--font-serif`, so no component names a family.
- **Monospace (`IBM Plex Mono`)**: Digits only, the timer face, hour counts, grades and anything tabular. It replaced JetBrains Mono, which is a code editor typeface and read like one on paper; Plex carries the same `0.600em` character advance, so the swap moved nothing. Its x-height is lower (`0.516em` against `0.550em`), which is why the handful of labels under 11px are set half a pixel larger than the face they replaced. Mono never sets prose.
- **Handwriting (`Caveat`)**: Reserved for marginalia, the `HandNote` primitive and the `.font-hand` utility. At most one note a page, and only where it points at something. Never for UI text. It is not preloaded: it is 75 KB, and the public pages have no hand notes.

### The Eyebrow
One caption spec, `.eyebrow` in `globals.css`: 12px, 600 weight, sentence
case, no tracking, `muted`. Section headers, field labels, course codes and
"Wk 17" all use it. It was 10px in capitals with wide tracking, which was hard
to read at arm's length and is the first thing people name when they say a
screen looks machine-made. It sits in `@layer components`, so a colour set
alongside it still wins. Nothing sets it in mono. `.stamp` follows it: 11px,
600, sentence case, in a thin box.

### The icon

The brand glyph is the ribbon bookmark with Fraunces' italic A in it, the
same mark `AkadaMark` draws in the app. The icon files draw it solid: a ribbon
of ink with the A cut out of it, because a 1px outline and a thin letter turn
to mush at the 16px a browser tab gives it. The A is the real Fraunces glyph
as an outline, never `<text>`, so the tab does not fall back to Georgia.

- `public/icon.svg` is the **tab favicon**. Transparent, and it follows the
  browser's own scheme through `prefers-color-scheme`: an ink ribbon on a
  light tab strip, the night paper's cream ribbon on a dark one.
- `public/app-icon.svg` is the **installed-app tile**, full bleed on the night
  ground (the tone the app ships on), with the mark inside the maskable safe
  zone. The PNGs are rendered from it by `scripts/build-icons.mjs`; rerun
  that after changing it.

### The link preview

`app/opengraph-image.tsx`, drawn on the `Paper` tone: the ribbon mark, "Every
deadline this semester, on one page.", and a short "Due soon" list with dates
and course marks. It uses Fraunces and Inter from `app/fonts/og/`, since the
image renderer cannot read the app's variable fonts. What it says has to be
true of the app a visitor then opens.

### Type scale
Two title tiers, so a screen title is recognisable as one:
- **Screen title**, `text-[36px]` at `tracking-[-0.025em]`, serif, dropping
  to `32px` on phone.
- **Section heading**, `text-[17px]`/`text-[20px]`, serif medium.

Every screen title is this size, Stats and the Record included. With it goes
one line carrying the date, the week and the counts, in the sans at `13.5px`,
muted. The serif sets titles, task and course names and the recall question;
everything small is the sans, upright.

Scales the desktop screens are built on: type 11 / 12 / 13 / 13.5 / 14 /
17 / 20 / 28 / 36, plus half-steps at 9.5 / 10.5 / 11.5 where mono labels needed
them back; space 4 / 8 / 12 / 16 / 24 / 32 / 48; radii 4 for marks, 10 for
fields and buttons, 14 for the few things that still float (popovers,
sheets). Hit targets are 40px, 44px under a finger, and a task row is 48px.

### Layout: the rail and the sheet
The app is one design read at two widths.

Below `md` it is the sheet it has always been: a centred column, `BottomNav`
along the bottom, and the timer dock floating at the top while a session runs.
**The bar never changes on the reader**: Today, Tasks, Courses, Study, Stats,
always in that order. It used to put Courses in the fifth slot until the
first session and then swap it for the Record, so the tab a reader had just
learned moved; it also lit Today on a course page. The Record is reached from
Stats ("The record →") and from the Next Mark line on Today, which links to
it, and on `/stamps` the bar lights Stats, the page it hangs off. The rail on
a wide screen still leaves the Record out until the first session
(`useRecordEarned`, read off the sessions, true while they load so it never
blinks for someone who has them), since it has a row to spare and a list that
grows is not a tab that moves.

At `md` and above a **232px rail** takes over and both of those hide
themselves. The rail is **the margin of the page**, where the contents and
the tabs get written. There is no line between it and the page. The rail sits
on the **desk** (`--desk`, a step darker than `bg`, one per paper tone in
`PAPER_TONES`), and the page is a sheet lying over it (`.page-sheet`): it runs
to the top, the foot and the right edge, and only the edge over the rail
curves, 22px, with a soft shadow falling onto the desk. On daylight paper the
edge of a second sheet shows 4px under that curve. On the night paper a shadow
disappears into the dark, so the desk goes near black and the edge is a lit
hairline and a deeper shadow instead, with no second sheet (`--sheet-shadow`
in `NIGHT_TOKENS`). The sheet follows `--rail`, so it slides with the rail
when that folds. It is fixed behind the content at z-index 0 and the content
is only positioned after it, never given a z-index, so a popover or sheet
opened from the page still rises over the rail. Phone has no desk: the page
is the whole screen, as it always was.

- **The six screens** are words in the serif at 15px (so they follow the
  heading font), the same face as the titles they lead to, with no icons. The
  screen you are on is swiped with the yellow `.hl`, drawn in quickly
  (`.hl-draw-quick`, 0.35s) whenever the screen changes; a pointer draws the
  pencil underline a task title draws; the keyboard gets a thin ink ring, the
  task list's cursor. Three marks, never confused. A course page swipes its
  course and leaves Courses in ink, so a page has one mark. Tasks carries the
  open count in mono.
- **The courses**, in the order they were dragged into, each a 3px spine in
  its colour with its code and open count. A press and hold on a spine lifts
  it, through the same `ReorderList` the dashboard's own course cards use,
  writing the order both read (`reorderCoursesOptimistic`); the shared
  `<ol>` reserves 18px on the left for the grip, and each row is pulled back
  by that much with a negative margin so nothing shifts against the icons
  above it. The one you are on is swiped in its
  own tint, as on the Tasks filter. A sitting on the clock puts a 6px dot in
  the course colour pulsing on `tick` on its row; the rail never draws a
  second clock. Pointing at a spine (a mouse only) swaps its open count for a
  small play disc in the course tint: one click starts an untimed sitting on
  that course and opens the timer. A long list fades at whichever end has more behind it and
  keeps the current course in view. Pointing at the list shows a dashed
  "add a course" line after the last one, always there when the term has none.
- **The start** at the foot offers Up next's pick, through the same popover a
  row opens, opened on the length Up next gives it: the round start button in
  the course tint, the pick's title in the serif and its course under it.
  With nothing to pick it offers to time the course Up next's quiet state
  names; with no courses, or with a sitting already running, it steps aside.
  `useUpNext` (`lib/use-up-next.ts`) is what both it and Today read, through
  the same per-device day, so the two never offer different things, a Not
  now on Today included. It sizes the length at the moment of the click
  rather than keeping a minute clock of its own, so the rail never re-renders
  on the minute. It used to be a dashed box with a
  `00:00` in it that linked to `/timer`, which sends anyone without a running
  sitting straight back to Today: a start button that started nothing.
- **Claude**, over Settings, opens Settings › Claude (`/settings#claude`),
  since a laptop had no way to it from the screens.
- **Settings** at the very foot, set like the screens. On the strip its icon
  becomes the reader's own face once there is one to show — the photo or
  initials-on-peach circle from the card at the top of Settings › Account, a small gear badge
  at its corner so the row still reads as Settings — and falls back to the
  plain gear with neither a name nor a photo set (`SettingsGlyph`). On a
  phone, Today's header carries the reader's own face at 32px
  (`ReaderAvatar`: photo, initials on peach, or an outline of a person) as a
  link to the same `/settings` page. It used to be a sliders icon, which read
  as a filter, opening a second and older Settings sheet of its own; that
  sheet is gone.

It collapses to a **64px strip**: the AkadaMark is the handle, the screens are
their icons, and each course is a spine label, the letters of its code over
the number in mono ("MATH" over "120"), so courses stay tellable apart
without a pointer. Names come up on a paper tip beside the strip (edge, warm
shadow, like anything that floats). The choice is remembered, and written onto
`<html>` as `data-rail` by the bootstrap script before the first paint
(`lib/rail.ts`); `--rail` in `globals.css` reads it, and the rail and
`PageShell` both take their width from it. They used to read it from an
effect, so a collapsed rail opened for a frame on every navigation and the
page slid back after it. What the rail draws follows its own width through a
container query, so the server's markup is the same whichever way it was left.

From 768 to 1024 there is no room for 232px beside a page: the rail is always
the strip there, and its handle lays the full rail **over** the page instead
(paper, warm shadow), closed by Esc, a click outside, the handle or a
navigation, with focus going in and coming back to the handle. `PageShell`
recentres the content in whatever the rail leaves rather than staying pinned
to a phone column in the middle of a 1440px screen. Pages that lay themselves
out in two columns pass `wide` to opt out of the phone measure.

Two things follow from the rail. Settings is a **page**, on desktop and on a
phone alike, because a modal reached from a permanent nav item is a screen
pretending to be an interruption; the bar is on it, so a phone has a way back.
Its section list is one flat list of seven, each named for what a reader
comes looking for: **Goals** (the daily goal, when the day ends, and the
week's goal as a row that goes to Courses, since it is only their sum),
**Timer** (break length, the pomodoro, the chime), **Courses**,
**Semester** (its dates, which **Change the dates** edits: the last day has
to be after the first, and sessions outside the new dates are counted on the
form and kept; the section's id is still `term`), **Look & feel** (paper, accent, heading font, density, the sounds
under a finger with their Listen row, and the Stats heatmap's weekends),
**Claude**, and **Account** (name and photo, the CSV export, sign out, and
the two Careful rows). Every section opens the same way: its name in the
serif at 22px, with no sentence under it, then eyebrow-labelled sheets of ruled rows (`SettingsPrimitives`). No section has
a "← Back" or a Cancel of its own; Courses shows its Save pair only while
there is something unsaved, held to the foot of the page as it scrolls. The
guide and the small print are one line at the foot of every section,
not a section. The chosen section is the hash (`/settings#timer`), so Today's
"your day ends at" links to `#goals` and its weekly-goal nudge to `#courses`.
On a phone the list is one wrapped row. It used to be eight sections under
the labels Study, You and More that sorted nothing: the day's end and a
lifetime tally under Goals, the tap sounds under Timer, the privacy policy
under Data, a Profile section that was one field with its own Cancel and
Save, and a "← Back" left on half of them from the phone sheet.
And the
`FloatingActionButton` is gone: "New task" lives in the page header, and a
timer starts from the row it belongs to, through a popover that takes a
length without a trip to `/timer` first.

### On a phone
Things a phone reader meets that a desktop one does not:
- **320 is the floor.** A small SE, or a newer one with Display Zoom on, is
  320px wide, and every screen has to hold there without clipping. A grid
  that stacks to one column below a breakpoint says `grid-cols-[minmax(0,1fr)]`
  at the base: a bare `grid` makes an `auto` track as wide as its widest
  child, which is how Today once ran 22px off the right edge. Popovers take
  `min(their width, 100vw - 24px)`.
- **No keyboard lines on touch.** A line naming shortcuts ("Space pause · Esc
  back", "Enter starts…") carries `.key-hint`, which hides under
  `(hover: none) and (pointer: coarse)` and under `data-input="touch"` (see
  the tablet section below). Study does the same with its own `.keys` rules.
- **Fields are 16px on touch.** iOS zooms into any field under 16px on focus
  and stays zoomed. Pinch-zoom is allowed, so the viewport is not the fix:
  `globals.css` lifts inputs, textareas and selects set at `text-xs`,
  `text-sm`, `.eyebrow` or 11 to 15px up to 16px under `(pointer: coarse)`,
  and `notes.css` does it for the search and the editor. A field set larger
  keeps its size.
- **New task names its course.** The sheet on Today opens on the first course
  and, with more than one, shows the term's courses as a row of chips to move
  it, the same chips as the Tasks filter.
- **New task says what it is.** Every way to write a task down (the sheet on
  Today, New task on Tasks, the "add for Friday" lines in its bands, and the
  Edit sheet) carries the same **Task / Reading / Exam** control
  (`components/tasks/KindFields.tsx`), so the forms cannot drift. Reading
  brings up a pages field (`pp`), Task or Exam a weight (`%` of the grade,
  optional). The kind follows the title until it is picked by hand: a title
  that reads as a reading (`looksLikeReading`) arrives as one, and a kind
  chosen by hand always wins. Without it a new reader never learns the app
  knows what a reading is, which is what turns pages into hours, brings a
  reading back in recall, and lets a weight count toward the grade.


### On a tablet, or a laptop folded into one
An iPad, an Android tablet and a 2-in-1 flipped over all get the desktop
layout by width, so what they need is not a different page but a page that
knows a finger is on it.
- **The page tracks the hand, not the device.** A folded 2-in-1 keeps its
  touchpad, so Windows goes on reporting `pointer: fine` and `hover: hover`
  while the reader taps the glass, and media queries cannot tell. The
  bootstrap script (`lib/input.ts`) writes `data-input="touch"` on `<html>`
  the moment a finger or a pen goes down, and `mouse` once a mouse has moved
  a few pixels; the first guess comes from the primary pointer, then from
  what was last used on this device. Style for it with `touch:` and `mouse:`
  in Tailwind, or `:root[data-input='touch']` in CSS.
- **Nothing waits for a hover a finger cannot give.** A control drawn only
  under the pointer (a row's timer and `···`, "add a course" on the rail, a
  band's "add for Friday", a card's action) hides with `md:mouse:opacity-0`,
  never a bare `md:opacity-0`, so under a finger it is simply there. The
  notes shelf's row tools do the same.
- **Hover stands down under a finger.** `hover:` in Tailwind, and every
  `:hover` rule in `globals.css` and `notes.css`, is scoped to
  `:where(:root:not([data-input='touch']))`, so a tapped quiz option or row
  does not keep a hover tint that reads as picked. A new `:hover` rule in
  plain CSS takes the same prefix. Hover done in script checks
  `pointerType === 'mouse'`; the rail's name tips do too.
- **Targets grow to a finger.** Under touch nothing pressed is under 44px, and
  two rules in `globals.css` see to it, so a control does not carry a class for
  it. A button given `h-7` to `h-10` grows to 44px where it stands. A button or
  a `.hand-underline` link that is only its words keeps its looks and takes a
  press 44px square around them; a plain link asks for the same with `.tap`.
  Because that press reaches past the words, two of them need the room between
  them: space them out with `touch:gap`, never closer than a finger. What is
  packed tighter by design (a day in the year's grid, a week's bar, an hour in
  the day's strip, a grip beside a tick) says `.tap-off` and keeps its own
  edges, or a press would open its neighbour. A grid that lays a column out by
  a button uses `var(--tap)`, 40px under a mouse and 44px under a finger. Notes
  keeps its own sizes at the foot of `notes.css`.
- **The strip swipes.** From 768 to 1024 a swipe right across the rail lays
  the full rail over the page, a swipe left puts it away; the rail and its
  course list are `touch-pan-y` so the browser leaves a sideways swipe to
  them. A plainly sideways swipe only, so scrolling the list and carrying a
  course still work.
- **Sheets stand on the keyboard.** An on-screen keyboard on a tablet is
  half the screen and slides over the page. `lib/input.ts` reads the gap
  from the visual viewport into `--keyboard`, and every bottom sheet carries
  `.sheet-lift`, which takes that as padding and holds the panel to what is
  still visible, so the field and the button under it stay on screen.
- **A sheet fits the screen, and the page behind it holds still.** With no
  keyboard up, `.sheet-lift` still holds its panel to the screen's height less
  12px and the notch, and the panel scrolls inside that: a small phone, a phone
  on its side and large text all make a sheet that would run off the top. The
  calendar and the course list hang out of their fields, which a scrolling
  panel would cut off, so in a sheet they are fixed to the window
  (`lib/use-placed.ts`). Under a finger the page cannot scroll while a sheet or
  the start popover (`data-holds-page`) is open.
- **Focus mode comes back on a tap.** A cursor brings the bar back by
  moving; a finger does it with a tap on the page that lands on nothing
  else.
- **Focus mode pinches.** Two fingers, a trackpad pinch (ctrl + wheel in
  Chrome and Firefox, Safari's gesture events) or ctrl/⌘ `+` `−` `0` zoom the
  note from 75% to 250%. It reflows rather than magnifies: the type and the
  measure grow together until the measure meets the screen, then the lines
  rewrap, so nothing runs off the side, and the block under the fingers holds
  still. The reflow happens once, when the fingers let go; while they move
  the sheet is only scaled on the compositor from the point between them,
  since laying out a whole note every frame is what made it stutter. Off 100%, the bar shows the figure in mono; a tap on it goes back.
  The zoom is kept with the spotlight and the lamp.
- **A pen can trace a line.** A stylus run left to right along the text is a
  sideways drag, and the browser used to take it for its back swipe. On a
  note the page pans up and down only (`touch-action: pan-y`, a wide table or
  code block still scrolls on its own) and the root drops its sideways
  overscroll while a note is open. With **Trace** or the **Highlighter** in
  hand (see Study: the pen) a pen pressed on the glass marks instead of
  scrolling at all, and a finger still scrolls: only a pen's moves are held
  back, never its first touch, so a pen tap on a link still follows it.
- **Upright gets the phone's bands.** Tasks keeps each band's name in its
  168px margin only from 1024px; below that it sits over the rows, since the
  margin beside a row's fixed columns left a title about 86px wide.
- **Either way up.** The manifest's orientation is `any`, and the rail, the
  dock, Undo and the page's foot all keep clear of the safe-area insets.

### Rules, not panels
Today and a course page draw no boxes. Every section used to be its own
bordered, rounded panel with a fill step behind it, twelve of them on Today
at the same weight, and a box that everything has stops meaning anything.
The page is separated by its own ruling instead, the way a ruled pad is:

- **The head band.** On Today, Up next is the one thing that spans the page,
  with the hours beside it (from `xl`), since Start is what fills them.
  **Up next** (`components/today/UpNext.tsx`) is the next session: one thing
  to do now, why it is the one, how long to give it tonight and what to
  start with. What it picks is its own section (What Up next picks, below).
  It is drawn top to bottom with no box round it:
  - **The course line and the title.** The course rule and code with the course name in the sans, then the title at 40px (30 on a phone)
    with no swipe behind it. A task's title opens the task; a course offered
    before its exam, "Before Midterm I", links to the course page.
  - **The reason**, one serif line under the title: why this one, then
    when it is due, joined by a middle dot, either half left out when it has
    nothing to say. "for Midterm I · due Thursday", "you were on this
    yesterday · 2 days overdue" with the overdue half in `warn`, "next on the
    POL list", "no date" with the small `High` tag on `priority-tint` after
    it. It sits under the title and never over it, so it is a standfirst and
    not a kicker, and it is the one place the date is said: there is no Due
    figure, because the line already carries the date.
  - **The figures**, a row of labelled figures (`UpNextFact`). **Session** is
    the length in mono with why in the serif after it ("40m your usual",
    "45m finishes it", "20m before 11pm", the hour in mono only when it has
    digits, so "before midnight" stays a word), and nothing after it when the
    length is only the last one started or a first session back, or when the
    ten-minute floor runs past the stop. While a timer runs on the pick it is
    **On the clock** instead: a dot in the course colour pulsing on `tick`
    beside the figure counting up. **Spent**
    in mono comes once a minute has gone on the task, with when it was last
    sat ("earlier today", "yesterday", "on 20 Sep") unless the reason already
    says "you were on this"; untouched work used to read "Spent —".
    **Steps** is done over total when the task has any.
  - **The plan**, at most two lines under the eyebrows **Start with** and
    **Then**, each a noun phrase and never an order. The course's cards in
    today's recall come first ("the 2 MATH cards in recall, just below", the
    last words a link down to the deck); then, when the work leads up to an
    exam, one weak point (its summary, then "§ 1.3, p.22-24", never how many
    times it was missed); then, for a paged reading, how far this session
    goes ("about 15 of its 30 pages, at your pace", "the last 8 pages, at the
    usual pace"). A course offered before its exam has **Add a task for it**
    under the plan, since nothing on its list leads up to it and that is the
    way to put something there.
  - **The steps**, as a line of stops joined by a `line-strong` rule: a filled
    dot with a tick for a done one, a ring in the course colour and "Now"
    for the first open one, an empty circle for the rest; a tap ticks one.
  - **The timer line**, only while a sitting runs on something other than
    the pick: "the timer is running on CS 101 · Lab 4", or "…on CS 101, no
    task", in the serif with the code as plain text, because it is a
    sentence. It is there so the **Back to the timer** under it explains
    itself.
  - **The button row**, **Start {n} min · Done · Not now** (see "Today is
    three things", and Buttons).
  - **Two Or rows** under a `line-soft` rule: "Or" as an eyebrow on the
    first, a short course rule, the title in the serif and under it the code
    and one clause ("due tomorrow", "for Midterm I", "no date", "open since
    11 Sep"). A round outlined play mark at the end starts it in one tap at
    its own length; a tap anywhere else on the row puts it up next, and what
    was up moves to the first row, so there is nothing to undo. Outlined and
    never filled, since the one fill is Start, and gone while any timer runs.

  The header's right-hand end is empty until something is set aside, and
  then says so, "1 set aside today · bring back", the
  count in mono; a tap brings all of it back. Up next was once one italic
  sentence with the figures dropped into it, under a highlighter swipe that
  went muddy on the night paper; after that a row of Due, Spent and Steps
  with a sort rule top right and **After this** under the buttons, which
  named what came next without saying why and could only be followed to the
  task. The sort rule is gone, and the Or rows replace After this. The rest
  of the day's work (Coming, the recall card, Overdue, Due today) follows in the same column, under a cutoff: below the fold it left the band's left half empty
  for as long as the hours ran beside it, whenever Up next had no steps.
  Beside it the day's hours, then under a cutoff **This week** (`WeekHours`)
  at the same size, 40px mono. Under the day's figure is the **day ledger**
  (`DayLedger`): a strip from 7am to midnight (stretched for an early start
  or a late night) with each timed block laid where it happened in its course
  colour and a thin ink mark for now. Only a sitting the timer ran knows when
  it happened, from its segments; one logged by hand counts in the figure and
  is not placed, and whatever time that leaves off the strip is named under
  it in a line ("2h 3m added by hand, so not shown on the timeline"), so the strip never silently under-draws the figure. With a day that ends after midnight (Settings › Goals, "day ends
  at"), the strip also carries **the small hours before today began**: the
  day before's blocks that ran past midnight, at 45% in their course
  colours, left of a dashed `ink-soft` line where the day started, and a line under it ("4h 24m before 8am, counted to Sunday · your day ends
  at 8am", the last part a link to Settings › Goals). They stay out of the day's
  figure, since they are not today's, but a reader who studied from four to
  seven used to open Today at nine and find no trace of it. The week is the week's hours against its goal, which is the
  course goals added up (there is no separate one to set), drawn as **a bar
  a day**, Monday to Sunday, each bar stacked in the colours of the courses it
  went to with its hours written over it in mono (on a scrap of paper, so the
  goal line never runs through a figure), and a dashed line at the day's share
  of the goal. Today's label is "Today" on the yellow highlighter; days still
  to come are left blank. The key under it says what the dashed line is
  ("goal 2h 51m a day") and names the colours when more than one course had
  time; the goal's label used to sit on the line itself, where a tall day ran
  straight through it. It replaced one
  stroke per goal hour, twenty-odd thin marks that read as a barcode: a week
  is read by its days. A line under it says what is left and how many
  days the week has ("4h 20m to go · 3 days left"). With no course goals it
  links to Settings instead. The Next Mark line comes under both: it is a
  reward line read off them, not a to-do, so it never sits over Up next. On a
  course page the band is the strip of four figures. Nothing frames it: it
  leads by position and size.
- **Between terms, Today asks for nothing.** Once the active term's last day
  has passed and nothing open is dated ahead (`termStanding` in
  `lib/terms.ts`), `BetweenTerms` takes Up next's place: "Fall 2026 has ended.", the term's hours and sittings as plain totals, when the next term
  starts, **Start Spring 2027** (straight to the filled-in form in Settings)
  and **See your stats**. Overdue, recall, Coming, the next mark and every
  goal rest, the week is drawn only if it has hours in it, and the rail
  offers no start. The date line says "Fall 2026 ended 18 Dec". It used to
  hold at "Week 16 of 16 · 0 days left" with 23 hours owed for as long as the
  break lasted. A term not yet begun rests its goals too and says "Spring
  2027 starts 11 Jan". Dated work past the last day keeps the term on, since
  the reader's list outranks a printed date. No congratulation, and no
  verdict on the totals.
- **To sort out**, last in the day's column (`LooseEnds`), is what waits on the reader without being work, a line each: exams whose day has gone
  and were never ticked, with **Tick them off** (one tap, one undo), and
  courses with a grading scheme waiting to be accepted, and graded work with
  no date yet, heaviest first. Never `warn`, never a
  count badge, and not drawn when there is nothing.
- **An exam is never overdue.** Nobody can do Tuesday's midterm on Thursday,
  so a past exam is left out of every overdue count, list and "Reschedule
  all" (`isOverdue` and `isPastExam` in `lib/derive.ts`), and its date is set
  in `muted`, not `warn`.
- **Today is three things.** Up next, the hours (the day's and the week's),
  and Coming, which sits directly under Up next so that an exam is on the
  first or second screen of a phone. Everything else
  it carries is conditional: the recall card when something is due, with the
  pick's course first so the card directly under Up next is the one its plan
  starts with; **Overdue** when something is, newest first and three rows, with "4 more overdue" linking to the rest; **Due today**;
  and **Before the exam** in the week before one. Overdue and Due today both
  leave out whatever Up next and its Or rows already show (a section whose
  one row is the Up next task said it twice), and a section with nothing
  left is not drawn.  **Reschedule all to today** still moves
  every overdue task, the ones up there included, and can be undone. The
  course cards that used to
  stand under the day, the week's bar chart and the "New here?" link to the
  guide are gone (the week came back as `WeekHours` in the head band). Under
  the fold, **Your courses this week** (`CourseLine`) is a row of four
  (two on a phone): each course's rule and code, its name in the serif, its
  hours this week in mono over its goal, its `HourStrokes` in the course
  colour and how many tasks it has open, each a link to its page. It was a
  single line of codes and hours that read as a footnote. **Coming** is
  the next three dated pieces whether or not they carry a weight, with the last
  place kept for the next exam, however far off it is, and plain readings left to the line of pages under it (`comingUp`). It sets
  each row's date like a diary's margin, the weekday as an eyebrow over the
  day of the month in mono (`warn` within two days) and, past a week out, the
  month under that, with the course, "Exam in 4 days" on `warn-tint` and the weight on the line over the title, which is in semibold for an exam. Under the
  run and the day of the term, the term is a row of one mark per week: the
  ones behind in `ink-soft`, this one on the highlighter, the rest in
  `bg-tint`. Up next's row is **Start {n} min · Done · Not now**. Start is
  filled, carries the length the session was sized to ("Start 40 min", with
  the play glyph), and starts in one tap at that length; **Another length**,
  a serif text button under the row, opens the start popover on the same
  figure, with 25, 45, 60 and Untimed beside it (the popover adds the figure
  as a chip of its own, first, when it is none of the three). Done and Not
  now are outlined in `line`. Done is for a task only, so a course offered
  before its exam has Not now alone, across the row. While a timer runs the
  filled button is **Back to the timer**, because Start would throw the
  running sitting away, and Another length goes; Not now goes as well while
  the timer is on the pick itself. **Not now** sets the pick aside for today
  on this device and writes nothing to the task (see What Up next picks),
  with "Not now: …" and undo. It replaced **Tomorrow**, which set tomorrow's
  date on whatever it was pressed on: a deadline three weeks out came
  forward, a note to self was given a date it never had, nothing undid it,
  and the task was often straight back. On Today, Tomorrow lives only in a
  row's `···` menu, and only on work due today or overdue, where it moves
  the date one day later with "Moved to tomorrow: …" and undo. Every play
  mark on Today goes through one guard as well: the sitting already running
  goes back to the timer, and any other asks "Start this one instead?"
  before the running one is discarded. There is no Untimed button beside
  Start: the popover already offers it.
- **Filling an empty course** (`components/today/FillIn.tsx`), under Coming,
  two lines at most and never a card. Courses with nothing in them are named
  in one line, "Nothing in for SS 100 yet.", with **Add with Claude** and
  **Type it in**. Until Claude is connected, however many tasks there are, a
  second says "Claude can read a course outline and add its deadlines for
  you." with **Connect Claude**. Each has **Hide**, kept on the device
  (`akada.today.hidden.v1`); a course hidden this way stays hidden, a new
  empty one is named again.
- **The fold.** `.fold`, two `line-strong` rules 2px apart, the full content
  width. It closes the head band and is the one heavier line on the screen.
- **The column rule.** From `xl` the page below the fold is two columns, the
  day's work and the readings, with a 1px `line` between them. It belongs to
  the right column, so it ends where that column does. Below `xl` it is one
  column in reading order and the rule becomes a cutoff.
- **Cutoffs.** A section is an eyebrow and a body, ended by a 1px `line`
  cutoff with 28px either side (`divide-y` on the column). The last section in
  a column has none.
- **Rows** are written on the page (`TaskRow` with `ground="page"`) with a
  `line-soft` hairline between them. Their hover wash reaches 15px past the
  column on either side, the way a highlighter overshoots.
- **The course rule.** `.course-rule`, a 20×3 stroke in the course colour set
  before the code: the stripe that ran down a card's edge, turned on its side.
  The code beside it stays in `ink-soft`, since a pastel on the bare page reads at 1.5 to 2:1 on cream. This holds on every screen, sheets, popovers and the log included.

What still floats keeps its edge and warm shadow: popovers, menus, the date
picker, toasts, sheets and the timer dock. With the page unboxed they are the
only edged things on screen, so they read as above it again. Tasks is ruled
this way too (see Tasks: the planner). Stats and the Record are deckle
cards by design (see Stats: the chase, and The Record); Settings is not yet
ruled.

### What Up next picks
The rule in one line: **the logged record and the date decide what is up;
the clock decides only how long; the sitting on the clock changes only what
the buttons say.** `lib/up-next.ts` reads the record in one pass and sorts
open work into seven tiers, in this order. The order is opinion, written down
where a test holds it (`lib/up-next.test.ts`), so changing it is a decision
and not a drift:

1. **The eve.** The night before an exam or a major piece, a session on its
   course, above everything, work due today included, unless the course has
   already had its session today.
2. **Due now.** Due tomorrow or today, or a day or two late: still tonight's
   work.
3. **The run-up.** In the two weeks before an exam or a major piece, a
   session on its course is owed every few days, and while one is owed the
   course's best work towards it is lifted here. Below due now, so
   tomorrow's closed-book response paper is not pushed out by a midterm that
   is still days away.
4. **The week.** Dated in the coming week, or three to seven days late.
5. **Catch-up.** Undated work marked high priority.
6. **The list.** The top of each course's undated list, one per course, in
   the order the student dragged it into: how the mastery trackers and the
   undated readings come up when nothing is dated. Graded work with no date
   (a presentation "in week 14") is passed over while its course has readings
   or anything dated ahead: it is waiting on a date, not next. The rest of each list are
   notes to self and stay on the course page.
7. **Later.** Dated eight days to three weeks out, or more than a week late.
   Work more than a week late is a loose end rather than the next thing, and
   it says "open since 11 Sep", calmly, rather than a count in `warn` that
   grows every morning. Anything dated past three weeks is not a candidate.

Inside a tier the first difference wins: in due now, what is due today or
already late before what is due tomorrow, and in later, what is still ahead
before what is more than a week late; then what has not had a full session on
it today (as long as the reader's usual: the median of their sittings of ten
minutes or more over four weeks, held between 20 and 90 minutes, or 45 until
there are five of them) before what has; the heavy (worth a tenth of the
course or more) before the light, except in the eve and the run-up, where
everything is there for a major piece and the piece's date decides; what the
reader was on today, then yesterday; the nearest date (the piece's, in the
eve and the run-up); the heavier weight (the piece's there too); high
priority; the course with least of its weekly goal served; the course left
longest, one never studied first; the student's own course order; and only
then, inside one course, the order the student dragged its list into, then
the oldest. The courses are settled before the order inside one, so the pick
is the same whatever order the tasks arrive in (Today and the briefing read
them in different orders), and a dragged list always holds within its course.

- **An exam is never the task**, not before its day, not on it, not after.
  Before it the work leading up to it is; on the day there is no prep, since
  the day of an exam is for the exam; after it, an unticked exam waits in
  Loose ends to be ticked.
- **Which exams pull.** The pieces recall prepares for (`preparesFor`): worth
  a fifth of the course, or an unweighted exam that calls itself a midterm, a
  final or an exam, one to fourteen days out. A quiz worth two per cent
  marked as an exam pulls nothing, exactly as in recall.
- **The run-up is spaced.** A session on the course is owed when there has
  been none yet, or when the last one is at least three tenths of the time
  left ago, rounded up and never under a day, `max(1, ⌈days × 3 / 10⌉)`:
  every day in the last three, every other day from four to six out, every
  third from seven to ten, every fourth from eleven to thirteen, and every
  fifth at a fortnight. That is Cepeda et al. 2008, where the gap that best
  serves a test is about 20 to 40% of the time left before it
  (RECOMMENDATIONS, "The run-up"). Twenty minutes on the course in a day is
  its session, so tonight's MATH problem set is tonight's MATH session, and
  the run-up stops being owed the moment one is logged and comes back at the
  spaced gap, which is what keeps it from sitting on top of the screen for a
  fortnight. The lift goes to the course's own dated work towards the exam
  first and its undated work after; within each, away from what the last
  counted day already worked, so three run-up sessions are three different
  things, and then in the student's order. Work that already outranks the
  lift (due tomorrow, say) stays where it is, since it is already the
  course's session tonight. With nothing on the list that leads up to it,
  the course itself is up: **Before Midterm I**, "nothing on the MATH list
  leads up to it", and **Add a task for it**. Only while that is true: work
  that leads up to it and was set aside today still does, so the course is
  not offered in its place.
- **The naming rule.** The exam is named by its title only, as what the work
  is for ("for Midterm I", "Before Midterm I"), with any course code the
  student typed in front of it taken off, since the course line already says
  it. Never with its day, a count of days, its weight, a `warn` tone or a
  readiness figure beside it: Coming carries those. Every task that leads up
  to it carries the exam whether a session is owed or not, so "for Midterm
  I" does not come and go with the spacing.
- **Weight steers and is never shown.** It puts heavy work first inside a
  tier and breaks ties; no weight or per cent appears anywhere in Up next.
  In the eve and the run-up it is the piece's weight that counts, and only
  as a tie-break: every piece that pulls is major, so heaviness there would
  only say which course had a lead-up task on its list, and let a final
  thirteen days out beat a midterm in three.
- **"You were on this" is a tie-break, not an override.** It needs a session
  of ten minutes or more on the task today or yesterday, and it only wins
  inside a tier. The old "carry on where you left off" pinned a task for as
  long as a timer had touched it, whatever else came due.
- **A full session steps a task aside.** A task that has had a usual-length
  session today goes behind the others in its tier, and on an undated list
  it hands the course's one slot to the next task down, so an hour on one
  mastery tracker brings up the next. It is back in its place tomorrow.
  Nothing in due now or the eve is moved aside this way: work due by
  tomorrow does not stop being due because it had an hour.
- **The clock sizes the session, it never picks.** The length
  (`lib/up-next-session.ts`) is the reader's own before it is anything else:
  the median of their blocks on the course once four have settled, then of
  all their blocks, then the length last started from the popover, then 45,
  rounded to five and held between 15 and 90. It is shortened for three
  reasons and no others: a paged reading that needs less to finish ("finishes
  it"); an evening with less left in it ("before 11pm": tonight ends where
  nine tenths of this reader's timed focus is usually done, once there are
  five timed sittings to learn that from, and at the end of their day once
  that point is under a quarter of an hour away); and a first session back
  after four quiet days, capped at 25, with no word about the gap. Never
  under ten minutes, and when that floor runs past tonight's end the stop is
  not named, since "10m before midnight" at five to midnight would be false.
  Nothing in it knows the daily goal or shortens a session for having met
  it, since those would be reward and permission lines. Only Up next itself
  re-renders on the minute (`useMinuteClock`); the page and the rail see the
  clock only when the date turns, and the rail sizes its start at the moment
  of the click.
- **Recall and weak points shape the session, never the order.** They reach
  the plan and the order of the recall deck and nothing else, and the pick is
  settled before either has loaded, so it never jumps a second after paint,
  and Today, the rail and the connector's briefing agree.
- **Not now is a per-day convenience on one device** (`lib/up-next-day.ts`,
  in local storage). It sets the pick aside for tonight and writes nothing to
  the task, so the work comes back tomorrow in its honest tier (a task due
  today reads "a day overdue"), and passing on the work a run-up settled on
  passes on its course's run-up too, lifted or not (a MATH problem set due
  tomorrow is still tonight's MATH session), so neither the next MATH task
  nor the course itself is handed over a moment later. An Or row put up next
  is kept the same way, for the day. Neither reaches the briefing or another
  device; with the length last started from the popover, which only matters
  before the reader's blocks settle, they are the only things the briefing
  cannot see (`MCP_SETUP.md` says so).
- **The Or rows spread across courses.** The first comes from a course other
  than the pick's and the second from a course other than both, before
  anything fills in by rank: three MATH tasks in a row are one choice offered
  three times. With an Or row put up next, the first row is what would have
  been up without it.

**With nothing to pick** it is still Up next (`UpNextQuiet`): never "a clean
page", and always with a Start. The eyebrow and the course line, then a
heading in the serif at 22px saying why there is no task, and one line naming the course worth a session and the one true thing that
makes it that course:

| When | Heading | Buttons |
|---|---|---|
| Everything up for today is set aside | "You set everything aside for today." with "It comes back tomorrow." | **Start MATH 45 min**, **Bring it back** |
| All the open work, exams aside, is dated past three weeks | "No work is due before 29 Oct.", or "Apart from exams, no work is due before 29 Oct." when one falls first | **Start MATH 45 min**, **Add a task** |
| No work is open | "No work is open on the list.", or "Only an exam is open on the list." when one is | **Start MATH 45 min**, **Add a task** |

An exam row is never the thing to do, but it is on the list, and its course
says "1 open" under the fold. So a heading that leaves exams out says so. Set aside is what was up today and not everything
open, since work dated past three weeks was never up to be set aside.

The course is the one with the nearest exam or major piece inside three
weeks ("MATH 101 is next, for Midterm I"), else the one with least of its
weekly goal served while a goal is still short ("You have studied ECON 100 the least this week"), else the one left longest ("You have not studied it for the longest time", said only where another course has had a session since, so two
courses both studied today are tied and neither is said to have gone
longest; or "You have not studied it yet this semester"), ties going to the reader's own
course order. The connector's briefing carries it as `up_next_quiet`. Start
takes the short code, so two numbers do not sit side by side, and begins at
the length Up next would give the course, in one tap;
while a timer runs it is Back to the timer. A term with no tasks at all still
gets the getting-started block (see Explained once), and one with no courses
the Add a course one.

The three sort rules Up next used to carry ("carry on where you left off",
"least studied first", "oldest overdue first") are gone, and so is the stored
preference behind them. They differed only in tie-breaks inside one pool,
explained themselves only in a hover title, and each tap quietly changed the
rail's start as well. What each did survives above as a tie-break: carrying
on as "you were on this", least studied as the week's share and the course
left longest, oldest overdue as the late tiers and the date.

### Hours, not percentages
Nothing in the app draws a percentage bar. A week against a goal is **one
stroke per hour**, filled in the course colour, with a part hour filling its
own stroke from the bottom: `HourStrokes`. "Four of six" is the shape of an
afternoon; "68%" is a number nobody asked for and cannot act on. The label
beside the strokes carries the exact figure, and what is left to go. A goal
past a dozen hours is the exception: Today's week is a bar a day against a
dashed daily share, since two dozen strokes stop being countable and read as
a barcode.

### The sitting as a chain
A finished sitting is drawn as a row of marks, `SessionChain`: the blocks as
strokes in the course colour, sized by how long they ran, and the breaks
between them as the thin rules that separate them. Same reasoning as
`HourStrokes` — "two blocks of forty-five with ten in the middle" is the shape
of an afternoon, and there is no percentage anywhere in it to read. Widths are
proportional rather than absolute so the row fills what it is given, with a
four-pixel floor so a short break does not vanish between its neighbours.

It appears twice: under the controls while a break runs, and in the log sheet
at the end, where the rest total sits beneath the focus total in a quieter
mono and the block notes follow it in order. **Rest is reported and never added in.** The hours a course is credited
with are the hours that were worked, and every goal, count and run in the app
reads that one figure.

### The log sheet
The sheet that ends a session used to ask seven things at once: mark done,
what did you do, the hashtags, worth keeping, scored, discard and save. Now
the sheet is **the time, the Mark the task done tick (when a task is
attached), and Save**, with what the session did (the tally, the Next Mark
lines, "Your ECON sessions are usually…") read back above them. Everything else,
the note with its suggestions and tags, "Ask me later" and the practice score, folds under one line, **› Add a note**, which says "· written"
beside it when something is in there while folded. Whether the fold opens is
remembered (`logNotesOpen` in `lib/preferences.ts`): it is a layout choice,
not an explanation, so it is a preference rather than a dismissed flag. Save
says **Save** (it said "Save to journal").
Discard and Save are pinned to the foot of the sheet. With the note open the
sheet runs taller than a laptop screen, and it scrolls under them rather than
pushing them below the fold, where it read as cut off.

The sheet follows the reader to every screen until it is answered, so it
says why it is there, in a line under the heading ("Save this session?"): "You stopped a
1h 10m session on ECON 100 and haven't saved it", or why the clock was
stopped for them (left running while the page was closed, a break past 45
minutes, a pause past two hours, the 18 hour limit).

### The blink on P

`P` holds or lets go of the clock from any screen (`TimerHotkeys`), and it is
pressed with the eyes on the book, not on the dock. So the page answers it
(and answers `B` the same way, for the same reason):
it blinks once, like an eye. Two lids of `bg` (the app's own background, so
cream in the day and the night paper after dark) come in from the top and
bottom edges, deepest at the edge and gone by the middle, close in 130ms and
open over 230ms, with a 30% wash over the whole page as they meet. It used to
be one flat veil at 16%, which read as the screen flickering rather than as a
blink. It sits over focus mode too and catches no clicks. Only the key does
it; a click on the dock already lands where the eye is. Reduced motion takes
it away with every other animation. (A ring sent across the page from the
press was tried in its place and taken back out: too much, for something
that only has to say "heard".)

### The forgotten timer
The timer's heartbeat keeps a tab alive while it is open, so an open page
says nothing about anybody being at it: a laptop left on the timer through
dinner logged an eight-hour sitting, which then set the longest-sitting
record, struck "One sitting 3h", made its reader a night owl and pushed
Next Mark's reach to its cap. The timer now keeps **`lastInputAt`** apart
from `lastSeenAt`: a pointer, a key, a scroll, a touch, the page coming back
into view, and every timer action. The rules are in `lib/timer-idle.ts`:

- **A block** past its target with no input for **20 minutes** is held. The
  block itself is its own evidence (a chapter on paper touches nothing), so
  only the overrun is in doubt, and the cut is at the later of the last input
  and the moment the target was reached.
- **An untimed session** with no input for **60 minutes** is held, cut at the
  last input.
- Held is never discarded. **A block's** log sheet opens pre-trimmed: "You went
  quiet at 9:42. Logging up to there, 1h 10m." with **Keep the full 2h 30m**
  beside it, and the reverse link once the full time is chosen.
- **An untimed session's sheet asks.** With no target there is no telling a
  laptop left open from an hour with a textbook and the phone face down, so
  it shows both lengths as two rows, each with what choosing it says ("1h 30m,
  I studied the whole time, on paper or in a book" and "20m, I stopped at
  9:42"), and ticks neither. There is no headline figure and Save (and Enter)
  waits until one is chosen. The same when the page was closed or the 18 hour
  limit stopped it. The rule is `lengthToLog`.
- The choice is kept with the waiting session on the device, so another tab, a
  reload or another screen does not undo it.
- **Under a minute is not asked about later.** A sitting that short is
  dropped when the timer closes it by itself, and its log sheet is let go an
  hour after it ended if nobody answered (`isForgottenLog`). Pressing Finish
  still asks, and a minute or more is kept however long the sheet waits.
- **Any session over four hours**, however it ended, is asked "Is it right?"
  on the sheet, with "Log up to 9:42 instead" when there was a quiet stretch
  to cut.

A session saved after a hold, a trim or a recovery carries **`recovery`**
(`idle`, `away`, `break` or `max`; `sessions.recovery`). Its hours still count
everywhere hours count, on Stats, the ledger and the run, since the reader
chose to keep them. Records to beat, the One sitting stamp and every habit
median leave it out, because a length the reader did not end is not a fact
about how they study.

### The study fan
The fan is no longer the timer's drawing on its own (the deep is). It draws a fan rather than a ring. One stem from the bottom edge
splitting two or three ways at each step, in the course colour, round tips.
Every segment is born at a depth and the session's progress unlocks depths,
so it extends and branches the longer the reader sits. A ring says what
fraction is gone, which is the one thing a reader in the middle of a chapter
has no use for; the fan only ever grows.

It is drawn, not ruled. Every branch is a shallow curve, bowed to one side by
its own seed (`bow`, from a second generator so adding it moved no branch and
old sessions still grow the shape they always grew), and the thick ones taper
from the width they leave their parent at to the width their own branches
leave them at, so the joins are seamless. The colour runs smoothly from the
dark stem to the pale tips rather than in three bands.

- **Leaves** sit on the growing edge, one per tip, turned off the branch to
  alternate sides, coming in small and opening as the branch lengthens. They
  are the course colour mixed toward the paper, edged in a darker shade.
- **Flowers.** When a block is done, one in three of the outermost tips
  flowers instead. That is the moment the fan touches the top, and it is the
  only thing on the screen that says so.
- **The pencil sketch.** In the block frame the part of the shape still to
  come is dotted in `line-strong` pencil, and the ink fills it as the reader
  sits. It is an underdrawing, not a gauge: faint, no number, and it shows
  the shape rather than a fraction. Open mode has no top, so nothing to
  sketch; it is off there.
- **The ground.** The block frame's stem stands on a drawn pencil line with a
  few strokes of grass, and the stem's foot is flat on it.

All four are options on `StudyFan` (`leaves`, on by default; `sketch` and
`ground`, off), drawn by `drawFan` in `lib/fan.ts`.

The block frame is a page from the notebook: `line-soft` rules every 32px, a
`line` margin 64px in, a folded corner, and one warm shadow under the sheet.
The course code at its head is a short course-colour rule with the code in
`ink-soft` beside it; a pastel is never the text itself. The words over the
drawing wear `.ink-halo`, a soft edge of paper round each letter. On the open
screen, where the ink is light and the first metres of sea are bright, the
header and the clock wear `.ink-halo-night`, the same edge in night paper.

**The clock and its buttons are on the screen without scrolling.** The frame
is `min(50vh, 450px)`, and on an upright phone it gives way (`.timer-frame`)
until Pause, Break and Finish fit under it. On a phone turned on its side
(`turned:` in Tailwind, landscape and under 500px high) the frame takes the
left half and the clock with its buttons the right.

The geometry is in `lib/fan.ts` and is deterministic per seed, so a session
that is paused, reloaded or restored comes back as the same shape.
`StudyFan` eases toward its target rather than snapping, and parks the
animation frame once it arrives. Block mode sizes the fan to fill its frame
exactly at the target, which is what makes touching the top edge the
completion; open mode sizes it to the screen and keeps going. `trunkWidth`
and `padTop` are CSS pixels and are scaled by the device ratio internally.

The fan can be taken hold of and pulled. A drag bends it and letting go
springs it back, overshooting once and settling inside a couple of seconds,
and the bend reaches the outer branches a few frames after the stem so the
pull travels out through the tree rather than turning all of it at once.
Sideways is the lean, up and down is the give in the branches. It is a hand
on a branch and nothing else: **the pull never touches progress**, so the fan
comes to rest in exactly the shape it was in before it was touched, and the
clock, the block and the record are untouched by it. The weights live in
`StudyFan` (`SWAY_MAX`, `STIFFNESS`, `DAMPING`), the bending itself in
`drawFan`'s `bends` and `slack`, and a reader who has asked for reduced
motion gets a fan that does not answer a hand at all.

A held clock closes the fan (`resting` on `StudyFan`). Every split draws in
toward the branch it grows from by about a third and the whole of it comes a
few percent shorter, the stem first and the tips a few frames after it, on a
spring slower and more damped than the hand's (`FOLD_REST`, `FOLD_SLACK`,
`FOLD_STIFFNESS`, `FOLD_DAMPING`): closing is a settling, not a swing. Letting
go opens it back out with a small overshoot, the tree waking up rather than
being switched on. Like the pull, it never touches progress, and reduced
motion gets a fan that only loses its colour.

Early in a block there is barely any tree to pull, so the lean is shared out
over the depths that have actually grown. A stem and one split give more than
a full crown does, which is also true of saplings.

Open mode is the **one screen in the app that inverts**, and it does so with
literal values rather than the paper tokens, because on the night ground
`text-ink` is still the daylight ink. Its chrome floats over the fan and only
the chrome takes the pointer: the empty middle of that screen is left to the
tree, so a hand that reaches into it lands on a branch rather than on a sheet
of glass laid over one. In the deep the whole screen is the
ocean, and still only the jelly and the chrome take a hand: the water and
the animals in it are drawn under and over the jelly on canvases that let the
pointer through.

### The jellyfish
Not offered on the timer since December 2026: the timer draws only the deep.

The fan's alternative. Same progress, same
pull, same pause, same seed; only the drawing changes, so every rule above
about the fan holds for it too. It is a moon jelly drawn the way an old
natural-history plate draws one, in the course colour, never a cartoon.

- **Growth.** The bell comes first and is full size by 40% of the block, then
  the trails hang out of it and lengthen. The longest tentacle touches the
  frame's floor exactly at the target, the same promise the fan makes about
  the top edge.
- **The bell.** Washed from pale at the crown to deeper at the rim, shaded
  down its right side with engraved hatching that follows the dome, a lick of
  white on the crown's left where the light catches it. Inside: the inner
  curve, eight canals that fork on their way to the rim, a fringe of short
  velum strokes, and the four horseshoes set in a ring like a clover, each
  open toward the middle. The rim is sixteen shallow scallops with eight dark
  sense organs along it, and the outline is inked twice, the second pass
  fainter and just off the first, the way a pen goes over its own line. The
  outline is a pen's (`inkLine` in `lib/ocean/pen.ts`): heavier on the side
  away from the light, breaking where the light is hardest. In the deep it is
  inked in that sea's one iron-gall ink, like everything else there; the
  jellyfish drawing on its own keeps an edge in its own colour. The deep's
  bell is drawn as a plate draws it, not as the lamp above: a dome with a
  crown whose sides swell just above the rim and turn back in, so no wall
  stands upright; the canals run down it like meridians; no white lick and
  no doubled outline, the light only a soft strip of bare paper along the
  lit shoulder (the jelly's own glow on the night paper) and one pressure
  line, a hair where it faces the light, broken twice there, heavy in the
  shadow; the four horseshoes soft pink washes with no pen at all. Drawn big,
  a stipple gathers on the bell's shadow side, and on dark water a soft rim
  of its own glow swells with the beat. The clover of horseshoes is a soft
  pink wash with only a broken thread along each curve, and the stinging
  beads hang on about a third of the tentacles, each at its own spacing, so
  they never line up in rows.
- **The trails.** Sixteen tentacles taper from the rim to hairline tips, a
  few of them strung with stinging cells; fifteen short fine hairs fill the
  fringe between them; and four oral arms hang in the middle as ribbons that
  pinch and swell as they twist, one edge ruffled, a darker rib down each.
- **Alive.** While the clock runs the bell squeezes and lets go on the same
  4.2s cycle the held clock breathes on, quick in and slow out, the rim
  flaring a little on the squeeze. Each squeeze is a stroke: the bell jets
  up with it (a tenth of its radius) and sinks as it lets go, and the
  tentacles slacken and draw after it, never stretched past their length. Left alone it
  wanders a little either side on two slow slides that do not line up, leaning
  into the one it is on, with each depth of the trails reading the slide from
  a moment earlier so they drag. A slow wave travels down every
  tentacle and arm, a few ink bubbles rise off the crown, and on the night
  paper the sense organs flicker unevenly and the glow swells with the beat. It is the one drawing in
  the app that moves on its own, so its loop never parks while it is open;
  reduced motion gets a still jelly with no wave, no beat and no bubbles.
- **Done.** Every other tentacle tip lights with a bead, the jelly's version
  of the fan's flowers, and the pencil goes.
- **The pencil sketch** is the whole jelly at full length, dotted, and it
  beats with the bell so the ink never slides off its own underdrawing. Taken
  hold of, it goes with the bell and fades to a third as the jelly leaves its
  place, so a dragged jelly never leaves a full-size ghost standing where it
  hung, and it comes back as the jelly settles. **The
  floor** is a pencil line with a few grains of sand in place of grass.
- **The hand.** The jelly is not the tree, and it is not pulled the tree's
  way. It is a thing in the water: a finger only takes hold where the jelly
  is (the bell and the column of trails, with a little slop for a fingertip),
  and empty water lets it through. Taken, the bell goes where the finger
  goes, close to one for one and any direction, easing off only at the edge
  of what the frame can spare (up stays under the header, down stays off the
  floor). The bell leads and everything hangs from it: it leans into the pull
  about its rim, and each trail's root stays on the drawn rim as it leans,
  leaves it heading down, and only then bends into the wake, each trail by
  its own amount, so they never stream out as a comb. No trail ever
  stretches: a lifted bell brings its tips up with it rather than drawing
  them out, and a pushed-down one bunches them with the tips held, while a
  full jelly at rest still touches the floor. Let go and it bobs back past
  where it started once, on a softer spring than
  the fan's, and keeps the speed of the hand, so a flick is thrown.
  Touching it makes it clench, the same squeeze as the beat, laid over it. A
  poke (down and up inside 350ms and 6px) is the clench and then a jet, up
  and away from the side that was touched. A cursor going by with no button
  down only shows a grab hand on the jelly: it moves when clicked, never for
  a hover. None of it
  touches progress. The canvas takes `touch-action: none` for a jelly, so
  vertical pulls are the jelly's and not the page's; reduced motion gets a
  jelly that does not answer a hand at all.
- **A held clock** narrows and deepens the bell and draws the
  trails in under it on the fold spring, and the beat, the wave and the
  bubbles stop.
- **Open mode** hangs it lower, under the header. On the night paper it is
  bioluminescent: a glow of its own colour behind the bell, the sense organs
  on the rim lit, lit tips that glow when a sitting runs its course, and a
  little marine snow drifting slowly up the whole screen.

Geometry and drawing are in `lib/jelly.ts` (`buildJelly`, `drawJelly`,
`jellyBeat`); `StudyFan` draws it when `species="jelly"`. The Settings row
shows every choice as the real drawing, grown most of the way.

### The wood
Not offered on the timer since December 2026: the timer draws only the deep.

The fourth drawing made for the timer.
Where the deep sinks, the wood stays put and grows up round the reader. It is the
tree, exactly the tree, standing in a land that ages as the reader sits:
grass comes up round its foot in the first minutes, the meadow flowers over
the first quarter hour, bushes come with the scrub, young trees rise behind
it, and a long sitting ends in old growth with a fallen log, fungi and a
trunk too wide for the page. Every rule above about the fan holds for the
tree in the middle of it; the wood is what stands around it. Code in
`lib/wood/` (pure, node-tested in `lib/wood/wood.test.ts`) and
`components/WoodScene.tsx`.

- **Succession runs on focus.** The land ages on the sitting's focus time,
  pauses and breaks left out, and never goes back: meadow from 0, scrub from
  15 minutes, young wood from 50, high wood from 110, old growth from 180
  (`lib/wood/succession.ts`). A line under the clock says where it has got
  to, "young wood · 46 years", the digits in mono and the words in the
  serif, the same division the "in this session" line makes. When it turns
  a stage the wind gusts through and a note in the hand appears in the
  margin for a few seconds ("scrub, year 5"), and then the margin is clear.
- **The page stays a page.** In the block frame the wood is pencil and pale
  wash over the reader's own paper tone, with the rules showing through: a
  pencil horizon, a far treeline washed in, grass as a few strokes, the
  wood's trees drawn as fans (the same drawing as the tree, grown on the same
  rule, faded by how far back they stand). Nothing is painted edge to edge.
  On the open screen it is the night paper and the wood is drawn in light on
  dark, with stars and a moon off to one side of the crown, never behind it.
  On the page the tall trees stop short of the top edge, which is the
  reader's own tree's to reach; on the open screen the land fades softly
  behind the clock and the buttons, so the chrome is never read against a
  log or a thicket. Anything standing on the ground casts a faint shadow.
- **Everything is rolled from a key.** Each sitting's wood is named by its
  course and its start (`woodKey`), and everything in it (the weather, the
  wind, the season's leaf, the layout of the land, who lives there) is
  rolled from that name, so a reload, the still frame behind the log sheet
  and the line on it all rebuild the same wood rather than remembering one.
  Half of each stage's species are rolled from the course alone, so a course
  grows the same regulars sitting after sitting.
- **Who lives there.** Animals are rolled from a grammar the way the
  Creature Lab rolls sea life: songbirds, a hawk, owls, bats, butterflies,
  moths, dragonflies, bees, fireflies, deer, foxes, hares, hedgehogs, each a
  body plan whose parts the dice move, drawn as one outline with its
  markings clipped inside it, like a natural-history plate, never a cartoon.
  Each has a Latin name that the same animal always keeps. They keep hours:
  the block frame is a day wood, the open screen a night wood (owls, bats,
  moths, and fireflies low in the grass flashing on their own species'
  rhythm); deer and foxes come at dusk, which is either. Within a stage a
  few species turn up all the time and most rarely, on a long tail. Nothing
  says which is rare.
- **Arrivals, not a simulation.** Focus time is cut into seconds and a hash
  of the key decides whether anything arrives in each, more often as the land
  matures; each visit is a pure function of time since it came. Nothing new
  comes during a break, and whoever was there drifts on slowly and leaves.
  A small screen shows fewer of the same animals, never different ones, and
  big walkers are capped so a herd never walls off the page.
- **Birds land on the tree.** A bird can fly in and sit on one of the tree's
  real branches, riding it as the wind moves it, drawn on the tree's own
  canvas in the same frame. Take hold of the tree and every bird on it goes.
  When a new block's tree is younger than the branch a bird chose, it leaves
  from where it sat.
- **A family.** Each sitting's first tree rolls a habit of its own (how it
  splits, how hard it reaches up, its leaf and its flower), and every later
  block grows the child of the block before (`treeForBlock`). The fan with
  no habit is drawn to the digit as it always was, which a checksum test
  holds. A finished block's tree steps back into the wood behind the one on
  the clock and stays there for the sitting, so a long afternoon leaves a
  small grove of relatives. They stay in leaf; only the reader's own tree
  flowers, because only it says a block is done.
- **Rare, and unannounced.** Some old growth grows a fairy ring. About once
  in two hours of focus a stag comes out on the far side, stops, and stands.
  Nothing marks either.
- **Pause, break, stillness.** A held clock lets the wood come to rest over
  a moment (the scene clock is eased, not cut) and the whole scene takes the
  same `quiet` loss of colour the tree always has. A break is a rest: the
  land waits, nobody new comes, and the wind and whoever is there move at
  under a third of the pace. Reduced motion gets a still wood, redrawn every
  thirty seconds as it grows, with no wind and no birds moving.
- **The log sheet.** Under the sitting's figures, one line in the serif, lower
  case: "grew into young wood · 50 years · met *Sylviapis pratensis*", with
  a small ink sketch of that animal. It names the rarest thing that came
  and was visible on any size of screen. No counts, no score, nothing to
  beat; a sitting the app closed for the reader gets no line, and nor does
  any drawing but the wood.
- **Cost.** The standing land is drawn once per step of growth into its own
  canvas, trees are cached sprites, the scene runs at thirty frames a second
  on at most one and a half device pixels, and the tree only puts its ink
  down two dozen times a second while nothing but the wind is moving it. A
  governor thins the flowers and fireflies if frames run long.

### The deep
The one drawing the timer has. There is no picker. The jellyfish is still the drawing that grows and
answers a hand; around it is an ocean the reader sinks through as they sit,
generated for the sitting. Every rule of the fan and the jellyfish holds: it
only ever grows, it never runs backwards, and none of it touches progress.

- **Depth is focus time.** Breaks and pauses do not sink you and nothing
  brings you back up. The zones are the ocean's own: **sunlight** to 15
  minutes (0 to 200 m), **twilight** to 50 (to 1,000 m), **midnight** to 110
  (to 4,000 m), **abyss** to 180 (to 6,000 m), and past three hours the
  **trench**, which is sunk into slowly. Open mode says the depth after
  "since", mono digits in the serif line: `since 14:20 · 1,240 m down`.
- **The dive passes places** (`lib/ocean/places.ts`). The zones say how
  deep; a place says what this stretch of the sea is. The dive is cut into
  legs at round depths (each zone's top, the twilight again at 500 and
  750 m, the midnight every 750 m, the abyss every 500 m, and the trench
  every 250 m: a new place every eleven to fifteen minutes in the first two
  hours, which every sitting passes through, and about every 21 minutes
  past three), and each
  leg is one real piece of the deep sea, rolled for the sitting from the
  ones that live at that depth and never the one it just left nor the one
  before that, so a long night never goes back and forth between two: in
  the light the reef,
  the kelp forest, open water with no rock in it, or the wreck; in the twilight its
  open water, the drop-off (a wall down one side), the canyon (walls both
  sides, further apart than the trench's, grown with fans and whips) or the
  scattering layer (open water so thick with lanternfish and hatchetfish
  that sonar takes it for the bottom: more animals than the minute would
  hold, nearly all in schools, heavy snow, plankton quick to light, and
  pinpricks of light hanging in it, each lighting for a breath on its own
  slow beat); in the midnight its
  open water, the cold-water coral mounds, a seamount's flank or the brine
  pool; in the
  abyss the abyssal plain, a vent field (four black smokers, not the
  sitting's two) or a nodule field; and in the trench the trench wall, the
  rubble slope, the hadal floor, a cold seep, the sea cucumber flats, a
  xenophyophore field, the narrows (the walls pinched in, the water darker)
  or the overhang (one wall leaning out over the water, undercut beneath),
  until the last leg, which is always challenger deep: an arrival, nine
  hours and eighteen minutes of focus down, its margin note saying so
  (`the bottom of the sea · challenger deep · 10,500 m`). It is past the
  last fish, as the real one is (none has been seen below about 8,400 m):
  where its pool would have had a fish there is an amphipod swarm or a
  swimming sea cucumber, half its places are on the floor, the walls stand
  at their narrowest, and its floor is the bottom's own, pale ooze with a
  few xenophyophores, a sea cucumber or two and their tracks, and the
  amphipods in little crowds picking over it. A place has its own
  animals (a pool to a leg), its own rock growth, its own walls or floor,
  and a haze and a weight of snow in its water, which ease in over a
  minute and a half as it begins.
- **Open water has its great school** (`lib/ocean/vortex.ts`): out where
  there is no rock, two hundred fish of the place's own schooling kind (or
  jacks of the sitting's own, where its pool has none) mill in a slow
  cylinder off to one side, taller than it is wide and tilted toward the
  reader so the ring of it reads, once round in a little over a minute, the
  near side larger and darker and carried one way, the far side smaller and
  fainter going back. It eases in over the first minute and a half and out
  as the light ends.
- **Two places have a landmark** (`lib/ocean/landmarks.ts`, inked by
  `landmark-draw.ts`), passed once, out from one edge of the page, its
  middle crossing the middle of the page at the middle of its leg, sliding
  up at the kelp's pace with the rocks, which keep to the other edge while
  it is there; and a landmark comes once a sitting at most, since twice and
  it is not one. **The wreck**, in the light: a steel ship lying on the
  reef's slope, bow raised, her stern run into the page edge and her keel
  let go of into the boulders drawn over it, so she lies in the reef and not
  on it; plated and riveted, hatched down her side, rust running from her
  rivets, a row of portholes with the glass gone from some, a hole torn in
  her side, a broken rail, the stump of her deckhouse, a mast leaning out
  over the bow with a stay sagging from it, and the reef's own coral and
  fans grown up from her deck. **The brine pool**, at midnight: a ledge of
  the slope with a lake lying in a hollow of its top, filled to the lowest
  point of its rim, dark and glossy, its shore line sharp (brine and sea do
  not mix), a faint haze lying on it, mussels packed along its near shore
  and thinner on the far, and brine spilling out of its end, along the rock
  and over the lip, down the face. Its surface glints, a glint sliding
  slowly along it, and streaks run down the spill; over the dark it stays
  findable, as the walls do, and its glints catch the jelly's light. Neither
  is in a kept picture yet.
- **The sea follows the calendar** (`lib/ocean/season.ts`), read off the
  day the sitting started, so a sitting dived again is in its own season.
  In spring the plankton blooms in the light: from late March to May the
  snow up there thickens by up to half again and the lit water greens a
  little (a haze over the place's own, fading out through the twilight);
  about six weeks after, what the bloom made has fallen, and the deep's
  snow is heavier by up to two fifths. All of it eases with depth, so
  nothing steps at a zone's edge. The timing is a northern sea's; nothing
  on the page names a season. (Sightings do not follow it: their rolls are
  fixed so no saved sitting's ever move.)
- **The weather is the day's** (`lib/ocean/weather.ts`), read off the day
  in the sitting's key like the season, so every sitting on one day is
  under the same sky, and coming in spells (a day is often the one before
  it again, two and a half days on average): bright (about three days in
  ten: the light off the surface and the shafts stronger), clear, overcast
  (one in five: the light off the surface and the shafts mostly gone, the
  light water greyer, flat), rain (one in ten: greyer still, rings
  spreading on the surface overhead in the first seconds, and in the tank
  a soft high hiss of the rain on it, fading as the sitting sinks), or a
  swell running (one in eight: the shallows surge, the snow swinging back
  and forth together and the shafts swaying further). All of it eases out
  with depth and is gone by the end of the light; nothing on the page names
  it. A key with no time in it is a clear day.
- **Each leg has its own water** (`Leg.water` in `places.ts`), rolled for
  it: in about a third of them the current runs the other way to the
  sitting's, so most of what swims there swims the other way; the water is
  a little clearer or murkier than the sitting's; it holds more or less
  snow than its place usually does; and its plankton answers a hand more
  or less brightly. All of it eases in over the minute and a half a place
  takes to arrive. The snow keeps drifting with the sitting's own current,
  so it never jumps. The first leg's water is the sitting's.
- **Some floors have something on them** (`lib/ocean/floor-life.ts`,
  `Place.floor`), all of it real and all of it still, drawn once with the
  floor: a cold seep's mats of bacteria, white with a little ochre, clam
  beds along their edges and clumps of thin pale tube worms; the nodule
  field's manganese nodules, black lumps half sunk in the ooze, thicker
  toward the viewer; xenophyophores, single cells the size of a fist, balls
  of crumpled lace and a few grown as plates; and on the flats, sea pigs
  (plump, their stubby feet under them, their feelers up at the front) and
  small glassy ones, with the furrows they leave across the ooze and the
  coils along them. A floor with something on it sits a little higher up
  the page, so there is room to see it, easing up and down as places
  change; and what lies on it is laid over the dark as the walls are, so
  it stays findable beyond the jelly's light. A picture lays the floor of
  the place the sitting ended in along its own ground, its tracks
  following the ground's line and kept short of the trench's cleft. Its haze is held within a
  few steps of the zone's colour: the deep stays dark, and a place is told
  by what is in it, not by a tint. A long sitting keeps arriving somewhere
  it has not been, and two long sittings do not go the same way.
- **The trench has walls** (`lib/ocean/walls.ts`): from its first metre,
  cliffs stand down both edges of the page and close in as it deepens, a
  tenth of the width each side at 6,000 m, a quarter and more at the bottom,
  the middle always open for the jelly (and more of it open on a narrow
  page). The drop-off and the seamount have one, down one side. A wall
  slides up with the rocks, grows in from the page's edge where its place
  begins and goes back into it where the place ends (unless the next place
  is walled there too, when it runs on), and its line steps out in ledges
  and leans back under them, so it reads as broken rock, never a hem. In
  the narrows both walls stand further in, easing in and out at the ends
  of the place; at the overhang the wall on one side twice runs out in a
  lip far over the water and is hollowed back in under it. It is
  engraved as every rock is (`inkWall`), drawn in strips that share one
  seed and the wall's own coordinates, so nothing on it repeats and no join
  shows. In the dark it stays faintly seen beyond the jelly's light, the
  way found things do.
- **The water is a wash, not a blue.** Sea-glass grey-green under the
  surface, through slate, settling by the midnight zone on the night paper
  (`#1A1815`) and then the desk colour (`#110F0D`) in the abyss: sinking is
  the page going from day to night. The course colour tints it while there is
  light, and light shafts come down, slanting and swaying, in the sunlit
  water only. Marine snow drifts up the whole way.
- **It is painted, not filled** (`lib/ocean/wash.ts`): the depth's colour is
  laid as bands of glaze, one over the last, each stopping in a ragged edge
  with the dried tide line a wash leaves, and under them pools, blooms,
  brush strokes and paper grain. The darkest water carries the most of it, so
  the deep is never a flat black. From a step back it is the same water; up
  close it is a watercolour, like the animals in it are ink. It is painted
  once to a sheet, and a frame only lays the sheet down.
- **The shafts are sheaves, not stripes**: uneven soft rays painted once and
  swayed, and the marine snow inside one comes up brighter, caught in it.
- **Light off the surface** (`lib/ocean/caustics.ts`): in the sunlit water
  the wobbling net of light a pool floor shows plays over everything, the
  jelly included, strongest near the top and gone as the light is. Faint
  enough never to cost the clock anything; reduced motion has none.
- **Below the light, the jelly is the light** (`lib/ocean/glow.ts`). From the
  midnight zone down the water closes in, and what can be seen is what is
  near the jelly: a pool of its own faint glow that follows it when it is
  taken hold of and moved. Animals out of it fade toward the dark, except the
  ones with lights of their own, which go on blinking out there. Found
  things (the whale fall) stay faintly seen.
- **Colour goes as the light does.** Water takes the warm end of the light
  first, so the animals are drawn as they would look at their depth: a pink
  one is grey by the twilight and the blues hold on longest (`drained` in
  `palette.ts`). Their own lights keep their colour, since they are made on
  the spot.
- **The animals are generated.** Every one is a genome rolled from the
  sitting (`lib/ocean/genome.ts`): ten body plans (jelly, comb jelly,
  siphonophore chain, fish, eel, ray, squid, and on the floor starfish,
  crawlers and sea cucumbers) and dozens of traits, with the depth leaning
  on the dice, so the deep ones come out clear-bodied, big-eyed or blind,
  lit, lured. The trench keeps to what really lives there: no skates below
  6,000 m and squid only now and then; its crawlers are amphipods (a curled
  body of segments, the tail bent under, side plates hanging like scallops
  along the belly, thin jointed legs, two pairs of feelers, the forked
  uropods), on the floor and in the water in small swarms; and its floor is
  mostly sea cucumbers, as real hadal floors are (a third of a trench pool's
  places are on the floor, a quarter in the abyss). A sea cucumber is a sea
  pig (plump, higher at the front, its cone feet in a row under it and its
  feelers curving up off the front of its back), a small glassy elpidiid
  with its gut a loop in it and two pairs of small papillae, or, in the
  water, the swimming one: a bag of pink glass with a webbed veil standing up
  off its front and a brim behind (`settle` in `genome.ts` puts each where
  its pool did). On the floor a sea cucumber grazes along a mouthful at a
  time. A fish
  also comes in a **form** (`FORMS` in `genome.ts`): a real family with its
  own silhouette, fins and way of moving, each living only at its own
  depths, so the fish in a sea are different kinds of fish and not one fish
  in different colours. Size, colour, markings, lights and glass still roll
  inside a form, so two species of one form still differ. They are
  drawn like a plate (`lib/ocean/pen.ts`, `sprites.ts`): one iron-gall ink
  for every line in the sea (`IRON_GALL`, near-black on a light ground,
  warm off-white on the night one), colour only in the washes; outlines are
  a pen's, swelling on the side away from the light, thinning and breaking
  where it is hardest, tapering to a hair at a tentacle's tip; bodies are
  watercolour a little under the pastel's own value, graded darker along
  the back, the upper flank let go broadly toward bare paper and a paler
  belly, pooled at its edge. There is no lifted highlight on any body or
  bell: a pale blot or arc reads as gloss on plastic, so the light is only
  that bare paper and the thinner line on the lit side. A fish's snout
  rounds off and its tail narrows to a wrist, and every fish has a tail fin
  at least a fifth of its body long, since a body that tapers to a point
  reads as a lemon. The only fish without one are the forms that truly have
  none: the grenadier's rat tail, the chimaera's whip, the sunfish's clavus,
  and the soft ones (cusk-eel, the two snailfish,
  eelpout, and the gulper, snipe eel and cutthroat on the eel's plan) whose
  fins run round the back end to meet in a point. A fish's mouth is a shut,
  level cleft with the corner turned down, never a smile, except where the
  form is its mouth: the angler's and the dragonfish's open jaws, the
  viperfish's and the fangtooth's fangs, the gulper's gape, the needles
  along the swallower's and the lizardfish's jaws, the snipe eel's bill, the
  whalefish's long bow of a mouth. A jack carries
  one dorsal fin, no higher than a third of its depth and set well back from
  the snout; the other forms carry their own family's (the disc's and the
  sunfish's tall ones, the barracuda's two set far back, the grenadier's
  tall first and ribbon second, the swordfish's one tall sickle), never
  two tall ones side by side, which read as ears. A sea star has five arms at the least, a many-armed one's
  lying nearly straight. A fish with a lure is a dark hunter, never
  see-through: a globe-bodied angler with a jaw and needle teeth, a long
  dragonfish with its light on a chin barbel, or a viperfish; the fangtooth,
  the gulper and the black swallower are dark too. Ribs show only faintly, over the belly of a
  glass fish. Each form is drawn as its family (`formed` in `anatomy.ts`):
  - **jack**: today's fish, a torpedo with a forked or crescent tail; the
    **sardine** the same body slim, small and silver, the tail deeply forked.
  - **disc**: a tall flat disc, the dorsal and anal fins rising from behind
    the head and sweeping back past the tail's root, to a point on an
    angelfish and a rounded lobe on a butterflyfish (which has a short snout
    tube), a small mouth, a long pelvic streamer, often a bar through the eye.
  - **puffer**: round (a puffer, fine prickles on its belly) or boxy (a
    boxfish, a ridge along its back and belly), tiny fins far back, a small
    round tail on a short stalk, a beak of two plates, a big high eye.
  - **barracuda**: long and slim, the lower jaw jutting past the snout to a
    point, a few teeth along the cleft, a small spined dorsal and a second
    over the anal fin, both far back.
  - **sunfish**: a great disc cut off behind, tall blade-like dorsal and anal
    fins at the back, and where a tail would be the clavus, a scalloped
    frill with a ray to each lobe; a small pursed mouth, a small eye.
  - **lantern**: small and blunt, the eye huge, an oblique mouth, a row of
    lights along the belly and a short one above it, a light by the eye and
    a gland on top of the tail's stalk; a small soft adipose fin.
  - **hatchet**: the belly a deep keel stepping up sharply to a thread of a
    tail stalk, silver, a bony blade before the dorsal, the eye a tube up
    through the top of the head with its lens looking up, lights along the
    keel's edge pointing down.
  - **barreleye**: a clear dome over the head with the eyes inside it, two
    green barrels looking up; the nostrils in front of it like a second pair
    of eyes; the pectoral and pelvic fins big and spread flat.
  - **bristlemouth**: tiny and slim, the jaw running back past the eye with
    fine teeth along it, rows of lights down the belly.
  - **viper**: long, the fangs of the lower jaw curving up past the snout and
    the upper ones down outside it, the first ray of the dorsal grown long
    and arched forward over the head with a light at its tip.
  - **fangtooth**: short and heavy, the head most of it, a steep brow, a great
    shut upturned gape with two huge fangs from the lower jaw, pits along
    the head, a small eye.
  - **gulper**: a mouth on a whip, the lower jaw a loose pouch, open a little
    and dark inside; a tiny eye at the tip of the snout, a light and a few
    threads at the tip of the tail.
  - **grenadier**: a big head with a big eye, a pointed snout over an
    underslung mouth and a chin barbel, a tall first dorsal with a stout
    spine, the second dorsal and the anal running as ribbons out to the
    point of a rat tail with no fin.
  - **tripod**: slim, standing on two long rays of its pelvic fins and one of
    its tail, its pectoral rays held up and forward over its head like
    feelers, its eye tiny.
  - **cusk-eel**: long and soft, tapering to a point inside one fin that runs
    round the back end, two threads under the chin for pelvic fins; the
    **eelpout** thicker, with a big rounded pectoral and fleshy lips.
  - **snailfish**: a tadpole of glass, pale pink, the head big and soft, the
    body tapering inside a low fin, a big pectoral notched into two lobes,
    no scales and no lateral line.
  - **flatfish**: lying on the floor and seen from above as a plate shows one,
    an oval with a fringe of fin all round, both eyes on its top side, the
    lateral line arched over the pectoral.
  - **grouper**: heavy, the head big and the mouth bigger, the lower jaw past
    the upper; a long dorsal notched between its spines in front and soft
    and rounded behind, spines on the gill cover, a round tail.
  - **trigger**: a rhombus, the deep head running straight down to a small
    mouth with its front teeth showing, the eye far back up it with a groove
    in front; the trigger (a stout spine and two short ones), behind it the
    second dorsal and the anal mirrored, low and long, a crescent tail.
  - **flying**: slim and silver, the pectorals two long wings narrow at the
    root and broad behind, the pelvics a second smaller pair, the tail's
    lower lobe reaching on past the upper.
  - **trumpet**: a stick of a fish, the snout a long tube flaring at the
    mouth with a barbel under it, a row of free spines down the back and
    the soft dorsal and anal set opposite each other far back.
  - **swordfish**: the bill a flat blade a third of its length again, a tall
    sickle of a dorsal and long sickle pectorals, no pelvic fins, a great
    crescent tail on a keeled stalk.
  - **swallower**: slim and black, long jaws with needles along them, and in
    most species the belly a pale stretched sac hung under it with a fish
    curled up inside, bigger than the swallower.
  - **snipe**: an eel's thread of a body, the eye big, the jaws a bird's bill
    flaring apart at the tips, the upper curving up and the lower down.
  - **whalefish**: a whale's shape with a round blunt head, the mouth a long
    bow back past a speck of an eye, the lateral line a row of great hollow
    pores, the dorsal and anal opposite each other far back.
  - **chimaera**: a big blunt head and a big eye, a rabbit's two plates under
    the snout, wings for pectorals, a tall first dorsal with a spine before
    it, the lateral line wavering down the side, the body running out to a
    whip.
  - **lizard**: a deep-sea lizardfish on the floor, long and round, the head
    flat and the jaw full of needles, propped on its pelvic fins.
  - **cutthroat**: a plain pale eel, its fin round the back end, its gill
    slit low on the throat under the pectoral.
  - **ethereal**: a snailfish of the trench, glass, its pectoral a wide fan
    with long free rays trailing back under it like a gown.

  A
  siphonophore is a colony, not a string of beads: overlapping glass bells
  at its head, a tapering stem with its groups unevenly spaced, trailing
  15 to 40 degrees below level. Jellies are always glass, never a solid
  dome or a flat saucer; below the midnight line every bell is a crown
  jelly, an Atolla (a flat disc with a coronal groove, rim lobes and one
  long trailing tentacle) or a Periphylla (a helmet), its stomach an organ
  seen through glass, a soft wine cone darkest at its tip and fading out
  before the groove, never a dark hole; a sea star is a solid animal, never
  glass, its arms washed, stippled in the shade and ridged with plates; a comb jelly's
  mouth end is one soft curve with its lobes drawn inside it, never a
  notch. Drawn big, the solid ones
  are shaded in contour hatching that runs with the spine, only in the
  shaded part of the body and crossed only in its darkest; the clear ones in
  stipple. Markings are marks, not patterns: spots are dabs of wash, bars
  are brush strokes fading to the belly, never a grid. The fine anatomy comes
  in: fin rays, the lateral line, the gill cover, beads along a third of the
  tentacles at their own spacing, the lights as rings; an eye is an iris set
  in the head, one in profile, with two highlights. Each body plan gets only
  its own parts: an eel is one tapering body with one fin ribbon round it, a
  squid a mantle, fins, arms and two clubbed tentacles. Small, on the live timer, they stay line and wash, since a
  speck has no room for engraving and a phone no time for it. In a picture
  (a print) how much drawing an animal gets is judged by how many of the
  page's hatching lines it spans (`printDetail` in `sprites.ts`), not by its
  pixel size, so the mid and near cast are engraved like the big ones. The rocks,
  coral, kelp, eels, the sightings and the jelly are drawn with the same pen
  and the same ink, so the whole sea is one hand's.
- **An ecosystem, not a zoo.** Each leg of the dive has a pool of twelve
  species (`lib/ocean/pool.ts`), so the animals turn over as one place
  gives way to the next; half of every pool is rolled from the course and
  comes back every sitting of it (a course's sea has its regulars), half
  from the sitting and is never seen again. The regulars turn over slowly
  (`lib/ocean/season.ts`): each of a pool's six regular places has a
  generation six weeks long, staggered, so each week one of them is someone
  new and stays six weeks; the course's sea keeps its character while the
  faces in it change, and someone sitting every day does not meet the same
  sea on day twenty as on day one. A regular's look (which of two species
  of a schooling kind it is) is settled among the regulars alone, never by
  the sitting's own animals. A few species in a pool are common and most
  are rare.
  The fish in a pool are chosen as a set (`composePool`): at most seven in
  the light and the twilight, six at midnight, five in the abyss and four in
  the trench, and never fewer than two, so no stretch of the dive is
  fishless; and every one a different kind, except that a schooling kind (a
  sardine, a flying fish, a lanternfish, a bristlemouth) may come twice as
  two species that look different. The course's regulars choose their kinds first, from their own
  dice, so they are the same fish in every sitting; the sitting's own lean
  toward the kinds its place is known for (`fishForms` in `places.ts`). An
  eel is now and then one of the eel forms that live at its depth (a snipe
  eel, a gulper, a cutthroat). In the abyss and the trench a thing on the
  floor is now and then a fish lying there: a tripod fish, a flatfish, a
  lizardfish or an eelpout, and in the trench only an eelpout, less often.
  Where only one kind could take a place (one eel form, one floor fish),
  it takes it less readily, so that one kind is not in every pool. A form
  keeps its own pace: a mola barely moves, a swordfish is the
  quickest thing in the water, a barracuda close behind.
- **It fills as you sit.** A handful at the start, about thirty by the hour,
  about sixty by two, capped. Far animals are small, faint and slow, near
  ones large and in full ink, and never more than four near. Schools cross as
  one flock, and only the forms that school come in one (jacks, sardines,
  flying fish, lanternfish, bristlemouths): a puffer, a disc or a mola comes
  alone. Swimmers undulate, bells beat, rays flap, and the floor has a
  few things shuffling on it once the abyss is reached, with vents breathing
  where the sitting rolled them (four of them in a vent field), each a black smoker: a knobbly mineral
  spire with side spurs and one-sided flanges, engraved up its shadow side
  and crusted in stipple, never stacked rings or a turret. Anything that wanders over the header, the
  face or the controls goes faint there, so the clock always reads.
- **The jelly has a family.** In the deep the jelly's own body is rolled too
  (tentacles, arms, fringe, the height of its bell, a lean toward another
  pastel), so each sitting's jelly is a different animal, and each block's
  jelly is the child of the last, a little changed (`lib/ocean/lineage.ts`).
  A finished block's jelly hangs back in the water as part of a bloom that
  stays for the sitting, faint, and fainter still behind the hero.
- **Pause and break.** Held, the ocean eases to a stop over about 700ms and
  goes grey, the way the rest of the screen does; the jelly closes as it
  always has. A break is a rest on a ledge: nobody new arrives and you do not
  sink, but the water keeps breathing at a third of its pace, and whoever was
  in it swims on at that pace and leaves, the wood's scene clock
  (`lib/wood/clock.ts`). Arrivals are focus seconds; where an animal or a
  sighting has got to is read on the scene clock, so nothing hangs mid-stroke
  for five minutes.
- **Reproducible.** The ocean is a pure function of the course, the moment
  the sitting started (which the log keeps as the first stretch's start) and
  the focus and break time: there is no simulation, so a reload puts every animal back
  where it was, and a finished sitting can always be dived again.
- **Reduced motion** gets a still, brought up to date every half minute.
- **Performance.** Each species is inked once to a sprite and then only
  placed; the canvases have a pixel budget, and a struggling device gets a
  thinner far layer, then fewer pixels. The ocean's code is fetched only by
  someone who has chosen it.

- **The way down is marked.** For the first minute and a half the surface
  shows from below, a bright rippling ceiling at the top of the water that
  rises out of view. Crossing into a new zone is a moment: a faint shimmer
  (the thermocline) rises through the water over four seconds. Crossing
  into a new place, its name and depth are written in the margin in the
  hand for six seconds, then go: with the zone's name as a zone is entered
  (`abyss · the vent field · 4,000 m`, or just `twilight · 200 m` where the
  place is the zone's own open water), and alone within one
  (`the rubble slope · 7,000 m`). Each whole hour of focus is written the
  same way, in words and metres (`four hours · 6,714 m`), so a long sitting
  reads as a way travelled; one that lands while a place's name is up waits
  until it has gone. Only a crossing actually watched is marked: a reload,
  a still or reduced motion never announces one.
- **The water answers a hand, without taking it.** In the dark, a tap
  lights a ring of plankton that spreads and dies away, and a finger dragged
  through the water leaves a wake of it (`lib/ocean/sparkle.ts`), the way
  real plankton lights when it is stirred. The scene only listens: the jelly
  still takes its own pointer, and empty water still lets a hand through.
  Reduced motion has none of it.
- **Some of them behave.** A few species are curious: they come in from
  their side, circle the jelly once or twice, wide of the bell, turning edge-on
  as they come round rather than flipping, and leave the other way. Lit
  species blink, each in its own rhythm, a flash that dies away and then the
  wait. And each kind of fish moves as its family does, still a pure
  function of its second: a barracuda hangs still and then darts, three
  times across the page; a snailfish, an ethereal snailfish, a barreleye, a
  grouper or a trumpetfish hovers, drifting on between long pauses; a
  grenadier swims head down, low over the floor, as the cusk-eel, the
  cutthroat, the chimaera and the snailfish keep low too (none of them comes
  over to look at the jelly); a mola rolls slowly as it goes; on the floor a
  tripod fish stands on its stilts where it came down, facing the current,
  and never moves, a flatfish lies still and now and then shuffles on, a
  lizardfish lies in wait and twice lunges a little way, and an eelpout
  barely stirs.
- **They notice each other** (`interact` in `schedule.ts`), worked out from
  where everyone is at that moment and nothing else, so it stays a pure
  function of the second: a school in the way of a hunter (a barracuda, a
  swordfish, a grouper, a viper or a dragonfish, an angler, a fangtooth, a
  swallower, a squid) parts round it, the nearest turning tail, and closes
  up behind it as it goes; a low swimmer (a snailfish, a cusk-eel, a
  grenadier, a chimaera, a cutthroat) passing near an amphipod or a sea
  cucumber on the floor dips toward it, nose down; a grenadier, a chimaera
  or a cusk-eel nosing along the floor kicks up a low flat cloud of silt
  now and then; and whatever crawls along the floor leaves a faint furrow
  behind it, fading back toward where it set out.
- **Kelp, where the light is.** About half of sittings start at the edge of
  a kelp forest (`lib/ocean/kelp.ts`, drawn by `kelp-draw.ts`): five to nine
  winding stalks at three depths, the far ones smaller, paler and hazier, on
  one side of the page; if the other side has any, it is a straggler or two,
  never a second curtain. They root on a heap of boulders far below and reach
  up to the surface, where the canopy bends over and lies a short way along
  it, sagging a little, then trails down past the edge of the clump on a
  slant, so the forest never ends in a straight cut. Each stalk leans a few
  degrees out from its wall and winds as it goes. Each blade is a strap
  six to ten times as long as it is wide, its margin ruffled, a small gas
  bladder at its base and no midrib, since a midrib makes it a leaf;
  streaming away from the wall, opaque, filled and
  inked one at a time from the back forward so blades never show through
  each other, in a golden-brown wash with its own darker ink, draining toward
  the water's colour as it goes down. It is the one plant in the sea
  and it stays in the sunlit water, since nothing grows where the light has
  gone. The reader starts among the tops and sinks past them: the stalks slide
  up the page, swaying on the slow clock with the sway travelling up them, and
  lean with the current; the ledge rises into view about six minutes in, its
  holdfasts gripping the rock and the rock bleeding away below like a wash
  run dry; and by the end of the sunlit zone the reef has gone up and out of
  sight and the water is open. Under the frame's paper bleeds, and faint
  wherever the open screen is written on, like the animals.
- **Rock, and what grows on it.** Now and then, most eight-minute stretches
  of focus, a rock juts in from one edge of the page and slides up past the reader
  with the kelp's pace (`lib/ocean/outcrop.ts`). What grows on it is what grows
  at that depth, because life follows the light: in the sunlit water,
  branching coral, brain coral, sea fans, anemones, tube sponges and urchins
  in the course pastels; in the twilight, plate coral, fans and whips with the
  colour draining out of them, since the sea takes the reds first; from the
  midnight down, glass sponges, sea pens and black coral, pale as bone, the
  sea pens' few lights the only colour. A place can grow its own: the
  cold-water coral mounds grow white branching coral (it is real, down to
  about 3,000 m) among sponges, lilies and brittle stars; the seamount and
  the trench wall, sponges and sea lilies; the rubble slope, little but
  brittle stars. Reef colour never grows in the dark, whatever the place.
  The reef has more rock than anywhere: a second rock half a slot out of
  step with the first, on dice of its own (so every rock the first rolled
  stays where it was), off the first's edge, so there is rock and coral on
  its page most of the time; the cold-water coral mounds get one too, less
  often. Open water has no rock at all. A sitting that started in kelp has no
  coral in the sunlit water, since the two never grow in the same sea.
  Some rocks in the light and the twilight carry a patch of sand with a
  colony of garden eels standing up out of it, leaning into the current;
  tap near them and they drop into their burrows, then come back up one at
  a time a few seconds later (`lib/ocean/garden-eels.ts`). A rock is one of five
  shapes, rolled per rock so the reef never repeats one vocabulary: a heap
  of lumpy boulders with a broken top, undercut lips and clefts; a flat
  slab; a spire; an overhang; or a field of loose boulders. Its foot runs
  back into the wall and fades, the pen thinning out first and the wash
  after it on its own ragged line, never a hem or a square bottom; a far
  rock is a pale wash with a broken hairline, never lineless smoke
  (`rockShape`, `inkRock` in
  `outcrop-sprite.ts`, shared by the kelp's ledge and the pictures). Stone
  is engraved, not modelled: short, near-straight strokes all one way, about
  twenty degrees off vertical along the light, dense on the shadow side,
  almost none on the lit face, crossed only in the darkest fifth, and never
  contour lines wrapped round the form, which read as a shell. Every near
  rock carries two to four broken, near-level bedding lines with a ledge of
  shadow under each. No highlight is ever added: the lit edge is a hair of
  bare paper left inside the outline. Nothing stands as a cap on a stem;
  a rock is never more than about half again as wide as what holds it up.
  At night the pale ink hatches the lit faces instead, and is never
  crossed, laid in uneven lanes (each up to a third of the spacing off, each
  stroke a few degrees off the set) so fine hatching never beats into a
  moiré. A pinnacle comes to a broken point, one dominant spire with its shoulder
  well under half its height and its top broken on one side; a slab is two
  beds, the upper stepped back by a third or more so a bench shows, never a
  stack of like beds. A wall is washed right up to its line, the stone just
  inside its lit edge lifted toward the paper but never left open to the
  water. Walls, trench faces and floors are engraved the same way, not
  washed: on the cream paper the wash is only a light tint and the hatching
  carries the value, closer and heavier on darker stone; depth takes a
  wall's ink strength more than its strokes, so a wall far down is still
  drawn; and nothing on a wall repeats, so scallops or tiles there are a
  bug. Every rock is outlined as far down as its wash goes. Plate coral
  is a rosette of thin plates from one root, never a shelf on a stalk; tube
  sponges grow as a fused clump of uneven tubes, each with a rolled rim
  round a dark mouth, shaded up the tube and never round it. In a
  picture's deep the walls and floor gather sea pens (broad crescent leaves
  in two ranks), stalked crinoids (a lily of feathered arms nodding on a
  jointed stalk), brittle stars, glass sponges, whips and anemones. Sea fans
  are a flat net, wider than tall; sponges are lopsided vases with a rolled
  lip. Each rock is inked once to a sprite and then only placed, and like
  everything written on the page it goes faint where it crosses the clock.
- **Now and then, something rare.** One roll a minute against the zone's
  rare events, never two within eight minutes, and the odds are flat per
  minute: a long sitting has more minutes to be lucky in and no more luck per
  minute. In the light, a whale's shadow goes slowly over (about one sitting
  in four that reaches the twilight). From the midnight zone down the water
  sometimes lights up, a cloud of tiny animals flashing that comes up over
  seconds and never at once; less often a giant squid's eye opens at the edge
  of the page, high and clear of the clock, blinks once and goes. It is seen as a plate would show it at
  the trim: the eye fully on the page, round-pupilled with one small sharp
  catchlight, set in the head of an animal far bigger than the page; the
  mantle runs up and off, a collar line sits behind the eye, the lid folds
  come to a corner toward its front, and below it a bundle of arms curves
  in, the front one with its suckers. The page's edge is its only straight
  edge; the mantle and arms are let go along their length, never cut. Its
  skin is one thin umber wash, darker toward the trim and hatched there,
  with rust chromatophores on the cream paper and grey-brown at night,
  within a few L* of the water. Nothing round it glows. The whale is always the
  whole animal, head, flipper and flukes, the flukes level and seen edge-on,
  the tail stock narrowing to a peduncle and flaring again into a notched
  wedge, never an upright fork and never a needle, the dorsal a
  small low hump two thirds of the way back, one soft grey shape a little over
  half the page long. In the abyss,
  about one three-hour sitting in a hundred and fifty, something very large
  goes past behind everything, a dark flank with lights along it; no head, no
  tail. Nothing is announced and nothing is scored.
- **And a second, later roll of them** (`lib/ocean/sightings-shallow.ts`,
  `sightings-deep.ts`), which only lands in minutes the first roll left well
  alone, so no sitting saved before it lost or moved anything. In the light,
  a turtle comes in from the side, stops short of the jelly and looks it
  over (turtles eat them), then thinks better of it and goes; it is drawn
  as a plate draws one, each scute streaked from the corner it grew from
  and the dome hatched, a round eye with no lid, a beak whose edge runs
  straight. From the twilight down, a siphonophore longer than the page
  drifts across, so both ends are never seen at once: six to ten clear,
  overlapping swimming bells at its head, a stem that thins to a thread,
  its feeding groups at uneven intervals, never level (on a screen it sags
  corner to corner, in a picture it hangs from its head at 15 to 40
  degrees); and, rarest of anything, an oarfish hangs
  nearly upright at one side, silver, its red crest running the whole length
  of it. From the midnight down, a single light bobs in the dark, and for a
  moment the teeth behind it show. In the abyss, a dumbo octopus hovers by
  on its two ear fins, an upright mantle rowing over a webbed skirt,
  leaning a little forward, its crown darker, its two eyes dark dots with a
  catchlight set wide on the sides of the head, as a plate draws them;
  and a whale fall can arrive on the floor: a skeleton half sunk in the silt,
  seen a little from above, a spine of vertebrae on a gentle S with paired
  ribs, some broken, a rorqual's skull (a broad flat rostrum, the nostrils
  in their recess, the wings over the orbits) and its two bowed jaws, every
  bone lying on or in front of the floor's line, and crabs working along it, which stays for the rest of the
  sitting once it has come. The recap names whichever was rarest, as it does
  the others.
- **And a third roll** (`drawManOWar` in `sightings-shallow.ts`), landing
  only in minutes both rolls before it left well alone, for the same
  reason. In the sunlit water only, since it lives at the surface, about one
  sitting in seven, a Portuguese man o' war drifts over: blown in off its
  side of the page along the top, it slows in the outer third, clear of the
  clock, and goes up and out of the light as the reader sinks away from it.
  It is a colony, kin to the siphonophore, and drawn as one: a lopsided
  float of blue glass, its front end narrowing and turned up, clear on top
  and bluer underneath, with a low frilled crest along its back, pleated and
  rose at its edge, rocking on the swell; under the float a crowd of
  polyps, small lavender sacs and tight curls; and its fishing lines, six
  to nine, one far longer than the rest and hanging nearly to the foot of
  the page, each an ink line over a blue wash, beaded with stinging cells
  closer together near the top, coiled tight under the float on most of
  them, tapering to a hair. The wind has it, not the water, so its lines
  trail behind it on a slant (hanging nearer straight on a narrow page,
  never off it), and each draws itself up now and then and lets go, the way
  they reel in what they catch. It is the bluest thing in the sea and still
  a pastel. A picture leaves it out: it lives at the surface, and the top
  of a picture is kept for the window of sky.
- **And a fourth, for the trench** (`lib/ocean/sightings-hadal.ts`), landing
  only in minutes all three rolls before it left well alone. The trench is
  most of a long night, and before this roll it saw a sighting about once
  in six hours; now it is about one an hour, each something a lander's
  camera has really caught down there, and the animals in them are the
  sea's own, inked by the same sprites as everything that swims by:
  - **a fish fall**: a dead fish sinks and lands on its side with a puff of
    silt; the amphipods come in along curving paths from every side and
    cover it, busy there; the snailfish come in low and hang near, lunging
    at them now and then; and as they all go, the fish is a skeleton, a
    spine, ribs down to the floor, the skull with its socket.
  - **a slide of silt** off one wall: billows roll out low across the floor
    and rise and spread as they go, the lower water goes thick, then it
    settles. Wash only, no line: it is a cloud.
  - **a supergiant amphipod**, a hand long and pale, walking across the
    floor from one side to the other, bobbing with its steps, puffs of silt
    where its feet come down.
  - **the snailfish gathering**: a loose crowd of them, two kinds, coming in
    low from both sides to hang over one spot, milling, then drifting off.
  - and the dumbo octopus gets a second chance in the trench, at a rate of
    its own.

  A picture carries the fish fall, the amphipod and the gathering, caught
  at their fullest (the fish covered and the snailfish come, the amphipod
  mid-walk, the gathering whole): each set on the ground on the side away
  from the way down and slid along it the least way to where it is clear
  of the hero, the jellies, the rocks, the walls and the other rare things,
  on ground level enough under it and never in the cleft, tried smaller if
  it will not fit, and left out if it still will not. The slide of silt is
  left out, a passing cloud as the man o' war is a passing float.
- **And a fifth, for the first three hours** (`lib/ocean/sightings-early.ts`),
  landing only in minutes all four rolls before it left well alone. Every
  sitting passes through this water, and before this roll it saw a
  sighting about once in two hours; now it is about one an hour all the
  way down, and a 25-minute sitting sees one about half the time. Each is a
  natural-history plate, inked once a size to a sprite and only placed:
  - **a pod of dolphins** (the light): four to seven common dolphins high
    in the water, strung out and staggered, each rising and falling and
    pitching with its kick; a dark cape dipping in a V under the dorsal
    fin, the pale belly, a buff patch on the fore flank.
  - **a manta ray** (the light and the twilight), seen from beneath as a
    diver sees one: a broad diamond with the head forward of the wings'
    roots, short rolled horns either side of the wide mouth, five gill
    slits a side, a pale belly with the back's dark showing round its rim
    and every manta's own spots; its wings beat slowly (eight inked frames
    on the slow clock) and it banks a little as it goes.
  - **a whale shark** (the light and the twilight): long, slow, a broad flat
    head and a mouth across its front, dark above with pale spots in rows
    and pale stripes across the back, the belly pale, ridges along the
    flank, a tall dorsal and a small second one, its tail sweeping on its
    own from the root, a remora or two under it.
  - **a sperm whale** (the midnight), come down to hunt: head first and
    slanting down across the dark, the square head a third of it, the long
    pale lower jaw with its teeth, the small eye far back, wrinkled skin,
    a hump and knuckles where a fin would be; its clicks go out ahead of it
    a ring at a time, and the tank knocks with them, a little more than
    once a second, muffled by the depth.
  - **a vampire squid** (the twilight and the midnight): wine-dark, its
    webbed arms spread like a cloak, a fin either side of its mantle like
    an ear, the arm tips lit; a third of the way through it turns itself
    inside out (the two poses taking over from each other softly), the
    black spined inside of its cloak over everything, and lets go a cloud
    of cold blue light that hangs and fades while it slips away.
  - and the abyss's own, once its floor is in view: a fish fall (where the
    rattails come for the amphipods, there being no snailfish there), a
    supergiant amphipod, and a second chance at the dumbo.

  A picture carries these five, each set down whole at its fullest (the
  pod together, the manta mid-beat, the whale shark side on, the sperm
  whale diving, the squid turned out in its cloud of light) at the middle
  of a region of its own, narrower than the page for the big ones so they
  are a picture's size: toward the side away from the way down, facing
  into the page, inside the margins and off the page's foot, the pod high
  in the light, and moved the least way to be clear of the hero, the rocks
  and the other rare thing, or left out if it cannot be.
- **Aquarium sounds.** Only while the deep is the chosen drawing, "The tank"
  appears in the Sound menu and plays a tank heard from
  across a room: a low bed of water that swells slowly, a thin shimmer, the
  hum of a pump, and bubbles that rise now and then, sometimes in a short
  string, all of it pitched low (an octave under where it first sat, which
  read as a little bright). Synthesised (`lib/use-aquarium-sound.ts`), so it works on iOS and
  offline, and a lowpass follows the depth: open at the surface, a low hush on
  the floor. The bubbles thin out as it sinks. And it hears the place and the
  moment, quietly, each a layer of the same water well under the bed and
  faded over seconds (`tankScene` in `lib/ocean/tank.ts`, read off the same
  sitting the scene draws): at a cold seep a faint high fizz and many more,
  smaller bubbles; in the vent field a low roar, and a little of it on any
  floor with the sitting's own vents; while a slide of silt passes, a rumble
  lower still that comes on in a few seconds and dies away slowly; while a
  sperm whale hunts at midnight, its clicks, a knock a little more than once
  a second, muffled by the depth to a carpenter's hammer far off; and on a
  rainy day, while the light lasts, the rain on the surface overhead, a
  soft high hiss. It is
  still a tank heard from across a room. It eases in over about a second and a half and out over a
  little more than one (`lib/audio-fade.ts`, a cosine curve that picks up from
  wherever the gain is, so a tap mid-fade turns around without a step).
- **The Sound menu** (`components/SoundMenu.tsx`) is the one speaker button in
  the timer's header, drawn only in the deep, in the soft ink and not the faint one so it can be found
  on either paper, with a dot in the course colour while anything plays. One
  click plays or stops the tank (that first click is the gesture the browser
  wants, so there is never a second one in the way). Under a finger a tap
  plays it and opens the card at once, since nothing tells a finger to hold;
  another tap closes the card. With a mouse, press and hold, right click, or
  ArrowDown opens it, a small paper card under the button: a switch for the tank, and
  under it a volume line, a pencil rule that fills with ink as it
  rises, a round paper knob, and the level as mono digits. The line is
  `.pl-volume` in `globals.css`; it takes the card's ink, track and knob as
  custom properties so the same rule serves day and night. The level is
  squared into a gain, so the bottom half of the line is the quiet half, and
  is kept in `localStorage` (`akada.aquariumVolume`). Escape closes the card
  before it leaves the screen.
- **Keep the picture.** Beside the speaker, only in the deep: a small picture
  icon opens a sheet (`components/SavePicture.tsx`) with three choices, as
  eyebrow-labelled rows: **what** (this moment, or the whole sitting), **paper**
  (cream or night) and **size** (this screen, or a print at 300 dpi in a
  frame shape: A4/A3/A2, or 8×10/12×18/18×24 in where inches are the habit),
  with the pixel size in mono under it.
  - *This moment* is the water drawn again, once, at the screen's real shape
    and resolution (a 5K screen gets 5K), with none of the chrome, none of the
    page's rules or paper bleeds, nothing faded out of the clock's way, the
    bell open and the colour back if the sitting is held: the sea at its best
    at any depth, every animal in the colour it has in the light
    (`creatureInk(..., vivid)`). Each canvas registers a layer
    (`lib/wallpaper.ts`).
  - *The whole sitting* is the sitting painted as one picture (see "The
    sitting as a picture" below).
  - A print sits on cream rag paper (or the night paper) with a margin a
    little heavier at the foot, a deckle where the paint stops (a fine ragged
    edge with the tide line a wash leaves just inside it), and a plate mark
    pressed round it: a narrow bevel lit along its top and left, the plate a
    shade darker than the margin, like an etching. Fine rag texture
    throughout. No words, no mark of the app.
  - Saving takes its time on purpose. There is no spinner: the picture's
    shape is a pencil outline that fills in strip by strip, with "letting it
    develop…" in the hand under it and a Stop. Pictures are drawn in strips
    and written out as they go (`lib/print/`), so a print bigger than a phone
    will hold as one canvas still saves on a phone.
  - On a phone or tablet the share sheet takes it (after a second tap, since
    the sheet needs a fresh one after a long wait), so it can go straight to
    Photos; everywhere else, a touchscreen laptop included, it is a plain
    download.
  - The finish sheet has a quiet line under the recap to keep the sitting's
    picture, and in Stats every logged sitting that kept its stretches has a
    small picture mark that opens the same sheet for it, since the sea is
    rebuilt from the log.
- **Full screen** is the browser's where there is one (`requestFullscreen`),
  and the header put away where there isn't, which is every iPhone. Either way
  a small exit mark sits in the corner, since the header is where the button
  lives, and the browser leaving full screen puts the header back.

**The recap.** On the finish sheet, under the chain, one line of fact in the
serif at 13px, lowercase, with a small ink drawing of the animal beside it:
`down to 3,102 m · met Hamiophis vitrea · the water lit up`. The metres are
mono digits, the name is the binomial in italic. The animal is the rarest one
that really swam by in the deepest water the session reached, read off the
same rolls the timer drew from on a reference full screen, so it is the same
on any device; the phrase is the rarest event, if there was one. Under it,
a step smaller, the way it went, if it went anywhere: `from the reef down
past the cold seep to the hadal floor`, where it began, one place passed on
the way (leaning toward the rarer, on the route's own dice) and where it
ended. No counts, no "new!", no praise. A recovered session (the clock ran on without the
reader) gets no recap: the ocean would be describing a dive nobody took.

**In the block frame** the deep is laid on the page itself, a watercolour
over the notebook: the rules show faintly through the shallows and are
covered by the deep. On a daylight paper the wash goes dark by the midnight
zone and the jelly's ink turns light with it; on the night paper it is night
water from the start. The wash thins back to bare paper in oval bleeds under
the frame's three corners (the course code, the time range, the tally), and
animals keep out of them, so what is written there reads at any depth. The
pencil sketch and the ground are the jellyfish's, unchanged. Geometry is in `lib/ocean/` (`depth`, `genome`,
`anatomy`, `biome`, `places`, `pool`, `schedule`, `lineage`, `palette`, `events`, `recap`, `kelp`, `outcrop`), the drawing in
`lib/ocean/draw.ts`, `sprites.ts`, `outcrop-sprite.ts`, `walls.ts`, the two `sightings` files, `wash`, `caustics`, `glow`, `sparkle` and `garden-eels` (with `jelly-at`, through which `StudyFan` tells the scene where the bell is), the scene in `components/OceanScene.tsx`,
which draws the far water behind the hero `StudyFan` and the near animals in
front of it. The kelp is drawn by `kelp-draw.ts`, the still-only light (the
sky seen from below, the shafts with their shadows, things that glow
lighting their neighbours, snow at three distances, the dither) by
`light.ts`, all of it with the pen in `pen.ts`.

### The sitting as a picture
"Keep the picture" can paint a whole sitting as one cutaway of the sea
(`lib/ocean/picture/`): the top is where it began, the bottom as deep as it
went, and between them what happened, in order. **There are no words in it
anywhere**: no date, no course, no length. A stranger sees a deep-sea plate;
the reader who sat it can read their evening in it, the way a map of a walk
reads to the person who walked it. It describes and never grades: pauses do
not show and nothing is scored, as everywhere in the deep.

| What happened | How it shows |
|---|---|
| How long the reader focused | How deep the picture goes. Each zone gets its share of the page, not its metres, so a short sitting is an airy, sunlit picture and a long one falls through the dark to the floor. |
| When it began | The light at the surface (`sunFor` in `light.ts`): the shafts lean one way in the morning and the other in the afternoon, white at noon, amber at dusk; after dark the window of sky holds the moon in that night's real phase, and its shafts come down at about half the noon sun's strength (more at full moon), so a night page is lit and never a bare gradient. |
| Which course | The water's tint and the course's own species among the cast, so a term of one course's pictures look like a set. |
| Each finished block | A jelly, the child of the one before, placed where the block ended; the last is the largest. Only the hero and its youngest elders read as jellies, two on a tall page and three on a wide one (two past three hours); the older blocks are a far shoal of 14 to 22 tiny bells out over the open water above the hero, each older block its own bell, the oldest highest, the rest drifting with them. Together with a thin trail of rising bubbles they are the way down, never a drawn line. |
| Each break | A rock at that depth on the page's one wall, near and fully inked, a longer break a longer rock; two rocks at most, the kelp's counted, and breaks beyond that are ledges on the same wall, a bench with its shadow under it, so every break still leaves its mark, all on the page's one wall; there is never a second wall. Where the kelp's rock stands at a break's depth, the break's rock stands straight under it. Rocks merely passed are drawn far, small and faint, and only on a page with no wall of its own. |
| What swam by | The species that really did, met near where they were met, curated to a cast of five for a short sitting and a few more for each hour, never past eleven (a school counts as one); the rarest gets the best place. |
| Rare sightings | Two at most, the rarest; a second is drawn only if the page keeps its calm with it. The whale fall lies on the floor, and only where the floor is drawn. |
| What was passed | Kelp at the top if it began in kelp, rocks and their growths at their depths, the floor if the abyss was reached. |

**The hero leads.** The last block's jelly is the largest thing on the page
(a fifth of its short side across) and the only one in full ink, a
pool of its own light round it; each of its elders is at most half its
size. Only the hero and two or three elders are drawn as jellies; older
blocks are a far shoal of 14 to 22 tiny bells (8 to 18 px at 1200 across),
at a fifth to a quarter strength and thickest at the middle, a fifth of the
width across at most, out over the open water above the hero: each older
block has its own bell, the oldest highest, and the rest drift with them.
Like the light, the shoal may lie in the calm. The family never steps down
a stair: no three bells run the same way across as they go down. One elder
hangs a quarter of the width or more across the hero's axis, on the open
side when the calm allows; no two of the family hang within 0.08 of the
width of each other across, and none level with another. A rare jelly (in
the deep a crown jelly, Atolla or Periphylla) hangs 0.72 to 0.92 of the
page down; over a trench it hangs in the cleft, and it is never raised to
keep it. Siblings are visibly different
animals: each differs from the hero in at least two things you can see
(the bell's height, the trails' length, the arms, the hue), and no two hang
at the same depth or within reach of each other's arms. The family never
steps down a diagonal: each step to the next jelly differs from the step
after it by at least four tenths, across and down, and they zig from side
to side. Far off they are hazed toward the water but keep their rim, ribs
and trails, never a soap bubble. With no floor under it, the hero's trails
reach most of the way down, inked dark enough on the cream paper to read
where they end, so a short sitting's picture is never empty at the
bottom, and always end a fiftieth of the short side or more above the
ground. Past
three hours the floor parts into a trench under it, two walls falling into
a dark cleft from 0.73 of a tall page down (0.77 of a wide one), higher
and steeper the longer past three hours (0.05 of the page higher by four
and a half), so the water over the cleft is the hero's stage, and the whale fall,
if there is one, lies on the gentler slope, never in the cleft.

**One calm stretch.** Each sitting's key chooses a composition, so pages
from different sittings never look alike: the calm down the open side with
the hero low; the same with the hero high; or the calm laid over the hero
with the family down the wall. The wall stands on either side, the kelp's
forest with it; if a page can't keep its calm, its cast or its rarest in
one composition, the next is tried. The hero hangs 0.38 to 0.55 of the
width from the wall on a tall page (0.40 to 0.62 on a wide one), holding
the open water, and the window stands over the open water (over the hero
on a wide page), further out where the light leans toward the wall, so the
shafts cross the calm. Every page keeps one clear stretch, about 0.28 of it
and never under a quarter, with nothing in it but water, light and
bubbles. The rare things are placed to leave it, and the cast never enters
it; a sighting that would take it is not drawn, and the next rarest that
keeps it is. No more than three in five of the cast are in the wall's third,
and one is always over the page's middle. When the light leans (any hour but
the middle of the day or of the night) the hero hangs 0.15 to 0.28 of the
width off to one side of the window, down the light's lean, and the shafts
come down at a slant aimed at it. The third of the page away from the wall
is never dead: if no shoal, elder, whale or cast stands in it, a second,
narrower sheaf of the same light comes down across it, at full strength on
cream and a third of it by night. The cast
gathers in one to three loose clumps, never a lone speck (each animal
within an eighth of the short side of another, the rarest excepted) and
never a ladder of three down the page. This is the rule the rest serve:
the pictures that sell are the calm ones, so a long sitting reads as depth
and quiet, not as a crowd.

**A long sitting reads long.** Duration gathers on the stone, never in the
mid-water. Sea pens, crinoids, brittle stars, glass and tube sponges, whips
and anemones grow in clumps along the rocks' crests, out from the wall's
face, on its ledges and over the floor, one every 0.15 of the short side
for an hour or less and one every 0.04 by four and a half hours; the floor's growths stand in clumps, most of them out on the floor's face
in front of its line. Each keeps
clear of every animal and stays out of the calm. A second fall of marine
snow comes in from forty-five minutes, thickening down the page and with
the hours to two and a half times the first. So the share of the page with
no mark on it falls as the sitting lengthens, to under half from three
hours.

**Composed, not cropped.** Each shape is laid out on its own: tall for a
phone or a print (the way down a gentle S), wide for a laptop (a diagonal).
A layout solver tries many arrangements from the sitting's own key, scores
them, and keeps the best. Some things are rules, not scores: a margin round
the hero, jellies never crowding each other, nothing over the window of sky,
the rare things touching nothing, and the rocks and the cast moving to make
room, never the jellies' path. The rest is weighed: nothing cut by the edge,
no three things in a row at one height (no more than two of the middle
and near cast in any band a sixteenth of the page tall, none level with
another, over two depths or more, three for seven or more, any two animals a fiftieth of
the short side apart, nose to tail), the cast in a few loose groups (each
loose enough in depth that even three in one group lie at two depths, and a
slim fish drawn longer, as an eel is, so a near one is never a sliver) with
one wide calm stretch of water left open, near, middle and far each its own,
and things far off made hazy in their own colour, never set on a pale
backing. The page darkens to its foot whatever the length, so even a short
sitting has a deep end. The result is the same every time, so the
same sitting always makes the same picture, today or in a year, from the
timer, the finish sheet or Stats.

**Two papers.** Cream: watercolour on rag, the deep laid in indigo washes
that keep their grain and never go to black. Night: the dark water with the
pen's light ink. On cream the water under the window is lighter all down
the shafts' path, a soft fan at the sun's lean, so the light is as present
as by night; the sun is a pale warm disc in a glow that thins out from it,
with no darker ring. Marine snow comes in every size up to four pixels,
most of it small, a third drawn out along its drift, so it never reads as a
starfield; an animal in the shafts casts its shadow down the light as a
faint strip, never a blot round it.

**No horizon, no stage.** The water deepens as one smooth fall over half
the page or more (the depth's colour is eased down the page so no band of it
darkens faster than about 2 L* a hundredth of the page), and the wash's
glazes are each laid by a stroke across part of the page only, tilted a
degree or three and ragged at the edge, each edge swinging three
hundredths of the page either way and feathered over eight with no pale
line along it, so no edge runs side to side and nothing reads as a sea's
surface seen side on. Nothing floats: every rock
stands out from the page's wall, one wall on one side, a cliff 0.035 to
0.065 of the width running from
under it down into the floor, the trench or the page's foot, flaring into a
buttress under the rock so no rock sits as a cap on a stem, and fading from
whole to about a third as it goes down (`inkWall` in `outcrop-sprite.ts`,
the rocks' own hand). Every rock runs off its edge (0.08 of the width or
more); no two face each other across the page at one depth; each has a
build of its own (a heap, a slab, a spire, an overhang, a field of
boulders); far ones keep a broken thread of pen and a few strokes of
shadow, and fade into a far wall of their own, never a near rock's. On cream the
stone is never the palest thing on the page: lifted only to the water's own
tone, a step under it, and carried down the page darker with the water. The
kelp's far side is left out of a picture rather than drawn as a lone stalk.
A rock is drawn whole and cut at its underside, which rises from the wall
to the lip, and that cut is inked: no rock, kelp ledge or wall ends in a
fade hanging in open water. A wall's buttress holds at least the rock's
width over 1.6 down to the rock's underside and never stands out past its
crest. The floor is sediment, not a stage: level strata engraved across it
(`inkFloor`, the walls' own hand), pebbles in small clusters, its crest one
broken ink line, no ridge or band laid behind it, and on either paper darker than
the water above it. Floor animals lie on the ground, a star wholly below
the floor's line. The cast keeps three planes, each its own scale and
strength (near whole, middle 0.6 at 0.75, far 0.35 at 0.45), and kinds keep
their real sizes against each other (a turtle three school fish long, a
squid one or two). A trench's walls fall in ledges, each lip jutting over
the drop with its shadow under it, the beds of rock lying level across
them, lit only on the wall that faces the window. A passing whale is always
its whole shadow, half the page long (smaller only when the page is
crowded), as crisp as the live sea's, pitched a little head-up with only
its back lost in the water, 7 to 13 per cent darker than the water round
it by day and by night, no animal of the middle or near water within 0.05
of the width of its shadow, and never laid along the water's steepest fall, where its level back would draw
a horizon. Sightings keep a clear margin from everything, walls included, and one
that can't have its room isn't drawn; one anglerfish to a picture at most;
the siphonophore always hangs at 22 to 36 degrees;
the squid's eye is a twentieth of the short side across, low on the page
(0.45 to 0.8 of it) and a quarter of the width or more from the window; the
whale fall lies only where the ground is level under its whole skeleton,
every bone on the ground, or it is not drawn. On the cream
paper the moon is a flat pale disc with three or four soft blots of sea,
never shaded like a ball. The whale passes high, its middle no lower than
0.3 of the page, never behind the wall, a rock or the kelp; with no such
room it isn't drawn.

**Drawn for the wall.** At print size everything is inked at its full
detail; things far off are hazier and take the water's colour; the pictures
are drawn in strips sized to the clock, so the page keeps answering while it
develops (`lib/print/`).

### The break
A block that runs out keeps running, shown as overrun rather than stopped for
the reader, unless the reader has turned **the pomodoro** on (below). A **break** is a stretch taken by hand, and the sitting carries on
as a chain of blocks and the rests between them. It is taken from anywhere:
the timer's **Break** button, the cup on the dock, or `B` on any screen. It
used to be the timer's alone, so a reader resting from Tasks pressed the only
key there was, `P`, and the rest went down as nothing.

The break does not bring a screen of its own. It borrows the timer's: the same
frame, the same deckle, the same two-line clock. Three things change and
nothing else does.

- **The fan holds.** It does not grow during a break and it never runs
  backwards. Rest is not progress, and a fan that shrank back would be telling
  a reader they had lost the block they just finished. Each *new* block grows
  its own fan from a seed of `sessionId-blockIndex`, so the second block is not
  a replay of the first and a completed block is still a completed block.
- **The eyebrow says so.** `CODE · Break`, in the same 10px uppercase the
  open-mode screen uses for `CODE · Open`. That line is the whole announcement.
- **The two swap slots take the break's version.** The header, empty while a
  block runs, carries the break's `5m / 10m / 15m` (on an upright phone they
  sit over the break's buttons, since the header has no room), and `NextMarkLine` under
  the controls becomes the sitting's chain. The header used to carry a
  `Block / Open` switch as well; that choice is made once, in the start
  popover (25 / 45 / 60 / Untimed), and the controls under the clock are
  Pause, +5 min, Break and **Finish** (it said "Finish and log").

The break also asks the one question worth asking there. A sitting's own note
is written at the end, by which point the first block is two hours and two
breaks ago and gets remembered as "algorithms, I think"; a break is five
minutes with nothing in them, and the block that just ended is still there. So
`what did that cover?` sits under the controls as **a line to write on rather
than a field to fill in**: no box, no label, no save, the question itself set
faintly in the serif on the `.hand-underline` rule. Every keystroke is already
on the block it belongs to. It is drawn only once there is a block to attach
it to, because a line that silently swallowed what was typed into it would be
worse than no line. The log sheet reads them back at the end, each block's
length in mono beside what it covered in the serif.

A break that runs past its length turns the digits `warn`, the muted
terracotta, and never `priority` or anything redder. See "No Alarmist
Indicators": a reader who is four minutes over a break does not need to be
shouted at, and the number going quietly warm is enough.

No dialog is raised at the end of a block. A question at the exact moment a
reader has stopped deciding things is the wrong thing to hand them.

**The face is the stretch on the clock**, and the timer, the dock and the
tab all show the same number (`stretchFace` in `lib/timer-face.ts`). A break
counts down its length and then up past it; a block counts down its target
and then counts the overrun up (it used to sit at `00:00`); an open stretch
counts up. Past its length the digits carry a plus, `+16:23`, on the face
and the dock alike: without it, sixteen minutes over read as sixteen left. So after a break the face starts again on the new block rather
than carrying the session. The session's running total, blocks added up and
breaks left out, moves to second place once there is an earlier block to add
up: a line under the clock on the timer (`1:04:12 in this session`, the
digits in mono, the words in the serif) and a smaller muted figure beside the
dock's digits. Before the first break the two would be the same number
twice, so it is not drawn.

**End break** (one tap, or the space bar, or `P`) closes the rest and starts
the next block at once, at the same length, running from zero. Pressing it
is the reader saying they are back, so the clock does not ask for a second
press. The block's stretch in the chain starts there.

### The pomodoro
Off by default, because the clock deciding when a block ends is a choice a
reader makes, not one made for them. It has **its own switch**, in three
places that all write the same preference: a ticked box labelled
**Pomodoro** in the timer's header (with `1/4`, the round, beside it in mono,
on every session, untimed too), a Pomodoro row under the lengths in the start popover
(turning it on picks 25), and the first row of its line in Settings › Timer.
It was first a count hidden in Settings that doubled as the switch (`0` was
off), which nobody could find from the timer. Flipped mid-session it applies
to the session on the clock. An untimed session takes the pomodoro's 25 as
its block and keeps the open night screen it was on (`openScreen`), its
eyebrow reading `CODE · Round 1 of 4` and its line `of 25:00`; switched off
again it goes back to untimed; a block already into overrun rests from that
moment rather than having its overrun filed as rest. On, the clock keeps the
rhythm of blocks and breaks itself (`lib/pomodoro.ts`):

- **A block that reaches its length rolls into its break.** No overrun, no
  question; the `break` chime and, on a hidden page, a quiet notification
  ("Round 2 of 4 done", "5 minutes off.") are the whole announcement. Every
  `n`th break is the **long break** (15, 20 or 30 minutes); the rest are the
  break length from the line above it, or five minutes when that says None.
- **A break that is up sets out the next block.** By default it waits at zero,
  `· ready`, with **Start** as the solid action, the same held block End break
  never needed. Or the reader can have it start itself. It only starts itself
  if there has been some sign of them in the last hour
  (`AUTO_START_QUIET_MS`); past that it waits, so a laptop left open on the
  timer does not roll rounds through the night. A block never runs into
  overrun here, so the idle rule would never have caught it.
- **Every transition is dated to the second it was due**, not to when a
  throttled tab next woke, and run forward on a reload, on a return to the
  page and on a takeover from another device (the snapshot carries the
  rounds). Both notes, the block's end and its break's end, go onto the audio
  clock the moment a block starts, for the same reason the break's always
  did (see `lib/chime.ts`).
- **The eyebrow says where the set stands.** `CODE · Round 2 of 4` while a
  block runs, `CODE · Break` or `CODE · Long break` while resting, and the
  line under the clock says `of 15:00 long break`. Nothing else is added to
  the screen: no tomato, no row of dots.
- **A round is a block that ended into a break**, counted off the sitting's
  chain, so a block ended early by hand with Break still counts and the
  break after the last of a set is still the long one. A block is the length
  it was started at; rounds have no length of their own. An untimed session
  has no end to roll over at and keeps no rounds.

Settings writes it as one line under the break length, `Pomodoro on, four
blocks then 15 minutes off` (or `off`), opened the same way: Off / On, then,
only while on, the blocks before the long break (2 to 6), the long break and
"The block waits / It starts itself".

### The pause
A pause and a break stay two things. Pause is "I have stepped away, count
nothing"; a break is rest, kept and reported beside the hours. What the pause
gets is a way to be told what it was afterwards, and a length on screen to
tell it by.

- **The pause says how long.** Held for a minute or more, the line under the
  clock reads `· paused 12m`, the digits in mono. The number it is beside is
  frozen, so it was the only way to tell five minutes away from fifty.
- **Break on a held block counts the pause as the break.** Pressed while a
  block is paused, Break starts the break where the pause began, not now: the
  reader who paused, walked off and came back was resting the whole time.
  The button says **Count as break** while it would do that, and the dock's
  cup and the key hint say the same. It does not reach back for a block held
  at zero after a break (no pause was taken), or for a hold so long the break
  would have under five minutes before its 45-minute ceiling; those start
  the break now, as before. Nothing is ever counted as rest without the press.
- **A pause has a ceiling: two hours** (`MAX_PAUSE_MS` in
  `lib/timer-context.tsx`). Past it the sitting is closed where the pause
  began and the log sheet says why ("sat paused for over two hours… Nothing
  paused was counted."). It had none, so a clock paused before dinner was
  still on the dock the next afternoon, and resumed then, logged into
  yesterday. Two hours leaves room for a lecture between two halves of a
  chapter. Unlike the other ways a sitting is closed for the reader, this one
  casts no doubt on the hours, so it is not written to the session as a
  recovery and the recap still draws.
- **A session runs on one device at a time, and moves.** The running
  session's snapshot on the server (`lib/live-sitting.ts`, written by
  `LiveSittingSync`) names the device holding it. Every other device reads
  it back every 20 seconds while in view and on every return to the page,
  and with nothing on its own clock shows `ElsewhereDock` in the dock's lane:
  the dock drawn in outline (a dashed border, the dot a ring, the time in
  `ink-soft` with "on your laptop" beside it in small sans), and one
  button, **Take over**. Nothing on it pauses or finishes the session; it is
  not this device's to stop. Take over carries the session on from where it
  is, blocks, breaks and notes intact, and opens the timer. The device that
  had it reads the takeover on its next look and lets go with a notice
  ("Your phone took this session over. It carries on there."), then shows
  the same outlined dock, so taking it back is the same tap. A page shut on
  a running clock is taken over held at its last word, since the hours it
  sat shut are not known to be study. Only the holding device logs, and the
  database keeps one session per timer sitting (`sessions.sitting_id`) for
  the rare case where both end up stopping it. The second one saved is told
  what is there ("Already logged: 1h 50m") and asked: **Keep it**, the main
  button, or **Replace it** with the length and note on this sheet. The
  longer one is never taken for them, since a laptop that slept through the
  session often holds the wrong length.

### One word for each thing
The app says **session** (never "sitting" or "journal"), **task**,
**course**, **reading**, **exam** and **semester** (never "term"), one word
per thing, the same everywhere, the Record included. The Record has four words
of its own and they are plain ones: a **tally** (forty minutes on a course), a
**full page** (fifteen of them), a **stamp** and a **day off**. It used to say
pages bound, impressions struck, tallies inked and margin days. Headings in
this document that still say "sitting", "bound", "impression" or "margin day"
describe the code's names, never what a reader sees.

### Next Mark, and the sitting on the clock
**Words first.** The unit this layer inks is called a **tally** on every
screen: forty credited minutes on a course, fifteen for the first. It was
called a mark, which is also what a LUMS student calls a grade, and "the
next mark on ECON 100" read as their next grade. "Marks" on any screen now
means grades only. The code keeps its old names (`MARK_SECONDS`,
`NextMarkLine`, `course-mark`) because they are stored in impression logs;
only the words a reader sees changed. Stats' milestone counts in
**strokes**, not tallies, because its unit is not forty minutes. There is
one run in the app and it is counted in weeks: Stats, Today and the Record all say "weeks in a row", and nothing counts days in a row. Today and Stats show the line from the second week on: a new student is never told "0 weeks in a row".

The progression layer (`lib/progression`) is derived from logged sessions and
tasks on every read and stores nothing. For a long time it read *only* logged
sessions, so the one line it puts on Today and under the timer, "20 minutes more for the next MATH tally", sat there saying twenty for the whole forty minutes
the timer ran underneath it. A prompt that does not move while you act on it
is a caption.

The sitting on the clock is now folded in as one more session
(`lib/live-session.ts`, `useLiveSession`), marked with a `live:` id so nothing
can mistake it for a record, and the layer is read twice: once from the log,
once with the sitting on top. Every distance moves while the reader sits. The
difference between the two readings is **what the sitting has done**
(`lib/progression/effect.ts`), and it is said in three places and nowhere
else:

- **Under the timer**, on the same line as Next Mark. What has landed is set
  in the ink, what is next a step softer, joined by a middle dot: "1 new tally for MATH · today counts · 38 minutes more for the next MATH tally". The
  landed part stays for the rest of the sitting, because it is the sitting's
  own record. The open-mode night screen carries only the landed part and
  never a prompt, since that screen exists to hold one thing. (In the deep
  that one thing is a place the reader sits inside: nothing in it is labelled
  or asks for anything.)
- **In the margin of the timer**, the course's open page as a tally, `4 / 15`
  in mono beside it. A mark that lands twelve minutes into a block draws
  itself in twelve minutes into the block: `TallyMarks` takes `fresh`, and
  those strokes animate on with `.tally-fresh`, staggered, the way a pen would
  put them down. Both modes carry it — the block frame in its own corner, open
  mode beside the clock — because the page filling is the record of the
  sitting and an untimed sitting fills it exactly as a timed one does. Open
  mode passes `trackColor` for the marks still to come, since that screen
  inverts with literal values and the paper's own rule there is the daylight
  one.
- **On the log sheet**, above the note. The same tally, the same lines, and
  what is nearest after this sitting, so the loop the line opened is closed
  here and opened again in the same breath. This is the one moment a reader
  is guaranteed to look at the sitting, and it used to show a duration and a
  question and not a word about why the duration mattered.

The Today sections (the hours, the course line under the day) read the same
augmented list, so the hour strokes fill and "2h
to go" counts down while the clock runs. Anything that *decides* something,
which task is up next, which course has gone quiet, still reads the record
and the date; the time of day only sizes Up next's session, and the sitting
on the clock only changes Up next's buttons and its On the clock figure.

Two candidates were added to the ranking. The **first mark** on a course is
now named ("15 minutes more for the first MATH tally"); it is the short one
precisely so it can be, and a course with no marks used to get no line at
all. And the **week**: on the day that would make this week count, by either
route, the line says so ("20 minutes more makes this week count", "20 minutes more makes 4 weeks in a row") in place of "20 minutes more and today counts", because the week
is the only thing on the board that moves the run. It sits at the top of the
ranking beside the course just worked, and the shorter distance decides.

The voice is plain and factual, with no praise. A session that made a tally is told "1 new tally". It is not told well done.

### What the term teaches
Everything above reads how *much* was studied. `lib/progression/habits.ts`
reads how: how long a sitting and a block actually run, per course and in
all, whether blocks run past what they were set to, when in the day the work
lands, which weekday carries the most, what a break really costs against what
it was meant to, how fast the reading goes on each course, which course opens
the day. Every figure is a median over the reader's own rows and is withheld
until there is enough behind it to be a habit rather than a coincidence
(`HABIT_MIN_*` in `constants.ts`). Nothing here is a target and nothing is
compared to anybody else.

Two kinds of session never teach it anything: one closed for the reader
(`recovery`, see The forgotten timer) and any over four hours, however it
ended. Up next's "you were on this" likewise ignores a session under ten
minutes, which is a timer started and dropped, and only ever breaks a tie.

The app uses it in five places, and says it back in three.

- **Next Mark reaches as far as your sitting.** The line names only what is
  within roughly one sitting. That was a fixed fifty minutes; once five
  sittings are in it is the upper quartile of your own, bounded between
  thirty minutes and two hours.
- **The ranking learns.** Every line shown is logged on the device with
  whether a session followed within the hour (`log.ts`, which used to write
  this only to a table nobody read). **Followed means on that course**: a
  line naming ECON is answered by an ECON session and nothing else, and only
  the lines about the whole week or the day ("20 minutes more makes this week count") are answered by any course (`followsLine`).
  It used to count any session at all, so a CS session after an ECON line
  taught the ranking that ECON lines work. Once a kind of line has been shown six
  times, its follow rate against the others moves it up or down the ranking
  by at most half a tier: enough to prefer the lines you act on, never enough
  to jump a course with an exam over one without.
- **The start popover opens on your length.** Given enough timed blocks on a
  course, it opens on the fixed length nearest to how long your blocks on that
  course run, and says "your MATH blocks run about 35 min" under the choices.
  Opened from Up next's Another length or the rail's start, it opens on the
  length Up next sized instead, since that is the figure the reader was just
  shown, and Enter starts it. Only a fixed length or
  Untimed picked there is remembered as the last one used: a session
  shortened to the evening says nothing about how long the reader likes to
  work.
- **Up next's session is your length.** The same block medians size it (the
  course's, then all of them), the course's reading pace says how many pages
  it covers, and the hour by which nine tenths of your timed focus is usually
  done is where tonight ends when it is short. See What Up next picks.
- **The log sheet sets this sitting beside your usual one**, two facts and no
  verb, the same shape as the week beside a typical week.

Said back: **marginalia**. `observations.ts` turns the habits into single
sentences about one course ("MATH sessions usually run longer than you planned", "MATH blocks usually last 35 minutes") and `Marginalia` sets one of them
under a course's title, in Caveat, rotated. A note about the present moment
wins outright; otherwise the choice rotates by date among the best few. None
of it says "you should" and none of it counts what was missed. A note that
stops being true simply goes. Today carries none: it is the first screen read
each day and there was nothing to act on.

And the **How you study** panel on the Record lays the habits out so they
can be seen filling in: a figure in mono beside a short phrase once a habit is clear, a dashed line saying "needs 3 more sessions" until it is. It no longer reports what the ranking has learned: that is about the app, and no student could act on it.

#### It reads the whole term, not just the part recorded since

A habits layer that only understood data recorded after it shipped would
greet a student with a term behind them as a stranger, which is the one thing
it must not do. Two sources of history were being left on the floor.

**Sittings with no chain.** A sitting only carries blocks and breaks if it
was timed in continuous mode; one from before that, or reported through the
connector, carries a duration and nothing else. The chains are read back from
`session_segments` on every load. For a while they were written and never read
again, so after a reload every continuous sitting looked like one of these,
and the habits layer quietly fell back to its coarse reading for everyone. Those used to contribute
nothing to any block reading, so a six week account opened the panel to a
column of dashes. A chainless sitting is now read as what the record says it
was — one unbroken stretch — but only when no rest was reported against it,
because rest with no chain means the stretch was broken somewhere nobody
wrote down. They stand in only where there are too few measured blocks to
speak, `blocksFrom` records which happened, and every surface that names the figure says "sessions" or "time without a break" rather than "blocks" when it is the coarse reading. Once four real blocks exist the chainless ones stop standing
in, so nobody's reading gets worse as they use the app.

**The impressions the server already held.** `mark_candidates` has collected
every Next Mark impression since the table was created, and the ranking's
device ledger starts the day the learning shipped. The ledger is now seeded
from that table once (`seedLedgerFromServer`), keyed so an impression held by
both sides is one fact, with the device's copy winning because only it knows
about a follow the server has not been told about. Bounded to three attempts
ever, so an account with no Supabase behind it does not run a doomed query on
every load. That table was written before anyone asked for it precisely so
this would be possible.

### Recall: what came out of the hours
Everything above measures the hours going in. Marks, pages, the run, Next
Mark and the habits are all readings of logged time, and a student who has
logged forty hours can still sit an exam having kept very little of them.
Recall (`lib/recall`) is the one part of the app that asks what came out: a
few things a day, brought back to be given with the book shut, at gaps that
widen each time they come back clear. Asking is the studying. Pulling a thing
out of memory does more for keeping it than reading it again, and it tells the
reader the one thing an hour count cannot, which is what they no longer have.

**What gets asked about.** Finished readings that were read: a task whose
kind is `reading`, or whose title reads as one (it starts with "Read", cites
an author and a year, or names a chapter, and does not name itself as work:
a problem set, pset, "PS 2", homework, HW, an assignment, quiz, lab,
tutorial or exercise), comes into recall on its own the day after it was
finished, **when it was worked** (time logged on it, see "Worked, not ticked,
and Skip") or finished from the log sheet. One only ticked is not asked about
on its own, since a tick does not say it was read and eight readings
bulk-ticked from last month would flood the week: it waits on the course
page's Recall under "not asked yet · ticked off with no time logged on it",
each with **Ask me about this**, which keeps it (and the task sheet's "Keep
this for recall" does the same). Nothing is stored for it until it is first answered, so a term that
started before recall existed arrives with its readings already in it. The
same reading written down twice, once off the syllabus and once when it was
done, is one thing to remember. A reading skipped rather than done (see
"Worked, not ticked, and Skip") is never asked about. Anything else is kept by hand: a finished task
from its sheet ("Keep this for recall"), the ticked steps of a concept list
("keep 5 ticked for recall", in the Subtasks header), a line on a course page,
a line on the log sheet, or through the connector.

**The card.** One thing at a time, written on the page under the fold with no
box around it, the course rule before its code, and once it has been asked,
how it went last time ("Last time: Roughly, 3 days ago"). **The card is the
explanation**: it asks a question in the serif, with the thing itself in ink,
that says when it was finished and what to give back without looking. "You
finished **Mankiw Ch 2** two days ago. Without looking, what was it about?" (`recallQuestion` in `lib/recall/words.ts`; a task or step asks whether it could be done again, a saved line whether it can be answered without notes). The
paragraph that used to sit over the first card explaining recall is gone.
Three answers: **Got it**, **Roughly**, **Blank**, each with a hand mark
rather than a colour: a tick, a wave, an open ring that does not quite meet
itself. The course's standing line uses the same words ("2 got it · 1 roughly"); only the data keeps `clear`, `hazy` and `gone`.
Stopping, which used to be "let go" beside the answers, is **Stop asking about
this** behind a `···` overflow on the card, and "stop asking" at the end of a
row on the course page. There is no cross and no red, see "No
Alarmist Indicators": a thing that slipped is why recall exists. The card
never shows an answer, since a recall with the answer in view is a re-read,
and never scores one; the reader knows whether they had it.

After an answer the next card is already there, and one line under it says what the answer did: "Angell (1912)… · roughly · asked again tomorrow". That line carries **Undo**, because an answer is one tap on a phone
and a mistaken one moves a thing weeks out of sight, and after a slip it
carries the way back to the material ("Read it again", "Work on it"), which opens
the start popover on the task the thing came from. A step answered **gone** is
unticked on its task, and the line says so: the tick on a concept list claimed
"I can do this fresh", and the recall just found out it is not true.

**The schedule** is worked out from the answers on every read, never stored.
The first asking is the day after a thing was learned; after that the gap
grows with each clear, 3, 7, 16 and 35 days, steps one gap back in on hazy, and
goes back to tomorrow on gone. An exam within three weeks in the same course,
or a piece worth a fifth of it, pulls in anything whose ordinary gap would
carry it past the exam unasked, to the day before, so it is all asked once
more with the exam in view. Only that: a thing already asked in the few days
before the eve keeps its gap, and weekly work pulls nothing, a problem set
worth a tenth or a quiz worth two per cent, marked as an exam or not, since a
course with something due every week would otherwise have every reading asked
every week and no gap would ever widen. A piece is judged by its weight
whenever it has one; an exam with none counts only when it calls itself a
midterm, a final or an exam. Like Next Mark's
deadlines, the exam steers the order and the timing and never appears in the
copy. Up next alone names the exam, by its title, as what a session is for;
never with its day, a count of days, its weight or a readiness figure beside
it, which Coming carries. (That rule is there to keep "three days to the
midterm" off progress and reward lines. Up next is the plan the reader asks
for, and a pick lifted over tomorrow's reading with no stated purpose is the
thing that made it read as arbitrary.) A second answer the same day replaces the first, and answers are kept
in date order whichever way they arrive.

**The day's few.** Today asks for five at most, no more than three from one
course unless nothing else is due, slipped things first, then things never
asked, then the clear ones coming round again. A reader with a term of
readings behind them would otherwise open the app to thirty cards at once,
which is a backlog, and the app does not draw backlogs. When the five are
answered the card becomes one line, "That's today's recall.", for the
rest of the visit, and on the next visit the section is simply not there. A
course page asks for the rest of its own on request ("Recall 4 now"), with no
limit, because the reader asked.

**Settled.** One clear recall the morning after is a good sign and not yet a
thing kept; what holds up on an exam is recalling it clear across several
spaced sittings. A thing whose last three answers were clear, each on a later
day, is **settled**, and the course's standing counts it apart from the ones
clear once: "1 learned · 1 got it · 1 roughly · 1 blank · 1 not asked yet". It is
read off the answers, not off how far out the schedule has got, because hazy
steps the schedule back one gap rather than to the start, and clear, clear,
clear, hazy, clear is as far out as three clears without being three clears.

**Keeping never forgets.** Keeping a thing that is already kept does nothing,
and keeping one that was let go brings it back with the answers it had, in the
app and through the connector alike. A reading written down twice is asked
about once, and the second copy's sheet says where it stands rather than
offering to keep it again. Copies count as one when everything after the
citation matches word for word (less "the", and the class session they were
set for), or when one stops where the other goes on, the way a copy ticked off
a syllabus carries the journal and the pages the finished one left out, and
it is the start of only that one; a copy that says nothing after its citation
is the start of every titled one, so it joins only when there is just one.
What goes on after it cannot be a bare number, since "Ch 1" is not the start
of "Ch 1-3". So two chapters of one book, or two papers an author published
the same year, are two readings. The card asks about a reading by its own
words: no "Read:", no "— done with Claude", no "— Session 4". A title that
opens with work, "Practice", "Watch", "Write", is that work and not a reading,
whatever chapter it names. Nothing that
shows or answers what is stored is drawn until the rows have loaded, since
every row is written whole and an answer given against a list that never
arrived would write over a real history. A new line can be kept from the log
sheet at any time, because keeping never writes over anything, and a keep
made before the list is read leaves the list unread and reads it fresh.

**Where it is drawn.**
- **Today**, under Up next and over the day's task lists: the card, the
  day's few. Under Up next rather than over it, because it is a few minutes
  and the day's work is still the day's work. The pick's course comes first
  in the deck (`recallFirst`, a stable partition, so recall's own order
  holds inside each half), so the card directly under Up next is the one
  its plan's "Start with" points at. It changes the deck's order and never
  the pick.
- **The course page**, under the tasks: the course's standing as uprights
  and a sentence, then every kept thing in the order it comes up, its last
  three answers as marks in the margin ("new" before it has been asked), and
  when it next comes up in the serif. Each row has a "stop asking" at its end,
  shown on hover on a wide screen and always on a phone, where there is no
  hover to find it with; letting go leaves a line with undo, since a line
  written by hand has nowhere else it could be brought back from. A line to
  write the next thing on sits at the foot, drawn the way the subtask sheet's
  "one more step…" is.
- **The Coming section**, under an exam's row, once per course: the same
  uprights, and "2 of 5 clear" in mono. Only under a piece recall prepares
  for (`preparesFor`: worth a fifth of the course, or an unweighted midterm,
  final or exam), and only once something in the course has been asked; it
  used to say "0 of 1 clear" under a problem set. A countdown on its own says how close
  an exam is; this says how close the reader is to it.
- **The task sheet**: for a finished task, where it stands ("in recall ·
  hazy 3 days ago · next thursday") or the words that keep it ("Bring this
  back into recall" when it was let go); for a concept
  list, the recall loop in the margin of each kept step, where a grip or a
  tick would be, and the last answer's mark once it has one. A reading not
  read yet offers "Questions before you read", which copies a prompt for
  three questions the reading answers, a one-line guess at each first, and
  the questions kept for recall: being asked before reading makes those
  points stick even when the guesses were wrong.
- **The log sheet, under "What did you do?"**: lines read off what the
  record says happened while the clock ran (a quiz handed in, with its mark;
  a quiz half done on this device; a note read through or written; a task
  ticked off; the task the sitting was against), each a line
  with a `+` that drops it into the note on its own line and takes the
  course's highlighter swipe once taken. Offered, never pre-filled: the note
  stays the reader's to write.
- **The log sheet**: "Ask me later", under Add a note, a line to write on under the tags,
  like the break's own question. One thing from the sitting to be asked about
  later. Most sittings leave it empty and that is the expected case.

**The uprights.** A course's standing is one upright per thing kept, in the
same stroke as the tally in its margin. Pressed hard for settled, inked for
clear, broken for hazy, and the paper's own rule for gone and for not asked
yet, which is the part still between the reader and ready. "Nine of fourteen"
is a count of things; a percentage of them would be a number nobody can act
on, see "Hours, not percentages".

**Ask Claude.** A card can only ask; it cannot check, and for a concept
"could you do it again?" is best answered by doing one. "Ask Claude", on
every card and in a course's Recall header, opens the Claude sheet (see
The guide) with a prompt for a chat that has the connector on. The prompt is built on three rules: nothing is shown
before the attempt (no answer, no worked example, a hint only when asked for,
and the smallest one); everything is shown after it, so the reader grades
against the right answer rather than against their own sense of it; and the
verdict goes back through `record_recall`, so a quiz in a chat lands in the
same schedule as a card on Today. A course's prompt asks for its due things
mixed rather than in order, since practice that makes the reader decide which
method a problem needs is what holds up on an exam, most of all in
mathematics.

**Before the table exists.** Recall reads finished readings off the task list
with no table at all, so on a database that has not run the latest
`supabase/schema.sql` the cards still draw. An answer has nowhere to go there,
and the card says once, in a quiet line under it, "Your answers cannot be saved right now. Please try again later." No screen names the schema: a student can do nothing with it, so it goes to the console (`isMissingRecall` in `lib/data/supabase-adapter.ts`).

### Practice papers, plotted by hand
A sitting spent on a practice paper can say what the paper scored. It is the
one number in the record that is an outcome rather than time put in, so it is
only ever what the reader wrote down, never inferred from anything, and most
sittings have none.

**On the log sheet** it is a line under "Ask me later", inside the **Add a
note** fold (see The log sheet), written the same way: "Scored" as an eyebrow, two short hand-underlined blanks for the score
and what it was out of in mono, and "for a practice paper". Nothing is required. Something written there that is not a score
out of something (half of one, more than it was out of) gets one quiet line with an example of a score, once both halves are in or the line has been left
rather than on the first keystroke, and the sitting saves anyway, because the
sitting is the record and the score is commentary on it. A database that has
nowhere to put a score yet saves the sitting without it and says so once. The
sheet scrolls when it is taller than the screen, which with a task and the
marks above it it can be on a small phone.

**On the course page** a **Practice** panel heads the right column, over the
sessions, once there is a paper to show. Each paper is one short pen mark, a little uphill the way
a hand plots one, at the height of what it scored against what it was out of,
oldest on the left, between a dashed line for full marks and a ruled baseline.
It is deliberately not a bar that fills, which is the percentage bar this app
does not draw, and nothing joins the marks or points an arrow over them: four
papers on four readings are four facts, not a trend. Under the plot, the last
four written out, what the sitting's note said it was, the day in the serif,
and "6.5/8" in mono.

**On a session row**, on the course page and in the Stats log, the score
sits in quiet mono before the hours, since the hours are what those lists are.

### The reader's day, not the calendar's
Settings lets a day end as late as 11am. `isoDate()` with no argument is that
day, and anything that means "today" reads it; `new Date()` is only the wall
clock. The hour belongs to the account (`lib/day-end.ts`): a pick in Settings
goes up to it and out to every other device on its next look, and a browser
where nothing was picked takes the account's and never writes over it. Arithmetic from today goes through `logicalToday()` and `addDays()` in
`lib/utils.ts`: "tomorrow" worked out from the wall clock at 3am, for a day
that ends at 8, was the day after tomorrow, so Snooze skipped a day, the date
picker's Tomorrow was wrong, Today's date line said Monday over Sunday's
hours, and the log's Yesterday pointed at the day still being lived. Where the
day starts as an instant, `dayStartsAt(iso)`.

### The chime
The one sound that announces something; the rest only answer a finger (see
"Sounds under a finger"), and the tank is one a reader turns on
themselves. It is a **struck glass**: three sine partials over a 1.5s
exponential tail, two notes settling downward into a break and three opening
upward out of one. Not an alarm, for the same reason nothing else in the app
raises its voice, and a timer that jolts a reader out of a break has defeated
the break.

The mechanics are in `lib/chime.ts` and matter as much as the sound. The note
that ends a break is put on the **Web Audio clock the moment the break
starts**, because `setInterval` is throttled to roughly once a minute in a
backgrounded tab and stops altogether on a sleeping phone. A locked iPhone
suspends the audio context along with the screen, which no web page can
prevent; `flushChime` notices a note whose moment passed unplayed and rings it
late, and a Notification goes out alongside, which is the only thing that
reaches a phone in a pocket.

Both the chime and the break length are the reader's to set, in Settings.
`DayEndPicker` ("My day ends at 4am", anywhere from midnight to 11am) keeps
what the hour means under the sentence at all times, as a small line
about a real sitting ("Monday at 3:30am still counts to Sunday"). Touched, it
opens onto the small hours as a strip from midnight to noon drawn the way
Today's day ledger draws them: the hours that still belong to the day before
in pencil (`ink-soft` at 45%), a dashed `ink-soft` line where the new day
starts, mono hour marks under the edges. Tapping an hour moves the line there,
and the arrow keys walk it. It used to be a row of bare digits
with nothing saying which side of the pick was which.
`BreakLengthPicker` and `TimerDrawingPicker` are written in the same idiom: a
sentence about the reader's own habit, with the marks appearing only once the
line is touched, so the panel stays a page of sentences until something is
being changed. Each line carries a quiet `.eyebrow` on its right, "Change"
or "Done", because a sentence with no mark on it gave no sign it could be
touched at all.

### Sounds under a finger
A few presses make a small sound, the way a pencil makes one on a desk. Plain
buttons, links and tabs are silent. All of it is synthesised on the Web Audio clock in `lib/sounds.ts`, no files, so nothing is
ever late or a download.

**Nothing is a tone.** There is no oscillator in the file. Every sound is a
struck object, `body()`: a click rung through a few tuned resonators, the way
a desk or a book actually makes its sound, with a little high noise laid over
the contact for the grain of the surface. The first palette built its wood,
its bubbles and the timer's marimba out of sine waves and every one of them
read as a synth, because a pure tone at a steady pitch is a beep however it is
shaped. That is the rule now: if it should sound like a thing, it goes on
`body()` or `hiss()`, never on an oscillator.

- **Wood** for something done to the page. `knock` is a knuckle on the lid of a small box: a toggle turned on, "hazy"
  in recall. `tick` is a task done or a card remembered clearly, a pencil
  stroke across the paper landing on the desk. `untick` is a softer, duller
  knock, for undoing and for a toggle turned off, because undoing is not a
  failure.
- **Paper** for something put away: a swipe to delete, a recall card let go,
  Up next's Not now.
- **The timer** is a book. `start` opens it, the cover set back on the desk
  and the pages falling open after it (a sitting begun, resumed, or a break
  ended early). `pause` is a knuckle set down beside it. `stop` closes it, the
  air out of the pages and then the covers meeting.

Every hit is detuned a couple of percent and struck a touch harder or softer,
so ten ticks down a list do not sound like a machine. What does not vary is
the loudness: the contact is a fixed click rather than a burst of noise,
because noise that short swung one knock to four times the last on luck. All
of it is over inside a sixth of a second, where the chime rings for a second
and a half.

One capture-phase click listener (`components/TapSounds.tsx`) plays a sound
only for a control that asks for one with `data-sound` on itself or an
ancestor. It used to click for every button and link, dozens of times an
evening in a library. A handler that plays its own sound wins, because the
listener's is deferred a turn and cleared by any `playSound` in between.
Settings › Look & feel has "Small sounds" (apart from the chime's switch, which
is under Timer) and a "Listen" row to audition the palette.

### Marks, not chips
The app does not use pills. A capsule with a tinted fill is how software says
"selected"; a page says it with a **swipe of highlighter** (`.hl`, or
`.hl-swipe` with `--hl` set to a course's tint), a **hand-drawn underline**
(`.hand-underline`), a **scribble box** and tick (`.scribble-box` +
`HandCheck`), or a note in the margin (`HandNote`, Caveat). Filters, chosen
courses, reflection tags, timer goals, priority marks and the page you are on
in the rail all read this way.

The exceptions are deliberate: a **dashed outline** for "there is more you
could add here", and the timer's single filled action.

### The task row, and the way into a task
A task row is 48px (at least 56px on a phone, where the title may take two lines and the course sits under it) and carries the ticked box, the title, the marks and the
due date. The **title is the way in** — a full-bleed button behind the row
would swallow the timer and the menu beside it — so it is the one thing on
the row that opens the task's reading view, where the description and the
steps live. It says so by drawing the same pencil underline as
`.hand-underline` on hover and on focus, as a background rather than that
class's padding, so pointing at a row never shifts it 6px.

Two marks ride in the margin between the title and the course, both mono
because both are digits: what the piece is **worth** or what it is
(`Exam 20%`, `14 pages`, `5%`), and how far through its **steps** it is (`1/4`).
The steps count draws only when a task has steps, and it is the only thing on
the row that says so — without it a task with four steps reads exactly like
one with none, and nobody opens it to find out.

**On a phone** those columns have no room, so the course and the weight are a
second line under the title: a short course rule, the code in the sans, then
"Exam 40%", "44 pages" or "5%". An overdue date there is the date alone.

At the right edge the row carries the timer: a play mark that starts one, or,
on the row a session is already running, the elapsed time and a control that
holds it and lets it go again. That control draws **only when it is given a
handler**, which is the rule that matters — it used to draw whenever a timer
ran and call nothing, so it was a live-looking button that did nothing when
pressed.

### Worked, not ticked, and Skip
A tick is one tap and says nothing about whether a thing was read, studied or
learned. So the app keeps one rule for every figure it derives about the
reader from finished work: a finished task is **worked** when time was logged
against it (a session on it, or a kept timed read-through of a note studied
under it), and otherwise only **ticked**. `workedTaskIds` in `lib/derive.ts`
is the one place that decides it, read at derive time off rows that already
exist; nothing else re-derives it.

A task can also be **skipped**: taken off the list without being done, from
the row menu ("Skip") or the task sheet ("Skip it"). It leaves the list the
way a finished one does, but it is never worked, never enters recall, and
never counts as pages, a study day or Finished early. It is drawn apart from
done: the box left unfilled with the hand check struck through in `muted`
(`HandCheck struck`), "skipped" where the date column says "done", and a
muted "Skipped" stamp on its sheet. Never a cross and never red. It is stored
as `tasks.completed_via = 'skip'`; the log sheet's "Mark the task done" writes
`'session'`, a plain tick writes nothing, and putting a task back clears it.
A database without the column still takes ticks, and refuses a skip in words
rather than saving it as a tick.

**Pages an hour** is the first thing read through that rule. It stands only
on pairs: a finished reading that was worked, its own pages over its own
logged time (`readingPairs` in `lib/derive.ts`). Each pair is held between 2
and 120 pages an hour, and the pace is the **median** of them, never one
pooled ratio, so a 200-page tick with five minutes on it cannot speak for the
term. It is the reader's own only from three pairs; before that Today says
"at the usual 20 pages an hour", and after it "at your 34 pages an hour". A
reading with no page count is named ("and 1 without a page count") rather
than quietly left out of the sum. A course's pace on the Record and in the
start popover is the same median over that course's pairs (from two), and
**Finished early** counts only worked tasks finished three days out.

### Keys on the task list
The list is walkable without a pointer: `↑ ↓` move a cursor, which the row
draws as an ink ring rather than a fill; `X` selects the row under it and
opens the bulk bar; `Enter` opens it; `N` starts a task, `S` changes the
order, `Z` (or `⌘Z`) undoes the last change, `Esc` closes whatever is in
front. The hint under the list names exactly these and nothing else. It used
to offer `X select` and `⌘Z undo` with neither bound to anything, which is a
worse lie than saying nothing, and the help sheet behind `?` listed a third,
different set. The hint line and the `?` that opens that sheet both carry `.key-hint`,
so neither is drawn on a touch screen, where there are no keys to name.

### Undo
One slip, app wide (`components/Undo.tsx`, mounted in the root layout). A
tick on any task row, on Today, Tasks or a course page, leaves "Done: <title>"
with an Undo on it for eight seconds, and so does every bulk move, the
open-ended date on Tasks, and every delete of a task: "Deleted: <title>". A
swipe can delete the wrong row, and the swipe is never the only way: the
task's sheet carries **Delete** beside Mark done and Skip it. `Z` or `⌘Z` takes it from the keyboard, from any
screen, but only while the slip is up, so the key is never bound to nothing.
A tick's slip also carries **Log time**, and `Enter` reaches it from the
keyboard while the slip is up: it opens `LogTimeSheet` on that task's course
with the task already chosen, since a tick is when the time is still
remembered. It is bound ahead of the Tasks list's own Enter so one press does
one thing. On the slip's own buttons Enter presses the button. A new change replaces the slip rather than stacking, and undo only ever takes
back the change the slip names. A tick is one tap on a phone and a list that
hides finished work takes the row away as it lands, so without this a stray
tick was a task gone with nothing to say where.

### Tasks: the planner
`/tasks` used to be a bordered table with column heads and grey band strips,
the one screen that looked like a spreadsheet. It is now a planner spread.

- **The fortnight.** Across the top, the next fourteen days as a strip of
  columns: the weekday as an eyebrow, the date in mono (today's under a
  highlighter swipe), and every open task due that day as a 7px bar in its
  course colour, stacked from the foot up. An exam is a hollow ring in its
  course colour above the bars, because an exam changes what the days before
  it are for. More than five bars on a day becomes `+n`. Weekends sit on a
  faint `paper-2` wash, each Monday gets a `line-strong` rule, and anything
  past its date piles up in a **Late** column at the far left in `warn`. The
  busiest day, if it has three or more, gets "busy" in Caveat in the margin.
  The strip draws the load rather than the items: it answers "is Thursday
  bad" before the list answers "what is on it". Pressing a day narrows the
  list to that day, a line under the controls says so and lets it go, and
  pressing the day again does the same. The fold closes the strip. On a phone
  it scrolls sideways as an `.app-scroll` strip.
- **The controls** are marks, not dropdowns, and fewer of them. The band
  filter (All, Overdue, Today, This week, Done) is the highlighter swipe it
  always was, on a wide screen only, and a filter with nothing in it is not
  drawn ("Overdue 0" went), All aside. Each course is its `.course-rule` and
  code, the chosen one swiped in its own tint. How the list is cut and
  ordered is **one** control, "Sort · by day, what is due first", which opens a
  small sheet of plain words, the chosen one hand-underlined: **Group by** day
  / course, **Sort by** what is due first / due date / newest / my order, and on a
  phone **Show** All / Overdue / Done, since the band filters leave a phone
  (the fortnight already filters it by day). It used to be two controls in
  the app's own dialect, "BY day course" and "ORDER what matters". `S` still
  steps through the orders. "My order" is the order each
  course's tasks were dragged into on its course page, course by course in the
  reader's own course order; tasks nobody has placed follow in "what's
  urgent". There is no dragging on Tasks itself: a hand-made order across
  date bands would fight the dates, so it is made where it means something,
  inside one course.
- **The bands.** By day, the list reads Overdue, Today, then each of the next
  seven days by name (Tomorrow, then Friday, Saturday...), then Later,
  Open ended, and Exams that are over (past exams still to tick, in `muted`). By course, one band per course. Each band holds its name in a
  168px left margin, serif 20px with the date or course name under it, and from 1024px that margin is **sticky** while the band's rows go
  past, the way a diary keeps the date at the head of the page. Below 1024,
  a tablet upright included, the name sits over its rows as on a phone: the
  margin and the row's fixed columns together left a title about 86px wide
  on an iPad held upright. Bands are
  ended by the page's `line` cutoff; nothing is boxed. Overdue sets its name in `warn`. Today stays on the page when nothing is due, reading "Nothing due.", but only when the
  term has tasks. A term with none shows the same two ways in as Today's Up
  next ("Add with Claude", "Add a deadline") in place of the bands, since "nothing due" on an empty term reads as caught up. Rows are
  `TaskRow` on `ground="page"`.
- **No date repeated.** Under a heading that already names the day, a row
  passes `hideDue`: on a phone the date column goes and the title gets its
  width, and on desktop the column stays empty so courses still line up down
  the page.
- **Adding into a band.** Every band a task can land in ends with a dashed
  `+` line ("add for Friday", "add to CS 200", "add without a date"). It
  shows on hover on desktop and always on a phone, and opens the draft right
  there with the date or course already filled in. New task and `N` still
  open it at the top of the list.

### The clock says why it stopped
Whenever the timer ends a sitting the reader did not end (a break past its
45 minute limit, the page closed too long, no sign of anybody, the 18 hour
limit, a pause over two hours) or drops one with nothing in it to log (all
break, too short, a deleted course), it says so on the notice slip at that
moment, one plain sentence, through `lib/timer-ended.ts`
(`announceEnded`, read out by `components/TimerEndedNotice.tsx`). A sitting
that has hours in it also opens the log sheet, which gives the same reason in
its notice line. Nothing leaves the clock silently: a new way for the timer to
stop adds its sentence there in the same commit.

### Enter answers the sheet
Finishing a sitting (Finish, `F`, `K`, the dock's stop button) and discarding
one both ask through `ConfirmSheet`, and so does reset. Every confirm and every
save sheet (the log sheet, Log time) answers to **Enter**, through
`lib/use-enter-key.ts`: plain Enter from anywhere on the sheet except a button
or link (which it presses) or a note (where Enter is a new line, so a note
takes ⌘/Ctrl+Enter). The main button carries a faint ↵ after its label to say
so, in `.key-hint`, so it is hidden on a touch screen. Opening one moves the
keyboard into it (`useSheetFocus`) and closing it gives it back, or a sheet
opened with the mouse would hear Enter as the button behind it. A sheet that asks for a
typed phrase keeps its own Enter on the field.

### Keys for the running clock
Four more, and they work from every screen rather than from the timer. `R`
starts the sitting over: it opens the same `ConfirmSheet` every destructive
question uses ("Start this sitting over? The time so far won't be saved."),
and only the sheet's Reset button throws the clock away, so a stray key never
does. Confirming cancels and starts again in one step on the same course,
task and block length, so the reader stays on the timer at zero rather than
being sent home. Once a break has gone by, and only in a block, the sheet asks
"Start over from where?" with two answers: **This block** (the main one, on
Enter) puts the block in progress back to zero and keeps every block and
break before it; **Whole sitting** is the old reset. That second answer is
`ConfirmSheet`'s outlined `altLabel` button, between cancel and confirm, and
it is for a question with two real answers only. On a break, or before the
first one, there is nothing to go back to and the sheet asks the one question.
Discard has no such choice: it ends the sitting outright. The timer screen's key hint names it too ("R reset"), since that is
where a reader looks for the keys. `B` takes a break; on a held block it
counts the pause as the break (see "The pause"), and on a break it does
nothing, since ending one is `P`'s. It used to be the timer screen's own
key. `R` and `K` each ask a question, so neither opens one over a sheet
that is already up, and while one is up the timer's own keys wait too. The
rest of this section describes `P` and `K`.

A sitting is started from a row on Today or Tasks and the reader then goes
back to their book. The timer's own keys (Space, F) only exist on the
timer screen, which is the one screen a reader mid-chapter is least likely to
be looking at, so stopping meant finding the dock with a mouse. `P` and `K`
reach the clock from wherever they are: `P` holds it or lets it go, and means
**end break** while a break runs (the next block starts running); `K` asks "Finish this sitting?" and, once answered, finishes it and the log sheet
opens on the spot, because `PageShell` already carries one on every tab. On
the few screens that carry neither sheet nor shell, `K` opens the timer
instead, so the key never ends a sitting with nothing to show for it.

`TimerHotkeys` is mounted in the root layout and **binds nothing at all
unless a sitting is running**, which is the same rule the task list follows.
It stands down for a held key, for anything typed into a field, and for any
chord: `⌘P` is print and `⌘K` is the browser's, and a chord belongs to
whoever the reader thinks they are talking to. The dock's buttons name
the keys in their tooltips (a third, the cup, is drawn while a block is on
the clock and takes the break), and the help sheet behind `?` lists them only
while a sitting is running, for the same reason it lists nothing else that
is not bound.

### Rearranging by hand
Five lists let the reader set their own order, and all five are the same
component, `ReorderList`: the **course spines in the rail**
(a `row` carried on press too, since each is a whole link), the
**course panels in Settings**, the **subtasks inside a task**, the
**pieces of a marking scheme** on a course page, and the **open tasks on a
course page** (a `row` carried from its grip, since every other part of a task
row already does something). A course's tasks read in "what matters" until
the first drag, and a task added after that, or moved in from another
course, lands at the bottom. It is written against
pointer events rather than a drag-and-drop library, because a carried thing
here has to keep looking like a sheet of paper.

What it looks like is fixed by two choices.

`shape` is what is being carried. A **sheet** is a card the size of a hand:
the grip is two pencil strokes across its top edge, and the space it will
settle into is outlined with a deckle rule. A **row** is a line in a list:
the grip is two strokes out in the margin beside it, clear of the fields, and
the landing space is a plain dashed box. Either way the carried thing lifts
with a warm `drop-shadow` that follows its own cut corners — the tone the
sticky note casts — tilts under half a degree, and everything else steps
aside rather than rearranging under it.

`carry` is what lifts it, and it follows from what the item already does. A
card that is a link lifts on a **press**: a mouse must travel 6px, a finger
must rest 320ms without wandering 9px, so a tap still opens the course and a
swipe still scrolls the page. Its grip only appears under a cursor, which is
honest, because on a touch screen nothing hovers and the press is the gesture.
An item made of text fields lifts from the **grip** alone, and that grip stays
faintly drawn at 45% so a finger can find it.

Both paths have a keyboard twin: the grip is a real button, and up and down
arrows move the item one place, with every move said out loud through a
polite live region.

A row list can be **numbered** (`numbered`), and the course page's open tasks
are. The grip is then the item's place, written in mono (digits, so mono is
right) in a 22px lane of its own: `1` in `ink-soft`, the rest `muted`. Under
a cursor on the number it gives way to the two pencil strokes; on a touch
screen nothing hovers, so the number simply stays and is what a finger takes
hold of. The lane is in the flow rather than hung off the row, because a grip
hung 18px past a row that is already pulled into the gutter sat off the glass
on a phone, which left a course's tasks with no way to be reordered there.
From `md` the list is pulled back by the lane so the numbers sit in the page
margin and the rows keep the column; below `md` they take the lane, and the
finished rows under them step in to match. While a row is carried every
number reads the place it would land in, the carried one in `ink` at 600,
so the new order is visible before letting go.

### Study: the reader

`/notes` is Markd folded into the app, a reader for long study notes written
in markdown. It sits in the rail and the bottom bar between Courses and Stats.
It has three states on one route, driven by the query string: the shelf
(`/notes`), a note (`?n=id`) and the editor (`?n=id&edit=1`, `?new=1`), so the
back button walks out the way you came in.

- **The shelf** is ruled like Today, and **quizzes nobody has taken yet lead
  it**, over the notes, under "Quizzes to take". A search, a course filter or
  A–Z asks for one list, so they go back into it. The one button is **New
  note**; opening a file and the prompt for another AI app are inside it. The
  line over the title carries the count, the
  reading time and how many checks are waiting to be revisited. Then the note last read, large, the way Up next leads Today:
  "Where you left off", its title large in the serif, the section it was left
  in, the opening lines of that section, and **Keep reading** / **Focus**.
  Beside it, the note's sections as strokes, the ones behind the reader inked
  in the course colour, and "About 6 min left". Then the fold, then the
  tools on one line: Everything / Notes / Quizzes (once any quiz exists), a
  hairline, the course filters, and Recent / A–Z, all as highlighter marks
  (never tabs), and a search that looks through every note and quiz and shows
  the words around the hit. Notes and quizzes are **one list**, and the
  course filter and search apply to both. Rows are written on the page with
  a `line-soft` hairline between them, split into "This week" and "Earlier"
  when sorted by recent. **What is finished folds away**: a note read through
  and a quiz taken and fully marked drop out of the list into **Done** at its
  foot, an `.eyebrow` with its count in mono that opens and closes them, the
  rows under it let down a little. A search opens Done for itself. Which
  kind is shown and whether Done is open stay in the browser. Each note
  gets a pastel from the course palette, picked from its id, drawn as the
  same 3px stripe a course carries in the rail. On the right of a row, what
  is left to read in mono ("4m left"), a hand tick once it has been read
  through, and on hover the way into focus and delete. On a phone a note's row has neither: both are inside the note. The list walks with
  `↑ ↓`, `Enter` reads, `F` focuses, `/` searches, and the hint at the foot
  names exactly those. How far a note has been read and which note was last
  read stay in the browser, with the scroll position.
- **A note** is set in the serif at 17px, with its own `#` title as the
  screen title and the fold under it. Callouts (`> [!DEF]`, `[!EXAM]`,
  `[!TRAP]`, `[!CHECK]` and the rest) are a `.course-rule` tab and an
  eyebrow on a faint wash of their pastel, not a bordered box. Tables are
  ruled top and bottom with `line-strong` and hairlines between rows. A picture
  is a link reading "Picture: its name", never loaded: opening a note must not
  tell another site it was opened, or anything the note's text put in the
  address.
- **The contents column** (from 1280px, a sheet below it) follows the section
  being read with a highlighter swipe and dims the ones behind it. How long is left is a line of small sans, never a bar.
- **Checks** hide their answer until asked, then take "Got it" or "Not yet".
  They are drawn as strokes, one per question, the way hours are.
- **The AI prompt** is a sheet holding the exact format rules. A reader copies
  it into their own chat with a summary, and pastes the answer back onto the
  page, which makes a note of it (one outer code fence is peeled off).
- Paper tone and heading font come from Look & feel. The reader only owns text
  size and column width, in the `Aa` popover.

#### Focus

`?n=id&focus=1`, from **Focus** on a note, from the shelf, or `F`. The note
and nothing else: one sheet on the desk, portalled over the rail, the bar and
the timer dock, and under the log sheet and the toasts so a sitting can still
end on top of it. `Esc` or `F` leaves, and the page behind opens on the
section focus was on rather than on a pixel offset, since the two are laid
out differently.

- **The sheet.** `paper` a step off the desk, a deckle corner, the warm
  shadow a floating thing keeps, the edge of a second sheet under it, and a
  faint rose margin rule down the left the way a ruled pad has. The prose is
  a size up from the reader. On a phone it drops the sheet and is the page.
- **The spotlight** (`D`, on by default). The section under the reading line,
  about a third of the way down, keeps its ink; every other section lets it
  down to a fifth, and comes back up under a pointer. It is written onto the
  DOM as `data-lit`, never state, so a scroll does not re-render the note.
- **The bar** goes away as the reader scrolls down and comes back for a
  scroll up, a moving pointer or a Tab into it. It carries the course code
  and the section being read in the serif, the clock, and six quiet tools:
  spotlight, lamp, trace and highlighter (see The pen), `A A` for text size
  (`−` / `+`), and full screen. With a
  sitting running the clock is that sitting in mono, beside a dot in the
  course colour pulsing on `tick`; without one, a note on a course offers
  "Time this", which starts one.
- **The lamp** (`L`) puts this note under the night paper without changing
  the app, through `paperToneStyle` in `lib/preferences.ts` set on the focus
  root. A reader already on night paper gets daylight instead.
- **The margin.** From 1100px, one stroke per section down the left of the
  desk: long and inked for the one being read, muted behind, the paper's rule
  ahead. Their names come up under a pointer and a click goes there. `← →`
  walk the sections; up, down and space are the scroller's own.
- **The foot.** "3/7" in mono on the left, "About 6 min left" in small sans on the
  right. At the end, the hand tick, "that's the lot", how long the reader sat
  with it, and the next note on the pile, which `]` also opens in focus.

#### The pen

Two tools for reading with a stylus, in the reader's head beside Study this
and in the focus bar beside the lamp, one or the other or neither. The
choice is kept with the `Aa` choices and follows the reader into focus.

- **Trace** (`T`). A pen run along the lines leaves a stroke of the yellow
  highlighter behind the nib, the way a finger under the line keeps a place.
  It snaps to the line of type the nib is on, so a wobbling hand lays a
  straight stroke, and the ends are cut on a slant like a chisel nib held at
  an angle. It only goes down while the nib moves the way the words run: the
  sweep back to the start of the next line paints nothing. Behind the nib it
  holds for about half a second and then dries off the page over a second
  and a half, so what is on the paper is only the last few words read, and
  nothing is kept. It is drawn on a sheet of glass over the page that takes
  no pointer (`.pen-trace`, `PenTrace`), multiplied on daylight paper so the
  ink stays dark under it and screened on the night paper so it glows. A pen
  draws whether it touches the glass or hovers, a mouse does too (some pens
  report themselves as one), a finger never does. In focus the section under
  the nib comes up out of the spotlight while it moves (`data-pen`), since a
  pen gives no hover to lift it.
- **Highlighter** (`H`). A pen pressed on the glass, or a mouse held down,
  marks the words it runs across, snapped out to whole words, and the mark
  stays. A tap on a mark takes it off. Marks are the same yellow as the
  swipes, painted through the browser's own highlight registry
  (`::highlight(akada-pen)`) rather than over the page, so they sit under
  the ink and ride every scroll, fold, pinch and reflow. They are kept per
  note in this browser as where they sit in the note's rendered text and the
  words themselves (`lib/notes/highlights.ts`), so a note edited since finds
  its marks again by their words and drops the ones whose words are gone.
  They show whichever tool is in hand, and in the reader and focus alike.

#### Studying a note, and the reader's pace

A note can be **studied under a task**. "Study this" (in the reader's head,
and as "Study" in the focus bar) opens a popover that either names the task
the note is under, with Start and Unlink, or offers the ways to give it one:
a course picked with highlighter marks, "New reading: *title*" (a `reading`
task made from the note on the spot), the open tasks already on that course
(readings first, then any whose title shares a word with the note's), and
"Just time it, without a task". Every path ends in the usual start
popover, so the block length is chosen the same way it is from a task row.
The link is `notes.task_id`, `on delete set null`, so deleting the task
leaves the note alone. A task with a note shows it on its sheet: the title,
where it was left and how long is left, **Resume** into the reader and
**Focus**, which picks up in the same section.

**Resuming.** A note opened partway through goes back to where it was left
and says so in the slip, "Picked up in *section*", with **Start from the top**
beside it. Focus opened from the shelf or a task does the same, with the
same offer in a chip at the foot of the desk.

**A read-through is timed only from the top.** With a session running on the
note's task and the reader at the top of the note, a run begins; reaching
the end keeps it as `{ seconds, words, at }` in `notes.reads`. **The time is
the note's own** (`seenSeconds` on the run): a second counts only while the
page is visible, the reader is on this note, and the session is in focus,
not paused or on a break. It used to be the session's focus time from the
top, so a note left open on another tab was being "read". The run also has
to be **seen passing** a quarter, a half and three quarters of the way down,
with at least ten seconds between each and on to the end (`passedThrough`),
or a jump to the end after a minute would count. A run started partway down
never begins, one whose session ends before the note does is dropped, a note
whose task is already finished is never timed (that is a look-up, not a
read), and one faster than 600 words a minute, slower than 40, or shorter
than a minute is thrown away. While a run is going the standfirst and
the focus foot say "timing this read" and nothing else.

**The pace is the reader's own.** `readingPace` in `lib/notes/reads.ts` takes
the median words a minute over every timed read once there are two, per
course once a course has two, and every "min left", "min read" and
"of reading" in Study goes through `minutesForNote`: the median of a note's
own reads, each scaled to its current length, then the course pace, then the
reader's, then 200. The reader's standfirst says which it is ("read in 14 min
last time", "usually 14 min, from 3 reads", "~12 min at your pace", "12 min
read"). A word count leaves out fenced code and a table's rules. Under the shelf, **Your reading** says
it back in one line of serif with the figures in mono: words a minute, how
long a read-through takes, how many are behind it. Before any read is timed
that line says, once, how the minutes become theirs.

Notes live in the `notes` table in Supabase, owned by the student and not
scoped to a semester; a note linked to a course takes the course's colour for
its stripe and its code in the standfirst, and one sent by an assistant over
the connector says "From your assistant" there instead of "Edited". The self-check
results are stored on the note, so the strokes follow the student between
devices and fill in when Claude quizzes them through `record_note_checks`.
Only the reading position, the draft in progress, the `Aa` choices, the pen and
the highlighter's marks stay in the browser. Notes written before this, when they lived in localStorage, are
carried up into the account the first time the shelf loads. Everything the
reader draws lives in `app/notes/notes.css`, scoped under `.notes`.

### Study: quizzes

A quiz is sent by an assistant over MCP and lands on the Study shelf in the
same list as the notes, dated by its last sitting or marking (or its arrival),
and until it is taken it stands over the notes (see The shelf). The line over the title counts them and says how many are to take or not marked yet. Each is a shelf row
like a note's: the course stripe, the title, a sans sub-line opening with
"quiz" (then course, task, question count, when), the last sitting's strokes in sage and peach, and the
last mark in mono where a note has its minutes, or *not taken*, or *to mark* while written answers wait. Before any quiz arrives, **Quizzes** under the list stands with one line, "No quizzes yet. Ask Claude to make one.", since nothing in the
app makes one (on an empty shelf it sits under the ways to start a note).

Taken (`/notes/quiz?q=…`), a quiz is a paper at a 720px measure: numbered
questions (the number in mono, it is a digit), the prompt in the serif, and
options as quiet rows with a small lettered circle. Picking one fills the
circle in ink and sweeps a yellow highlighter under the words; nothing is marked until **Finish quiz**. Then the mark is written in the margin in the
handwriting face (`7 / 10`) beside one stroke per question, the right option
takes a sage circle and a sage wash, a wrong pick a peach circle and a peach
wash (never a strikethrough), the rest fade, and the *why* sits under each question in small muted sans.

Under each multiple-choice question sits a quiet *Unclear?* in the muted tone. Tapping it flags the question as badly worded: it reads *Unclear, will not count* with a wavy pencil underline, and the prompt
eases to a softer ink. A flagged question is still answered and still shows
the key when handed in, but it is left out of the mark both ways (`6 / 9`
rather than `7 / 10`), its stroke is a faint grey one, its *why* opens with *Marked unclear, so not counted*, and the margin line says how many were set
aside. The flag lives on the sitting (`unclear` on the attempt), and
`get_quiz` hands it to the assistant so it can explain or reword them.

A paper being sat is kept on the device as it is filled in (every pick,
every keystroke, every *unclear* flag), so a refresh or a closed tab opens it
back where it was; the count beside **Finish quiz** adds *saved on this device* once anything is answered. It is cleared when the sitting is filed
or started again.

When the assistant judged the paper should run against a clock, it says so
sending it, and Akada shows the time it set as a running countdown, mono
digits at 21px, directly under the title, from the moment the paper opens.
Turning it off is a quiet link beside the face, like *Unclear?* below — never a switch, since this is a one-off choice
for the sitting rather than a setting. Off, the face freezes where it was
rather than disappearing, so the time already spent is still there to see;
tapping the link again picks the clock back up from that point. Time running
low is a warm shift on the digits themselves (the paper tone's peach), never
a flashing or shaking indicator: the app has no alarmist ones. Running out
hands the paper in exactly as **Finish quiz** would, whatever is filled in.
A paper with nothing filled in is not handed in: it was only looked at, so
the timer goes back to off, and the next visit opens it fresh.
A quiz the assistant sent with no time on it shows no timer at all, and nothing changes.

A written question has no options. It carries its marks after the prompt and takes its answer on ruled lines (a borderless textarea over the
page's own rule), not in a box. The lines grow with the answer, a line at a
time, so a long answer never scrolls inside itself. Handed in, the answer stays on its lines and
waits: its stroke is an empty dashed one and the margin says *not marked yet* and to tell Claude. When the assistant has marked it the mark
is written by hand under the answer, its feedback follows in the serif, and
*See a full answer* folds open the model answer. A part mark is a
half-inked stroke. A quiz with written questions opens on its last sitting,
so the whole of it is marked in one place when the student comes back. Past sittings are listed above the paper as
a mono mark, a row of strokes and when. A quiz filed under a task shows on
that task's sheet under the note line, as an `.eyebrow` *Quiz*, its title and
the last mark. Everything is in
`app/notes/notes.css` under `.notes`.

### Weak points

What a course keeps going wrong, written by the assistant after it marks a
quiz. On the course page it is the last panel in the left column, under
the tally page: the `.eyebrow` **Weak points** with the open count in mono, then the first three open ones ("11 more" opens the rest) grouped under their section, each section an `.eyebrow` (`§ 1.3`,
*No section* last). A row is the times missed in mono (`×3`, a digit), the
summary in the serif, and under it one muted line: the confusion, the
pages, and the quiz it came from as a hand-underlined link (or the note on
its task). **Fixed** sits at the right in `muted`, on hover at
desktop widths and always on a phone, like *stop asking* on Recall, with **Delete** beside it the same way. Delete takes two taps: the first turns it into **Tap again** in `prioritySoft`, held in view, and it stands down after
four seconds; the second removes the row for good. Ticked, a row
moves to a folded **Fixed** list, opened the way done tasks are (`Fixed 3`
beside the eyebrow), where the rows read **Reopen**. Never a
strikethrough. Before anything has been recorded for the course the panel
is not drawn at all: an empty section explaining a feature was one more
thing on a page already too deep.

When a course has an exam within seven days and anything open, Today's right
column carries **Before the exam**: per course, the course rule,
code and exam title on the eyebrow with the days in mono, then the top two, most missed first, each `×n` in mono and the summary in the serif with the section and pages trailing in muted sans, and a quiet link to the rest on
the course page. Nothing at all otherwise. `components/course/WeakPointsPanel.tsx`
and `components/today/BeforeExamPanel.tsx`.

### The course page
The header carries **Start timer**, **Add task** and **Log time**. Under it is
a strip of four figures: **This week** (hours over the goal, and the strokes,
the one place the week is drawn), **Grade** (the mark so far and what share of
the course is marked, a link to the breakdown; "Add how it is graded" before
that), **Open tasks**, and **Next due**, which is the next dated piece still
ahead and never an overdue one. Then the fold, and in one column on a phone
and down the left column from `xl`: **Tasks**, **Your grade**, **Recall**,
**Tallies** (the page the Record draws), **Weak points** once Claude has
recorded any, and last the **Weekly goal** slider (`CourseGoal`), since it is
set once. The right column carries **Practice** (once there is a paper) and
**Sessions**; below `xl` they follow in that order.

**Tasks** is numbered once it holds two open tasks, and the numbers carry
them (see Rearranging by hand). Beside the `.eyebrow` and its count, a few small words say which order the numbers are: "what to do first" until
anything has been placed, "in your order" after, read off whether any open
task has a position (a drag here, or Claude's `reorder_tasks`). Until then a
`FirstNote` under the header says what the order is and that dragging a
number changes it, and it goes for good with the first placement.

**Your grade**, on a course with no scheme, says "Add how this course is graded: quizzes, midterm, final." over two equal buttons. **Type it in**
opens the scheme editor already holding the usual pieces (Quizzes,
Assignments, Midterm, Final, Participation) with the weights blank, so it is
thirty seconds with the outline open. **Ask Claude to read the outline**
opens the Claude sheet with the outline message every other button uses, so
the deadlines come in with the grading; only the grading waits to be accepted.

The editor ends with **+ ignore the lowest scores…** for
syllabi that drop the worst quizzes (`lib/grading-drop.ts`). It adds an
"Ignore the lowest" block: a stepper (digits in mono) for how many go, and the
pieces as outlined chips, tapped to put in or out. Pieces that share a stem
("Quiz 1" to "Quiz 7") are picked already. Under it a serif line says it back,
"Of the 7, the best 5 count.". The score decides which ones go, worst first
among the pieces already back, so the lowest marks in hand are the ones struck
through and "dropped"; one mark always stays counting. A piece with no mark is
never struck through: which one will go is not known yet, and crossing out
Quiz 1 before it is sat reads as cancelled. The sum still leaves the right
number out, and the same "Of the 7, the best 5 count." stands under the list
from the start. Stored as the
same `{ group, keep }` rules Claude's proposals use, so the two are one thing.

### Log time
Time spent away from the timer, a chapter on paper or a problem set at the
library, gets in through **Log time**, a button in the header of a course page. It opens a sheet (`LogTimeSheet`): the course rule
and code, "Log time" in the serif, one line on what it is for, the
length as mono marks (15m to 2h) or typed minutes, the day (today by default,
never a future one), and optionally the task it went on. It writes an
ordinary session with no chain, which everything that reads sessions already
takes as one unbroken stretch, so it counts for study days, tallies and hours
the way a timed one does.

### Courses: the shelf

`/courses` is the term as a bookshelf, laid out as a grid of books standing
face out. It used to be a bordered table of rows, and that was the one screen
that still looked like an admin panel.

- **A book** is a `.book-cover`: the course's tint (through `resolveTint`) as
  the board, a 10px spine down the left in the course colour, and a crease
  just inside it at a third of the colour's strength. The only depth is a
  `line` hairline on the fore edge and the foot, never a shadow. The code
  sits at the top as an eyebrow in `ink-soft`, the name in the serif under
  it, and the week's `HourStrokes` at the foot with the mono figure over them.
- **Heights vary** by a few percent, picked from the course id so a book
  keeps its height, and the row is bottom-aligned so they stand on the
  plank rather than hang from a line. Pointing at one lifts it 6px, the way
  you tip a book off the shelf.
- **The plank**, `.shelf-plank`, is the fold thickened into a board: two
  `line-strong` rules with a `bg-tint` wash between them, the full content
  width, one under each row.
- **Start** sits at the top right of a book as a word beside a small play
  mark, on hover at desktop widths. On a phone the cover is too narrow for the
  word: it lay over the course's name, so there it is the round play mark a
  task row has, always shown, at the foot of the cover on the right, clear of
  the name, the hours and the strokes. A long name breaks with a hyphen.
- Between terms the books show the week's hours with no goal or strokes.
- **The label on the plank** is what a library would write there: what is
  open (overdue in `warn`), then the semester's hours in mono and when it was last studied.
- **The last slot** is a dashed book, "Add a course", which opens the
  catalog sheet on Today. It is the dashed-outline exception from Marks, not
  Chips, and it replaces the header button this screen used to carry.
- Two books a shelf on phone, three from 560px and on the narrow desktop
  beside the rail, four from 1024px and five from 1280px.

### Stats: the chase

Stats used to be a page of totals: what happened, printed, and an Export CSV
button in the masthead. Totals say what the term was; nothing on the page said
what the next sitting would change, so there was nothing to come back for. The
export is in Settings › Account, where a spreadsheet is looked for, and the masthead carries the hours alone, beside "Stats" at the ordinary title size and the semester and week under it. Under one hour it says minutes ("18m"), never "0.3". Everything below is read off the logged sessions on
every render (`lib/stats-reading.ts`) and nothing is stored.

- **The page is simply there.** Nothing on it counts up, grows, inks in or
  pulses when it opens or when the stretch or the course is changed. It used
  to run over four hundred animations on every visit.
- **Before the first session** the page is its title and "Your study hours will show here after your first session.", with no 0.0, no race and no milestone.
- **Three cards** under the ledger line:
  - **This week and another week** (`PaceRace`). Both weeks as running totals on
    one ruled plot, the other week pencilled in whole, this week inked over
    it up to today. Where the two stand today is joined by a short dashed
    stroke, so ahead or behind is a distance before it is a figure. The headline is the gap ("29m behind", "1h 10m ahead", "Same as last week") and the line under it is the other week's figure ("You had 2h by Monday last week"). The other week is **last week**
    unless the line over the headline ("Compare with Last week · Usual week · Best week", the picked one on the highlighter) says otherwise: **usual** is
    the median of every whole week before this one, empty ones included, a
    day at a time and held so it never dips (offered once three whole weeks
    are in, `USUAL_MIN_WEEKS`); **best** is the best whole week so far. Last
    week alone was the harshest bar after a good week and no bar at all
    after a quiet one. The card's title follows the pick.
  - **Next milestone** (`NextMilestone`). The next round number in the
    term's hours, as a figure ("10 hours"), counted out as `TallyMarks` from the last
    line crossed. Never more than twenty five strokes, so a long stretch has each stroke stand for more than
    an hour and the margin says how much. Not a bar.
  - **Your study hours by time of day** (`StudyClock`). Midnight at the top, one stroke
    per hour as long as the time that has landed in it, the usual three hours
    inked and the rest pencil, a `warn` hand pointing at now. Under it
    those three hours in words, "You study most in the evening."
    Under the clock, "from 12 timed sessions": **only a
    session the timer watched is put on the clock**, since it is the only kind
    that knows when it happened. One logged after the fact used to be placed
    half its length before it was saved, and people log at night, so every
    one of them leaned the clock toward evening. It is read off `habits.peak`,
    which now needs five timed sessions across three days as well as 40% of
    the time in three hours, and says how many timed sessions it still needs.
- **Your records** (`PersonalBests`), at the head of the aside: longest
  session, biggest day and best week, each with a dotted leader to the figure
  and, under it, the one in progress ("This week so far: 3h 42m"). There is no row for days in a row and no "new
  best" stamp: Akada counts no daily streak. **Nothing is a record before two
  weeks and ten sessions** (`RECORDS_MIN_*`). Until then the figures stand as they are. A
  session closed for the reader (`recovery`) never sets one.
- **The lens.** Under the ledger line, "Show · All courses · CS 101 · …", the picked one on the course's highlighter. It is read
  through everything under it: the race, the milestone (titled with the
  course), the clock, the records, Compare, the weeks, the heatmap, the
  list, the grade and the log. It used to sit on the heatmap alone, so the
  rest of the page could only be read for the whole term. The masthead stays
  the term's hours.
- **Compare** (`lib/stats-lens.ts`), under the chase row: a stretch of
  the term from every side the log can be read from, each figure set beside
  the same one for the stretch before. The stretch is picked top right,
  **This week · 4 weeks · Semester**, and the standfirst under the heading says
  what it is set against. A week is this week so far against last week *by
  the same day* ("last week by now"), since a Wednesday against a whole week
  is a race nobody could win; four weeks is the last 28 days against the 28
  before; the term stands alone.
  - **The figures** (`SpanFigures`), one deckle card of labelled figures, an
    eyebrow over a 24px mono figure: hours, a day, days studied "of 7",
    sessions, usual session (the median, recovered ones left out), longest, tasks finished "12 added", courses studied "3 of 4" (or time
    on a task when one course is being read), and practice papers with
    their average once one is marked. Under each, the change is **written,
    never drawn**: a small arrow, sage for more and clay (`warn`) for less,
    the difference in mono, then "on last week by now". Less is
    a fact about the stretch, never an alarm; the same figure says "same as".
  - **Hours by course** (`CourseBalance`), full width: each course's
    hours for the stretch as a rule in its colour, with a 1px `ink-soft`
    tick where its weekly goal, scaled to the stretch, falls ("goal 5h 51m"). Every rule is on one scale, so the longest is the course that got
    the most. Beside it the last eight weeks as small bars with the goal as
    a dash, whole weeks on goal ("5/7", the week being lived never counted
    as a miss, nor any week after the term's last day), sessions and the usual one, and when it was last studied ("last studied 9 days ago" in `warn` past a week). The figure, right, carries its own
    change. Hours against hours: nothing on it is a percentage. Each row is
    a link to the course.
  - **When in the week** (`WeekRhythm`): a row per weekday, a column per
    hour, each cell inked as deep as the time that landed in it, with the
    fullest cell named over it ("Most on Tuesdays 9pm to 10pm · 55m")
    and a hovered or tapped one read out in its place. Only a sitting the
    timer ran is placed, each block spread across the hours it ran through;
    every sitting still counts toward its weekday's total at the row's end.
    Rows are the reader's days: with a day that ends at 8am, 3am after
    Sunday sits on Sunday's row, and the hours run from 8am across, so a
    night reads left to right instead of breaking at midnight. The clock in
    the chase row says when in the day; this says which evenings.
  - **How long your sessions are** (`SittingLengths`): sittings sorted into lengths,
    under 15m to 2h+. The bar is how many sittings; the mono figure under
    each is the hours that length carried, since twenty short sittings and
    two long ones can hold the same afternoon. The length carrying the most
    hours is inked, the rest pencil (`line-strong`).
- **Week by week** (`TermWeeks`), at the head of the main column: one bar a
  week for the whole term, stacked in the course colours, against the
  week's goal as a dashed line, with weeks still to come as dashed empty
  slots so the chart says where in the term today is. This week's number
  is on the highlighter. Over it, "a usual week 6h 38m · on goal 3 of 5".
  Once the term is over the chart stops at its last week, or at the last one
  with something logged in it; a week of the break is neither a miss nor part
  of what is usual.
  **A tap opens the week** underneath: its seven days as small stacked bars,
  each course's hours on a rule against a tick at its goal ("2h 52m / 4h"),
  and days, sittings, tasks finished and how far over or under a usual week
  it ran. It opens on this week, and replaced a chart of the last seven days
  that said less than Today's own week does. 
- **Every day** (`Heatmap`): the months named over the week they start in, M / W / F down the side, the strip opened
  scrolled to today, as many weeks as the term has had (13 to 26). A blank
  day is drawn in the paper's tint at full strength: at 8% it vanished on
  the night paper and the grid looked half printed. A "less … more" key and
  a line that reads a tapped day ("Tuesday, Sep 22 · 1h 40m") sit under it.
- **Tasks added and finished** (`TaskFlow`), in the aside under the records:
  added and finished a pair of marks a week for eight weeks, added as a
  pencil outline and finished in ink, so a week that added more than it
  finished reads as an outline taller than its ink. Under it, what is open
  past its date (the figure in `warn`), what is due in the next seven days,
  and what a finished task with time on it has usually taken.
- **The log** at the foot is one dated list: sessions under the day they
  were studied, tasks under the day they were added or finished ("added",
  "finished", "skipped"). More than three tasks added on one day fold into
  one line, "14 tasks added", since an outline read in by Claude adds forty
  at once and buried the day's study under them.

### The Record: the term as a ledger

`/stamps` (the Record tab) is laid out the way Stats is, since the two are
read side by side. It used to be three plain rounded boxes with eyebrow-only
headers, the one screen that still looked like a settings panel.

- **Masthead.** Full pages and stamps in the line over the title, with the week `Stamp` beside it, the title at the screen-title tier ("Record"), and the Next Mark line under it with its tally glyph.
  This copy does not log an impression: Record is where the line is looked
  up, not where it is offered. On the right, the one figure the page is
  about: weeks in a row, in mono, with a line that says "your longest is N" or "your longest so far", so a broken run never hides the best.
- **The ledger line**, the same newspaper rule as Stats: tallies, full pages, longest run, days off saved.
- **Explained once.** Until the first page binds anywhere, a `FirstNote`
  under the ledger line says what a tally is in minutes, that fifteen bind a
  page, that the run counts weeks and a day counts on time logged rather than
  on a tick, and that stamps come with the hours.
- **Course pages** (deckle card, serif heading). Each row is a link to the
  course: course rule and code, the name in the serif, the page's
  `TallyMarks` drawing themselves in on open, the distance to the next mark
  and to binding, and the bound pages drawn as the edge of a stack of ruled
  sheets. Only the marks fade on a course left alone; its words keep their full colour, so they can be read. The header says what a page is in hours ("15 tallies fill a page, about 10 hours"), and a "How pages work"
  disclosure at the foot of the card (`PagesExplainer`, the same fold as
  "what makes a week count") says in plain words what a tally is in minutes,
  what a full page is, and which stamp full pages give. It shows before any course exists too, since that is when
  the question gets asked. The course screen's panel carries the same fold,
  with the time to the next mark and to binding in mono figures.
- **Weeks in a row** (aside). Weekday initials over the grid, the week in progress
  outlined, a `HandCheck` in the margin for a week that counted, and a legend for studied / day off / blank. The rules for what counts sit behind a
  "what makes a week count" disclosure, since they are looked up once and the
  grid is read daily. **A day counts on time, never on a tick**: twenty
  minutes logged, or pages that logged time stands behind (`creditedPages` on
  the day's `DayCredit`, each finished reading's pages held to the time on
  that very task, `min(claimed, covered)`). Ticking "buy the textbook" used to
  make a study day, and four of those banked a margin day. A skipped task
  contributes nothing. Paper still counts, through **Log time** on a course
  page (see Courses below). **A course is on the week from twenty minutes**
  (`COURSE_WEEK_SECONDS`), and "every course in a week" takes at least two
  courses. Any time at all used to do it, so the first second of a new
  account's first sitting struck a stamp.
- **Next tallies and stamps** (aside). The first four Next Mark candidates. Today and the
  timer say one line and go quiet; this is where the rest of the board is.
- **Week by week** (`WeekLedger`, from `lib/progression/weeks.ts`),
  full width under the pages and the run: the term as a ledger, a line a
  week, newest first. Each line is "Wk 5" over the Monday's date, the week's
  days as the run draws them, its hours in mono over a thin rule against the
  best week (which carries "Best week"), its tallies ("+14", and "1 full" under it when a page filled), a stroke in each
  course's colour for every course it touched, and the week's `HandCheck`.
  Column heads are eyebrows from `md`. A tap opens the line: how the week
  counted in words ("5 study days, counted: enough study days"), its biggest
  day, the tasks it finished, and each course's hours, tallies and bound
  pages for the week. Tallies are read off the credited running total per
  course, so a week's tallies always add up to the marks on the pages
  above. The run in the aside says which weeks counted; this says what each
  one held. Eight lines, then "Show all 14 weeks".
- **How you study**, full width, figures on the left, by course on the right from `lg`.
- **Since your last visit.** Record remembers, on the device, what it
  showed on the last visit (`lib/progression/visits.ts`, a convenience like
  the Next Mark ledger, never part of the record). On arrival it diffs the
  logged record against that and, when something landed, tapes a note to the
  top of the page: marks inked by course, pages bound, rungs struck, weeks
  added to the run, with the figure in mono. Facts
  only, and nothing about what was missed; a visit with nothing new shows
  nothing. Only the marks inked since draw themselves in, and an impression
  struck since gets the `warn` "New" stamp brought down (`.stamp-down`), the
  one loud moment on the page. The baseline is rewritten
  on every visit, so the news belongs to that visit.
- **Stamps** (`ImpressionSheet`) are rubber stamps on one deckle sheet, drawn in SVG as
  the mark each leaves: the ladder's name set round the rim like a postmark
  (uppercase sans on a `textPath`), its own emblem and pastel (hours peach,
  run rose, pages lavender, breadth sky, sitting clay, early mint, days
  sage), the count it keeps in mono in the middle, an inner ring filling
  toward the next rung, and one pip a rung along the foot, struck ones inked.
  A stamp under way is inked in its colour over the colour's tint, roughened
  by a faint displacement filter so it reads as pressed rubber; a finished
  one is double ringed and struck off the square; one not started is a
  dashed pencil outline. Each sits at a steady tilt picked from its id. The
  one furthest toward its next rung is drawn large at the head of the sheet
  as **Closest stamp**, with a ruled line between where the count
  stands and the next rung. Under every stamp, one line in words says what
  the next rung takes ("17 more hours for the 50h stamp"). Only the next rung
  is ever named. A stamp struck since the last visit comes down with
  `.stamp-down` and wears the `warn` "New" stamp.

### Meeting a goal
The app is quiet about progress. When a session is the one that meets the
day's goal or the week's (the course goals added up), the notice that says it
was logged adds one sentence: "2h 40m logged. That meets today's goal of 4h."
(`lib/goal-line.ts`). The week's leads if one session meets both, and it is
said once. No card, no stamp, no sound and no paper: there used to be all
four, and they covered the page a reader had come back to.

### Explained once
The rule under the quiet. Every screen is written for someone on their
thirtieth visit, and a screen written only for them is a wall to someone on
their first. So a thing explains itself the first time it is met, where it is
met, and never again:

- **When it goes is read off the data**, never a dismissed flag. The
  "Next Mark" line is not drawn at all on Today until the first session is
  logged. Better still is a thing that needs no note at all: the recall card
  explains itself by asking its question in full, so it has none. Nothing to close, nothing to reset, and a returning reader who has
  already done the thing never sees it.
- **An empty screen is only drawn once the empty answer has arrived.** A read
  that has not come back, or has failed, is never shown as "nothing here"
  (`isLoading` in `lib/data-hooks.ts`). While it loads the screen has one line, "Loading"; when it fails it says "Your planner did not load." and
  why, with **Try again** (`components/PageLoading.tsx`).
- **`FirstNote`** (`components/FirstNote.tsx`) is how it is set: the sans, 13.5px, `ink-soft`, on the page with no box and no rule at its edge.
  It is the one place the app writes a paragraph on a working screen, so it
  is kept to three or four plain sentences that say what the thing is and
  what to do with it. No "tip", no icon, no close button.
- **An empty screen says what fills it.** A term with no tasks does not say
  "nothing due", which reads as caught up; Up next says what the space is
  for and offers the two ways to fill it (Claude, or adding a deadline), and
  a course timer while no session exists. It goes when the first task lands.
  After that Up next is never empty and never "a clean page", which it used
  to say with no button under it. With nothing to pick it says which of three
  things is true (you set everything aside for today, no work is due
  before a date more than three weeks off, no work is open; exams aside,
  since an exam is never the thing to do), names the one
  course worth a session with the one true thing that makes it that course,
  and always has a **Start** for that course at the length it would give it,
  beside **Bring it back** or **Add a task** (see What Up next picks).

**Setup** (`/onboarding`) follows the same idea. It is four steps: a welcome
that says the order and how long it takes, the courses (searched in the catalog, section picked, weekly goal
set at two hours a credit, a typed name for anything not listed), the term
(the one under way, or the next to start, is already chosen; terms and their
dates come from `lib/terms.ts`, never one that is over), and **what's due**: the two ways to
get deadlines in, since everything Today draws runs off them. It asks for no
photo and not for the name signup already took; the daily goal keeps its
default and lives in Settings. Adding a new term's courses
(`?newSemester=1`) is the courses step and the deadlines step.

- **Choosing a section adds the course.** There is no second press to find,
  and Continue takes a course that was found but not yet added. Text left in
  the field that is not a course is asked about, never guessed at or dropped.
- **The step is in the URL** (`?step=`), so the browser's Back goes back one
  step, and what has been picked is kept on the device
  (`lib/setup-draft.ts`) until it is written, so a refresh loses nothing.
- **The last step, "Now, what's due", shows before it asks.**
  `components/claude/OutlinePicture.tsx` draws one message going in and the
  list filling up, with the reader's own first course code, its colour, and
  dates in their own semester, captioned as an example. Under it is one filled
  button, **Let Claude fill it in**, with one line of Roman Urdu (`ur-Latn`)
  saying the same thing, then what Claude costs: an AI app like ChatGPT, a free
  account, a phone number for new people, and the set-up time. **Type them in
  myself** is outlined below it and says what goes missing: quizzes made for
  you need Claude. The set-up time is always `SETUP_TIME` in
  `lib/claude-page.ts`, never a second number.

**Waiting for the confirmation mail** (`/auth/check-email`) names the address,
says who the mail may say it is from, sends it again, and lets someone who
opened it on their phone sign in here. A link opened on another device has
still confirmed the address, so `/auth?confirmed=1` says so; it never calls
that link expired.

### The document shell
Every document (the guide, `/claude`, `/docs`, `/privacy`, `/terms`) sits in
one shell, `LegalPage`, drawn the way the app is on a laptop:

- **The rail** (`components/docs/DocRail.tsx`) sits on the desk
  (`--desk`), like the app's rail: the Akada mark, **Reading** (the five
  documents in `DOC_PAGES`, the open one on a `bg-tint` wash), the open
  page's sections under it (read off the sheet, any `section[id]` with an
  h2, so a page never restates its headings; the one being read follows the
  scroll), and at the foot Create account and Open Akada. Laptop only (`lg`).
- **The sheet**: the page itself, `ruled-paper` with the margin rule, lying
  over the desk with the curved left edge and `--sheet-shadow`, exactly like
  `.page-sheet` in the app. On a phone there is no desk: a bar with the mark
  and Open Akada, then the page.
- **Type**: a 60px serif title (`Updated …` eyebrow above it on the legal
  pages), a 21px standfirst, section headings at 32px on a `line-strong`
  rule, prose at 17px/1.7 (`.legal-prose`). Steps a reader follows in order
  are `<ol class="doc-steps">`, numbered in mono in the margin.
- **No margin notes.** `Section` used to take a few words in the hand face;
  they repeated the heading beside them and were hard to read, so they went.
- **The pager** at the foot: previous and next in the reading order.
- A document's own "On this page" list (the guide and `/docs` have one)
  hides at `lg`, where the rail already lists the sections.

The words are short and plain, for a reader whose second language is English:
"session" and "semester", never "sitting" and "term", and the labels exactly
as the screens print them (Got it, Roughly, Blank).

### The guide
`/guide` is the one place the app is allowed to explain itself at length,
which is why a screen explains a thing only once (see Explained once): the screens
stay quiet and the guide does the talking. It is public, set in the same
document shell as the privacy page and the terms (`LegalPage`, above, with a
standfirst instead of an "Updated" date), and written for someone who has
never used a planner. It opens on **Your first week**, the three things to do
first (add deadlines, start the timer, answer Recall),
because that is the question a new reader actually arrives with; the
screens come after. Every sentence in it has to stay true of the app, so a
screen that changes changes its sentence here too. Bold words in it are the labels on the screen, so a
reader can go and find them.

It is reached from the landing page (the header from `sm`, "Read how it all
works" and the footer), from the onboarding welcome
and from Settings. Today used to carry a "New here? How Akada works" line
too; nobody leaves the app to read a guide on day one, and the empty states
do that job in place, so it went.

**Akada in Claude** (`/claude`) is the guide's sibling for the connector,
in the same shell and public for the same reason: it is the page to send a
friend. It shows the exchange (`ChatSketch`: one message, Claude's answer, then a
photograph of Coming with the deadlines in it) labelled as an example, the setup steps, things
to say with a copy beside each, and what happens to data, in claims the code
backs. It never says "MCP", says "connector" only where Claude's own screens
do, and names the free plan only to say it is enough.

**Letting Claude in is written for someone who has never heard "connector"**
and is about to meet a warning. Its words are drawn once, by `ConnectBrief` in
`components/claude/ConnectSteps.tsx`, used by the sheet, `/claude` and `/docs`.
In this order, all of it before the button: the key sentence ("Claude can open
your Akada. Akada can't open your Claude."), the warning Claude will show and
the name and address to check, signing in to Claude or making a free account,
then the buttons to press there. Three facts (what Claude can do, what stays
private, how to undo it) are folded under those; the permission page says them again. The button says
**Open Claude** and lands on Claude's own form with Akada filled in. What to do
when it goes wrong, with the name and address as `CopyField`s, is `ConnectHelp`,
closed until asked for. Only button names that can be supported are written:
they are `CONNECT_PRESSES` in `lib/claude-page.ts`. When Akada is listed in
Claude's directory, `DIRECTORY_SLUG` there is the one thing to set: the button
goes to the listing, the warning goes, and the presses change.

`/docs` stays the reference for every tool, and
`/privacy#assistants` the policy; both belong to the connector's own work and
are linked, never restated. Everything in the app that hands work to Claude
goes through **one sheet** (`components/claude/ClaudeSheet.tsx`, opened with
`useClaudeSheet().ask`, mounted once in the root layout): "Get them in with
Claude" on Today, "Let Claude fill it in" in setup, "Ask Claude to read the
outline" on a course, "Let Claude in" in Settings, "ask Claude" on a recall
card and a course's Recall, "Questions before you read" on a task, and "have
Claude write one" and "ask Claude for one" on the Study shelf. The sheet has two
faces and shows one at a time, each with one filled button:

- **Step 1 of 2, only once** ("Let Claude into your Akada"): the brief above,
  with **Open Claude** pinned under it. There is no message and nothing to copy
  here. At 390x844 the whole brief fits above the button; on a smaller phone it
  scrolls and the button stays. Under the button, "It didn't work" opens the
  help and "I've already done this" goes on. Once Claude has been opened the
  filled button is **I allowed it, go to step 2**, because two students came
  back and pressed Open Claude a second time.
- **Step 2 of 2**: the message in a serif block, **Copy it and open Claude**, a
  note to press Allow once, and what to do if Claude does not know Akada, with
  the way back to step 1. An outline adds where to check the dates and accept
  the grading. The status line says copied, never sent. When the tasks arrive
  while the reader is away, the sheet says so instead ("15 things added to
  ECON 100") with **See them**, which goes to the course.

An account that has let Claude in opens on step 2. One that does it while the
sheet is open is moved there when the reader comes back. Which it is comes off
the account (`lib/use-claude-connected.ts`, written by the permission page) and
means "was let in on that date", since Claude never says when Akada is removed.
Settings says so in those words, beside an **Open Claude** button.

**What Claude deleted can be restored for 30 days** (Settings › Claude,
"Deleted by Claude", `components/settings/DeletedByClaude.tsx`). It is a second
panel under "Akada in Claude" and it is only there when something is in it. Each
row has the name, then what it was, the course and the day it went, and
**Restore**. Five rows show; "Show all" opens the rest. What you delete yourself
is not in it: that has its own Undo or its own question first.

**A copied message is read by the student first**, so an outline message has no
id and no tool name in it; Claude finds the course by its code. There is one
(`outlinePrompt` in `lib/claude-asks.ts`), asking for the deadlines and the
grading together, wherever an outline is involved. The others live beside what
they are for (`lib/recall/prompt.ts`, `lib/notes/prompt.ts`).

**The permission page** (`app/api/mcp/authorize`) is Akada's own, reached from
Claude: what Claude will be able to do, what Akada will not see, how to take it
back, and what to do after allowing it, then the password. It fits a 390x844
phone with its button showing. The password is not focused on arrival, so the
page is read from the top. It is served as plain HTML, so it has the cream
paper only.

**The landing page** (`app/page.tsx`) is written for a first-year at any
university, arriving from a group chat link on a phone. One phone screen has
to say what Akada does, that Claude adds the deadlines, that it is free, and
that their university works too. Then it goes in one order:

- **The hero**: the outcome as the heading, one paragraph, **Create account**,
  the line about universities, "Free. No card needed.", and the timer. On a
  laptop the timer stands beside the words.
- **Claude reads your outline and adds the deadlines**: what to send, the
  connector in one key sentence (the same one the connect sheet says), and the
  exchange (`ChatSketch`, shared with `/claude`).
- **Akada tells you what to study next**: Today with Up next on it.
- **What else it does**: three ruled rows of words. A new feature does not
  earn a row by existing; the guide lists the rest.
- **Create account** again. It is the page's one filled button, said twice.
  Sign in is outlined at the top right on every width.

**The pictures are the app, photographed.** `scripts/landing-shots.mjs` opens
the real screens for a made-up student at a fixed time, on the night paper,
and writes `public/landing/*.webp`: the timer in the deep, Today and Coming.
They are shown by `components/public/AppShot.tsx` with a width, a height and an
alt, and only the first loads before it is scrolled to. The page never imports
`lib/ocean`: the sea is a still. **When Today, Coming or the timer changes how
it looks, run the script again and commit the pictures.** The drawings and
older screenshots these replaced went stale because nothing redrew them.

It sits on the reader's own paper with the notebook's margin rule
(`.margin-rule`) down the left. No ruled lines, taped or tilted sheets, hand
notes or numbered steps: together they were most of the page and said nothing
the words did not. Highlighter (`.hl`) goes under "on one page" once. Small
type is the sans, sections are `py-14` on a phone and `py-20` above, and a
focused link has a 2px ink outline.

It makes no claim it cannot back: no student counts, no reviews, and no
"works offline", which it once said with no service worker behind it.

### The connector docs
`/docs`, "What Claude can do in Akada", is the guide's sibling for the Claude
connector, in the same `LegalPage` shell with a standfirst: how to connect, what connecting allows,
and every tool. It is public, since the directory listing links to it. Each
tool is a row of its name, set like the guide's server URL (sans `code` on
`bg-tint`, never mono, since a tool name is a word and not a figure), and an
`.eyebrow` saying **Reads**, **Changes** or **Deletes**, which is the tool's
MCP annotation in words. Deletes is tinted `prioritySoft` rather than red.
The list lives in `app/docs/tools.ts`, and `app/api/mcp/scopes.test.ts`
fails when it drifts from the tools the server registers.

### Buttons
Two shapes, not four:
- **Page CTA**, full width, `min-h-[56px]`, `rounded-2xl`, `text-[15px]`.
- **Sheet action pair**, `flex-1`, `py-3.5`, `rounded-[10px]`, `text-sm`,
  matching the radius of the fields above it in the same sheet.

Desktop adds a third, which is the same idea at pointer scale: a **header
action** at `h-10`/`h-11`, `rounded-[10px]`, `text-[13px]`, bordered in
`line-strong` or filled for the one primary action on the screen.

Up next's **Start {n} min** is both, by width. On a phone it is the Page CTA,
full width at 56px, with Done and Not now under it as the sheet action pair
and Another length centred under those, so at 320px nothing is squeezed onto
one line. From `md` it is the filled header action, `h-11`, radius 10, 13px,
with Done and Not now beside it as outlined header actions at the same
height. It is the one solid fill on Today; Up next's Or rows start with an
outlined round mark and never a filled one.

Solid `bg-primary` fill belongs to the one primary action on a screen. A
*selection* is never a solid fill: it is a `bg-tint` wash with an ink border
or an accent tick (see `SectionPicker`).

### Density
`Cozy` / `Comfy` / `Compact` in Look & feel set `--density-gutter`,
`--density-gap` and `--density-section` on `:root`. Anything that wants to
breathe with the reader's choice should use those rather than a fixed px
value. `Comfy` is the shipped middle at a 22px gutter.

## 🖼️ Textures & Custom UI Elements
- **Radial Mesh Gradients**: The global background (`globals.css`) incorporates very subtle radial gradients `rgba(180, 170, 140, 0.10)`. This uneven lighting effect breathes life into the background, making the "paper" feel slightly textured and organic rather than a flat digital canvas.
- **Notebook Range Sliders**: The native `<input type="range">` elements are deeply customized to resemble tactile physical knobs sitting on top of notebook lines.
- **Clean App Chrome**: Scrollbars are entirely hidden across the application, achieving a seamless, native-app feel that doesn't distract the user.

## 📜 Scrolling
Scrolling is the page moving under a hand, so it is kept quiet and physical:
- **The browser scrolls.** Wheel, trackpad and touch are the platform's own, with no glide or bounce added on top. On touch, `html` sets `overscroll-behavior-y: contain`, not `none`, which stops pull-to-refresh but keeps the platform's rubber band.
- **Nothing repaints under a scroll.** The paper glow is a fixed `body::before` layer, not `background-attachment: fixed` on body, which forced a full-viewport repaint every frame. The doodle canvas is `display: none` until there is ink on it, so its blend mode is not composited over the page while it scrolls.
- **Sections are already there.** Nothing below the fold waits for the scroll to appear.
- **body clips, it does not scroll.** `overflow-x: clip` where supported, not `hidden`, so body is not a scroll container.
- **Jumps glide.** `scroll-behavior: smooth` on `html`, with `data-scroll-behavior="smooth"` on the root so Next drops it during route changes and a new page still opens at its top. Code that scrolls per frame (the drag autoscroll in `ReorderList`) asks for `instant`.
- **Nothing lands under the chrome.** `scroll-padding` keeps a jump or a Tab stop clear of the notch and, on phone, of the bottom bar.
- **Every inner scroller stops at its own end.** Sheets, dropdown lists, the contents column and every `.app-scroll` strip use `overscroll-behavior: contain`, so a flick inside one never drags the page behind it and a sideways strip never turns into a trackpad swipe back.

## 🎬 Micro-Animations
Movement in the app is soft and deliberate:
- **`slide-up`**: A smooth `0.26s` entrance using a custom cubic-bezier curve (`0.2, 0.7, 0.2, 1`), ensuring panels and modals float in weightlessly.
- **`fade-in`**: Subtle opacity transitions for dynamic content.
- **`tick`**: A slow, `2.4s` pulsing animation used during active study timers to indicate progression without frantic or stressful ticking.
- **`settle`**: `0.34s` on the same curve, a 4px rise and fade. Whatever swaps in place on the timer screen (focus controls for break controls, the clock face going from block to rest, the "· paused" note) settles in with it rather than cutting.
- **Pause** is the timer screen going quiet, not a switch: the clock lets its ink down to half over `480ms` and then breathes, slowly dimming and coming back on a `4.2s` cycle (`.held-breath`, dim to dimmer, never bright), the fan loses colour over `700ms` and closes its branches in like a flower at dusk, and the pause button crosses its glyph and word over (both are always rendered, stacked, so the button never changes width). Resume runs the same way back, the fan opening out with a small overshoot.
- **Presses** on the timer's buttons give a `0.97` scale on `:active`. Small enough to feel, never enough to read as a bounce.
- **Up next changing.** What is up when Today opens is just there. The body is keyed on the candidate, so whenever it changes (Done, Not now, an Or row put up next, or the record moving) the new one settles in and its course rule draws left to right (`.rule-draw`, `0.5s`). Done, Not now and a tapped Or row first let the old one go with `.lift-away`, a `0.22s` fade and 6px lift, so the next comes up into a space instead of replacing it in the same frame. Each Or row settles in as it arrives, and so do the "set aside today" note, the timer line and the Session figure when its minutes change. The minute moves nothing else, and none of it has keyframes of its own.
- **Up next is live.** While a timer runs on the pick, **Session** becomes **On the clock**: a dot in the course colour pulsing on `tick` beside the figure, which counts up with the sitting, and Not now steps aside. While any timer runs, Start is **Back to the timer**.
- **Every screen arrives.** `PageShell` sets `.page-in` on the content column: a `0.16s` fade with no movement. The rail, the bar and the dock hold still around it.
- **Sheets leave the way they came.** Every bottom sheet used to slide up and then vanish in a frame. `useLeaving` (and `<Leaving>` for a sheet written inline as `{value && ...}`) holds the last value on screen for `220ms` while `.sheet-leaving` fades the scrim and drops the panel 32px. The panel must be the wrapper's last child. A value that comes back mid-exit cancels it.
- **A tick is written in.** Ticking a task on a row fills the box with a small press (`.check-press`) and writes the `HandCheck` in a beat later (`drawn`, `.check-draw`), and the row fades to its done opacity over `300ms`. The toggle itself lands `420ms` after the tap, because Today's lists drop finished work and took the row away in the same frame it was ticked, so the check was never seen. Leaving the screen in that moment still saves it. A task that loads already done is drawn done, with no animation.
- **Hour strokes.** `HourStrokes` is drawn full at once, and a part hour rises in place while the clock runs (`.stroke-fill`).
- **The tab mark draws.** The rule under the current tab in `BottomNav` is drawn out from the middle as the screen changes (`.nav-mark`), and a tab gives a `0.94` press.
- **Finish** holds the last frame of the sitting still behind the log sheet as it rises. Stopping empties the timer, and a block screen with no target left used to flip to open mode's night paper at 00:00 under the sheet.
