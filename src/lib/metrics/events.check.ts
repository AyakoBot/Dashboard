// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/metrics/events.check.ts
import assert from 'node:assert/strict';
import { BrowserEvent, describeCall, isChange, outcomeOf } from './events.js';

const guild = '/guilds/123456789012345678';
const at = '/v1/guilds/:id';
const cases: [string, string, ReturnType<typeof describeCall>][] = [
 ['GET', '/@me/guilds', { path: '/v1/@me/guilds' }],
 ['GET', '/@me/short-urls/aB3x/uses', { path: '/v1/@me/short-urls/:id/uses' }],
 ['GET', `${guild}/plugins`, { path: `${at}/plugins` }],
 [
  'GET',
  `${guild}/plugins/afk?parent=99`,
  { path: `${at}/plugins/:id`, feature: 'afk', op: 'open' }
 ],
 // A feature whose name is also a fixed part of other paths.
 ['POST', `${guild}/plugins/roles`, { path: `${at}/plugins/:id`, feature: 'roles', op: 'create' }],
 [
  'PATCH',
  `${guild}/plugins/afk/77`,
  { path: `${at}/plugins/:id/:id`, feature: 'afk', op: 'save' }
 ],
 [
  'DELETE',
  `${guild}/plugins/afk/77`,
  { path: `${at}/plugins/:id/:id`, feature: 'afk', op: 'delete' }
 ],
 [
  'POST',
  `${guild}/plugins/custom-bot/77/secrets/token`,
  { path: `${at}/plugins/:id/:id/secrets/:id`, feature: 'custom-bot', op: 'secret' }
 ],
 [
  'PUT',
  `${guild}/designs/embeds/77`,
  { path: `${at}/designs/:id/:id`, feature: 'embeds', op: 'save' }
 ],
 ['GET', `${guild}/designs/embeds/77/used-by`, { path: `${at}/designs/:id/:id/used-by` }],
 [
  'POST',
  `${guild}/designs/embeds/send`,
  { path: `${at}/designs/:id/send`, feature: 'embeds', op: 'send' }
 ],
 ['POST', `${guild}/plugin-actions/reroll/check`, { path: `${at}/plugin-actions/:id/check` }],
 [
  'POST',
  `${guild}/plugin-actions/reroll/run`,
  { path: `${at}/plugin-actions/:id/run`, feature: 'reroll', op: 'action' }
 ],
 [
  'GET',
  `${guild}/plugin-data/levels?top=5`,
  { path: `${at}/plugin-data/:id`, feature: 'levels', op: 'data' }
 ],
 ['POST', `${guild}/assistant/actions/77`, { path: `${at}/assistant/actions/:id` }]
];
for (const [method, path, wanted] of cases)
 assert.deepEqual(describeCall(method, path), wanted, path);

const odd = `${guild}/plugins/123456789012345678`;
assert.deepEqual(describeCall('PATCH', odd), { path: '/v1/guilds/:id/plugins/:id' });
assert.equal(describeCall('GET', '/bot'.repeat(20)).path, `/v1${'/bot'.repeat(8)}`);

const changes = cases.filter(([method, path]) => isChange(method, describeCall(method, path)));
assert.deepEqual(
 changes.map(([method, path]) => `${method} ${path.replace(guild, '')}`),
 [
  'POST /plugins/roles',
  'PATCH /plugins/afk/77',
  'DELETE /plugins/afk/77',
  'POST /plugins/custom-bot/77/secrets/token',
  'PUT /designs/embeds/77',
  'POST /designs/embeds/send',
  'POST /plugin-actions/reroll/run',
  'POST /assistant/actions/77'
 ]
);

assert.deepEqual([200, 307, 403, 429, 500, 504].map(outcomeOf), [
 'ok',
 'ok',
 'refused',
 'refused',
 'failed',
 'failed'
]);

const view = { t: 'view', route: '/', device: 'phone' };
assert.ok(BrowserEvent.safeParse(view).success);
assert.ok(!BrowserEvent.safeParse({ ...view, guild: '123456789012345678' }).success);
assert.ok(!BrowserEvent.safeParse({ ...view, feature: 'a b' }).success);
assert.ok(!BrowserEvent.safeParse({ t: 'active', who: 'x' }).success);
console.log('metrics events: all checks passed');
