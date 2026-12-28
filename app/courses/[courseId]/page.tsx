'use client';

import { useEffect, useMemo, useState } from 'react';
import { gradeStanding, isOverdue, isPastExam } from '@/lib/derive';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import PageShell from '@/components/PageShell';
import BackButton from '@/components/BackButton';
import CoursePagePanel from '@/components/progression/CoursePagePanel';
import CourseRecallPanel from '@/components/recall/CourseRecallPanel';
import { useRecall } from '@/lib/recall/use-recall';
import Marginalia from '@/components/progression/Marginalia';
import { useProgression } from '@/lib/progression/use-progression';
import ConfirmSheet from '@/components/ConfirmSheet';
import FirstNote from '@/components/FirstNote';
import DatePicker from '@/components/DatePicker';
import DueDateBadge from '@/components/DueDateBadge';
import PageLoading from '@/components/PageLoading';
import TaskRow, { useTaskRowTimer } from '@/components/TaskRow';
import ReorderList from '@/components/ReorderList';
import HourStrokes from '@/components/HourStrokes';
import StartTimerPopover, { type StartTarget } from '@/components/StartTimerPopover';
import Stamp from '@/components/notebook/Stamp';
import { useNotice } from '@/components/Notice';
import { deletedUndo, finishedUndo, skippedUndo, useUndo } from '@/components/Undo';
import CourseSessionLog from '@/components/course/CourseSessionLog';
import LogTimeSheet from '@/components/LogTimeSheet';
import CourseGoal from '@/components/course/CourseGoal';
import GradeStanding from '@/components/course/GradeStanding';
import PracticeScores from '@/components/course/PracticeScores';
import WeakPointsPanel from '@/components/course/WeakPointsPanel';
import { useArchivedCourse } from '@/components/course/useArchivedCourse';
import type { Course, Session, Task } from '@/lib/data';
import { compareTaskOrder } from '@/lib/data/task-order';
import { cleanTaskTitle } from '@/lib/planner-safety';
import { isLoggableDuration } from '@/lib/session-safety';
import { useTimerState } from '@/lib/timer-context';
import {
  formatHM,
  hourCount,
  isoDate,
  resolveTint,
  sessionsThisWeek,
  totalSeconds,
} from '@/lib/utils';
import {
  isSignedOut,
  useOnboardingComplete,
  useCourses,
  useSessions,
  useTasks,
  addTaskOptimistic,
  toggleTaskOptimistic,
  skipTaskOptimistic,
  deleteTaskOptimistic,
  updateTaskOptimistic,
  reorderTasksOptimistic,
  updateCourseOptimistic,
} from '@/lib/data-hooks';

/**
 * One course, on its own page.
 *
 * A course card used to open the task list filtered to that course, which
 * answered one question out of the several a student actually has about a
 * course. This page is the whole answer: who teaches it and when it meets,
 * how the week is going against the goal set for it, what is still written
 * down, what has been studied, and the one button that starts the next
 * session.
 *
 * It deliberately does not become a second Tasks screen. The task list here
 * is this course's list and nothing else, with no filters and no sort toggle:
 * it reads in the order the student dragged it into (what matters, until they
 * do), each open task numbered in the margin, and the number is the handle. The cross-course list, with its filters, its editing and its reading
 * view, is still Tasks, and there is a link through to it at the foot of the
 * section.
 */
export default function CoursePage() {
  const params = useParams<{ courseId: string }>();
  const courseId = typeof params?.courseId === 'string' ? params.courseId : '';
  const router = useRouter();
  const { notify } = useNotice();
  const { offer } = useUndo();
  const { active, start } = useTimerState();

  const { onboarded, isLoading: onboardingLoading, error: onboardingError } =
    useOnboardingComplete();
  const { courses, isLoading: coursesLoading } = useCourses();
  const { sessions: rawSessions, isLoading: sessionsLoading } = useSessions();
  const { tasks, isLoading: tasksLoading } = useTasks();

  const [draftTitle, setDraftTitle] = useState('');
  const [draftDue, setDraftDue] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [startTarget, setStartTarget] = useState<StartTarget | null>(null);
  const [loggingTime, setLoggingTime] = useState(false);

  useEffect(() => {
    if (isSignedOut(onboardingError)) {
      router.replace('/auth');
      return;
    }
    if (!onboardingLoading && onboarded === false) {
      router.replace('/onboarding');
    }
  }, [onboarded, onboardingLoading, onboardingError, router]);

  const loading =
    onboardingLoading || onboarded === false || coursesLoading || sessionsLoading || tasksLoading;

  const course = courses.find((item) => item.id === courseId);

  // Only once the active semester has been read, and the course was not in it,
  // is it worth looking through the terms that have already finished.
  const { archived, searching } = useArchivedCourse(
    courseId,
    !loading && !course && courseId !== '',
  );

  const { reading: recall, available: recallAvailable } = useRecall();

  const courseSessions = useMemo(() => {
    if (!course) return [];
    return rawSessions.filter(
      (session) => session.courseId === course.id && isLoggableDuration(session.durationSeconds),
    );
  }, [rawSessions, course]);

  const log = useMemo(() => sortNewestFirst(courseSessions), [courseSessions]);

  const courseTasks = useMemo(
    () => tasks.filter((task) => task.courseId === courseId),
    [tasks, courseId],
  );

  const { open, done } = useMemo(() => {
    const mine = courseTasks;
    return {
      open: mine.filter((task) => !task.completed).sort(compareTaskOrder),
      done: mine
        .filter((task) => task.completed)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    };
  }, [courseTasks]);

  // The open list is numbered, and the numbers are what carry a task, as soon
  // as there are two to put in order.
  const numbered = open.length > 1;
  // Placed by hand (or by Claude's reorder_tasks) at least once.
  const arranged = open.some((task) => typeof task.position === 'number');
  // Rows outside the numbered list step in to its lane on a phone, where the
  // numbers cannot hang out in the margin.
  const lane = numbered ? 'pl-[22px] md:pl-0' : '';

  function openRow(task: Task, course: Course) {
    return (
      <TaskRow
        task={task}
        course={course}
        hideCourse
        {...timerRowProps(task)}
        onToggle={toggleTask}
        onStartTimer={(t, el) => setStartTarget({ task: t, course, anchor: el })}
        onOpen={openTask}
        onOpenEnded={openEndTask}
        onSkip={skipTask}
        onDelete={removeTask}
        ground="page"
      />
    );
  }

  async function moveTask(orderedIds: string[]) {
    try {
      await reorderTasksOptimistic(orderedIds);
    } catch (error) {
      console.error('Failed to reorder tasks:', error);
      // A database that has not run the latest schema is by far the likeliest
      // reason, and reorderTasks says exactly that.
      notify(error instanceof Error ? error.message : 'That order was not saved.');
      throw error;
    }
  }

  function goBack() {
    // The course list lives on the dashboard, so that is where "back" means,
    // whatever route happened to link here.
    router.push('/dashboard');
  }

  function beginTimer() {
    if (!course) return;
    start(course.id, null);
    router.push('/timer');
  }

  function handleStartSession() {
    if (!course) return;
    // A timer already running on something else would be discarded, which is
    // the one thing here worth stopping to ask about.
    if (active && (active.courseId !== course.id || active.taskId !== null)) {
      setConfirmSwitch(true);
      return;
    }
    beginTimer();
  }

  async function skipTask(task: Task) {
    try {
      await skipTaskOptimistic(task);
      offer(skippedUndo(task));
    } catch (error) {
      console.error('Failed to skip task:', error);
      notify(error instanceof Error && error.message.startsWith('Skip') ? error.message : 'That task did not skip.');
    }
  }

  async function toggleTask(task: Task) {
    try {
      await toggleTaskOptimistic(task);
      if (!task.completed) offer(finishedUndo(task));
    } catch (error) {
      console.error('Failed to update task:', error);
      notify('That task did not update.');
    }
  }

  const timerRowProps = useTaskRowTimer();

  /**
   * Reading a task, which is where its description and its steps live.
   *
   * The Tasks screen owns that view, so this hands the task over to it rather
   * than keeping a second copy here. Until this existed the title on a course
   * page was a button that did nothing, and a task's steps could only be
   * reached by going to Tasks and finding it again.
   */
  function openTask(task: Task) {
    router.push(`/tasks?task=${encodeURIComponent(task.id)}`);
  }

  /** "Open ended": the task stays on the course, the date comes off. */
  async function openEndTask(task: Task) {
    if (!task.dueDate) return;
    try {
      await updateTaskOptimistic(task.id, { dueDate: null });
    } catch (error) {
      console.error('Failed to clear the due date:', error);
      notify('The date was not removed. Try again.');
    }
  }

  async function removeTask(task: Task) {
    try {
      await deleteTaskOptimistic(task.id);
      offer(deletedUndo([task]));
    } catch (error) {
      console.error('Failed to delete task:', error);
      notify('That task is still here. It did not delete.');
    }
  }

  async function commitDraft() {
    const title = cleanTaskTitle(draftTitle);
    if (!course || !title) {
      setAdding(false);
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await addTaskOptimistic({
        courseId: course.id,
        title,
        dueDate: draftDue || null,
        priority: 'normal',
      });
      setDraftTitle('');
      setDraftDue('');
      setAdding(false);
    } catch (error) {
      console.error('Failed to add task:', error);
      notify('That task was not added.');
    } finally {
      setSaving(false);
    }
  }

  async function saveGoal(hours: number) {
    if (!course) return;
    try {
      await updateCourseOptimistic(course.id, { weeklyGoalHours: hours });
    } catch (error) {
      console.error('Failed to save weekly goal:', error);
      notify('That goal did not save.');
    }
  }

  if (loading || (!course && searching)) {
    return (
      <PageShell>
        <PageLoading compact label="Loading" className="mb-6">
          <div className="opacity-30" aria-hidden>
            <div className="mb-3 h-2 w-16 rounded-full bg-line" />
            <div className="mb-8 h-7 w-[58%] rounded-full bg-line" />
            <div className="deckle mb-[var(--density-gap)] h-[210px] border border-line bg-paper" />
            <div className="deckle h-[140px] border border-line bg-paper" />
          </div>
        </PageLoading>
      </PageShell>
    );
  }

  if (!course && archived) {
    return <ArchivedCourseView onBack={goBack} archived={archived} />;
  }

  if (!course) {
    return (
      <PageShell>
        <BackButton onClick={goBack} label="Courses" />
        <h1 className="mt-2 mb-0 font-serif text-[36px] font-medium leading-[1.05] tracking-[-0.025em]">
          Course not found
        </h1>
        <p className="mt-3 mb-0 max-w-[320px] text-[14px] leading-[1.6] text-ink-soft">
          It may have been deleted.
        </p>
        <Link
          href="/dashboard"
          className="hand-underline mt-7 inline-block font-serif text-[14px] text-ink"
        >
          Back to your courses
        </Link>
      </PageShell>
    );
  }

  const tint = resolveTint(course.color, course.tint);
  const details = catalogDetails(course);
  const today = isoDate();
  const weekSeconds = totalSeconds(sessionsThisWeek(courseSessions));
  const overdueCount = open.filter((t) => isOverdue(t, today)).length;
  // The earliest dated task still open, whatever order the list is in.
  // exam already sat is not next, and neither is something weeks overdue: the
  // Open tasks figure beside it counts those.
  const nextDue = open.filter((t) => !isPastExam(t, today) && !isOverdue(t, today)).reduce<Task | null>(
    (soonest, t) => (t.dueDate && (!soonest?.dueDate || t.dueDate < soonest.dueDate) ? t : soonest),
    null,
  );
  const standing = gradeStanding(course);
  const grade = standing.rows.length > 0 ? standing : null;

  return (
    <PageShell wide>
      <BackButton onClick={goBack} label="Courses" />

      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="m-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="eyebrow flex items-center gap-2 !text-ink-soft">
              <span aria-hidden className="course-rule !w-3.5" style={{ ['--c' as string]: course.color }} />
              {course.code}
            </span>
            {details.length > 0 && (
              <span className="text-[12px] text-muted">
                {details.map((row) => row.value).join(' · ')}
              </span>
            )}
          </p>
          <h1 className="m-0 mt-1.5 font-serif text-[32px] font-medium leading-[1.05] tracking-[-0.025em] md:text-[36px]">
            <span className="hl-swipe" style={{ '--hl': tint } as React.CSSProperties}>
              {course.name}
            </span>
          </h1>
          <Marginalia courseId={course.id} className="mt-2.5" />
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 whitespace-nowrap">
          <button
            type="button"
            onClick={handleStartSession}
            className="flex h-11 items-center justify-center gap-2.5 rounded-[10px] bg-primary px-5 text-[14px] max-md:flex-1 max-md:px-2 font-medium text-primary-contrast transition-opacity hover:opacity-90"
          >
            <svg aria-hidden width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 5l12 7-12 7V5z" />
            </svg>
            Start timer
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setDraftTitle('');
              setDraftDue('');
            }}
            className="h-11 rounded-[10px] border border-line-strong px-3 text-[13px] font-medium text-ink transition-colors hover:bg-bg-tint md:px-4"
          >
            Add task
          </button>
          {/* Time spent without the timer, a chapter on paper, gets in here,
              and counts like any session. */}
          <button
            type="button"
            onClick={() => setLoggingTime(true)}
            className="h-11 rounded-[10px] border border-line-strong px-3 text-[13px] font-medium text-ink transition-colors hover:bg-bg-tint md:px-4"
          >
            Log time
          </button>
        </div>
      </header>

      {/* The four numbers the course is actually judged on, as one strip
          across the top, closed by the pad's double rule. No tiles: a pencil
          rule between the figures on a wide screen, space on a phone. */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-0 md:divide-x md:divide-line md:[&>*]:px-6 md:[&>*:first-child]:pl-0 md:[&>*:last-child]:pr-0">
        <div>
          <p className="eyebrow m-0">This week</p>
          <p className="m-0 mt-2 font-mono text-[20px] font-semibold tabular-nums">
            {formatHM(weekSeconds)}
            <span className="ml-1 text-[12px] font-normal text-muted">
              / {course.weeklyGoalHours}h
            </span>
          </p>
          <HourStrokes
            seconds={weekSeconds}
            goalHours={course.weeklyGoalHours}
            color={course.color}
            height={12}
            width={7}
            max={12}
            className="mt-2.5"
            label={`${formatHM(weekSeconds)} of ${hourCount(course.weeklyGoalHours)} this week`}
          />
        </div>

        <div>
          <p className="eyebrow m-0">Grade</p>
          {grade && grade.percent !== null ? (
            <a href="#marked" className="block text-ink no-underline transition-opacity hover:opacity-80">
              <span className="mt-2 block font-mono text-[20px] font-semibold tabular-nums">
                {grade.percent}%
              </span>
              <span className="mt-2 block text-[12px] text-muted">
                on the {Math.round(grade.marked)}% marked so far
              </span>
            </a>
          ) : (
            <>
              <p className="m-0 mt-2 text-[15px] text-ink-soft">
                {course.grading?.pending ? 'Waiting for you' : grade ? 'Nothing marked yet' : 'Not set up'}
              </p>
              <a href="#marked" className="hand-underline mt-2 inline-block text-[12px] text-ink no-underline">
                {course.grading?.pending ? 'Check it' : grade ? 'Add a mark' : 'Add how it is graded'}
              </a>
            </>
          )}
        </div>

        <div>
          <p className="eyebrow m-0">Open tasks</p>
          <p className="m-0 mt-2 font-mono text-[20px] font-semibold tabular-nums">
            {open.length}
            {overdueCount > 0 && (
              <span className="ml-1.5 font-sans text-[12px] font-normal text-warn">
                {overdueCount} overdue
              </span>
            )}
          </p>
          <p className="m-0 mt-2 text-[12px] text-muted">
            {done.length > 0 ? `${done.length} finished so far` : 'Nothing finished yet'}
          </p>
        </div>

        <div>
          <p className="eyebrow m-0">Next due</p>
          {nextDue ? (
            <>
              <p className="m-0 mt-2">
                <DueDateBadge dueDate={nextDue.dueDate} exam={nextDue.kind === 'exam'} size="md" />
              </p>
              <p className="m-0 mt-1.5 line-clamp-2 text-[12px] leading-[1.4] text-ink">
                {nextDue.title}
              </p>
            </>
          ) : (
            <p className="m-0 mt-2 text-[15px] text-ink-soft">No dates yet</p>
          )}
        </div>
      </div>

      <div aria-hidden className="fold mt-8" />

      <div className="mt-9 grid grid-cols-[minmax(0,1fr)] items-start xl:grid-cols-[minmax(0,1fr)_288px] xl:gap-x-[81px]">
        <div className="flex min-w-0 flex-col divide-y divide-line [&>*]:py-7 [&>*:first-child]:pt-0">
          {/* Tasks. This course's list, and only this course's, so the rows
              drop the course column they would otherwise all repeat. */}
          <section>
            <div className="flex items-baseline justify-between gap-3 pb-2">
              <p className="m-0 flex items-baseline gap-2.5">
                <span className="eyebrow">
                  Tasks
                  <span className="ml-1.5 font-mono tracking-normal text-ink-soft">
                    {open.length}
                  </span>
                </span>
                {/* Which order the numbers are, in the margin: the student's
                    own once anything has been placed, "what matters" until. */}
                {numbered && (
                  <span
                    className="text-[12.5px] text-muted"
                  >
                    {arranged ? 'in your order' : 'what to do first'}
                  </span>
                )}
              </p>
              {done.length > 0 && (
                <button
                  type="button"
                  aria-expanded={showDone}
                  onClick={() => setShowDone((current) => !current)}
                  className="-my-3 -mr-2.5 h-10 rounded-[10px] px-2.5 text-[12px] font-medium text-ink-soft transition-colors hover:bg-bg-tint hover:text-ink"
                >
                  {showDone ? 'Hide finished' : 'Show finished'} {done.length}
                </button>
              )}
            </div>

            {/* Gone for good the moment anything has been placed, read off
                the tasks themselves rather than a dismissed flag. */}
            {numbered && !arranged && (
              <FirstNote className="mb-4 mt-2">
                Drag a number to change the order.
              </FirstNote>
            )}

            {/* The rows are written on the page; their wash reaches a little
                past the column on either side, the way a highlighter does. */}
            <div className="-mx-[15px]">
              {/* Carried from the number in the margin: every other part of a
                  row already does something when pressed. From `md` the
                  numbers hang out in the page margin so the rows keep the
                  column; on a phone there is no margin to spare, so they take
                  a lane and the rows below step in to match. */}
              {numbered ? (
                <div className="md:-ml-[22px]">
                  <ReorderList
                    items={open}
                    getId={(task) => task.id}
                    getLabel={(task) => task.title}
                    label={`${course.code} tasks, in the order you arranged them`}
                    shape="row"
                    carry="grip"
                    numbered
                    className=""
                    onReorder={moveTask}
                    renderItem={(task) => openRow(task, course)}
                  />
                </div>
              ) : (
                open.map((task) => <div key={task.id}>{openRow(task, course)}</div>)
              )}

              {showDone &&
                done.map((task) => (
                  <div key={task.id} className={lane}>
                    <TaskRow
                      task={task}
                      course={course}
                      hideCourse
                      onToggle={toggleTask}
                      onStartTimer={(t, el) => setStartTarget({ task: t, course, anchor: el })}
                      onOpen={openTask}
                      onDelete={removeTask}
                      ground="page"
                    />
                  </div>
                ))}

              {open.length === 0 && !showDone && !adding && (
                <p className="m-0 px-4 py-9 text-center font-serif text-[14px] text-muted">
                  No tasks for this course yet.
                </p>
              )}

              {/* The inline add sits inside the panel, on the line where the
                  next task will appear. */}
              {adding ? (
                <div className="border-t border-line-soft px-[15px] py-2.5">
                  <input
                    autoFocus
                    type="text"
                    value={draftTitle}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    placeholder={`Add a task to ${course.code}`}
                    className="w-full border-0 bg-transparent p-1 font-serif text-sm text-ink outline-none"
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') commitDraft();
                      if (event.key === 'Escape') setAdding(false);
                    }}
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <DatePicker
                      value={draftDue}
                      onChange={setDraftDue}
                      placeholder="Due"
                      compact
                      clearLabel="Open ended"
                      label="due date"
                      className="w-[132px]"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={commitDraft}
                      className="ml-auto h-9 rounded-[10px] bg-primary px-4 text-[13px] font-medium text-primary-contrast disabled:opacity-40"
                    >
                      {saving ? 'Adding' : 'Add'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAdding(true);
                    setDraftTitle('');
                    setDraftDue('');
                  }}
                  className="w-full border-t border-line-soft px-[15px] py-3 text-left text-[13px] text-muted transition-colors hover:text-ink"
                >
                  + Add a task
                </button>
              )}
            </div>

            <Link
              href={`/tasks?course=${encodeURIComponent(course.id)}`}
              className="tap mt-4 inline-block text-[13px] text-muted no-underline transition-colors hover:text-ink"
            >
              See all tasks →
            </Link>
          </section>

          {/* The anchor To sort out on Today links to: a scheme waiting for a
              yes sat a screen and a half under the top of this page. */}
          <div id="marked" className="scroll-mt-24">
            <GradeStanding course={course} tasks={courseTasks} today={today} />
          </div>

          {/* What this course is keeping, and how much of it came back clear.
              See lib/recall. */}
          <CourseRecallPanel
            course={course}
            reading={recall}
            available={recallAvailable}
            onStudy={(state, el) => setStartTarget({ task: state.task, course, anchor: el })}
          />

          {/* This course's page, with its marks in the margin. Faded when the
              course has been left alone, and never a word about the fading. */}
          <CoursePageFromRecord course={course} />

          {/* What keeps going wrong, as Claude found it marking quizzes.
              Drawn only once there is something. */}
          <WeakPointsPanel course={course} />

          {/* The goal the hours above are read against. Set once a semester,
              so it comes last. */}
          <CourseGoal course={course} onGoalChange={saveGoal} />
        </div>

        {/* The right column, as stories under a pencil column rule. */}
        <aside className="relative mt-7 flex flex-col divide-y divide-line border-t border-line pt-7 [&>*]:py-7 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 xl:sticky xl:top-10 xl:mt-0 xl:border-t-0 xl:pt-0 xl:before:absolute xl:before:-left-[41px] xl:before:inset-y-0 xl:before:w-px xl:before:bg-line xl:before:content-['']">
          {/* What the practice papers scored, once there are any: the one
              panel here that reads what came out rather than what went in. */}
          <PracticeScores sessions={courseSessions} tasks={courseTasks} color={course.color} />

          {/* The hours. The full log, and deleting from it, stay on Stats. */}
          <section>
            <div className="flex items-baseline justify-between">
              <p className="eyebrow m-0">Sessions</p>
              {log.length > 0 && (
                <span className="tnum font-mono text-[11px] text-muted">
                  {formatHM(totalSeconds(log))}
                </span>
              )}
            </div>
            <div className="pt-1.5">
              <CourseSessionLog
                sessions={log.slice(0, 6)}
                color={course.color}
                emptyLine="No sessions yet. Press Start timer to begin."
              />
            </div>
            {log.length > 6 && (
              <Link
                href="/stats"
                className="tap mt-2 inline-block text-[13px] text-muted no-underline hover:text-ink"
              >
                All {log.length} on Stats →
              </Link>
            )}
          </section>
        </aside>
      </div>

      <StartTimerPopover target={startTarget} onClose={() => setStartTarget(null)} />
      <LogTimeSheet
        open={loggingTime}
        course={course}
        tasks={courseTasks}
        onClose={() => setLoggingTime(false)}
        onSaved={(minutes, goal) =>
          notify(`${formatHM(minutes * 60)} logged on ${course.code}. ${goal ?? ''}`)
        }
      />
      <ConfirmSheet
        open={confirmSwitch}
        title="Start this one instead?"
        body="The timer that is running will be thrown away."
        confirmLabel="Start"
        cancelLabel="Keep going"
        onCancel={() => setConfirmSwitch(false)}
        onConfirm={() => {
          setConfirmSwitch(false);
          beginTimer();
        }}
      />
    </PageShell>
  );
}

/** A course whose term has finished: the record, with nothing left to change. */
function ArchivedCourseView({
  archived,
  onBack,
}: {
  archived: { course: Course; semester: { label: string }; sessions: Session[] };
  onBack: () => void;
}) {
  const { course, semester, sessions } = archived;
  const tint = resolveTint(course.color, course.tint);
  const log = sortNewestFirst(
    sessions.filter((session) => isLoggableDuration(session.durationSeconds)),
  );
  const details = catalogDetails(course);

  return (
    <PageShell>
      <BackButton onClick={onBack} label="Courses" />

      <header className="mb-[22px]">
        <div className="flex items-start justify-between gap-3">
          <p className="eyebrow m-0 flex items-center gap-2 !text-ink-soft">
            <span aria-hidden className="course-rule !w-3.5" style={{ ['--c' as string]: course.color }} />
            {course.code}
          </p>
          <Stamp>{semester.label}</Stamp>
        </div>
        <h1 className="mt-1.5 mb-0 font-serif text-[36px] font-medium leading-[1.05] tracking-[-0.025em]">
          <span className="hl-swipe" style={{ '--hl': tint } as React.CSSProperties}>
            {course.name}
          </span>
        </h1>
        <p className="mt-3 mb-0 text-[13.5px] leading-[1.6] text-muted">
          This semester has ended. You can read this page but not change it.
        </p>

        {details.length > 0 && (
          <dl className="m-0 mt-4">
            {details.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline gap-4 border-b border-dashed border-line py-2 last:border-0"
              >
                <dt className="eyebrow m-0 shrink-0">{row.label}</dt>
                <dd className="m-0 ml-auto min-w-0 text-right font-serif text-[14px] text-ink-soft">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <section className="deckle border border-line bg-paper px-[var(--density-gutter)] py-5">
        <p className="eyebrow m-0">Total time</p>
        <p className="mt-1.5 mb-0 font-mono text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
          {formatHM(totalSeconds(log))}
        </p>
      </section>

      <section className="mt-[var(--density-section)]">
        <div className="flex items-baseline gap-2.5 border-b border-line pb-2.5">
          <h2 className="m-0 font-serif text-[20px] font-medium tracking-[-0.01em]">Sessions</h2>
        </div>
        <div className="pt-1.5">
          <CourseSessionLog
            sessions={log}
            color={course.color}
            limit={10}
            emptyLine="No sessions were saved for this course."
          />
        </div>
      </section>
    </PageShell>
  );
}

/**
 * The course's page in the Record, when it has one. The progression layer
 * reads through the same SWR caches as the rest of the page, so this costs
 * no request and cannot disagree with the hours. Its own component because
 * that reading moves every second while a sitting runs, and only the panel
 * needs to move with it, not the page.
 */
function CoursePageFromRecord({ course }: { course: Course }) {
  const { progression } = useProgression();
  const record = progression?.pages.get(course.id) ?? null;
  if (!record) return null;
  return <CoursePagePanel course={course} record={record} ink={progression?.ink.get(course.id) ?? null} />;
}

function sortNewestFirst(sessions: Session[]): Session[] {
  return sessions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** Only what the catalog actually supplied; a typed-in course has no rows. */
/**
 * The catalog line under the course code. `label` is for the archived view,
 * which still sets these out as a list; `value` carries its own unit, because
 * run together on one line a bare "4" beside a section number reads as
 * neither. Only what the course actually has appears.
 */
function catalogDetails(course: Course): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (typeof course.credits === 'number' && course.credits > 0) {
    rows.push({ label: 'Credits', value: `${course.credits} cr` });
  }
  if (course.section) rows.push({ label: 'Section', value: `Sec ${course.section}` });
  if (course.instructor) rows.push({ label: 'Taught by', value: course.instructor });
  if (course.meetingTime) rows.push({ label: 'Meets', value: course.meetingTime });
  return rows;
}
