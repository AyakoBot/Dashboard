// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/shared/placeholders.check.ts
import assert from 'node:assert/strict';
import {
 isPlaceholder,
 loadPlaceholders,
 notMediaPlaceholder,
 splitPlaceholders,
 unknownPlaceholders,
 type PlaceholderGroup
} from './placeholders.js';

assert.deepEqual(splitPlaceholders('Hi {{user}}, welcome to {{ server }}!'), [
 { text: 'Hi ', placeholder: null },
 { text: '{{user}}', placeholder: 'user' },
 { text: ', welcome to ', placeholder: null },
 { text: '{{ server }}', placeholder: 'server' },
 { text: '!', placeholder: null }
]);
assert.deepEqual(splitPlaceholders(''), []);
assert.deepEqual(splitPlaceholders('{{gif}}'), [{ text: '{{gif}}', placeholder: 'gif' }]);
// Not tokens for the bot either: empty braces, two spaces, a space inside the name.
for (const plain of ['{{}}', '{{  user }}', '{{us er}}', '{user}', 'a }} b {{']) {
 assert.deepEqual(splitPlaceholders(plain), [{ text: plain, placeholder: null }]);
}
// Joining the parts gives the text back, so nothing is stripped or escaped.
const raw = 'x{{a}}{{b}} y {{ c}}\n{{d';
assert.equal(
 splitPlaceholders(raw)
  .map((p) => p.text)
  .join(''),
 raw
);

const welcome: PlaceholderGroup = {
 setting: 'welcome',
 name: 'Welcome',
 placeholders: ['user', 'server']
};
assert.deepEqual(unknownPlaceholders('{{user}} {{prize}} {{prize}} {{User}}', welcome), [
 'prize',
 'User'
]);
assert.deepEqual(unknownPlaceholders('{{user}} in {{server}}', welcome), []);
assert.deepEqual(unknownPlaceholders('{{prize}}', null), []);

assert.equal(isPlaceholder(' {{useravatar}} '), true);
assert.equal(isPlaceholder('https://x.test/{{userid}}'), false);
assert.equal(isPlaceholder('{{a}}{{b}}'), false);

const reply = (status: number, body: unknown) =>
 (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
assert.deepEqual(await loadPlaceholders('1', reply(200, [welcome])), [welcome]);
assert.equal(await loadPlaceholders('1', reply(404, { message: 'Not Found' })), null);
assert.equal(await loadPlaceholders('1', reply(200, [{ setting: 'welcome' }])), null);
assert.equal(await loadPlaceholders('1', reply(200, { welcome: ['user'] })), null);
assert.equal(
 await loadPlaceholders('1', (async () => {
  throw new Error('offline');
 }) as unknown as typeof fetch),
 null
);

// Only a whole-value placeholder the feature cannot turn into an image is reported.
const media: PlaceholderGroup = { setting: 'welcome', name: 'Welcome', placeholders: ['user', 'gif'], media: ['gif'] };
assert.equal(notMediaPlaceholder('{{user}}', media), 'user');
assert.equal(notMediaPlaceholder('{{gif}}', media), null);
assert.equal(notMediaPlaceholder('https://x/{{user}}', media), null);
assert.equal(notMediaPlaceholder('{{user}}', { ...media, media: undefined }), null);
assert.equal(notMediaPlaceholder('{{user}}', null), null);

console.log('placeholders: ok');
