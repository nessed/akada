'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import PageShell from '@/components/PageShell';
import { useNotice } from '@/components/Notice';
import SwipeRow from '@/components/SwipeRow';
import PageLoading from '@/components/PageLoading';
import SavePicture from '@/components/SavePicture';
import GradeWeighting from '@/components/term/GradeWeighting';
import CourseHours from '@/components/stats/CourseHours';
import ThisWeek from '@/components/stats/ThisWeek';
import WeekRhythm from '@/components/stats/WeekRhythm';
import WeekTable from '@/components/stats/WeekTable';
import type { Course, Session } from '@/lib/data';
import {
  formatHM,
  formatRelativeDate,
  isoDate,
  resolveTint,
  seasonLabel,
  totalSeconds,
} from '@/lib/utils';
import { usePreferences } from '@/lib/preferences';
import { useTerm } from '@/lib/use-term';
import { clampSessionSeconds, isLoggableDuration, scoreFace } from '@/lib/session-safety';
import {
  daysIn,
  readPace,
  readRhythm,
  readSpan,
  readStandings,
  readTermWeeks,
  RHYTHM_MIN_SESSIONS,
  termStartOf,
  termWindow,
  weekWindows,
} from '@/lib/stats-lens';
import {
  isSignedOut,
  useOnboardingComplete,
  useCourses,
  useSessions,
  useTasks,
  addSessionOptimistic,
  deleteSessionOptimistic,
} from '@/lib/data-hooks';

/** Sessions listed before the earlier ones are asked for, and how many more each time. */
const SESSIONS_SHOWN = 12;
const SESSIONS_MORE = 30;

/**
 * Stats, in five panels: this week beside last week, the hours on each
 * course with the semester week by week, when the reader studies, the
 * grades, and the list of sessions.
 *
 * A panel with nothing to say is not drawn. After one short session the page
 * is the week, the course and the session, and the rest arrives as there is
 * something to put in it.
 */
export default function StatsPage() {
  const { notify } = useNotice();
  const router = useRouter();
  const { onboarded, isLoading: onboardingLoading, error: onboardingError } =
    useOnboardingComplete();
  const { courses, isLoading: coursesLoading } = useCourses();
  const { sessions: rawSessions, isLoading: sessionsLoading } = useSessions();
  const { tasks, isLoading: tasksLoading } = useTasks();
  const { semester, progress } = useTerm();

  const sessions = useMemo(
    () => rawSessions.filter((s) => isLoggableDuration(s.durationSeconds)),
    [rawSessions],
  );

  // One course or all of them, read through every panel. Only offered once
  // two courses have time on them, and only for those.
  const [chosen, setChosen] = useState<string>('all');
  const studied = useMemo(
    () => courses.filter((c) => sessions.some((s) => s.courseId === c.id)),
    [courses, sessions],
  );
  const filter = studied.length > 1 && studied.some((c) => c.id === chosen) ? chosen : 'all';
  const [span, setSpan] = useState<'week' | 'term'>('week');
  const [listed, setListed] = useState(SESSIONS_SHOWN);
  const [prefs] = usePreferences();
  const [deletedSession, setDeletedSession] = useState<Session | null>(null);
  /* A past sitting's picture, painted again from its record. Only for a
     sitting that kept its stretches and was ended by the reader: the same
     rule as the recap. */
  const [pictureOf, setPictureOf] = useState<{ session: Session; color: string } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isSignedOut(onboardingError)) {
      router.replace('/auth');
      return;
    }
    if (!onboardingLoading && onboarded === false) {
      router.replace('/onboarding');
    }
  }, [onboarded, onboardingLoading, onboardingError, router]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const loading =
    onboardingLoading || onboarded === false || coursesLoading || sessionsLoading || tasksLoading;

  const lensSessions = useMemo(
    () => (filter === 'all' ? sessions : sessions.filter((s) => s.courseId === filter)),
    [sessions, filter],
  );
  const lensTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((t) => t.courseId === filter)),
    [tasks, filter],
  );
  const lensCourses = useMemo(
    () => (filter === 'all' ? courses : courses.filter((c) => c.id === filter)),
    [courses, filter],
  );

  /** The sessions under the day they were studied, whole days only, newest first. */
  const days = useMemo(() => {
    const byDay = new Map<string, Session[]>();
    for (const session of lensSessions) {
      const day = byDay.get(session.date);
      if (day) day.push(session);
      else byDay.set(session.date, [session]);
    }
    const shown: { date: string; sessions: Session[]; seconds: number }[] = [];
    let printed = 0;
    for (const [date, rows] of [...byDay].sort((a, b) => b[0].localeCompare(a[0]))) {
      if (printed >= listed) break;
      shown.push({
        date,
        sessions: rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        seconds: totalSeconds(rows),
      });
      printed += rows.length;
    }
    return { shown, more: lensSessions.length - printed };
  }, [lensSessions, listed]);

  async function deleteSession(id: string) {
    const session = rawSessions.find((s) => s.id === id) ?? null;
    try {
      await deleteSessionOptimistic(id);
      if (session) {
        if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
        setDeletedSession(session);
        undoTimerRef.current = window.setTimeout(() => {
          setDeletedSession(null);
          undoTimerRef.current = null;
        }, 7000);
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
      notify('That session is still here. It did not delete.');
    }
  }

  async function undoDeleteSession() {
    if (!deletedSession) return;
    const session = deletedSession;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setDeletedSession(null);
    try {
      // The whole sitting, not most of it. This used to send five fields and
      // drop the two that describe how the sitting actually went, so an
      // undone delete quietly returned a session with no rest and no shape —
      // and those are exactly the two the connector reads for its focus
      // pattern. The row is written the same way PendingSessionLogSheet
      // writes a new one.
      await addSessionOptimistic({
        courseId: session.courseId,
        taskId: session.taskId,
        date: session.date,
        durationSeconds: session.durationSeconds,
        note: session.note,
        breakSeconds: session.breakSeconds,
        segments: session.segments,
        score: session.score,
        scoreOutOf: session.scoreOutOf,
        recovery: session.recovery,
      });
    } catch (error) {
      console.error('Failed to restore session:', error);
      notify('That session did not come back.');
    }
  }

  const accent = courses.find((c) => c.id === filter)?.color ?? 'var(--primary)';
  const totalSec = totalSeconds(sessions);

  const today = isoDate();
  const termStart = useMemo(
    () => termStartOf(sessions, semester?.startDate),
    [sessions, semester?.startDate],
  );
  const pace = useMemo(() => readPace(lensSessions, today), [lensSessions, today]);
  const week = useMemo(() => {
    const { now, before } = weekWindows(today);
    return { now: readSpan(lensSessions, lensTasks, now), before: readSpan(lensSessions, lensTasks, before) };
  }, [lensSessions, lensTasks, today]);
  const weeks = useMemo(
    () => readTermWeeks(lensSessions, lensTasks, termStart, semester?.endDate ?? null, today),
    [lensSessions, lensTasks, termStart, semester?.endDate, today],
  );
  // One week in, this week and the semester are the same hours.
  const severalWeeks = weeks.length > 1;
  const wholeTerm = severalWeeks && span === 'term';
  const stretch = useMemo(
    () => (wholeTerm ? termWindow(termStart, today) : weekWindows(today).now),
    [wholeTerm, termStart, today],
  );
  const standings = useMemo(
    () => readStandings(lensCourses, sessions, stretch),
    [lensCourses, sessions, stretch],
  );
  const rhythm = useMemo(
    () => readRhythm(lensSessions, termWindow(termStart, today), prefs.dayEndingHour),
    [lensSessions, termStart, today, prefs.dayEndingHour],
  );
  const showRhythm = rhythm.placed >= RHYTHM_MIN_SESSIONS;
  const showGrades = lensCourses.some((c) => (c.assessments?.length ?? 0) > 0);

  if (loading) {
    return (
      <PageShell>
        <PageLoading compact label="Loading" className="mb-6">
          {/* The shape of the page being set, not a grid of grey boxes. */}
          <div className="opacity-30" aria-hidden>
            <div className="mb-3 h-2 w-24 rounded-full bg-line" />
            <div className="mb-2 h-7 w-[62%] rounded-full bg-line" />
            <div className="mb-8 h-7 w-[40%] rounded-full bg-line" />
            <div
              className="deckle mb-[var(--density-gap)] h-[188px] border border-line bg-paper"
            />
            <div className="deckle h-[148px] border border-line bg-paper" />
          </div>
        </PageLoading>
      </PageShell>
    );
  }

  return (
    <PageShell wide>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-[32px] font-medium leading-[1.05] tracking-[-0.025em] md:text-[36px]">
            Stats
          </h1>
          <p className="m-0 mt-2 text-[13.5px] text-muted">
            {semester?.label ?? seasonLabel()}
            {progress && ` · Week ${progress.week} of ${progress.weeks}`}
          </p>
        </div>

        {sessions.length > 0 && (
          <div className="shrink-0 md:text-right">
            <span className="font-mono text-[44px] font-semibold leading-[0.9] tracking-[-0.04em] tabular-nums text-ink md:text-[56px]">
              {totalSec < 3600 ? formatHM(totalSec) : <TermHours hours={totalSec / 3600} />}
            </span>
            <p className="m-0 mt-1 text-[12px] text-muted">{totalSec < 3600 ? 'studied' : 'hours studied'}</p>
          </div>
        )}
      </header>

      {sessions.length === 0 ? (
        <p className="m-0 py-12 text-center text-[15px] text-ink-soft">
          Your study hours will show here after your first session.
        </p>
      ) : (
        <div className="flex flex-col gap-[var(--density-gap)]">
          {studied.length > 1 && (
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[13px] text-muted">Show</span>
              <Choice active={filter === 'all'} onClick={() => setChosen('all')} label="All courses" />
              {studied.map((c) => (
                <Choice
                  key={c.id}
                  active={filter === c.id}
                  onClick={() => setChosen(c.id)}
                  label={c.code}
                  tint={resolveTint(c.color, c.tint)}
                />
              ))}
            </div>
          )}

          <Panel title={pace.lastWeek[6] > 0 ? 'This week and last week' : 'This week'}>
            <ThisWeek pace={pace} now={week.now} before={week.before} accent={accent} />
          </Panel>

          <Panel
            title="Hours by course"
            aside={
              severalWeeks && (
                <div className="flex gap-x-3" role="group" aria-label="Stretch of time">
                  <Choice active={!wholeTerm} onClick={() => setSpan('week')} label="This week" />
                  <Choice active={wholeTerm} onClick={() => setSpan('term')} label="Semester" />
                </div>
              )
            }
          >
            <CourseHours
              standings={standings}
              goalWeeks={wholeTerm ? daysIn(stretch) / 7 : 1}
              name={wholeTerm ? 'this semester' : 'this week'}
            />
            {severalWeeks && (
              <div className="mt-4 border-t border-line pt-5">
                <WeekTable key={filter} weeks={weeks} courses={courses} />
              </div>
            )}
          </Panel>

          {(showRhythm || showGrades) && (
            <div
              className={`grid grid-cols-[minmax(0,1fr)] items-start gap-[var(--density-gap)] ${
                showRhythm && showGrades ? 'lg:grid-cols-2' : ''
              }`}
            >
              {showRhythm && (
                <Panel title="When you study">
                  <div className="max-w-[640px]">
                    <WeekRhythm rhythm={rhythm} accent={accent} />
                  </div>
                </Panel>
              )}
              {showGrades && (
                <Panel title="Grades">
                  <GradeWeighting courses={lensCourses} tasks={lensTasks} today={today} />
                </Panel>
              )}
            </div>
          )}

          <Panel title="Sessions">
            <div>
            {days.shown.map((day) => (
              <div key={day.date} className="pt-[18px] first:pt-1">
                <div className="flex items-baseline gap-3">
                  <h3 className="eyebrow m-0 shrink-0">{formatRelativeDate(day.date)}</h3>
                  <span aria-hidden className="h-px flex-1 bg-line" />
                  {day.sessions.length > 1 && (
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                      {formatHM(day.seconds)}
                    </span>
                  )}
                </div>
                <div className="mt-0.5">
                  {day.sessions.map((session) => {
                    const course = courses.find((c) => c.id === session.courseId);
                    return (
                      <SessionEntry
                        key={session.id}
                        session={session}
                        course={course}
                        onDelete={deleteSession}
                        onPicture={
                          session.segments?.length && !session.recovery
                            ? () => setPictureOf({ session, color: course?.color ?? '#A8B89B' })
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </div>
            ))}
            </div>
            {days.more > 0 && (
              <button
                type="button"
                onClick={() => setListed(listed + SESSIONS_MORE)}
                className="hand-underline mt-3 bg-transparent px-0.5 py-2 text-[13px] text-ink-soft touch:min-h-11"
              >
                Show earlier sessions
              </button>
            )}
          </Panel>
        </div>
      )}

      <SavePicture
        open={pictureOf != null}
        onClose={() => setPictureOf(null)}
        initial="sitting"
        sitting={
          pictureOf
            ? {
                courseId: pictureOf.session.courseId,
                color: pictureOf.color,
                segments: pictureOf.session.segments ?? [],
                tzOffset: new Date().getTimezoneOffset(),
              }
            : null
        }
        night={prefs.darkMode}
        name={`akada-session-${pictureOf?.session.date ?? 'past'}`}
      />

      {deletedSession && (
        <div
          className="fixed inset-x-0 z-50 px-[var(--density-gutter)] md:px-8 animate-fade-in"
          style={{ bottom: 'calc(92px + env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto max-w-2xl md:max-w-3xl">
            <div className="flex items-center gap-3 rounded-[10px] border border-line bg-paper/95 px-3.5 py-3 backdrop-blur">
              <p className="m-0 flex-1 text-[13px] text-ink-soft">
                Session deleted.
              </p>
              <button
                type="button"
                onClick={undoDeleteSession}
                className="hand-underline text-[13px] text-ink"
              >
                Undo
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

/** One of the page's panels: a sheet with its name on it. */
function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="deckle min-w-0 border border-line bg-paper px-[var(--density-gutter)] py-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="m-0 font-serif text-[20px] font-medium">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The masthead figure, held at a tenth. */
function TermHours({ hours }: { hours: number }) {
  const whole = Math.floor(hours);
  return (
    <>
      {whole}
      <span className="text-muted">{`.${Math.floor((hours - whole) * 10)}`}</span>
    </>
  );
}

/** One of a row of plain choices, the one in force under the highlighter. */
function Choice({
  active,
  onClick,
  label,
  tint,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  tint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="shrink-0 bg-transparent py-1 font-serif text-[14px] touch:min-h-11 touch:min-w-11"
    >
      <span
        className={`px-0.5 transition-colors ${active ? 'hl-swipe text-ink' : 'text-muted hover:text-ink-soft'}`}
        style={active ? ({ '--hl': tint || 'var(--highlight-yellow)' } as React.CSSProperties) : undefined}
      >
        {label}
      </span>
    </button>
  );
}

function SessionEntry({
  session,
  course,
  onDelete,
  onPicture,
}: {
  session: Session;
  course?: Course;
  onDelete: (id: string) => void;
  /** Paint this sitting as a picture, when it can be. */
  onPicture?: () => void;
}) {
  return (
    <SwipeRow
      className="border-b border-dashed border-line last:border-0"
      onDelete={() => onDelete(session.id)}
      surfaceClassName="flex items-start gap-3 bg-paper py-3"
    >
      <>
        {/* The course's spine, as the rail draws it. */}
        <span
          aria-hidden
          className="mt-[2px] block h-[13px] w-[3px] shrink-0 rounded-[1px]"
          style={{ background: course?.color ?? 'var(--muted-soft)' }}
        />
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-2 md:grid-cols-[minmax(0,1fr)_auto_auto]">
          <p className="eyebrow m-0 !text-ink-soft">
            {course?.code || 'Session'}
          </p>
          {/* Figures first, then the name and the note, then the two small
              buttons: on a phone the figures share the code's line, so the
              words keep the row's width. */}
          <div className="flex shrink-0 items-center justify-end gap-1.5 md:row-span-2 md:h-7 md:self-start">
            {/* A practice paper's score, when the sitting had one: quieter
                than the hours, since the hours are what this list is. */}
            {session.score != null && session.scoreOutOf != null && (
              <span
                className="mr-1 font-mono text-[12px] text-muted tabular-nums"
                aria-label={`scored ${session.score} out of ${session.scoreOutOf}`}
              >
                {scoreFace(session.score, session.scoreOutOf)}
              </span>
            )}
            <span className="font-mono text-[13px] font-semibold text-ink tabular-nums">
              {formatHM(clampSessionSeconds(session.durationSeconds))}
            </span>
          </div>
          <div className="min-w-0 md:col-start-1">
            <p className="mt-0.5 mb-0 font-serif text-[15px] font-medium text-ink">
              {course?.name || 'Study session'}
            </p>
            {session.note && (
              <p className="mt-1 mb-0 text-[12px] leading-[1.45] text-ink-soft">
                {session.note}
              </p>
            )}
          </div>
          <div className="-my-2 flex shrink-0 items-start justify-end md:my-0 md:col-start-3 md:row-start-1 md:row-span-2 md:gap-1.5 md:self-start">
            {onPicture && (
              <button
                type="button"
                onClick={onPicture}
                aria-label="Save the picture of this session"
                title="Keep the picture"
                className="flex h-7 w-7 touch:h-11 touch:w-11 items-center justify-center rounded-full text-muted opacity-70 transition-opacity hover:text-ink-soft hover:opacity-100"
              >
                <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="3.5" width="16" height="17" rx="2" />
                  <path d="M4 15.5l4.5-4 3.5 3 3-2.5 5 4.5" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(session.id)}
              aria-label="Delete session"
              className="flex h-7 w-7 touch:h-11 touch:w-11 items-center justify-center rounded-full text-muted opacity-70 transition-opacity hover:text-priority"
            >
              <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 7h12M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </>
    </SwipeRow>
  );
}
