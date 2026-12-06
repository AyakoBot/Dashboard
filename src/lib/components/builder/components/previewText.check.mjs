// Runnable check of previewText.ts: `node src/lib/components/builder/components/previewText.check.mjs`
import assert from 'node:assert/strict';
import { previewBlocks } from './previewText.ts';

// Stands in for the shared splitPlaceholders.
const split = (text) =>
 text
  .split(/({{\s?\w+\s?}})/)
  .filter(Boolean)
  .map((part) => ({ text: part, placeholder: /^{{\s?(\w+)\s?}}$/.exec(part)?.[1] ?? null }));

const blocks = (text) => previewBlocks(text, split);
const texts = (text) => blocks(text)[0].spans.map((span) => span.text);

assert.deepEqual(
 blocks('# Title\n-# small\n> quote\n- item\nplain').map((block) => block.kind),
 ['h1', 'sub', 'quote', 'item', 'line']
);

// A placeholder keeps the style around it and is marked.
const [welcome] = blocks('**Welcome {{user}}** to *{{server}}*');
assert.deepEqual(
 welcome.spans.map((span) => [span.text, span.placeholder, Boolean(span.bold), Boolean(span.italic)]),
 [
  ['Welcome ', false, true, false],
  ['{{user}}', true, true, false],
  [' to ', false, false, false],
  ['{{server}}', true, false, true]
 ]
);

// Underscores inside a placeholder or a word are no italics, and nothing is lost.
assert.deepEqual(texts('{{user_id}} and {{server_id}}'), ['{{user_id}}', ' and ', '{{server_id}}']);
assert.deepEqual(texts('snake_case_name'), ['snake_case_name']);
assert.deepEqual(texts('5 * 3'), ['5 * 3']);

// Code keeps its content as typed; nested marks combine.
assert.deepEqual(texts('`**x**`'), ['**x**']);
const [nested] = blocks('**bold and _both_**');
assert.equal(nested.spans.at(-1).bold && nested.spans.at(-1).italic, true);

// Markup is text, never HTML.
assert.deepEqual(texts('<img src=x onerror=alert(1)>'), ['<img src=x onerror=alert(1)>']);
assert.deepEqual(blocks(''), [{ kind: 'line', spans: [] }]);

console.log('previewText.ts ok');
