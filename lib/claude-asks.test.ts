import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOutlinePrompt, notePrompt, outlinePrompt, quizPrompt } from './claude-asks';

test('an outline message asks for the deadlines and the grading, in words a student can read', () => {
  for (const codes of [['ECON 100'], ['ECON 100', 'SS 100'], []]) {
    const message = outlinePrompt(codes);
    assert.match(message, /every quiz, assignment, reading and exam, with its date and what it is worth/);
    assert.match(message, /how the course is graded/);
    assert.match(message, /Don't guess/);
    // No tool names, no raw ids: this is read by the student before it is sent.
    assert.doesNotMatch(message, /_|\bid\b|[0-9a-f]{8}-/);
    assert.ok(isOutlinePrompt(message));
  }
});

test('it names the course only when there is one to name', () => {
  assert.match(outlinePrompt(['ECON 100']), /this ECON 100 outline/);
  assert.doesNotMatch(outlinePrompt(['ECON 100', 'SS 100']), /ECON|SS 100/);
});

test('the other messages are not taken for it', () => {
  assert.ok(!isOutlinePrompt(notePrompt('ECON 100')));
  assert.ok(!isOutlinePrompt(quizPrompt(null)));
});
