/**
 * Mentions in chat text: Discord's own <#channel>, <@&role> and <@user>, plus <s:setting> and
 * <s:setting:entry> for one of Ayako's features, and custom emoji (<:name:id>, <a:name:id>).
 * The text is split into segments and rendered as text nodes, links and emoji images by
 * ChatText, never as HTML.
 */
export type Segment =
 | { kind: 'text'; text: string }
 | { kind: 'channel' | 'role' | 'user'; id: string; raw: string }
 | { kind: 'setting'; setting: string; row?: string; raw: string }
 | { kind: 'emoji'; name: string; id: string; animated: boolean; raw: string };

const pattern =
 /<#(\d{17,20})>|<@&(\d{17,20})>|<@!?(\d{17,20})>|<s:([A-Za-z-]{1,40})(?::([\w-]{1,40}))?>|<(a?):(\w{2,32}):(\d{17,20})>/g;

export const parseMentions = (text: string): Segment[] => {
 const out: Segment[] = [];
 let last = 0;
 for (const m of text.matchAll(pattern)) {
  if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
  const raw = m[0];
  if (m[1]) out.push({ kind: 'channel', id: m[1], raw });
  else if (m[2]) out.push({ kind: 'role', id: m[2], raw });
  else if (m[3]) out.push({ kind: 'user', id: m[3], raw });
  else if (m[4]) out.push({ kind: 'setting', setting: m[4].toLowerCase(), row: m[5], raw });
  else out.push({ kind: 'emoji', animated: m[6] === 'a', name: m[7], id: m[8], raw });
  last = m.index + raw.length;
 }
 if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
 return out;
};

/** Names for the mentions of one chat, provided by ChatSheet under the context key below. */
export type MentionNames = {
 channel: (id: string) => string;
 role: (id: string) => { name: string; color?: number };
 user: (id: string) => string;
 /** null when the server has no such feature; the mention then stays as written. */
 setting: (setting: string, row?: string) => { href: string; title: string } | null;
};

export const mentionNames = 'chat-mentions';

/** Display names of members by id, through the dashboard's API proxy. Ids nobody answers for are left out. */
export const memberNames = (guildId: string, ids: string[]): Promise<Record<string, string>> =>
 fetch('/api', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method: 'POST', path: `/guilds/${guildId}/member-search`, body: { ids: ids.slice(0, 100) } })
 })
  .then((r) => (r.ok ? r.json() : []))
  .then((found: { id: string; username: string; global_name: string | null }[]) =>
   Object.fromEntries(found.map((u) => [u.id, u.global_name ?? u.username]))
  )
  .catch(() => ({}));
