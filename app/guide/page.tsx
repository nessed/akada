import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Section } from '@/components/LegalPage';
import { CONTACT_EMAIL } from '@/lib/contact';
import { SETUP_TIME } from '@/lib/claude-page';

export const metadata: Metadata = {
  title: 'How it works',
  description:
    'What each screen in Akada is for, what to do in your first week, and how to let Claude add '
    + 'your deadlines from your course outlines.',
  alternates: { canonical: '/guide' },
};

// Written for someone who has never opened a planner more complicated than a
// notes app. It opens on what to do in the first week, because that is the
// question a new reader actually has, then says what each screen is for.
// Labels in bold are the words on the screen, so a reader can go and find
// them. Everything here has to stay true of the app: if a screen changes,
// change the sentence.
const CONTENTS = [
  { id: 'first', title: 'Your first week' },
  { id: 'today', title: 'Today' },
  { id: 'tasks', title: 'Tasks' },
  { id: 'timer', title: 'The timer' },
  { id: 'marks', title: 'Your grade' },
  { id: 'recall', title: 'Recall' },
  { id: 'notes', title: 'Study' },
  { id: 'stats', title: 'Stats and the Record' },
  { id: 'claude', title: 'Let Claude add your deadlines' },
  { id: 'small', title: 'Tips' },
];

export default function GuidePage() {
  return (
    <LegalPage
      title="How Akada works"
      standfirst={
        <>
          Akada keeps your deadlines and your study hours in one place, and tells you what to
          study next. This page explains each screen.
        </>
      }
    >
      <nav aria-label="On this page" className="py-6">
        <p className="eyebrow m-0">On this page</p>
        <ol className="mt-3 mb-0 grid list-none gap-x-6 gap-y-1.5 p-0 font-serif text-[15px] sm:grid-cols-2">
          {CONTENTS.map((c) => (
            <li key={c.id}>
              <a className="hand-underline text-ink-soft" href={`#${c.id}`}>
                {c.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section id="first" title="Your first week">
        <p>
          When you start, Akada asks for your courses and your semester. If you are at LUMS,
          search for each course and choose your section. If you are at another university, type
          each course in. Then do these three things.
        </p>
        <ul>
          <li>
            <strong>Add your deadlines.</strong>{' '}The quickest way is to{' '}
            <a className="hand-underline text-ink" href="#claude">
              give Claude your course outlines
            </a>
            . You can also add them yourself on <strong>Tasks</strong>. Add the number of pages for
            a reading, and what an exam is worth.
          </li>
          <li>
            <strong>Start the timer when you study.</strong>{' '}Press <strong>Start</strong>{' '}
            on Today. This is how Akada counts your hours. You can also add time by hand with{' '}
            <strong>Log time</strong>{' '}on a course page.
          </li>
          <li>
            <strong>Answer the Recall questions.</strong>{' '}The day after you finish a
            reading, Akada asks you about it on Today. It takes a minute or two.
          </li>
        </ul>
      </Section>

      <Section id="today" title="Today">
        <p>
          Today is the home screen. <strong>Up next</strong>{' '}shows one thing to study now and
          how long to give it. Press <strong>Start</strong>{' '}to begin, or{' '}
          <strong>Another length</strong>{' '}to change the time. <strong>Not now</strong>{' '}hides
          it until tomorrow. The two tasks under <strong>Or</strong>{' '}are there if you would
          prefer one of them.
        </p>
        <p>
          Work due soon comes first. In the two weeks before a big exam, that course comes up more
          often.
        </p>
        <p>
          <strong>Coming</strong>{' '}lists your next exams and marked work. It also shows how many
          hours of reading you have left. Below that are Recall, anything that is late, and your
          courses with the hours you have studied this week.
        </p>
      </Section>

      <Section id="tasks" title="Tasks">
        <p>
          A task has a due date, a course and a priority. It can also have a{' '}
          <strong>kind</strong>:
        </p>
        <ul>
          <li>
            <strong>Reading</strong>{' '}takes a number of pages. Akada uses it to
            work out how long the reading will take you.
          </li>
          <li>
            <strong>Exam</strong>{' '}takes a weight, like 30%. Today shows how many days
            are left, and Recall asks you about that course again before the exam.
          </li>
          <li>Anything else is a <strong>task</strong>, like an assignment or an essay.</li>
        </ul>
        <p>Finished tasks stay on the list in a lighter colour.</p>
      </Section>

      <Section id="timer" title="The timer">
        <p>
          Press <strong>Start</strong>{' '}on Up next, or the play button beside any task or course.
          Choose 25, 45 or 60 minutes, or <strong>Untimed</strong>{' '}for no limit.
        </p>
        <p>
          While it runs, a jellyfish swims down through the sea. The longer you study, the deeper
          it goes and the more animals you see. It has the colour of your course, and every session
          has a different sea.
        </p>
        <p>
          Press <strong>Break</strong>{' '}to rest. Breaks are not added to your study hours. When
          you finish, save the session. You can add a short note about what you did, and it shows
          in Stats.
        </p>
      </Section>

      <Section id="marks" title="Your grade">
        <p>
          Akada needs to know what each quiz, midterm and final is worth. Open a course and press{' '}
          <strong>Ask Claude to read the outline</strong>, and Claude finds this for you. Check it,
          then accept it. Or press <strong>Type it in</strong>{' '}and add it yourself.
        </p>
        <p>
          Add your marks when you get them. The number at the top is your grade on the work marked
          so far. For example, 80% on your only marked quiz shows as 80%. If only your best six of
          seven quizzes count, Akada works that out too.
        </p>
      </Section>

      <Section id="recall" title="Recall">
        <p>Recall checks if you still remember what you studied.</p>
        <p>
          When you finish a reading, Akada asks you about it the next day. Answer from memory,
          without opening the book. Then press <strong>Got it</strong>, <strong>Roughly</strong>
          {' '}or <strong>Blank</strong>. After Got it, Akada waits longer before it asks again:
          1 day, then 3, 7, 16 and 35. After Roughly or Blank, it asks again soon.
        </p>
        <p>
          You can also add your own question, like a formula you want to remember. Press{' '}
          <strong>Ask Claude</strong>{' '}on a question and Claude can ask it and check your answer.
        </p>
      </Section>

      <Section id="notes" title="Study">
        <p>
          Study is for your notes and quizzes. Write a note, open a text file, or ask Claude to
          write one. Akada remembers where you stopped reading. Claude can also make a quiz from
          your notes, and you take it here.
        </p>
      </Section>

      <Section id="stats" title="Stats and the Record">
        <p>
          <strong>Stats</strong>{' '}shows your study hours by day, week and course, and a list of
          every session.
        </p>
        <p>
          <strong>Record</strong>{' '}shows up after your first session. You get one{' '}
          <strong>tally</strong>{' '}for every 40 minutes you study a course, and 15 tallies fill a
          page. It also counts how many weeks in a row you have studied, and gives you a{' '}
          <strong>stamp</strong>{' '}when you reach a number of hours or full pages. All of it
          comes from the sessions you save.
        </p>
      </Section>

      <Section id="claude" title="Let Claude add your deadlines">
        <p>
          Claude is an AI app like ChatGPT. Connect it to Akada one time, and it can read your
          planner and add to it. You need a Claude account, which is free. Setting up
          takes {SETUP_TIME}. Here is{' '}
          <Link className="hand-underline text-ink" href="/claude#setup">
            how to connect it
          </Link>
          .
        </p>
        <p>
          Then give Claude a course outline and send the message Akada copies for you. Claude adds
          every quiz, assignment, reading and exam, with its date and what it is worth. Check the
          dates after.{' '}
          <Link className="hand-underline text-ink" href="/claude">
            Akada in Claude
          </Link>{' '}
          has more things to ask, and what happens to your data.
        </p>
      </Section>

      <Section id="small" title="Tips">
        <ul>
          <li>
            <strong>Put it on your phone.</strong>{' '}Open Akada in your phone&apos;s browser
            and use <strong>Add to Home Screen</strong>. It opens like an app.
          </li>
          <li>
            <strong>If you study after midnight,</strong>{' '}set when your day ends in Settings.
            Then a 2am session counts for the day before.
          </li>
          <li>
            <strong>Change how it looks.</strong>{' '}Settings has five page colours, one of them
            dark, and four heading fonts.
          </li>
          <li>
            <strong>Export or delete your data.</strong>{' '}Settings saves all your sessions as a
            spreadsheet file. Deleting your account deletes everything in it. Read more on the{' '}
            <Link className="hand-underline text-ink" href="/privacy">
              privacy page
            </Link>
            .
          </li>
        </ul>
        <p>
          If you need help, write to{' '}
          <a className="hand-underline text-ink" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>{' '}
          and a person will answer. Or go back to the{' '}
          <Link className="hand-underline text-ink" href="/">
            front page
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}
