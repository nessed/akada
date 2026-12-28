/** Every number the reading of a student's habits turns on, in one file. */

/* ── What the term teaches ─────────────────────────────────────────────── */

/**
 * How much evidence a habit needs before it is stated. Every figure in
 * ./habits.ts is a median over the reader's own sittings, and a median of
 * three is a coincidence with a number on it. Below these,
 * nothing is said about the habit at all.
 */
export const HABIT_MIN_SITTINGS = 5;
export const HABIT_MIN_BLOCKS = 4;

/**
 * Where the reader's evening usually ends: the hour by which this share of
 * their placed focus, counted from the start of their day, is done. Nine
 * tenths rather than all of it, because the one night that ran to 2am is the
 * exception a usual stop is meant to leave out, and rather than half, because
 * the middle of the evening is not where it ends. Up next sizes a session to
 * fit before it (lib/up-next-session.ts), and only ever sizes: it never
 * decides what comes up.
 */
export const USUAL_STOP_SHARE = 0.9;
