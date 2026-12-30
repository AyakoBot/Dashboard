/**
 * The embed builder's pure logic: the form's draft, its conversion to and from Discord's
 * APIEmbed JSON, the JSON import, and the checks that give feedback while typing.
 * Placeholders ({{name}}) are ordinary text here: nothing strips, escapes or rewrites them, and
 * a link is never normalised, because `new URL().toString()` would escape the braces.
 *
 * Check: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/embed/embed.check.ts
 */
import type { APIEmbed } from 'discord-api-types/v10';
import { isPlaceholder, splitPlaceholders } from '../shared/placeholders.js';

export type FieldDraft = { key: number; name: string; value: string; inline: boolean };

export type EmbedDraft = {
 authorName: string;
 authorIcon: string;
 authorUrl: string;
 title: string;
 url: string;
 description: string;
 /** '#rrggbb' or empty. */
 color: string;
 thumbnail: string;
 image: string;
 footerText: string;
 footerIcon: string;
 /** ISO 8601 or empty. */
 timestamp: string;
 fields: FieldDraft[];
};

/** Discord's documented embed limits; the bot's Classes/Properties.ts uses the same numbers. */
export const limits = {
 title: 256,
 description: 4096,
 authorName: 256,
 footerText: 2048,
 fieldName: 256,
 fieldValue: 1024,
 fields: 25,
 total: 6000
} as const;

// Discord requires an author name, a footer text and both parts of a field. Where one is left
// empty the bot stores a zero-width space (Util/applyProperty.ts), and so does this builder.
const blank = '​';

let keys = 0;
export const newField = (): FieldDraft => ({ key: ++keys, name: '', value: '', inline: false });

export const emptyDraft = (): EmbedDraft => ({
 authorName: '',
 authorIcon: '',
 authorUrl: '',
 title: '',
 url: '',
 description: '',
 color: '',
 thumbnail: '',
 image: '',
 footerText: '',
 footerIcon: '',
 timestamp: '',
 fields: []
});

/** '#rrggbb' from what was typed, with or without the hash. null when it is not a hex colour. */
export const parseColor = (text: string): string | null => {
 const hex = text.trim().replace(/^#/, '');
 return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
};

export const toEmbed = (draft: EmbedDraft): APIEmbed => {
 const embed: APIEmbed = {};
 const link = (value: string) => value.trim();
 const [authorIcon, authorUrl, footerIcon] = [
  draft.authorIcon,
  draft.authorUrl,
  draft.footerIcon
 ].map(link);

 if (draft.authorName || authorIcon || authorUrl) {
  embed.author = { name: draft.authorName || blank };
  if (authorIcon) embed.author.icon_url = authorIcon;
  if (authorUrl) embed.author.url = authorUrl;
 }
 if (draft.title) embed.title = draft.title;
 if (link(draft.url)) embed.url = link(draft.url);
 if (draft.description) embed.description = draft.description;
 const color = parseColor(draft.color);
 if (color) embed.color = parseInt(color.slice(1), 16);
 if (draft.fields.length) {
  embed.fields = draft.fields.map((f) => ({
   name: f.name || blank,
   value: f.value || blank,
   inline: f.inline
  }));
 }
 if (link(draft.thumbnail)) embed.thumbnail = { url: link(draft.thumbnail) };
 if (link(draft.image)) embed.image = { url: link(draft.image) };
 if (draft.footerText || footerIcon) {
  embed.footer = { text: draft.footerText || blank };
  if (footerIcon) embed.footer.icon_url = footerIcon;
 }
 if (draft.timestamp) embed.timestamp = draft.timestamp;
 return embed;
};

const str = (v: unknown) => (typeof v === 'string' && v !== blank ? v : '');
const obj = (v: unknown): Record<string, unknown> =>
 v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isColor = (v: unknown): v is number =>
 typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff;

/** Reads the parts this builder edits. Parts Discord adds on its own (type, proxy URLs, sizes) are left out. */
export const fromEmbed = (json: unknown): EmbedDraft => {
 const embed = obj(json);
 const [author, footer, image, thumbnail] = [
  embed.author,
  embed.footer,
  embed.image,
  embed.thumbnail
 ].map(obj);
 return {
  authorName: str(author.name),
  authorIcon: str(author.icon_url),
  authorUrl: str(author.url),
  title: str(embed.title),
  url: str(embed.url),
  description: str(embed.description),
  color: isColor(embed.color) ? `#${embed.color.toString(16).padStart(6, '0')}` : '',
  thumbnail: str(thumbnail.url),
  image: str(image.url),
  footerText: str(footer.text),
  footerIcon: str(footer.icon_url),
  timestamp: isDate(embed.timestamp) ? embed.timestamp : '',
  fields: (Array.isArray(embed.fields) ? embed.fields : []).map((f) => ({
   ...newField(),
   name: str(obj(f).name),
   value: str(obj(f).value),
   inline: obj(f).inline === true
  }))
 };
};

/** The JSON "Copy JSON" hands out: one embed object, the form the bot's own export writes. */
export const exportJson = (draft: EmbedDraft) => JSON.stringify(toEmbed(draft), null, 2);

/** How this builder would store a design; two designs are the same when these match. */
export const canonical = (json: unknown) => JSON.stringify(toEmbed(fromEmbed(json)));

const componentsV2Flag = 1 << 15;
const hasNumericType = (v: unknown) => typeof obj(v).type === 'number';
const isComponentsV2 = (parsed: unknown) => {
 if (Array.isArray(parsed)) return parsed.length > 0 && parsed.every(hasNumericType);
 const message = obj(parsed);
 return (
  hasNumericType(message) ||
  (typeof message.flags === 'number' && (message.flags & componentsV2Flag) !== 0) ||
  (Array.isArray(message.components) && !Array.isArray(message.embeds))
 );
};

/**
 * "Paste JSON". Accepts what the bot's import accepts (Events/InteractionCreate/ioFlow.ts):
 * one embed object, an array of embeds or a whole message, taking the first embed.
 */
export const parseEmbedJson = (
 text: string
): { ok: true; draft: EmbedDraft } | { ok: false; message: string } => {
 let parsed: unknown;
 try {
  parsed = JSON.parse(text);
 } catch {
  return { ok: false, message: 'That is not valid JSON.' };
 }
 if (isComponentsV2(parsed)) {
  return {
   ok: false,
   message: 'That JSON is a Components V2 message. Paste it into the component builder.'
  };
 }

 const embeds = Array.isArray(parsed) ? parsed : obj(parsed).embeds;
 const embed: unknown = Array.isArray(embeds) ? embeds[0] : parsed;
 if (!embed || typeof embed !== 'object' || Array.isArray(embed)) {
  return { ok: false, message: 'There is no embed in that JSON.' };
 }

 const { color, timestamp } = embed as Record<string, unknown>;
 if (color !== undefined && color !== null && !isColor(color)) {
  return { ok: false, message: 'The colour in that JSON is not a number between 0 and 16777215.' };
 }
 if (timestamp !== undefined && timestamp !== null && !isDate(timestamp)) {
  return { ok: false, message: 'The timestamp in that JSON is not a date.' };
 }
 return { ok: true, draft: fromEmbed(embed) };
};

/** Characters Discord counts towards the limit of 6000 per embed. */
export const totalLength = (draft: EmbedDraft) =>
 draft.title.length +
 draft.description.length +
 draft.authorName.length +
 draft.footerText.length +
 draft.fields.reduce((sum, f) => sum + f.name.length + f.value.length, 0);

/** One sentence per limit the draft is over. Lengths count the raw text, placeholders included. */
export const limitProblems = (draft: EmbedDraft): string[] => {
 const over = (label: string, length: number, max: number) =>
  length > max ? [`${label} has ${length} characters. The limit is ${max}.`] : [];
 return [
  ...over('The author name', draft.authorName.length, limits.authorName),
  ...over('The title', draft.title.length, limits.title),
  ...over('The description', draft.description.length, limits.description),
  ...draft.fields.flatMap((f, i) => [
   ...over(`The name of field ${i + 1}`, f.name.length, limits.fieldName),
   ...over(`The value of field ${i + 1}`, f.value.length, limits.fieldValue)
  ]),
  ...over('The footer', draft.footerText.length, limits.footerText),
  ...(draft.fields.length > limits.fields
   ? [`There are ${draft.fields.length} fields. The limit is ${limits.fields}.`]
   : []),
  ...over('The whole embed', totalLength(draft), limits.total)
 ];
};

/**
 * What a link or image field holds: nothing, a value with a placeholder in it, an http or
 * https link, or something Discord will not take as a link. `plain` is for a person's own embed:
 * nothing fills in a placeholder there, so it is text like any other.
 */
export const linkKind = (
 value: string,
 plain = false
): 'none' | 'placeholder' | 'link' | 'invalid' => {
 const text = value.trim();
 if (!text) return 'none';
 if (!plain && splitPlaceholders(text).some((part) => part.placeholder)) return 'placeholder';
 try {
  return ['http:', 'https:'].includes(new URL(text).protocol) ? 'link' : 'invalid';
 } catch {
  return 'invalid';
 }
};

/** True when Discord will not take the value as a link: not http(s) and not a placeholder on its own. */
export const linkProblem = (value: string, plain = false) => {
 const kind = linkKind(value, plain);
 if (kind !== 'placeholder') return kind === 'invalid';
 if (isPlaceholder(value)) return false;
 // A placeholder inside a link: the rest still has to be a link.
 try {
  return !['http:', 'https:'].includes(new URL(value.trim()).protocol);
 } catch {
  return true;
 }
};

/** An ISO timestamp as the value of a datetime-local input, in the browser's time zone. */
export const toLocalInput = (iso: string) => {
 const date = new Date(iso);
 if (!iso || Number.isNaN(date.getTime())) return '';
 return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export const fromLocalInput = (value: string) => {
 const date = new Date(value);
 return !value || Number.isNaN(date.getTime()) ? '' : date.toISOString();
};
