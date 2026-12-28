'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTimerState } from '@/lib/timer-context';
import ConfirmSheet from './ConfirmSheet';
import { isLogSheetMounted } from './PendingSessionLogSheet';

/**
 * The keys the running clock answers to (P, B, K and R), from anywhere.
 *
 * A sitting is started from a row on Today or Tasks and then the reader goes
 * back to their book. Stopping it meant finding the dock with a mouse, and
 * the timer's own keys (Space, F) only exist on the timer screen, which is
 * the one screen a reader in the middle of a chapter is least likely to be
 * looking at. `P`, `B` and `K` reach the clock from whichever tab is open.
 *
 * `B` takes a break, and it lives here rather than on the timer for the same
 * reason: a reader who wanted to rest from Tasks reached for `P` instead,
 * because it was the key there was, and the rest went down as nothing. On a
 * held block it files the hold as the break it was (see breakStartsAt), so
 * "paused, walked off, came back" can still be put right on the way back.
 *
 * `R` asks before it throws anything away. Once a break has gone by it
 * offers two answers: this block back to zero with the blocks before it
 * kept, or the whole sitting over.
 *
 * `P` is the dock's left button and does exactly what it does: on a break it
 * ends it and sets out the next block held, otherwise it holds the clock or lets it go again. `K` is
 * the dock's right button: it ends the sitting and the log sheet opens on the
 * spot, because every tab already carries one. On the few screens that do not
 * (the legal pages, onboarding, auth) it opens the timer instead, so the key
 * never ends a sitting with nothing to show for it.
 *
 * Mounted in the root layout rather than in a screen, so "any tab" means any
 * tab. It binds nothing at all unless a sitting is actually running, which is
 * the same rule the rest of the app follows: a key that does nothing is worse
 * than no key.
 */
/**
 * The page blinks once when `P` lands. The key is pressed with the eyes on
 * the book, not on the dock, so without it there was no telling whether the
 * clock heard. Two lids of paper come in from the top and bottom edges, soft
 * where they meet, close fast and open a touch slower, the way an eye does.
 * It catches no clicks, and a second press mid-blink starts it over.
 */
function blinkPage() {
  document.querySelector('.page-blink')?.remove();
  const lids = document.createElement('div');
  lids.className = 'page-blink';
  lids.setAttribute('aria-hidden', 'true');
  lids.addEventListener('animationend', () => lids.remove(), { once: true });
  document.body.appendChild(lids);
}

export default function TimerHotkeys() {
  const router = useRouter();
  const onTimer = usePathname() === '/timer';
  const { active, onBreak, endBreak, startBreak, pause, resume, stop, cancel, start, restartBlock } = useTimerState();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingFinish, setConfirmingFinish] = useState(false);

  useEffect(() => {
    if (!active) return;

    function onKey(event: KeyboardEvent) {
      // ⌘P is print and ⌘K is the browser's own. A chord belongs to whoever
      // the reader thinks they are talking to, and it is not this.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // A held key is one instruction, not forty.
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable=true]')) return;

      const key = event.key.toLowerCase();
      if (key === 'p') {
        event.preventDefault();
        blinkPage();
        // The dock's left button, to the letter: resting means end the break.
        if (onBreak) endBreak();
        else if (active?.isPaused) resume();
        else pause();
      } else if (key === 'b') {
        // Nothing to do on a break: a second one is not a thing, and ending
        // this one is P's.
        if (onBreak) return;
        event.preventDefault();
        blinkPage();
        startBreak();
      } else if ((key === 'k' || key === 'r') && document.querySelector('[aria-modal="true"]')) {
        // Both ask a question, and never on top of a sheet already asking one.
        return;
      } else if (key === 'k') {
        // The timer screen answers it there, the same way it answers F.
        if (onTimer) return;
        // Ends the sitting, so it asks first.
        event.preventDefault();
        setConfirmingFinish(true);
      } else if (key === 'r') {
        // Throws the sitting away, so it asks first. The key only opens the
        // question; the sheet's own button is what does it.
        event.preventDefault();
        setConfirmingReset(true);
      }
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onBreak, onTimer, endBreak, startBreak, pause, resume]);

  // Once a break has gone by, a reset can go back to where it ended rather
  // than throwing the blocks already done away with this one. On a break
  // there is no block to go back to, so it is the whole sitting or nothing.
  const afterBreak = active?.phase === 'focus' && active.segments.length > 0;

  function resetBlock() {
    setConfirmingReset(false);
    restartBlock();
  }

  function resetSitting() {
    setConfirmingReset(false);
    // Cancel and start in one go, so no screen sees the gap between them and
    // sends the reader home.
    if (!active) return;
    const { courseId, taskId, targetSeconds } = active;
    cancel();
    start(courseId, taskId, targetSeconds);
  }

  return (
    <>
      <ConfirmSheet
        open={confirmingReset && !!active}
        title={afterBreak ? 'Start what again?' : 'Start this session again?'}
        body={
          afterBreak
            ? 'Start this block again and keep the blocks before it, or start the whole session again. A whole session that you start again is not saved.'
            : "The time so far will not be saved. The timer starts again from zero."
        }
        confirmLabel={afterBreak ? 'This block' : 'Reset'}
        cancelLabel="Keep going"
        altLabel={afterBreak ? 'Whole session' : undefined}
        onAlt={afterBreak ? resetSitting : undefined}
        onCancel={() => setConfirmingReset(false)}
        onConfirm={afterBreak ? resetBlock : resetSitting}
      />
      <ConfirmSheet
        open={confirmingFinish && !!active}
        title="Finish this session?"
        body="The timer stops, then you can save the session."
        confirmLabel="Finish"
        cancelLabel="Keep going"
        onCancel={() => setConfirmingFinish(false)}
        onConfirm={() => {
          setConfirmingFinish(false);
          stop();
          if (!isLogSheetMounted()) router.push('/timer');
        }}
      />
    </>
  );
}
