import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

const store = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
Object.assign(globalThis, { window: { localStorage, addEventListener() {}, removeEventListener() {} } });

/** The account, and everything that was written to it. */
function account(hour: number | null) {
  const writes: { timeZone: string; dayEndingHour?: number }[] = [];
  const row = { hour };
  return {
    writes,
    row,
    readDayEnd: async () => row.hour,
    recordClock: async (clock: { timeZone: string; dayEndingHour?: number }) => {
      writes.push(clock);
      if (clock.dayEndingHour !== undefined) row.hour = clock.dayEndingHour;
    },
  };
}

/** A browser holding `hour`, or one that has never been here. */
async function browser(hour?: number) {
  const { updatePreferences, readPreferences } = await import('./preferences');
  updatePreferences({ dayEndingHour: hour ?? 0 });
  store.clear();
  if (hour !== undefined) updatePreferences({ dayEndingHour: hour });
  return () => readPreferences().dayEndingHour;
}

beforeEach(() => store.clear());

test('a new browser takes the account’s hour and never writes its own', async () => {
  const { syncDayEnd } = await import('./day-end');
  const here = await browser();
  const db = account(8);
  await syncDayEnd(db);
  assert.equal(here(), 8);
  assert.equal(db.row.hour, 8);
  assert.ok(db.writes.every((w) => w.dayEndingHour === undefined));
});

test('changing some other setting is not picking an hour', async () => {
  const { syncDayEnd } = await import('./day-end');
  const { updatePreferences } = await import('./preferences');
  const here = await browser();
  updatePreferences({ paperTone: 'paper' });
  await syncDayEnd(account(8));
  assert.equal(here(), 8);
});

test('a pick in Settings reaches the account, midnight included', async () => {
  const { chooseDayEnd, dayEndUnsent, syncDayEnd } = await import('./day-end');
  const here = await browser(8);
  const db = account(8);
  await syncDayEnd(db);
  chooseDayEnd(0);
  assert.equal(dayEndUnsent(), true);
  await syncDayEnd(db);
  assert.equal(db.row.hour, 0);
  assert.equal(dayEndUnsent(), false);
  // And on the next load it is not undone by the rule for older browsers.
  await syncDayEnd(db);
  assert.equal(here(), 0);
});

test('a pick on one device comes to a device that had another hour', async () => {
  const { syncDayEnd } = await import('./day-end');
  const here = await browser(8);
  const db = account(8);
  await syncDayEnd(db);
  db.row.hour = 0;
  await syncDayEnd(db);
  assert.equal(here(), 0);
});

test('an hour picked before the account kept it is sent up over the 0 the bug wrote', async () => {
  const { syncDayEnd } = await import('./day-end');
  const here = await browser(8);
  const db = account(0);
  await syncDayEnd(db);
  assert.equal(db.row.hour, 8);
  assert.equal(here(), 8);
});

test('an account that never set it stays at midnight', async () => {
  const { syncDayEnd } = await import('./day-end');
  const here = await browser();
  const db = account(0);
  await syncDayEnd(db);
  assert.equal(here(), 0);
  assert.equal(db.row.hour, 0);
});

test('a pick made while the account is being read is kept and sent', async () => {
  const { chooseDayEnd, syncDayEnd } = await import('./day-end');
  const here = await browser();
  const db = account(3);
  const read = db.readDayEnd;
  db.readDayEnd = async () => {
    const hour = await read();
    chooseDayEnd(5);
    return hour;
  };
  await syncDayEnd(db);
  assert.equal(here(), 5);
  assert.equal(db.row.hour, 5);
});

test('signed out, or with a failed send, a pick is not lost', async () => {
  const { chooseDayEnd, dayEndUnsent, syncDayEnd } = await import('./day-end');
  const here = await browser();
  chooseDayEnd(4);
  await syncDayEnd(account(null));
  assert.equal(dayEndUnsent(), true);
  const down = account(0);
  down.recordClock = async () => {
    throw new Error('offline');
  };
  await syncDayEnd(down);
  assert.equal(dayEndUnsent(), true);
  const db = account(0);
  await syncDayEnd(db);
  assert.equal(db.row.hour, 4);
  assert.equal(here(), 4);
});
