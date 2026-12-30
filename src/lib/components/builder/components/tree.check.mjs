// Runnable check of tree.ts: `node src/lib/components/builder/components/tree.check.mjs`
// (Node 23.6 or newer strips the types itself). Prints "tree.ts ok" or throws.
import assert from 'node:assert/strict';
import {
 addableInside,
 addNode,
 bindingChoices,
 bindingOf,
 blockReason,
 canon,
 countComponents,
 exportJson,
 fileRefs,
 getNode,
 importJson,
 isInteractive,
 issues,
 limits,
 moveNode,
 placements,
 removeNode,
 restyleButton,
 sendBlock,
 setAccessory,
 shapeError,
 style,
 T
} from './tree.ts';

const checks = { isPlaceholder: (value) => /^{{\s?\w+\s?}}$/.test(value), bindings: null };
const ok = (result) => {
 assert.equal(result.ok, true, result.message);
 return result;
};
const messages = (tree, with_ = checks) => issues(tree, with_).map((issue) => issue.message);

// A button at the top gets its own row, and the path points at the button.
let step = ok(addNode([], '', 'button'));
assert.equal(step.path, '0.0');
assert.equal(step.tree[0].type, T.Row);
assert.equal(step.tree[0].components[0].custom_id, 'c-button-1');

// A row takes five buttons and then is full. Custom IDs stay unique.
let tree = step.tree;
for (let i = 0; i < 4; i += 1) tree = ok(addNode(tree, '0', 'button')).tree;
assert.equal(tree[0].components.length, limits.rowButtons);
assert.equal(new Set(tree[0].components.map((button) => button.custom_id)).size, 5);
assert.deepEqual(addableInside(tree, '0'), []);
assert.equal(addNode(tree, '0', 'button').ok, false);
assert.equal(addNode(tree, '0', 'text').ok, false);

// A select fills its row alone.
step = ok(addNode([], '', 'stringSelect'));
assert.deepEqual(addableInside(step.tree, '0'), []);

// Containers take everything but containers. Sections take three texts.
tree = ok(addNode([], '', 'container')).tree;
assert.equal(addableInside(tree, '0').includes('container'), false);
step = ok(addNode(tree, '0', 'sectionButton'));
assert.equal(step.path, '0.1');
tree = ok(addNode(step.tree, '0.1', 'text')).tree;
tree = ok(addNode(tree, '0.1', 'text')).tree;
assert.equal(addNode(tree, '0.1', 'text').ok, false);
assert.equal(getNode(tree, '0.1.a').type, T.Button);
assert.equal(countComponents(tree), 7);

// Removing: the accessory stays, the last text of a section stays, an emptied parent goes.
assert.equal(removeNode(tree, '0.1.a').ok, false);
tree = ok(removeNode(tree, '0.1.2')).tree;
tree = ok(removeNode(tree, '0.1.1')).tree;
assert.equal(removeNode(tree, '0.1.0').ok, false);
const lone = ok(addNode([], '', 'button')).tree;
assert.deepEqual(ok(removeNode(lone, '0.0')).tree, []);

// Moving: a lone button moves with its row; the edge refuses.
tree = ok(addNode(ok(addNode([], '', 'text')).tree, '', 'button')).tree;
step = ok(moveNode(tree, '1.0', -1));
assert.equal(step.path, '0.0');
assert.equal(step.tree[0].type, T.Row);
assert.equal(moveNode(step.tree, '0.0', -1).ok, false);

// Places to add: inside a container, after the selection, at the end. A select's row is full,
// so "after" a select means after its row; "after" an accessory means after its section.
tree = ok(addNode(ok(addNode([], '', 'container')).tree, '0', 'stringSelect')).tree;
assert.deepEqual(placements(tree, null), [{ where: 'end', parent: '', anchor: '' }]);
assert.deepEqual(
 placements(tree, '0').map((place) => place.where),
 ['inside', 'after', 'end']
);
assert.deepEqual(placements(tree, '0.1.0')[0], { where: 'after', parent: '0', index: 2, anchor: '0.1' });
step = ok(addNode(tree, '0', 'text', 1));
assert.equal(step.path, '0.1');
assert.equal(step.tree[0].components[2].type, T.Row);
tree = ok(addNode([], '', 'sectionButton')).tree;
assert.deepEqual(placements(tree, '0.a')[0], { where: 'after', parent: '', index: 1, anchor: '0' });
assert.deepEqual(placements(tree, '0.0')[0], { where: 'after', parent: '0', index: 1, anchor: '0.0' });

// The accessory swaps between button and thumbnail.
tree = ok(addNode([], '', 'sectionThumbnail')).tree;
assert.equal(getNode(tree, '0.a').type, T.Thumbnail);
tree = ok(setAccessory(tree, '0', 'button')).tree;
assert.equal(getNode(tree, '0.a').type, T.Button);

// Limits: 40 components, 4000 characters of text.
tree = [];
for (let i = 0; i < limits.components; i += 1) tree = ok(addNode(tree, '', 'separator')).tree;
assert.equal(addNode(tree, '', 'text').ok, false);
assert.deepEqual(addableInside(tree, ''), []);
assert.equal(addNode([{ type: T.Text, content: 'x'.repeat(3998) }], '', 'text').ok, false);
assert.equal(messages([{ type: T.Text, content: 'x'.repeat(4001) }]).length, 2);

// Styles: a link has a URL and no custom ID, and back.
const button = { type: T.Button, style: style.Secondary, custom_id: 'c-button-1', label: 'Go' };
restyleButton([], button, style.Link);
assert.equal(button.custom_id, undefined);
assert.equal(typeof button.url, 'string');
restyleButton([], button, style.Danger);
assert.equal(button.url, undefined);
assert.equal(button.custom_id, 'c-button-1');

// Media: a link or one whole placeholder. Nothing rewrites the placeholder.
const media = (url) => [{ type: T.Gallery, items: [{ media: { url } }] }];
assert.deepEqual(messages(media('{{useravatar}}')), []);
assert.deepEqual(messages(media('https://example.com/a.png')), []);
assert.equal(messages(media('see {{useravatar}}')).length, 1);
assert.equal(messages(media('')).length, 1);
assert.equal(exportJson(media('{{gif}}')), '[{"type":12,"items":[{"media":{"url":"{{gif}}"}}]}]');

// Custom IDs: unique, selects need the prefix, buttons may be bound.
const row = (...components) => ({ type: T.Row, components });
const plain = (custom_id) => ({ type: T.Button, style: 1, label: 'A', custom_id });
assert.equal(messages([row(plain('c-a'), plain('c-a'))]).length, 1);
assert.deepEqual(messages([row(plain('tickets/open_12'))]), []);
assert.equal(messages([row({ type: T.RoleSelect, custom_id: 'roles' })]).length, 1);

const bindings = [
 {
  setting: 'ticketing',
  name: 'Tickets',
  actions: [
   {
    route: 'tickets/open',
    label: 'Open a ticket',
    choices: [
     { label: 'Support', value: '12' },
     { label: 'Broken', value: 'a_b' }
    ]
   },
   { route: 'tickets/close', label: 'Close' }
  ]
 }
];
assert.equal(bindingOf(bindings, 'tickets/open_12'), 'Tickets: Open a ticket (Support)');
assert.equal(bindingOf(bindings, 'tickets/open'), null);
assert.equal(bindingOf(bindings, 'tickets/close'), 'Tickets: Close');
assert.equal(bindingOf(bindings, 'tickets/close_1'), null);
assert.equal(bindingOf(bindings, 'c-button-1'), null);
assert.deepEqual(
 bindingChoices(bindings)[0].options.map((option) => option.customId),
 ['tickets/open_12', 'tickets/close']
);
assert.deepEqual(messages([row(plain('tickets/open_12'))], { ...checks, bindings }), []);
assert.equal(messages([row(plain('foreign'))], { ...checks, bindings }).length, 1);

// Select numbers and choices.
const select = (extra) => [
 row({ type: T.StringSelect, custom_id: 'c-s', options: [{ label: 'A', value: 'a' }], ...extra })
];
assert.deepEqual(messages(select({})), []);
assert.equal(messages(select({ max_values: 2 })).length, 1);
assert.equal(messages(select({ min_values: 2 })).length, 1);
assert.equal(messages(select({ options: [] })).length, 1);

// Import: the three accepted forms, ids stripped, uploads dropped, markers decoded.
const text = { type: T.Text, content: 'Hi {{user}}', id: 7 };
for (const form of [[text], { components: [text] }, text]) {
 const read = importJson(JSON.stringify(form), null);
 assert.equal(read.ok, true);
 assert.deepEqual(read.tree, [{ type: T.Text, content: 'Hi {{user}}' }]);
}
assert.equal(importJson('{', null).ok, false);
assert.equal(importJson('{"embeds":[{}]}', null).ok, false);
assert.equal(importJson('[{"type":99}]', null).ok, false);
assert.equal(importJson('[{"type":2,"style":1,"label":"A","custom_id":"c-a"}]', null).ok, false);

const pasted = importJson(
 JSON.stringify([
  { type: T.File, file: { url: 'attachment://a.txt' } },
  {
   type: T.Gallery,
   items: [
    { media: { url: 'attachment://a.png' } },
    { media: { url: 'https://cdn.discordapp.com/embed/avatars/0.png?placeholder=useravatar' } }
   ]
  },
  row(plain('foreign'), { ...plain('tickets/open_12'), label: 'B' }),
  row({ type: T.UserSelect, custom_id: 'who' })
 ]),
 bindings
);
assert.equal(pasted.ok, true);
assert.equal(pasted.dropped, 2);
assert.equal(pasted.tree[0].items[0].media.url, '{{useravatar}}');
assert.deepEqual(
 pasted.tree[1].components.map((child) => child.custom_id),
 ['c-foreign', 'tickets/open_12']
);
assert.equal(pasted.tree[2].components[0].custom_id, 'c-who');
// Without bindings a button's foreign ID is kept: it may be bound.
assert.equal(importJson(JSON.stringify([row(plain('foreign'))]), null).tree[0].components[0].custom_id, 'foreign');
assert.equal(
 importJson(
  JSON.stringify([
   { type: T.Section, components: [text], accessory: { type: T.Thumbnail, media: { url: 'attachment://a.png' } } }
  ]),
  null
 ).ok,
 false
);

// Export and import agree.
tree = ok(addNode(ok(addNode([], '', 'container')).tree, '0', 'sectionThumbnail')).tree;
getNode(tree, '0.1.a').media.url = '{{servericon}}';
const back = importJson(exportJson(tree), null);
assert.equal(back.ok, true);
assert.deepEqual(back.tree, tree);

// Shape and key order.
assert.equal(shapeError(tree), null);
assert.notEqual(shapeError([{ type: T.Row }]), null);
assert.notEqual(shapeError({}), null);
assert.equal(canon({ b: 1, a: [{ d: 1, c: 2 }] }), canon({ a: [{ c: 2, d: 1 }], b: 1 }));
assert.notEqual(canon([1, 2]), canon([2, 1]));

// Files: only where the send carries them, and only the ones that are attached.
const withFile = [{ type: T.Gallery, items: [{ media: { url: 'attachment://a.png' } }] }];
assert.match(messages(withFile)[0], /saved message cannot carry files/);
assert.deepEqual(messages(withFile, { ...checks, noFiles: 'Not here.' }), ['Not here. Use a link to the image.']);
assert.deepEqual(messages(withFile, { ...checks, files: ['a.png'] }), []);
assert.match(messages(withFile, { ...checks, files: ['b.png'] })[0], /No attached file is called a\.png/);
// A raw send has nobody to turn an image placeholder into a picture.
const withToken = [{ type: T.Gallery, items: [{ media: { url: '{{useravatar}}' } }] }];
assert.deepEqual(messages(withToken), []);
assert.match(messages(withToken, { ...checks, raw: true })[0], /placeholder cannot stand for an image/);
// Pasted for a send, file references and File components stay. A saved design loses both.
const pdf = { type: T.File, file: { url: 'attachment://a.pdf' } };
const uploads = JSON.stringify([...withFile, pdf]);
assert.deepEqual(importJson(uploads, null), { ok: true, tree: [], dropped: 2 });
assert.deepEqual(importJson(uploads, null, true), { ok: true, tree: [...withFile, pdf], dropped: 0 });

// The File component: on offer only where files go out, at the top and in a container.
assert.equal(addableInside([], '').includes('file'), false);
assert.equal(addNode([], '', 'file').ok, false);
const box = ok(addNode([], '', 'container')).tree;
assert.equal(addableInside(box, '0', true).includes('file'), true);
const filed = ok(addNode(box, '0', 'file', undefined, true));
assert.deepEqual(getNode(filed.tree, filed.path), { type: T.File, file: { url: '' } });
assert.equal(shapeError([pdf]), null);
assert.notEqual(shapeError([{ type: T.File }]), null);
// It shows an attached file and nothing else, and no saved design carries one.
assert.deepEqual(messages([pdf]), ['A saved message cannot carry files. Remove this component.']);
assert.deepEqual(messages([pdf], { ...checks, files: ['a.pdf'] }), []);
assert.match(messages([pdf], { ...checks, files: [] })[0], /No attached file is called a\.pdf/);
assert.match(
 messages([{ type: T.File, file: { url: 'https://a.b/c.pdf' } }], { ...checks, files: [] })[0],
 /takes no link/
);

// What holds a save back: everything the API refuses, and no advice.
const advised = issues(withToken, { ...checks, notMedia: () => 'useravatar' });
assert.equal(advised.length, 1);
assert.equal(advised[0].advice, true);
assert.equal(blockReason(advised, 'saved'), null);
assert.equal(blockReason(issues([pdf], checks), 'saved'), 'A saved message cannot carry files. Remove this component.');
assert.match(blockReason(issues([pdf, pdf], checks), 'saved'), /^2 places need attention before this can be saved/);
assert.equal(blockReason([], 'saved'), null);

// The files a message shows, a section's thumbnail included.
assert.deepEqual(
 fileRefs([
  ...withFile,
  ...withToken,
  { type: T.Section, components: [text], accessory: { type: T.Thumbnail, media: { url: 'attachment://b.png' } } },
  pdf
 ]),
 ['a.png', 'b.png', 'a.pdf']
);

// Sending: an empty design and a flagged one are held back, a clean one goes.
assert.match(sendBlock([], []), /no components/);
const clean = [{ type: T.Text, content: 'Hi {{user}}' }];
assert.equal(sendBlock(clean, issues(clean, checks)), null);
const blank = [{ type: T.Text, content: '' }];
assert.equal(sendBlock(blank, issues(blank, checks)), issues(blank, checks)[0].message);
assert.match(sendBlock([...blank, ...blank], issues([...blank, ...blank], checks)), /^2 places/);
// Only a custom ID makes a message interactive: a link button does not.
assert.equal(isInteractive([row({ type: T.Button, style: style.Link, label: 'A', url: 'https://a.b' })]), false);
assert.equal(isInteractive([row(plain('c-x'))]), true);
assert.equal(isInteractive([row({ type: T.RoleSelect, custom_id: 'c-r' })]), true);

// A person's own design: link buttons only, no selects, no placeholders.
const own = { isPlaceholder: () => false, bindings: null, linksOnly: true };
assert.deepEqual(
 addableInside([], '', false, true).filter((kind) => /select|button/i.test(kind)),
 ['sectionButton', 'button']
);
assert.equal(addNode([], '', 'roleSelect', undefined, false, true).ok, false);
const linked = ok(addNode([], '', 'button', undefined, false, true));
assert.deepEqual(getNode(linked.tree, linked.path), { type: T.Button, style: style.Link, url: '', label: 'Button' });
assert.match(messages(linked.tree, own)[0], /needs a link/);
getNode(linked.tree, linked.path).url = 'https://a.b';
assert.deepEqual(messages(linked.tree, own), []);
const side = ok(setAccessory(ok(addNode([], '', 'sectionThumbnail')).tree, '0', 'button', true)).tree;
assert.equal(getNode(side, '0.a').style, style.Link);
assert.deepEqual(messages([row(plain('c-x'))], own), ['Your own messages can only have buttons with a link.']);
assert.deepEqual(messages([row({ type: T.RoleSelect, custom_id: 'c-r' })], own), [
 'Your own messages cannot have a select menu. Remove it.'
]);
assert.deepEqual(messages(withToken, own), ['An image needs a link that starts with http:// or https://.']);

console.log('tree.ts ok');
