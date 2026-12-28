import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownReader } from './MarkdownReader';

const html = (markdown: string) =>
  renderToStaticMarkup(createElement(MarkdownReader, { markdown, collapsedSections: new Set<string>(), onToggleSection: () => {} }));

test('opening a note fetches nothing from another site', () => {
  const out = html([
    '![a graph](https://evil.test/p.png?leak=92) ![](//evil.test/p2.png)',
    '',
    '![by reference][r]',
    '',
    '> [!CHECK] Q',
    '>',
    '> ![inside a callout](https://evil.test/c.png)',
    '',
    '| a |',
    '|---|',
    '| ![in a table](https://evil.test/t.png) |',
    '',
    '[*![inside a link](https://evil.test/l.png)*](https://example.com)',
    '',
    '[^1]',
    '',
    '[^1]: ![in a footnote](https://evil.test/f.png)',
    '',
    '[r]: https://evil.test/r.png',
  ].join('\n'));
  assert.doesNotMatch(out, /<img|<image|srcset|url\(/i);
  // The reader can still go and look, in a new tab.
  assert.match(out, /<a href="https:\/\/evil\.test\/p\.png\?leak=92" target="_blank" rel="noreferrer">Picture: a graph<\/a>/);
  assert.match(out, /<a href="https:\/\/evil\.test\/r\.png"[^>]*>Picture: by reference<\/a>/);
  // Never a link inside a link.
  assert.match(out, /<a href="https:\/\/example\.com"[^>]*><em>Picture: inside a link<\/em><\/a>/);
});

test('a link that leaves the site without naming https opens like any other', () => {
  assert.match(html('[x](//example.com/a)'), /<a href="\/\/example\.com\/a" target="_blank" rel="noreferrer">/);
  assert.doesNotMatch(html('[x](/tasks)'), /target=/);
});

test('nothing in a note runs', () => {
  const out = html([
    '[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](data:text/html,x) [d](vbscript:x)',
    '',
    '<script>alert(1)</script><img src=x onerror=alert(1)>',
    '',
    '$\\href{javascript:alert(1)}{x}$ $\\includegraphics{https://evil.test/k.png}$',
  ].join('\n'));
  assert.doesNotMatch(out, /<script|<img|href="(javascript|data|vbscript)/i);
});
