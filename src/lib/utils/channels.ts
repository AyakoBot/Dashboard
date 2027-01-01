import type { RChannel } from '@ayako/utility';

/** Announcement, public and private threads. The posts of a forum are public threads. */
export const isThread = (channel: { type: number }) => [10, 11, 12].includes(channel.type);

/** Channels first, then threads and posts, each named together with the channel it is in. */
export const withThreads = (channels: RChannel[]): RChannel[] => {
 const names = new Map(channels.map((c) => [c.id, c.name]));
 const named = (c: RChannel): RChannel => {
  const parent = 'parent_id' in c && c.parent_id ? names.get(c.parent_id) : undefined;
  return parent ? ({ ...c, name: `${c.name} · ${parent}` } as RChannel) : c;
 };
 return [...channels.filter((c) => !isThread(c)), ...channels.filter(isThread).map(named)];
};

/** Stands in for a stored channel nobody can name. The end of its id tells several apart. */
export const unknownChannel = (id: string, looking = false): RChannel =>
 ({ id, type: 0, name: looking ? '…' : `Unknown channel (…${id.slice(-4)})` }) as RChannel;
