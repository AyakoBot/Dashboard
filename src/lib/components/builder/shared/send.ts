/**
 * Sending a message from a builder. Four targets:
 *
 * - a channel as Ayako, a channel through Ayako's own webhook (with a name and picture), and an
 *   existing message to replace. These go to the API, which lets the bot do it:
 *   POST /guilds/{g}/designs/{setting}/send with exactly { json, content?, target }.
 * - a pasted webhook link. The browser posts straight to Discord (Execute Webhook), so Ayako's
 *   servers never see the link or the files. This is the only target that takes files, because
 *   the webhook is the admin's own and the bot's token is not involved.
 *
 * A webhook link is a credential. It is kept in memory only and never put in an error text, a
 * log, the address bar or storage. The request always goes to an address rebuilt from the parsed
 * id and token on discord.com, never to the text as typed.
 *
 * Contract and open points: docs/builders/embed-contract.md.
 * Check: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/shared/send.check.ts
 */

export type SendTarget =
 | { kind: 'channel'; channelId: string }
 | { kind: 'webhook'; channelId: string; username?: string; avatarUrl?: string }
 /** ping: mentions in the message notify people. Without it nothing pings. */
 | { kind: 'webhook-url'; url: string; username?: string; avatarUrl?: string; ping?: true }
 | { kind: 'edit'; messageLink: string };

export type SendDraft = {
 mode: SendTarget['kind'];
 channelId: string;
 url: string;
 username: string;
 avatarUrl: string;
 messageLink: string;
 /** Only for the pasted webhook link; the bot decides for its own sends. */
 ping: boolean;
 files: File[];
};

export type SendResult =
 /** The ids are empty when a 2xx did not carry them. */
 | { kind: 'ok'; channelId: string; messageId: string }
 /** path is the place of the refused component, such as "0.2.1", when the bot names one. */
 | { kind: 'refused'; message: string; path?: string }
 /** No answer, 504 or a server error: the message may have been sent. */
 | { kind: 'unsure' }
 | { kind: 'unavailable'; message?: string };

type Setting = 'embed-builder' | 'component-builder';
type Payload = { json: unknown; content?: string; target: SendTarget; files: File[] };

const MiB = 1024 * 1024;
/**
 * Discord's documented limits (Execute Webhook, Uploading Files, error 30015): 2000 characters
 * of message text, 10 attachments, 20 MiB per file by default, 25 MiB per request. The webhook
 * name limit of 80 is the one the bot's own send dialog uses.
 */
export const sendLimits = {
 content: 2000,
 username: 80,
 files: 10,
 fileBytes: 20 * MiB,
 totalBytes: 25 * MiB
} as const;

/** The message flag IS_COMPONENTS_V2 (1 << 15). */
const componentsV2 = 1 << 15;

const webhookHosts = ['discord.com', 'discordapp.com', 'ptb.discord.com', 'canary.discord.com'];
const webhookPath = /^\/api(?:\/v\d+)?\/webhooks\/(\d+)\/([\w-]+)$/;
// The shape Service accepts in Util/messageLink.ts, on Discord's own hosts.
const messageLink =
 /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/\d+\/\d+\/\d+$/;

/** The id and token of a webhook link, and nothing else: https, a Discord host, no query. */
const parseWebhook = (text: string): { id: string; token: string } | null => {
 let url: URL;
 try {
  url = new URL(text.trim());
 } catch {
  return null;
 }
 if (url.protocol !== 'https:' || !webhookHosts.includes(url.hostname)) return null;
 if (url.port || url.username || url.password || url.search || url.hash) return null;
 const match = url.pathname.match(webhookPath);
 return match ? { id: match[1], token: match[2] } : null;
};

/** The API's rules for a profile picture: https, no login, at most 2048 characters, no webhook link. */
const avatarProblem = (value: string): string | null => {
 let url: URL | null = null;
 try {
  url = new URL(value);
 } catch {
  // Not a link at all.
 }
 if (url?.protocol !== 'https:') return 'The picture has to be an https link.';
 if (value.length > 2048) return 'The link to the picture is longer than 2048 characters.';
 if (url.username || url.password || url.pathname.includes('/webhooks/'))
  return 'That link cannot be used as a picture.';
 return null;
};

// Channel types by number: text 0, voice 2 (its text chat), announcement 5, public thread 11,
// private thread 12. A webhook belongs to a channel and never to a thread. Forum and media
// channels need a thread id nobody sends, so they are left out.
const channelTypes: Partial<Record<SendTarget['kind'], number[]>> = {
 channel: [0, 2, 5, 11, 12],
 webhook: [0, 2, 5]
};

/** The channels a target can go to. Empty for the targets that take a link. */
export const sendableChannels = <T extends { type: number }>(
 channels: T[],
 mode: SendTarget['kind']
): T[] => channels.filter((channel) => channelTypes[mode]?.includes(channel.type));

/** A file size for people: 870 KB, 3.4 MB. */
export const fileSize = (bytes: number) =>
 bytes < MiB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MiB).toFixed(1)} MB`;

export const emptySendDraft = (): SendDraft => ({
 mode: 'channel',
 channelId: '',
 url: '',
 username: '',
 avatarUrl: '',
 messageLink: '',
 ping: false,
 files: []
});

/** null while the draft is incomplete: no channel chosen, or no usable link pasted. */
export const toTarget = (draft: SendDraft): SendTarget | null => {
 const username = draft.username.trim();
 const avatarUrl = draft.avatarUrl.trim();
 const profile = { ...(username && { username }), ...(avatarUrl && { avatarUrl }) };
 switch (draft.mode) {
  case 'channel':
   return draft.channelId ? { kind: 'channel', channelId: draft.channelId } : null;
  case 'webhook':
   return draft.channelId ? { kind: 'webhook', channelId: draft.channelId, ...profile } : null;
  case 'webhook-url':
   return parseWebhook(draft.url)
    ? { kind: 'webhook-url', url: draft.url.trim(), ...profile, ...(draft.ping && { ping: true }) }
    : null;
  case 'edit':
   return messageLink.test(draft.messageLink.trim())
    ? { kind: 'edit', messageLink: draft.messageLink.trim() }
    : null;
 }
};

const filesNeedLink = 'Files can only go to a webhook link. Remove them or choose that target.';
const notWebhook = 'That is not a Discord webhook link.';

/** Feedback on what is filled in for the chosen target. An empty required part is not a problem yet. */
export const sendProblems = (draft: SendDraft): string[] => {
 const problems: string[] = [];
 const webhook = draft.mode === 'webhook' || draft.mode === 'webhook-url';
 const name = draft.username.trim();
 const avatar = draft.avatarUrl.trim();

 if (draft.mode === 'webhook-url' && draft.url.trim() && !parseWebhook(draft.url))
  problems.push(notWebhook);
 if (
  draft.mode === 'edit' &&
  draft.messageLink.trim() &&
  !messageLink.test(draft.messageLink.trim())
 ) {
  problems.push('That is not a link to a Discord message.');
 }
 if (webhook && name.length > sendLimits.username) {
  problems.push(
   `The webhook name has ${name.length} characters. The limit is ${sendLimits.username}.`
  );
 }
 const badAvatar = webhook && avatar ? avatarProblem(avatar) : null;
 if (badAvatar) problems.push(badAvatar);

 if (draft.files.length && draft.mode !== 'webhook-url') return [...problems, filesNeedLink];
 if (draft.files.length > sendLimits.files) {
  problems.push(
   `There are ${draft.files.length} files. Discord takes ${sendLimits.files} per message.`
  );
 }
 for (const file of draft.files) {
  if (file.size > sendLimits.fileBytes) {
   problems.push(`${file.name} is larger than ${fileSize(sendLimits.fileBytes)}.`);
  }
 }
 if (draft.files.reduce((sum, file) => sum + file.size, 0) > sendLimits.totalBytes) {
  problems.push(`Together the files are larger than ${fileSize(sendLimits.totalBytes)}.`);
 }
 return problems;
};

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const record = (value: unknown): Record<string, unknown> =>
 value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

// ---- through the API: the bot sends, and checks that the channel or message is the server's

const toApi = async (
 guildId: string,
 setting: Setting,
 payload: Payload,
 target: Exclude<SendTarget, { kind: 'webhook-url' }>
): Promise<SendResult> => {
 // The route's schema is strict: these keys and no others.
 const strict =
  target.kind === 'channel'
   ? { kind: target.kind, channelId: target.channelId }
   : target.kind === 'edit'
     ? { kind: target.kind, messageLink: target.messageLink }
     : {
        kind: target.kind,
        channelId: target.channelId,
        ...(target.username && { username: target.username }),
        ...(target.avatarUrl && { avatarUrl: target.avatarUrl })
       };

 const res = await fetch('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
   method: 'POST',
   path: `/guilds/${guildId}/designs/${setting}/send`,
   body: {
    json: payload.json,
    ...(payload.content && { content: payload.content }),
    target: strict
   }
  })
 }).catch(() => null);

 if (!res) return { kind: 'unsure' };
 const body = record(await res.json().catch(() => null));
 // After a server error nobody knows whether the bot got as far as sending. The exception is
 // a 502 or 503 with the bot's own sentence: it tried and says why nothing was sent.
 const told = (res.status === 502 || res.status === 503) && text(body.message);
 if (res.status >= 500 && !told) return { kind: 'unsure' };
 if (res.ok)
  return { kind: 'ok', channelId: text(body.channelId), messageId: text(body.messageId) };

 // A missing route answers with the bare status text, which tells the user nothing.
 const message = text(body.message) === 'Not Found' ? '' : text(body.message);
 if (res.status === 404)
  return message ? { kind: 'unavailable', message } : { kind: 'unavailable' };
 return {
  kind: 'refused',
  message: message || 'Could not send. Try again.',
  ...(text(body.path) && { path: text(body.path) })
 };
};

// ---- straight to Discord: the admin's own webhook

/** The first detail in Discord's nested error object, such as "embeds.0.image.url: Not a well formed URL." */
const firstDetail = (errors: unknown, path = ''): string | null => {
 const node = record(errors);
 const own = Array.isArray(node._errors) ? text(record(node._errors[0]).message) : '';
 if (own) return path ? `${path}: ${own}` : own;
 for (const [key, value] of Object.entries(node)) {
  const found = key === '_errors' ? null : firstDetail(value, path ? `${path}.${key}` : key);
  if (found) return found;
 }
 return null;
};

const toWebhook = async (
 setting: Setting,
 payload: Payload,
 target: Extract<SendTarget, { kind: 'webhook-url' }>
): Promise<SendResult> => {
 const hook = parseWebhook(target.url);
 if (!hook) return { kind: 'refused', message: notWebhook };

 const shared = {
  ...(target.username && { username: target.username }),
  ...(target.avatarUrl && { avatar_url: target.avatarUrl }),
  // Nothing pings unless the admin switched it on for their own webhook.
  allowed_mentions: { parse: target.ping ? ['users', 'roles', 'everyone'] : [] },
  ...(payload.files.length && {
   attachments: payload.files.map((file, id) => ({ id, filename: file.name }))
  })
 };
 // A Components V2 message holds components only; text and embeds would make Discord refuse it.
 const message =
  setting === 'component-builder'
   ? { components: payload.json, flags: componentsV2, ...shared }
   : {
      ...(payload.content && { content: payload.content }),
      ...(Object.keys(record(payload.json)).length > 0 && { embeds: [payload.json] }),
      ...shared
     };

 const query = new URLSearchParams({ wait: 'true' });
 if (setting === 'component-builder') query.set('with_components', 'true');

 let body: BodyInit = JSON.stringify(message);
 if (payload.files.length) {
  const form = new FormData();
  form.set('payload_json', JSON.stringify(message));
  payload.files.forEach((file, index) => form.set(`files[${index}]`, file, file.name));
  body = form;
 }

 const res = await fetch(`https://discord.com/api/webhooks/${hook.id}/${hook.token}?${query}`, {
  method: 'POST',
  // The browser sets the multipart boundary itself.
  headers: payload.files.length ? undefined : { 'Content-Type': 'application/json' },
  body,
  credentials: 'omit',
  referrerPolicy: 'no-referrer'
 }).catch(() => null);

 if (!res || res.status >= 500) return { kind: 'unsure' };
 const reply = record(await res.json().catch(() => null));
 if (res.ok) return { kind: 'ok', channelId: text(reply.channel_id), messageId: text(reply.id) };

 if (res.status === 429 && typeof reply.retry_after === 'number') {
  const seconds = Math.ceil(reply.retry_after);
  return {
   kind: 'refused',
   message: `Discord is limiting this webhook. Try again in ${seconds} seconds.`
  };
 }
 // Discord names a refused component by its place alone: { "components": ["1"] }.
 if (Array.isArray(reply.components) && /^\d+$/.test(text(reply.components[0]))) {
  const place = Number(reply.components[0]) + 1;
  return { kind: 'refused', message: `Discord did not accept component ${place} of the message.` };
 }
 const detail = firstDetail(reply.errors);
 const message2 = [text(reply.message), detail].filter(Boolean).join(': ');
 return { kind: 'refused', message: message2 || 'Discord did not accept the message.' };
};

export const sendDesign = async (
 guildId: string,
 setting: 'embed-builder' | 'component-builder',
 payload: { json: unknown; content?: string; target: SendTarget; files: File[] }
): Promise<SendResult> => {
 const { target } = payload;
 if (target.kind === 'webhook-url') return toWebhook(setting, payload, target);
 if (payload.files.length) return { kind: 'refused', message: filesNeedLink };
 return toApi(guildId, setting, payload, target);
};
