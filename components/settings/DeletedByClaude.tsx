'use client';

import { useState } from 'react';
import { restoreDeletedItem, useDeletedItems } from '@/lib/data-hooks';
import { COURSE_GONE, NOT_KEPT } from '@/lib/data/restore-deleted';
import { DELETED_KEPT_DAYS, DELETED_SHAPE } from '@/lib/deleted-items';
import { useNotice } from '@/components/Notice';
import { SettingGroup } from './SettingsPrimitives';

/** Enough to undo the last thing Claude did without a wall of rows under it. */
const SHOWN = 5;

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** What Claude deleted in the last 30 days. Nothing at all when that is nothing. */
export default function DeletedByClaude() {
  const items = useDeletedItems();
  const { notify } = useNotice();
  const [all, setAll] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  if (items.length === 0) return null;

  async function restore(id: string) {
    setRestoring(id);
    try {
      await restoreDeletedItem(id);
      notify('Restored.');
    } catch (error) {
      const said = error instanceof Error ? error.message : '';
      if (![COURSE_GONE, NOT_KEPT].includes(said)) console.error('Could not restore:', error);
      notify([COURSE_GONE, NOT_KEPT].includes(said) ? said : 'That was not restored. Check your connection and try again.');
    } finally {
      setRestoring(null);
    }
  }

  return (
    <SettingGroup label="Deleted by Claude">
      <p className="m-0 px-[18px] py-3.5 font-serif text-[14px] leading-[1.6] text-ink-soft">
        You can restore these for {DELETED_KEPT_DAYS} days after Claude deletes them.
      </p>
      <ul className="m-0 list-none p-0">
        {(all ? items : items.slice(0, SHOWN)).map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-t border-line-soft py-1.5 pl-[18px] pr-2">
            <span className="min-w-0 flex-1 py-1.5">
              <span className="block break-words text-sm font-medium text-ink">{item.title || 'Untitled'}</span>
              <span className="mt-0.5 block text-[11px] text-muted">
                {[DELETED_SHAPE[item.kind].label, item.courseCode, `deleted ${day(item.deletedAt)}`].filter(Boolean).join(', ')}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void restore(item.id)}
              disabled={restoring !== null}
              aria-label={`Restore ${item.title || 'this'}`}
              className="min-h-11 shrink-0 bg-transparent px-2.5 text-[13px] font-medium text-ink disabled:opacity-50"
            >
              <span className="hand-underline">{restoring === item.id ? 'Restoring' : 'Restore'}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && items.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="min-h-11 w-full border-t border-line-soft bg-transparent px-[18px] text-left text-[13px] font-medium text-ink-soft"
        >
          Show all {items.length}
        </button>
      )}
    </SettingGroup>
  );
}
