// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/embed/api.check.ts
import assert from 'node:assert/strict';
import {
 createEmbed,
 deleteEmbed,
 listEmbeds,
 loadDesign,
 loadUsedBy,
 saveDesign,
 setEmbedField
} from './api.js';

type Sent = { method: string; path: string; body?: unknown };
const sent: Sent[] = [];
/** A stand-in for the /api proxy: records the request and answers with the given status and body. */
const proxy = (status: number, body?: unknown) =>
 (async (url: string, init: RequestInit) => {
  assert.equal(url, '/api');
  assert.equal(init.method, 'POST');
  sent.push(JSON.parse(String(init.body)) as Sent);
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
 }) as unknown as typeof fetch;
const offline = (async () => {
 throw new Error('offline');
}) as unknown as typeof fetch;
const last = () => sent[sent.length - 1];

const schema = {
 setting: 'embed-builder',
 title: 'Saved Embeds',
 multiRow: true,
 groups: [],
 rows: []
};
const design = { id: '9', name: 'Welcome', json: { title: '{{user}}' } };

// The list: paths and bodies as the [setting] page sends them.
assert.deepEqual(await listEmbeds('1', proxy(200, schema)), { ok: true, body: schema });
assert.deepEqual(last(), { method: 'GET', path: '/guilds/1/plugins/embed-builder' });
assert.deepEqual(await createEmbed('1', proxy(200, { rowId: '9' })), {
 ok: true,
 body: { rowId: '9' }
});
assert.deepEqual(last(), { method: 'POST', path: '/guilds/1/plugins/embed-builder' });
await setEmbedField('1', '9', 'name', 'Welcome', proxy(200, schema));
assert.deepEqual(last(), {
 method: 'PATCH',
 path: '/guilds/1/plugins/embed-builder/9',
 body: { column: 'name', value: 'Welcome' }
});
await deleteEmbed('1', '9', proxy(200, schema));
assert.deepEqual(last(), { method: 'DELETE', path: '/guilds/1/plugins/embed-builder/9' });
// A 2xx without a usable body is still a success; the caller reloads the list.
assert.deepEqual(await deleteEmbed('1', '9', proxy(204)), { ok: true, body: null });
assert.deepEqual(await listEmbeds('1', proxy(200, { rows: 'no' })), { ok: true, body: null });
assert.deepEqual(await listEmbeds('1', proxy(403, { message: 'Missing Permissions' })), {
 ok: false,
 status: 403,
 unsure: false,
 message: 'Missing Permissions'
});
assert.equal((await createEmbed('1', proxy(504, { message: 'No answer in time' }))).ok, false);
assert.deepEqual(await createEmbed('1', offline), {
 ok: false,
 status: null,
 unsure: true,
 message: 'Something went wrong. Try again.'
});
const timedOut = await createEmbed('1', proxy(504, { message: 'No answer in time' }));
assert.equal(!timedOut.ok && timedOut.unsure, true);

// Loading one design.
assert.deepEqual(await loadDesign('1', '9', proxy(200, design)), { state: 'ok', design });
assert.deepEqual(last(), { method: 'GET', path: '/guilds/1/designs/embed-builder/9' });
assert.deepEqual(await loadDesign('1', '9', proxy(200, { ...design, json: null })), {
 state: 'ok',
 design: { ...design, json: null }
});
assert.deepEqual(await loadDesign('1', '9', proxy(404, { message: 'Not Found' })), {
 state: 'unavailable',
 message: null
});
assert.deepEqual(await loadDesign('1', '9', proxy(404, { message: 'Unknown design' })), {
 state: 'unavailable',
 message: 'Unknown design'
});
assert.deepEqual(await loadDesign('1', '9', proxy(200, { id: '9', json: 'text' })), {
 state: 'unavailable',
 message: null
});
assert.deepEqual(await loadDesign('1', '9', offline), { state: 'unavailable', message: null });

// Saving: ok, refused, unsure and unavailable are told apart.
const embed = { title: '{{user}}', image: { url: '{{gif}}' } };
assert.deepEqual(await saveDesign('1', '9', embed, proxy(200, design)), { state: 'ok', design });
assert.deepEqual(last(), {
 method: 'PUT',
 path: '/guilds/1/designs/embed-builder/9',
 body: { json: embed }
});
assert.deepEqual(await saveDesign('1', '9', embed, proxy(204)), { state: 'ok', design: null });
assert.deepEqual(
 await saveDesign('1', '9', embed, proxy(422, { message: 'Needs one visible part' })),
 {
  state: 'refused',
  message: 'Needs one visible part'
 }
);
assert.deepEqual(await saveDesign('1', '9', embed, proxy(413)), {
 state: 'refused',
 message: 'This design is larger than the API accepts.'
});
assert.deepEqual(await saveDesign('1', '9', embed, proxy(500)), {
 state: 'refused',
 message: 'Could not save. Try again.'
});
assert.deepEqual(await saveDesign('1', '9', embed, proxy(504, { message: 'No answer in time' })), {
 state: 'unsure'
});
assert.deepEqual(await saveDesign('1', '9', embed, offline), { state: 'unsure' });
assert.deepEqual(await saveDesign('1', '9', embed, proxy(404, { message: 'Not Found' })), {
 state: 'unavailable',
 message: null
});

// The features that use a design.
const users = [{ setting: 'welcome', rowId: '1', field: 'embed' }];
assert.deepEqual(await loadUsedBy('1', '9', proxy(200, users)), users);
assert.deepEqual(last(), { method: 'GET', path: '/guilds/1/designs/embed-builder/9/used-by' });
assert.deepEqual(await loadUsedBy('1', '9', proxy(200, [])), []);
assert.equal(await loadUsedBy('1', '9', proxy(404, { message: 'Not Found' })), null);
assert.equal(await loadUsedBy('1', '9', proxy(200, [{ setting: 'welcome' }])), null);

// Every path passes the proxy's own check (src/routes/api/+server.ts).
const allowed = /^\/(?:[a-zA-Z0-9\-_@]+(?:\/[a-zA-Z0-9\-_@]+)*)?(?:\?[a-zA-Z0-9=&\-_@]*)?$/;
for (const request of sent) assert.match(request.path, allowed);

console.log('api: ok');
