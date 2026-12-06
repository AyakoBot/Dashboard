// Run: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/shared/send.check.ts
import assert from 'node:assert/strict';
import {
 emptySendDraft,
 fileSize,
 sendableChannels,
 sendDesign,
 sendLimits,
 sendProblems,
 toTarget,
 type SendDraft
} from './send.js';

const token = 'abc-DEF_123';
const hook = `https://discord.com/api/webhooks/123456789012345678/${token}`;
const link = 'https://discord.com/channels/1/2/3';
const draft = (over: Partial<SendDraft>): SendDraft => ({ ...emptySendDraft(), ...over });
const file = (name: string, bytes: number, type = 'image/png') =>
 new File([new Uint8Array(bytes)], name, { type });

// ---- toTarget: null while incomplete, the profile only where it applies and only when filled in
assert.equal(toTarget(emptySendDraft()), null);
assert.deepEqual(
 toTarget(draft({ channelId: '5', username: 'ignored', avatarUrl: 'https://x.test/a.png' })),
 {
  kind: 'channel',
  channelId: '5'
 }
);
assert.equal(toTarget(draft({ mode: 'webhook' })), null);
assert.deepEqual(toTarget(draft({ mode: 'webhook', channelId: '5' })), {
 kind: 'webhook',
 channelId: '5'
});
assert.deepEqual(
 toTarget(
  draft({
   mode: 'webhook',
   channelId: '5',
   username: ' Mod Team ',
   avatarUrl: ' https://x.test/a.png '
  })
 ),
 { kind: 'webhook', channelId: '5', username: 'Mod Team', avatarUrl: 'https://x.test/a.png' }
);
assert.deepEqual(toTarget(draft({ mode: 'webhook-url', url: ` ${hook} `, username: 'News' })), {
 kind: 'webhook-url',
 url: hook,
 username: 'News'
});
for (const url of [
 'https://canary.discord.com/api/v10/webhooks/1/tok',
 'https://discordapp.com/api/webhooks/1/tok',
 'https://ptb.discord.com/api/webhooks/1/tok'
]) {
 assert.equal(toTarget(draft({ mode: 'webhook-url', url }))?.kind, 'webhook-url', url);
}
// Strict: https, one of Discord's four hosts, the webhook path and nothing after it.
for (const url of [
 '',
 'https://discord.com/api/webhooks/123',
 'http://discord.com/api/webhooks/1/tok',
 'https://example.com/api/webhooks/1/tok',
 'https://example.com/?next=https://discord.com/api/webhooks/1/tok',
 'https://notdiscord.com/api/webhooks/1/tok',
 'https://evil.discord.com/api/webhooks/1/tok',
 'https://discord.com.evil.test/api/webhooks/1/tok',
 'https://discord.com@evil.test/api/webhooks/1/tok',
 'https://discord.com:8443/api/webhooks/1/tok',
 'https://discord.com/api/webhooks/1/tok/github',
 'https://discord.com/api/webhooks/1/tok?wait=true',
 'https://discord.com/api/webhooks/1/tok#x',
 'https://discord.com/api/webhooks/abc/tok'
]) {
 assert.equal(toTarget(draft({ mode: 'webhook-url', url })), null, url);
}
assert.deepEqual(toTarget(draft({ mode: 'edit', messageLink: ` ${link} ` })), {
 kind: 'edit',
 messageLink: link
});
assert.equal(
 toTarget(draft({ mode: 'edit', messageLink: 'https://discord.com/channels/1/2' })),
 null
);
assert.equal(
 toTarget(draft({ mode: 'edit', messageLink: 'https://evil.test/channels/1/2/3' })),
 null
);
assert.equal(toTarget(draft({ mode: 'edit', channelId: '5' })), null);

// ---- sendProblems: nothing for empty parts, one sentence per thing that is wrong
assert.deepEqual(sendProblems(emptySendDraft()), []);
assert.deepEqual(sendProblems(draft({ mode: 'webhook-url' })), []);
assert.deepEqual(
 sendProblems(draft({ mode: 'webhook-url', url: hook, username: 'x'.repeat(80) })),
 []
);
const bad = sendProblems(
 draft({
  mode: 'webhook-url',
  url: 'https://example.com/secret-token',
  username: 'x'.repeat(81),
  avatarUrl: 'a.png'
 })
);
assert.deepEqual(bad, [
 'That is not a Discord webhook link.',
 `The webhook name has 81 characters. The limit is ${sendLimits.username}.`,
 'The picture has to be an https link.'
]);
assert.ok(!bad.join(' ').includes('secret-token'), 'a pasted link is never repeated in a message');
assert.deepEqual(sendProblems(draft({ mode: 'webhook', avatarUrl: 'http://x.test/a.png' })), [
 'The picture has to be an https link.'
]);
assert.deepEqual(sendProblems(draft({ mode: 'webhook', avatarUrl: '{{useravatar}}' })), [
 'The picture has to be an https link.'
]);
assert.deepEqual(sendProblems(draft({ mode: 'edit', messageLink: 'not a link' })), [
 'That is not a link to a Discord message.'
]);
// A name or picture typed for a webhook does not count against a plain channel send.
assert.deepEqual(
 sendProblems(draft({ username: 'x'.repeat(81), avatarUrl: 'a.png', url: 'junk' })),
 []
);

// Files: only for a webhook link, at most 10, 20 MiB each, 25 MiB together.
const small = file('a.png', 1024);
assert.deepEqual(sendProblems(draft({ mode: 'webhook-url', url: hook, files: [small] })), []);
for (const mode of ['channel', 'webhook', 'edit'] as const) {
 assert.deepEqual(sendProblems(draft({ mode, files: [small] })), [
  'Files can only go to a webhook link. Remove them or choose that target.'
 ]);
}
assert.deepEqual(
 sendProblems(
  draft({ mode: 'webhook-url', files: Array.from({ length: 11 }, (_, i) => file(`${i}.png`, 1)) })
 ),
 ['There are 11 files. Discord takes 10 per message.']
);
assert.deepEqual(
 sendProblems(draft({ mode: 'webhook-url', files: [file('big.zip', sendLimits.fileBytes + 1)] })),
 ['big.zip is larger than 20.0 MB.']
);
assert.deepEqual(
 sendProblems(
  draft({
   mode: 'webhook-url',
   files: [file('a.zip', 13 * 1024 * 1024), file('b.zip', 13 * 1024 * 1024)]
  })
 ),
 ['Together the files are larger than 25.0 MB.']
);
assert.equal(fileSize(100), '1 KB');
assert.equal(fileSize(870 * 1024), '870 KB');
assert.equal(fileSize(3.4 * 1024 * 1024), '3.4 MB');

// ---- channels per target
const channels = [0, 2, 4, 5, 11, 12, 15].map((type) => ({ id: String(type), type }));
assert.deepEqual(
 sendableChannels(channels, 'channel').map((c) => c.type),
 [0, 2, 5, 11, 12]
);
assert.deepEqual(
 sendableChannels(channels, 'webhook').map((c) => c.type),
 [0, 2, 5]
);
assert.deepEqual(sendableChannels(channels, 'webhook-url'), []);
assert.deepEqual(sendableChannels(channels, 'edit'), []);

// ---- sendDesign: a stand-in for fetch records where each request goes
type Call = { url: string; init: RequestInit };
const calls: Call[] = [];
const answer = (status: number, body?: unknown) => {
 calls.length = 0;
 globalThis.fetch = (async (url: string, init: RequestInit) => {
  calls.push({ url, init });
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
 }) as unknown as typeof fetch;
};
const proxied = () =>
 JSON.parse(String(calls[0].init.body)) as { method: string; path: string; body: unknown };
const json = { title: '{{user}}' };

// Through the API: channel, webhook and edit. Exactly { json, content?, target }.
answer(200, { channelId: '2', messageId: '3' });
assert.deepEqual(
 await sendDesign('1', 'embed-builder', {
  json,
  content: 'Hi {{user}}',
  target: { kind: 'webhook', channelId: '2', username: 'News', avatarUrl: undefined },
  files: []
 }),
 { kind: 'ok', channelId: '2', messageId: '3' }
);
assert.equal(calls[0].url, '/api');
assert.deepEqual(proxied(), {
 method: 'POST',
 path: '/guilds/1/designs/embed-builder/send',
 body: {
  json,
  content: 'Hi {{user}}',
  target: { kind: 'webhook', channelId: '2', username: 'News' }
 }
});

answer(200, { channelId: '2', messageId: '3' });
await sendDesign('1', 'component-builder', {
 json: [],
 content: '',
 target: { kind: 'edit', messageLink: link, extra: 'dropped' } as never,
 files: []
});
assert.deepEqual(proxied(), {
 method: 'POST',
 path: '/guilds/1/designs/component-builder/send',
 body: { json: [], target: { kind: 'edit', messageLink: link } }
});

const channel = { kind: 'channel', channelId: '2' } as const;
answer(204);
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'ok',
 channelId: '',
 messageId: ''
});
answer(422, { message: 'Ayako cannot write in that channel.' });
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'refused',
 message: 'Ayako cannot write in that channel.'
});
answer(500);
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'unsure'
});
answer(400);
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'refused',
 message: 'Could not send. Try again.'
});
answer(503, { message: 'Discord did not take the message.' });
assert.deepEqual(await sendDesign('1', 'embed-builder', { json: {}, target: { kind: 'channel', channelId: '2' }, files: [] }), {
 kind: 'refused',
 message: 'Discord did not take the message.'
});
assert.deepEqual(sendProblems(draft({ mode: 'webhook', avatarUrl: 'https://u:p@x.test/a.png' })), [
 'That link cannot be used as a picture.'
]);
assert.deepEqual(
 sendProblems(draft({ mode: 'webhook', avatarUrl: 'https://discord.com/api/webhooks/1/abc' })),
 ['That link cannot be used as a picture.']
);
answer(504, { message: 'No answer in time' });
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'unsure'
});
answer(404, { message: 'Not Found' });
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'unavailable'
});
answer(404, { message: 'Unknown channel' });
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'unavailable',
 message: 'Unknown channel'
});
// Files never go through the API.
answer(200, {});
assert.equal(
 (await sendDesign('1', 'embed-builder', { json, target: channel, files: [small] })).kind,
 'refused'
);
assert.equal(calls.length, 0);

// Straight to Discord: the webhook link. Never through /api, always to discord.com.
const target = {
 kind: 'webhook-url',
 url: `https://canary.discordapp.com/api/v10/webhooks/42/${token}`
} as const;
answer(200, { id: '3', channel_id: '2' });
const viaCanary = await sendDesign('1', 'embed-builder', { json, target, files: [] });
assert.equal(viaCanary.kind, 'refused', 'canary.discordapp.com is not one of the four hosts');
assert.equal(calls.length, 0);

const mine = {
 kind: 'webhook-url',
 url: `https://ptb.discord.com/api/v10/webhooks/42/${token}`,
 username: 'News'
} as const;
answer(200, { id: '3', channel_id: '2' });
assert.deepEqual(
 await sendDesign('1', 'embed-builder', { json, content: 'Hi @everyone', target: mine, files: [] }),
 {
  kind: 'ok',
  channelId: '2',
  messageId: '3'
 }
);
assert.equal(calls.length, 1);
assert.equal(calls[0].url, `https://discord.com/api/webhooks/42/${token}?wait=true`);
assert.equal(calls[0].init.method, 'POST');
assert.equal(calls[0].init.credentials, 'omit');
assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
 content: 'Hi @everyone',
 embeds: [json],
 username: 'News',
 allowed_mentions: { parse: [] }
});

// Mentions ping only when the draft says so, and only on the admin's own webhook.
assert.deepEqual(toTarget(draft({ mode: 'webhook-url', url: mine.url, ping: true })), {
 kind: 'webhook-url',
 url: mine.url,
 ping: true
});
assert.deepEqual(toTarget(draft({ mode: 'webhook', channelId: '5', ping: true })), {
 kind: 'webhook',
 channelId: '5'
});
answer(200, { id: '3', channel_id: '2' });
await sendDesign('1', 'embed-builder', { json, target: { ...mine, ping: true }, files: [] });
assert.deepEqual(JSON.parse(String(calls[0].init.body)).allowed_mentions, {
 parse: ['users', 'roles', 'everyone']
});

// An empty embed is left out, so text alone can be sent.
answer(200, { id: '3', channel_id: '2' });
await sendDesign('1', 'embed-builder', { json: {}, content: 'Only text', target: mine, files: [] });
assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
 content: 'Only text',
 username: 'News',
 allowed_mentions: { parse: [] }
});

// Components V2: components and the flag, with_components in the query, no text and no embeds.
const components = [{ type: 10, content: 'Hello' }];
answer(200, { id: '3', channel_id: '2' });
await sendDesign('1', 'component-builder', {
 json: components,
 content: 'ignored',
 target: mine,
 files: []
});
assert.equal(
 calls[0].url,
 `https://discord.com/api/webhooks/42/${token}?wait=true&with_components=true`
);
assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
 components,
 flags: 32768,
 username: 'News',
 allowed_mentions: { parse: [] }
});

// Files: multipart with payload_json and files[n].
answer(200, { id: '3', channel_id: '2' });
await sendDesign('1', 'embed-builder', {
 json,
 target: mine,
 files: [small, file('notes.txt', 5, 'text/plain')]
});
const form = calls[0].init.body as FormData;
assert.ok(form instanceof FormData);
assert.equal(calls[0].init.headers, undefined, 'the browser writes the multipart header');
assert.deepEqual(JSON.parse(String(form.get('payload_json'))), {
 embeds: [json],
 username: 'News',
 allowed_mentions: { parse: [] },
 attachments: [
  { id: 0, filename: 'a.png' },
  { id: 1, filename: 'notes.txt' }
 ]
});
assert.equal((form.get('files[0]') as File).name, 'a.png');
assert.equal((form.get('files[1]') as File).name, 'notes.txt');

// Discord's answers.
const viaHook = () => sendDesign('1', 'embed-builder', { json, target: mine, files: [] });
answer(204);
assert.deepEqual(await viaHook(), { kind: 'ok', channelId: '', messageId: '' });
answer(404, { message: 'Unknown Webhook', code: 10015 });
assert.deepEqual(await viaHook(), { kind: 'refused', message: 'Unknown Webhook' });
answer(400, {
 message: 'Invalid Form Body',
 code: 50035,
 errors: {
  embeds: {
   0: { image: { url: { _errors: [{ code: 'URL_TYPE', message: 'Not a well formed URL.' }] } } }
  }
 }
});
assert.deepEqual(await viaHook(), {
 kind: 'refused',
 message: 'Invalid Form Body: embeds.0.image.url: Not a well formed URL.'
});
answer(429, { message: 'You are being rate limited.', retry_after: 4.2, global: false });
assert.deepEqual(await viaHook(), {
 kind: 'refused',
 message: 'Discord is limiting this webhook. Try again in 5 seconds.'
});
answer(400, { components: ['1'] });
assert.deepEqual(await viaHook(), {
 kind: 'refused',
 message: 'Discord did not accept component 2 of the message.'
});
answer(400);
assert.deepEqual(await viaHook(), {
 kind: 'refused',
 message: 'Discord did not accept the message.'
});
answer(502);
assert.deepEqual(await viaHook(), { kind: 'unsure' });

globalThis.fetch = (async (url: string) => {
 throw new Error(`could not reach ${url}`);
}) as unknown as typeof fetch;
const offline = await viaHook();
assert.deepEqual(offline, { kind: 'unsure' });
assert.ok(!JSON.stringify(offline).includes(token), 'the token never reaches a result');
assert.deepEqual(await sendDesign('1', 'embed-builder', { json, target: channel, files: [] }), {
 kind: 'unsure'
});

console.log('send: ok');
