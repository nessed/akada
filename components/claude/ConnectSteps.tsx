import CopyField from '@/components/claude/CopyField';
import { CLAUDE_CONNECTORS_URL, CONNECTOR_NAME, CONNECTOR_URL } from '@/lib/claude-page';

/**
 * Connecting Akada to Claude, in the order the buttons come up in Claude and
 * with the words that are on them. The one copy of these steps: `/claude`,
 * `/docs` and the Ask Claude sheet all draw this.
 *
 * Written for someone who does not know what a connector or a server address
 * is and does not need to. Six students were walked through the old steps
 * ("search for Akada and press Connect") and every one stopped there, since
 * Akada is not in the list being searched.
 */
export default function ConnectSteps() {
  return (
    <ol className="doc-steps">
      <li>
        Open{' '}
        <a className="hand-underline text-ink" href={CLAUDE_CONNECTORS_URL} target="_blank" rel="noreferrer">
          Connectors in Claude
        </a>{' '}
        and sign in if it asks. It is under <strong>Customize</strong>, then{' '}
        <strong>Connectors</strong>. A free Claude account is enough.
      </li>
      <li>
        Press <strong>Add</strong>, then <strong>Add custom connector</strong>. Searching the
        list will not find Akada, so skip that. Paste these two in:
        <CopyField label="Name" value={CONNECTOR_NAME} />
        <CopyField label="Server URL" value={CONNECTOR_URL} />
      </li>
      <li>
        Press <strong>Continue</strong>, leave everything else as it is, and press{' '}
        <strong>Add</strong>. Claude shows a caution first. It is the same one for every
        connector added this way.
      </li>
      <li>
        Press <strong>Connect</strong> beside Akada. Akada opens: type your Akada password
        and press <strong>Allow connection</strong>. You land back in Claude.
      </li>
    </ol>
  );
}
