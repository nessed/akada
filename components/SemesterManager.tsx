'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Course, Semester } from '@/lib/data';
import { db } from '@/lib/data';
import { useSemesters, createSemesterOptimistic, deleteSemesterOptimistic } from '@/lib/data-hooks';
import { useTimerState } from '@/lib/timer-context';
import { formatHM, isoDate, totalSeconds } from '@/lib/utils';
import { nextTerm, termRange, upcomingTerms, type Term } from '@/lib/terms';
import { cleanText, isIsoDate } from '@/lib/planner-safety';
import LoadingIndicator, { ButtonSpinner } from './LoadingIndicator';
import ConfirmSheet from './ConfirmSheet';
import DatePicker from './DatePicker';
import BackButton from './BackButton';
import HandCheck from './notebook/HandCheck';
import { SettingGroup, SettingRow } from './settings/SettingsPrimitives';

/**
 * A session on the clock, or waiting to be saved, belongs to a course in this
 * term. Changing terms takes that course off the list underneath it, so the
 * session is dealt with first, as when deleting its course.
 */
function useSessionInTheWay(): string | null {
  const { active, pendingLog } = useTimerState();
  if (active) return 'A session is still running. Finish it or discard it first.';
  if (pendingLog) return 'You have a session to save. Save it or discard it first.';
  return null;
}

/**
 * Settings → Term. The active semester is what Dashboard, Tasks and
 * Timer write into; "Start new semester" switches that pointer, so the
 * courses you add right after belong to the new term instead of piling into
 * the old one. Past semesters stay reachable here, read-only, tap one to
 * see what was in it without risking logging today's session into it by
 * mistake.
 */
export default function SemesterManager() {
  const router = useRouter();
  const { semesters, isLoading } = useSemesters();
  const [starting, setStarting] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // The semester waiting on its typed confirmation.
  const [pendingDelete, setPendingDelete] = useState<Semester | null>(null);
  const [error, setError] = useState('');
  const sessionInTheWay = useSessionInTheWay();

  // Today's "Start Spring 2027" lands on the form it names, not a row above it.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('start') === 'term') setStarting(true);
  }, []);

  const active = semesters.find((s) => s.isActive) ?? null;
  const past = semesters.filter((s) => !s.isActive);
  const transitionNeedsCare = semesterNeedsStartConfirmation(active);

  function askToDelete(semester: Semester) {
    setError(sessionInTheWay ?? '');
    if (!sessionInTheWay) setPendingDelete(semester);
  }

  async function deleteSemester(semester: Semester) {
    setError('');
    setDeletingId(semester.id);
    try {
      await deleteSemesterOptimistic(semester.id);
      setViewingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That semester is still here.');
    } finally {
      setDeletingId(null);
      setPendingDelete(null);
    }
  }

  // Drawn on the archive page as well, which has a delete of its own.
  const confirmDelete = (
    <ConfirmSheet
      open={pendingDelete !== null}
      title={pendingDelete ? `Delete ${pendingDelete.label}?` : ''}
      body="Its courses, tasks and study sessions go with it."
      confirmLabel="Delete"
      requirePhrase="delete this semester"
      busy={deletingId !== null}
      onCancel={() => setPendingDelete(null)}
      onConfirm={() => {
        if (pendingDelete) deleteSemester(pendingDelete);
      }}
    />
  );
  const problem = error && (
    <p role="alert" className="mt-3 text-[13px] text-priority font-serif italic">{error}</p>
  );

  if (viewingId) {
    const semester = semesters.find((s) => s.id === viewingId);
    if (semester) {
      return (
        <>
          {confirmDelete}
          <SemesterArchive
            semester={semester}
            onBack={() => {
              setError('');
              setViewingId(null);
            }}
            onDelete={() => askToDelete(semester)}
            deleting={deletingId === semester.id}
          />
          {problem}
        </>
      );
    }
  }

  if (starting) {
    return (
      <StartSemesterForm
        activeSemester={active}
        onCancel={() => setStarting(false)}
        onStarted={() => router.push('/onboarding?newSemester=1')}
      />
    );
  }

  return (
    <div className="animate-fade-in">
      {confirmDelete}

      {/* The same eyebrow-and-ruled-sheet rhythm as every other section of
          Settings. It used to be a filled button, a red-bordered delete
          straight under it and a card of its own radius, the one section
          that looked like a different app. */}
      <SettingGroup label="This term" first>
        <div className="px-[18px] py-3.5 [&+*]:border-t [&+*]:border-line-soft">
          {active ? (
            <>
              <p className="m-0 font-serif text-[16px] font-medium text-ink">{active.label}</p>
              <p className="mt-0.5 mb-0 text-[11px] text-muted">
                {active.startDate && active.endDate
                  ? `${formatSemesterDate(active.startDate)} to ${formatSemesterDate(active.endDate)}`
                  : 'No dates set'}
              </p>
            </>
          ) : (
            !isLoading && (
              <p className="m-0 font-serif text-[13px] italic text-muted-soft">Not started yet.</p>
            )
          )}
        </div>
        <SettingRow
          label="Start a new semester"
          sub={
            transitionNeedsCare
              ? active?.endDate
                ? `${active.label} runs through ${formatSemesterDate(active.endDate)}.`
                : `${active?.label ?? 'This term'} has no end date to check against.`
              : 'This term’s pages stay where they are.'
          }
          onClick={() => setStarting(true)}
        />
      </SettingGroup>

      {past.length > 0 && (
        <SettingGroup label="Past semesters">
          {past.map((s) => (
            <SettingRow
              key={s.id}
              label={s.label}
              sub={
                s.startDate && s.endDate
                  ? `${formatSemesterDate(s.startDate)} to ${formatSemesterDate(s.endDate)}`
                  : undefined
              }
              onClick={() => setViewingId(s.id)}
            />
          ))}
        </SettingGroup>
      )}

      {active && (
        <SettingGroup label="Careful">
          <SettingRow
            label={deletingId === active.id ? 'Deleting…' : `Delete ${active.label}`}
            sub="Its courses, tasks and sessions go with it"
            tone="warn"
            onClick={() => {
              if (deletingId !== active.id) askToDelete(active);
            }}
          />
        </SettingGroup>
      )}

      {problem}
    </div>
  );
}

function StartSemesterForm({
  activeSemester,
  onCancel,
  onStarted,
}: {
  activeSemester: Semester | null;
  onCancel: () => void;
  onStarted: () => void;
}) {
  const presets = upcomingTerms(isoDate());
  const suggestedPreset = nextTerm(isoDate(), activeSemester?.label);
  const [label, setLabel] = useState(() => suggestedPreset.label);
  const [addDates, setAddDates] = useState(true);
  const [startDate, setStartDate] = useState(() => suggestedPreset.start);
  const [endDate, setEndDate] = useState(() => suggestedPreset.end);
  const [selectedPreset, setSelectedPreset] = useState(() => suggestedPreset.label);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmingStart, setConfirmingStart] = useState(false);
  const sessionInTheWay = useSessionInTheWay();

  const datesValid =
    !addDates ||
    (!startDate && !endDate) ||
    (isIsoDate(startDate) && isIsoDate(endDate) && endDate >= startDate);

  function buildDraft() {
    return {
      label,
      startDate: addDates && startDate ? startDate : null,
      endDate: addDates && endDate ? endDate : null,
    };
  }

  async function createSemester() {
    setConfirmingStart(false);
    setSaving(true);
    try {
      await createSemesterOptimistic(buildDraft());
      onStarted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a new semester.');
    } finally {
      setSaving(false);
    }
  }

  function start() {
    setError(sessionInTheWay ?? '');
    if (sessionInTheWay) return;
    if (!cleanText(label, 60)) {
      setError('Give this semester a name.');
      return;
    }
    if (!datesValid) {
      setError('End date must be on or after the start date.');
      return;
    }
    if (semesterNeedsStartConfirmation(activeSemester)) {
      setConfirmingStart(true);
      return;
    }
    void createSemester();
  }

  function applyPreset(preset: Term) {
    setSelectedPreset(preset.label);
    setLabel(preset.label);
    setStartDate(preset.start);
    setEndDate(preset.end);
    setAddDates(true);
    setError('');
  }

  return (
    <div className="animate-fade-in">
      <ConfirmSheet
        open={confirmingStart}
        title="Begin a new term early?"
        body={startConfirmationCopy(activeSemester)}
        confirmLabel="Start new term"
        cancelLabel="Keep current term"
        busy={saving}
        onCancel={() => setConfirmingStart(false)}
        onConfirm={() => void createSemester()}
      />
      <BackButton onClick={onCancel} />
      <h3 className="m-0 font-serif text-[22px] font-medium tracking-[-0.02em]">
        Start new semester
      </h3>
      <p className="mt-1.5 mb-0 font-serif text-[13px] italic text-muted">
        A fresh page. Nothing before it is touched.
      </p>

      {semesterNeedsStartConfirmation(activeSemester) && (
        <p className="mt-4 mb-0 border-l-2 border-warn/60 pl-3 font-serif text-[13px] italic leading-[1.5] text-warn">
          {activeSemester?.endDate
            ? `${activeSemester.label} is still on its academic timeline.`
            : `${activeSemester?.label} has no end date, so its timeline cannot be checked.`}
        </p>
      )}

      <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow m-0 text-muted">
            Term presets
          </p>
        </div>
        <div className="mt-2.5 grid gap-2">
          {presets.map((preset) => {
            const selected = selectedPreset === preset.label;
            const suggested = preset.label === suggestedPreset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                aria-pressed={selected}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                  selected
                    ? 'border-primary bg-primary/10 text-ink'
                    : 'border-line bg-paper text-ink-soft hover:border-line-strong'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium">
                    {preset.label}
                    {suggested && <span className="ml-1.5 font-serif italic text-[11px] text-primary">recommended</span>}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted">{termRange(preset)}</span>
                </span>
                {selected && (
                  <span className="text-primary" aria-label="Selected">
                    <HandCheck size={13} color="var(--primary)" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <label className="eyebrow block text-muted mb-2">
          Name
        </label>
        <input
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            setSelectedPreset('');
          }}
          placeholder={suggestedPreset.label}
          className="w-full bg-transparent border-0 border-b border-line-strong rounded-none px-0.5 py-2.5 text-[15px] text-ink outline-none focus:border-primary transition-colors placeholder:text-muted-soft"
        />
      </div>

      {!addDates ? (
        <button
          type="button"
          onClick={() => setAddDates(true)}
          className="mt-4 text-[13px] text-ink font-serif italic underline underline-offset-4 decoration-line-strong"
        >
          + Add dates (optional)
        </button>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="eyebrow block text-muted mb-2">
                Start
              </label>
              <DatePicker
                value={startDate}
                allowClear={false}
                placeholder="Start"
                onChange={(next) => {
                  setStartDate(next);
                  setSelectedPreset('');
                }}
              />
            </div>
            <div>
              <label className="eyebrow block text-muted mb-2">
                End
              </label>
              <DatePicker
                value={endDate}
                allowClear={false}
                placeholder="End"
                onChange={(next) => {
                  setEndDate(next);
                  setSelectedPreset('');
                }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAddDates(false)}
            className="mt-3 text-[12px] font-serif italic text-muted underline underline-offset-4 decoration-line-strong"
          >
            Remove dates
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-priority font-serif italic">{error}</p>
      )}

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 min-h-[52px] rounded-2xl border border-line-strong text-[14px] font-medium text-ink-soft"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={start}
          disabled={saving}
          className="flex-1 min-h-[52px] rounded-2xl bg-primary text-primary-contrast text-[14px] font-medium tracking-[0.01em] disabled:opacity-40"
        >
          {saving ? <span className="flex items-center justify-center gap-2.5"><ButtonSpinner />Starting semester…</span> : 'Start semester'}
        </button>
      </div>
    </div>
  );
}

/**
 * A semester ending today is still active until the day is over. When no end
 * date exists we deliberately cannot infer that it has finished, so we keep
 * the same small confirmation in front of an accidental hand-off.
 */
function semesterNeedsStartConfirmation(semester: Semester | null, now = new Date()): boolean {
  if (!semester) return false;
  if (!semester.endDate) return true;
  return semester.endDate >= isoDate(now);
}

function formatSemesterDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}

function startConfirmationCopy(semester: Semester | null): string {
  if (!semester) return 'The new term will become the page your planner opens to.';
  if (!semester.endDate) {
    return `${semester.label} has no end date, so Akada cannot tell whether it is finished. The new term will become active; this term will stay safely in your archive.`;
  }
  return `${semester.label} is scheduled through ${formatSemesterDate(semester.endDate)}. The new term will become active; this term will stay safely in your archive.`;
}

function SemesterArchive({
  semester,
  onBack,
  onDelete,
  deleting,
}: {
  semester: Semester;
  onBack: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [totalHours, setTotalHours] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setCourses(null);
    setTotalHours(null);
    setError('');
    Promise.all([
      db.getCoursesForSemester(semester.id),
      db.getSessionsForSemester(semester.id),
    ])
      .then(([loadedCourses, sessions]) => {
        if (!active) return;
        setCourses(loadedCourses);
        setTotalHours(totalSeconds(sessions) / 3600);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load that semester.');
      });
    return () => {
      active = false;
    };
  }, [semester.id]);

  return (
    <div className="animate-fade-in">
      <BackButton onClick={onBack} />
      <h3 className="m-0 font-serif text-[22px] font-medium tracking-[-0.02em]">
        {semester.label}
      </h3>
      <p className="mt-1.5 mb-0 text-[13px] text-muted leading-[1.5]">
        {semester.startDate && semester.endDate
          ? `${semester.startDate} → ${semester.endDate}`
          : 'No dates kept for this term.'}
      </p>

      {error && (
        <p role="alert" className="mt-4 text-[13px] text-priority font-serif italic">{error}</p>
      )}

      {courses === null && !error ? (
        <div className="mt-5">
          <LoadingIndicator compact label="Opening semester archive" className="mb-4" />
          <div className="animate-pulse opacity-40" aria-hidden>
            <div className="h-16 bg-paper border border-line rounded-xl mb-2" />
            <div className="h-16 bg-paper border border-line rounded-xl" />
          </div>
        </div>
      ) : (
        courses && (
          <>
            <div className="mt-5 rounded-xl border border-line bg-paper px-4 py-3.5">
              <p className="eyebrow m-0 text-muted">
                Total logged
              </p>
              <p className="mt-1 mb-0 font-mono font-semibold text-[22px] text-ink">
                {formatHM(Math.round((totalHours ?? 0) * 3600))}
              </p>
            </div>

            <p className="eyebrow mt-5 ml-1 mb-2 text-muted">
              Courses
            </p>
            {courses.length === 0 ? (
              <p className="font-serif text-[13px] italic text-muted-soft">
                This term was left blank.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-line bg-paper">
                {courses.map((c, i) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-3 px-4 py-3.5 ${
                      i < courses.length - 1 ? 'border-b border-line' : ''
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: c.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="eyebrow m-0 text-muted">
                        {c.code}
                      </p>
                      <p className="mt-0.5 mb-0 text-sm font-medium text-ink truncate">
                        {c.name}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className="mt-6 w-full min-h-[44px] rounded-xl border border-priority/30 text-[13px] font-medium text-priority disabled:opacity-40"
            >
              {deleting ? 'Deleting semester…' : 'Delete this semester'}
            </button>
          </>
        )
      )}
    </div>
  );
}
