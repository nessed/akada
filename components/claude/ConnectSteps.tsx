import CopyField from '@/components/claude/CopyField';
import { ADD_TO_CLAUDE_URL, CONNECTOR_NAME, CONNECTOR_URL, DIRECTORY_SLUG } from '@/lib/claude-page';

/**
 * Connecting Akada to Claude, with the words that are on Claude's buttons.
 * The one copy of these steps: `/claude`, `/docs` and the Ask Claude sheet
 * all draw this.
 *
 * Written for someone who does not know what a connector or a server address
 * is and does not need to. Six students were walked through the first version
 * ("search for Akada and press Connect") and every one stopped there, since
 * Akada was not in the list being searched. So the first step is a link that
 * opens Claude at Akada, and the address to paste is only there for when that
 * link comes up empty.
 */
export default function ConnectSteps() {
  const open = (
    <a
      href={ADD_TO_CLAUDE_URL}
      target="_blank"
      rel="noreferrer"
      className="my-1 inline-flex min-h-[44px] items-center rounded-[10px] bg-primary px-4 font-sans text-[14px] font-medium !text-primary-contrast !no-underline"
    >
      Open Akada in Claude
    </a>
  );

  return (
    <>
    <p className="!mt-0">
      Claude is a separate AI app, like ChatGPT, with its own account. This link lets
      it read and update your Akada planner when you ask. Keep Akada open while you
      set it up in the other tab.
    </p>
    {CONNECTOR_URL === 'https://akada.vercel.app/api/mcp' && (
      <p>
        This connection uses <strong>akada.vercel.app</strong>, Akada&apos;s original
        address. Use your existing Akada account if it asks you to sign in there.
      </p>
    )}
    <ol className="doc-steps">
      <li>
        {open}
        <span className="mt-1 block">
          Sign in to Claude if it asks. A free Claude account is enough.
          {!DIRECTORY_SLUG && ' Akada is already filled in for you.'}
        </span>
      </li>
      {!DIRECTORY_SLUG && (
        <li>
          Claude shows a caution for an app added from a link. Check that you are
          adding <strong>Akada</strong>, then press <strong>Continue</strong> and <strong>Add</strong>.
        </li>
      )}
      <li>
        Press <strong>Connect</strong>. Akada opens: type your Akada password and press{' '}
        <strong>Allow connection</strong>. You land back in Claude.
        {!DIRECTORY_SLUG && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[14px] italic text-muted touch:py-2">
              Nothing filled in?
            </summary>
            <span className="mt-2 block text-[14px]">
              In Claude, open <strong>Customize</strong>, <strong>Connectors</strong>,{' '}
              <strong>Add</strong>, <strong>Add custom connector</strong>, and paste these in.
            </span>
            <CopyField label="Name" value={CONNECTOR_NAME} />
            <CopyField label="Server URL" value={CONNECTOR_URL} />
          </details>
        )}
      </li>
    </ol>
    <p>
      Linking the apps does not send a message or import anything. You choose what
      to ask Claude next. You can remove Akada in Claude&apos;s Connectors settings
      whenever you want; what it already added stays in your planner.
    </p>
    </>
  );
}
