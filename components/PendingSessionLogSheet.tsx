'use client';

import { announceEnded } from '@/lib/timer-ended';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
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
import { settled } from '@/lib/progression';
import { useProgression } from '@/lib/progression/use-progression';
import { useTimerState } from '@/lib/timer-context';
import { useSittingCourse } from '@/lib/use-sitting-course';
import { keepLine } from '@/lib/recall/actions';
import { formatHM, isoDate } from '@/lib/utils';
import { LONG_SITTING_SECONDS, lengthToLog, type LoggedLength } from '@/lib/timer-idle';
import { useGoalLine } from '@/lib/use-goal-line';
import { useNotice } from './Notice';
import { clampSessionSeconds, isLoggableDuration } from '@/lib/session-safety';
import ConfirmSheet from './ConfirmSheet';
import { useLeaving } from './Leaving';
import SessionLogModal from './SessionLogModal';
import HandCheck from './notebook/HandCheck';
import SavePicture, { loadSavePicture } from './SavePicture';
import { usePreferences } from '@/lib/preferences';
import { courseKey, oceanKeyFromSegments } from '@/lib/ocean/key';

/* Only fetched for a reader whose timer draws the deep. */
// One loader for the sheet and for the fetch ahead of it: written as two
// import() calls they can ask for different files, and the one not fetched
// took the whole page to the error screen when a sitting ended offline.
const loadDiveRecap = () => import('./DiveRecap');
const DiveRecap = dynamic(() => loadDiveRecap().catch(() => ({ default: () => null })), { ssr: false });

/* The scene still under the sheet on the timer, for "this moment". */
const findScene = () => document.querySelector<HTMLElement>('[data-ocean-scene]');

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
  // What the sheet will want when the sitting ends is fetched while it runs,
  // so it is there even if the network has gone by then.
  useEffect(() => {
    if (!sittingLive) return;
    void loadSavePicture().catch(() => {});
    void loadDiveRecap().catch(() => {});
  }, [sittingLive]);
  // The pending sitting is folded into this reading, so `sitting` is what
  // saving it will do to the record, read before the reader decides.
  const { sitting, logged } = useProgression();
  const [{ darkMode }] = usePreferences();
  // Closed for the reader in a way that puts the hours in doubt. A sitting
  // closed for sitting held too long is not one of them: a held clock counted
  // nothing, so what it logs is exactly what was worked.
  const doubtful = pendingLog?.recoveryReason && pendingLog.recoveryReason !== 'pause'
    ? pendingLog.recoveryReason
    : null;
  // The deep's read of the session. A recovered sitting gets none: the clock
  // ran on without the reader, and the ocean would be telling them about a
  // dive they did not take.
  const diveKey =
    pendingLog && !doubtful
      ? oceanKeyFromSegments(pendingLog.courseId, pendingLog.segments)
      : null;
  // The reader's usual sitting on this course, from the record without this
  // one in it, so the figure is what "usually" meant before today.
  const usual = pendingLog ? logged?.habits.byCourse.get(pendingLog.courseId)?.sittings ?? null : null;
  const [open, setOpen] = useState(false);
  // Keep the picture, opened from under the dive's recap.
  const [pictureOpen, setPictureOpen] = useState(false);
  const [saving, setSaving] = useState(false);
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
    setPictureOpen(false);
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
    const [note, markTaskDone, keep, practice] = save;
    if (!pendingLog || !chosen) return;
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
      handleDiscard();
      return;
    }
    setSaving(true);
    try {
      if (settle?.keep === 'this') await deleteSessionOptimistic(settle.logged.id);
      const saved = settle?.keep === 'logged' ? settle.logged : await addSessionOptimistic({
        courseId: pendingLog.courseId,
        taskId: pendingLog.taskId,
        date: pendingLog.date || isoDate(),
        durationSeconds,
        // Nothing written here leaves the note the other device had.
        note: note.trim() ? note : settle?.logged.note ?? note,
        breakSeconds: chosen.breakSeconds,
        segments: chosen.segments,
        ...(recovery ? { recovery } : {}),
        ...(practice ? { score: practice.score, scoreOutOf: practice.outOf } : {}),
        ...(pendingLog.sittingId ? { sittingId: pendingLog.sittingId } : {}),
      });
      // It is on last term's record, not in the list this term's screens read.
      if (otherTerm) void readSessions();
      const goal = otherTerm || settle?.keep === 'logged' ? null : goalLineFor(saved);
      if (goal) notify(`${formatHM(durationSeconds)} logged. ${goal}`);
      // A score the database had nowhere to put: the sitting is saved and the
      // score is not, which is said once rather than left to vanish from the
      // list a moment after it was typed.
      if (practice && !settle && saved.score == null) {
        notify('Session saved, but the score was not saved.');
      }
      // The session is what must not be lost, so it is written first and a
      // failure to tick the task off afterwards does not undo it.
      if (markTaskDone && task && !task.completed) {
        try {
          await updateTaskOptimistic(task.id, {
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
      setSaving(false);
    }
  }

  function settleConflict(keep: 'logged' | 'this') {
    if (!conflict) return;
    setConflict(null);
    void handleSave(conflict.save, { logged: conflict.logged, keep });
  }

  function handleDiscard() {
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
        segments={chosen?.segments ?? []}
        recap={
          diveKey && pendingLog ? (
            <>
              <DiveRecap
                sittingKey={diveKey}
                courseKey={courseKey(pendingLog.courseId)}
                focusSeconds={chosen?.durationSeconds ?? 0}
                dark={darkMode}
                className="mt-3"
              />
              {/* The sitting as one picture, kept before the sheet takes it
                  away. One quiet line, the same pencil link the notice uses. */}
              <button
                type="button"
                onClick={() => setPictureOpen(true)}
                className="hand-underline mt-2 bg-transparent px-0.5 text-[13px] text-ink-soft"
              >
                Save a picture of this session
              </button>
            </>
          ) : null
        }
        suggestions={suggestions}
        effect={chosen && sitting?.courseId === pendingLog?.courseId ? sitting : null}
        usualSeconds={chosen && usual && settled(usual) ? usual.median : null}
        saving={saving || conflict !== null}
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
      {diveKey && pendingLog && (
        <SavePicture
          open={pictureOpen}
          onClose={() => setPictureOpen(false)}
          initial="sitting"
          momentRoot={findScene}
          sitting={{
            courseId: pendingLog.courseId,
            color: course?.color ?? '#A8B89B',
            segments: chosen?.segments ?? pendingLog.segments,
            tzOffset: new Date().getTimezoneOffset(),
          }}
          night={darkMode}
          name={`akada-session-${pendingLog.date || isoDate()}`}
        />
      )}
    </>
  );
}

/** What the sheet hands over: the note, whether to tick the task, the line to keep, the score. */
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
 * Why the sheet is on the screen, which it is on every screen until it is
 * answered, and anything to decide about the length. It used to say nothing
 * and simply follow the reader from tab to tab.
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
            : `You stopped a ${full} session on ${courseCode} and haven't saved it.`;

  if (asks && quiet) {
    return (
      <>
        {log.recoveryReason !== 'idle' && <p className="m-0">{why}</p>}
        <LengthChoice full={log.durationSeconds} quiet={quiet} length={length} onChoose={onChoose} />
      </>
    );
  }

  // Anything over four hours is asked about, however it ended.
  const long = log.durationSeconds > LONG_SITTING_SECONDS;
  return (
    <>
      <p className="m-0">{why}</p>
      {long && (
        <p className="m-0 mt-1">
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
