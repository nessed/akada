import type { DeletedItem } from '@/lib/deleted-items';
import type {
  Course,
  RecallRecord,
  RecallRecordInput,
  RecallRecords,
  Session,
  StudyNote,
  StudyNoteInput,
  StudyNotes,
  NoteCheckResult,
  NoteRead,
  QuizAttempt,
  Quizzes,
  WeakPoints,
  WeakPointStatus,
  Task,
  Semester,
  NewSemesterInput,
  SessionFilters,
  TaskFilters,
  UserSettings,
} from './types';
import type { LiveSittingSnapshot } from '../live-sitting';

/** The message on the error every read gives when nobody is signed in. */
export const NOT_SIGNED_IN = 'Not authenticated';

export interface DataProvider {
  // Courses, always scoped to the active semester. Use getCoursesForSemester
  // to read a past (non-active) semester's courses for the read-only archive
  // view.
  getCourses(): Promise<Course[]>;
  addCourse(course: Omit<Course, 'id' | 'createdAt'>): Promise<Course>;
  updateCourse(id: string, updates: Partial<Course>): Promise<Course>;
  deleteCourse(id: string): Promise<void>;
  /**
   * Writes the order the student dragged their courses into. `orderedIds` is
   * the whole visible list, first card first; anything not named keeps the
   * position it had. Ordering is a preference rather than a fact, so this is
   * the one course write that is allowed to be unavailable: against a
   * database that has not run the latest supabase/schema.sql it throws, and
   * the list that asked for the move puts the cards back and says the order
   * did not save.
   */
  reorderCourses(orderedIds: string[]): Promise<void>;

  // Sessions, scoped to the active semester, same rule as courses.
  getSessions(filters?: SessionFilters): Promise<Session[]>;
  addSession(session: Omit<Session, 'id' | 'createdAt'>): Promise<Session>;
  deleteSession(id: string): Promise<void>;

  // Tasks, scoped to the active semester, same rule as courses.
  getTasks(filters?: TaskFilters): Promise<Task[]>;
  addTask(task: Omit<Task, 'id' | 'createdAt' | 'completed' | 'completedAt'>): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  /**
   * Writes the order the student dragged one course's tasks into.
   * `orderedIds` is that course's open list, first task first; a task not
   * named keeps the position it had. Unavailable the way reorderCourses is:
   * against a database without tasks.sort_order it throws, and the list puts
   * the rows back and says the order did not save.
   */
  reorderTasks(orderedIds: string[]): Promise<void>;

  // Recall, scoped to the active semester, same rule as courses.
  /**
   * Everything kept for recall that has a row. A finished reading has none
   * until it is first answered or let go (see lib/recall). Against a
   * database that has not run the latest supabase/schema.sql this resolves
   * with `available: false` rather than throwing, because the readings can
   * still be read off the tasks; it is only writing that needs the table.
   */
  getRecall(): Promise<RecallRecords>;
  /**
   * Writes one kept thing whole, by its key: a first answer, a later one, a
   * let go. Rejects with a sentence the reader can act on when the table is
   * not there yet.
   */
  saveRecall(input: RecallRecordInput): Promise<RecallRecord>;
  /**
   * Keeps things without touching anything they already have. A key with no
   * row gets one as given; a key that has a row keeps its answers, and is
   * brought back if it was let go. Keeping is never a reason to lose a
   * history, whatever the screen that asked believed was stored.
   */
  keepRecall(inputs: RecallRecordInput[]): Promise<RecallRecord[]>;
  /**
   * Removes a row outright. Only undo uses it, to put a finished reading that
   * had never been answered back to having no row at all.
   */
  deleteRecall(key: string): Promise<void>;

  // Notes. Not semester-scoped: every note the student has, newest first.
  /**
   * Resolves with `available: false` rather than throwing against a database
   * that has not run the latest supabase/schema.sql.
   */
  getNotes(): Promise<StudyNotes>;
  /** Creates a note, or writes over one by id. Undo puts a deleted note back through this. */
  saveNote(input: StudyNoteInput): Promise<StudyNote>;
  /** Writes a note's check results whole. */
  setNoteChecks(id: string, checks: Record<string, NoteCheckResult>): Promise<void>;
  /** Links a note to a task, and to a course with it; null unlinks. */
  setNoteStudy(id: string, patch: { taskId?: string | null; courseId?: string | null }): Promise<void>;
  /** Writes a note's timed read-throughs whole. */
  setNoteReads(id: string, reads: NoteRead[]): Promise<void>;
  deleteNote(id: string): Promise<void>;

  // Quizzes. Sent by an assistant over MCP; the app only takes them.
  getQuizzes(): Promise<Quizzes>;
  /**
   * Files one sitting under a quiz and returns every sitting as stored. Read
   * fresh before it appends, so marks the assistant wrote in the meantime are
   * kept rather than written over from a stale copy.
   */
  addQuizAttempt(id: string, attempt: QuizAttempt): Promise<QuizAttempt[]>;
  deleteQuiz(id: string): Promise<void>;

  // Weak points. Written by an assistant over MCP; the app reads them and
  // ticks them fixed or open again, or deletes one that should not be there.
  getWeakPoints(): Promise<WeakPoints>;
  setWeakPointStatus(id: string, status: WeakPointStatus): Promise<void>;
  deleteWeakPoint(id: string): Promise<void>;

  // What an assistant deleted over MCP, for the 30 days it can be restored.
  /** Newest first. Empty when the project has no such table. */
  getDeletedItems(): Promise<DeletedItem[]>;
  /** Puts one back as it was. Throws a sentence for the reader when it cannot. */
  restoreDeletedItem(id: string): Promise<void>;

  // Semesters
  /** The semester Dashboard/Tasks/Timer currently write into, or null before onboarding finishes it. */
  getActiveSemester(): Promise<Semester | null>;
  /** Every semester the user has, newest first. */
  getSemesters(): Promise<Semester[]>;
  /** Creates a new semester and makes it active. Existing courses/tasks/sessions stay exactly where they were, they just stop being the default view. */
  createSemester(input: NewSemesterInput): Promise<Semester>;
  /** Moves a semester's two ends. What is filed under it stays, dates outside them included. */
  updateSemesterDates(id: string, startDate: string, endDate: string): Promise<Semester>;
  deleteSemester(id: string): Promise<void>;
  /** Read-only archive lookups for a specific (usually non-active) semester. */
  getCoursesForSemester(semesterId: string): Promise<Course[]>;
  /**
   * A closed term's sessions for its totals and its log, without their
   * segments: nothing that reads the archive draws a sitting's shape, and
   * the segment read pages through every later term as well.
   */
  getSessionsForSemester(semesterId: string): Promise<Session[]>;

  // Onboarding
  isOnboardingComplete(): Promise<boolean>;
  setOnboardingComplete(): Promise<void>;

  // User settings
  getUserSettings(): Promise<UserSettings | null>;
  updateUserSettings(settings: Partial<UserSettings>): Promise<void>;
  /**
   * Tell the server what day it is for this student: the device's time zone,
   * and the late night cutoff when there is a pick to send. Quietly does
   * nothing when nobody is signed in or the project has not added the columns
   * yet; it is never worth an error. See lib/day-end.ts and lib/student-day.ts.
   */
  recordClock(clock: { timeZone: string; dayEndingHour?: number }): Promise<void>;
  /** The cutoff on the account, or null when there is none to read. */
  readDayEnd(): Promise<number | null>;
  /**
   * Put the sitting on the clock where the connector can read it, or null
   * once it is logged or thrown away (see lib/live-sitting.ts). Quiet the way
   * recordClock is: nobody signed in, or a project without the column, is a
   * no-op rather than an error.
   */
  recordLiveSitting(snapshot: LiveSittingSnapshot | null): Promise<void>;
  /**
   * The snapshot as stored, unparsed, so another device can see a sitting
   * running elsewhere and the device running it can tell it was taken over.
   * Null for nobody signed in, nothing stored, or a read that failed.
   */
  readLiveSitting(): Promise<unknown>;

  // Dev / debugging
  resetAll(): Promise<void>;
  /**
   * Erase the account itself, not just its contents: the auth record goes
   * too, and the database cascades everything else with it.
   */
  deleteAccount(): Promise<void>;
}
