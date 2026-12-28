import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Section } from '@/components/LegalPage';
import ConnectSteps from '@/components/claude/ConnectSteps';
import { SITE_URL } from '@/lib/site-url';
import { CONTACT_EMAIL } from '@/lib/contact';
import { outlinePrompt } from '@/lib/claude-asks';
import { GROUPS, PROMPTS } from './tools';

export const metadata: Metadata = {
  title: 'What Claude can do in Akada',
  description:
    'Connect Akada to Claude: how to set it up, what signing in allows, and what every tool '
    + 'the connector offers reads, changes or deletes.',
  alternates: { canonical: '/docs' },
};

const CONTENTS = [
  { id: 'connect', title: 'Connect it' },
  { id: 'try', title: 'Things to ask' },
  { id: 'prompts', title: 'Ready messages in Claude' },
  { id: 'access', title: 'What connecting allows' },
  ...GROUPS.map(({ id, title }) => ({ id, title })),
  { id: 'trouble', title: 'If it stops working' },
];

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-bg-tint px-1.5 py-0.5 font-sans text-[13px] text-ink break-all">
      {children}
    </code>
  );
}

export default function DocsPage() {
  const connectorUrl = `${SITE_URL}/api/mcp`;

  return (
    <LegalPage
      title="What Claude can do in Akada"
      standfirst={
        <>
          The full list of what Claude can read, add, change and delete in your planner. Claude
          signs in to your own Akada account and sees only your planner.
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

      <Section id="connect" title="Connect it">
        <p>
          You need an Akada account and a Claude account. A free one is enough. You only do
          this once. If your courses are not in Akada yet, Claude can add them.
        </p>
        <ConnectSteps />
        <p>
          In a chat, the <strong>+</strong> menu, then <strong>Connectors</strong>, shows
          whether Akada is switched on.
        </p>
        <p>
          In Claude Code, run <Code>claude mcp add --transport http akada {connectorUrl}</Code>,
          then <Code>/mcp</Code> to sign in.
        </p>
        <p>
          Confirming your password gives Claude a sign-in of its own, separate from your
          browser&apos;s, so signing out of Akada in the browser does not disconnect it.
        </p>
      </Section>

      <Section id="try" title="Things to ask">
        <ul>
          <li>
            &ldquo;{outlinePrompt(['ECON 100'])}&rdquo; (attach the outline)
          </li>
          <li>&ldquo;What do I have due this week, and what should I start first?&rdquo;</li>
          <li>&ldquo;Log two hours on CS 200 from this afternoon.&rdquo;</li>
          <li>&ldquo;I got 17 out of 20 on the second quiz in PSY 101, write it in.&rdquo;</li>
          <li>&ldquo;What do I need on the final to get an A-?&rdquo;</li>
          <li>&ldquo;Quiz me on what I keep getting wrong in MATH 101.&rdquo;</li>
          <li>&ldquo;Make a ten-question quiz from my notes on chapter 4 and send it to Akada.&rdquo;</li>
        </ul>
      </Section>

      <Section id="prompts" title="Ready messages in Claude">
        <p>
          Claude has a few ready messages for Akada. In a chat, press <strong>+</strong>, then
          Akada (in Claude Code, type <Code>/</Code>). When one asks for a course, it offers
          yours.
        </p>
        <dl className="m-0">
          {PROMPTS.map((prompt) => (
            <div key={prompt.name} className="border-b border-line-soft py-3 first:pt-0 last:border-b-0 last:pb-0">
              <dt className="font-serif text-[16px] text-ink">{prompt.title}</dt>
              <dd className="m-0 mt-1.5 font-serif text-[15px] leading-[1.6] text-ink-soft">
                {prompt.does}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="access" title="What connecting allows">
        <p>
          Claude can read everything in your planner: courses, tasks, study sessions,
          grades, notes, quizzes and weak points. It can add to them, change them, and
          delete them when you ask. It cannot see anyone else&apos;s planner, your password,
          or your account settings, and it cannot delete your account.
        </p>
        <p>
          When Claude deletes a task, session, note, quiz or weak point, you can restore it
          for 30 days in <strong>Settings</strong>, <strong>Claude</strong>. A course with no
          hours or marks in it can be deleted too, and that cannot be undone.
        </p>
        <p>
          Each action below has a label. <strong>Reads</strong> only looks.{' '}
          <strong>Changes</strong> writes something you can change back.{' '}
          <strong>Deletes</strong>{' '}removes something, or writes over it. In
          Claude&apos;s Connectors settings you can set any of them to{' '}
          <strong>Needs approval</strong> so Claude asks you first, or switch it off.
        </p>
        <p>
          To disconnect, remove Akada in Claude&apos;s Connectors settings. Claude
          can no longer open your planner. What it already added stays. What Akada does with your
          data is on the <Link className="hand-underline text-ink" href="/privacy">privacy page</Link>.
        </p>
      </Section>

      {GROUPS.map((group) => (
        <Section key={group.id} id={group.id} title={group.title}>
          <dl className="m-0">
            {group.tools.map((tool) => (
              <div key={tool.name} className="border-b border-line-soft py-3 first:pt-0 last:border-b-0 last:pb-0">
                <dt className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Code>{tool.name}</Code>
                  <span className={`eyebrow ${tool.access === 'Deletes' ? 'text-prioritySoft' : ''}`}>
                    {tool.access}
                  </span>
                </dt>
                <dd className="m-0 mt-1.5 font-serif text-[15px] leading-[1.6] text-ink-soft">
                  {tool.does}
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      ))}

      <Section id="trouble" title="If it stops working">
        <ul>
          <li>
            <strong>Claude says to reconnect.</strong>{' '}Its sign-in ended, usually after
            thirty days unused or after your Akada sessions were ended. Press{' '}
            <strong>Connect</strong>{' '}on Akada in Claude&apos;s Connectors settings and
            allow it again.
          </li>
          <li>
            <strong>It says there is no semester.</strong>{' '}Claude puts each deadline under
            a course. Tell it which ones you are taking and it adds them, or pick them in Akada.
          </li>
          <li>
            <strong>Anything else.</strong>{' '}Write to{' '}
            <a className="hand-underline text-ink" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>{' '}
            with what you asked Claude and what it said back.
          </li>
        </ul>
      </Section>

      <p className="mt-10 mb-0 text-[13px] text-muted">
        <Link className="hand-underline" href="/guide">
          How Akada works
        </Link>{' '}
        ·{' '}
        <Link className="hand-underline" href="/privacy">
          Privacy
        </Link>{' '}
        ·{' '}
        <Link className="hand-underline" href="/">
          Back to Akada
        </Link>
      </p>
    </LegalPage>
  );
}
