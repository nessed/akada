import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Section } from '@/components/LegalPage';
import AskList from '@/components/claude/AskList';
import ChatSketch from '@/components/claude/ChatSketch';
import ConnectSteps from '@/components/claude/ConnectSteps';
import { outlinePrompt } from '@/lib/claude-asks';
import { SETUP_TIME } from '@/lib/claude-page';
import { PASTEL_PALETTE } from '@/lib/utils';

const [SAGE, ROSE] = PASTEL_PALETTE;

export const metadata: Metadata = {
  title: 'Akada in Claude',
  description:
    'Connect Akada to Claude once, hand it your course outlines, and every deadline goes into '
    + 'your planner. What it can do, how to set it up, and what happens to your data.',
  alternates: { canonical: '/claude' },
};

// The student-facing half of the connector. /docs is the reference (every
// tool, what each one reads or deletes, Claude Code setup); this page is the
// one to send a friend. It never says "MCP", and says "connector" because
// Claude's own screens use the word. A free Claude account can add one custom
// connector (Claude's help centre, checked December 2026), which is all this
// needs.

const ASKS = [
  { say: 'Brief me from Akada.', note: 'Claude reads what is due and how your week is going, and starts from there.' },
  {
    say: outlinePrompt(['ECON 100']),
    note: 'Attach the outline first. One course at a time works best on a free Claude account.',
  },
  { say: 'What do I have due this week, and what should I start first?' },
  { say: 'Quiz me on what is due for recall today in Akada.' },
  { say: 'I got 17 out of 20 on the second quiz in PSY 101, write it in.' },
  { say: 'What do I need on the final in ECON 100 to get an A-?' },
  { say: 'Make ten questions from my notes on chapter 4 and send them to Akada as a quiz.' },
  { say: 'Log two hours on CS 200 from this afternoon.' },
];

export default function ClaudePage() {
  return (
    <LegalPage
      title="Akada in Claude"
      standfirst={
        <>
          Claude is an AI app like ChatGPT. Let it into Akada once, and it can put a whole
          course outline in for you, tell you what is due, and quiz you.
        </>
      }
    >
      <ChatSketch />

      <Section id="setup" title="Let Claude in" aside="you only do this once">
        <p>
          This takes {SETUP_TIME}. It is easiest on a laptop. After that it works in Claude
          on your phone too.
        </p>
        <p>
          <strong>You need two accounts, both free.</strong>{' '}One in Akada, with your courses
          picked (
          <Link className="hand-underline text-ink" href="/auth?mode=signup">
            create it here
          </Link>{' '}
          if you have none), because Claude puts each deadline under a course. And one in Claude,
          which asks new people for a phone number and is for people aged 18 and over. If you
          have not picked your courses, tell Claude which ones you are taking.
        </p>
        <ConnectSteps />
        <p>
          <strong>Then give it an outline.</strong>{' '}Start a new chat in Claude, attach the
          outline of one course (a PDF or a clear photo), and send the outline message{' '}
          <a className="hand-underline text-ink" href="#ask">
            from the list below
          </a>
          . Claude may ask before it uses Akada: press <strong>Allow once</strong>. If Claude does
          not know Akada, press <strong>+</strong> in the chat, then <strong>Connectors</strong>,
          and switch Akada on.
        </p>
        <p>
          <strong>Then check it.</strong>{' '}Come back to{' '}
          <Link className="hand-underline text-ink" href="/tasks">Tasks</Link>{' '}
          and check the dates against your outline. On the course page, accept the grading. If a deadline changes in your LMS or
          class chat later, tell Claude or edit it in Akada; those announcements are
          not imported automatically.
        </p>
        <p>
          No Claude?{' '}
          <a className="hand-underline text-ink" href="#without">
            Here is what works without it
          </a>
          .
        </p>
      </Section>

      <Section id="ask" title="Things to say" aside="attach the PDF. one course at a time">
        <p>
          Talk to it the way you would to a friend who can see your planner. A few to
          start with:
        </p>
        <AskList asks={ASKS} />
        <p>
          Inside Akada, any button that says <strong>ask Claude</strong> shows you a message made
          for that one thing, copies it and opens Claude.
        </p>
        <p>
          Claude&apos;s <strong>+</strong> menu has a few more under Akada: plan my week,
          what to study now, put an outline in, a recall round, exam prep, and logging a
          sitting. The{' '}
          <Link className="hand-underline text-ink" href="/docs#prompts">
            connector page
          </Link>{' '}
          says what each one does.
        </p>
      </Section>

      <Section id="data" title="What happens to your data">
        <div className="mb-8 grid gap-6 sm:grid-cols-2 sm:gap-10">
          <GetsList
            color={SAGE.value}
            label="Akada gets"
            items={[
              'What Claude asks for, like \u201clist the tasks due this week\u201d',
              'The changes it sends, like \u201cadd these deadlines\u201d',
              'The deadlines it found in an outline, not the file',
            ]}
          />
          <GetsList
            color={ROSE.value}
            label="Akada never gets"
            items={['Your chats', 'Your other conversations', 'Your Claude account']}
          />
        </div>
        <ul>
          <li>
            <strong>Akada only gets Claude&apos;s requests.</strong>{' '}When you ask
            something, Claude asks Akada for what it needs (&ldquo;list the tasks due
            this week&rdquo;) or sends a change (&ldquo;add these deadlines&rdquo;).
            Akada never sees your chats, your other conversations or your Claude account.
            If you attach an outline, Claude reads it; only the deadlines it finds reach
            Akada.
          </li>
          <li>
            <strong>Claude sees your planner when it needs to.</strong>{' '}Ask what is
            due and it reads your tasks. What it reads becomes part of that chat, which
            is looked after by Anthropic under your Claude account&apos;s settings, the
            same as anything else you tell Claude.
          </li>
          <li>
            <strong>It is signed in as you.</strong>{' '}The database only lets it
            touch your own planner. It never sees your password, and nothing in Akada
            can reach anyone else&apos;s.
          </li>
          <li>
            <strong>You stay in charge.</strong>{' '}In Claude&apos;s Connectors
            settings you can make it ask before every change, or remove Akada:
            open Akada there, press the three dots, then Remove. What it already wrote stays in your planner.
          </li>
        </ul>
        <p>
          The full detail is in the{' '}
          <Link className="hand-underline text-ink" href="/privacy#assistants">
            privacy policy
          </Link>
          , and every single thing the connector can do is listed on the{' '}
          <Link className="hand-underline text-ink" href="/docs">
            connector page
          </Link>
          .
        </p>
      </Section>

      <Section id="without" title="Without Claude">
        <p>
          You can use Akada without a Claude account. Type your deadlines in on{' '}
          <strong>Tasks</strong>, about a minute each, and Today, the timer, your grades, recall and
          Stats all work from them. Two things do need Claude: quizzes made for you, and the list
          of your weak points.{' '}
          <Link className="hand-underline text-ink" href="/guide">
            The guide
          </Link>{' '}
          explains the rest.
        </p>
      </Section>
    </LegalPage>
  );
}

/** One side of what crosses between Claude and Akada, as a ruled list. */
function GetsList({ color, label, items }: { color: string; label: string; items: string[] }) {
  return (
    <div>
      <p className="!m-0 flex items-center gap-2">
        <span aria-hidden className="course-rule" style={{ ['--c' as string]: color }} />
        <span className="eyebrow text-ink-soft">{label}</span>
      </p>
      <ul className="!m-0 !mt-3 !pl-0 [&>li]:before:hidden">
        {items.map((item) => (
          <li key={item} className="!m-0 border-t border-line py-2.5 font-sans !text-[15px] !leading-[1.5]">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
