export type Access = 'Reads' | 'Changes' | 'Deletes';
export type Tool = { name: string; access: Access; does: string };

// Mirrors the tools registered in app/api/mcp. `access` is the tool's
// annotation in words: readOnlyHint is Reads, destructiveHint is Deletes
// (update_note included, since it can replace a whole note), anything else
// Changes. scopes.test.ts fails if this and the server disagree.
export const GROUPS: { id: string; title: string; tools: Tool[] }[] = [
  {
    id: 'courses',
    title: 'Courses and tasks',
    tools: [
      { name: 'get_briefing', access: 'Reads', does: 'Your day in one read: what to study next and for how long, what is due, how ready you are for each exam, your hours this week, and what needs sorting out.' },
      { name: 'find_course', access: 'Reads', does: 'Lists your courses this semester, or finds one by its code or name.' },
      { name: 'add_courses', access: 'Changes', does: 'Adds courses to your semester, and sets the semester up if Akada is empty. For LUMS courses the code is enough. For another university, give the name and the semester’s dates.' },
      { name: 'update_course', access: 'Changes', does: 'Changes a course’s weekly goal, name, code or credits.' },
      { name: 'get_overview', access: 'Reads', does: 'Your courses, how many tasks are open in each, your recent study sessions, and the one on your timer.' },
      { name: 'get_tasks', access: 'Reads', does: 'This semester’s tasks. You can ask for one course, some dates, a priority or a kind, in the order you want.' },
      { name: 'get_reading_backlog', access: 'Reads', does: 'The readings you have not finished, and how many hours they will take you.' },
      { name: 'create_tasks', access: 'Changes', does: 'Adds tasks to a course, with notes, steps, due dates, and whether each is a task, a reading or an exam.' },
      { name: 'update_tasks', access: 'Changes', does: 'Changes tasks that already exist: title, date, notes, steps, kind, weight or pages.' },
      { name: 'complete_tasks', access: 'Changes', does: 'Ticks tasks off, or puts them back on the list.' },
      { name: 'reorder_courses', access: 'Changes', does: 'Changes the order of your courses.' },
      { name: 'reorder_tasks', access: 'Changes', does: 'Changes the order of one course’s open tasks.' },
      { name: 'delete_tasks', access: 'Deletes', does: 'Permanently deletes tasks, for duplicates and mistakes.' },
      { name: 'delete_course', access: 'Deletes', does: 'Permanently deletes a course and its tasks, only if it has no hours or marks. If it does, you remove it yourself in Settings, Courses.' },
    ],
  },
  {
    id: 'time',
    title: 'Study time',
    tools: [
      { name: 'get_current_session', access: 'Reads', does: 'The session on your timer right now: the course, how long you have studied and rested, and your notes so far.' },
      { name: 'list_study_sessions', access: 'Reads', does: 'Your saved sessions, newest first, for one course or between two dates.' },
      { name: 'get_weekly_stats', access: 'Reads', does: 'One week’s hours and your goal, break time, tasks finished, and how many weeks in a row you have studied.' },
      { name: 'get_focus_pattern', access: 'Reads', does: 'How long you study, how long your breaks are, and what time of day you study.' },
      { name: 'log_study_session', access: 'Changes', does: 'Adds study time to a course, with an optional task, note and practice-paper score.' },
      { name: 'update_study_session', access: 'Changes', does: 'Changes the note on a saved session, and nothing else.' },
      { name: 'delete_study_session', access: 'Deletes', does: 'Permanently deletes a session.' },
    ],
  },
  {
    id: 'grades',
    title: 'Grades',
    tools: [
      { name: 'get_grading_scheme', access: 'Reads', does: 'How a course is graded, and any change waiting for you to accept.' },
      { name: 'get_grade_projection', access: 'Reads', does: 'The lowest and highest grade still possible, and what the rest needs to reach a target.' },
      { name: 'set_grading_scheme', access: 'Changes', does: 'Suggests how a course is graded, from its outline. Nothing counts until you accept it in Akada.' },
      { name: 'record_grade', access: 'Changes', does: 'Adds the marks you got to a course.' },
    ],
  },
  {
    id: 'recall',
    title: 'Recall',
    tools: [
      { name: 'get_recall', access: 'Reads', does: 'Your Recall questions, which ones are due, and how you did on each.' },
      { name: 'keep_for_recall', access: 'Changes', does: 'Adds something for Recall to ask you about later, less often each time you remember it.' },
      { name: 'record_recall', access: 'Changes', does: 'Saves how you did after Claude asks you: Got it, Roughly or Blank.' },
    ],
  },
  {
    id: 'notes',
    title: 'Notes',
    tools: [
      { name: 'list_notes', access: 'Reads', does: 'Your study notes with their course, length and how you did on their questions.' },
      { name: 'get_note', access: 'Reads', does: 'One note with its questions, answers and results.' },
      { name: 'save_note', access: 'Changes', does: 'Writes a new study note, under a course if you want.' },
      { name: 'record_note_checks', access: 'Changes', does: 'Saves how you did on a note’s questions after a quiz in chat.' },
      { name: 'update_note', access: 'Deletes', does: 'Renames a note, adds a section, moves it to a course, or replaces all its text. Replaced text is lost.' },
      { name: 'delete_note', access: 'Deletes', does: 'Permanently deletes a note.' },
    ],
  },
  {
    id: 'quizzes',
    title: 'Quizzes',
    tools: [
      { name: 'get_quiz_format', access: 'Reads', does: 'The text format Akada reads multiple-choice quizzes from.' },
      { name: 'list_quizzes', access: 'Reads', does: 'Your quizzes, with your last and best marks.' },
      { name: 'get_quiz', access: 'Reads', does: 'One quiz with its answers, what you answered last time, and all your marks.' },
      { name: 'send_quiz', access: 'Changes', does: 'Sends a quiz to Akada, where you take it and get your mark.' },
      { name: 'grade_quiz', access: 'Changes', does: 'Marks your written answers on a quiz, with a score and feedback on each.' },
      { name: 'delete_quiz', access: 'Deletes', does: 'Permanently deletes a quiz and its marks.' },
    ],
  },
  {
    id: 'weak-points',
    title: 'Weak points',
    tools: [
      { name: 'get_weak_points', access: 'Reads', does: 'What you keep getting wrong in a course, most often missed first, with the section and pages to reread.' },
      { name: 'record_weak_points', access: 'Changes', does: 'Saves what you got wrong when Claude marks a quiz. The same mistake is counted again on the same line.' },
      { name: 'resolve_weak_point', access: 'Changes', does: 'Marks a weak point fixed after you get it right on a retest.' },
      { name: 'reopen_weak_point', access: 'Changes', does: 'Puts a fixed weak point back on the list.' },
      { name: 'delete_weak_points', access: 'Deletes', does: 'Permanently deletes weak points that were added by mistake.' },
    ],
  },
];

export type Prompt = { name: string; title: string; does: string; writes: boolean };

// Mirrors the prompts registered in app/api/mcp/prompts.ts, which offer the
// ones that write only on a connection allowed to write. prompts.test.ts
// fails if this and the server disagree.
export const PROMPTS: Prompt[] = [
  { name: 'plan_week', title: 'Plan my week', does: 'How your week is going, and a plan for each day based on how long you usually study.', writes: false },
  { name: 'study_now', title: 'What should I study now?', does: 'One thing to study in the time you have, and why.', writes: false },
  { name: 'import_outline', title: 'Put a course outline into Akada', does: 'You attach the outline. Claude adds every exam, reading and deadline with a date, and suggests how the course is graded.', writes: true },
  { name: 'recall_round', title: 'Quiz me on what is due', does: 'Asks your Recall questions one at a time and saves how you did.', writes: true },
  { name: 'exam_prep', title: 'Get ready for an exam', does: 'Your weak points before the next exam, a study plan up to it, and a short test.', writes: true },
  { name: 'log_sitting', title: 'Log a study sitting', does: 'Tell Claude what you just studied and it saves the session. It can also add one Recall question.', writes: true },
];
