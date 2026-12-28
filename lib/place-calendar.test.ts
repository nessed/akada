import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeCalendar } from './place-calendar';

const screen = { top: 0, bottom: 800 };
const field = (top: number) => ({ top, bottom: top + 40 });

test('the calendar goes under its field, or over it near the foot of the screen', () => {
  assert.equal(placeCalendar({ field: field(100), height: 420, ...screen }), 148);
  assert.equal(placeCalendar({ field: field(700), height: 420, ...screen }), 272);
});

test('with no room either side it stays on the screen, month arrows and all', () => {
  for (let top = 0; top <= 760; top += 20) {
    const at = placeCalendar({ field: field(top), height: 420, ...screen });
    assert.ok(at >= 0 && at + 420 <= 800, `field at ${top} put it at ${at}`);
  }
});

test('in a space shorter than the calendar the top is what stays in view', () => {
  assert.equal(placeCalendar({ field: field(300), height: 420, top: 200, bottom: 500 }), 208);
});
