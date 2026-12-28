import CopyField from '@/components/claude/CopyField';
import {
  ADD_TO_CLAUDE_URL,
  CONNECT_PRESSES,
  CONNECTOR_HOST,
  CONNECTOR_NAME,
  CONNECTOR_URL,
  DIRECTORY_SLUG,
} from '@/lib/claude-page';

/**
 * Letting Claude into Akada, in the words that are on Claude's buttons. The
 * one copy of these: the Claude sheet, `/claude` and `/docs` all draw them.
 *
 * Eight students were walked through the version before this one and three
 * connected. Two left on Claude's warning page, because the line about it sat
 * under the button that opens it. So everything here comes before the button:
 * what a connector is, the warning, and what to press. What Claude can see and
 * how to take it back are folded under that, because a student in a hurry read
 * none of it when it was all open, and Akada's permission page says it again.
 *
 * Set in `p` and `strong` so the same markup takes the document type inside
 * `.legal-prose` and the smaller sizes here on the sheet.
 */
export function ConnectBrief() {
  return (
    <>
      <p className="m-0 font-serif text-[15px] leading-[1.45] text-ink-soft">
        Claude can&apos;t open Akada until you allow it. Claude calls this a{' '}
        <strong className="font-semibold text-ink">connector</strong>. Think of it as a key:
        Claude can open your Akada. Akada can&apos;t open your Claude.
      </p>

      {!DIRECTORY_SLUG && (
        <div className="my-3.5 border-l-2 border-line-strong pl-3.5">
          <p lang="ur-Latn" className="!mb-1 !mt-0 font-serif text-[16px] italic leading-[1.4] text-ink">
            Claude warning dikhayega. Ghabrao nahi, yeh normal hai.
          </p>
          <p className="!m-0 font-serif text-[15px] leading-[1.45] text-ink">
            <strong className="font-semibold">Claude will show a warning, maybe two. That is expected.</strong>
          </p>
          <p className="!m-0 font-serif text-[14px] leading-[1.45] text-ink-soft">
            It says Anthropic, who make Claude, has not checked Akada. That is true. Claude says this
            about every app that is not on its own list. Check that it shows the name Akada and
            the address <span className="inline-block">{CONNECTOR_HOST}</span>.
          </p>
        </div>
      )}

      <p className="!mb-0 !mt-3.5 font-serif text-[15px] leading-[1.45] text-ink">
        First, sign in to Claude or make a free account there. It may ask for your phone number.
      </p>

      <p className="eyebrow !mb-1.5 !mt-3.5 !font-sans !text-[12px] !leading-[1.5] !text-ink-soft">
        Then press these, in order
      </p>
      <ol className="!m-0 flex list-none flex-col gap-y-1.5 !p-0">
        {CONNECT_PRESSES.map(({ press, seen }, i) => (
          <li
            key={press}
            className="!m-0 flex items-baseline gap-1.5 !font-sans !text-[14px] font-medium !leading-[1.5] !text-ink"
          >
            <span aria-hidden className="font-mono text-[12px] font-normal text-muted">{i + 1}</span>
            <span>
              {press}
              {seen && (
                <span className="block font-serif text-[14px] font-normal leading-[1.45] text-ink-soft">{seen}</span>
              )}
            </span>
          </li>
        ))}
      </ol>

      <details className="mt-3.5 border-t border-line pt-1">
        <summary className="cursor-pointer py-2.5 font-sans text-[14px] text-ink-soft">
          What Claude can see, and how to undo it
        </summary>
        <dl className="mb-0 mt-1 text-[14px] leading-[1.45] text-ink-soft">
          <Fact term="Claude can">
            read, add, change and delete your courses, tasks, study hours, notes, quizzes and grades.
          </Fact>
          <Fact term="Stays private">
            Akada can&apos;t see your Claude chats. Claude can&apos;t see your Akada password.
          </Fact>
          <Fact term="To undo it">
            in Claude, open Connectors, then Akada, press the three dots, then Remove.
          </Fact>
        </dl>
      </details>
    </>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="mt-1 first:mt-0">
      <dt className="inline font-semibold text-ink">{term}:</dt> <dd className="m-0 inline">{children}</dd>
    </div>
  );
}

/** The one main button. What it opens is explained above it, never below. */
export function OpenClaudeLink({ className = '', onOpen }: { className?: string; onOpen?: () => void }) {
  return (
    <a
      href={ADD_TO_CLAUDE_URL}
      target="_blank"
      rel="noreferrer"
      onClick={onOpen}
      className={`flex min-h-[48px] items-center justify-center rounded-[10px] bg-primary px-6 font-sans text-[15px] font-medium !text-primary-contrast !no-underline ${className}`}
    >
      Open Claude
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** What to do when Claude does not look the way the steps say. */
export function ConnectHelp() {
  return (
    <ul className="!m-0 list-none !p-0 [&>li]:before:hidden">
      <Help title="You had to make a Claude account first">
        Come back to this page and press Open Claude again.
      </Help>
      {!DIRECTORY_SLUG && (
        <Help title="The boxes in Claude are empty">
          In Claude, open Connectors, then Add, then Add custom connector. Paste these in.
          <CopyField label="Name" value={CONNECTOR_NAME} />
          <CopyField label="Server URL" value={CONNECTOR_URL} />
        </Help>
      )}
      {!DIRECTORY_SLUG && (
        <Help title="Claude won't let you add it">
          A free Claude account can hold one added app. If you added another one before, remove
          that one first.
        </Help>
      )}
      <Help title="You are on a phone and a button is missing">
        Do this part once on a laptop. After that Akada works in Claude on your phone too.
      </Help>
    </ul>
  );
}

function Help({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="!m-0 border-t border-line-soft py-3 font-serif text-[14px] leading-[1.5] text-ink-soft first:border-t-0 first:pt-0">
      <strong className="block font-semibold text-ink">{title}</strong>
      {children}
    </li>
  );
}

/** All of it on a page of its own: the brief, the button, then the help. */
export default function ConnectSteps() {
  return (
    <div className="my-6 border-y border-line-strong py-6">
      <ConnectBrief />
      <OpenClaudeLink className="mt-5 sm:inline-flex" />
      <details className="mt-3">
        <summary className="cursor-pointer py-2 font-serif text-[15px] text-ink-soft">
          It looks different, or it didn&apos;t work
        </summary>
        <div className="mt-2">
          <ConnectHelp />
        </div>
      </details>
    </div>
  );
}
