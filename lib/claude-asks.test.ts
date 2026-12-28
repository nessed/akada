import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOutlinePrompt, isQuizPrompt, missedPrompt, notePrompt, outlinePrompt, quizPrompt, weakPointsPrompt } from './claude-asks';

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

test('the weak points message names the course and each point, with no ids or tool names', () => {
  const message = weakPointsPrompt('ECON 100', [
    { summary: 'Mixes up GDP and GNP', section: '1.3', pageRef: 'p.22' },
    { summary: 'Drops the minus sign', section: '', pageRef: '' },
  ]);
  assert.match(message, /ECON 100/);
  assert.match(message, /1\. Mixes up GDP and GNP \(section 1\.3, p\.22\)/);
  assert.match(message, /2\. Drops the minus sign\n/);
  assert.match(message, /Tie every question to the weak point it tests/);
  assert.doesNotMatch(message, /_|\bid\b|[0-9a-f]{8}-/);
});

test('the sheet watches for a quiz only when a quiz was asked for', () => {
  const point = { summary: 'Mixes up GDP and GNP', section: '', pageRef: '' };
  for (const message of [quizPrompt(null), quizPrompt('ECON 100'), weakPointsPrompt('ECON 100', [point])]) {
    assert.ok(isQuizPrompt(message));
  }
  for (const message of [outlinePrompt([]), notePrompt(null), missedPrompt('Elasticity')]) {
    assert.ok(!isQuizPrompt(message));
  }
});
