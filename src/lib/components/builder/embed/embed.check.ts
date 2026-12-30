// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/embed/embed.check.ts
import assert from 'node:assert/strict';
import {
 canonical,
 emptyDraft,
 exportJson,
 fromEmbed,
 fromLocalInput,
 limitProblems,
 limits,
 linkKind,
 linkProblem,
 newField,
 parseColor,
 parseEmbedJson,
 toEmbed,
 toLocalInput,
 totalLength
} from './embed.js';

const blank = '​';

// An empty draft is an empty embed.
assert.deepEqual(toEmbed(emptyDraft()), {});

// Every part, with placeholders left exactly as typed, also where a link or image is expected.
const full = {
 ...emptyDraft(),
 authorName: '{{username}}',
 authorIcon: '{{useravatar}}',
 authorUrl: 'https://example.com/u/{{userid}}',
 title: 'Welcome {{ user }}',
 url: 'https://example.com',
 description: 'Line one\n{{server}} has {{membercount}} members  ',
 color: '#E0A48F',
 thumbnail: ' {{servericon}} ',
 image: '{{gif}}',
 footerText: 'Footer',
 footerIcon: 'https://example.com/i.png',
 timestamp: '2026-12-06T10:00:00.000Z',
 fields: [
  { ...newField(), name: 'A', value: '{{prize}}', inline: true },
  { ...newField(), name: '', value: '', inline: false }
 ]
};
const embed = toEmbed(full);
assert.deepEqual(embed, {
 author: {
  name: '{{username}}',
  icon_url: '{{useravatar}}',
  url: 'https://example.com/u/{{userid}}'
 },
 title: 'Welcome {{ user }}',
 url: 'https://example.com',
 description: 'Line one\n{{server}} has {{membercount}} members  ',
 color: 0xe0a48f,
 fields: [
  { name: 'A', value: '{{prize}}', inline: true },
  { name: blank, value: blank, inline: false }
 ],
 thumbnail: { url: '{{servericon}}' },
 image: { url: '{{gif}}' },
 footer: { text: 'Footer', icon_url: 'https://example.com/i.png' },
 timestamp: '2026-12-06T10:00:00.000Z'
});

// JSON out and back in gives the same embed: what Copy JSON writes, Paste JSON reads.
const pasted = parseEmbedJson(exportJson(full));
assert.ok(pasted.ok);
assert.deepEqual(toEmbed(pasted.draft), embed);
assert.equal(pasted.draft.fields[1].name, '', 'the stored zero-width space reads back as empty');
assert.equal(canonical(embed), JSON.stringify(embed));
assert.equal(canonical(null), '{}');

// An icon alone still needs the name Discord requires.
assert.deepEqual(
 toEmbed({ ...emptyDraft(), authorIcon: '{{useravatar}}', footerIcon: 'https://x.test/i.png' }),
 {
  author: { name: blank, icon_url: '{{useravatar}}' },
  footer: { text: blank, icon_url: 'https://x.test/i.png' }
 }
);

// The three shapes the bot's import accepts.
const one = { title: 'T', color: 255 };
for (const shape of [
 one,
 [one, { title: 'second' }],
 { content: 'hi', embeds: [one], components: [{ type: 1 }] }
]) {
 const result = parseEmbedJson(JSON.stringify(shape));
 assert.ok(result.ok);
 assert.deepEqual(toEmbed(result.draft), one);
}
// Parts Discord adds to a sent embed are dropped, the editable ones kept.
const sent = parseEmbedJson(
 JSON.stringify({
  type: 'rich',
  title: 'T',
  image: { url: 'https://x.test/a.png', proxy_url: 'p', width: 1 }
 })
);
assert.ok(sent.ok);
assert.deepEqual(toEmbed(sent.draft), { title: 'T', image: { url: 'https://x.test/a.png' } });

const refused = (text: string) => {
 const result = parseEmbedJson(text);
 assert.equal(result.ok, false, text);
 return result.ok ? '' : result.message;
};
assert.match(refused('{not json'), /not valid JSON/);
assert.match(refused('"text"'), /no embed/);
assert.match(refused('[]'), /no embed/);
assert.match(refused('{"embeds":[]}'), /no embed/);
assert.match(refused('{"title":"T","color":"#ff0000"}'), /colour/);
assert.match(refused('{"title":"T","timestamp":"{{time}}"}'), /timestamp/);
assert.match(refused('[{"type":17,"components":[]}]'), /Components V2/);
assert.match(refused('{"flags":32768,"components":[{"type":10,"content":"x"}]}'), /Components V2/);
assert.match(refused('{"type":10,"content":"x"}'), /Components V2/);

// Limits count the raw text, placeholders included.
assert.deepEqual(limitProblems(full), []);
assert.equal(totalLength({ ...emptyDraft(), title: '{{user}}', footerText: 'ab' }), 10);
const long = {
 ...emptyDraft(),
 title: 'x'.repeat(limits.title + 1),
 description: 'x'.repeat(limits.description),
 fields: Array.from({ length: limits.fields + 1 }, () => ({
  ...newField(),
  name: 'n',
  value: 'x'.repeat(100)
 }))
};
assert.deepEqual(limitProblems(long), [
 'The title has 257 characters. The limit is 256.',
 'There are 26 fields. The limit is 25.',
 `The whole embed has ${257 + 4096 + 26 * 101} characters. The limit is 6000.`
]);
assert.deepEqual(
 limitProblems({ ...emptyDraft(), fields: [{ ...newField(), value: 'x'.repeat(1025) }] }),
 ['The value of field 1 has 1025 characters. The limit is 1024.']
);

// Links: a placeholder never counts as a broken link, and never as something to load.
assert.equal(linkKind(''), 'none');
assert.equal(linkKind('{{useravatar}}'), 'placeholder');
assert.equal(linkKind('https://x.test/{{userid}}.png'), 'placeholder');
assert.equal(linkKind('https://x.test/a.png'), 'link');
assert.equal(linkKind('javascript:alert(1)'), 'invalid');
assert.equal(linkKind('not a link'), 'invalid');
assert.equal(linkProblem(''), false);
assert.equal(linkProblem(' {{gif}} '), false);
assert.equal(linkProblem('https://x.test/{{userid}}.png'), false);
assert.equal(linkProblem('https://x.test/a.png'), false);
assert.equal(linkProblem('{{gif}} and more'), true);
assert.equal(linkProblem('ftp://x.test'), true);
assert.equal(linkProblem('example.com'), true);
// In a person's own embed nothing fills in a placeholder: on its own it is no link.
assert.equal(linkKind('{{gif}}', true), 'invalid');
assert.equal(linkProblem('{{gif}}', true), true);
assert.equal(linkProblem('https://x.test/{{userid}}.png', true), false);
assert.equal(linkProblem('', true), false);

assert.equal(parseColor('E0A48F'), '#e0a48f');
assert.equal(parseColor(' #e0a48f '), '#e0a48f');
assert.equal(parseColor('#fff'), null);
assert.equal(parseColor('red'), null);
assert.equal(fromEmbed({ color: 255 }).color, '#0000ff');
assert.equal(fromEmbed({ color: -1 }).color, '');

// The date input shows local time and gives the same instant back.
const iso = '2026-12-06T10:15:00.000Z';
assert.match(toLocalInput(iso), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
assert.equal(fromLocalInput(toLocalInput(iso)), iso);
assert.equal(toLocalInput(''), '');
assert.equal(fromLocalInput(''), '');

console.log('embed: ok');
