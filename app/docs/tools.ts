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
      { name: 'get_briefing', access: 'Reads', does: 'Your day in one read: what to study next and for how long, what is due, how ready you are for each exam, your hours this week, the session on your timer, and what needs sorting out.' },
      { name: 'find_course', access: 'Reads', does: 'Lists your courses this semester, or finds one by its code or name.' },
      { name: 'add_courses', access: 'Changes', does: 'Adds courses to your semester, and sets the semester up if Akada is empty. For LUMS courses the code is enough. For another university, give the name and the semester’s dates.' },
      { name: 'update_course', access: 'Changes', does: 'Changes a course’s weekly goal, name, code or credits.' },
      { name: 'get_tasks', access: 'Reads', does: 'This semester’s tasks. You can ask for one course, some dates, or a kind such as readings.' },
      { name: 'create_tasks', access: 'Changes', does: 'Adds tasks to a course, with notes, steps, due dates, and whether each is a task, a reading or an exam.' },
      { name: 'update_tasks', access: 'Changes', does: 'Changes tasks that already exist: title, date, notes, steps, kind, weight or pages.' },
      { name: 'complete_tasks', access: 'Changes', does: 'Ticks tasks off, or puts them back on the list.' },
    ],
  },
  {
    id: 'time',
    title: 'Study time',
    tools: [
      { name: 'list_study_sessions', access: 'Reads', does: 'Your saved sessions, newest first, for one course or between two dates.' },
      { name: 'get_weekly_stats', access: 'Reads', does: 'One week’s hours and your goal, break time, and tasks finished.' },
      { name: 'get_focus_pattern', access: 'Reads', does: 'How long you study, how long your breaks are, and what time of day you study.' },
      { name: 'log_study_session', access: 'Changes', does: 'Adds study time to a course, with an optional task, note and practice-paper score.' },
      { name: 'update_study_session', access: 'Changes', does: 'Changes the note on a saved session, and nothing else.' },
    ],
  },
  {
    id: 'grades',
    title: 'Grades',
    tools: [
      { name: 'get_grades', access: 'Reads', does: 'How a course is graded, your marks, the lowest and highest grade still possible, and what you need to reach a target.' },
      { name: 'set_grading_scheme', access: 'Changes', does: 'Suggests how a course is graded, from its outline. Nothing counts until you accept it in Akada.' },
      { name: 'record_grade', access: 'Changes', does: 'Adds the marks you got to a course.' },
    ],
  },
  {
    id: 'notes',
    title: 'Notes',
    tools: [
      { name: 'list_notes', access: 'Reads', does: 'Your study notes with their course, length and how you did on their questions.' },
      { name: 'get_note', access: 'Reads', does: 'One note with its questions, answers and results.' },
      { name: 'save_note', access: 'Changes', does: 'Writes a new study note, under a course if you want.' },
      { name: 'update_note', access: 'Deletes', does: 'Renames a note, adds a section, moves it to a course, or replaces all its text. Replaced text is lost.' },
    ],
  },
  {
    id: 'quizzes',
    title: 'Quizzes',
    tools: [
      { name: 'list_quizzes', access: 'Reads', does: 'Your quizzes, with your last and best marks.' },
      { name: 'get_quiz', access: 'Reads', does: 'One quiz with its answers, what you answered last time, and all your marks.' },
      { name: 'send_quiz', access: 'Changes', does: 'Sends a quiz to Akada, where you take it and get your mark.' },
      { name: 'grade_quiz', access: 'Changes', does: 'Marks your written answers on a quiz, with a score and feedback on each. Full marks on a question about a weak point marks it fixed.' },
    ],
  },
  {
    id: 'weak-points',
    title: 'Weak points',
    tools: [
      { name: 'get_weak_points', access: 'Reads', does: 'What you keep getting wrong, in one course or all of them, most often missed first, with the section and pages to reread.' },
      { name: 'record_weak_points', access: 'Changes', does: 'Saves what you got wrong when Claude marks a quiz. The same mistake is counted again on the same line, and a fixed one goes back on the list.' },
      { name: 'resolve_weak_point', access: 'Changes', does: 'Marks a weak point fixed after you get it right on a retest.' },
    ],
  },
  {
    id: 'delete',
    title: 'Deleting',
    tools: [
      { name: 'delete_items', access: 'Deletes', does: 'Deletes tasks, sessions, notes, quizzes or weak points you ask it to. You can restore them for 30 days in Settings, Claude. It can delete a course only if it has no hours or marks, and that cannot be undone.' },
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
  { name: 'test_me', title: 'Test me on what I get wrong', does: 'Questions on your weak points, one at a time. What you get right is marked fixed.', writes: true },
  { name: 'exam_prep', title: 'Get ready for an exam', does: 'Your weak points before the next exam, a study plan up to it, and a short test.', writes: true },
  { name: 'log_sitting', title: 'Log a study session', does: 'Tell Claude what you just studied and it saves the session.', writes: true },
];
