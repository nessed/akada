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
    'Connect Akada to Claude one time. Then Claude reads your course outlines and adds every '
    + 'deadline to your planner. How to set it up, and what happens to your data.',
  alternates: { canonical: '/claude' },
};

// The student-facing half of the connector. /docs is the list (every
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

      <Section id="setup" title="Let Claude in">
        <p>
          You do this one time. It takes {SETUP_TIME}. It is easiest on a laptop. After that it works in Claude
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
          and check the dates against your outline. On the course page, accept the grading. Akada
          cannot see your LMS or class chat, so if a deadline changes later, tell Claude or change
          it in Akada.
        </p>
        <p>
          If you do not have Claude, see{' '}
          <a className="hand-underline text-ink" href="#without">
            what works without it
          </a>
          .
        </p>
      </Section>

      <Section id="ask" title="What to ask Claude">
        <p>
          Write to Claude in normal words. Send one course outline at a time. You can copy
          these:
        </p>
        <AskList asks={ASKS} />
        <p>
          In Akada, press any <strong>Ask Claude</strong> button. It shows you a ready message,
          copies it and opens Claude.
        </p>
        <p>
          Claude&apos;s <strong>+</strong> menu has a few more under Akada: plan my week,
          what to study now, put an outline in, a quiz on what you finished, get ready for an
          exam, and add a study session. Here is{' '}
          <Link className="hand-underline text-ink" href="/docs#prompts">
            what each one does
          </Link>
          .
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
              'The deadlines from your outline. The file stays in Claude',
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
            <strong>Claude can see your planner.</strong>{' '}When you ask what is due, it reads
            your tasks. What it reads becomes part of that chat, and Anthropic, who make Claude,
            look after it the same way as the rest of your chats.
          </li>
          <li>
            <strong>Claude cannot see your Akada password</strong>{' '}or any other
            student&apos;s planner.
          </li>
          <li>
            <strong>You can remove Akada from Claude at any time.</strong>{' '}In Claude, open
            Connectors, then Akada, press the three dots, then Remove. What Claude already added
            stays in your planner. You can also make Claude ask you before every change there.
          </li>
        </ul>
        <p>
          Read more in the{' '}
          <Link className="hand-underline text-ink" href="/privacy#assistants">
            privacy policy
          </Link>
          , or see{' '}
          <Link className="hand-underline text-ink" href="/docs">
            the full list of what Claude can do
          </Link>
          .
        </p>
      </Section>

      <Section id="without" title="Without Claude">
        <p>
          You can use Akada without a Claude account. Type your deadlines in on{' '}
          <strong>Tasks</strong>, about a minute each, and Today, the timer, your grades, Recall and
          Stats all work. Two things do need Claude: quizzes made for you, and the list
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
        <span className="eyebrow !font-sans text-ink-soft">{label}</span>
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
