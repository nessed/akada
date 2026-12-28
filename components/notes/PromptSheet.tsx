'use client';

import { useState } from 'react';
import Sheet from './Sheet';
import Icon from './Icon';
import { FORMAT_PROMPT } from '@/lib/notes/prompt';
import { notePrompt } from '@/lib/claude-asks';
import { useClaudeSheet } from '@/components/claude/ClaudeSheet';

/**
 * The prompt a reader hands their own AI. Copy it, paste it into the chat
 * with a summary or a lecture's notes, then paste the answer back here.
 */
export default function PromptSheet({ onClose, onPasteAnswer }: { onClose: () => void; onPasteAnswer: () => void }) {
  const claude = useClaudeSheet();
  const [copied, setCopied] = useState(false);
  const [showing, setShowing] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(FORMAT_PROMPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowing(true);
    }
  };

  return (
    <Sheet title="Use another AI app" onClose={onClose}>
      <ol className="prompt-steps">
        <li>Copy the prompt.</li>
        <li>Paste it into ChatGPT, Claude or another AI app. Add your own notes under it.</li>
        <li>Copy the answer and paste it back here. Akada turns it into a note.</li>
      </ol>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
        <button type="button" className="btn btn-primary" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          {copied ? 'Copied' : 'Copy prompt'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onPasteAnswer}>
          <Icon name="write" size={16} />
          Paste the answer
        </button>
      </div>
      <p className="set-note" style={{ marginTop: 16 }}>
        Is Claude connected to Akada? Then you can{' '}
        <button
          type="button"
          className="link"
          onClick={() => {
            onClose();
            claude.ask({
              does: 'Claude writes a study note from what you give it and saves it in Akada.',
              prompt: notePrompt(null),
            });
          }}
        >
          ask Claude to save the note
        </button>{' '}
        for you.
      </p>
      <button type="button" className="link" style={{ marginTop: 10 }} onClick={() => setShowing((s) => !s)}>
        {showing ? 'Hide the prompt' : 'Read the prompt'}
      </button>
      {showing && (
        <pre className="prompt-text" tabIndex={0}>{FORMAT_PROMPT}</pre>
      )}
    </Sheet>
  );
}
