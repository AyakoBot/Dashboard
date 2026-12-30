// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/personal/api.check.ts
import assert from 'node:assert/strict';
import { loadDesign as loadTree, saveDesign as saveTree } from '../components/api.js';
import { loadDesign as loadEmbed, saveDesign as saveEmbed } from '../embed/api.js';
import {
 byName,
 createPersonal,
 deletePersonal,
 freeName,
 listPersonal,
 renamePersonal
} from './api.js';

type Sent = { method: string; path: string; body?: unknown };
let last: Sent | undefined;
/** A stand-in for the /api proxy: records the request and answers with the given status and body. */
const proxy = (status: number, body?: unknown) =>
 (async (_url: string, init: RequestInit) => {
  last = JSON.parse(String(init.body)) as Sent;
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
 }) as unknown as typeof fetch;

const id = '0b6f0a52-0000-4000-8000-000000000001';
const entry = { id, name: 'Embed 1', updatedAt: '2026-12-31T10:00:00.000Z' };

const listed = { designs: [entry], install: 'https://discord.com/oauth2/authorize?client_id=1' };
assert.deepEqual(await listPersonal('embed-builder', proxy(200, listed)), {
 ok: true,
 body: listed
});
assert.deepEqual(last, { method: 'GET', path: '/@me/designs/embed-builder' });
// Anything else than the settled shape is not trusted.
assert.deepEqual(await listPersonal('embed-builder', proxy(200, [entry])), {
 ok: true,
 body: null
});
assert.deepEqual(await listPersonal('embed-builder', proxy(200, { designs: [{ id: 1 }] })), {
 ok: true,
 body: null
});

await createPersonal('component-builder', 'Message 1', proxy(200, { ...entry, json: null }));
assert.deepEqual(last, {
 method: 'POST',
 path: '/@me/designs/component-builder',
 body: { name: 'Message 1' }
});
await renamePersonal('embed-builder', id, 'New', proxy(200, { ...entry, json: null }));
assert.deepEqual(last, {
 method: 'PATCH',
 path: `/@me/designs/embed-builder/${id}`,
 body: { name: 'New' }
});
// Deleting answers 204 without a body.
assert.deepEqual(await deletePersonal('embed-builder', id, proxy(204)), { ok: true, body: null });
assert.deepEqual(last, { method: 'DELETE', path: `/@me/designs/embed-builder/${id}` });
// The API's sentence reaches the page; a timeout is no refusal.
const full = await createPersonal('embed-builder', 'x', proxy(409, { message: 'Full.' }));
assert.equal(!full.ok && full.message, 'Full.');
const late = await createPersonal(
 'embed-builder',
 'x',
 proxy(504, { message: 'No answer in time' })
);
assert.equal(!late.ok && late.unsure, true);

// One design's JSON: the editors' own requests, without a server.
await loadEmbed(null, id, proxy(200, { ...entry, json: null }));
assert.equal(last?.path, `/@me/designs/embed-builder/${id}`);
await saveEmbed(null, id, { title: 'A' }, proxy(200, entry));
assert.deepEqual(last, {
 method: 'PUT',
 path: `/@me/designs/embed-builder/${id}`,
 body: { json: { title: 'A' } }
});
await loadTree(null, id, proxy(200, { ...entry, json: null }));
assert.equal(last?.path, `/@me/designs/component-builder/${id}`);
// Emptied, a person's own design is null. A server's design keeps its empty value.
await saveEmbed(null, id, {}, proxy(200, entry));
assert.deepEqual(last?.body, { json: null });
await saveEmbed('1', id, {}, proxy(200, entry));
assert.deepEqual(last?.body, { json: {} });
await saveTree('1', id, [], proxy(200, entry));
assert.deepEqual(last?.body, { json: [] });
await saveTree(null, id, [], proxy(200, entry));
assert.deepEqual(last, {
 method: 'PUT',
 path: `/@me/designs/component-builder/${id}`,
 body: { json: null }
});

const named = (...names: string[]) => names.map((name) => ({ id: name, name }));
assert.deepEqual(
 byName(named('Embed 10', 'b', 'Embed 2')).map((d) => d.name),
 ['b', 'Embed 2', 'Embed 10']
);
assert.equal(freeName(named('Embed 1', 'Embed 3'), 'Embed'), 'Embed 2');
assert.equal(freeName([], 'Embed'), 'Embed 1');

console.log('personal: ok');
