// Runnable check of api.ts with a stand-in fetch: `node src/lib/components/builder/components/api.check.mjs`
import assert from 'node:assert/strict';
import {
 createDesign,
 deleteDesign,
 listDesigns,
 loadBindings,
 loadDesign,
 loadUsedBy,
 renameDesign,
 saveDesign
} from './api.ts';

/** A fetch that answers once with a status and body, and records what was asked. */
const answer = (status, body) => {
 const calls = [];
 const fetchFn = async (url, init) => {
  calls.push({ url, ...JSON.parse(init.body) });
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
 };
 return { fetchFn, calls };
};
const dead = async () => {
 throw new Error('offline');
};

const schema = { rows: [], groups: [] };

// The list and its entries go through the settings bridge, as the [setting] page asks.
let net = answer(200, schema);
assert.deepEqual(await listDesigns('1', net.fetchFn), { ok: true, body: schema });
assert.deepEqual(net.calls, [{ url: '/api', method: 'GET', path: '/guilds/1/plugins/component-builder' }]);

net = answer(200, { rowId: '9' });
assert.deepEqual(await createDesign('1', net.fetchFn), { ok: true, body: { rowId: '9' } });
assert.equal(net.calls[0].method, 'POST');

net = answer(200, schema);
await renameDesign('1', '9', 'Welcome', net.fetchFn);
assert.deepEqual(net.calls[0], {
 url: '/api',
 method: 'PATCH',
 path: '/guilds/1/plugins/component-builder/9',
 body: { column: 'name', value: 'Welcome' }
});

net = answer(504, { message: 'No answer in time' });
assert.deepEqual(await deleteDesign('1', '9', net.fetchFn), { ok: false, status: 504, unsure: true, message: 'No answer in time' });
assert.equal(net.calls[0].method, 'DELETE');
assert.equal((await deleteDesign('1', '9', dead)).unsure, true);
// A 2xx whose body is not the schema is not trusted.
assert.deepEqual(await listDesigns('1', answer(200, { nope: 1 }).fetchFn), { ok: true, body: null });
assert.deepEqual(await listDesigns('1', answer(204).fetchFn), { ok: true, body: null });

// One design: null json is an empty design, 404 and odd shapes are unavailable.
const design = { id: '9', name: 'Welcome', json: [{ type: 10, content: '{{user}}' }] };
net = answer(200, design);
assert.deepEqual(await loadDesign('1', '9', net.fetchFn), { state: 'ok', design });
assert.equal(net.calls[0].path, '/guilds/1/designs/component-builder/9');
assert.equal((await loadDesign('1', '9', answer(200, { ...design, json: null }).fetchFn)).state, 'ok');
assert.deepEqual(await loadDesign('1', '9', answer(404, { message: 'Not Found' }).fetchFn), { state: 'unavailable', message: null });
assert.deepEqual(await loadDesign('1', '9', answer(404, { message: 'Unknown row' }).fetchFn), { state: 'unavailable', message: 'Unknown row' });
assert.equal((await loadDesign('1', '9', answer(200, { ...design, json: {} }).fetchFn)).state, 'unavailable');
assert.equal((await loadDesign('1', '9', dead)).state, 'unavailable');

// Saving sends the tree untouched and tells the four outcomes apart.
net = answer(200, design);
assert.deepEqual(await saveDesign('1', '9', design.json, net.fetchFn), { state: 'ok', design });
assert.deepEqual(net.calls[0], {
 url: '/api',
 method: 'PUT',
 path: '/guilds/1/designs/component-builder/9',
 body: { json: [{ type: 10, content: '{{user}}' }] }
});
assert.deepEqual(await saveDesign('1', '9', [], answer(204).fetchFn), { state: 'ok', design: null });
assert.deepEqual(await saveDesign('1', '9', [], answer(422, { message: 'This can\'t be empty.' }).fetchFn), {
 state: 'refused',
 message: 'This can\'t be empty.'
});
assert.deepEqual(await saveDesign('1', '9', [], answer(422, { message: 'Unknown action.', path: '0.2.1' }).fetchFn), {
 state: 'refused',
 message: 'Unknown action.',
 path: '0.2.1'
});
assert.equal((await saveDesign('1', '9', [], answer(413, { message: 'Payload Too Large' }).fetchFn)).state, 'refused');
assert.equal((await saveDesign('1', '9', [], answer(413).fetchFn)).message, 'This message is larger than the API accepts.');
assert.deepEqual(await saveDesign('1', '9', [], answer(504).fetchFn), { state: 'unsure' });
assert.deepEqual(await saveDesign('1', '9', [], dead), { state: 'unsure' });
assert.deepEqual(await saveDesign('1', '9', [], answer(404, { message: 'Not Found' }).fetchFn), { state: 'unavailable', message: null });

// Lookups are null until their routes answer with the agreed shape.
const usedBy = [{ setting: 'welcome', rowId: '1', field: 'design' }];
net = answer(200, usedBy);
assert.deepEqual(await loadUsedBy('1', '9', net.fetchFn), usedBy);
assert.equal(net.calls[0].path, '/guilds/1/designs/component-builder/9/used-by');
assert.equal(await loadUsedBy('1', '9', answer(404).fetchFn), null);
assert.equal(await loadUsedBy('1', '9', answer(200, [{ setting: 1 }]).fetchFn), null);

const bindings = [{ setting: 'ticketing', name: 'Tickets', actions: [{ route: 'tickets/open', label: 'Open', choices: [{ label: 'A', value: '1' }] }] }];
net = answer(200, bindings);
assert.deepEqual(await loadBindings('1', net.fetchFn), bindings);
assert.equal(net.calls[0].path, '/guilds/1/bindings');
assert.equal(await loadBindings('1', answer(404).fetchFn), null);
assert.equal(await loadBindings('1', answer(200, [{ setting: 'x', name: 'X', actions: [{ route: 1 }] }]).fetchFn), null);

console.log('api.ts ok');
