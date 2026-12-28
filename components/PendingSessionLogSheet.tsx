'use client';

import { announceEnded } from '@/lib/timer-ended';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addSessionOptimistic,
  deleteSessionOptimistic,
  updateTaskOptimistic,
  useNotes,
  useQuizzes,
  useSessions,
  useTasks,
} from '@/lib/data-hooks';
import { AlreadyLoggedError, type Session } from '@/lib/data';
import { loadQuizDraft } from '@/lib/quiz/draft';
import { sittingSuggestions, sittingWindow } from '@/lib/session-suggestions';
import { compareTaskOrder } from '@/lib/data/task-order';
import { isPastExam } from '@/lib/derive';
import { useTimerState } from '@/lib/timer-context';
import { useSittingCourse } from '@/lib/use-sitting-course';
import { keepLine } from '@/lib/recall/actions';
import { formatHM, isoDate } from '@/lib/utils';
import { LONG_SITTING_SECONDS, lengthToLog, type LoggedLength } from '@/lib/timer-idle';
import { useGoalLine } from '@/lib/use-goal-line';
import { useNotice } from './Notice';
import { clampSessionSeconds, isLoggableDuration, SHORT_LOG_SECONDS } from '@/lib/session-safety';
import ConfirmSheet from './ConfirmSheet';
import { useLeaving } from './Leaving';
import SessionLogModal from './SessionLogModal';
import HandCheck from './notebook/HandCheck';

/**
 * How many log sheets are on the page.
 *
 * PageShell carries one, so every tab has one, and the timer screen brings
 * its own. A handful of screens have neither. Ending a sitting from a key
 * has to know which it is standing on, or it would leave the reader on the
 * privacy policy wondering where their sitting went.
 */
let mountedSheets = 0;

export function isLogSheetMounted(): boolean {
  return mountedSheets > 0;
}

export default function PendingSessionLogSheet() {
  const { active, pendingLog, clearPendingLog, chooseLength } = useTimerState();
  const { notify } = useNotice();
  const goalLineFor = useGoalLine();
  const { course, gone, otherTerm } = useSittingCourse(pendingLog?.courseId ?? null);
  const { revalidate: readSessions } = useSessions();
  const { tasks } = useTasks();
  // Notes and quizzes only feed the suggestions on a sitting's sheet, and
  // this sheet is on every screen. They load while a sitting runs, so they
  // are here by the time it ends, and are not read at all otherwise.
  const sittingLive = Boolean(active || pendingLog);
  const { quizzes } = useQuizzes(sittingLive);
  const { notes } = useNotes(sittingLive);
  // Closed for the reader in a way that puts the hours in doubt. A sitting
  // closed for sitting held too long is not one of them: a held clock counted
  // nothing, so what it logs is exactly what was worked.
  const doubtful = pendingLog?.recoveryReason && pendingLog.recoveryReason !== 'pause'
    ? pendingLog.recoveryReason
    : null;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Set the moment a save begins, before the button has had time to redraw,
  // so a second press cannot start a second one.
  const savingNow = useRef(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [saveError, setSaveError] = useState('');
  // What another device already logged for this session, while the reader says
  // which of the two to keep, and the save that found it.
  const [conflict, setConflict] = useState<{ logged: Session; save: SaveArgs } | null>(null);
  const [shownConflict] = useLeaving(conflict);
  const [online, setOnline] = useState(true);
  // Whether to log the sitting in full or cut where it went quiet. Null while
  // the reader still has to say which, and nothing is saved until they do.
  const length = pendingLog ? lengthToLog(pendingLog) : null;
  const useQuiet = length === 'quiet';
  const chosen =
    pendingLog && useQuiet && pendingLog.quiet
      ? pendingLog.quiet
      : pendingLog && length
        ? { durationSeconds: pendingLog.durationSeconds, breakSeconds: pendingLog.breakSeconds, segments: pendingLog.segments }
        : null;

  const task = useMemo(
    () =>
      pendingLog?.taskId ? tasks.find((item) => item.id === pendingLog.taskId) ?? null : null,
    [pendingLog, tasks],
  );

  // What a session begun on the course alone could have been for.
  const openTasks = useMemo(() => {
    if (!pendingLog || pendingLog.taskId) return [];
    const today = isoDate();
    return tasks
      .filter((item) => item.courseId === pendingLog.courseId && !item.completed && !isPastExam(item, today))
      .sort(compareTaskOrder);
  }, [pendingLog, tasks]);

  // What the record says happened while the clock ran, offered under "What
  // did you do?" so a quiz sat mid-sitting doesn't have to be typed back in.
  const suggestions = useMemo(() => {
    if (!pendingLog) return [];
    const startedQuizIds = new Set(
      quizzes
        .filter((quiz) => loadQuizDraft(quiz.id, quiz.questions.length))
        .map((quiz) => quiz.id),
    );
    return sittingSuggestions({
      window: sittingWindow(pendingLog.segments),
      courseId: pendingLog.courseId,
      task,
      quizzes,
      notes,
      tasks,
      startedQuizIds,
    });
  }, [notes, pendingLog, quizzes, task, tasks]);

  useEffect(() => {
    mountedSheets += 1;
    return () => {
      mountedSheets -= 1;
    };
  }, []);

  useEffect(() => {
    if (pendingLog) {
      setOpen(true);
      return;
    }
    setOpen(false);
    setConfirmingDiscard(false);
    setSaveError('');
    setSaving(false);
    setConflict(null);
  }, [pendingLog]);

  useEffect(() => {
    const updateOnline = () => setOnline(window.navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(() => {
    if (pendingLog && gone) {
      announceEnded('That course was deleted, so the session was cleared.');
      clearPendingLog();
    }
  }, [clearPendingLog, gone, pendingLog]);

  /**
   * `settle` answers for a session another device logged first: `logged` leaves
   * that one as it is, `this` puts the one on this sheet in its place.
   */
  async function handleSave(save: SaveArgs, settle?: { logged: Session; keep: 'logged' | 'this' }) {
    const [note, markTaskDone, keep, taskId] = save;
    if (!pendingLog || !chosen || savingNow.current) return;
    const savedTask = taskId ? tasks.find((item) => item.id === taskId) ?? null : null;
    setSaveError('');
    if (!online) {
      setSaveError('Offline. Kept on this device.');
      return;
    }
    const durationSeconds = clampSessionSeconds(chosen.durationSeconds);
    // A sitting the reader did not end, or cut back by hand from a very long
    // one: kept, but not a length records and habits should learn from.
    const recovery =
      doubtful ?? (useQuiet || durationSeconds > LONG_SITTING_SECONDS ? 'idle' : null);
    if (!isLoggableDuration(durationSeconds)) {
      discard();
      return;
    }
    savingNow.current = true;
    setSaving(true);
    try {
      if (settle?.keep === 'this') await deleteSessionOptimistic(settle.logged.id);
      const saved = settle?.keep === 'logged' ? settle.logged : await addSessionOptimistic({
        courseId: pendingLog.courseId,
        // A task the list has not got (still loading, or another semester's)
        // is still the one the session was started on.
        taskId: taskId ?? pendingLog.taskId,
        date: pendingLog.date || isoDate(),
        durationSeconds,
        // Nothing written here leaves the note the other device had.
        note: note.trim() ? note : settle?.logged.note ?? note,
        breakSeconds: chosen.breakSeconds,
        segments: chosen.segments,
        ...(recovery ? { recovery } : {}),
        ...(pendingLog.sittingId ? { sittingId: pendingLog.sittingId } : {}),
      });
      // It is on last term's record, not in the list this term's screens read.
      if (otherTerm) void readSessions();
      const goal = otherTerm || settle?.keep === 'logged' ? null : goalLineFor(saved);
      if (goal) notify(`${formatHM(durationSeconds)} logged. ${goal}`);
      // The session is what must not be lost, so it is written first and a
      // failure to tick the task off afterwards does not undo it.
      if (markTaskDone && savedTask && !savedTask.completed) {
        try {
          await updateTaskOptimistic(savedTask.id, {
            completed: true,
            completedAt: new Date().toISOString(),
            completedVia: 'session',
          });
        } catch (error) {
          console.error('Failed to complete the task:', error);
        }
      }
      // The line kept for recall, last and on its own, for the same reason:
      // the sitting is the record, and a kept line that failed to save is
      // said out loud rather than taking the sitting down with it.
      if (keep.trim()) {
        try {
          await keepLine(pendingLog.courseId, keep, 'note');
        } catch (error) {
          console.error('Failed to keep the line:', error);
          notify(error instanceof Error ? error.message : 'Session saved, but your question for later was not saved.');
        }
      }
      setOpen(false);
      clearPendingLog();
    } catch (error) {
      if (error instanceof AlreadyLoggedError) {
        void readSessions();
        setConflict({ logged: error.session, save });
        return;
      }
      console.error('Failed to save session:', error);
      setSaveError('Did not save. Kept on this device.');
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  }

  function settleConflict(keep: 'logged' | 'this') {
    if (!conflict) return;
    setConflict(null);
    void handleSave(conflict.save, { logged: conflict.logged, keep });
  }

  /* Throws study time away, so it asks first, as Discard on the timer does.
     Under a minute there is nothing to be sorry about. */
  function handleDiscard() {
    if ((pendingLog?.durationSeconds ?? 0) >= SHORT_LOG_SECONDS) setConfirmingDiscard(true);
    else discard();
  }

  function discard() {
    setConfirmingDiscard(false);
    setOpen(false);
    setSaveError('');
    clearPendingLog();
  }

  return (
    <>
      <SessionLogModal
        open={open}
        course={course}
        task={task}
        durationSeconds={chosen?.durationSeconds ?? 0}
        breakSeconds={chosen?.breakSeconds ?? 0}
        openTasks={openTasks}
        suggestions={suggestions}
        saving={saving || conflict !== null}
        asking={confirmingDiscard}
        notice={
          pendingLog && course ? (
            <LogNotice
              log={pendingLog}
              courseCode={course.code}
              length={length}
              onChoose={chooseLength}
            />
          ) : null
        }
        errorMessage={
          saveError ||
          (!online && pendingLog
            ? 'Offline. Kept on this device.'
            : '')
        }
        onCancel={handleDiscard}
        onSave={(...save) => void handleSave(save)}
      />
      <ConfirmSheet
        open={conflict !== null}
        title={`Already logged: ${lengthOf(shownConflict?.logged.durationSeconds ?? 0)}`}
        body={`Another device saved this session first. Keep that, or replace it with the ${lengthOf(chosen?.durationSeconds ?? 0)} from here?`}
        confirmLabel="Keep it"
        cancelLabel="Back"
        altLabel="Replace it"
        onCancel={() => setConflict(null)}
        onConfirm={() => settleConflict('logged')}
        onAlt={() => settleConflict('this')}
      />
      <ConfirmSheet
        open={confirmingDiscard}
        title="Discard this session?"
        body={`${lengthOf(pendingLog?.durationSeconds ?? 0)} of study will not be saved.`}
        confirmLabel="Discard"
        cancelLabel="Back"
        onCancel={() => setConfirmingDiscard(false)}
        onConfirm={discard}
      />
    </>
  );
}

/** What the sheet hands over: the note, whether to tick the task, the line to keep, the task it was for. */
type SaveArgs = Parameters<React.ComponentProps<typeof SessionLogModal>['onSave']>;
type PendingLog = NonNullable<ReturnType<typeof useTimerState>['pendingLog']>;

function clockOf(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Under a minute, the seconds: "0m" is not a length anyone can choose. */
function lengthOf(seconds: number): string {
  return seconds < 60 ? `${seconds}s` : formatHM(seconds);
}

/**
 * Both lengths of an untimed session nobody touched for a long time, with
 * what choosing each one says. Neither is ticked for the reader: see
 * lengthToLog.
 */
function LengthChoice({
  full,
  quiet,
  length,
  onChoose,
}: {
  full: number;
  quiet: NonNullable<PendingLog['quiet']>;
  length: LoggedLength | null;
  onChoose: (length: LoggedLength) => void;
}) {
  const at = clockOf(quiet.at);
  const options: { value: LoggedLength; seconds: number; means: string }[] = [
    { value: 'full', seconds: full, means: 'I studied the whole time, on paper or in a book.' },
    { value: 'quiet', seconds: quiet.durationSeconds, means: `I stopped at ${at}.` },
  ];
  return (
    <>
      <p className="m-0">Nothing was touched after {at}. How long did you study? Choose one to save.</p>
      <div role="group" aria-label="How long did you study?" className="mt-2.5 grid grid-cols-[minmax(0,1fr)] gap-2">
        {options.map(({ value, seconds, means }) => (
          <button
            key={value}
            type="button"
            aria-pressed={length === value}
            onClick={() => onChoose(value)}
            className="flex w-full items-center gap-3 rounded-[10px] border border-line bg-transparent px-3 py-2.5 text-left not-italic transition-colors hover:bg-paper-2"
          >
            <span
              aria-hidden
              className="scribble-box grid h-[21px] w-[21px] shrink-0 place-items-center"
              style={{ borderColor: length === value ? 'var(--ink)' : 'var(--line-strong)' }}
            >
              {length === value && <HandCheck size={14} color="var(--ink)" strokeWidth={1.7} />}
            </span>
            <span className="min-w-0">
              <span className="block font-mono text-[15px] text-ink">{lengthOf(seconds)}</span>
              <span className="mt-0.5 block text-[13px] text-ink-soft">{means}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * Why the clock stopped, when it was not the reader who stopped it, and
 * anything to decide about the length. A session they finished themselves
 * says nothing here: its course and its time are already on the sheet.
 */
function LogNotice({
  log,
  courseCode,
  length,
  onChoose,
}: {
  log: PendingLog;
  courseCode: string;
  length: LoggedLength | null;
  onChoose: (length: LoggedLength) => void;
}) {
  const full = formatHM(log.durationSeconds);
  const quiet = log.quiet;
  const useQuiet = length === 'quiet';
  const asks = lengthToLog({ ...log, length: undefined }) === null;
  const link = 'hand-underline ml-1 bg-transparent px-0.5 not-italic text-[13px] text-ink';

  if (log.recoveryReason === 'idle' && quiet && !asks) {
    return useQuiet ? (
      <p className="m-0">
        You went quiet at {clockOf(quiet.at)}. Logging up to there,{' '}
        <span className="font-mono not-italic text-[12.5px]">{formatHM(quiet.durationSeconds)}</span>.
        <button type="button" onClick={() => onChoose('full')} className={link}>
          Keep the full {full}
        </button>
      </p>
    ) : (
      <p className="m-0">
        Keeping the full <span className="font-mono not-italic text-[12.5px]">{full}</span>.
        <button type="button" onClick={() => onChoose('quiet')} className={link}>
          Log up to {clockOf(quiet.at)} instead
        </button>
      </p>
    );
  }

  const why =
    log.recoveryReason === 'away'
      ? `The page was closed while the ${courseCode} timer was running, so it stopped when you last had it open.`
      : log.recoveryReason === 'break'
        ? `The break reached 45 minutes, so the ${courseCode} session ended. Breaks are not added to your study hours.`
        : log.recoveryReason === 'max'
          ? `The ${courseCode} session reached the 18 hour limit and stopped there.`
          : log.recoveryReason === 'pause'
            ? `The ${courseCode} timer was paused for over two hours, so the session ended where the pause began.`
            : null;

  if (asks && quiet) {
    return (
      <>
        {why && <p className="m-0">{why}</p>}
        <LengthChoice full={log.durationSeconds} quiet={quiet} length={length} onChoose={onChoose} />
      </>
    );
  }

  // Anything over four hours is asked about, however it ended.
  const long = log.durationSeconds > LONG_SITTING_SECONDS;
  if (!why && !long) return null;
  return (
    <>
      {why && <p className="m-0">{why}</p>}
      {long && (
        <p className={`m-0 ${why ? 'mt-1' : ''}`}>
          {full} is a long session. Is it right?
          {quiet && (
            <button type="button" onClick={() => onChoose(useQuiet ? 'full' : 'quiet')} className={link}>
              {useQuiet
                ? `Keep the full ${full}`
                : `Log up to ${clockOf(quiet.at)} instead, ${formatHM(quiet.durationSeconds)}`}
            </button>
          )}
        </p>
      )}
    </>
  );
}
