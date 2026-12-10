/**
 * Placeholders are the {{name}} tokens a feature fills in when it sends a saved design.
 * Which names a feature offers is decided by Service (`plugin.placeholders`); nothing in the
 * Dashboard lists them. This file is the only place that knows where the list comes from.
 *
 * Check: node --import ./src/lib/components/builder/shared/ts-resolve.mjs src/lib/components/builder/shared/placeholders.check.ts
 */
export type PlaceholderGroup = {
 setting: string;
 name: string;
 placeholders: string[];
 /** The names that may stand for a whole image value. Absent on an API build that does not say. */
 media?: string[];
};

// The token shape Service's Util/stp.ts replaces: at most one space inside the braces.
const token = /{{\s?([^{}\s]+)\s?}}/g;
const wholeToken = /^{{\s?[^{}\s]+\s?}}$/;

const isGroup = (v: unknown): v is PlaceholderGroup => {
 const g = v as PlaceholderGroup | null;
 return (
  !!g &&
  typeof g === 'object' &&
  typeof g.setting === 'string' &&
  typeof g.name === 'string' &&
  Array.isArray(g.placeholders) &&
  g.placeholders.every((p) => typeof p === 'string') &&
  (g.media === undefined || (Array.isArray(g.media) && g.media.every((p) => typeof p === 'string')))
 );
};

/** One entry per feature that offers placeholders. null when the route does not answer. */
export const loadPlaceholders = async (
 guildId: string,
 fetchFn: typeof fetch = fetch
): Promise<PlaceholderGroup[] | null> => {
 const res = await fetchFn('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method: 'GET', path: `/guilds/${guildId}/placeholders` })
 }).catch(() => null);
 if (!res?.ok) return null;
 const body: unknown = await res.json().catch(() => null);
 return Array.isArray(body) && body.every(isGroup) ? body : null;
};

/** Text as plain parts and {{name}} tokens, in order. A token's `text` is what was typed. */
export const splitPlaceholders = (text: string) => {
 const parts: { text: string; placeholder: string | null }[] = [];
 let last = 0;
 for (const match of text.matchAll(token)) {
  if (match.index > last) parts.push({ text: text.slice(last, match.index), placeholder: null });
  parts.push({ text: match[0], placeholder: match[1] });
  last = match.index + match[0].length;
 }
 if (last < text.length) parts.push({ text: text.slice(last), placeholder: null });
 return parts;
};

/** Names used in the text that the feature does not offer. Empty when no feature is chosen. */
export const unknownPlaceholders = (text: string, group: PlaceholderGroup | null): string[] => {
 if (!group) return [];
 const used = splitPlaceholders(text).flatMap((part) =>
  part.placeholder ? [part.placeholder] : []
 );
 return [...new Set(used)].filter((name) => !group.placeholders.includes(name));
};

/** The whole value is one token, as a link or image field may hold it. */
export const isPlaceholder = (text: string) => wholeToken.test(text.trim());

/**
 * The name of a placeholder that fills a whole image value although the feature cannot turn it
 * into an image. null when the value is fine, no feature is chosen or the API does not say.
 */
export const notMediaPlaceholder = (
 value: string,
 group: PlaceholderGroup | null
): string | null => {
 if (!group?.media || !isPlaceholder(value)) return null;
 const name = splitPlaceholders(value.trim())[0]?.placeholder ?? null;
 return name && !group.media.includes(name) ? name : null;
};

/**
 * Puts a token where the caret last was in a text field, and tells Svelte's bind:value.
 * insertText goes through the browser's own editing, so Ctrl+Z takes the token back out.
 */
export const insertAtCaret = (el: HTMLInputElement | HTMLTextAreaElement, text: string) => {
 const start = el.selectionStart ?? el.value.length;
 const end = el.selectionEnd ?? start;
 el.focus();
 el.setSelectionRange(start, end);
 // ponytail: execCommand is deprecated but still the only way into the undo stack.
 if (document.execCommand('insertText', false, text)) return;
 el.setRangeText(text, start, end, 'end');
 el.dispatchEvent(new Event('input', { bubbles: true }));
};
